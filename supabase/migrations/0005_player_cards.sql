-- Futero: every player's personal card, their own teams and the card shop.
-- Stats are worked out by the website's server from settled bets, never sent by
-- the browser. Only the server (service role) can call the functions below.

-- Coins spent in the card shop show up in the ledger as 'shop'.
alter type public.ledger_kind add value if not exists 'shop';

-- One card per player, so nobody can hold several places in the world ranking.
create table if not exists public.player_cards (
  user_id uuid primary key references public.profiles on delete cascade,
  style text not null check (style in ('winger', 'playmaker', 'defender')),
  shirt_name text not null check (char_length(shirt_name) between 1 and 12),
  shirt_number smallint not null check (shirt_number between 1 and 99),
  -- pace, dribbling, passing, shooting, defending, physical
  stats smallint[] not null check (array_length(stats, 1) = 6),
  -- Sum of the stats plus progress to the next points. Orders the world ranking.
  score numeric(8, 2) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists player_cards_score on public.player_cards (score desc);

-- A player's own teams: a name and a kit each. The card wears the active team's kit.
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles on delete cascade,
  name text not null check (char_length(name) between 3 and 24),
  jersey text not null default 'plain',
  logo text not null default 'futero',
  colour text not null default 'black',
  created_at timestamptz not null default now()
);
create index if not exists teams_owner on public.teams (owner, created_at);
alter table public.player_cards add column if not exists active_team uuid references public.teams on delete set null;

-- Jerseys and logos a player owns, e.g. 'jersey:hoops'.
create table if not exists public.card_items (
  user_id uuid not null references public.profiles on delete cascade,
  item text not null,
  bought_at timestamptz not null default now(),
  primary key (user_id, item)
);

alter table public.player_cards enable row level security;
alter table public.teams enable row level security;
alter table public.card_items enable row level security;
drop policy if exists "cards are public" on public.player_cards;
create policy "cards are public" on public.player_cards for select using (true);
drop policy if exists "teams are public" on public.teams;
create policy "teams are public" on public.teams for select using (true);
drop policy if exists "own card items" on public.card_items;
create policy "own card items" on public.card_items for select using (auth.uid() = user_id);
revoke insert, update, delete on public.player_cards, public.teams, public.card_items from anon, authenticated;
grant select on public.player_cards, public.teams, public.card_items to anon, authenticated;
grant select, insert, update, delete on public.player_cards, public.teams, public.card_items to service_role;

-- First-time setup: the card and the player's first team, together.
create or replace function public.create_player_card(
  p_user uuid, p_style text, p_name text, p_number integer, p_team text, p_stats integer[], p_score numeric
) returns void
language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  insert into player_cards (user_id, style, shirt_name, shirt_number, stats, score)
  values (p_user, p_style, p_name, p_number, p_stats, p_score);
  insert into teams (owner, name) values (p_user, p_team) returning id into v_team;
  update player_cards set active_team = v_team where user_id = p_user;
exception when unique_violation then
  raise exception 'card_exists';
end $$;

-- Changes the shirt name, number and the active team's name. The starting style stays fixed.
create or replace function public.edit_player_card(p_user uuid, p_name text, p_number integer, p_team text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update player_cards set shirt_name = p_name, shirt_number = p_number, updated_at = now() where user_id = p_user;
  if not found then raise exception 'no_card'; end if;
  update teams set name = p_team
  where owner = p_user and id = (select active_team from player_cards where user_id = p_user);
end $$;

-- Starts another team and switches to it. A player can have up to five.
create or replace function public.add_team(p_user uuid, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  perform 1 from player_cards where user_id = p_user for update;
  if not found then raise exception 'no_card'; end if;
  if (select count(*) from teams where owner = p_user) >= 5 then raise exception 'team_limit'; end if;
  insert into teams (owner, name) values (p_user, p_name) returning id into v_team;
  update player_cards set active_team = v_team, updated_at = now() where user_id = p_user;
  return v_team;
end $$;

create or replace function public.use_team(p_user uuid, p_team uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from teams where id = p_team and owner = p_user) then raise exception 'unknown_team'; end if;
  update player_cards set active_team = p_team, updated_at = now() where user_id = p_user;
end $$;

create or replace function public.save_card_stats(p_user uuid, p_stats integer[], p_score numeric)
returns void
language sql security definer set search_path = public as $$
  update player_cards set stats = p_stats, score = p_score, updated_at = now()
  where user_id = p_user and (score <> p_score or stats <> p_stats::smallint[]);
$$;

-- Adds an item to the active team's kit, charging its price the first time.
create or replace function public.wear_card_item(p_user uuid, p_slot text, p_item text, p_price integer)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_balance integer;
begin
  if p_slot not in ('jersey', 'logo', 'colour') or p_price < 0 then raise exception 'bad_item'; end if;
  -- Same lock as take_stake: a purchase and a bet can't both spend the last coins.
  perform 1 from profiles where id = p_user for update;
  if not exists (select 1 from player_cards where user_id = p_user) then raise exception 'no_card'; end if;
  if not exists (select 1 from card_items where user_id = p_user and item = p_slot || ':' || p_item) then
    if p_price > 0 then
      select coalesce(sum(amount), 0) into v_balance from coin_ledger where user_id = p_user;
      if v_balance < p_price then raise exception 'insufficient_funds'; end if;
      insert into coin_ledger (user_id, kind, amount) values (p_user, 'shop', -p_price);
    end if;
    insert into card_items (user_id, item) values (p_user, p_slot || ':' || p_item);
  end if;
  update teams set
    jersey = case when p_slot = 'jersey' then p_item else jersey end,
    logo = case when p_slot = 'logo' then p_item else logo end,
    colour = case when p_slot = 'colour' then p_item else colour end
  where owner = p_user and id = (select active_team from player_cards where user_id = p_user);
end $$;

-- A player's place in the world. Players with the same score share the lower place.
create or replace function public.card_standing(p_user uuid)
returns table (place bigint, total bigint)
language sql security definer set search_path = public stable as $$
  select (select count(*) from player_cards o where o.score >= me.score), (select count(*) from player_cards)
  from player_cards me where me.user_id = p_user;
$$;

revoke all on function public.create_player_card, public.edit_player_card, public.save_card_stats,
  public.add_team, public.use_team, public.wear_card_item, public.card_standing from public, anon, authenticated;
grant execute on function public.create_player_card, public.edit_player_card, public.save_card_stats,
  public.add_team, public.use_team, public.wear_card_item, public.card_standing to service_role;
