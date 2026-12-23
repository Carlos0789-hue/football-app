-- Futero: the trophy cabinet. A trophy is never taken away: seasons reset
-- coins and leaderboards, but nothing here. Needs steps 1 to 4 only.
-- Only the website's server writes trophies, worked out from settled bets.

create table if not exists public.trophies (
  user_id uuid not null references public.profiles on delete cascade,
  -- Ids are listed in src/lib/trophies/catalog.ts
  trophy text not null check (trophy ~ '^[a-z-]{3,40}$'),
  -- Season trophies can be won again: '2027-01'. Empty for one-off trophies.
  season text not null default '' check (season ~ '^([0-9]{4}-[0-9]{2})?$'),
  won_at timestamptz not null default now(),
  primary key (user_id, trophy, season)
);

alter table public.trophies enable row level security;
-- Players read their own. Friends see a cabinet through the server, which checks the friendship.
drop policy if exists "own trophies" on public.trophies;
create policy "own trophies" on public.trophies for select using (auth.uid() = user_id);

revoke all on public.trophies from anon, authenticated;
grant select on public.trophies to authenticated;
-- No update or delete, not even for the server: a trophy stays won.
revoke all on public.trophies from service_role;
grant select, insert on public.trophies to service_role;
