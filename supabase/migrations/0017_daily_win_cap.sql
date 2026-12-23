-- Futero: settled game numbers and a daily cap on winnings. Safe to run more than once.

-- Carl's decision (Dec 23): 3 bets a day for free players, 5 for Futero Club, and at most
-- 25,000 coins a day paid out from won bets. Applied once (settings_version 2), so a
-- number changed by hand later in game_settings is never overwritten by a rerun.
insert into public.game_settings (key, value) values ('settings_version', 1) on conflict do nothing;
update public.game_settings set value = 3 where key = 'daily_bets_free' and (select value from game_settings where key = 'settings_version') < 2;
update public.game_settings set value = 5 where key = 'daily_bets_club' and (select value from game_settings where key = 'settings_version') < 2;
insert into public.game_settings (key, value) values ('daily_bets_free', 3), ('daily_bets_club', 5), ('daily_win_cap', 25000)
  on conflict do nothing;
update public.game_settings set value = 2 where key = 'settings_version' and value < 2;

-- Coins already won today (Madrid day) from won bets, and what is left under the cap.
create or replace function public.win_allowance(p_user uuid)
returns table (won_today integer, win_cap integer)
language sql stable security definer set search_path = public as $$
  select coalesce((select sum(b.payout) from bets b where b.user_id = p_user and b.status = 'won'
                   and b.settled_at >= season_day_start()), 0)::integer,
         coalesce((select value from game_settings where key = 'daily_win_cap'), 25000);
$$;

-- Settlement now trims a win to what is left under today's cap, but never below the
-- stake, so a winning bet can't lose coins. The bet row records what was actually paid.
create or replace function public.settle_bet(
  p_bet uuid, p_status bet_status, p_payout integer, p_verdicts jsonb
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
  v_stake integer;
  v_payout integer := p_payout;
  v_won integer;
  v_cap integer;
  v_v jsonb;
begin
  if p_status not in ('won', 'lost', 'void') then raise exception 'bad_status'; end if;
  select user_id, stake into v_user, v_stake from bets where id = p_bet and status = 'open' for update;
  if v_user is null then return false; end if;
  if p_status = 'won' then
    perform 1 from profiles where id = v_user for update; -- one settlement at a time per player
    select won_today, win_cap into v_won, v_cap from win_allowance(v_user);
    v_payout := least(p_payout, greatest(v_stake, v_cap - v_won));
  end if;
  update bets set status = p_status, payout = v_payout, settled_at = now() where id = p_bet;
  for v_v in select * from jsonb_array_elements(p_verdicts) loop
    update bet_legs set verdict = v_v->>'verdict'
    where bet_id = p_bet and market_id = v_v->>'market_id'
      and match_id = (select id from matches where provider_id = v_v->>'provider_id');
  end loop;
  perform pay_out(v_user, v_payout, 'payout', p_bet);
  return true;
end $$;

revoke all on function public.settle_bet(uuid, bet_status, integer, jsonb) from public, anon, authenticated;
revoke all on function public.win_allowance(uuid) from public, anon, authenticated;
grant execute on function public.settle_bet(uuid, bet_status, integer, jsonb), public.win_allowance(uuid) to service_role;
