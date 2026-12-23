-- Futero: friend bets. A player challenges another by username on a match, both
-- stake the same coins, the winner takes the pot, a draw burns both stakes and a
-- cancelled match refunds both. Only the website's server calls these functions.

alter table public.friend_bets add column if not exists responded_at timestamptz;
alter table public.friend_bets add column if not exists settled_at timestamptz;
create index if not exists friend_bets_open on public.friend_bets (match_id) where status in ('pending', 'accepted');

-- Upserts a match by its data-feed id and returns its row id.
create or replace function public.ensure_match(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  insert into matches (provider_id, competition, kickoff, home_club, away_club, tier)
  values (p->>'provider_id', p->>'competition', (p->>'kickoff')::timestamptz,
          p->>'home_club', p->>'away_club', (p->>'tier')::match_tier)
  on conflict (provider_id) do update set kickoff = excluded.kickoff
  returning id into v_id;
  return v_id;
end $$;

-- Creates a challenge and takes the challenger's stake.
create or replace function public.create_friend_bet(
  p_challenger uuid, p_opponent_username text, p_match jsonb, p_pick text, p_stake integer
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_opponent uuid;
  v_match uuid;
  v_id uuid;
begin
  if (p_match->>'kickoff')::timestamptz <= now() then raise exception 'kicked_off'; end if;
  select id into v_opponent from profiles where username = lower(trim(p_opponent_username));
  if v_opponent is null then raise exception 'unknown_user'; end if;
  if v_opponent = p_challenger then raise exception 'self_challenge'; end if;
  v_match := ensure_match(p_match);
  insert into friend_bets (match_id, challenger, opponent, challenger_pick, stake)
  values (v_match, p_challenger, v_opponent, p_pick, p_stake) returning id into v_id;
  perform take_stake(p_challenger, p_stake, 'friend_stake', v_id);
  return v_id;
end $$;

-- The opponent accepts (stake taken) or declines (challenger refunded).
create or replace function public.respond_friend_bet(p_user uuid, p_id uuid, p_accept boolean)
returns text
language plpgsql security definer set search_path = public as $$
declare
  fb friend_bets%rowtype;
  v_kickoff timestamptz;
begin
  select * into fb from friend_bets where id = p_id for update;
  if not found or fb.opponent <> p_user or fb.status <> 'pending' then raise exception 'not_pending'; end if;
  select kickoff into v_kickoff from matches where id = fb.match_id;
  if v_kickoff <= now() then raise exception 'kicked_off'; end if;
  if p_accept then
    perform take_stake(p_user, fb.stake, 'friend_stake', fb.id);
    update friend_bets set status = 'accepted', responded_at = now() where id = p_id;
    return 'accepted';
  end if;
  update friend_bets set status = 'declined', responded_at = now() where id = p_id;
  perform pay_out(fb.challenger, fb.stake, 'friend_payout', fb.id);
  return 'declined';
end $$;

-- Settles a challenge once: outcome '1' or '2' (winning side), 'draw', or 'void'.
-- Pending challenges at kick-off are voided and the challenger refunded.
create or replace function public.settle_friend_bet(p_id uuid, p_outcome text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  fb friend_bets%rowtype;
  v_winner uuid;
begin
  select * into fb from friend_bets where id = p_id for update;
  if not found then return false; end if;
  if fb.status = 'pending' then
    update friend_bets set status = 'void', settled_at = now() where id = p_id;
    perform pay_out(fb.challenger, fb.stake, 'friend_payout', fb.id);
    return true;
  end if;
  if fb.status <> 'accepted' then return false; end if;
  if p_outcome = 'void' then
    update friend_bets set status = 'void', settled_at = now() where id = p_id;
    perform pay_out(fb.challenger, fb.stake, 'friend_payout', fb.id);
    perform pay_out(fb.opponent, fb.stake, 'friend_payout', fb.id);
    return true;
  end if;
  if p_outcome = 'draw' then
    update friend_bets set status = 'settled', winner = null, settled_at = now() where id = p_id;
    return true;
  end if;
  if p_outcome not in ('1', '2') then raise exception 'bad_outcome'; end if;
  v_winner := case when p_outcome = fb.challenger_pick then fb.challenger else fb.opponent end;
  update friend_bets set status = 'settled', winner = v_winner, settled_at = now() where id = p_id;
  perform pay_out(v_winner, fb.stake * 2, 'friend_payout', fb.id);
  return true;
end $$;

revoke all on function public.ensure_match, public.create_friend_bet, public.respond_friend_bet, public.settle_friend_bet
  from public, anon, authenticated;
grant execute on function public.ensure_match, public.create_friend_bet, public.respond_friend_bet, public.settle_friend_bet
  to service_role;
