-- Futero: the cut of the shirt on a player's card, straight or fitted.
-- Every player chooses freely; it only changes how the card looks.
-- Safe to run more than once.

alter table public.player_cards add column if not exists cut text not null default 'straight';
alter table public.player_cards drop constraint if exists player_cards_cut;
alter table public.player_cards add constraint player_cards_cut check (cut in ('straight', 'fitted'));

create or replace function public.set_card_cut(p_user uuid, p_cut text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update player_cards set cut = p_cut, updated_at = now() where user_id = p_user;
  if not found then raise exception 'no_card'; end if;
end $$;
revoke all on function public.set_card_cut(uuid, text) from public, anon, authenticated;
grant execute on function public.set_card_cut(uuid, text) to service_role;
