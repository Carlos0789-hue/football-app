-- Futero: the invite reward comes after the friend's first finished bet, with
-- checks against people inviting themselves. Safe to run more than once.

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
