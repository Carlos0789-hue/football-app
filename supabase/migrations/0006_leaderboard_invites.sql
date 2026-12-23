-- Futero: monthly betting leaderboard and invite rewards.

-- Leaderboard for one season (calendar month by default): profit from settled
-- bets (coins returned minus coins staked). Needs at least 3 settled bets, so a
-- single lucky long shot can't top the table. Public data only.
create or replace function public.leaderboard(
  p_from timestamptz default date_trunc('month', now()),
  p_country char(2) default null,
  p_limit integer default 100
) returns table (place bigint, user_id uuid, username text, country char(2), placed integer, won integer, profit integer)
language sql security definer set search_path = public stable as $$
  with s as (
    select b.user_id,
           count(*)::integer as placed,
           count(*) filter (where b.status = 'won')::integer as won,
           sum(coalesce(b.payout, 0) - b.stake)::integer as profit
    from bets b
    where b.status in ('won', 'lost', 'void', 'cashed_out') and b.settled_at >= p_from
    group by b.user_id
    having count(*) >= 3
  )
  select rank() over (order by s.profit desc, s.won desc) as place,
         s.user_id, p.username, p.country, s.placed, s.won, s.profit
  from s join profiles p on p.id = s.user_id
  where p_country is null or p.country = p_country
  order by place, p.username
  limit least(p_limit, 500);
$$;
grant execute on function public.leaderboard(timestamptz, char, integer) to anon, authenticated;

-- Invites: the sign-up form may pass the inviter's username. The inviter is
-- rewarded once the new player is active (5 settled bets within 7 days of joining),
-- for at most 20 invites. Only the inviter gets coins.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_birth date;
  v_username text := lower(trim(new.raw_user_meta_data->>'username'));
  v_inviter uuid;
begin
  begin
    v_birth := (new.raw_user_meta_data->>'birth_date')::date;
  exception when others then
    raise exception 'invalid_birth_date';
  end;
  if v_birth is null then raise exception 'invalid_birth_date'; end if;
  if v_birth > (current_date - interval '18 years')::date then raise exception 'underage'; end if;
  if v_birth < date '1900-01-01' then raise exception 'invalid_birth_date'; end if;
  if v_username is null or v_username !~ '^[a-z0-9_]{3,20}$' then raise exception 'invalid_username'; end if;
  if exists (select 1 from profiles where username = v_username) then raise exception 'username_taken'; end if;
  select id into v_inviter from profiles where username = lower(trim(new.raw_user_meta_data->>'invited_by'));

  insert into profiles (id, username, display_name, birth_date, invited_by)
  values (new.id, v_username,
          coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), v_username),
          v_birth, v_inviter);
  insert into coin_ledger (user_id, kind, amount) values (new.id, 'welcome', 1000);
  return new;
end $$;

create table if not exists public.invite_rewards (
  invitee uuid primary key references public.profiles on delete cascade,
  inviter uuid not null references public.profiles on delete cascade,
  amount integer not null,
  created_at timestamptz not null default now()
);
alter table public.invite_rewards enable row level security;
drop policy if exists "own invite rewards" on public.invite_rewards;
create policy "own invite rewards" on public.invite_rewards for select using (auth.uid() = inviter);

-- Called by the server after a player's bets settle. Pays the inviter once.
create or replace function public.check_invite_reward(p_invitee uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_inviter uuid;
  v_joined timestamptz;
  v_settled integer;
  v_amount constant integer := 200;
begin
  select invited_by, created_at into v_inviter, v_joined from profiles where id = p_invitee;
  if v_inviter is null then return false; end if;
  if exists (select 1 from invite_rewards where invitee = p_invitee) then return false; end if;
  if (select count(*) from invite_rewards where inviter = v_inviter) >= 20 then return false; end if;
  select count(*) into v_settled from bets
    where user_id = p_invitee and status in ('won', 'lost', 'void', 'cashed_out')
      and placed_at < v_joined + interval '7 days';
  if v_settled < 5 then return false; end if;
  insert into invite_rewards (invitee, inviter, amount) values (p_invitee, v_inviter, v_amount);
  insert into coin_ledger (user_id, kind, amount, ref) values (v_inviter, 'invite_reward', v_amount, p_invitee);
  return true;
end $$;
revoke all on function public.check_invite_reward from public, anon, authenticated;
grant execute on function public.check_invite_reward to service_role;

