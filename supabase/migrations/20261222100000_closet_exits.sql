-- Garments you no longer have: sold, donated, given away or recycled. They leave the closet but
-- keep their history (wears, cost per wear), so they stay in the table with the day and the reason
-- (Retirement in packages/core/src/types.ts, the review in resale.ts). keep_until is "I'll keep
-- it" in the clean-out review: the app doesn't ask about the garment again until that day.

alter table public.garments
  add column keep_until date,
  add column retired_at date,
  add column retired_reason text check (retired_reason in ('sold', 'donated', 'gifted', 'recycled')),
  add column retired_price numeric(10, 2) check (retired_price is null or retired_price >= 0),
  add constraint garments_retired_whole check ((retired_at is null) = (retired_reason is null)),
  add constraint garments_retired_price_sold check (retired_price is null or retired_reason = 'sold');

-- Nobody else sees a garment you no longer have: not on your profile, not in shared outfits, not
-- its cut-out. The rest is as in 20261211100000_moderation.sql.
create or replace function public.can_see_garment(g public.garments) returns boolean
language sql stable security definer set search_path = public as $$
  select g.owner_id = auth.uid()
      or (
        g.deleted_at is null
        and g.retired_at is null
        and g.moderated_at is null
        and not public.is_suspended(g.owner_id)
        and not public.is_blocked_between(g.owner_id, auth.uid())
        and (
          (g.visibility = 'public' and not (select p.is_private from public.profiles p where p.id = g.owner_id))
          or (g.visibility in ('public', 'friends') and public.is_following(g.owner_id))
        )
      );
$$;

-- The free plan's 150 are the garments you still have. One that left doesn't take a place; one
-- that comes back (from the bin or from the history) needs one. The rest is as in
-- 20261217100000_garment_limit.sql.
create or replace function public.guard_garment_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  cap int;
begin
  -- An upsert of a garment that already exists fires the insert trigger too: it's let through
  -- here and checked by the update trigger, if it's coming back.
  if tg_op = 'INSERT' then
    if new.deleted_at is not null or new.retired_at is not null or exists (select 1 from public.garments g where g.id = new.id) then
      return new;
    end if;
  elsif not (
    new.deleted_at is null and new.retired_at is null
    and (old.deleted_at is not null or old.retired_at is not null)
  ) then
    return new;
  end if;

  cap := public.garment_limit(new.owner_id);
  if cap is not null and (
    select count(*) from public.garments g
    where g.owner_id = new.owner_id and g.deleted_at is null and g.retired_at is null and g.id <> new.id
  ) >= cap then
    raise exception 'garment_limit_reached' using errcode = 'P0001',
      detail = format('The free plan keeps up to %s garments.', cap);
  end if;
  return new;
end $$;

drop trigger garments_limit on public.garments;
create trigger garments_limit before insert or update of deleted_at, retired_at on public.garments
  for each row execute function public.guard_garment_limit();
