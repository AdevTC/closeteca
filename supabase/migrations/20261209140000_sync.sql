-- Local-first sync support.
--  * Every synced table carries a server-set updated_at (the pull cursor) on insert and update,
--    so a device with a wrong clock can't hide its rows from the others.
--  * Deletes are soft (deleted_at) so other devices learn about them on their next pull.
--  * Size passport and handle changes get small RPCs.

-- ---------------------------------------------------------------------------------------------
-- Columns
-- ---------------------------------------------------------------------------------------------

alter table public.garments add column deleted_at timestamptz;

alter table public.wear_logs
  add column updated_at timestamptz not null default now(),
  add column deleted_at timestamptz;
-- An emptied day is a tombstone, not an empty outfit.
alter table public.wear_logs drop constraint wear_logs_garment_ids_check;
alter table public.wear_logs add constraint wear_logs_garment_ids_check check (cardinality(garment_ids) <= 12);

alter table public.outfits
  add column updated_at timestamptz not null default now(),
  add column deleted_at timestamptz;

alter table public.planned_outfits
  add column updated_at timestamptz not null default now(),
  add column locked boolean not null default false;

-- ---------------------------------------------------------------------------------------------
-- Server clock for the cursor, on insert too
-- ---------------------------------------------------------------------------------------------

drop trigger garments_touch on public.garments;
create trigger garments_touch before insert or update on public.garments for each row execute function public.touch_updated_at();
create trigger wear_logs_touch before insert or update on public.wear_logs for each row execute function public.touch_updated_at();
create trigger outfits_touch before insert or update on public.outfits for each row execute function public.touch_updated_at();
create trigger planned_outfits_touch before insert or update on public.planned_outfits for each row execute function public.touch_updated_at();

create index garments_sync_idx on public.garments (owner_id, updated_at);
create index wear_logs_sync_idx on public.wear_logs (owner_id, updated_at);
create index outfits_sync_idx on public.outfits (owner_id, updated_at);
create index planned_outfits_sync_idx on public.planned_outfits (owner_id, updated_at);

-- ---------------------------------------------------------------------------------------------
-- Tombstones are only visible to their owner
-- ---------------------------------------------------------------------------------------------

create or replace function public.can_see_garment(g public.garments) returns boolean
language sql stable security definer set search_path = public as $$
  select g.owner_id = auth.uid()
      or (g.deleted_at is null and (g.visibility = 'public' or (g.visibility = 'friends' and public.is_following(g.owner_id))));
$$;

drop policy "followed wear logs" on public.wear_logs;
create policy "followed wear logs" on public.wear_logs for select to authenticated
  using (deleted_at is null and public.is_following(owner_id));

-- ---------------------------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------------------------

-- Replaces the caller's size passport in one transaction.
create or replace function public.replace_size_passport(entries jsonb) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  delete from public.size_passport where owner_id = auth.uid();
  insert into public.size_passport (owner_id, slot, brand, size, fit)
  -- One entry per (slot, brand); the last one sent wins.
  select distinct on (slot, brand) auth.uid(), slot, brand, size, fit
  from (
    select ord, e ->> 'slot' as slot, nullif(e ->> 'brand', '') as brand, e -> 'size' as size, e ->> 'fit' as fit
    from jsonb_array_elements(coalesce(entries, '[]'::jsonb)) with ordinality as t(e, ord)
  ) s
  order by slot, brand, ord desc;
end $$;

-- Is this handle free (ignoring your own)? Lets the app check as you type without listing users.
create or replace function public.handle_available(candidate text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where handle = lower(candidate) and id <> auth.uid());
$$;

-- Functions are executable by PUBLIC by default; only signed-in users get these.
revoke execute on function public.handle_available(text) from public, anon;
revoke execute on function public.replace_size_passport(jsonb) from public, anon;
grant execute on function public.handle_available(text) to authenticated;
grant execute on function public.replace_size_passport(jsonb) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Placeholder handles: two ids can share their first 11 hex digits; retry with random ones.
-- ---------------------------------------------------------------------------------------------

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
        case when new.raw_user_meta_data ->> 'locale' = 'en' then 'en' else 'es' end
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
