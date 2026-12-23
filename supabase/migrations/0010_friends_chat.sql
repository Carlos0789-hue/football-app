-- Futero: friends and 1:1 chat with emotes and chat bets. Safe to run more than once.

-- One row per pair of players, smaller id first.
create table if not exists public.friendships (
  user_a uuid not null references public.profiles on delete cascade,
  user_b uuid not null references public.profiles on delete cascade,
  requested_by uuid not null references public.profiles on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (user_a, user_b),
  check (user_a < user_b)
);
create index if not exists friendships_b on public.friendships (user_b);
alter table public.friendships enable row level security;
drop policy if exists "own friendships" on public.friendships;
create policy "own friendships" on public.friendships for select using (auth.uid() in (user_a, user_b));

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  sender uuid not null references public.profiles on delete cascade,
  recipient uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('text', 'emote', 'challenge')),
  body text not null default '' check (char_length(body) <= 500),
  friend_bet uuid references public.friend_bets on delete set null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists messages_pair on public.messages (least(sender, recipient), greatest(sender, recipient), id desc);
create index if not exists messages_unread on public.messages (recipient) where read_at is null;
alter table public.messages enable row level security;
drop policy if exists "own messages" on public.messages;
create policy "own messages" on public.messages for select using (auth.uid() in (sender, recipient));

-- Players a user has muted: their messages are hidden from that user.
create table if not exists public.mutes (
  user_id uuid not null references public.profiles on delete cascade,
  muted uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, muted)
);
alter table public.mutes enable row level security;
drop policy if exists "own mutes" on public.mutes;
create policy "own mutes" on public.mutes for select using (auth.uid() = user_id);

create or replace function public.are_friends(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where user_a = least(p_a, p_b) and user_b = greatest(p_a, p_b) and status = 'accepted');
$$;

-- Send a friend request by username. If they already asked you, you become friends.
create or replace function public.request_friend(p_user uuid, p_username text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_other uuid;
  v_row friendships;
begin
  select id into v_other from profiles where username = lower(trim(p_username));
  if v_other is null then raise exception 'unknown_user'; end if;
  if v_other = p_user then raise exception 'self_friend'; end if;
  if (select count(*) from friendships where requested_by = p_user and status = 'pending' and created_at > now() - interval '1 day') >= 30 then
    raise exception 'rate_limited';
  end if;
  select * into v_row from friendships where user_a = least(p_user, v_other) and user_b = greatest(p_user, v_other) for update;
  if found then
    if v_row.status = 'accepted' then return 'friends'; end if;
    if v_row.requested_by = p_user then return 'requested'; end if;
    update friendships set status = 'accepted', accepted_at = now() where user_a = v_row.user_a and user_b = v_row.user_b;
    return 'friends';
  end if;
  insert into friendships (user_a, user_b, requested_by) values (least(p_user, v_other), greatest(p_user, v_other), p_user);
  return 'requested';
end $$;

-- Accept or decline a request, or remove a friend (p_accept = false).
create or replace function public.respond_friend(p_user uuid, p_other uuid, p_accept boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_accept then
    update friendships set status = 'accepted', accepted_at = now()
      where user_a = least(p_user, p_other) and user_b = greatest(p_user, p_other)
        and status = 'pending' and requested_by <> p_user;
  else
    delete from friendships where user_a = least(p_user, p_other) and user_b = greatest(p_user, p_other);
  end if;
end $$;

-- Send a chat message to a friend. At most 20 messages a minute.
create or replace function public.send_message(p_user uuid, p_to uuid, p_kind text, p_body text, p_bet uuid default null)
returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_id bigint;
begin
  if not are_friends(p_user, p_to) then raise exception 'not_friends'; end if;
  if (select count(*) from messages where sender = p_user and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'rate_limited';
  end if;
  if p_kind = 'text' and char_length(trim(coalesce(p_body, ''))) = 0 then raise exception 'empty'; end if;
  if p_kind = 'emote' and p_body !~ '^[a-z_]{2,24}$' then raise exception 'bad_emote'; end if;
  if p_kind = 'challenge' and not exists (
    select 1 from friend_bets where id = p_bet and challenger = p_user and opponent = p_to
  ) then raise exception 'bad_challenge'; end if;
  insert into messages (sender, recipient, kind, body, friend_bet)
    values (p_user, p_to, p_kind, left(trim(coalesce(p_body, '')), 500), case when p_kind = 'challenge' then p_bet end)
    returning id into v_id;
  return v_id;
end $$;

revoke all on function public.request_friend(uuid, text) from public, anon, authenticated;
revoke all on function public.respond_friend(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.send_message(uuid, uuid, text, text, uuid) from public, anon, authenticated;
revoke all on function public.are_friends(uuid, uuid) from public, anon, authenticated;
grant execute on function public.request_friend(uuid, text), public.respond_friend(uuid, uuid, boolean),
  public.send_message(uuid, uuid, text, text, uuid), public.are_friends(uuid, uuid) to service_role;
grant select, insert, update, delete on public.friendships, public.messages, public.mutes to service_role;

-- Players who already played a friend bet together start as friends.
insert into public.friendships (user_a, user_b, requested_by, status, accepted_at)
select distinct least(challenger, opponent), greatest(challenger, opponent), challenger, 'accepted', now()
from public.friend_bets where status in ('accepted', 'settled')
on conflict do nothing;
