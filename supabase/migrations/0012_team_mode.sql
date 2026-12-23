-- Futero: team mode. Players buy footballers with coins, field an eleven each
-- gameweek, score points from matches and compete on a team leaderboard.
-- Needs step 5 (teams). Safe to run more than once.
--
-- Money rules: every player gets one free starting budget that can only buy
-- footballers. A purchase uses that budget first, then coins from the wallet.
-- Selling pays back into the budget, never into the wallet, so the free budget
-- can't be turned into betting coins. Only the website's server calls these functions.

alter type public.ledger_kind add value if not exists 'squad_buy';
alter type public.ledger_kind add value if not exists 'squad_reward';

create table if not exists public.squads (
  user_id uuid primary key references public.profiles on delete cascade,
  budget integer not null check (budget >= 0),
  created_at timestamptz not null default now()
);

-- Footballers a player owns. A card is a footballer's id, or 'p3~id' for a special card.
create table if not exists public.squad_players (
  user_id uuid not null references public.squads on delete cascade,
  card text not null check (char_length(card) between 1 and 80),
  paid integer not null check (paid >= 0),
  -- Special cards stay with their owner.
  sellable boolean not null default true,
  -- The gameweek it was bought in: the release value falls from there.
  gameweek integer not null,
  created_at timestamptz not null default now(),
  primary key (user_id, card)
);

-- The line-up from a gameweek on: it stays in place until a later one is saved.
create table if not exists public.squad_lineups (
  user_id uuid not null references public.squads on delete cascade,
  gameweek integer not null check (gameweek > 0),
  formation text not null,
  starters text[] not null check (cardinality(starters) = 11),
  bench text[] not null default '{}' check (cardinality(bench) <= 5),
  captain text,
  saved_at timestamptz not null default now(),
  primary key (user_id, gameweek)
);

create table if not exists public.squad_scores (
  user_id uuid not null references public.squads on delete cascade,
  gameweek integer not null check (gameweek > 0),
  points integer not null,
  coins integer not null check (coins between 0 and 1500),
  detail jsonb not null,
  final boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, gameweek)
);
create index if not exists squad_scores_gameweek on public.squad_scores (gameweek);

create table if not exists public.squad_gameweeks (
  gameweek integer primary key,
  refreshed_at timestamptz not null default now(),
  final boolean not null default false
);

-- Every purchase and sale, for support and to limit stars to one a gameweek.
create table if not exists public.squad_transfers (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.squads on delete cascade,
  gameweek integer not null,
  card text not null,
  kind text not null check (kind in ('buy', 'sell', 'earn')),
  price integer not null,
  from_coins integer not null default 0,
  star boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists squad_transfers_user on public.squad_transfers (user_id, gameweek);

-- Team battles: two players compare their team points in one gameweek. No coins involved.
create table if not exists public.squad_battles (
  id uuid primary key default gen_random_uuid(),
  gameweek integer not null,
  challenger uuid not null references public.profiles on delete cascade,
  opponent uuid not null references public.profiles on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  check (challenger <> opponent)
);
create unique index if not exists squad_battles_once on public.squad_battles
  (gameweek, least(challenger, opponent), greatest(challenger, opponent)) where status <> 'declined';
create index if not exists squad_battles_opponent on public.squad_battles (opponent);
create index if not exists squad_battles_challenger on public.squad_battles (challenger);

alter table public.squads enable row level security;
alter table public.squad_players enable row level security;
alter table public.squad_lineups enable row level security;
alter table public.squad_scores enable row level security;
alter table public.squad_gameweeks enable row level security;
alter table public.squad_transfers enable row level security;
alter table public.squad_battles enable row level security;
-- No policies: the browser never reads these tables. The server shows a rival's
-- line-up only after it has locked.
revoke all on public.squads, public.squad_players, public.squad_lineups, public.squad_scores,
  public.squad_gameweeks, public.squad_transfers, public.squad_battles from anon, authenticated;
grant select, insert, update, delete on public.squads, public.squad_players, public.squad_lineups, public.squad_scores,
  public.squad_gameweeks, public.squad_transfers, public.squad_battles to service_role;

-- Saves the line-up for the open gameweek. The server has checked positions;
-- the database checks that every card is owned.
create or replace function public.squad_save_lineup(
  p_user uuid, p_gameweek integer, p_formation text, p_starters text[], p_bench text[], p_captain text
) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from squads where user_id = p_user for update;
  if not found then raise exception 'no_squad'; end if;
  if exists (
    select 1 from unnest(p_starters || p_bench) c
    where c <> '' and not exists (select 1 from squad_players s where s.user_id = p_user and s.card = c)
  ) then raise exception 'not_owned'; end if;
  insert into squad_lineups (user_id, gameweek, formation, starters, bench, captain)
  values (p_user, p_gameweek, p_formation, p_starters, p_bench, p_captain)
  on conflict (user_id, gameweek) do update set formation = excluded.formation, starters = excluded.starters,
    bench = excluded.bench, captain = excluded.captain, saved_at = now();
end $$;

-- First-time setup: the starting budget, once per player.
create or replace function public.squad_start(p_user uuid, p_budget integer) returns void
language sql security definer set search_path = public as $$
  insert into squads (user_id, budget) values (p_user, p_budget) on conflict do nothing;
$$;

-- Buys one or more cards: [{"card", "price", "star", "sellable"}]. All or nothing.
create or replace function public.squad_buy(p_user uuid, p_gameweek integer, p_cards jsonb, p_max integer)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_card jsonb;
  v_price integer;
  v_budget integer;
  v_balance integer;
  v_coins integer;
begin
  -- Same lock as take_stake: a purchase and a bet can't both spend the last coins.
  perform 1 from profiles where id = p_user for update;
  select budget into v_budget from squads where user_id = p_user for update;
  if not found then raise exception 'no_squad'; end if;

  for v_card in select * from jsonb_array_elements(p_cards) loop
    v_price := (v_card->>'price')::integer;
    if v_price is null or v_price <= 0 then raise exception 'bad_price'; end if;
    if exists (select 1 from squad_players where user_id = p_user and card = v_card->>'card') then raise exception 'already_owned'; end if;
    if (select count(*) from squad_players where user_id = p_user) >= p_max then raise exception 'squad_full'; end if;
    if (v_card->>'star')::boolean and exists (
      select 1 from squad_transfers where user_id = p_user and gameweek = p_gameweek and star and kind = 'buy'
    ) then raise exception 'star_limit'; end if;

    v_coins := greatest(0, v_price - v_budget);
    if v_coins > 0 then
      select coalesce(sum(amount), 0) into v_balance from coin_ledger where user_id = p_user;
      if v_balance < v_coins then raise exception 'insufficient_funds'; end if;
      insert into coin_ledger (user_id, kind, amount) values (p_user, 'squad_buy', -v_coins);
    end if;
    v_budget := v_budget - (v_price - v_coins);
    insert into squad_players (user_id, card, paid, sellable, gameweek)
      values (p_user, v_card->>'card', v_price, (v_card->>'sellable')::boolean, p_gameweek);
    insert into squad_transfers (user_id, gameweek, card, kind, price, from_coins, star)
      values (p_user, p_gameweek, v_card->>'card', 'buy', v_price, v_coins, (v_card->>'star')::boolean);
  end loop;
  update squads set budget = v_budget where user_id = p_user;
end $$;

-- Releases a card for the part of its price the server worked out, never more than was paid. Line-ups that are
-- already locked keep it until their gameweek ends.
create or replace function public.squad_sell(p_user uuid, p_gameweek integer, p_card text, p_amount integer)
returns void
language plpgsql security definer set search_path = public as $$
declare
  l squad_lineups%rowtype;
begin
  if p_amount < 0 then raise exception 'bad_price'; end if;
  perform 1 from squads where user_id = p_user for update;
  delete from squad_players where user_id = p_user and card = p_card and sellable and paid >= p_amount;
  if not found then raise exception 'not_owned'; end if;
  update squads set budget = budget + p_amount where user_id = p_user;
  insert into squad_transfers (user_id, gameweek, card, kind, price) values (p_user, p_gameweek, p_card, 'sell', p_amount);

  select * into l from squad_lineups where user_id = p_user and gameweek <= p_gameweek order by gameweek desc limit 1;
  if found and p_card = any (l.starters || l.bench) then
    insert into squad_lineups (user_id, gameweek, formation, starters, bench, captain)
    values (p_user, p_gameweek, l.formation, array_replace(l.starters, p_card, ''), array_remove(l.bench, p_card),
            nullif(l.captain, p_card))
    on conflict (user_id, gameweek) do update set starters = excluded.starters, bench = excluded.bench,
      captain = excluded.captain, saved_at = now();
  end if;
end $$;

-- Gives an earned special card, once.
create or replace function public.squad_earn(p_user uuid, p_gameweek integer, p_card text, p_max integer)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from squads where user_id = p_user for update;
  if not found then raise exception 'no_squad'; end if;
  if exists (select 1 from squad_players where user_id = p_user and card = p_card) then return false; end if;
  if (select count(*) from squad_players where user_id = p_user) >= p_max then raise exception 'squad_full'; end if;
  insert into squad_players (user_id, card, paid, sellable, gameweek) values (p_user, p_card, 0, false, p_gameweek);
  insert into squad_transfers (user_id, gameweek, card, kind, price) values (p_user, p_gameweek, p_card, 'earn', 0);
  return true;
end $$;

-- Lets one request at a time refresh a gameweek's scores, at most every p_seconds.
create or replace function public.squad_claim_refresh(p_gameweek integer, p_seconds integer) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  insert into squad_gameweeks (gameweek) values (p_gameweek) on conflict do nothing;
  if found then return true; end if;
  update squad_gameweeks set refreshed_at = now()
    where gameweek = p_gameweek and not final and refreshed_at <= now() - make_interval(secs => p_seconds);
  return found;
end $$;

-- Every line-up that counts in a gameweek.
create or replace function public.squad_lineups_for(p_gameweek integer, p_after uuid, p_limit integer)
returns table (user_id uuid, formation text, starters text[], bench text[], captain text)
language sql security definer set search_path = public stable as $$
  select q.user_id, l.formation, l.starters, l.bench, l.captain
  from squads q
  cross join lateral (
    select * from squad_lineups x where x.user_id = q.user_id and x.gameweek <= p_gameweek order by x.gameweek desc limit 1
  ) l
  where p_after is null or q.user_id > p_after
  order by q.user_id
  limit p_limit;
$$;

-- Stores scores: [{"user_id", "points", "coins", "detail"}].
-- A final score pays its coins, exactly once.
create or replace function public.squad_save_scores(p_gameweek integer, p_final boolean, p_scores jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v jsonb;
  v_user uuid;
begin
  for v in select * from jsonb_array_elements(p_scores) loop
    v_user := (v->>'user_id')::uuid;
    insert into squad_scores as s (user_id, gameweek, points, coins, detail, final)
    values (v_user, p_gameweek, (v->>'points')::integer, (v->>'coins')::integer, v->'detail', p_final)
    on conflict (user_id, gameweek) do update set points = excluded.points, coins = excluded.coins,
      detail = excluded.detail, final = excluded.final, updated_at = now()
      where not s.final;
    if found and p_final and (v->>'coins')::integer > 0 then
      insert into coin_ledger (user_id, kind, amount) values (v_user, 'squad_reward', (v->>'coins')::integer);
    end if;
  end loop;
end $$;

create or replace function public.squad_close_gameweek(p_gameweek integer) returns void
language sql security definer set search_path = public as $$
  update squad_gameweeks set final = true, refreshed_at = now() where gameweek = p_gameweek;
$$;

-- Team leaderboard over a range of gameweeks, with the asking player's own row
-- even when it is below the limit. p_usernames narrows it to friends.
create or replace function public.squad_leaderboard(
  p_from integer, p_to integer, p_country char(2) default null, p_usernames text[] default null,
  p_me uuid default null, p_limit integer default 100
) returns table (place bigint, user_id uuid, username text, country char(2), team text, jersey text, logo text, colour text, points bigint, best integer)
language sql security definer set search_path = public stable as $$
  with s as (
    select x.user_id, sum(x.points) as points, max(x.points) as best
    from squad_scores x where x.gameweek between p_from and p_to group by x.user_id
  ), r as (
    select rank() over (order by s.points desc, s.best desc) as place, s.user_id, p.username, p.country,
           t.name as team, t.jersey, t.logo, t.colour, s.points, s.best
    from s join profiles p on p.id = s.user_id
    left join player_cards c on c.user_id = s.user_id
    left join teams t on t.id = c.active_team
    where (p_country is null or p.country = p_country) and (p_usernames is null or p.username = any (p_usernames))
  )
  select * from r where r.place <= least(p_limit, 500) or r.user_id = p_me order by r.place, r.username;
$$;

-- Challenges another player to a team battle in the open gameweek. Both need a team.
create or replace function public.squad_challenge(p_user uuid, p_opponent text, p_gameweek integer) returns void
language plpgsql security definer set search_path = public as $$
declare v_opponent uuid;
begin
  select id into v_opponent from profiles where username = lower(trim(p_opponent));
  if v_opponent is null then raise exception 'unknown_user'; end if;
  if v_opponent = p_user then raise exception 'self_challenge'; end if;
  if not exists (select 1 from squads where user_id = p_user) then raise exception 'no_squad'; end if;
  if not exists (select 1 from squads where user_id = v_opponent) then raise exception 'opponent_no_squad'; end if;
  if (select count(*) from squad_battles where challenger = p_user and gameweek = p_gameweek and status = 'pending') >= 10 then
    raise exception 'too_many';
  end if;
  insert into squad_battles (gameweek, challenger, opponent) values (p_gameweek, p_user, v_opponent);
exception when unique_violation then
  raise exception 'already_challenged';
end $$;

create or replace function public.squad_respond(p_user uuid, p_id uuid, p_gameweek integer, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update squad_battles set status = case when p_accept then 'accepted' else 'declined' end
    where id = p_id and opponent = p_user and status = 'pending' and gameweek = p_gameweek;
  if not found then raise exception 'not_pending'; end if;
end $$;

revoke all on function public.squad_save_lineup, public.squad_start, public.squad_buy, public.squad_sell, public.squad_earn,
  public.squad_claim_refresh, public.squad_lineups_for, public.squad_save_scores, public.squad_close_gameweek,
  public.squad_leaderboard, public.squad_challenge, public.squad_respond from public, anon, authenticated;
grant execute on function public.squad_save_lineup, public.squad_start, public.squad_buy, public.squad_sell, public.squad_earn,
  public.squad_claim_refresh, public.squad_lineups_for, public.squad_save_scores, public.squad_close_gameweek,
  public.squad_leaderboard, public.squad_challenge, public.squad_respond to service_role;
