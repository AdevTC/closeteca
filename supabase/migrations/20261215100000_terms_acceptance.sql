-- Which version of the terms each account accepted, and when. The App Store (guideline 1.2) wants
-- people to agree to terms with zero tolerance for objectionable content before they post. Only
-- accept_terms() sets these, with the server's clock.
alter table public.profiles
  add column terms_version text check (terms_version is null or char_length(terms_version) <= 20),
  add column terms_accepted_at timestamptz;

create or replace function public.guard_terms() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and (
       (tg_op = 'INSERT' and (new.terms_version is not null or new.terms_accepted_at is not null))
       or (tg_op = 'UPDATE' and (new.terms_version is distinct from old.terms_version
                                 or new.terms_accepted_at is distinct from old.terms_accepted_at))) then
    raise exception 'terms are accepted with accept_terms()' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_guard_terms before insert or update on public.profiles
  for each row execute function public.guard_terms();

create or replace function public.accept_terms(accepted_version text) returns void
language sql security definer set search_path = public as $$
  update public.profiles set terms_version = accepted_version, terms_accepted_at = now() where id = auth.uid();
$$;
revoke all on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;
