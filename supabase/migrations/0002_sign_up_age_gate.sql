-- Futero: sign-up with an 18+ check enforced by the database.
-- The sign-up form sends username, display_name and birth_date as user metadata.
-- If the person is under 18, or the data is missing or invalid, the account is
-- never created: the error rolls back the whole sign-up.

alter table public.profiles add column if not exists birth_date date;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_birth date;
  v_username text := lower(trim(new.raw_user_meta_data->>'username'));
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

  insert into profiles (id, username, display_name, birth_date)
  values (new.id, v_username,
          coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), v_username),
          v_birth);
  insert into coin_ledger (user_id, kind, amount) values (new.id, 'welcome', 1000);
  return new;
end $$;

-- Lets the sign-up form check a username before submitting. Returns true if free.
create or replace function public.username_available(p_username text) returns boolean
language sql security definer set search_path = public stable as $$
  select not exists (select 1 from profiles where username = lower(trim(p_username)));
$$;
grant execute on function public.username_available(text) to anon, authenticated;

-- Birth date, stake limit and inviter are private: other players see only public columns.
revoke select on public.profiles from anon, authenticated;
grant select (id, username, display_name, country, xp, created_at) on public.profiles to anon, authenticated;

-- The signed-in player's own full profile.
create or replace function public.my_profile()
returns table (id uuid, username text, display_name text, country char(2), xp integer,
               daily_stake_limit integer, birth_date date, created_at timestamptz)
language sql security definer set search_path = public stable as $$
  select id, username, display_name, country, xp, daily_stake_limit, birth_date, created_at
  from profiles where id = auth.uid();
$$;
revoke execute on function public.my_profile() from anon;
grant execute on function public.my_profile() to authenticated;
