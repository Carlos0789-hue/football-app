-- Futero: private cups. One player pays gems to set up a cup for their friends, who join
-- free. Nobody can win coins or gems: the winner gets a trophy with the cup's name.
-- Needs steps 7 (trophies), 10 (friends) and 19 (gems). Safe to run more than once.

create table if not exists public.cups (
  id uuid primary key default gen_random_uuid(),
  -- Empty once the host's account is deleted. The cup goes on without them.
  host uuid references public.profiles on delete set null,
  name text not null check (char_length(name) between 3 and 24),
  size smallint not null check (size in (8, 16)),
  format text not null check (format in ('knockout', 'league')),
  -- Rounds of a league. A knockout works out its own.
  rounds smallint not null check (rounds between 1 and 10),
  competition text not null check (char_length(competition) between 2 and 40),
  picks smallint not null check (picks in (3, 5, 8)),
  price integer not null check (price > 0),
  status text not null default 'open' check (status in ('open', 'live', 'done', 'cancelled')),
  round smallint not null default 0,
  winner uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists cups_host on public.cups (host);

create table if not exists public.cup_players (
  cup_id uuid not null references public.cups on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'in')),
  -- Drawn at the start.
  seed smallint,
  created_at timestamptz not null default now(),
  primary key (cup_id, user_id)
);
create index if not exists cup_players_user on public.cup_players (user_id);

create table if not exists public.cup_rounds (
  cup_id uuid not null references public.cups on delete cascade,
  round smallint not null,
  matches text[] not null,
  first_kickoff timestamptz not null,
  last_kickoff timestamptz not null,
  done_at timestamptz,
  primary key (cup_id, round)
);

create table if not exists public.cup_picks (
  cup_id uuid not null,
  round smallint not null,
  user_id uuid not null references public.profiles on delete cascade,
  picks jsonb not null,
  -- Tiebreak: how many goals the player expects in all matches of the round together.
  goals smallint not null check (goals between 0 and 80),
  saved_at timestamptz not null default now(),
  score smallint,
  goals_off smallint,
  primary key (cup_id, round, user_id),
  foreign key (cup_id, round) references public.cup_rounds on delete cascade
);

create table if not exists public.cup_ties (
  cup_id uuid not null references public.cups on delete cascade,
  round smallint not null,
  slot smallint not null,
  a uuid references public.profiles on delete set null,
  b uuid references public.profiles on delete set null,
  bye boolean not null default false,
  winner uuid references public.profiles on delete set null,
  primary key (cup_id, round, slot)
);

alter table public.cups enable row level security;
alter table public.cup_players enable row level security;
alter table public.cup_rounds enable row level security;
alter table public.cup_picks enable row level security;
alter table public.cup_ties enable row level security;
revoke all on public.cups, public.cup_players, public.cup_rounds, public.cup_picks, public.cup_ties from anon, authenticated;
grant select, insert, update, delete on public.cups, public.cup_players, public.cup_rounds, public.cup_picks, public.cup_ties to service_role;

-- The cabinet shows the cup's own name, so the trophy keeps it.
alter table public.trophies add column if not exists label text check (char_length(label) <= 40);
alter table public.trophies drop constraint if exists trophies_season_check;
alter table public.trophies add constraint trophies_season_check
  check (season ~ '^([0-9]{4}-(0[1-9]|1[0-2]|W[0-5][0-9])|cup-[0-9a-f-]{36})?$');

-- Pays for a cup and opens it. The server passes the price from its own catalogue.
create or replace function public.create_cup(p_user uuid, p_name text, p_size integer, p_format text, p_rounds integer, p_competition text, p_picks integer, p_price integer)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_price is null or p_price <= 0 then raise exception 'bad_cup'; end if;
  -- One purchase at a time per player, so two taps can't spend the same gems.
  perform 1 from profiles where id = p_user for update;
  if not found then raise exception 'unknown_user'; end if;
  if (select count(*) from cups where host = p_user and status in ('open', 'live')) >= 3 then raise exception 'too_many_cups'; end if;
  if gem_balance(p_user) < p_price then raise exception 'insufficient_gems'; end if;
  insert into cups (host, name, size, format, rounds, competition, picks, price)
    values (p_user, p_name, p_size, p_format, p_rounds, p_competition, p_picks, p_price) returning id into v_id;
  insert into gem_ledger (user_id, kind, amount, item) values (p_user, 'spend', -p_price, 'cup:' || v_id);
  insert into cup_players (cup_id, user_id, status) values (v_id, p_user, 'in');
  return v_id;
end $$;

-- The cup, locked, if it is still open and this player is the host.
create or replace function public.cup_for_host(p_user uuid, p_cup uuid) returns public.cups
language plpgsql security definer set search_path = public as $$
declare c cups;
begin
  select * into c from cups where id = p_cup for update;
  if c.id is null then raise exception 'no_cup'; end if;
  if c.host is distinct from p_user then raise exception 'not_host'; end if;
  if c.status <> 'open' then raise exception 'cup_started'; end if;
  return c;
end $$;

-- Only friends can be invited. Returns how many invitations went out.
create or replace function public.cup_invite(p_user uuid, p_cup uuid, p_names text[]) returns integer
language plpgsql security definer set search_path = public as $$
declare c cups; v_n integer;
begin
  c := cup_for_host(p_user, p_cup);
  insert into cup_players (cup_id, user_id)
    select c.id, p.id from profiles p where p.username = any (p_names[1:40]) and are_friends(p_user, p.id)
    on conflict do nothing;
  get diagnostics v_n = row_count;
  if (select count(*) from cup_players where cup_id = c.id) > 40 then raise exception 'too_many_invites'; end if;
  return v_n;
end $$;

-- Accepts an invitation, or says no. Before the start a player can also leave again.
create or replace function public.cup_answer(p_user uuid, p_cup uuid, p_yes boolean) returns void
language plpgsql security definer set search_path = public as $$
declare c cups;
begin
  select * into c from cups where id = p_cup for update;
  if c.id is null or not exists (select 1 from cup_players where cup_id = p_cup and user_id = p_user) then raise exception 'no_cup'; end if;
  if c.status <> 'open' then raise exception 'cup_started'; end if;
  if c.host = p_user then raise exception 'host_stays'; end if;
  if not p_yes then
    delete from cup_players where cup_id = p_cup and user_id = p_user;
  elsif (select count(*) from cup_players where cup_id = p_cup and status = 'in' and user_id <> p_user) >= c.size then
    raise exception 'cup_full';
  else
    update cup_players set status = 'in' where cup_id = p_cup and user_id = p_user;
  end if;
end $$;

create or replace function public.cup_remove(p_user uuid, p_cup uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform cup_for_host(p_user, p_cup);
  delete from cup_players where cup_id = p_cup and user_id <> p_user and user_id = (select id from profiles where username = p_name);
end $$;

-- Before the start the host gets every gem back.
create or replace function public.cancel_cup(p_user uuid, p_cup uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare c cups;
begin
  c := cup_for_host(p_user, p_cup);
  update cups set status = 'cancelled', finished_at = now() where id = c.id;
  insert into gem_ledger (user_id, kind, amount, item) values (p_user, 'refund', c.price, 'cup:' || c.id);
  return c.price;
end $$;

-- A cup that hasn't started after 14 days closes by itself, and the host gets the gems back.
create or replace function public.close_stale_cups() returns integer
language sql security definer set search_path = public as $$
  with gone as (
    update cups set status = 'cancelled', finished_at = now()
    where status = 'open' and (created_at < now() - interval '14 days' or host is null) returning id, host, price
  ), back as (
    insert into gem_ledger (user_id, kind, amount, item) select host, 'refund', price, 'cup:' || id from gone where host is not null returning 1
  )
  select count(*)::integer from gone;
$$;

-- Opens a round with matches the server picked. Doing it twice changes nothing.
create or replace function public.open_cup_round(p_cup uuid, p_round integer, p_matches text[], p_first timestamptz, p_last timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare c cups;
begin
  select * into c from cups where id = p_cup for update;
  if c.status is distinct from 'live' or c.round <> p_round then return; end if;
  if p_first <= now() or p_last < p_first or cardinality(p_matches) <> c.picks then raise exception 'bad_round'; end if;
  insert into cup_rounds (cup_id, round, matches, first_kickoff, last_kickoff) values (p_cup, p_round, p_matches, p_first, p_last) on conflict do nothing;
end $$;

-- Draws the players and opens the first round. Open invitations lapse.
create or replace function public.start_cup(p_user uuid, p_cup uuid, p_matches text[], p_first timestamptz, p_last timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare
  c cups;
  v_n integer;
  -- Who meets whom, by drawn number. The first numbers get the free places.
  v_order integer[];
begin
  c := cup_for_host(p_user, p_cup);
  delete from cup_players where cup_id = c.id and status = 'invited';
  select count(*) into v_n from cup_players where cup_id = c.id;
  if v_n < 3 then raise exception 'too_few_players'; end if;
  update cup_players p set seed = d.n
    from (select user_id, row_number() over (order by random()) as n from cup_players where cup_id = c.id) d
    where p.cup_id = c.id and p.user_id = d.user_id;
  if c.format = 'knockout' then
    v_order := case
      when v_n <= 4 then array[1, 4, 3, 2]
      when v_n <= 8 then array[1, 8, 5, 4, 3, 6, 7, 2]
      else array[1, 16, 9, 8, 5, 12, 13, 4, 3, 14, 11, 6, 7, 10, 15, 2] end;
    insert into cup_ties (cup_id, round, slot, a, b, bye, winner)
      select c.id, 1, i, coalesce(x.user_id, y.user_id), case when x.user_id is not null then y.user_id end,
             x.user_id is null or y.user_id is null, case when x.user_id is null or y.user_id is null then coalesce(x.user_id, y.user_id) end
      from generate_series(1, cardinality(v_order) / 2) i
      left join cup_players x on x.cup_id = c.id and x.seed = v_order[2 * i - 1]
      left join cup_players y on y.cup_id = c.id and y.seed = v_order[2 * i];
  end if;
  update cups set status = 'live', round = 1,
    rounds = case when c.format = 'knockout' then case when v_n <= 4 then 2 when v_n <= 8 then 3 else 4 end else c.rounds end
    where id = c.id;
  perform open_cup_round(c.id, 1, p_matches, p_first, p_last);
end $$;

-- Saves a player's picks until the round's first kick-off. They can be changed until then.
create or replace function public.save_cup_picks(p_user uuid, p_cup uuid, p_round integer, p_picks jsonb, p_goals integer) returns void
language plpgsql security definer set search_path = public as $$
declare c cups; r cup_rounds;
begin
  select * into c from cups where id = p_cup for share;
  if c.id is null or not exists (select 1 from cup_players where cup_id = p_cup and user_id = p_user and status = 'in') then raise exception 'no_cup'; end if;
  select * into r from cup_rounds where cup_id = p_cup and round = p_round;
  if c.status <> 'live' or c.round <> p_round or r.cup_id is null or r.first_kickoff <= now() then raise exception 'round_locked'; end if;
  if c.format = 'knockout' and not exists (select 1 from cup_ties where cup_id = p_cup and round = p_round and not bye and p_user in (a, b)) then
    raise exception 'not_playing';
  end if;
  if jsonb_typeof(p_picks) <> 'object'
    or (select array_agg(k order by k) from jsonb_object_keys(p_picks) k) is distinct from (select array_agg(m order by m) from unnest(r.matches) m)
    or exists (select 1 from jsonb_each_text(p_picks) where value not in ('1', 'X', '2')) then raise exception 'bad_picks'; end if;
  insert into cup_picks (cup_id, round, user_id, picks, goals) values (p_cup, p_round, p_user, p_picks, p_goals)
  on conflict (cup_id, round, user_id) do update set picks = excluded.picks, goals = excluded.goals, saved_at = now();
end $$;

-- Closes a round once, with the scores the server worked out: {"<user>": [correct, goals off]}.
-- A tie goes to more correct picks, then the closer goals guess, then who picked first, then the draw.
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
    insert into trophies (user_id, trophy, season, label) values (v_winner, 'private-cup', 'cup-' || p_cup, c.name) on conflict do nothing;
  end if;
  return true;
end $$;

do $$ declare f text; begin
  foreach f in array array[
    'create_cup(uuid, text, integer, text, integer, text, integer, integer)', 'cup_for_host(uuid, uuid)', 'cup_invite(uuid, uuid, text[])',
    'cup_answer(uuid, uuid, boolean)', 'cup_remove(uuid, uuid, text)', 'cancel_cup(uuid, uuid)', 'close_stale_cups()',
    'open_cup_round(uuid, integer, text[], timestamptz, timestamptz)', 'start_cup(uuid, uuid, text[], timestamptz, timestamptz)',
    'save_cup_picks(uuid, uuid, integer, jsonb, integer)', 'finish_cup_round(uuid, integer, jsonb)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
    execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
end $$;
