-- Futero: "big nights". On a Madrid day with a Champions League or national-team match,
-- the daily win cap is higher (50,000 instead of 25,000). The bet limit stays the same.
-- Safe to run more than once.

insert into public.game_settings (key, value) values ('daily_win_cap_big_night', 50000) on conflict do nothing;

-- Competitions whose match days are big nights. National-team competitions are added
-- here when the real data feed is connected.
create table if not exists public.big_night_competitions (
  competition text primary key
);
alter table public.big_night_competitions enable row level security;
drop policy if exists "big nights are public" on public.big_night_competitions;
create policy "big nights are public" on public.big_night_competitions for select using (true);
insert into public.big_night_competitions (competition) values ('ucl') on conflict do nothing;

create or replace function public.is_big_night(p_day_start timestamptz default null) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from matches m join big_night_competitions c on c.competition = m.competition
    where m.kickoff >= coalesce(p_day_start, season_day_start())
      and m.kickoff < coalesce(p_day_start, season_day_start()) + interval '1 day'
  );
$$;

create or replace function public.win_allowance(p_user uuid)
returns table (won_today integer, win_cap integer)
language sql stable security definer set search_path = public as $$
  select coalesce((select sum(b.payout) from bets b where b.user_id = p_user and b.status = 'won'
                   and b.settled_at >= season_day_start()), 0)::integer,
         case when is_big_night()
              then coalesce((select value from game_settings where key = 'daily_win_cap_big_night'), 50000)
              else coalesce((select value from game_settings where key = 'daily_win_cap'), 25000) end;
$$;

revoke all on function public.win_allowance(uuid) from public, anon, authenticated;
grant execute on function public.win_allowance(uuid) to service_role;
grant execute on function public.is_big_night(timestamptz) to anon, authenticated, service_role;
