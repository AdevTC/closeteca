-- Social, for real: follow requests and private accounts, a closet view that hides private
-- fields, people search, the "today I'm wearing" feed with likes and comments, "where is it from?" answers with a shop link, blocking and reports
-- (App Store guideline 1.2 for user-generated content), and a public profile for the web.

-- ---------------------------------------------------------------------------------------------
-- Follow requests
-- ---------------------------------------------------------------------------------------------

create type follow_status as enum ('pending', 'accepted');

-- Private by default: you approve who follows you (and so who sees 'friends' garments).
alter table public.profiles add column is_private boolean not null default true;

alter table public.follows
  add column status follow_status not null default 'pending',
  add column accepted_at timestamptz;
-- Edges made before requests existed were follows already.
update public.follows set status = 'accepted', accepted_at = created_at;

create index follows_follower_idx on public.follows (follower_id, status);

-- "Friends" now means accepted followers.
create or replace function public.is_following(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.follows
    where follower_id = auth.uid() and followee_id = target and status = 'accepted'
  );
$$;

-- ---------------------------------------------------------------------------------------------
-- Blocks and reports
-- ---------------------------------------------------------------------------------------------

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);
alter table public.blocks enable row level security;
create policy "see my blocks" on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy "block" on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "unblock" on public.blocks for delete to authenticated using (blocker_id = auth.uid());

-- Either side blocked the other.
create or replace function public.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

-- Blocking cuts the follow edges both ways and drops pending questions between the two.
create or replace function public.on_block() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.follows
  where (follower_id = new.blocker_id and followee_id = new.blocked_id)
     or (follower_id = new.blocked_id and followee_id = new.blocker_id);
  update public.where_from_questions set status = 'dismissed'
  where status = 'open'
    and ((asker_id = new.blocked_id and owner_id = new.blocker_id) or (asker_id = new.blocker_id and owner_id = new.blocked_id));
  return new;
end $$;
create trigger blocks_cut after insert on public.blocks for each row execute function public.on_block();

create type report_reason as enum ('spam', 'inappropriate', 'harassment', 'impersonation', 'other');

-- Reports are written by users and read only by the team (service role / dashboard).
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  profile_id uuid references public.profiles (id) on delete set null,
  garment_id uuid references public.garments (id) on delete set null,
  question_id uuid references public.where_from_questions (id) on delete set null,
  reason report_reason not null,
  details text check (details is null or char_length(details) <= 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  -- What was reported, kept for moderators even if the author deletes it afterwards.
  snapshot text
);
alter table public.reports enable row level security;

-- ---------------------------------------------------------------------------------------------
-- Follow policies
-- ---------------------------------------------------------------------------------------------

drop policy "follow" on public.follows;
drop policy "unfollow" on public.follows;

-- You ask to follow; the trigger decides the status (accepted at once when the account is public).
create policy "request to follow" on public.follows for insert to authenticated
  with check (follower_id = auth.uid() and not public.is_blocked_between(follower_id, followee_id));
-- The followee approves a request.
create policy "approve followers" on public.follows for update to authenticated
  using (followee_id = auth.uid()) with check (followee_id = auth.uid());
-- Either side ends it: unfollow, cancel a request, decline it or remove a follower.
create policy "end a follow" on public.follows for delete to authenticated
  using (follower_id = auth.uid() or followee_id = auth.uid());

create or replace function public.on_follow() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    -- Whatever the client sends: private accounts get a request, public ones a follow.
    new.accepted_at := null;
    new.status := case when (select is_private from public.profiles where id = new.followee_id) then 'pending' else 'accepted' end;
  elsif new.status <> old.status and new.status = 'pending' then
    raise exception 'an accepted follow cannot go back to pending';
  end if;
  if new.status = 'accepted' and new.accepted_at is null then
    new.accepted_at := now();
  end if;
  -- Only the status may change.
  if tg_op = 'UPDATE' and (new.follower_id <> old.follower_id or new.followee_id <> old.followee_id) then
    raise exception 'follow edges cannot be moved';
  end if;
  return new;
end $$;
create trigger follows_status before insert or update on public.follows for each row execute function public.on_follow();

-- Going public accepts whoever was waiting.
create or replace function public.on_profile_public() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.is_private and not new.is_private then
    update public.follows set status = 'accepted' where followee_id = new.id and status = 'pending';
  end if;
  return new;
end $$;
create trigger profiles_went_public after update of is_private on public.profiles for each row execute function public.on_profile_public();

-- Blocked people disappear from each other's view.
drop policy "profiles readable by signed-in users" on public.profiles;
create policy "profiles readable by signed-in users" on public.profiles for select to authenticated
  using (id = auth.uid() or not public.is_blocked_between(id, auth.uid()));

-- A private account shows its closet to followers only, whatever each garment says.
create or replace function public.can_see_garment(g public.garments) returns boolean
language sql stable security definer set search_path = public as $$
  select g.owner_id = auth.uid()
      or (
        g.deleted_at is null
        and not public.is_blocked_between(g.owner_id, auth.uid())
        and (
          (g.visibility = 'public' and not (select p.is_private from public.profiles p where p.id = g.owner_id))
          or (g.visibility in ('public', 'friends') and public.is_following(g.owner_id))
        )
      );
$$;

-- ---------------------------------------------------------------------------------------------
-- Other people's garments: only what a closet shows
-- ---------------------------------------------------------------------------------------------

-- Row-level security can't hide columns, and a follower has no business reading your notes, what
-- you paid, who you lent it to or whether it's in the laundry basket. So the table is yours alone
-- and everyone else goes through shared_garments().
drop policy "see visible garments" on public.garments;
create policy "see own garments" on public.garments for select to authenticated using (owner_id = auth.uid());

create or replace function public.shared_garments(p_owner uuid default null, p_ids uuid[] default null)
returns table (
  id uuid, owner_id uuid, name text, category text, brand text, colors jsonb, pattern text, material text,
  seasons text[], formality smallint, styles text[], size jsonb, fit text, purchase_store text,
  purchase_url text, image_path text, visibility visibility, created_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select g.id, g.owner_id, g.name, g.category, g.brand, g.colors, g.pattern, g.material,
         g.seasons, g.formality, g.styles, g.size, g.fit, g.purchase_store,
         g.purchase_url, g.image_path, g.visibility, g.created_at
  from public.garments g
  where (p_owner is not null or p_ids is not null)
    and (p_owner is null or g.owner_id = p_owner)
    and (p_ids is null or g.id = any (p_ids))
    and g.owner_id <> auth.uid()
    and public.can_see_garment(g)
  order by g.created_at desc
  limit 500;
$$;

-- Policies on other tables can't read the garments table any more (it's owner-only), so they
-- ask these instead.
create or replace function public.can_see_garment_id(gid uuid, owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.garments g where g.id = gid and g.owner_id = owner and public.can_see_garment(g));
$$;

create or replace function public.can_see_garment_image(path text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.garments g where g.image_path = path and public.can_see_garment(g));
$$;

drop policy "read visible garment images" on storage.objects;
create policy "read visible garment images" on storage.objects for select to authenticated
  using (bucket_id = 'garments' and public.can_see_garment_image(name));

-- ---------------------------------------------------------------------------------------------
-- Likes on today's outfit
-- ---------------------------------------------------------------------------------------------

create table public.wear_log_likes (
  wear_log_id uuid not null references public.wear_logs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (wear_log_id, user_id)
);
create index wear_log_likes_user_idx on public.wear_log_likes (user_id);
alter table public.wear_log_likes enable row level security;

-- You can like (and see likes on) any outfit you can see: yours, or a followed person's.
create or replace function public.can_see_wear_log(log_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.wear_logs w
    where w.id = log_id and w.deleted_at is null
      and (w.owner_id = auth.uid() or public.is_following(w.owner_id))
  );
$$;
create policy "see likes" on public.wear_log_likes for select to authenticated using (public.can_see_wear_log(wear_log_id));
create policy "like" on public.wear_log_likes for insert to authenticated with check (user_id = auth.uid() and public.can_see_wear_log(wear_log_id));
create policy "unlike" on public.wear_log_likes for delete to authenticated using (user_id = auth.uid());

create table public.wear_log_comments (
  id uuid primary key default gen_random_uuid(),
  wear_log_id uuid not null references public.wear_logs (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 280),
  created_at timestamptz not null default now()
);
create index wear_log_comments_log_idx on public.wear_log_comments (wear_log_id, created_at);
create index wear_log_comments_author_idx on public.wear_log_comments (author_id);
alter table public.wear_log_comments enable row level security;

create policy "see comments" on public.wear_log_comments for select to authenticated
  using (public.can_see_wear_log(wear_log_id) and not public.is_blocked_between(author_id, auth.uid()));
create policy "comment" on public.wear_log_comments for insert to authenticated
  with check (author_id = auth.uid() and public.can_see_wear_log(wear_log_id));
-- Authors delete their comments; the outfit's owner can delete any comment on it.
create policy "delete comments" on public.wear_log_comments for delete to authenticated
  using (author_id = auth.uid() or exists (select 1 from public.wear_logs w where w.id = wear_log_id and w.owner_id = auth.uid()));

alter table public.reports add column comment_id uuid references public.wear_log_comments (id) on delete set null;
-- A report names something; targets may disappear later (set null), the snapshot stays.
create policy "report" on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and (profile_id is not null or garment_id is not null or question_id is not null or comment_id is not null));

create or replace function public.on_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.resolved_at := null;
  new.snapshot := coalesce(
    (select body from public.wear_log_comments where id = new.comment_id),
    (select concat_ws(' / ', message, answer, answer_url) from public.where_from_questions where id = new.question_id),
    (select concat_ws(' / ', name, brand, image_path) from public.garments where id = new.garment_id),
    (select concat_ws(' / ', handle, name) from public.profiles where id = new.profile_id)
  );
  return new;
end $$;
create trigger reports_snapshot before insert on public.reports for each row execute function public.on_report();

-- ---------------------------------------------------------------------------------------------
-- "Where is it from?" answers
-- ---------------------------------------------------------------------------------------------

alter table public.where_from_questions
  add column answer_store text check (answer_store is null or char_length(answer_store) <= 80),
  add column answer_url text check (answer_url is null or (answer_url ~* '^https?://' and char_length(answer_url) <= 600)),
  add column seen_at timestamptz;
create index where_from_owner_idx on public.where_from_questions (owner_id, status, created_at desc);
create index where_from_asker_idx on public.where_from_questions (asker_id, created_at desc);
-- One open question per person and garment.
create unique index where_from_one_open_idx on public.where_from_questions (garment_id, asker_id) where status = 'open';

drop policy "ask about visible garments" on public.where_from_questions;
create policy "ask about visible garments" on public.where_from_questions for insert to authenticated
  with check (
    asker_id = auth.uid()
    and asker_id <> owner_id
    and status = 'open'
    and answer is null and answer_url is null and answer_store is null
    and public.can_see_garment_id(garment_id, owner_id)
  );
-- The asker may mark the answer as seen.
create policy "asker marks seen" on public.where_from_questions for update to authenticated
  using (asker_id = auth.uid()) with check (asker_id = auth.uid());

-- Each side may only touch its own columns.
create or replace function public.on_question_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.garment_id <> old.garment_id or new.asker_id <> old.asker_id or new.owner_id <> old.owner_id
     or new.message is distinct from old.message or new.created_at <> old.created_at then
    raise exception 'questions cannot be rewritten';
  end if;
  if auth.uid() = old.asker_id and auth.uid() <> old.owner_id then
    if new.answer is distinct from old.answer or new.answer_url is distinct from old.answer_url
       or new.answer_store is distinct from old.answer_store or new.status <> old.status then
      raise exception 'only the owner answers';
    end if;
  end if;
  if new.status = 'answered' and old.status <> 'answered' then
    new.answered_at := now();
  end if;
  return new;
end $$;
create trigger where_from_guard before update on public.where_from_questions for each row execute function public.on_question_update();

-- ---------------------------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------------------------

-- People search by handle or name. Hides blocked people and yourself; says how you relate.
create or replace function public.search_profiles(q text)
returns table (id uuid, handle text, name text, avatar_hue smallint, is_private boolean, follow follow_status, follows_me boolean)
language sql stable security definer set search_path = public as $$
  with needle as (select lower(trim(q)) as s)
  select p.id, p.handle, p.name, p.avatar_hue, p.is_private,
         (select f.status from public.follows f where f.follower_id = auth.uid() and f.followee_id = p.id),
         exists (select 1 from public.follows f where f.follower_id = p.id and f.followee_id = auth.uid() and f.status = 'accepted')
  from public.profiles p, needle
  where auth.uid() is not null
    and char_length(needle.s) >= 2
    and p.id <> auth.uid()
    and p.handle !~ '^u[0-9a-f]{11}$'
    and not public.is_blocked_between(p.id, auth.uid())
    and (p.handle like '%' || replace(replace(needle.s, '%', ''), '_', '\_') || '%' or lower(p.name) like '%' || replace(needle.s, '%', '') || '%')
  order by (p.handle = needle.s) desc, (p.handle like needle.s || '%') desc, p.handle
  limit 20;
$$;

-- The people I blocked (their profiles are otherwise hidden from me), to unblock them.
create or replace function public.blocked_profiles()
returns table (id uuid, handle text, name text, avatar_hue smallint, blocked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.handle, p.name, p.avatar_hue, b.created_at
  from public.blocks b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by b.created_at desc;
$$;

-- Followers / following counts (the follows table only shows edges that involve you).
create or replace function public.follow_counts(target uuid)
returns table (followers integer, following integer)
language sql stable security definer set search_path = public as $$
  select
    (select count(*)::int from public.follows where followee_id = target and status = 'accepted'),
    (select count(*)::int from public.follows where follower_id = target and status = 'accepted')
  where auth.uid() is not null and not public.is_blocked_between(target, auth.uid());
$$;

-- The public web page: profile basics and garments marked 'public'. Private accounts show
-- their name only. Readable without signing in.
create or replace function public.public_profile(target_handle text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'handle', p.handle,
    'name', p.name,
    'avatarHue', p.avatar_hue,
    'isPrivate', p.is_private,
    'garments', case when p.is_private then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'name', g.name, 'category', g.category, 'brand', g.brand, 'colors', g.colors,
        'pattern', g.pattern, 'styles', g.styles, 'store', g.purchase_store, 'url', g.purchase_url
      ) order by g.created_at desc)
      from public.garments g
      where g.owner_id = p.id and g.visibility = 'public' and g.deleted_at is null
    ), '[]'::jsonb) end
  )
  from public.profiles p
  where p.handle = lower(target_handle) and p.handle !~ '^u[0-9a-f]{11}$';
$$;

revoke execute on function public.shared_garments(uuid, uuid[]) from public, anon;
revoke execute on function public.can_see_garment_id(uuid, uuid) from public, anon;
revoke execute on function public.can_see_garment_image(text) from public, anon;
grant execute on function public.shared_garments(uuid, uuid[]) to authenticated;
grant execute on function public.can_see_garment_id(uuid, uuid) to authenticated;
grant execute on function public.can_see_garment_image(text) to authenticated;
revoke execute on function public.search_profiles(text) from public, anon;
revoke execute on function public.follow_counts(uuid) from public, anon;
revoke execute on function public.blocked_profiles() from public, anon;
grant execute on function public.blocked_profiles() to authenticated;
revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon;
revoke execute on function public.can_see_wear_log(uuid) from public, anon;
grant execute on function public.search_profiles(text) to authenticated;
grant execute on function public.follow_counts(uuid) to authenticated;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;
grant execute on function public.can_see_wear_log(uuid) to authenticated;
grant execute on function public.public_profile(text) to anon, authenticated;
