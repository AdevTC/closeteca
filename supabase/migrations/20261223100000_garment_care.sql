-- How a garment is washed, as its label says (Care in packages/core/src/types.ts): in the machine
-- (and at most how hot), by hand or at the dry cleaner, and whether it can go in the dryer. Empty
-- until someone fills it in: until then the app works it out from the material and the category
-- (care.ts) and sorts the basket into loads with that.

alter table public.garments
  add column care jsonb,
  -- A missing key makes these comparisons null, and a null check lets the row in: hence coalesce.
  add constraint garments_care_shape check (
    care is null or coalesce(
      jsonb_typeof(care) = 'object'
      and care->>'wash' in ('machine', 'hand', 'dryClean')
      and jsonb_typeof(care->'dryer') = 'boolean'
      and (care ? 'temp') = (care->>'wash' = 'machine')
      and (not care ? 'temp' or care->>'temp' in ('30', '40', '60'))
      and care - 'wash' - 'temp' - 'dryer' = '{}'::jsonb,
      false
    )
  );
