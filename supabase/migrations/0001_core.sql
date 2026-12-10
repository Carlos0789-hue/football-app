-- Futero core schema: profiles, coin ledger, matches, bets, friend bets, communities.
-- Coins are earned only. Every coin movement is a row in coin_ledger; balances are
-- derived from it and every write goes through SECURITY DEFINER functions, so
-- clients can never create coins or pay a bet twice.

create extension if not exists pgcrypto;

-- Profiles ------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null,
  country char(2),
  xp integer not null default 0,
  daily_stake_limit integer not null default 5000 check (daily_stake_limit between 100 and 5000),
  invited_by uuid references public.profiles,
  created_at timestamptz not null default now()
);

-- Coin ledger -----------------------------------------------------------------
create type public.ledger_kind as enum (
  'welcome', 'stake', 'payout', 'friend_stake', 'friend_payout',
  'task_reward', 'level_reward', 'invite_reward', 'ad_reward'
);

create table public.coin_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  kind public.ledger_kind not null,
  amount integer not null check (amount <> 0),
  ref uuid,
  created_at timestamptz not null default now()
);
create index on public.coin_ledger (user_id, created_at desc);
-- A bet or friend bet can be paid to a user only once.
create unique index coin_ledger_one_payout on public.coin_ledger (user_id, ref)
  where kind in ('payout', 'friend_payout');

create view public.wallets with (security_invoker = true) as
  select user_id, sum(amount)::integer as balance from public.coin_ledger group by user_id;

-- Matches ---------------------------------------------------------------------
create type public.match_status as enum ('scheduled', 'live', 'finished', 'abandoned', 'postponed');
create type public.match_tier as enum ('regular', 'top', 'big');

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  provider_id text unique,
  competition text not null,
  matchday integer,
  kickoff timestamptz not null,
  home_club text not null,
  away_club text not null,
  tier public.match_tier not null default 'top',
  status public.match_status not null default 'scheduled',
  minute integer,
  -- Full result for settlement: ft, ht, goals, appeared, corners, cards (see src/lib/engine/rules.ts)
  result jsonb,
  updated_at timestamptz not null default now()
);
create index on public.matches (kickoff);

-- Bets ------------------------------------------------------------------------
create type public.bet_status as enum ('open', 'won', 'lost', 'void', 'cashed_out');

create table public.bets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  stake integer not null check (stake >= 10),
  total_odds numeric(10, 2) not null check (total_odds >= 1.01),
  max_win integer not null,
  boosted boolean not null default false,
  status public.bet_status not null default 'open',
  payout integer,
  placed_at timestamptz not null default now(),
  settled_at timestamptz
);
create index on public.bets (user_id, placed_at desc);

create table public.bet_legs (
  bet_id uuid not null references public.bets on delete cascade,
  match_id uuid not null references public.matches,
  market_id text not null,
  selection_id text not null,
  rule jsonb not null,
  odds numeric(8, 2) not null,
  verdict text check (verdict in ('won', 'lost', 'void')),
  primary key (bet_id, match_id, market_id)
);
create index on public.bet_legs (match_id) where verdict is null;

-- Friend bets -----------------------------------------------------------------
create type public.friend_bet_status as enum ('pending', 'accepted', 'declined', 'settled', 'void');

create table public.friend_bets (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches,
  challenger uuid not null references public.profiles,
  opponent uuid not null references public.profiles,
  challenger_pick text not null check (challenger_pick in ('1', '2')),
  stake integer not null check (stake >= 10),
  status public.friend_bet_status not null default 'pending',
  winner uuid references public.profiles,
  created_at timestamptz not null default now(),
  check (challenger <> opponent)
);

-- Communities -------------------------------------------------------------------
create table public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 30),
  color text not null default '#f5f5f4',
  owner uuid not null references public.profiles,
  created_at timestamptz not null default now()
);

create table public.community_members (
  community_id uuid references public.communities on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

-- Row level security: users read their own money and bets; writes only via functions.
alter table public.profiles enable row level security;
alter table public.coin_ledger enable row level security;
alter table public.matches enable row level security;
alter table public.bets enable row level security;
alter table public.bet_legs enable row level security;
alter table public.friend_bets enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;

create policy "profiles are public" on public.profiles for select using (true);
create policy "edit own profile" on public.profiles for update using (auth.uid() = id)
  with check (auth.uid() = id);
create policy "own ledger" on public.coin_ledger for select using (auth.uid() = user_id);
create policy "matches are public" on public.matches for select using (true);
create policy "own bets" on public.bets for select using (auth.uid() = user_id);
create policy "own legs" on public.bet_legs for select
  using (exists (select 1 from public.bets b where b.id = bet_id and b.user_id = auth.uid()));
create policy "own friend bets" on public.friend_bets for select
  using (auth.uid() in (challenger, opponent));
create policy "communities are public" on public.communities for select using (true);
create policy "members are public" on public.community_members for select using (true);

-- Stops the profile owner from editing fields that affect the economy.
revoke update on public.profiles from authenticated;
grant update (display_name, country) on public.profiles to authenticated;

-- Functions -------------------------------------------------------------------

-- New user: profile + 1,000 welcome coins.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, username, display_name)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'username', 'user_' || substr(new.id::text, 1, 8)),
          coalesce(new.raw_user_meta_data->>'display_name', 'New player'));
  insert into coin_ledger (user_id, kind, amount) values (new.id, 'welcome', 1000);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Locks the user's wallet row and checks balance and the 24-hour stake limit.
create function public.take_stake(p_user uuid, p_amount integer, p_kind public.ledger_kind, p_ref uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_balance integer;
  v_today integer;
  v_limit integer;
begin
  -- Serialise all stakes of one user so two taps can't both pass the balance check.
  select daily_stake_limit into v_limit from profiles where id = p_user for update;
  if not found then raise exception 'no_profile'; end if;
  if p_amount <= 0 then raise exception 'bad_amount'; end if;
  select coalesce(sum(amount), 0) into v_balance from coin_ledger where user_id = p_user;
  if v_balance < p_amount then raise exception 'insufficient_funds'; end if;
  select coalesce(-sum(amount), 0) into v_today from coin_ledger
    where user_id = p_user and kind in ('stake', 'friend_stake') and created_at > now() - interval '24 hours';
  if v_today + p_amount > v_limit then raise exception 'daily_limit'; end if;
  insert into coin_ledger (user_id, kind, amount, ref) values (p_user, p_kind, -p_amount, p_ref);
end $$;
revoke all on function public.take_stake from public, anon, authenticated;

-- Pays a settled bet once; the unique index rejects any second payout.
create function public.pay_out(p_user uuid, p_amount integer, p_kind public.ledger_kind, p_ref uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_amount > 0 then
    insert into coin_ledger (user_id, kind, amount, ref) values (p_user, p_kind, p_amount, p_ref);
  end if;
end $$;
revoke all on function public.pay_out from public, anon, authenticated;
