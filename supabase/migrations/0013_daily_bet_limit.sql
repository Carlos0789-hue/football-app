-- Futero: a daily limit on how many bets a player can place (Madrid calendar day).
-- Free players and Futero Club members have their own number, kept in game_settings so
-- it can be changed without a new step. Friend bets and Ranked Duels don't count.
-- Safe to run more than once.

create table if not exists public.game_settings (
  key text primary key,
  value integer not null
);
alter table public.game_settings enable row level security;
drop policy if exists "settings are public" on public.game_settings;
create policy "settings are public" on public.game_settings for select using (true);
insert into public.game_settings (key, value) values ('daily_bets_free', 2), ('daily_bets_club', 5)
  on conflict do nothing;

-- Bets placed today and today's limit for a player.
create or replace function public.bet_allowance(p_user uuid)
returns table (used integer, bet_limit integer)
language plpgsql stable security definer set search_path = public as $$
declare
  v_club boolean := false;
begin
  if to_regprocedure('public.has_club(uuid)') is not null then
    execute 'select public.has_club($1)' into v_club using p_user;
  end if;
  return query select
    (select count(*)::integer from bets b where b.user_id = p_user and b.placed_at >= season_day_start()),
    (select value from game_settings where key = case when coalesce(v_club, false) then 'daily_bets_club' else 'daily_bets_free' end);
end $$;

-- Midnight today, Madrid time.
create or replace function public.season_day_start() returns timestamptz
language sql stable as $$
  select (date_trunc('day', now() at time zone 'Europe/Madrid')) at time zone 'Europe/Madrid';
$$;

create or replace function public.take_stake(p_user uuid, p_amount integer, p_kind public.ledger_kind, p_ref uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_balance integer;
  v_today integer;
  v_limit integer;
  v_break timestamptz;
  v_used integer;
  v_bets integer;
begin
  update profiles set daily_stake_limit = pending_stake_limit, pending_stake_limit = null, pending_limit_at = null
    where id = p_user and pending_limit_at is not null and pending_limit_at <= now();
  -- Serialise all stakes of one user so two taps can't both pass the checks.
  select daily_stake_limit, break_until into v_limit, v_break from profiles where id = p_user for update;
  if not found then raise exception 'no_profile'; end if;
  if v_break is not null and v_break > now() then raise exception 'on_break'; end if;
  if p_amount <= 0 then raise exception 'bad_amount'; end if;
  if p_kind = 'stake' then
    -- place_bet inserts the bet row before taking the stake, so it is already counted.
    select used, bet_limit into v_used, v_bets from bet_allowance(p_user);
    if v_used > coalesce(v_bets, 2) then raise exception 'bet_limit'; end if;
  end if;
  select coalesce(sum(amount), 0) into v_balance from coin_ledger where user_id = p_user;
  if v_balance < p_amount then raise exception 'insufficient_funds'; end if;
  select coalesce(-sum(amount), 0) into v_today from coin_ledger
    where user_id = p_user and kind in ('stake', 'friend_stake') and created_at > now() - interval '24 hours';
  if v_today + p_amount > v_limit then raise exception 'daily_limit'; end if;
  insert into coin_ledger (user_id, kind, amount, ref) values (p_user, p_kind, -p_amount, p_ref);
end $$;

revoke all on function public.take_stake from public, anon, authenticated;
revoke all on function public.bet_allowance(uuid) from public, anon, authenticated;
grant execute on function public.take_stake, public.bet_allowance(uuid) to service_role;
grant execute on function public.season_day_start() to anon, authenticated, service_role;
