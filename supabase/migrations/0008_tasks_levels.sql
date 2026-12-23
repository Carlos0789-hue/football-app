-- Futero: daily tasks, XP and level rewards. Safe to run more than once.

-- One row per task a player has claimed on a given day (Europe/Madrid date).
create table if not exists public.task_claims (
  user_id uuid not null references public.profiles on delete cascade,
  day date not null,
  task text not null,
  coins integer not null check (coins between 0 and 100),
  xp integer not null check (xp between 0 and 60),
  claimed_at timestamptz not null default now(),
  primary key (user_id, day, task)
);
alter table public.task_claims enable row level security;
drop policy if exists "own task claims" on public.task_claims;
create policy "own task claims" on public.task_claims for select using (auth.uid() = user_id);

-- One row per level reward paid, so each level pays once.
create table if not exists public.level_rewards (
  user_id uuid not null references public.profiles on delete cascade,
  level integer not null,
  amount integer not null,
  paid_at timestamptz not null default now(),
  primary key (user_id, level)
);
alter table public.level_rewards enable row level security;
drop policy if exists "own level rewards" on public.level_rewards;
create policy "own level rewards" on public.level_rewards for select using (auth.uid() = user_id);

-- Level for an XP total. Level L starts at 50·L·(L−1) XP: 0, 100, 300, 600, 1,000 …
-- Must match levelFor() in src/lib/progress/levels.ts.
create or replace function public.level_for(p_xp integer) returns integer
language sql immutable as $$
  select least(100, floor((1 + sqrt(1 + greatest(p_xp, 0) / 12.5)) / 2)::integer);
$$;

-- Recomputes a player's XP from what they have done, stores it, and pays any
-- level rewards not yet paid (50 + 10·level coins per level from level 2).
-- XP: 10 per settled bet, +10 if it won; 15 per settled friend bet; plus task XP.
create or replace function public.sync_progress(p_user uuid)
returns table (xp integer, level integer, paid integer)
language plpgsql security definer set search_path = public as $$
declare
  v_xp integer;
  v_level integer;
  v_paid integer := 0;
  v_l integer;
begin
  select
    coalesce((select sum(case when b.status = 'won' then 20 else 10 end) from bets b
              where b.user_id = p_user and b.status in ('won', 'lost', 'void', 'cashed_out')), 0)
    + coalesce((select count(*) * 15 from friend_bets f
              where f.status = 'settled' and (f.challenger = p_user or f.opponent = p_user)), 0)
    + coalesce((select sum(t.xp) from task_claims t where t.user_id = p_user), 0)
  into v_xp;
  v_level := level_for(v_xp);
  update profiles set xp = v_xp where id = p_user and profiles.xp is distinct from v_xp;

  for v_l in 2..v_level loop
    if not exists (select 1 from level_rewards r where r.user_id = p_user and r.level = v_l) then
      insert into level_rewards (user_id, level, amount) values (p_user, v_l, 50 + 10 * v_l);
      insert into coin_ledger (user_id, kind, amount) values (p_user, 'level_reward', 50 + 10 * v_l);
      v_paid := v_paid + 50 + 10 * v_l;
    end if;
  end loop;
  return query select v_xp, v_level, v_paid;
end $$;

-- Pays a daily task once. The server checks that the task is done; the
-- database makes sure it is paid once, only for today or yesterday, and caps the amounts.
create or replace function public.claim_task(p_user uuid, p_day date, p_task text, p_coins integer, p_xp integer)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'Europe/Madrid')::date;
begin
  if p_day not in (v_today, v_today - 1) then raise exception 'task_expired'; end if;
  if p_task !~ '^[a-z0-9_]{2,40}$' then raise exception 'invalid_task'; end if;
  if (select count(*) from task_claims where user_id = p_user and day = p_day) >= 3 then return false; end if;
  insert into task_claims (user_id, day, task, coins, xp) values (p_user, p_day, p_task, p_coins, p_xp)
    on conflict do nothing;
  if not found then return false; end if;
  if p_coins > 0 then
    insert into coin_ledger (user_id, kind, amount) values (p_user, 'task_reward', p_coins);
  end if;
  perform sync_progress(p_user);
  return true;
end $$;

revoke all on function public.sync_progress(uuid) from public, anon, authenticated;
revoke all on function public.claim_task(uuid, date, text, integer, integer) from public, anon, authenticated;
grant execute on function public.sync_progress(uuid) to service_role;
grant execute on function public.claim_task(uuid, date, text, integer, integer) to service_role;
grant execute on function public.level_for(integer) to anon, authenticated, service_role;
grant select, insert on public.task_claims, public.level_rewards to service_role;
