-- Futero: the invite reward comes after the friend's first finished bet, with checks against
-- people inviting themselves, and new accounts can only risk a few coins with friends. Safe to run more than once.

-- One mailbox, one key: "Carl.S+2@gmail.com" and "carls@gmail.com" are the same person.
create or replace function public.mailbox_key(p_email text) returns text
language sql immutable set search_path = public as $$
  select case when split_part(e, '@', 2) in ('gmail.com', 'googlemail.com')
              then replace(split_part(split_part(e, '@', 1), '+', 1), '.', '') || '@gmail.com'
              else split_part(split_part(e, '@', 1), '+', 1) || '@' || split_part(e, '@', 2) end
  from (select lower(trim(p_email)) as e) x;
$$;
revoke all on function public.mailbox_key(text) from public, anon, authenticated;

-- Called by the server after a player's bets settle. Pays the inviter once per friend, when
--   the friend confirmed their email and has a bet that was won or lost (cashed-out and void bets don't count),
--   the friend's mailbox is not the inviter's, nor one that already earned this inviter a reward,
--   and the inviter has had fewer than 20 rewards in total and 5 in the last 24 hours.
-- A friend held back by the 5 a day is paid the next time either player's app asks.
create or replace function public.check_invite_reward(p_invitee uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_inviter uuid;
  v_box text;
  v_amount constant integer := 200;
begin
  select invited_by into v_inviter from profiles where id = p_invitee;
  if v_inviter is null or v_inviter = p_invitee then return false; end if;
  -- One check per inviter at a time, so the limits can't be passed by two at once.
  perform 1 from profiles where id = v_inviter for update;
  if exists (select 1 from invite_rewards where invitee = p_invitee) then return false; end if;
  if not exists (select 1 from bets where user_id = p_invitee and status in ('won', 'lost')) then return false; end if;

  select mailbox_key(email) into v_box from auth.users where id = p_invitee and email_confirmed_at is not null;
  if v_box is null then return false; end if;
  if exists (
    select 1 from auth.users u
    where (u.id = v_inviter or u.id in (select invitee from invite_rewards where inviter = v_inviter))
      and mailbox_key(u.email) = v_box
  ) then return false; end if;

  if (select count(*) from invite_rewards where inviter = v_inviter) >= 20 then return false; end if;
  if (select count(*) from invite_rewards where inviter = v_inviter and created_at > now() - interval '1 day') >= 5 then return false; end if;

  insert into invite_rewards (invitee, inviter, amount) values (p_invitee, v_inviter, v_amount);
  insert into coin_ledger (user_id, kind, amount, ref) values (v_inviter, 'invite_reward', v_amount, p_invitee);
  return true;
end $$;
revoke all on function public.check_invite_reward(uuid) from public, anon, authenticated;
grant execute on function public.check_invite_reward(uuid) to service_role;

-- Limits for an account's first days. Change the numbers here at any time, e.g.
-- update game_settings set value = 200 where key = 'new_account_friend_bet';
insert into public.game_settings (key, value) values
  ('new_account_days', 7), ('new_account_friend_bet', 100), ('new_account_friend_total', 300)
on conflict (key) do nothing;

create or replace function public.take_stake(p_user uuid, p_amount integer, p_kind public.ledger_kind, p_ref uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_balance integer;
  v_today integer;
  v_limit integer;
  v_break timestamptz;
  v_used integer;
  v_bets integer;
  v_new boolean;
  v_down integer;
begin
  update profiles set daily_stake_limit = pending_stake_limit, pending_stake_limit = null, pending_limit_at = null
    where id = p_user and pending_limit_at is not null and pending_limit_at <= now();
  -- Serialise all stakes of one user so two taps can't both pass the checks.
  select daily_stake_limit, break_until into v_limit, v_break from profiles where id = p_user for update;
  if not found then raise exception 'no_profile'; end if;
  if v_break is not null and v_break > now() then raise exception 'on_break'; end if;
  if p_amount <= 0 then raise exception 'bad_amount'; end if;
  if p_kind = 'stake' then
    -- place_bet inserts the bet row before taking the stake, so it is already counted.
    select used, bet_limit into v_used, v_bets from bet_allowance(p_user);
    if v_used > coalesce(v_bets, 3) then raise exception 'bet_limit'; end if;
  end if;
  select coalesce(sum(amount), 0) into v_balance from coin_ledger where user_id = p_user;
  if v_balance < p_amount then raise exception 'insufficient_funds'; end if;
  select coalesce(-sum(amount), 0) into v_today from coin_ledger
    where user_id = p_user and kind in ('stake', 'friend_stake') and created_at > now() - interval '24 hours';
  if v_today + p_amount > v_limit then raise exception 'daily_limit'; end if;
  -- Friend bets and clan pots of a new account stay small, so a second account can't hand over its welcome coins.
  if p_kind = 'friend_stake' then
    select (extract(epoch from now() - created_at) / 86400) < coalesce((select value from game_settings where key = 'new_account_days'), 7)
      into v_new from profiles where id = p_user;
    if v_new then
      if p_amount > coalesce((select value from game_settings where key = 'new_account_friend_bet'), 100) then raise exception 'new_account_limit'; end if;
      -- What the player is down or still has at risk; coins won from friends can be played again.
      select coalesce(-sum(amount), 0) into v_down from coin_ledger where user_id = p_user and kind in ('friend_stake', 'friend_payout');
      if v_down + p_amount > coalesce((select value from game_settings where key = 'new_account_friend_total'), 300) then raise exception 'new_account_limit'; end if;
    end if;
  end if;
  insert into coin_ledger (user_id, kind, amount, ref) values (p_user, p_kind, -p_amount, p_ref);
end $$;
revoke all on function public.take_stake(uuid, integer, public.ledger_kind, uuid) from public, anon, authenticated;
grant execute on function public.take_stake(uuid, integer, public.ledger_kind, uuid) to service_role;
