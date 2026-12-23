-- Futero: placing bets, settling them and cashing out, all in the database.
-- Only the website's server (service role) can call these functions. It re-prices
-- every bet with the game engine first, so players can never choose their own odds.

alter table public.bet_legs
  add column if not exists label text,
  add column if not exists market_name text,
  add column if not exists match_label text,
  add column if not exists kickoff timestamptz;

-- Places a bet: records the matches, the bet and its legs, and takes the stake,
-- in one transaction. Fails as a whole if the balance or daily limit is not enough.
create or replace function public.place_bet(
  p_user uuid, p_stake integer, p_total_odds numeric, p_max_win integer, p_legs jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_bet uuid;
  v_leg jsonb;
  v_match uuid;
begin
  if jsonb_array_length(p_legs) < 1 or jsonb_array_length(p_legs) > 12 then raise exception 'bad_legs'; end if;
  insert into bets (user_id, stake, total_odds, max_win)
  values (p_user, p_stake, p_total_odds, p_max_win) returning id into v_bet;

  for v_leg in select * from jsonb_array_elements(p_legs) loop
    if (v_leg->>'kickoff')::timestamptz <= now() then raise exception 'kicked_off'; end if;
    insert into matches (provider_id, competition, kickoff, home_club, away_club, tier)
    values (v_leg->>'provider_id', v_leg->>'competition', (v_leg->>'kickoff')::timestamptz,
            v_leg->>'home_club', v_leg->>'away_club', (v_leg->>'tier')::match_tier)
    on conflict (provider_id) do update set kickoff = excluded.kickoff
    returning id into v_match;

    insert into bet_legs (bet_id, match_id, market_id, selection_id, rule, odds, label, market_name, match_label, kickoff)
    values (v_bet, v_match, v_leg->>'market_id', v_leg->>'selection_id', v_leg->'rule',
            (v_leg->>'odds')::numeric, v_leg->>'label', v_leg->>'market_name', v_leg->>'match_label',
            (v_leg->>'kickoff')::timestamptz);
  end loop;

  perform take_stake(p_user, p_stake, 'stake', v_bet);
  return v_bet;
end $$;

-- Stores a final result for a match (from the data feed, or practice results in the beta).
create or replace function public.set_match_result(p_provider_id text, p_result jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  update matches set result = p_result, status = 'finished', updated_at = now()
  where provider_id = p_provider_id and status <> 'finished';
end $$;

-- Settles an open bet once. The status check and the unique payout index make a
-- second settlement or a double payout impossible.
create or replace function public.settle_bet(
  p_bet uuid, p_status bet_status, p_payout integer, p_verdicts jsonb
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
  v_v jsonb;
begin
  if p_status not in ('won', 'lost', 'void') then raise exception 'bad_status'; end if;
  update bets set status = p_status, payout = p_payout, settled_at = now()
  where id = p_bet and status = 'open' returning user_id into v_user;
  if v_user is null then return false; end if;
  for v_v in select * from jsonb_array_elements(p_verdicts) loop
    update bet_legs set verdict = v_v->>'verdict'
    where bet_id = p_bet and market_id = v_v->>'market_id'
      and match_id = (select id from matches where provider_id = v_v->>'provider_id');
  end loop;
  perform pay_out(v_user, p_payout, 'payout', p_bet);
  return true;
end $$;

-- Cashes out an open bet for the value the server worked out.
create or replace function public.cash_out(p_user uuid, p_bet uuid, p_amount integer)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_amount < 0 then raise exception 'bad_amount'; end if;
  update bets set status = 'cashed_out', payout = p_amount, settled_at = now()
  where id = p_bet and user_id = p_user and status = 'open';
  if not found then return false; end if;
  perform pay_out(p_user, p_amount, 'payout', p_bet);
  return true;
end $$;

revoke all on function public.place_bet, public.set_match_result, public.settle_bet, public.cash_out
  from public, anon, authenticated;
grant execute on function public.place_bet, public.set_match_result, public.settle_bet, public.cash_out,
  public.take_stake, public.pay_out to service_role;
