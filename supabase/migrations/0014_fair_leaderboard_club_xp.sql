-- Futero: (1) daily bets now 2 free / 5 Club; (2) the betting leaderboard counts only each
-- player's first bets of the day (as many as a free player may place), so paying for Club
-- can't buy a higher rank; (3) Club members earn double XP for levels, but level coin
-- rewards still follow regular XP, so Club never brings extra coins. Safe to run more than once.

-- Switch the old starting numbers (3 / 8) to 2 / 5; numbers changed by hand are left alone.
update public.game_settings set value = 2 where key = 'daily_bets_free' and value = 3;
update public.game_settings set value = 5 where key = 'daily_bets_club' and value = 8;
insert into public.game_settings (key, value) values ('daily_bets_free', 2), ('daily_bets_club', 5) on conflict do nothing;

create or replace function public.leaderboard(
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_country char(2) default null,
  p_limit integer default 100
) returns table (place bigint, user_id uuid, username text, country char(2), placed integer, won integer, profit integer)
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
           sum(coalesce(c.payout, 0) - c.stake)::integer as profit
    from counted c
    where c.nth <= coalesce((select value from game_settings where key = 'daily_bets_free'), 2)
    group by c.user_id
    having count(*) >= 3
  )
  select rank() over (order by s.profit desc, s.won desc) as place,
         s.user_id, p.username, p.country, s.placed, s.won, s.profit
  from s join profiles p on p.id = s.user_id
  where p_country is null or p.country = p_country
  order by place, p.username
  limit least(p_limit, 500);
$$;
grant execute on function public.leaderboard(timestamptz, timestamptz, char, integer) to anon, authenticated;

-- Club bonus XP: added on top of regular XP while a player is a Club member.
alter table public.profiles add column if not exists xp_bonus integer not null default 0;
grant select (xp_bonus) on public.profiles to anon, authenticated;

create or replace function public.sync_progress(p_user uuid)
returns table (xp integer, level integer, paid integer)
language plpgsql security definer set search_path = public as $$
declare
  v_xp integer;
  v_old integer;
  v_level integer;
  v_paid integer := 0;
  v_l integer;
  v_club boolean := false;
begin
  select
    coalesce((select sum(case when b.status = 'won' then 20 else 10 end) from bets b
              where b.user_id = p_user and b.status in ('won', 'lost', 'void', 'cashed_out')), 0)
    + coalesce((select count(*) * 15 from friend_bets f
              where f.status = 'settled' and (f.challenger = p_user or f.opponent = p_user)), 0)
    + coalesce((select sum(t.xp) from task_claims t where t.user_id = p_user), 0)
  into v_xp;
  select p.xp into v_old from profiles p where p.id = p_user for update;
  if to_regprocedure('public.has_club(uuid)') is not null then
    execute 'select public.has_club($1)' into v_club using p_user;
  end if;
  update profiles p set xp = v_xp,
         xp_bonus = p.xp_bonus + case when coalesce(v_club, false) and v_xp > coalesce(v_old, 0) then v_xp - coalesce(v_old, 0) else 0 end
    where p.id = p_user and p.xp is distinct from v_xp;

  -- Level coin rewards follow regular XP only.
  v_level := level_for(v_xp);
  for v_l in 2..v_level loop
    if not exists (select 1 from level_rewards r where r.user_id = p_user and r.level = v_l) then
      insert into level_rewards (user_id, level, amount) values (p_user, v_l, 50 + 10 * v_l);
      insert into coin_ledger (user_id, kind, amount) values (p_user, 'level_reward', 50 + 10 * v_l);
      v_paid := v_paid + 50 + 10 * v_l;
    end if;
  end loop;
  return query select v_xp, v_level, v_paid;
end $$;
revoke all on function public.sync_progress(uuid) from public, anon, authenticated;
grant execute on function public.sync_progress(uuid) to service_role;
