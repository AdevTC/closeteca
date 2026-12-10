-- Closeteca now speaks French, Italian, German and Portuguese as well as Spanish and English.
-- Accounts and phones keep the language they ask for; anything else gets English. A sign-up that
-- says nothing (Apple, Google) still starts in Spanish, as before.

create or replace function public.supported_locale(code text) returns text
language sql immutable set search_path = '' as $$
  select case
    when code is null then 'es'
    when lower(left(code, 2)) in ('es', 'en', 'fr', 'it', 'de', 'pt') then lower(left(code, 2))
    else 'en'
  end;
$$;

alter table public.profiles drop constraint profiles_locale_check;
alter table public.profiles add constraint profiles_locale_check check (locale in ('es', 'en', 'fr', 'it', 'de', 'pt'));

alter table public.push_tokens drop constraint push_tokens_locale_check;
alter table public.push_tokens add constraint push_tokens_locale_check check (locale in ('es', 'en', 'fr', 'it', 'de', 'pt'));

-- The trigger from 20261209140000_sync.sql, keeping the language the account signed up in.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  candidate text := 'u' || substr(replace(new.id::text, '-', ''), 1, 11);
  violated text;
begin
  for attempt in 1..8 loop
    begin
      insert into public.profiles (id, handle, name, locale)
      values (
        new.id,
        candidate,
        coalesce(new.raw_user_meta_data ->> 'name', ''),
        public.supported_locale(new.raw_user_meta_data ->> 'locale')
      );
      return new;
    exception when unique_violation then
      get stacked diagnostics violated = constraint_name;
      if violated <> 'profiles_handle_key' then
        raise;
      end if;
      candidate := 'u' || substr(md5(gen_random_uuid()::text), 1, 11);
    end;
  end loop;
  raise exception 'could not pick a placeholder handle';
end $$;

-- The function from 20261212100000_activity.sql: push notifications arrive in the phone's language.
create or replace function public.register_push_token(p_token text, p_platform text, p_locale text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  insert into public.push_tokens (token, user_id, platform, locale)
  values (p_token, auth.uid(), p_platform, public.supported_locale(p_locale))
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, locale = excluded.locale, updated_at = now();
end $$;
