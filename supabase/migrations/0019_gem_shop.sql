-- Futero: the gem shop. Gems buy looks only. They live in their own ledger, never in
-- coin_ledger, and nothing below turns gems into coins, stats, points or better odds.
-- Nobody can pay for gems yet: the only way in is the one-time beta gift.
-- Needs steps 5 (cards), 10 (mutes), 12 (team mode), 15 (settings) and 16 (duels).
-- Safe to run more than once.

-- Gems each beta tester gets once, on their first visit to the shop. '0' stops the gift.
insert into public.app_settings (key, value) values ('beta_gems', '3000') on conflict (key) do nothing;

create table if not exists public.gem_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  -- 'purchase' and 'refund' are for later, when gems can be bought.
  kind text not null check (kind in ('beta', 'purchase', 'refund', 'spend')),
  amount integer not null check (amount <> 0),
  item text,
  created_at timestamptz not null default now()
);
create index if not exists gem_ledger_user on public.gem_ledger (user_id, created_at desc);
create unique index if not exists gem_ledger_one_gift on public.gem_ledger (user_id) where kind = 'beta';

-- What a player owns, e.g. 'effect:frost' or 'edition:e3~arsenal-14'.
create table if not exists public.gem_items (
  user_id uuid not null references public.profiles on delete cascade,
  item text not null check (char_length(item) between 3 and 60),
  price integer not null check (price > 0),
  -- The player's own number of a limited item, e.g. 37 of 500.
  serial integer,
  bought_at timestamptz not null default now(),
  primary key (user_id, item)
);
create unique index if not exists gem_items_serial on public.gem_items (item, serial) where serial is not null;

-- How many of a limited item are gone. Kept apart from gem_items, so a deleted account
-- never frees its number for somebody else.
create table if not exists public.gem_stock (
  item text primary key,
  sold integer not null default 0 check (sold >= 0)
);

-- What a player shows to others.
create table if not exists public.player_looks (
  user_id uuid primary key references public.profiles on delete cascade,
  effect text,
  frame text,
  name_style text,
  celebration text,
  -- Set by the person watching: they never see anybody's win celebration.
  hide_celebrations boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Lost friend bets ('friend') and duels ('duel') whose celebration was already shown.
create table if not exists public.celebration_views (
  user_id uuid not null references public.profiles on delete cascade,
  source text not null check (source in ('friend', 'duel')),
  ref uuid not null,
  seen_at timestamptz not null default now(),
  primary key (user_id, source, ref)
);

-- A player's own monthly limit for buying gems, in whole euros. No row: no limit set.
-- A lower limit counts at once, a higher one (or none) after 24 hours, like the stake limit.
create table if not exists public.gem_limits (
  user_id uuid primary key references public.profiles on delete cascade,
  euros integer check (euros > 0),
  next_euros integer check (next_euros > 0),
  next_at timestamptz
);

alter table public.gem_ledger enable row level security;
alter table public.gem_items enable row level security;
alter table public.gem_stock enable row level security;
alter table public.player_looks enable row level security;
alter table public.celebration_views enable row level security;
alter table public.gem_limits enable row level security;
revoke all on public.gem_ledger, public.gem_items, public.gem_stock, public.player_looks, public.celebration_views, public.gem_limits from anon, authenticated;
grant select, insert, update, delete on public.gem_ledger, public.gem_items, public.gem_stock, public.player_looks, public.celebration_views, public.gem_limits to service_role;

create or replace function public.gem_balance(p_user uuid) returns integer
language sql security definer set search_path = public stable as $$
  select coalesce(sum(amount), 0)::integer from gem_ledger where user_id = p_user;
$$;

-- Gives the beta gems once per player. Returns the balance.
create or replace function public.claim_beta_gems(p_user uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare v_gift integer := coalesce(app_setting('beta_gems'), '0')::integer;
begin
  if v_gift > 0 then
    insert into gem_ledger (user_id, kind, amount) values (p_user, 'beta', v_gift)
    on conflict (user_id) where kind = 'beta' do nothing;
  end if;
  return gem_balance(p_user);
end $$;

-- Buys an item once. The website's server passes the price and the size of a limited run
-- from its own catalogue. Returns the number for limited items, otherwise null.
create or replace function public.buy_gem_item(p_user uuid, p_item text, p_price integer, p_limit integer default null)
returns integer
language plpgsql security definer set search_path = public as $$
declare v_serial integer;
begin
  if p_price is null or p_price <= 0 or p_limit <= 0 then raise exception 'bad_item'; end if;
  -- One purchase at a time per player, so two taps can't spend the same gems.
  perform 1 from profiles where id = p_user for update;
  if not found then raise exception 'unknown_user'; end if;
  if exists (select 1 from gem_items where user_id = p_user and item = p_item) then raise exception 'already_owned'; end if;
  if gem_balance(p_user) < p_price then raise exception 'insufficient_gems'; end if;
  -- An edition is a look for one footballer, so that footballer has to be in the team (the normal
  -- or the special card). The look stays owned after a release and shows again when bought back.
  if p_item like 'edition:%' and not exists (
    select 1 from squad_players where user_id = p_user and split_part(card, '~', case when card like '%~%' then 2 else 1 end) = split_part(p_item, '~', 2)
  ) then raise exception 'no_footballer'; end if;
  if p_limit is not null then
    insert into gem_stock (item) values (p_item) on conflict do nothing;
    update gem_stock set sold = sold + 1 where item = p_item and sold < p_limit returning sold into v_serial;
    if v_serial is null then raise exception 'sold_out'; end if;
  end if;
  insert into gem_ledger (user_id, kind, amount, item) values (p_user, 'spend', -p_price, p_item);
  insert into gem_items (user_id, item, price, serial) values (p_user, p_item, p_price, v_serial);
  -- Kits are worn through the card shop, which looks in card_items.
  if p_item like 'jersey:%' or p_item like 'logo:%' then
    insert into card_items (user_id, item) values (p_user, p_item) on conflict do nothing;
  end if;
  return v_serial;
end $$;

-- The limit that counts now, and one that waits. The payment step must check it before
-- it takes any money.
create or replace function public.gem_limit(p_user uuid)
returns table (euros integer, next_euros integer, next_at timestamptz)
language sql security definer set search_path = public stable as $$
  select case when l.next_at <= now() then l.next_euros else l.euros end,
         case when l.next_at > now() then l.next_euros end,
         case when l.next_at > now() then l.next_at end
  from gem_limits l where l.user_id = p_user;
$$;

-- Sets the monthly limit; null means no limit.
create or replace function public.set_gem_limit(p_user uuid, p_euros integer) returns void
language plpgsql security definer set search_path = public as $$
declare v_now integer;
begin
  if p_euros is not null and p_euros not in (5, 10, 20, 50, 100) then raise exception 'bad_limit'; end if;
  perform 1 from profiles where id = p_user for update;
  select g.euros into v_now from gem_limit(p_user) g;
  if v_now is null or p_euros <= v_now then
    insert into gem_limits (user_id, euros) values (p_user, p_euros)
    on conflict (user_id) do update set euros = p_euros, next_euros = null, next_at = null;
  else
    update gem_limits set euros = v_now, next_euros = p_euros, next_at = now() + interval '24 hours' where user_id = p_user;
  end if;
end $$;

-- Puts an owned look on, or takes it off with p_id = null.
create or replace function public.wear_look(p_user uuid, p_slot text, p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_slot not in ('effect', 'frame', 'name', 'celebration') then raise exception 'bad_item'; end if;
  if p_id is not null and not exists (select 1 from gem_items where user_id = p_user and item = p_slot || ':' || p_id) then
    raise exception 'not_owned';
  end if;
  insert into player_looks (user_id) values (p_user) on conflict do nothing;
  update player_looks set
    effect = case when p_slot = 'effect' then p_id else effect end,
    frame = case when p_slot = 'frame' then p_id else frame end,
    name_style = case when p_slot = 'name' then p_id else name_style end,
    celebration = case when p_slot = 'celebration' then p_id else celebration end,
    updated_at = now()
  where user_id = p_user;
end $$;

-- What other players see next to a name. Public, like the names themselves.
create or replace function public.looks_for(p_names text[])
returns table (username text, effect text, effect_serial integer, frame text, name_style text)
language sql security definer set search_path = public stable as $$
  select p.username, l.effect, g.serial, l.frame, l.name_style
  from profiles p
  join player_looks l on l.user_id = p.id
  left join gem_items g on g.user_id = p.id and g.item = 'effect:' || l.effect
  where p.username = any (p_names[1:200]);
$$;

create or replace function public.hide_celebrations(p_user uuid, p_hide boolean) returns void
language sql security definer set search_path = public as $$
  insert into player_looks (user_id, hide_celebrations) values (p_user, p_hide)
  on conflict (user_id) do update set hide_celebrations = p_hide, updated_at = now();
$$;

-- The newest win celebration a player still has to watch: somebody beat them in a friend
-- bet or a duel in the last three days. Marks all waiting ones as seen, so a bad weekend
-- brings one celebration and not five. Muted players and hidden celebrations never show.
create or replace function public.next_celebration(p_user uuid)
returns table (source text, ref uuid, winner text, celebration text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if exists (select 1 from player_looks where user_id = p_user and hide_celebrations) then return; end if;
  return query
  with lost as (
    select 'friend'::text as source, f.id as ref, f.winner as by_user, f.settled_at
    from friend_bets f
    where f.status = 'settled' and p_user in (f.challenger, f.opponent) and f.winner <> p_user
      and f.settled_at > now() - interval '3 days'
    union all
    select 'duel', d.id, o.user_id, d.settled_at
    from duel_entries me
    join duels d on d.id = me.duel_id and d.status = 'settled' and d.settled_at > now() - interval '3 days'
    join duel_entries o on o.duel_id = d.id and o.user_id <> p_user
    where me.user_id = p_user
      and case me.side when 'a' then d.score_a < d.score_b else d.score_b < d.score_a end
  ), waiting as (
    select l.source, l.ref, p.username, k.celebration, l.settled_at
    from lost l
    join player_looks k on k.user_id = l.by_user and k.celebration is not null
    join profiles p on p.id = l.by_user
    where not exists (select 1 from celebration_views v where v.user_id = p_user and v.source = l.source and v.ref = l.ref)
      and not exists (select 1 from mutes m where m.user_id = p_user and m.muted = l.by_user)
  ), marked as (
    insert into celebration_views (user_id, source, ref)
    select p_user, w.source, w.ref from waiting w
    on conflict do nothing returning celebration_views.source, celebration_views.ref
  )
  select w.source, w.ref, w.username, w.celebration
  from waiting w join marked m on m.source = w.source and m.ref = w.ref
  order by w.settled_at desc limit 1;
end $$;

revoke all on function public.gem_balance(uuid), public.claim_beta_gems(uuid), public.buy_gem_item(uuid, text, integer, integer),
  public.wear_look(uuid, text, text), public.hide_celebrations(uuid, boolean),
  public.next_celebration(uuid), public.gem_limit(uuid), public.set_gem_limit(uuid, integer), public.looks_for(text[]) from public, anon, authenticated;
grant execute on function public.gem_balance(uuid), public.claim_beta_gems(uuid), public.buy_gem_item(uuid, text, integer, integer),
  public.wear_look(uuid, text, text), public.hide_celebrations(uuid, boolean),
  public.next_celebration(uuid), public.gem_limit(uuid), public.set_gem_limit(uuid, integer) to service_role;
grant execute on function public.looks_for(text[]) to anon, authenticated, service_role;
