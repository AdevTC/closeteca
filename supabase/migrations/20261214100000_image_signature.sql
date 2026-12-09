-- Colour and texture signature of a garment's cut-out (packages/core/src/signature.ts), written by
-- scan-garments, so a second scan of a garment you already have can be spotted. It syncs with the
-- rest of the garment for its owner; shared_garments doesn't return it.
alter table public.garments
  add column image_signature text
  constraint garments_image_signature_length check (char_length(image_signature) <= 400);
