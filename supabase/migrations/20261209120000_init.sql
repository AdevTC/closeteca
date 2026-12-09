-- Vaultrobe: initial schema.
-- Every table has row level security. The rule of thumb: you own your rows; friends see what you
-- mark as 'friends' or 'public'; everyone sees 'public'. Money never moves through these tables
-- (payments go through Stripe Connect), they only record intent and state.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------------------------
-- Enums (mirror packages/core/src/types.ts; keep in sync)
-- ---------------------------------------------------------------------------------------------

create type garment_status as enum ('available', 'worn', 'basket', 'washing', 'ironing', 'lent', 'tailor', 'stored');
create type visibility as enum ('private', 'friends', 'public');
create type plan_tier as enum ('free', 'pro', 'pro_plus');
create type outfit_source as enum ('engine', 'ai', 'manual');
create type listing_status as enum ('active', 'reserved', 'sold', 'withdrawn');
create type offer_status as enum ('pending', 'accepted', 'declined', 'withdrawn', 'expired', 'paid');
create type question_status as enum ('open', 'answered', 'dismissed');

-- ---------------------------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text unique not null check (handle ~ '^[a-z0-9._]{3,24}$'),
  name text not null default '',
  avatar_hue smallint not null default 352 check (avatar_hue between 0 and 359),
  avatar_path text,
  city text,
  locale text not null default 'es' check (locale in ('es', 'en')),
  plan plan_tier not null default 'free',
  plan_expires_at timestamptz,
  closet_visibility visibility not null default 'friends',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.size_passport (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  slot text not null check (slot in ('top', 'bottom', 'onepiece', 'outer', 'shoes', 'accessory')),
  brand text,
  size jsonb not null, -- { system, value }
  fit text check (fit in ('small', 'true', 'large')),
  created_at timestamptz not null default now(),
  unique nulls not distinct (owner_id, slot, brand)
);

-- ---------------------------------------------------------------------------------------------
-- Closet
-- ---------------------------------------------------------------------------------------------

create table public.garments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  category text not null,
  brand text,
  colors jsonb not null default '[]'::jsonb, -- [{ hex, family }]
  pattern text not null default 'solid',
  material text,
  seasons text[] not null default '{}',
  formality smallint not null default 2 check (formality between 1 and 5),
  styles text[] not null default '{}',
  size jsonb, -- { system, value }
  fit text check (fit is null or fit in ('small', 'true', 'large')),
  purchase_price numeric(10, 2) check (purchase_price is null or purchase_price >= 0),
  purchase_currency char(3) default 'EUR',
  purchase_date date,
  purchase_store text,
  purchase_url text check (purchase_url is null or purchase_url ~* '^https?://'),
  image_path text, -- object in the 'garments' bucket (transparent cut-out)
  status garment_status not null default 'available',
  wears_since_wash smallint not null default 0 check (wears_since_wash >= 0),
  wears_before_wash smallint check (wears_before_wash is null or wears_before_wash between 1 and 99),
  needs_ironing boolean,
  lent_to text,
  visibility visibility not null default 'private',
  favorite boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index garments_owner_idx on public.garments (owner_id, created_at desc);
create index garments_public_idx on public.garments (owner_id) where visibility <> 'private';

create table public.wear_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  worn_on date not null,
  garment_ids uuid[] not null check (cardinality(garment_ids) between 1 and 12),
  outfit_id uuid,
  created_at timestamptz not null default now(),
  unique (owner_id, worn_on)
);

create table public.outfits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text,
  occasion text,
  source outfit_source not null default 'manual',
  garment_ids uuid[] not null check (cardinality(garment_ids) between 1 and 12),
  created_at timestamptz not null default now()
);

create table public.planned_outfits (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  planned_on date not null,
  garment_ids uuid[] not null,
  occasion text,
  primary key (owner_id, planned_on)
);

-- Free-plan quotas (scans per month, AI looks per day) are counted from here. Written only by
-- Edge Functions with the service role.
create table public.usage_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('scan', 'stylist')),
  units smallint not null default 1,
  created_at timestamptz not null default now()
);
create index usage_events_window_idx on public.usage_events (owner_id, kind, created_at desc);

-- ---------------------------------------------------------------------------------------------
-- Social
-- ---------------------------------------------------------------------------------------------

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);

create table public.where_from_questions (
  id uuid primary key default gen_random_uuid(),
  garment_id uuid not null references public.garments (id) on delete cascade,
  asker_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  message text check (message is null or char_length(message) <= 280),
  answer text check (answer is null or char_length(answer) <= 280),
  status question_status not null default 'open',
  created_at timestamptz not null default now(),
  answered_at timestamptz
);

-- ---------------------------------------------------------------------------------------------
-- Marketplace (intent and state only; payment happens in Stripe)
-- ---------------------------------------------------------------------------------------------

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  garment_id uuid not null references public.garments (id) on delete cascade,
  seller_id uuid not null references public.profiles (id) on delete cascade,
  price numeric(10, 2) not null check (price > 0),
  currency char(3) not null default 'EUR',
  condition text not null default 'good' check (condition in ('new', 'like_new', 'good', 'fair')),
  status listing_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index listings_one_active_idx on public.listings (garment_id) where status in ('active', 'reserved');

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(10, 2) not null check (amount > 0),
  message text check (message is null or char_length(message) <= 280),
  status offer_status not null default 'pending',
  stripe_payment_intent text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '48 hours'
);
create index offers_listing_idx on public.offers (listing_id, created_at desc);

-- ---------------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------------

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger garments_touch before update on public.garments for each row execute function public.touch_updated_at();
create trigger listings_touch before update on public.listings for each row execute function public.touch_updated_at();

-- Does the current user follow this person?
create or replace function public.is_following(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.follows where follower_id = auth.uid() and followee_id = target);
$$;

-- Can the current user see this garment? Owner always; friends for 'friends'; anyone for 'public'.
create or replace function public.can_see_garment(g public.garments) returns boolean
language sql stable security definer set search_path = public as $$
  select g.owner_id = auth.uid()
      or g.visibility = 'public'
      or (g.visibility = 'friends' and public.is_following(g.owner_id));
$$;

-- New auth user → profile with a unique placeholder handle (the app asks for a real one later).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, handle, name, locale)
  values (
    new.id,
    'u' || substr(replace(new.id::text, '-', ''), 1, 11),
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    case when new.raw_user_meta_data ->> 'locale' = 'en' then 'en' else 'es' end
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.size_passport enable row level security;
alter table public.garments enable row level security;
alter table public.wear_logs enable row level security;
alter table public.outfits enable row level security;
alter table public.planned_outfits enable row level security;
alter table public.usage_events enable row level security;
alter table public.follows enable row level security;
alter table public.where_from_questions enable row level security;
alter table public.listings enable row level security;
alter table public.offers enable row level security;

-- Profiles: discoverable by signed-in users (handle, name, avatar). Only you edit yours, and
-- never your plan (that is written by the billing webhook with the service role).
create policy "profiles readable by signed-in users" on public.profiles for select to authenticated using (true);
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and plan = (select p.plan from public.profiles p where p.id = auth.uid()));

-- Size passport: yours, plus people you follow (so the market can say "fits you / fits them").
create policy "own size passport" on public.size_passport for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "followed size passports" on public.size_passport for select to authenticated
  using (public.is_following(owner_id));

-- Garments
create policy "see visible garments" on public.garments for select to authenticated using (public.can_see_garment(garments));
create policy "insert own garments" on public.garments for insert to authenticated with check (owner_id = auth.uid());
create policy "update own garments" on public.garments for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "delete own garments" on public.garments for delete to authenticated using (owner_id = auth.uid());

-- Wear logs: yours; followers see them (that's the "today I'm wearing" feed).
create policy "own wear logs" on public.wear_logs for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "followed wear logs" on public.wear_logs for select to authenticated using (public.is_following(owner_id));

create policy "own outfits" on public.outfits for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own plan" on public.planned_outfits for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own usage" on public.usage_events for select to authenticated using (owner_id = auth.uid());

-- Follows: you create/delete your own; both sides can see the edge.
create policy "see follows involving me" on public.follows for select to authenticated using (follower_id = auth.uid() or followee_id = auth.uid());
create policy "follow" on public.follows for insert to authenticated with check (follower_id = auth.uid());
create policy "unfollow" on public.follows for delete to authenticated using (follower_id = auth.uid());

-- "Where is it from?": asker and owner see it; only about garments the asker can see.
create policy "see my questions" on public.where_from_questions for select to authenticated using (asker_id = auth.uid() or owner_id = auth.uid());
create policy "ask about visible garments" on public.where_from_questions for insert to authenticated
  with check (
    asker_id = auth.uid()
    and exists (select 1 from public.garments g where g.id = garment_id and g.owner_id = where_from_questions.owner_id and public.can_see_garment(g))
  );
create policy "owner answers" on public.where_from_questions for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Listings: public while active; sellers manage their own and only for garments they own.
create policy "see listings" on public.listings for select to authenticated using (status in ('active', 'reserved') or seller_id = auth.uid());
create policy "list own garments" on public.listings for insert to authenticated
  with check (seller_id = auth.uid() and exists (select 1 from public.garments g where g.id = garment_id and g.owner_id = auth.uid()));
create policy "manage own listings" on public.listings for update to authenticated using (seller_id = auth.uid()) with check (seller_id = auth.uid());

-- Offers: buyer and seller see them. Buyers create pending offers on someone else's active listing.
-- Status changes (accept/decline/paid) go through an Edge Function with the service role.
create policy "see my offers" on public.offers for select to authenticated
  using (buyer_id = auth.uid() or exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = auth.uid()));
create policy "make offers" on public.offers for insert to authenticated
  with check (
    buyer_id = auth.uid()
    and status = 'pending'
    and exists (select 1 from public.listings l where l.id = listing_id and l.status = 'active' and l.seller_id <> auth.uid())
  );
create policy "withdraw my offers" on public.offers for update to authenticated
  using (buyer_id = auth.uid() and status = 'pending') with check (buyer_id = auth.uid() and status = 'withdrawn');

-- ---------------------------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------------------------
-- scans: raw photos, private, deleted by scan-garments right after processing.
-- garments: transparent cut-outs, private bucket served through signed URLs.
-- Objects live under "<user id>/...".

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('scans', 'scans', false, 10485760, array['image/jpeg', 'image/png', 'image/heic', 'image/webp']),
  ('garments', 'garments', false, 5242880, array['image/png', 'image/webp', 'image/jpeg'])
on conflict (id) do nothing;

create policy "upload own scans" on storage.objects for insert to authenticated
  with check (bucket_id = 'scans' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read own scans" on storage.objects for select to authenticated
  using (bucket_id = 'scans' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own scans" on storage.objects for delete to authenticated
  using (bucket_id = 'scans' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "manage own garment images" on storage.objects for all to authenticated
  using (bucket_id = 'garments' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'garments' and (storage.foldername(name))[1] = auth.uid()::text);
-- Friends' images: readable when the garment row that points at them is visible to you.
create policy "read visible garment images" on storage.objects for select to authenticated
  using (
    bucket_id = 'garments'
    and exists (select 1 from public.garments g where g.image_path = storage.objects.name and public.can_see_garment(g))
  );
