-- Futero: cups are either inside a clan or public.
--   Clan cup: one member pays gems, every member can join free.
--   Public cup: a ticket costs gems and always includes that cup's own jersey. Players can
--   also earn the ticket with daily tasks. The winner gets a trophy and a place on the
--   winners list, never gems, coins or anything else of value.
-- Changes step 22, whose private cups were never opened. Needs steps 8 (tasks), 15 (clans)
-- and 19 (gems) too. Safe to run more than once.

alter table public.cups add column if not exists kind text not null default 'clan' check (kind in ('clan', 'public'));
-- Empty for public cups, and once the clan is gone.
alter table public.cups add column if not exists clan_id uuid references public.clans on delete set null;
-- Which public cup this is, e.g. 'winter'. Also the name of its jersey: 'jersey:cup-winter'.
alter table public.cups add column if not exists edition text unique check (edition ~ '^[a-z-]{3,30}$');
-- When tickets for a public cup went on sale. Tasks count from that day.
alter table public.cups add column if not exists opens_at timestamptz;
create index if not exists cups_clan on public.cups (clan_id);

-- A public cup has no upper limit.
alter table public.cups alter column size drop not null;
alter table public.cups drop constraint if exists cups_size_check;
alter table public.cups add constraint cups_size_check check (size between 3 and 64);

alter table public.cup_players alter column seed type integer;
-- How a player got into a public cup.
alter table public.cup_players add column if not exists ticket text check (ticket in ('gems', 'tasks'));

-- Friends' cups are gone.
drop function if exists public.create_cup(uuid, text, integer, text, integer, text, integer, integer);
drop function if exists public.cup_invite(uuid, uuid, text[]);
drop function if exists public.cup_answer(uuid, uuid, boolean);
drop function if exists public.cup_remove(uuid, uuid, text);

-- Pays for a clan cup and opens it to the whole clan. The server passes the price and the
-- clan's size from its own catalogue.
create or replace function public.create_clan_cup(p_user uuid, p_clan uuid, p_name text, p_size integer, p_format text, p_rounds integer, p_competition text, p_picks integer, p_price integer)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_price is null or p_price <= 0 then raise exception 'bad_cup'; end if;
  perform 1 from clans where id = p_clan for update;
  if not found or clan_role(p_clan, p_user) is null then raise exception 'not_member'; end if;
  if (select count(*) from cups where clan_id = p_clan and status in ('open', 'live')) >= 2 then raise exception 'too_many_cups'; end if;
  -- One purchase at a time per player, so two taps can't spend the same gems.
  perform 1 from profiles where id = p_user for update;
  if gem_balance(p_user) < p_price then raise exception 'insufficient_gems'; end if;
  insert into cups (kind, clan_id, host, name, size, format, rounds, competition, picks, price)
    values ('clan', p_clan, p_user, p_name, p_size, p_format, p_rounds, p_competition, p_picks, p_price) returning id into v_id;
  insert into gem_ledger (user_id, kind, amount, item) values (p_user, 'spend', -p_price, 'cup:' || v_id);
  insert into cup_players (cup_id, user_id, status) values (v_id, p_user, 'in');
  perform clan_news(p_clan, p_user, 'paid for a clan cup: ' || p_name || '. Everyone can join free');
  return v_id;
end $$;

-- A member joins a clan cup, or leaves it again, until it starts.
create or replace function public.join_clan_cup(p_user uuid, p_cup uuid, p_join boolean) returns void
language plpgsql security definer set search_path = public as $$
declare c cups;
begin
  select * into c from cups where id = p_cup for update;
  if c.id is null or c.kind <> 'clan' or (p_join and clan_role(c.clan_id, p_user) is null) then raise exception 'no_cup'; end if;
  if c.status <> 'open' then raise exception 'cup_started'; end if;
  if c.host = p_user then raise exception 'host_stays'; end if;
  if not p_join then
    delete from cup_players where cup_id = p_cup and user_id = p_user;
  elsif (select count(*) from cup_players where cup_id = p_cup and user_id <> p_user) >= c.size then
    raise exception 'cup_full';
  else
    insert into cup_players (cup_id, user_id, status) values (p_cup, p_user, 'in') on conflict do nothing;
  end if;
end $$;

-- A clan cup that hasn't started after 14 days, or has lost its clan, closes by itself. The gems go back.
create or replace function public.close_stale_cups() returns integer
language sql security definer set search_path = public as $$
  with gone as (
    update cups set status = 'cancelled', finished_at = now()
    where kind = 'clan' and status = 'open' and (created_at < now() - interval '14 days' or host is null or clan_id is null) returning id, host, price
  ), back as (
    insert into gem_ledger (user_id, kind, amount, item) select host, 'refund', price, 'cup:' || id from gone where host is not null returning 1
  )
  select count(*)::integer from gone;
$$;

create or replace function public.start_cup(p_user uuid, p_cup uuid, p_matches text[], p_first timestamptz, p_last timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare
  c cups;
  v_n integer;
  -- Who meets whom, by drawn number. The first numbers get the free places.
  v_order integer[];
  v_rounds integer;
begin
  c := cup_for_host(p_user, p_cup);
  -- Whoever has left the clan since joining doesn't play. The player who paid always does.
  delete from cup_players where cup_id = c.id and user_id <> p_user and clan_role(c.clan_id, user_id) is null;
  select count(*) into v_n from cup_players where cup_id = c.id;
  if v_n < 3 then raise exception 'too_few_players'; end if;
  update cup_players p set seed = d.n
    from (select user_id, row_number() over (order by random()) as n from cup_players where cup_id = c.id) d
    where p.cup_id = c.id and p.user_id = d.user_id;
  if c.format = 'knockout' then
    v_rounds := greatest(2, ceil(log(2, v_n))::integer);
    -- Built up round by round, so the free places end up far apart: 1,2 then 1,4,3,2 then 1,8,5,4,3,6,7,2 ...
    v_order := array[1, 2];
    for i in 2..v_rounds loop
      select array_agg(x order by o, side) into v_order from (
        select o, side, case when (o % 2 = 1) = (side = 1) then n else 2 ^ i + 1 - n end::integer as x
        from unnest(v_order) with ordinality t(n, o), generate_series(1, 2) side) q;
    end loop;
    insert into cup_ties (cup_id, round, slot, a, b, bye, winner)
      select c.id, 1, i, coalesce(x.user_id, y.user_id), case when x.user_id is not null then y.user_id end,
             x.user_id is null or y.user_id is null, case when x.user_id is null or y.user_id is null then coalesce(x.user_id, y.user_id) end
      from generate_series(1, cardinality(v_order) / 2) i
      left join cup_players x on x.cup_id = c.id and x.seed = v_order[2 * i - 1]
      left join cup_players y on y.cup_id = c.id and y.seed = v_order[2 * i];
  end if;
  update cups set status = 'live', round = 1,
    rounds = case when c.format = 'knockout' then v_rounds else c.rounds end
    where id = c.id;
  perform open_cup_round(c.id, 1, p_matches, p_first, p_last);
end $$;

-- Puts a public cup on sale with its first round. Doing it twice changes nothing.
create or replace function public.open_public_cup(p_edition text, p_name text, p_opens timestamptz, p_rounds integer, p_competition text, p_price integer, p_matches text[], p_first timestamptz, p_last timestamptz)
returns void
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_opens > now() then raise exception 'bad_cup'; end if;
  insert into cups (kind, edition, opens_at, name, format, rounds, competition, picks, price, status, round)
    values ('public', p_edition, p_opens, p_name, 'league', p_rounds, p_competition, cardinality(p_matches), p_price, 'live', 1)
    on conflict (edition) do nothing returning id into v_id;
  if v_id is not null then perform open_cup_round(v_id, 1, p_matches, p_first, p_last); end if;
end $$;

-- Daily tasks a player finished since tickets went on sale.
create or replace function public.cup_tasks_done(p_user uuid, p_cup uuid) returns integer
language sql security definer set search_path = public stable as $$
  select count(*)::integer from task_claims t join cups c on c.id = p_cup
  where t.user_id = p_user and t.day >= (c.opens_at at time zone 'Europe/Madrid')::date;
$$;

-- Uses a ticket: paid with gems, or with p_tasks daily tasks when that is given. Entry closes
-- at the first kick-off. Either way the player keeps the cup's jersey.
create or replace function public.enter_public_cup(p_user uuid, p_cup uuid, p_tasks integer default null) returns void
language plpgsql security definer set search_path = public as $$
declare c cups;
begin
  -- Locks the cup, so every player gets a number of their own.
  select * into c from cups where id = p_cup for update;
  if c.id is null or c.kind <> 'public' then raise exception 'no_cup'; end if;
  if c.status <> 'live' or c.round <> 1 or not exists (select 1 from cup_rounds where cup_id = c.id and round = 1 and first_kickoff > now()) then raise exception 'entry_closed'; end if;
  perform 1 from profiles where id = p_user for update;
  if not found then raise exception 'unknown_user'; end if;
  if exists (select 1 from cup_players where cup_id = c.id and user_id = p_user) then raise exception 'already_in'; end if;
  if p_tasks is not null then
    if p_tasks < 1 or cup_tasks_done(p_user, c.id) < p_tasks then raise exception 'tasks_missing'; end if;
  else
    if gem_balance(p_user) < c.price then raise exception 'insufficient_gems'; end if;
    insert into gem_ledger (user_id, kind, amount, item) values (p_user, 'spend', -c.price, 'cup:' || c.id);
  end if;
  insert into cup_players (cup_id, user_id, status, seed, ticket)
    values (c.id, p_user, 'in', (select coalesce(max(seed), 0) + 1 from cup_players where cup_id = c.id), case when p_tasks is null then 'gems' else 'tasks' end);
  insert into card_items (user_id, item) values (p_user, 'jersey:cup-' || c.edition) on conflict do nothing;
end $$;

-- With fewer than three players there is no cup: the gems go back, and the jerseys stay.
create or replace function public.close_empty_public_cup(p_cup uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare c cups;
begin
  select * into c from cups where id = p_cup for update;
  if c.kind is distinct from 'public' or c.status <> 'live' or c.round <> 1
    or exists (select 1 from cup_rounds where cup_id = p_cup and round = 1 and first_kickoff > now())
    or (select count(*) from cup_players where cup_id = p_cup) >= 3 then return false; end if;
  update cups set status = 'cancelled', finished_at = now() where id = p_cup;
  insert into gem_ledger (user_id, kind, amount, item)
    select user_id, 'refund', c.price, 'cup:' || p_cup from cup_players where cup_id = p_cup and ticket = 'gems';
  return true;
end $$;

-- The table of a public cup after its finished rounds: the best 50 and the player asking.
-- The same order as in finish_cup_round().
create or replace function public.cup_table(p_cup uuid, p_user uuid)
returns table (username text, place bigint, score bigint, players bigint)
language sql security definer set search_path = public stable as $$
  with done as (select round from cup_rounds where cup_id = p_cup and done_at is not null),
  sums as (
    select p.user_id, p.seed, coalesce(sum(k.score), 0) as score, coalesce(sum(case when d.round is null then 0 else coalesce(k.goals_off, 20) end), 0) as off
    from cup_players p left join done d on true
    left join cup_picks k on k.cup_id = p.cup_id and k.round = d.round and k.user_id = p.user_id
    where p.cup_id = p_cup group by p.user_id, p.seed),
  ranked as (select *, row_number() over (order by score desc, off, seed) as place, count(*) over () as players from sums)
  select f.username, r.place, r.score, r.players from ranked r join profiles f on f.id = r.user_id
  where r.place <= 50 or r.user_id = p_user order by r.place;
$$;

-- As in step 22, with a trophy of its own for each kind of cup.
create or replace function public.finish_cup_round(p_cup uuid, p_round integer, p_scores jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  c cups;
  v_ties integer;
  v_winner uuid;
begin
  select * into c from cups where id = p_cup for update;
  if c.status is distinct from 'live' or c.round <> p_round then return false; end if;
  update cup_rounds set done_at = now() where cup_id = p_cup and round = p_round and done_at is null and last_kickoff < now();
  if not found then return false; end if;
  update cup_picks k set score = (s.value ->> 0)::integer, goals_off = (s.value ->> 1)::integer
    from jsonb_each(p_scores) s where k.cup_id = p_cup and k.round = p_round and k.user_id = s.key::uuid;

  if c.format = 'knockout' then
    update cup_ties t set winner = (
      select p.user_id from cup_players p
      left join cup_picks k on k.cup_id = p.cup_id and k.round = t.round and k.user_id = p.user_id
      where p.cup_id = t.cup_id and p.user_id in (t.a, t.b)
      order by k.score desc nulls last, k.goals_off nulls last, k.saved_at nulls last, p.seed limit 1)
    where t.cup_id = p_cup and t.round = p_round and not t.bye;
    select count(*) into v_ties from cup_ties where cup_id = p_cup and round = p_round;
    if v_ties > 1 then
      insert into cup_ties (cup_id, round, slot, a, b)
        select p_cup, p_round + 1, (x.slot + 1) / 2, x.winner, y.winner
        from cup_ties x join cup_ties y on y.cup_id = x.cup_id and y.round = x.round and y.slot = x.slot + 1
        where x.cup_id = p_cup and x.round = p_round and x.slot % 2 = 1;
    else
      select winner into v_winner from cup_ties where cup_id = p_cup and round = p_round;
    end if;
  elsif p_round = c.rounds then
    -- A missed round counts as 0 correct and 20 goals off.
    select p.user_id into v_winner from cup_players p
      cross join generate_series(1, c.rounds) r
      left join cup_picks k on k.cup_id = p.cup_id and k.round = r and k.user_id = p.user_id
      where p.cup_id = p_cup group by p.user_id, p.seed
      order by sum(coalesce(k.score, 0)) desc, sum(coalesce(k.goals_off, 20)), p.seed limit 1;
  end if;

  if p_round < c.rounds then
    update cups set round = p_round + 1 where id = p_cup;
    return true;
  end if;
  -- Nobody wins a trophy for a cup in which nobody ever picked.
  if not exists (select 1 from cup_picks where cup_id = p_cup and user_id = v_winner) then v_winner := null; end if;
  update cups set status = 'done', winner = v_winner, finished_at = now() where id = p_cup;
  if v_winner is not null then
    insert into trophies (user_id, trophy, season, label) values (v_winner, c.kind || '-cup', 'cup-' || p_cup, c.name) on conflict do nothing;
  end if;
  return true;
end $$;

do $$ declare f text; begin
  foreach f in array array[
    'create_clan_cup(uuid, uuid, text, integer, text, integer, text, integer, integer)', 'join_clan_cup(uuid, uuid, boolean)', 'close_stale_cups()',
    'start_cup(uuid, uuid, text[], timestamptz, timestamptz)', 'finish_cup_round(uuid, integer, jsonb)',
    'open_public_cup(text, text, timestamptz, integer, text, integer, text[], timestamptz, timestamptz)', 'cup_tasks_done(uuid, uuid)',
    'enter_public_cup(uuid, uuid, integer)', 'close_empty_public_cup(uuid)', 'cup_table(uuid, uuid)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
    execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
end $$;
