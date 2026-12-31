-- Futero: what the App Store and Google Play require of an app with accounts and chat.
-- 1. Players delete their own account. 2. Players block someone. 3. Players report someone.
-- Only the website's server calls these functions. Safe to run more than once.

-- Blocks and reports ----------------------------------------------------------
create table if not exists public.blocks (
  user_id uuid not null references public.profiles on delete cascade,
  blocked uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked),
  check (user_id <> blocked)
);
create index if not exists blocks_blocked on public.blocks (blocked);
alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;

create table if not exists public.player_reports (
  id bigint generated always as identity primary key,
  reporter uuid references public.profiles on delete set null,
  reported uuid references public.profiles on delete set null,
  reason text not null check (reason in ('abuse', 'hate', 'spam', 'underage', 'other')),
  -- The reported player's latest chat messages to the reporter, as they were at that moment.
  messages jsonb not null default '[]',
  created_at timestamptz not null default now(),
  handled_at timestamptz
);
create index if not exists player_reports_open on public.player_reports (created_at) where handled_at is null;
alter table public.player_reports enable row level security;
revoke all on public.player_reports from anon, authenticated;
grant select, insert, update, delete on public.blocks, public.player_reports to service_role;

create or replace function public.is_blocked(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks where (user_id = p_a and blocked = p_b) or (user_id = p_b and blocked = p_a));
$$;

-- Blocking ends the friendship, hides the player's messages in clan chat and declines open challenges from them.
create or replace function public.block_player(p_user uuid, p_other uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_bet uuid;
begin
  if p_user = p_other or not exists (select 1 from profiles where id = p_other) then raise exception 'unknown_user'; end if;
  insert into blocks (user_id, blocked) values (p_user, p_other) on conflict do nothing;
  insert into mutes (user_id, muted) values (p_user, p_other) on conflict do nothing;
  delete from friendships where user_a = least(p_user, p_other) and user_b = greatest(p_user, p_other);
  for v_bet in select b.id from friend_bets b join matches m on m.id = b.match_id
    where b.challenger = p_other and b.opponent = p_user and b.status = 'pending' and m.kickoff > now()
  loop
    perform respond_friend_bet(p_user, v_bet, false);
  end loop;
end $$;

create or replace function public.unblock_player(p_user uuid, p_other uuid) returns void
language sql security definer set search_path = public as $$
  delete from blocks where user_id = p_user and blocked = p_other;
  delete from mutes where user_id = p_user and muted = p_other;
$$;

-- A blocked pair can't become friends or challenge each other. The other side only sees "no such player".
create or replace function public.refuse_blocked_pair() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'friendships' then
    if is_blocked(new.user_a, new.user_b) then raise exception 'unknown_user'; end if;
  elsif is_blocked(new.challenger, new.opponent) then
    raise exception 'unknown_user';
  end if;
  return new;
end $$;
drop trigger if exists friendships_blocked on public.friendships;
create trigger friendships_blocked before insert on public.friendships for each row execute function public.refuse_blocked_pair();
drop trigger if exists friend_bets_blocked on public.friend_bets;
create trigger friend_bets_blocked before insert on public.friend_bets for each row execute function public.refuse_blocked_pair();

-- At most 20 reports a day from one player.
create or replace function public.report_player(p_user uuid, p_other uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_user = p_other or not exists (select 1 from profiles where id = p_other) then raise exception 'unknown_user'; end if;
  if (select count(*) from player_reports where reporter = p_user and created_at > now() - interval '1 day') >= 20 then raise exception 'rate_limited'; end if;
  insert into player_reports (reporter, reported, reason, messages)
  values (p_user, p_other, p_reason, coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'body', body, 'at', created_at) order by id)
    from (select * from messages where sender = p_other and recipient = p_user order by id desc limit 30) m), '[]'));
end $$;

-- Deleting an account ---------------------------------------------------------
-- The sign-in record (email, password) is deleted for good by the server afterwards. The profile row
-- stays as a nameless placeholder, so other players' bets, duels, cups and clan pots still finish.
-- (That is why a profile no longer disappears with its sign-in record.)
alter table public.profiles drop constraint if exists profiles_id_fkey;
alter table public.profiles add column if not exists deleted_at timestamptz;

create or replace function public.delete_account(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  fb record;
  t text;
begin
  perform 1 from profiles where id = p_user for update;
  if not found then return; end if;

  -- Challenges nobody has accepted yet: the other player's go back, the player's own are withdrawn.
  for fb in select b.id, b.challenger from friend_bets b join matches m on m.id = b.match_id
    where p_user in (b.challenger, b.opponent) and b.status = 'pending' and m.kickoff > now()
  loop
    if fb.challenger = p_user then
      update friend_bets set status = 'declined', responded_at = now() where id = fb.id;
    else
      perform respond_friend_bet(p_user, fb.id, false);
    end if;
  end loop;

  -- Leaving the clan first hands it to the next leader.
  delete from clan_members where user_id = p_user;
  delete from clan_messages where user_id = p_user;
  delete from messages where p_user in (sender, recipient);
  delete from friendships where p_user in (user_a, user_b);
  delete from mutes where p_user in (user_id, muted);
  delete from blocks where p_user in (user_id, blocked);
  delete from invite_rewards where inviter = p_user;
  update profiles set invited_by = null where invited_by = p_user;
  update clan_gifts set user_id = null where user_id = p_user;

  -- Everything else that belongs only to this player.
  foreach t in array array[
    'bets', 'coin_ledger', 'player_cards', 'card_items', 'trophies', 'task_claims', 'level_rewards',
    'pass_claims', 'squads', 'squad_lineups', 'squad_players', 'squad_scores', 'squad_transfers',
    'gem_items', 'gem_ledger', 'gem_limits', 'player_looks', 'celebration_views', 'club_memberships',
    'clan_invites', 'clan_lineups', 'clan_removed', 'duel_stats'
  ] loop
    execute format('delete from public.%I where user_id = $1', t) using p_user;
  end loop;
  delete from teams where owner = p_user;
  delete from squad_battles where p_user in (challenger, opponent);

  update profiles set
    username = 'gone_' || substr(md5(gen_random_uuid()::text), 1, 12), display_name = 'Deleted player',
    country = null, birth_date = null, invited_by = null, xp = 0, deleted_at = now()
  where id = p_user;
end $$;

do $$
declare f text;
begin
  foreach f in array array['is_blocked', 'block_player', 'unblock_player', 'report_player', 'delete_account', 'refuse_blocked_pair'] loop
    execute format('revoke all on function public.%I from public, anon, authenticated', f);
    execute format('grant execute on function public.%I to service_role', f);
  end loop;
end $$;
