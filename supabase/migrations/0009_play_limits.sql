-- Futero: play limits. Players can lower their daily stake limit at once; a higher
-- limit only applies after 24 hours. Players can take a break (no staking) for 1, 7 or 30 days,
-- which cannot be cut short. Safe to run more than once.

alter table public.profiles add column if not exists pending_stake_limit integer;
alter table public.profiles add column if not exists pending_limit_at timestamptz;
alter table public.profiles add column if not exists break_until timestamptz;

create or replace function public.take_stake(p_user uuid, p_amount integer, p_kind public.ledger_kind, p_ref uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_balance integer;
  v_today integer;
  v_limit integer;
  v_break timestamptz;
begin
  -- A raised limit becomes active once its 24 hours have passed.
  update profiles set daily_stake_limit = pending_stake_limit, pending_stake_limit = null, pending_limit_at = null
    where id = p_user and pending_limit_at is not null and pending_limit_at <= now();
  -- Serialise all stakes of one user so two taps can't both pass the balance check.
  select daily_stake_limit, break_until into v_limit, v_break from profiles where id = p_user for update;
  if not found then raise exception 'no_profile'; end if;
  if v_break is not null and v_break > now() then raise exception 'on_break'; end if;
  if p_amount <= 0 then raise exception 'bad_amount'; end if;
  select coalesce(sum(amount), 0) into v_balance from coin_ledger where user_id = p_user;
  if v_balance < p_amount then raise exception 'insufficient_funds'; end if;
  select coalesce(-sum(amount), 0) into v_today from coin_ledger
    where user_id = p_user and kind in ('stake', 'friend_stake') and created_at > now() - interval '24 hours';
  if v_today + p_amount > v_limit then raise exception 'daily_limit'; end if;
  insert into coin_ledger (user_id, kind, amount, ref) values (p_user, p_kind, -p_amount, p_ref);
end $$;

-- Current limits for the signed-in player (applies a due pending limit first).
create or replace function public.my_limits()
returns table (daily_stake_limit integer, pending_stake_limit integer, pending_limit_at timestamptz, break_until timestamptz, staked_today integer)
language plpgsql security definer set search_path = public as $$
begin
  update profiles p set daily_stake_limit = p.pending_stake_limit, pending_stake_limit = null, pending_limit_at = null
    where p.id = auth.uid() and p.pending_limit_at is not null and p.pending_limit_at <= now();
  return query
    select p.daily_stake_limit, p.pending_stake_limit, p.pending_limit_at,
           case when p.break_until > now() then p.break_until end,
           coalesce((select -sum(l.amount) from coin_ledger l where l.user_id = p.id
                     and l.kind in ('stake', 'friend_stake') and l.created_at > now() - interval '24 hours'), 0)::integer
    from profiles p where p.id = auth.uid();
end $$;
revoke all on function public.my_limits() from public, anon;
grant execute on function public.my_limits() to authenticated;

-- Change the daily stake limit (100–5,000). Lower or equal: at once. Higher: after 24 hours.
create or replace function public.set_stake_limit(p_user uuid, p_limit integer)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_current integer;
begin
  if p_limit is null or p_limit < 100 or p_limit > 5000 then raise exception 'bad_limit'; end if;
  select daily_stake_limit into v_current from profiles where id = p_user for update;
  if not found then raise exception 'no_profile'; end if;
  if p_limit <= v_current then
    update profiles set daily_stake_limit = p_limit, pending_stake_limit = null, pending_limit_at = null where id = p_user;
    return 'now';
  end if;
  update profiles set pending_stake_limit = p_limit, pending_limit_at = now() + interval '24 hours' where id = p_user;
  return 'pending';
end $$;

-- Take a break from staking for 1, 7 or 30 days. Can be extended, never shortened.
create or replace function public.take_break(p_user uuid, p_days integer)
returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  v_until timestamptz;
begin
  if p_days not in (1, 7, 30) then raise exception 'bad_break'; end if;
  update profiles set break_until = greatest(coalesce(break_until, now()), now() + make_interval(days => p_days))
    where id = p_user returning break_until into v_until;
  if not found then raise exception 'no_profile'; end if;
  return v_until;
end $$;

revoke all on function public.take_stake from public, anon, authenticated;
revoke all on function public.set_stake_limit(uuid, integer) from public, anon, authenticated;
revoke all on function public.take_break(uuid, integer) from public, anon, authenticated;
grant execute on function public.take_stake to service_role;
grant execute on function public.set_stake_limit(uuid, integer) to service_role;
grant execute on function public.take_break(uuid, integer) to service_role;
