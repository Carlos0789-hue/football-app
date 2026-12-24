-- Futero: clan bundles. One player pays with gems, and the whole clan gets a jersey and
-- the matching banner. Looks only. The bundle belongs to the clan: it stays when the buyer
-- leaves, and new members wear it too.
-- Needs steps 15 (clans) and 19 (gem shop). Safe to run more than once.

create table if not exists public.clan_gifts (
  clan_id uuid not null references public.clans on delete cascade,
  bundle text not null check (bundle ~ '^[a-z0-9]{1,20}$'),
  -- Empty once the account is deleted. The gift stays.
  user_id uuid references public.profiles on delete set null,
  price integer not null check (price > 0),
  -- False: the clan sees that it was a gift, but not from whom.
  named boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (clan_id, bundle)
);
create index if not exists clan_gifts_user on public.clan_gifts (user_id);
alter table public.clan_gifts enable row level security;
revoke all on public.clan_gifts from anon, authenticated;
grant select, insert, update, delete on public.clan_gifts to service_role;

-- Any member can buy a bundle the clan doesn't have yet. The website's server passes the price
-- from its own catalogue. Jersey and banner become finished clan items, so clan_dress works with
-- them. They go up on their own only where the clan shows nothing yet; otherwise leaders decide.
create or replace function public.clan_buy_bundle(p_user uuid, p_clan uuid, p_bundle text, p_price integer, p_named boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_price is null or p_price < 2 then raise exception 'bad_item'; end if;
  perform 1 from clans where id = p_clan for update;
  if not found then raise exception 'no_clan'; end if;
  if clan_role(p_clan, p_user) is null then raise exception 'not_member'; end if;
  if exists (select 1 from clan_gifts where clan_id = p_clan and bundle = p_bundle) then raise exception 'bundle_owned'; end if;
  perform 1 from profiles where id = p_user for update;
  if gem_balance(p_user) < p_price then raise exception 'insufficient_gems'; end if;

  insert into gem_ledger (user_id, kind, amount, item) values (p_user, 'spend', -p_price, 'clan:bundle:' || p_bundle);
  insert into clan_gifts (clan_id, bundle, user_id, price, named) values (p_clan, p_bundle, p_user, p_price, coalesce(p_named, false));
  insert into clan_projects (clan_id, item, price, paid, done_at) values
    (p_clan, 'jersey:' || p_bundle, p_price - p_price / 2, p_price - p_price / 2, now()),
    (p_clan, 'banner:' || p_bundle, p_price / 2, p_price / 2, now());
  insert into clan_styles (clan_id) values (p_clan) on conflict do nothing;
  update clan_styles set banner = coalesce(banner, p_bundle), jersey = coalesce(jersey, p_bundle) where clan_id = p_clan;
  -- Without a name the message carries no player at all.
  perform clan_news(p_clan, case when p_named then p_user end,
    case when p_named then 'gave the clan a new jersey and banner' else 'Somebody gave the clan a new jersey and banner' end);
end $$;

revoke all on function public.clan_buy_bundle(uuid, uuid, text, integer, boolean) from public, anon, authenticated;
grant execute on function public.clan_buy_bundle(uuid, uuid, text, integer, boolean) to service_role;
