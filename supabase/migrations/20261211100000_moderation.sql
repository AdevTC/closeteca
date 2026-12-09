-- Moderation: the team reviews reports within 24 hours (App Store guideline 1.2), removes what
-- breaks the rules and suspends accounts from the social features. Moderators are listed in
-- public.moderators, which only the service role / SQL editor can write:
--   insert into public.moderators (user_id) select id from public.profiles where handle = '<handle>';

-- ---------------------------------------------------------------------------------------------
-- Who moderates
-- ---------------------------------------------------------------------------------------------

create table public.moderators (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.moderators enable row level security;
-- Lets the app know whether to show the panel. Nobody can add themselves.
create policy "moderators see themselves" on public.moderators for select to authenticated using (user_id = auth.uid());

create or replace function public.is_moderator() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.moderators where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------------------------------
-- Suspensions and removed garments
-- ---------------------------------------------------------------------------------------------

-- A suspended account keeps its own closet but disappears from everyone else and can't use the
-- social features. A removed garment stays in its owner's closet but is never shown to others.
alter table public.profiles
  add column suspended_at timestamptz,
  add column suspension_reason text check (suspension_reason is null or char_length(suspension_reason) <= 500);
alter table public.garments add column moderated_at timestamptz;

create or replace function public.is_suspended(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select p.suspended_at is not null from public.profiles p where p.id = target), false);
$$;

-- Only moderation (security definer functions, the service role, the SQL editor) sets these:
-- inside those, current_user is the function's owner, never a client role.
create or replace function public.guard_suspension() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and (
       (tg_op = 'INSERT' and (new.suspended_at is not null or new.suspension_reason is not null))
       or (tg_op = 'UPDATE' and (new.suspended_at is distinct from old.suspended_at
                                 or new.suspension_reason is distinct from old.suspension_reason))) then
    raise exception 'only moderators can change a suspension' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_guard_suspension before insert or update on public.profiles
  for each row execute function public.guard_suspension();

create or replace function public.guard_garment_removal() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and (
       (tg_op = 'INSERT' and new.moderated_at is not null)
       or (tg_op = 'UPDATE' and new.moderated_at is distinct from old.moderated_at)) then
    raise exception 'only moderators can change a removed garment' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger garments_guard_removal before insert or update on public.garments
  for each row execute function public.guard_garment_removal();

-- ---------------------------------------------------------------------------------------------
-- What suspended people and removed garments no longer do
-- ---------------------------------------------------------------------------------------------

-- Hidden from others (you always see yourself).
drop policy "profiles readable by signed-in users" on public.profiles;
create policy "profiles readable by signed-in users" on public.profiles for select to authenticated
  using (id = auth.uid() or (suspended_at is null and not public.is_blocked_between(id, auth.uid())));

create or replace function public.can_see_garment(g public.garments) returns boolean
language sql stable security definer set search_path = public as $$
  select g.owner_id = auth.uid()
      or (
        g.deleted_at is null
        and g.moderated_at is null
        and not public.is_suspended(g.owner_id)
        and not public.is_blocked_between(g.owner_id, auth.uid())
        and (
          (g.visibility = 'public' and not (select p.is_private from public.profiles p where p.id = g.owner_id))
          or (g.visibility in ('public', 'friends') and public.is_following(g.owner_id))
        )
      );
$$;

create or replace function public.can_see_wear_log(log_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.wear_logs w
    where w.id = log_id and w.deleted_at is null
      and (w.owner_id = auth.uid() or (public.is_following(w.owner_id) and not public.is_suspended(w.owner_id)))
  );
$$;

drop policy "followed wear logs" on public.wear_logs;
create policy "followed wear logs" on public.wear_logs for select to authenticated
  using (deleted_at is null and public.is_following(owner_id) and not public.is_suspended(owner_id));

drop policy "see comments" on public.wear_log_comments;
create policy "see comments" on public.wear_log_comments for select to authenticated
  using (
    public.can_see_wear_log(wear_log_id)
    and not public.is_blocked_between(author_id, auth.uid())
    and (author_id = auth.uid() or not public.is_suspended(author_id))
  );

drop policy "see my questions" on public.where_from_questions;
create policy "see my questions" on public.where_from_questions for select to authenticated
  using (asker_id = auth.uid() or (owner_id = auth.uid() and not public.is_suspended(asker_id)));

-- Can't act socially while suspended. Their own closet, outfits and settings keep working.
drop policy "request to follow" on public.follows;
create policy "request to follow" on public.follows for insert to authenticated
  with check (
    follower_id = auth.uid()
    and not public.is_suspended(auth.uid())
    and not public.is_suspended(followee_id)
    and not public.is_blocked_between(follower_id, followee_id)
  );

drop policy "like" on public.wear_log_likes;
create policy "like" on public.wear_log_likes for insert to authenticated
  with check (user_id = auth.uid() and not public.is_suspended(auth.uid()) and public.can_see_wear_log(wear_log_id));

drop policy "comment" on public.wear_log_comments;
create policy "comment" on public.wear_log_comments for insert to authenticated
  with check (author_id = auth.uid() and not public.is_suspended(auth.uid()) and public.can_see_wear_log(wear_log_id));

drop policy "ask about visible garments" on public.where_from_questions;
create policy "ask about visible garments" on public.where_from_questions for insert to authenticated
  with check (
    asker_id = auth.uid()
    and asker_id <> owner_id
    and not public.is_suspended(auth.uid())
    and status = 'open'
    and answer is null and answer_url is null and answer_store is null
    and public.can_see_garment_id(garment_id, owner_id)
  );

drop policy "owner answers" on public.where_from_questions;
create policy "owner answers" on public.where_from_questions for update to authenticated
  using (owner_id = auth.uid() and not public.is_suspended(auth.uid()))
  with check (owner_id = auth.uid());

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
    and p.suspended_at is null
    and p.handle !~ '^u[0-9a-f]{11}$'
    and not public.is_blocked_between(p.id, auth.uid())
    and (p.handle like '%' || replace(replace(needle.s, '%', ''), '_', '\_') || '%' or lower(p.name) like '%' || replace(needle.s, '%', '') || '%')
  order by (p.handle = needle.s) desc, (p.handle like needle.s || '%') desc, p.handle
  limit 20;
$$;

-- The public web page: suspended accounts and removed garments are gone.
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
      where g.owner_id = p.id and g.visibility = 'public' and g.deleted_at is null and g.moderated_at is null
    ), '[]'::jsonb) end
  )
  from public.profiles p
  where p.handle = lower(target_handle) and p.handle !~ '^u[0-9a-f]{11}$' and p.suspended_at is null;
$$;

-- ---------------------------------------------------------------------------------------------
-- Reports: what they are about, how they were resolved
-- ---------------------------------------------------------------------------------------------

create type report_target as enum ('comment', 'question', 'garment', 'profile');
create type moderation_action as enum ('dismissed', 'content_removed', 'user_suspended', 'suspension_lifted');

-- target_kind is fixed at insert: the content ids go null when content is deleted later.
alter table public.reports
  add column target_kind report_target,
  add column resolved_by uuid references public.profiles (id) on delete set null,
  add column resolution moderation_action,
  add column resolution_note text check (resolution_note is null or char_length(resolution_note) <= 500);
update public.reports set target_kind = case
  when comment_id is not null then 'comment'::report_target
  when question_id is not null then 'question'::report_target
  when garment_id is not null then 'garment'::report_target
  else 'profile'::report_target end;
alter table public.reports alter column target_kind set not null;
create index reports_open_idx on public.reports (created_at) where resolved_at is null;
create index reports_profile_idx on public.reports (profile_id);

create or replace function public.on_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.resolved_at := null;
  new.resolved_by := null;
  new.resolution := null;
  new.resolution_note := null;
  new.target_kind := case
    when new.comment_id is not null then 'comment'::report_target
    when new.question_id is not null then 'question'::report_target
    when new.garment_id is not null then 'garment'::report_target
    else 'profile'::report_target end;
  -- The person responsible: the author of what was reported, whatever the app sent.
  new.profile_id := coalesce(
    (select author_id from public.wear_log_comments where id = new.comment_id),
    (select asker_id from public.where_from_questions where id = new.question_id),
    (select owner_id from public.garments where id = new.garment_id),
    new.profile_id
  );
  new.snapshot := coalesce(
    (select body from public.wear_log_comments where id = new.comment_id),
    (select concat_ws(' / ', message, answer, answer_url) from public.where_from_questions where id = new.question_id),
    (select concat_ws(' / ', name, brand, image_path) from public.garments where id = new.garment_id),
    (select concat_ws(' / ', handle, name) from public.profiles where id = new.profile_id)
  );
  return new;
end $$;

create policy "moderators read reports" on public.reports for select to authenticated using (public.is_moderator());

-- Every decision, kept even if the report or the content goes away.
create table public.moderation_log (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid references public.profiles (id) on delete set null,
  action moderation_action not null,
  report_id uuid references public.reports (id) on delete set null,
  profile_id uuid references public.profiles (id) on delete set null,
  target text,
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);
alter table public.moderation_log enable row level security;
create policy "moderators read the log" on public.moderation_log for select to authenticated using (public.is_moderator());
create index moderation_log_profile_idx on public.moderation_log (profile_id, created_at desc);

-- ---------------------------------------------------------------------------------------------
-- The moderators' panel
-- ---------------------------------------------------------------------------------------------

create or replace function public.require_moderator() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_moderator() then
    raise exception 'moderators only' using errcode = '42501';
  end if;
end $$;

-- Open reports with what they point at, as it is now. Content is shown whatever its visibility:
-- moderators need to see what was reported.
create or replace function public.moderation_queue()
returns table (
  id uuid,
  created_at timestamptz,
  reason report_reason,
  details text,
  target_kind report_target,
  target_id uuid,
  snapshot text,
  content text,
  content_exists boolean,
  garment_image text,
  reporter_id uuid,
  reporter_handle text,
  profile_id uuid,
  profile_handle text,
  profile_name text,
  profile_avatar_hue smallint,
  profile_suspended boolean,
  previous_actions integer
)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_moderator();
  return query
  select r.id, r.created_at, r.reason, r.details, r.target_kind,
         case r.target_kind
           when 'comment' then r.comment_id
           when 'question' then r.question_id
           when 'garment' then r.garment_id
           else r.profile_id
         end,
         r.snapshot,
         case r.target_kind
           when 'comment' then c.body
           when 'question' then concat_ws(' / ', q.message, q.answer, q.answer_url)
           when 'garment' then concat_ws(', ', g.name, g.brand)
           else coalesce(nullif(p.name, ''), p.handle)
         end,
         case r.target_kind
           when 'comment' then c.id is not null
           when 'question' then q.id is not null
           when 'garment' then g.id is not null and g.moderated_at is null and g.deleted_at is null
           else p.id is not null
         end,
         g.image_path,
         r.reporter_id, rp.handle,
         r.profile_id, p.handle, p.name, p.avatar_hue, coalesce(p.suspended_at is not null, false),
         (select count(*)::int from public.moderation_log l
           where l.profile_id = r.profile_id and l.action in ('content_removed', 'user_suspended'))
  from public.reports r
  left join public.wear_log_comments c on c.id = r.comment_id
  left join public.where_from_questions q on q.id = r.question_id
  left join public.garments g on g.id = r.garment_id
  left join public.profiles p on p.id = r.profile_id
  left join public.profiles rp on rp.id = r.reporter_id
  where r.resolved_at is null
  order by r.created_at
  limit 200;
end $$;

-- Resolves a report and every other open report about the same thing:
--   dismissed        nothing breaks the rules;
--   content_removed  deletes the comment or question, or hides the garment from everyone else;
--   user_suspended   removes the content too and suspends the author (all their open reports close).
create or replace function public.resolve_report(p_report uuid, p_action moderation_action, p_note text default null)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  r public.reports;
  closed integer;
  note text := nullif(trim(coalesce(p_note, '')), '');
begin
  perform public.require_moderator();
  if p_action not in ('dismissed', 'content_removed', 'user_suspended') then
    raise exception 'unknown action %', p_action using errcode = '22023';
  end if;
  if note is not null and char_length(note) > 500 then
    raise exception 'note too long' using errcode = '22001';
  end if;
  select * into r from public.reports where reports.id = p_report for update;
  if not found then
    raise exception 'report not found' using errcode = 'P0002';
  end if;
  if r.resolved_at is not null then
    raise exception 'report already resolved' using errcode = '55000';
  end if;
  if p_action = 'content_removed' and r.target_kind = 'profile' then
    raise exception 'a profile report has no content to remove: dismiss it or suspend the account' using errcode = '22023';
  end if;
  if p_action = 'user_suspended' and r.profile_id is null then
    raise exception 'this account no longer exists' using errcode = '22023';
  end if;

  -- Close the reports first: deleting content sets their ids to null.
  update public.reports x
  set resolved_at = now(), resolved_by = auth.uid(), resolution = p_action, resolution_note = note
  where x.resolved_at is null
    and (
      x.id = r.id
      or (r.target_kind = 'comment' and x.comment_id = r.comment_id)
      or (r.target_kind = 'question' and x.question_id = r.question_id)
      or (r.target_kind = 'garment' and x.garment_id = r.garment_id)
      or (r.target_kind = 'profile' and x.target_kind = 'profile' and x.profile_id = r.profile_id)
      or (p_action = 'user_suspended' and x.profile_id = r.profile_id)
    );
  get diagnostics closed = row_count;

  if p_action in ('content_removed', 'user_suspended') then
    if r.comment_id is not null then
      delete from public.wear_log_comments where wear_log_comments.id = r.comment_id;
    elsif r.question_id is not null then
      delete from public.where_from_questions where where_from_questions.id = r.question_id;
    elsif r.garment_id is not null then
      update public.garments set moderated_at = now() where garments.id = r.garment_id and moderated_at is null;
    end if;
  end if;

  if p_action = 'user_suspended' then
    update public.profiles
    set suspended_at = now(), suspension_reason = coalesce(note, r.reason::text)
    where profiles.id = r.profile_id and suspended_at is null;
  end if;

  insert into public.moderation_log (moderator_id, action, report_id, profile_id, target, note)
  values (auth.uid(), p_action, r.id, r.profile_id, r.snapshot, note);
  return closed;
end $$;

-- Moderators can open the photo of a garment with an open report, and no other.
create or replace function public.is_reported_garment_image(path text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_moderator() and exists (
    select 1 from public.reports r join public.garments g on g.id = r.garment_id
    where r.resolved_at is null and g.image_path = path
  );
$$;
create policy "moderators read reported garment images" on storage.objects for select to authenticated
  using (bucket_id = 'garments' and public.is_reported_garment_image(name));

-- Suspended accounts, newest first, to review and lift.
create or replace function public.suspended_profiles()
returns table (id uuid, handle text, name text, avatar_hue smallint, suspended_at timestamptz, suspension_reason text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_moderator();
  return query
  select p.id, p.handle, p.name, p.avatar_hue, p.suspended_at, p.suspension_reason
  from public.profiles p
  where p.suspended_at is not null
  order by p.suspended_at desc
  limit 200;
end $$;

create or replace function public.lift_suspension(p_profile uuid, p_note text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  note text := nullif(trim(coalesce(p_note, '')), '');
begin
  perform public.require_moderator();
  update public.profiles set suspended_at = null, suspension_reason = null
  where profiles.id = p_profile and suspended_at is not null;
  if not found then
    raise exception 'this account is not suspended' using errcode = 'P0002';
  end if;
  insert into public.moderation_log (moderator_id, action, profile_id, target, note)
  select auth.uid(), 'suspension_lifted', p.id, concat_ws(' / ', p.handle, p.name), note
  from public.profiles p where p.id = p_profile;
end $$;

revoke execute on function public.is_moderator() from public, anon;
revoke execute on function public.is_suspended(uuid) from public, anon;
revoke execute on function public.require_moderator() from public, anon, authenticated;
revoke execute on function public.moderation_queue() from public, anon;
revoke execute on function public.resolve_report(uuid, moderation_action, text) from public, anon;
revoke execute on function public.suspended_profiles() from public, anon;
revoke execute on function public.lift_suspension(uuid, text) from public, anon;
revoke execute on function public.is_reported_garment_image(text) from public, anon;
grant execute on function public.is_reported_garment_image(text) to authenticated;
grant execute on function public.is_moderator() to authenticated;
grant execute on function public.is_suspended(uuid) to authenticated;
grant execute on function public.moderation_queue() to authenticated;
grant execute on function public.resolve_report(uuid, moderation_action, text) to authenticated;
grant execute on function public.suspended_profiles() to authenticated;
grant execute on function public.lift_suspension(uuid, text) to authenticated;
