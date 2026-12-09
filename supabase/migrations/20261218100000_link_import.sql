-- Importing a garment from a shop link uses the AI once per link, so it counts towards its own
-- monthly allowance on the free plan (supabase/functions/_shared/claude.ts: 30 a month).

alter table public.usage_events drop constraint usage_events_kind_check;
alter table public.usage_events add constraint usage_events_kind_check check (kind in ('scan', 'stylist', 'import'));
