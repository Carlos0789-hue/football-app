-- Futero: Ranked Duels. Free to play: no coins, only duel trophies. Safe to run more than once.

create table if not exists public.duel_stats (
  user_id uuid primary key references public.profiles on delete cascade,
  rating integer not null default 0 check (rating >= 0),
  wins integer not null default 0,
  losses integer not null default 0,
  draws integer not null default 0
);
alter table public.duel_stats enable row level security;
drop policy if exists "duel stats are public" on public.duel_stats;
create policy "duel stats are public" on public.duel_stats for select using (true);

create table if not exists public.duels (
  id uuid primary key default gen_random_uuid(),
  slate text not null,
  first_kickoff timestamptz not null,
  status text not null default 'open' check (status in ('open', 'settled')),
  score_a integer,
  score_b integer,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

create table if not exists public.duel_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  slate text not null,
  picks jsonb not null,
  first_kickoff timestamptz not null,
  rating integer not null,
  duel_id uuid references public.duels on delete set null,
  side text check (side in ('a', 'b')),
  status text not null default 'waiting' check (status in ('waiting', 'matched', 'void')),
  created_at timestamptz not null default now(),
  unique (user_id, slate)
);
create index if not exists duel_entries_waiting on public.duel_entries (slate, created_at) where status = 'waiting';
alter table public.duels enable row level security;
alter table public.duel_entries enable row level security;
drop policy if exists "own duel entries" on public.duel_entries;
create policy "own duel entries" on public.duel_entries for select using (auth.uid() = user_id);

-- Enter a duel on a slate. Matches at once with the longest-waiting player on the same
-- slate within 300 trophies (any rating after 10 minutes of waiting). At most 3 open entries.
create or replace function public.enter_duel(p_user uuid, p_slate text, p_picks jsonb, p_first_kickoff timestamptz)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_rating integer;
  v_other duel_entries;
  v_duel uuid;
begin
  if p_first_kickoff <= now() then raise exception 'kicked_off'; end if;
  if jsonb_typeof(p_picks) <> 'object' or (select count(*) from jsonb_object_keys(p_picks)) <> 5 then raise exception 'bad_picks'; end if;
  if exists (select 1 from jsonb_each_text(p_picks) where value not in ('1', 'X', '2')) then raise exception 'bad_picks'; end if;
  if (select count(*) from duel_entries e left join duels d on d.id = e.duel_id
      where e.user_id = p_user and (e.status = 'waiting' or (e.status = 'matched' and d.status = 'open'))) >= 3 then
    raise exception 'too_many';
  end if;
  insert into duel_stats (user_id) values (p_user) on conflict do nothing;
  select rating into v_rating from duel_stats where user_id = p_user;

  perform pg_advisory_xact_lock(hashtext(p_slate));
  select * into v_other from duel_entries
    where slate = p_slate and status = 'waiting' and user_id <> p_user
      and (abs(rating - v_rating) <= 300 or created_at < now() - interval '10 minutes')
    order by created_at limit 1 for update;

  if v_other.id is null then
    insert into duel_entries (user_id, slate, picks, first_kickoff, rating) values (p_user, p_slate, p_picks, p_first_kickoff, v_rating);
    return 'waiting';
  end if;
  insert into duels (slate, first_kickoff) values (p_slate, p_first_kickoff) returning id into v_duel;
  update duel_entries set duel_id = v_duel, side = 'a', status = 'matched' where id = v_other.id;
  insert into duel_entries (user_id, slate, picks, first_kickoff, rating, duel_id, side, status)
    values (p_user, p_slate, p_picks, p_first_kickoff, v_rating, v_duel, 'b', 'matched');
  return 'matched';
end $$;

-- Settles a duel once with the correct-pick counts the server worked out from results.
-- Win +30, draw +5, loss -20 (never below 0).
create or replace function public.settle_duel(p_duel uuid, p_score_a integer, p_score_b integer)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_a uuid;
  v_b uuid;
begin
  if p_score_a not between 0 and 5 or p_score_b not between 0 and 5 then raise exception 'bad_score'; end if;
  update duels set status = 'settled', score_a = p_score_a, score_b = p_score_b, settled_at = now()
    where id = p_duel and status = 'open' and first_kickoff < now();
  if not found then return false; end if;
  select user_id into v_a from duel_entries where duel_id = p_duel and side = 'a';
  select user_id into v_b from duel_entries where duel_id = p_duel and side = 'b';
  if p_score_a = p_score_b then
    update duel_stats set rating = rating + 5, draws = draws + 1 where user_id in (v_a, v_b);
  else
    update duel_stats set rating = rating + 30, wins = wins + 1
      where user_id = case when p_score_a > p_score_b then v_a else v_b end;
    update duel_stats set rating = greatest(0, rating - 20), losses = losses + 1
      where user_id = case when p_score_a > p_score_b then v_b else v_a end;
  end if;
  return true;
end $$;

-- Entries still waiting at kick-off of their first match are void (no opponent found).
create or replace function public.void_stale_duel_entries()
returns integer
language sql security definer set search_path = public as $$
  with v as (update duel_entries set status = 'void' where status = 'waiting' and first_kickoff <= now() returning 1)
  select count(*)::integer from v;
$$;

revoke all on function public.enter_duel(uuid, text, jsonb, timestamptz) from public, anon, authenticated;
revoke all on function public.settle_duel(uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.void_stale_duel_entries() from public, anon, authenticated;
grant execute on function public.enter_duel(uuid, text, jsonb, timestamptz), public.settle_duel(uuid, integer, integer),
  public.void_stale_duel_entries() to service_role;
grant select, insert, update on public.duel_stats, public.duels, public.duel_entries to service_role;
