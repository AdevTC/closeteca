-- The free plan keeps up to 150 garments (docs/VISION.md); Pro and Pro+ have no limit. The app
-- stops you before you reach it; this is the backstop for old builds and two phones adding offline.
-- The app keeps a refused garment in its outbox until there's room (isGarmentLimitError).

create or replace function public.garment_limit(uid uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when p.plan <> 'free' and (p.plan_expires_at is null or p.plan_expires_at > now()) then null else 150 end
  from public.profiles p where p.id = uid;
$$;
revoke all on function public.garment_limit(uuid) from public, anon;
grant execute on function public.garment_limit(uuid) to authenticated;

create or replace function public.guard_garment_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cap int;
begin
  -- Only a new garment, or one coming back from the bin, takes a place. An upsert of a garment
  -- that already exists fires the insert trigger too, so it's let through here.
  if tg_op = 'INSERT' then
    if new.deleted_at is not null or exists (select 1 from public.garments g where g.id = new.id) then
      return new;
    end if;
  elsif not (old.deleted_at is not null and new.deleted_at is null) then
    return new;
  end if;

  cap := public.garment_limit(new.owner_id);
  if cap is not null and (select count(*) from public.garments g where g.owner_id = new.owner_id and g.deleted_at is null) >= cap then
    raise exception 'garment_limit_reached' using errcode = 'P0001',
      detail = format('The free plan keeps up to %s garments.', cap);
  end if;
  return new;
end $$;

create trigger garments_limit before insert or update of deleted_at on public.garments
  for each row execute function public.guard_garment_limit();
