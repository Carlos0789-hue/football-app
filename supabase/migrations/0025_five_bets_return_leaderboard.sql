-- Futero (Carl, Dec 31): 5 bets a day for free players, 10 for Futero Club. Leaderboards,
-- card and clan form count everyone's first 5 a day (they read daily_bets_free). The monthly
-- betting leaderboard now ranks by average return per 100 coins staked, with at least 15
-- finished bets in the month, so a big balance or one lucky bet can't top it.
-- Safe to run more than once.

-- Applied once (settings_version 3); numbers changed by hand later are never overwritten.
update public.game_settings set value = 5 where key = 'daily_bets_free' and (select value from game_settings where key = 'settings_version') < 3;
update public.game_settings set value = 10 where key = 'daily_bets_club' and (select value from game_settings where key = 'settings_version') < 3;
insert into public.game_settings (key, value) values ('daily_bets_free', 5), ('daily_bets_club', 10), ('leaderboard_min_bets', 15)
  on conflict do nothing;
update public.game_settings set value = 3 where key = 'settings_version' and value < 3;

-- Return of one bet per 100 coins staked: what came back (win, refund or cash out) divided
-- by the stake, capped at 6.00 so one long shot can't decide a month. Stake size doesn't matter.
drop function if exists public.leaderboard(timestamptz, timestamptz, char, integer);
create or replace function public.leaderboard(
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_country char(2) default null,
  p_limit integer default 100
) returns table (place bigint, user_id uuid, username text, country char(2), placed integer, won integer, profit integer, per100 integer)
language sql security definer set search_path = public stable as $$
  with counted as (
    select b.*, row_number() over (
             partition by b.user_id, (b.placed_at at time zone 'Europe/Madrid')::date
             order by b.placed_at, b.id) as nth
    from bets b
    where b.status in ('won', 'lost', 'void', 'cashed_out')
      and b.settled_at >= coalesce(p_from, season_start())
      and b.settled_at < coalesce(p_to, 'infinity'::timestamptz)
  ), s as (
    select c.user_id,
           count(*)::integer as placed,
           count(*) filter (where c.status = 'won')::integer as won,
           sum(coalesce(c.payout, 0) - c.stake)::integer as profit,
           round(100 * avg(least(coalesce(c.payout, 0)::numeric / c.stake, 6)))::integer as per100
    from counted c
    where c.nth <= coalesce((select value from game_settings where key = 'daily_bets_free'), 5)
    group by c.user_id
    having count(*) >= coalesce((select value from game_settings where key = 'leaderboard_min_bets'), 15)
  )
  select rank() over (order by s.per100 desc, s.placed desc) as place,
         s.user_id, p.username, p.country, s.placed, s.won, s.profit, s.per100
  from s join profiles p on p.id = s.user_id
  where p_country is null or p.country = p_country
  order by place, p.username
  limit least(p_limit, 500);
$$;
grant execute on function public.leaderboard(timestamptz, timestamptz, char, integer) to anon, authenticated;
