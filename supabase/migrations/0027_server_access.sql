-- Futero: lets the website's server read and write every table.
-- Newer Supabase projects don't give the server (service_role) access to new tables on
-- their own, and the first steps relied on that. Without it, a signed-in player's card,
-- bets, balance, friends' bets and tasks fail with "permission denied for table bets".
-- Players' own access is unchanged, except that they can count their own invite rewards.
-- Safe to run more than once.

grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- The same for tables added by later steps.
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;

-- The profile page counts a player's invites; row security shows them only their own.
grant select on public.invite_rewards to authenticated;
