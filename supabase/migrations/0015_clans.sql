-- Futero: clans. Clan chat, roles, the clan team made of members' own cards, the
-- clan pot, weekly Clan Wars and the clan leaderboard, plus a stand-in for the
-- Futero Club membership while the beta takes no payments.
-- Needs steps 1 to 5, 9, 10 and 13 (mutes are shared with friend chat). Safe to run more than once.
-- Only the website's server (service role) can change anything here.

alter type public.ledger_kind add value if not exists 'clan_reward';

-- Settings --------------------------------------------------------------------
create table if not exists public.app_settings (
  key text primary key,
  value text not null
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
insert into public.app_settings (key, value) values
  -- 'true': players can switch Futero Club on for free (beta only, no payments).
  ('club_free_in_beta', 'true'),
  -- 'club': only Club members start and join clan pots. 'all': Club members start, the whole clan joins.
  ('clan_pot_join', 'club')
on conflict (key) do nothing;

create or replace function public.app_setting(p_key text) returns text
language sql security definer set search_path = public stable as $$
  select value from app_settings where key = p_key;
$$;

-- Futero Club -----------------------------------------------------------------
create table if not exists public.club_memberships (
  user_id uuid primary key references public.profiles on delete cascade,
  source text not null default 'beta' check (source in ('beta', 'paid')),
  -- Null: no end date.
  ends_at timestamptz,
  started_at timestamptz not null default now()
);
alter table public.club_memberships enable row level security;
revoke all on public.club_memberships from anon, authenticated;

create or replace function public.has_club(p_user uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from club_memberships where user_id = p_user and (ends_at is null or ends_at > now()));
$$;

-- Switches the free beta membership on or off. Paid memberships are never touched here.
create or replace function public.set_beta_club(p_user uuid, p_on boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_on then
    if app_setting('club_free_in_beta') is distinct from 'true' then raise exception 'club_closed'; end if;
    insert into club_memberships (user_id) values (p_user)
    on conflict (user_id) do update set ends_at = null, source = 'beta' where club_memberships.source = 'beta';
  else
    delete from club_memberships where user_id = p_user and source = 'beta';
  end if;
  return has_club(p_user);
end $$;

-- Clans -----------------------------------------------------------------------
create table if not exists public.clans (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 24),
  motto text not null default '' check (char_length(motto) <= 80),
  notice text not null default '' check (char_length(notice) <= 200),
  shape text not null default 'shield',
  symbol text not null default 'star',
  colour text not null default 'white',
  country char(2),
  join_mode text not null default 'open' check (join_mode in ('open', 'request')),
  trophies integer not null default 0 check (trophies >= 0),
  xp integer not null default 0 check (xp >= 0),
  created_at timestamptz not null default now()
);
create unique index if not exists clans_name on public.clans (lower(name));
create index if not exists clans_trophies on public.clans (trophies desc);

create table if not exists public.clan_members (
  clan_id uuid not null references public.clans on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  role text not null default 'member' check (role in ('owner', 'coleader', 'member')),
  joined_at timestamptz not null default now(),
  last_read bigint not null default 0,
  primary key (clan_id, user_id)
);
create index if not exists clan_members_user on public.clan_members (user_id);
create unique index if not exists clan_one_owner on public.clan_members (clan_id) where role = 'owner';

-- kind 'request': the player asks to join. kind 'invite': a leader asks the player.
create table if not exists public.clan_invites (
  clan_id uuid not null references public.clans on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('request', 'invite')),
  created_at timestamptz not null default now(),
  primary key (clan_id, user_id)
);
create index if not exists clan_invites_user on public.clan_invites (user_id);

-- Players a leader removed can only come back with an invite.
create table if not exists public.clan_removed (
  clan_id uuid not null references public.clans on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  primary key (clan_id, user_id)
);

create table if not exists public.clan_messages (
  id bigint generated always as identity primary key,
  clan_id uuid not null references public.clans on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  kind text not null default 'text' check (kind in ('text', 'emote', 'bet', 'news')),
  body text not null default '' check (char_length(body) <= 500),
  data jsonb,
  deleted boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists clan_messages_recent on public.clan_messages (clan_id, id desc);
create index if not exists clan_messages_user on public.clan_messages (user_id, created_at desc);

create table if not exists public.clan_reports (
  message_id bigint not null references public.clan_messages on delete cascade,
  reporter uuid not null references public.profiles on delete cascade,
  -- Kept as it was when reported, in case the message is deleted later.
  body text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, reporter)
);

-- The line-up of one week (weeks start on Monday, Spanish time). Slots 1–11 start.
create table if not exists public.clan_lineups (
  clan_id uuid not null references public.clans on delete cascade,
  week date not null,
  user_id uuid not null references public.profiles on delete cascade,
  slot smallint not null check (slot >= 1),
  -- Average return per 100 coins on recent bets; null without a settled bet.
  form integer,
  primary key (clan_id, week, user_id)
);

create table if not exists public.clan_goals (
  clan_id uuid not null references public.clans on delete cascade,
  week date not null,
  primary key (clan_id, week)
);

-- Clan pots -------------------------------------------------------------------
create table if not exists public.clan_pots (
  id uuid primary key default gen_random_uuid(),
  clan_id uuid not null references public.clans on delete cascade,
  match_id uuid not null references public.matches,
  started_by uuid references public.profiles on delete set null,
  min_stake integer not null check (min_stake between 10 and 1000),
  status text not null default 'open' check (status in ('open', 'settled', 'refunded')),
  outcome text check (outcome in ('1', 'X', '2')),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
create unique index if not exists clan_one_open_pot on public.clan_pots (clan_id) where status = 'open';
create index if not exists clan_pots_recent on public.clan_pots (clan_id, created_at desc);

create table if not exists public.clan_pot_entries (
  pot_id uuid not null references public.clan_pots on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  pick text not null check (pick in ('1', 'X', '2')),
  stake integer not null check (stake between 10 and 1000),
  payout integer,
  created_at timestamptz not null default now(),
  primary key (pot_id, user_id)
);

-- Clan Wars -------------------------------------------------------------------
create table if not exists public.clan_wars (
  id uuid primary key default gen_random_uuid(),
  week date not null,
  clan_a uuid references public.clans on delete set null,
  -- Null with house = true: no opponent was found, the clan plays the Futero House side.
  clan_b uuid references public.clans on delete set null,
  house boolean not null default false,
  -- Set at the first kick-off: line-ups are fixed and this many starters count per side.
  size smallint,
  points_a integer,
  points_b integer,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.clan_war_entries (
  week date not null,
  clan_id uuid not null references public.clans on delete cascade,
  war_id uuid references public.clan_wars on delete set null,
  created_at timestamptz not null default now(),
  primary key (week, clan_id)
);
create table if not exists public.clan_war_players (
  war_id uuid not null references public.clan_wars on delete cascade,
  clan_id uuid not null references public.clans on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  slot smallint not null,
  primary key (war_id, clan_id, user_id)
);
create table if not exists public.clan_war_picks (
  week date not null,
  clan_id uuid not null references public.clans on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  fixture text not null,
  pick text not null check (pick in ('1', 'X', '2')),
  odds numeric(8, 2) not null check (odds >= 1.01),
  home smallint check (home between 0 and 9),
  away smallint check (away between 0 and 9),
  kickoff timestamptz not null,
  primary key (week, clan_id, user_id, fixture),
  check ((home is null) = (away is null))
);

-- Access: the public part of a clan can be read by anyone; everything else goes through the server.
do $$
declare t text;
begin
  foreach t in array array['clans', 'clan_members', 'clan_invites', 'clan_removed', 'clan_messages',
    'clan_reports', 'clan_lineups', 'clan_goals', 'clan_pots', 'clan_pot_entries', 'clan_wars', 'clan_war_entries',
    'clan_war_players', 'clan_war_picks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;
grant select, insert, update, delete on public.app_settings, public.club_memberships to service_role;

drop policy if exists "clans are public" on public.clans;
create policy "clans are public" on public.clans for select using (true);
-- The notice is for members, so it is left out of what everyone can read.
grant select (id, name, motto, shape, symbol, colour, country, join_mode, trophies, xp, created_at) on public.clans to anon, authenticated;

-- Helpers ---------------------------------------------------------------------
create or replace function public.clan_role(p_clan uuid, p_user uuid) returns text
language sql security definer set search_path = public stable as $$
  select role from clan_members where clan_id = p_clan and user_id = p_user;
$$;

create or replace function public.clan_news(p_clan uuid, p_user uuid, p_body text) returns void
language sql security definer set search_path = public as $$
  insert into clan_messages (clan_id, user_id, kind, body) values (p_clan, p_user, 'news', p_body);
$$;

-- An owner who disappears (deleted account) is replaced by the longest-serving
-- co-leader, or else member. A clan without members is removed.
create or replace function public.clan_owner_left() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_next uuid;
begin
  if not exists (select 1 from clans where id = old.clan_id) then return null; end if;
  if old.role = 'owner' and not exists (select 1 from clan_members where clan_id = old.clan_id and role = 'owner') then
    select user_id into v_next from clan_members where clan_id = old.clan_id
    order by (role = 'coleader') desc, joined_at, user_id limit 1;
    if v_next is null then
      delete from clans where id = old.clan_id;
    else
      update clan_members set role = 'owner' where clan_id = old.clan_id and user_id = v_next;
    end if;
  end if;
  return null;
end $$;
drop trigger if exists clan_owner_left on public.clan_members;
create trigger clan_owner_left after delete on public.clan_members
  for each row execute function public.clan_owner_left();

-- Membership ------------------------------------------------------------------

-- Adds a member after all checks. Locks the player and the clan, so limits hold when many join at once.
create or replace function public.clan_add_member(p_clan uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from clans where id = p_clan for update;
  if not found then raise exception 'no_clan'; end if;
  perform 1 from profiles where id = p_user for update;
  if not found then raise exception 'no_profile'; end if;
  if clan_role(p_clan, p_user) is not null then raise exception 'already_member'; end if;
  if (select count(*) from clan_members where clan_id = p_clan) >= 30 then raise exception 'clan_full'; end if;
  if not has_club(p_user) and (select count(*) from clan_members where user_id = p_user) >= 2 then raise exception 'clan_limit'; end if;
  insert into clan_members (clan_id, user_id, role, last_read)
  values (p_clan, p_user, p_role, coalesce((select max(id) from clan_messages where clan_id = p_clan), 0));
  delete from clan_invites where clan_id = p_clan and user_id = p_user;
  delete from clan_removed where clan_id = p_clan and user_id = p_user;
end $$;

create or replace function public.create_clan(
  p_user uuid, p_name text, p_motto text, p_shape text, p_symbol text, p_colour text, p_country text, p_join_mode text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not has_club(p_user) then raise exception 'needs_club'; end if;
  insert into clans (name, motto, shape, symbol, colour, country, join_mode)
  values (p_name, p_motto, p_shape, p_symbol, p_colour, p_country, p_join_mode) returning id into v_id;
  perform clan_add_member(v_id, p_user, 'owner');
  perform clan_news(v_id, p_user, 'started the clan');
  return v_id;
exception when unique_violation then
  raise exception 'name_taken';
end $$;

-- Branding and rules: owner only, and only while the owner has Futero Club.
create or replace function public.edit_clan(
  p_user uuid, p_clan uuid, p_name text, p_motto text, p_shape text, p_symbol text, p_colour text, p_country text, p_join_mode text
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if clan_role(p_clan, p_user) is distinct from 'owner' then raise exception 'not_allowed'; end if;
  if not has_club(p_user) then raise exception 'needs_club'; end if;
  update clans set name = p_name, motto = p_motto, shape = p_shape, symbol = p_symbol, colour = p_colour,
    country = p_country, join_mode = p_join_mode where id = p_clan;
exception when unique_violation then
  raise exception 'name_taken';
end $$;

create or replace function public.set_clan_notice(p_user uuid, p_clan uuid, p_notice text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(clan_role(p_clan, p_user), 'member') = 'member' then raise exception 'not_allowed'; end if;
  update clans set notice = p_notice where id = p_clan;
end $$;

-- Joins an open clan or one that invited the player; otherwise asks to join.
create or replace function public.join_clan(p_user uuid, p_clan uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_mode text;
  v_kind text;
begin
  select join_mode into v_mode from clans where id = p_clan;
  if not found then raise exception 'no_clan'; end if;
  select kind into v_kind from clan_invites where clan_id = p_clan and user_id = p_user;
  if v_kind is distinct from 'invite' then
    if exists (select 1 from clan_removed where clan_id = p_clan and user_id = p_user) then raise exception 'removed'; end if;
    if v_mode = 'request' then
      if clan_role(p_clan, p_user) is not null then raise exception 'already_member'; end if;
      insert into clan_invites (clan_id, user_id, kind) values (p_clan, p_user, 'request') on conflict do nothing;
      return 'requested';
    end if;
  end if;
  perform clan_add_member(p_clan, p_user, 'member');
  perform clan_news(p_clan, p_user, 'joined the clan');
  return 'joined';
end $$;

create or replace function public.invite_to_clan(p_user uuid, p_clan uuid, p_username text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_target uuid;
  v_kind text;
begin
  if coalesce(clan_role(p_clan, p_user), 'member') = 'member' then raise exception 'not_allowed'; end if;
  select id into v_target from profiles where username = lower(trim(p_username));
  if v_target is null then raise exception 'unknown_user'; end if;
  if clan_role(p_clan, v_target) is not null then raise exception 'already_member'; end if;
  select kind into v_kind from clan_invites where clan_id = p_clan and user_id = v_target;
  if v_kind = 'request' then
    perform clan_add_member(p_clan, v_target, 'member');
    perform clan_news(p_clan, v_target, 'joined the clan');
    return 'joined';
  end if;
  if (select count(*) from clan_invites where clan_id = p_clan and kind = 'invite') >= 50 then raise exception 'too_many_invites'; end if;
  insert into clan_invites (clan_id, user_id, kind) values (p_clan, v_target, 'invite') on conflict do nothing;
  return 'invited';
end $$;

-- A leader answers a request to join, or the player turns down an invite (accept = false).
create or replace function public.answer_clan_request(p_user uuid, p_clan uuid, p_target uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_kind text;
begin
  select kind into v_kind from clan_invites where clan_id = p_clan and user_id = p_target for update;
  if v_kind is null then raise exception 'not_pending'; end if;
  if p_user = p_target and not p_accept then
    delete from clan_invites where clan_id = p_clan and user_id = p_target;
    return;
  end if;
  if coalesce(clan_role(p_clan, p_user), 'member') = 'member' then raise exception 'not_allowed'; end if;
  if p_accept then
    if v_kind <> 'request' then raise exception 'not_pending'; end if;
    perform clan_add_member(p_clan, p_target, 'member');
    perform clan_news(p_clan, p_target, 'joined the clan');
  else
    delete from clan_invites where clan_id = p_clan and user_id = p_target;
  end if;
end $$;

create or replace function public.leave_clan(p_user uuid, p_clan uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_role text := clan_role(p_clan, p_user);
begin
  if v_role is null then raise exception 'not_member'; end if;
  if v_role = 'owner' then raise exception 'owner_must_transfer'; end if;
  delete from clan_members where clan_id = p_clan and user_id = p_user;
  perform clan_news(p_clan, p_user, 'left the clan');
end $$;

-- The owner removes anyone; a co-leader removes members.
create or replace function public.remove_clan_member(p_user uuid, p_clan uuid, p_target uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_mine text := clan_role(p_clan, p_user);
  v_theirs text := clan_role(p_clan, p_target);
begin
  if v_theirs is null then raise exception 'not_member'; end if;
  if p_user = p_target or not coalesce(v_mine = 'owner' or (v_mine = 'coleader' and v_theirs = 'member'), false) then raise exception 'not_allowed'; end if;
  delete from clan_members where clan_id = p_clan and user_id = p_target;
  insert into clan_removed (clan_id, user_id) values (p_clan, p_target) on conflict do nothing;
end $$;

-- The owner makes or unmakes co-leaders, or hands the clan to another Futero Club member.
create or replace function public.set_clan_role(p_user uuid, p_clan uuid, p_target uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from clans where id = p_clan for update;
  if clan_role(p_clan, p_user) is distinct from 'owner' or p_user = p_target then raise exception 'not_allowed'; end if;
  if clan_role(p_clan, p_target) is null then raise exception 'not_member'; end if;
  if p_role = 'owner' then
    if not has_club(p_target) then raise exception 'target_needs_club'; end if;
    update clan_members set role = 'coleader' where clan_id = p_clan and user_id = p_user;
    update clan_members set role = 'owner' where clan_id = p_clan and user_id = p_target;
    perform clan_news(p_clan, p_target, 'is the new clan leader');
  elsif p_role in ('coleader', 'member') then
    update clan_members set role = p_role where clan_id = p_clan and user_id = p_target;
    if p_role = 'coleader' then perform clan_news(p_clan, p_target, 'is now a co-leader'); end if;
  else
    raise exception 'bad_role';
  end if;
end $$;

-- Chat ------------------------------------------------------------------------
create or replace function public.post_clan_message(p_user uuid, p_clan uuid, p_kind text, p_body text, p_data jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if clan_role(p_clan, p_user) is null then raise exception 'not_member'; end if;
  if p_kind not in ('text', 'emote', 'bet') then raise exception 'bad_message'; end if;
  perform 1 from profiles where id = p_user for update;
  -- At most 8 messages in 15 seconds and 200 an hour.
  if (select count(*) from clan_messages where user_id = p_user and kind <> 'news' and created_at > now() - interval '15 seconds') >= 8
    or (select count(*) from clan_messages where user_id = p_user and kind <> 'news' and created_at > now() - interval '1 hour') >= 200
  then raise exception 'too_fast'; end if;
  insert into clan_messages (clan_id, user_id, kind, body, data) values (p_clan, p_user, p_kind, p_body, p_data) returning id into v_id;
  update clan_members set last_read = greatest(last_read, v_id) where clan_id = p_clan and user_id = p_user;
  return v_id;
end $$;

-- Deletes the text for good. Authors delete their own; leaders delete any except the owner's.
create or replace function public.delete_clan_message(p_user uuid, p_message bigint) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_msg clan_messages%rowtype;
  v_mine text;
  v_theirs text;
begin
  select * into v_msg from clan_messages where id = p_message and kind <> 'news';
  if not found then raise exception 'no_message'; end if;
  v_mine := clan_role(v_msg.clan_id, p_user);
  v_theirs := clan_role(v_msg.clan_id, v_msg.user_id);
  if v_mine is null or not (v_msg.user_id = p_user or v_mine = 'owner' or (v_mine = 'coleader' and v_theirs is distinct from 'owner'))
  then raise exception 'not_allowed'; end if;
  update clan_messages set body = '', data = null, deleted = true where id = p_message;
end $$;

create or replace function public.report_clan_message(p_user uuid, p_message bigint) returns void
language plpgsql security definer set search_path = public as $$
declare v_msg clan_messages%rowtype;
begin
  select * into v_msg from clan_messages where id = p_message and kind <> 'news' and not deleted;
  if not found or clan_role(v_msg.clan_id, p_user) is null then raise exception 'no_message'; end if;
  insert into clan_reports (message_id, reporter, body) values (p_message, p_user, v_msg.body) on conflict do nothing;
end $$;

-- Clan team -------------------------------------------------------------------

-- A player's betting form before a moment: what 100 coins returned on average over
-- the last 28 days, whatever was really staked. Only the first bets of a day count, as
-- many as a free player has (game_settings, step 13), so the extra bets of Club members are no advantage. A win counts up to odds of 6.00, and 8 average bets are mixed in so that one lucky
-- bet can't make someone the best.
create or replace function public.betting_form(p_user uuid, p_until timestamptz) returns integer
language sql security definer set search_path = public stable as $$
  with b as (
    select status, total_odds,
           row_number() over (partition by (placed_at at time zone 'Europe/Madrid')::date order by placed_at, id) as n
    from bets where user_id = p_user and status in ('won', 'lost') and settled_at < p_until
      and settled_at >= p_until - interval '28 days'
  )
  select case when count(*) > 0 then
    round(100 * (sum(case when status = 'won' then least(total_odds, 6) else 0 end) + 8 * 0.93) / (count(*) + 8))::integer end
  from b where n <= coalesce((select value from game_settings where key = 'daily_bets_free'), 3);
$$;

-- Sets the week's line-up the first time it is needed and keeps it for the week.
-- Later joiners take free starting places, or sit on the bench; if a starter leaves,
-- everyone behind moves up.
create or replace function public.sync_clan_lineup(p_clan uuid, p_week date) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_start timestamptz := p_week::timestamp at time zone 'Europe/Madrid';
begin
  perform 1 from clans where id = p_clan for update;
  if not found then return; end if;
  delete from clan_lineups l where l.clan_id = p_clan and l.week = p_week
    and not exists (select 1 from clan_members m where m.clan_id = p_clan and m.user_id = l.user_id);
  insert into clan_lineups (clan_id, week, user_id, slot, form)
  select p_clan, p_week, s.user_id,
         1000 + row_number() over (order by s.form desc nulls last, s.score desc nulls last, s.joined_at, s.user_id), s.form
  from (
    select m.user_id, m.joined_at, c.score, betting_form(m.user_id, v_start) as form
    from clan_members m left join player_cards c on c.user_id = m.user_id
    where m.clan_id = p_clan and m.joined_at < v_start + interval '7 days'
      and not exists (select 1 from clan_lineups l where l.clan_id = p_clan and l.week = p_week and l.user_id = m.user_id)
  ) s;
  update clan_lineups l set slot = o.slot
  from (select user_id, row_number() over (order by slot, user_id) as slot from clan_lineups where clan_id = p_clan and week = p_week) o
  where l.clan_id = p_clan and l.week = p_week and l.user_id = o.user_id and l.slot <> o.slot;
end $$;

-- The crown goes to the highest betting form in a week's line-up. Once
-- the week is over it is kept in the trophy cabinet, if the clan had at least five
-- in its line-up and the winner won a bet that week. Safe to call again.
create or replace function public.award_clan_crowns(p_clan uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Europe/Madrid')::date;
begin
  if to_regclass('public.trophies') is null then return; end if;
  insert into trophies (user_id, trophy, season)
  select l.user_id, 'clan-crown', to_char(l.week, 'IYYY-"W"IW')
  from (
    select distinct on (week) * from clan_lineups where clan_id = p_clan and form is not null order by week, form desc, slot
  ) l
  where l.week + 7 <= v_today and l.week > v_today - 60
    and (select count(*) from clan_lineups o where o.clan_id = l.clan_id and o.week = l.week) >= 5
    and exists (select 1 from bets b where b.user_id = l.user_id and b.status = 'won'
      and b.settled_at >= l.week::timestamp at time zone 'Europe/Madrid'
      and b.settled_at < (l.week + 7)::timestamp at time zone 'Europe/Madrid')
  on conflict do nothing;
exception when check_violation then
  -- An older trophies table that doesn't know weekly trophies yet: the next visit tries again.
  null;
end $$;

-- Everything the clan team screen shows: each member with card, world place and this month's bets.
create or replace function public.clan_team(p_clan uuid, p_week date)
returns table (user_id uuid, username text, role text, joined_at timestamptz, club boolean, slot smallint, form integer,
  style text, shirt_name text, shirt_number smallint, stats smallint[], score numeric, place bigint, total bigint,
  jersey text, logo text, colour text, placed bigint, won bigint)
language sql security definer set search_path = public stable as $$
  select m.user_id, p.username, m.role, m.joined_at, has_club(m.user_id), l.slot, l.form,
    c.style, c.shirt_name, c.shirt_number, c.stats, c.score,
    case when c.user_id is not null then (select count(*) from player_cards o where o.score >= c.score) end,
    (select count(*) from player_cards), t.jersey, t.logo, t.colour, b.placed, b.won
  from clan_members m
  join profiles p on p.id = m.user_id
  left join clan_lineups l on l.clan_id = m.clan_id and l.week = p_week and l.user_id = m.user_id
  left join player_cards c on c.user_id = m.user_id
  left join teams t on t.id = c.active_team
  cross join lateral (
    select count(*) as placed, count(*) filter (where status = 'won') as won from bets
    where bets.user_id = m.user_id and status in ('won', 'lost', 'void', 'cashed_out')
      and settled_at >= date_trunc('month', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid'
  ) b
  where m.clan_id = p_clan
  order by l.slot nulls last, m.joined_at;
$$;

-- Weekly clan goal: win 3 bets per member together (at least 5). Pays clan XP once a week.
create or replace function public.sync_clan_goal(p_clan uuid, p_week date) returns table (done integer, target integer)
language plpgsql security definer set search_path = public as $$
declare
  v_start timestamptz := p_week::timestamp at time zone 'Europe/Madrid';
  v_end timestamptz := (p_week + 7)::timestamp at time zone 'Europe/Madrid';
begin
  select greatest(5, 3 * count(*))::integer into target from clan_members where clan_id = p_clan;
  select count(*)::integer into done from bets b join clan_members m on m.user_id = b.user_id
  where m.clan_id = p_clan and b.status = 'won' and b.settled_at >= greatest(v_start, m.joined_at) and b.settled_at < v_end;
  if done >= target then
    insert into clan_goals (clan_id, week) values (p_clan, p_week) on conflict do nothing;
    if found then update clans set xp = xp + 100 where id = p_clan; end if;
  end if;
  -- Once reached, the goal stays reached, even if new members raise the target.
  if exists (select 1 from clan_goals where clan_id = p_clan and week = p_week) then done := greatest(done, target); end if;
  return next;
end $$;

-- Clan pot --------------------------------------------------------------------
create or replace function public.join_clan_pot(p_user uuid, p_pot uuid, p_pick text, p_stake integer) returns void
language plpgsql security definer set search_path = public as $$
declare v_pot clan_pots%rowtype;
begin
  select * into v_pot from clan_pots where id = p_pot for update;
  if not found or v_pot.status <> 'open' then raise exception 'pot_closed'; end if;
  if clan_role(v_pot.clan_id, p_user) is null then raise exception 'not_member'; end if;
  if app_setting('clan_pot_join') is distinct from 'all' and not has_club(p_user) then raise exception 'needs_club'; end if;
  if (select kickoff from matches where id = v_pot.match_id) <= now() then raise exception 'kicked_off'; end if;
  if p_stake < v_pot.min_stake or p_stake > 1000 then raise exception 'bad_stake'; end if;
  if exists (select 1 from clan_pot_entries where pot_id = p_pot and user_id = p_user) then raise exception 'already_in'; end if;
  insert into clan_pot_entries (pot_id, user_id, pick, stake) values (p_pot, p_user, p_pick, p_stake);
  -- Same ledger kinds as friend bets, so the daily limit, breaks and the one-payout index apply.
  perform take_stake(p_user, p_stake, 'friend_stake', p_pot);
end $$;

create or replace function public.start_clan_pot(p_user uuid, p_clan uuid, p_match jsonb, p_pick text, p_stake integer, p_min_stake integer) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if clan_role(p_clan, p_user) is null then raise exception 'not_member'; end if;
  if not has_club(p_user) then raise exception 'needs_club'; end if;
  perform 1 from clans where id = p_clan for update;
  if exists (select 1 from clan_pots where clan_id = p_clan and status = 'open') then raise exception 'pot_open'; end if;
  insert into clan_pots (clan_id, match_id, started_by, min_stake)
  values (p_clan, ensure_match(p_match), p_user, p_min_stake) returning id into v_id;
  perform join_clan_pot(p_user, v_id, p_pick, p_stake);
  perform clan_news(p_clan, p_user, 'started a clan pot');
  return v_id;
end $$;

-- Pays a pot once. Winners split everything in proportion to their stakes; coins lost
-- to rounding go to the biggest winners, one each. Without an outcome or a winner, everyone is refunded.
create or replace function public.settle_clan_pot(p_pot uuid, p_outcome text) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_pot clan_pots%rowtype;
  v_total bigint;
  v_winning bigint;
  v_e record;
begin
  select * into v_pot from clan_pots where id = p_pot for update;
  if not found or v_pot.status <> 'open' then return false; end if;
  if p_outcome is not null and p_outcome not in ('1', 'X', '2') then raise exception 'bad_outcome'; end if;
  select sum(stake), sum(stake) filter (where pick = p_outcome) into v_total, v_winning from clan_pot_entries where pot_id = p_pot;

  if v_winning is null then
    update clan_pot_entries set payout = stake where pot_id = p_pot;
  else
    update clan_pot_entries e set payout = s.share + case when s.n <= v_total - s.paid then 1 else 0 end
    from (
      select user_id, (v_total * stake / v_winning)::integer as share,
             sum(v_total * stake / v_winning) over () as paid,
             row_number() over (order by stake desc, created_at, user_id) as n
      from clan_pot_entries where pot_id = p_pot and pick = p_outcome
    ) s
    where e.pot_id = p_pot and e.user_id = s.user_id;
    update clan_pot_entries set payout = 0 where pot_id = p_pot and pick <> p_outcome;
  end if;
  for v_e in select user_id, payout from clan_pot_entries where pot_id = p_pot loop
    perform pay_out(v_e.user_id, v_e.payout, 'friend_payout', p_pot);
  end loop;
  update clan_pots set status = case when v_winning is null then 'refunded' else 'settled' end, outcome = p_outcome, settled_at = now()
  where id = p_pot;
  if p_outcome is not null then
    perform clan_news(v_pot.clan_id, null, case when v_winning is null
      then 'Nobody got the clan pot right. Everyone has their coins back.' else 'The clan pot is paid out.' end);
  end if;
  return true;
end $$;

-- The starter or a leader calls the pot off before kick-off; everyone gets their coins back.
create or replace function public.cancel_clan_pot(p_user uuid, p_pot uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_pot clan_pots%rowtype;
begin
  select * into v_pot from clan_pots where id = p_pot for update;
  if not found or v_pot.status <> 'open' then raise exception 'pot_closed'; end if;
  if clan_role(v_pot.clan_id, p_user) is null
    or (v_pot.started_by is distinct from p_user and clan_role(v_pot.clan_id, p_user) = 'member') then raise exception 'not_allowed'; end if;
  if (select kickoff from matches where id = v_pot.match_id) <= now() then raise exception 'kicked_off'; end if;
  perform settle_clan_pot(p_pot, null);
  perform clan_news(v_pot.clan_id, p_user, 'called off the clan pot');
end $$;

create or replace function public.delete_clan(p_user uuid, p_clan uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_pot uuid;
begin
  if clan_role(p_clan, p_user) is distinct from 'owner' then raise exception 'not_allowed'; end if;
  perform 1 from clans where id = p_clan for update;
  select id into v_pot from clan_pots where clan_id = p_clan and status = 'open';
  if v_pot is not null then
    if (select m.kickoff from clan_pots p join matches m on m.id = p.match_id where p.id = v_pot) <= now() then raise exception 'pot_running'; end if;
    perform settle_clan_pot(v_pot, null);
  end if;
  if exists (select 1 from clan_war_entries e join clan_wars w on w.id = e.war_id where e.clan_id = p_clan and w.size is not null and w.finished_at is null)
  then raise exception 'war_running'; end if;
  delete from clans where id = p_clan;
end $$;

-- Clan Wars -------------------------------------------------------------------

-- A leader enters the clan for a week. It is paired at once with the waiting clan
-- closest in trophies that shares no member, or waits for the next one.
create or replace function public.enter_clan_war(p_user uuid, p_clan uuid, p_week date, p_lock_at timestamptz) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_other uuid;
  v_war uuid;
begin
  if coalesce(clan_role(p_clan, p_user), 'member') = 'member' then raise exception 'not_allowed'; end if;
  if p_lock_at <= now() then raise exception 'war_started'; end if;
  perform pg_advisory_xact_lock(hashtext('clan_war'), p_week - date '2000-01-01');
  insert into clan_war_entries (week, clan_id) values (p_week, p_clan) on conflict do nothing;
  if not found then raise exception 'already_entered'; end if;
  perform clan_news(p_clan, p_user, 'entered the clan for the next Clan War');
  select e.clan_id into v_other
  from clan_war_entries e join clans o on o.id = e.clan_id
  where e.week = p_week and e.war_id is null and e.clan_id <> p_clan
    and not exists (select 1 from clan_members a join clan_members b on b.user_id = a.user_id where a.clan_id = p_clan and b.clan_id = e.clan_id)
  order by abs(o.trophies - (select trophies from clans where id = p_clan)), e.created_at limit 1;
  if v_other is not null then
    insert into clan_wars (week, clan_a, clan_b) values (p_week, v_other, p_clan) returning id into v_war;
    update clan_war_entries set war_id = v_war where week = p_week and clan_id in (v_other, p_clan);
  end if;
  return v_war;
end $$;

-- Replaces a member's picks that have not kicked off. Fixtures, odds and kick-offs come from the server.
create or replace function public.save_war_picks(p_user uuid, p_clan uuid, p_week date, p_picks jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_p jsonb;
begin
  -- Locks the member, so two saves at once can't add up to more than 5 picks.
  perform 1 from clan_members where clan_id = p_clan and user_id = p_user for update;
  if not found then raise exception 'not_member'; end if;
  delete from clan_war_picks where week = p_week and clan_id = p_clan and user_id = p_user and kickoff > now();
  for v_p in select * from jsonb_array_elements(p_picks) loop
    -- Matches that have started keep their old pick and can't get a new one.
    if (v_p->>'kickoff')::timestamptz > now() then
      insert into clan_war_picks (week, clan_id, user_id, fixture, pick, odds, home, away, kickoff)
      values (p_week, p_clan, p_user, v_p->>'fixture', v_p->>'pick', (v_p->>'odds')::numeric,
              (v_p->>'home')::smallint, (v_p->>'away')::smallint, (v_p->>'kickoff')::timestamptz);
    end if;
  end loop;
  if (select count(*) from clan_war_picks where week = p_week and clan_id = p_clan and user_id = p_user) > 5 then raise exception 'too_many_picks'; end if;
end $$;

-- At the first kick-off: a clan without an opponent gets the Futero House side, line-ups
-- are fixed, and both sides count as many starters as the smaller one has.
create or replace function public.lock_clan_war(p_clan uuid, p_week date, p_lock_at timestamptz) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_entry clan_war_entries%rowtype;
  v_war clan_wars%rowtype;
  v_clan uuid;
begin
  if p_lock_at > now() then raise exception 'too_early'; end if;
  perform pg_advisory_xact_lock(hashtext('clan_war'), p_week - date '2000-01-01');
  select * into v_entry from clan_war_entries where week = p_week and clan_id = p_clan;
  if not found then return null; end if;
  if v_entry.war_id is null then
    insert into clan_wars (week, clan_a, house) values (p_week, p_clan, true) returning * into v_war;
    update clan_war_entries set war_id = v_war.id where week = p_week and clan_id = p_clan;
  else
    select * into v_war from clan_wars where id = v_entry.war_id;
    -- The opponent was deleted before the war started.
    if (v_war.clan_a is null or v_war.clan_b is null) and v_war.size is null and not v_war.house then
      update clan_wars set clan_a = p_clan, clan_b = null, house = true where id = v_war.id returning * into v_war;
    end if;
  end if;
  if v_war.size is not null then return v_war.id; end if;
  foreach v_clan in array array_remove(array[v_war.clan_a, v_war.clan_b], null) loop
    perform sync_clan_lineup(v_clan, p_week);
    insert into clan_war_players (war_id, clan_id, user_id, slot)
    select v_war.id, v_clan, l.user_id, row_number() over (order by l.slot)
    from clan_lineups l join clan_members m on m.clan_id = l.clan_id and m.user_id = l.user_id
    where l.clan_id = v_clan and l.week = p_week and m.joined_at <= p_lock_at
    order by l.slot limit 11;
  end loop;
  update clan_wars set size = least(
    (select count(*) from clan_war_players where war_id = v_war.id and clan_id = v_war.clan_a),
    case when v_war.house then 11 else (select count(*) from clan_war_players where war_id = v_war.id and clan_id = v_war.clan_b) end)
  where id = v_war.id;
  return v_war.id;
end $$;

-- Closes a war once with the points the server worked out. Winners get 30 trophies
-- (15 against the House side), losers lose 20 (none against the House side).
-- Every member with all 5 picks earns coins, starters and bench alike, and XP for the clan.
create or replace function public.finish_clan_war(p_war uuid, p_points_a integer, p_points_b integer) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_war clan_wars%rowtype;
  v_clan uuid;
  v_won boolean;
  v_draw boolean := p_points_a = p_points_b;
  v_player uuid;
  v_active integer;
begin
  select * into v_war from clan_wars where id = p_war for update;
  if not found or v_war.size is null or v_war.finished_at is not null then return false; end if;
  update clan_wars set points_a = p_points_a, points_b = p_points_b, finished_at = now() where id = p_war;
  foreach v_clan in array array_remove(array[v_war.clan_a, v_war.clan_b], null) loop
    v_won := case when v_clan = v_war.clan_a then p_points_a > p_points_b else p_points_b > p_points_a end;
    v_active := 0;
    for v_player in
      select p.user_id from clan_war_picks p where p.week = v_war.week and p.clan_id = v_clan group by p.user_id having count(*) = 5 order by p.user_id
    loop
      v_active := v_active + 1;
      -- One reward a week per player, however many clans they are in.
      perform 1 from profiles where id = v_player for update;
      if not exists (select 1 from coin_ledger l join clan_wars w on w.id = l.ref
                     where l.user_id = v_player and l.kind = 'clan_reward' and w.week = v_war.week) then
        insert into coin_ledger (user_id, kind, amount, ref) values (v_player, 'clan_reward', case when v_won then 100 else 50 end, p_war);
      end if;
    end loop;
    update clans set
      xp = xp + 10 * v_active + case when v_won then 100 when v_draw then 50 else 0 end,
      trophies = greatest(0, trophies + case when v_draw then 5 when v_won then case when v_war.house then 15 else 30 end
                                             when v_war.house then 0 else -20 end)
    where id = v_clan;
    perform clan_news(v_clan, null, 'The Clan War is over. '
      || case when v_draw then 'It ended level at ' when v_won then 'We won ' else 'We lost ' end
      || case when v_clan = v_war.clan_a then p_points_a || '–' || p_points_b else p_points_b || '–' || p_points_a end || '.');
  end loop;
  return true;
end $$;

-- Clan leaderboard, worldwide or for one country: war trophies, plus the members' bets this month.
-- As in the player ranking, only a player's first bets of a day count, as many as a free player has.
create or replace function public.clan_leaderboard(p_country char(2) default null, p_by text default 'trophies', p_limit integer default 100)
returns table (place bigint, clan_id uuid, name text, shape text, symbol text, colour text, country char(2), xp integer,
  trophies integer, members bigint, placed bigint, won bigint)
language sql security definer set search_path = public stable as $$
  with s as (
    select c.*, m.members, coalesce(b.placed, 0) as placed, coalesce(b.won, 0) as won
    from clans c
    join (select cm.clan_id, count(*) as members from clan_members cm group by cm.clan_id) m on m.clan_id = c.id
    left join (
      select cm.clan_id, count(*) as placed, count(*) filter (where bets.status = 'won') as won
      from clan_members cm join (
        select user_id, status, settled_at,
               row_number() over (partition by user_id, (placed_at at time zone 'Europe/Madrid')::date order by placed_at, id) as n
        from bets where placed_at > now() - interval '90 days'
      ) bets on bets.user_id = cm.user_id
      where bets.n <= coalesce((select value from game_settings where key = 'daily_bets_free'), 3) and bets.status in ('won', 'lost', 'void', 'cashed_out')
        and bets.settled_at >= greatest(cm.joined_at, date_trunc('month', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid')
      group by cm.clan_id
    ) b on b.clan_id = c.id
    where p_country is null or c.country = p_country
  )
  select rank() over (order by case when p_by = 'bets' then s.won else s.trophies end desc,
                               case when p_by = 'bets' then -s.placed else s.xp end desc),
         s.id, s.name, s.shape, s.symbol, s.colour, s.country, s.xp, s.trophies, s.members, s.placed, s.won
  from s order by 1, s.created_at limit least(p_limit, 500);
$$;

-- Only the server may call these. The leaderboard and Club check hold nothing private.
do $$
declare f text;
begin
  foreach f in array array['app_setting', 'has_club', 'set_beta_club', 'clan_role', 'clan_news', 'clan_owner_left', 'clan_add_member',
    'create_clan', 'edit_clan', 'set_clan_notice', 'join_clan', 'invite_to_clan', 'answer_clan_request', 'leave_clan', 'remove_clan_member',
    'set_clan_role', 'post_clan_message', 'delete_clan_message', 'report_clan_message', 'betting_form', 'sync_clan_lineup', 'award_clan_crowns', 'clan_team',
    'sync_clan_goal', 'join_clan_pot', 'start_clan_pot', 'settle_clan_pot', 'cancel_clan_pot', 'delete_clan', 'enter_clan_war',
    'save_war_picks', 'lock_clan_war', 'finish_clan_war', 'clan_leaderboard'] loop
    execute format('revoke all on function public.%I from public, anon, authenticated', f);
    execute format('grant execute on function public.%I to service_role', f);
  end loop;
end $$;
