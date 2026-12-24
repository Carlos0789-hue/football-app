-- Futero: the trophy cabinet. A trophy is never taken away: seasons reset
-- coins and leaderboards, but nothing here. Needs steps 1 to 4 only.
-- Only the website's server writes trophies, worked out from settled bets.

create table if not exists public.trophies (
  user_id uuid not null references public.profiles on delete cascade,
  -- Ids are listed in src/lib/trophies/catalog.ts
  trophy text not null check (trophy ~ '^[a-z-]{3,40}$'),
  -- Trophies that can be won again carry the season ('2027-01') or the clan
  -- week ('2027-W01') or the private cup ('cup-<id>'). Empty for one-off trophies.
  season text not null default '',
  won_at timestamptz not null default now(),
  primary key (user_id, trophy, season)
);

alter table public.trophies drop constraint if exists trophies_season_check;
alter table public.trophies add constraint trophies_season_check
  check (season ~ '^([0-9]{4}-(0[1-9]|1[0-2]|W[0-5][0-9])|cup-[a-z0-9-]{1,40})?$');

alter table public.trophies enable row level security;
-- Players read their own. Friends see a cabinet through the server, which checks the friendship.
drop policy if exists "own trophies" on public.trophies;
create policy "own trophies" on public.trophies for select using (auth.uid() = user_id);

revoke all on public.trophies from anon, authenticated;
grant select on public.trophies to authenticated;
-- No update or delete, not even for the server: a trophy stays won.
revoke all on public.trophies from service_role;
grant select, insert on public.trophies to service_role;
