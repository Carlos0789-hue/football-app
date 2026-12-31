-- Futero: monthly seasons (Europe/Madrid calendar months), season trophies and the
-- season pass. Needs step 7 (trophies). Safe to run more than once.

alter type public.ledger_kind add value if not exists 'pass_reward';

-- Start of the season (month) that contains p_at, Madrid time.
create or replace function public.season_start(p_at timestamptz default now()) returns timestamptz
language sql stable as $$
  select (date_trunc('month', p_at at time zone 'Europe/Madrid')) at time zone 'Europe/Madrid';
$$;

-- Monthly betting leaderboard, now with an end date so past seasons can be read.
drop function if exists public.leaderboard(timestamptz, char, integer);
drop function if exists public.leaderboard(timestamptz, timestamptz, char, integer); -- step 25 changed its columns; recreated below and again in later steps
create or replace function public.leaderboard(
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_country char(2) default null,
  p_limit integer default 100
) returns table (place bigint, user_id uuid, username text, country char(2), placed integer, won integer, profit integer)
language sql security definer set search_path = public stable as $$
  with s as (
    select b.user_id,
           count(*)::integer as placed,
           count(*) filter (where b.status = 'won')::integer as won,
           sum(coalesce(b.payout, 0) - b.stake)::integer as profit
    from bets b
    where b.status in ('won', 'lost', 'void', 'cashed_out')
      and b.settled_at >= coalesce(p_from, season_start())
      and b.settled_at < coalesce(p_to, 'infinity'::timestamptz)
    group by b.user_id
    having count(*) >= 3
  )
  select rank() over (order by s.profit desc, s.won desc) as place,
         s.user_id, p.username, p.country, s.placed, s.won, s.profit
  from s join profiles p on p.id = s.user_id
  where p_country is null or p.country = p_country
  order by place, p.username
  limit least(p_limit, 500);
$$;
grant execute on function public.leaderboard(timestamptz, timestamptz, char, integer) to anon, authenticated;

create table if not exists public.seasons (
  id text primary key check (id ~ '^[0-9]{4}-[0-9]{2}$'),
  closed_at timestamptz not null default now(),
  champions integer not null default 0
);
alter table public.seasons enable row level security;
drop policy if exists "seasons are public" on public.seasons;
create policy "seasons are public" on public.seasons for select using (true);

-- Closes a finished season once: 1st place gets season-champion, 2nd and 3rd
-- season-podium, and whoever topped their own friends (at least one friend qualified)
-- season-friends. With a team-mode gameweek range, the best team-mode total in it
-- gets season-team. Returns false if the season is already closed or not over yet.
drop function if exists public.close_season(text);
create or replace function public.close_season(p_season text, p_team_from integer default null, p_team_to integer default null)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_from timestamptz;
  v_to timestamptz;
begin
  if p_season !~ '^[0-9]{4}-[0-9]{2}$' then raise exception 'bad_season'; end if;
  v_from := (to_date(p_season || '-01', 'YYYY-MM-DD')::timestamp) at time zone 'Europe/Madrid';
  v_to := ((to_date(p_season || '-01', 'YYYY-MM-DD') + interval '1 month')::timestamp) at time zone 'Europe/Madrid';
  -- Wait two hours after the month ends so late settlements still count.
  if now() < v_to + interval '2 hours' then return false; end if;
  insert into seasons (id) values (p_season) on conflict do nothing;
  if not found then return false; end if;

  create temporary table season_board on commit drop as
    select * from leaderboard(v_from, v_to, null, 500);

  insert into trophies (user_id, trophy, season)
    select user_id, case when place = 1 then 'season-champion' else 'season-podium' end, p_season
    from season_board where place <= 3
    on conflict do nothing;

  insert into trophies (user_id, trophy, season)
    select me.user_id, 'season-friends', p_season
    from season_board me
    where exists (
        select 1 from friendships f join season_board o
          on o.user_id = case when f.user_a = me.user_id then f.user_b else f.user_a end
        where f.status = 'accepted' and me.user_id in (f.user_a, f.user_b))
      and not exists (
        select 1 from friendships f join season_board o
          on o.user_id = case when f.user_a = me.user_id then f.user_b else f.user_a end
        where f.status = 'accepted' and me.user_id in (f.user_a, f.user_b) and o.place < me.place)
    on conflict do nothing;

  if p_team_from is not null and to_regclass('public.squad_scores') is not null then
    execute $q$
      insert into trophies (user_id, trophy, season)
      select user_id, 'season-team', $3 from (
        select user_id, rank() over (order by sum(points) desc) as place
        from squad_scores where final and gameweek between $1 and $2
        group by user_id having sum(points) > 0
      ) t where place = 1
      on conflict do nothing
    $q$ using p_team_from, p_team_to, p_season;
  end if;

  update seasons set champions = (select count(*) from season_board where place = 1) where id = p_season;
  return true;
end $$;

-- Season XP: XP earned inside one season (same rules as levels).
create or replace function public.season_xp(p_user uuid, p_from timestamptz, p_to timestamptz)
returns integer
language sql stable security definer set search_path = public as $$
  select (
    coalesce((select sum(case when b.status = 'won' then 20 else 10 end) from bets b
              where b.user_id = p_user and b.status in ('won', 'lost', 'void', 'cashed_out')
                and b.settled_at >= p_from and b.settled_at < p_to), 0)
    + coalesce((select count(*) * 15 from friend_bets f
              where f.status = 'settled' and (f.challenger = p_user or f.opponent = p_user)
                and f.settled_at >= p_from and f.settled_at < p_to), 0)
    + coalesce((select sum(t.xp) from task_claims t where t.user_id = p_user
                and t.claimed_at >= p_from and t.claimed_at < p_to), 0)
  )::integer;
$$;

create table if not exists public.pass_claims (
  user_id uuid not null references public.profiles on delete cascade,
  season text not null,
  track text not null check (track in ('free', 'club')),
  tier integer not null check (tier between 1 and 30),
  coins integer not null default 0,
  item text,
  claimed_at timestamptz not null default now(),
  primary key (user_id, season, track, tier)
);
alter table public.pass_claims enable row level security;
drop policy if exists "own pass claims" on public.pass_claims;
create policy "own pass claims" on public.pass_claims for select using (auth.uid() = user_id);

-- Claims one pass tier in the current season. 150 season XP per tier. Coins only on the
-- free track (max 300 a tier); the Club track gives cosmetic items only and needs Club.
create or replace function public.claim_pass_tier(p_user uuid, p_track text, p_tier integer, p_coins integer, p_item text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_from timestamptz := season_start();
  v_season text := to_char(now() at time zone 'Europe/Madrid', 'YYYY-MM');
  v_club boolean := false;
begin
  if p_track not in ('free', 'club') or p_tier not between 1 and 30 then raise exception 'bad_tier'; end if;
  if p_coins < 0 or p_coins > 300 or (p_track = 'club' and p_coins <> 0) then raise exception 'bad_reward'; end if;
  if season_xp(p_user, v_from, v_from + interval '1 month') < p_tier * 150 then raise exception 'not_reached'; end if;
  if p_track = 'club' then
    if to_regprocedure('public.has_club(uuid)') is not null then
      execute 'select public.has_club($1)' into v_club using p_user;
    end if;
    if not coalesce(v_club, false) then raise exception 'needs_club'; end if;
  end if;
  insert into pass_claims (user_id, season, track, tier, coins, item)
    values (p_user, v_season, p_track, p_tier, p_coins, p_item) on conflict do nothing;
  if not found then return false; end if;
  if p_coins > 0 then
    insert into coin_ledger (user_id, kind, amount) values (p_user, 'pass_reward', p_coins);
  end if;
  return true;
end $$;

revoke all on function public.close_season(text, integer, integer) from public, anon, authenticated;
revoke all on function public.season_xp(uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.claim_pass_tier(uuid, text, integer, integer, text) from public, anon, authenticated;
grant execute on function public.close_season(text, integer, integer), public.season_xp(uuid, timestamptz, timestamptz),
  public.claim_pass_tier(uuid, text, integer, integer, text) to service_role;
grant execute on function public.season_start(timestamptz) to anon, authenticated, service_role;
grant select, insert, update on public.seasons, public.pass_claims to service_role;
