-- Activity: what other people did that concerns you (follow requests, new followers, comments,
-- likes, questions and answers). The app shows it in its activity screen, and each new item is
-- pushed to your phones when you allow it. Only these triggers write it.
--
-- Push needs two Vault secrets (see docs/ARCHITECTURE.md); without them nothing is sent:
--   select vault.create_secret('https://<project>.supabase.co/functions/v1/send-push', 'push_function_url');
--   select vault.create_secret('<random string>', 'push_webhook_secret');

create extension if not exists pg_net;

create type activity_kind as enum ('follow_request', 'follow_accepted', 'new_follower', 'comment', 'like', 'question', 'answer');

create table public.activity (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete cascade,
  kind activity_kind not null,
  wear_log_id uuid references public.wear_logs (id) on delete cascade,
  comment_id uuid references public.wear_log_comments (id) on delete cascade,
  question_id uuid references public.where_from_questions (id) on delete cascade,
  garment_id uuid references public.garments (id) on delete cascade,
  -- The garment's name, for questions and answers.
  subject text check (subject is null or char_length(subject) <= 80),
  -- The comment, question or answer itself.
  preview text check (preview is null or char_length(preview) <= 140),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (recipient_id <> actor_id)
);
create index activity_recipient_idx on public.activity (recipient_id, created_at desc);
create index activity_actor_idx on public.activity (actor_id);
-- One "wants to follow you" per person (a new request after a decline brings it back to the top),
-- and one like per outfit.
create unique index activity_follow_once on public.activity (recipient_id, actor_id, kind)
  where kind in ('follow_request', 'follow_accepted', 'new_follower');
create unique index activity_like_once on public.activity (actor_id, wear_log_id) where kind = 'like';
alter table public.activity enable row level security;

-- Yours only, and nothing from people you blocked, who blocked you, or who are suspended.
create policy "see my activity" on public.activity for select to authenticated
  using (recipient_id = auth.uid() and not public.is_blocked_between(actor_id, auth.uid()) and not public.is_suspended(actor_id));

create or replace function public.add_activity(
  p_recipient uuid,
  p_actor uuid,
  p_kind activity_kind,
  p_wear_log uuid default null,
  p_comment uuid default null,
  p_question uuid default null,
  p_garment uuid default null,
  p_subject text default null,
  p_preview text default null
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_recipient is null or p_actor is null or p_recipient = p_actor then
    return;
  end if;
  if p_kind in ('follow_request', 'follow_accepted', 'new_follower') then
    insert into public.activity (recipient_id, actor_id, kind)
    values (p_recipient, p_actor, p_kind)
    on conflict (recipient_id, actor_id, kind) where kind in ('follow_request', 'follow_accepted', 'new_follower')
    do update set created_at = now(), read_at = null;
  elsif p_kind = 'like' then
    insert into public.activity (recipient_id, actor_id, kind, wear_log_id)
    values (p_recipient, p_actor, p_kind, p_wear_log)
    on conflict (actor_id, wear_log_id) where kind = 'like' do nothing;
  else
    insert into public.activity (recipient_id, actor_id, kind, wear_log_id, comment_id, question_id, garment_id, subject, preview)
    values (p_recipient, p_actor, p_kind, p_wear_log, p_comment, p_question, p_garment,
            left(nullif(trim(p_subject), ''), 80), left(nullif(trim(p_preview), ''), 140));
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------
-- What creates activity
-- ---------------------------------------------------------------------------------------------

create or replace function public.on_follow_activity() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.add_activity(new.followee_id, new.follower_id,
      case when new.status = 'pending' then 'follow_request'::activity_kind else 'new_follower'::activity_kind end);
  elsif tg_op = 'UPDATE' then
    if old.status = 'pending' and new.status = 'accepted' then
      delete from public.activity where recipient_id = new.followee_id and actor_id = new.follower_id and kind = 'follow_request';
      perform public.add_activity(new.follower_id, new.followee_id, 'follow_accepted');
    end if;
  else
    -- Withdrawn, declined, unfollowed or removed: that news no longer holds.
    delete from public.activity
    where (recipient_id = old.followee_id and actor_id = old.follower_id and kind in ('follow_request', 'new_follower'))
       or (recipient_id = old.follower_id and actor_id = old.followee_id and kind = 'follow_accepted');
  end if;
  return null;
end $$;
create trigger follows_activity after insert or update of status or delete on public.follows
  for each row execute function public.on_follow_activity();

create or replace function public.on_comment_activity() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.add_activity(
    (select w.owner_id from public.wear_logs w where w.id = new.wear_log_id), new.author_id, 'comment',
    p_wear_log => new.wear_log_id, p_comment => new.id, p_preview => new.body);
  return null;
end $$;
create trigger wear_log_comments_activity after insert on public.wear_log_comments
  for each row execute function public.on_comment_activity();

create or replace function public.on_like_activity() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.add_activity((select w.owner_id from public.wear_logs w where w.id = new.wear_log_id), new.user_id, 'like', p_wear_log => new.wear_log_id);
  else
    delete from public.activity where kind = 'like' and actor_id = old.user_id and wear_log_id = old.wear_log_id;
  end if;
  return null;
end $$;
create trigger wear_log_likes_activity after insert or delete on public.wear_log_likes
  for each row execute function public.on_like_activity();

create or replace function public.on_question_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  garment_name text := (select g.name from public.garments g where g.id = new.garment_id);
begin
  if tg_op = 'INSERT' then
    perform public.add_activity(new.owner_id, new.asker_id, 'question',
      p_question => new.id, p_garment => new.garment_id, p_subject => garment_name, p_preview => new.message);
  elsif old.status = 'open' and new.status <> 'open' then
    -- Answering or dismissing settles the question for the owner.
    update public.activity set read_at = now()
    where question_id = new.id and kind = 'question' and read_at is null;
    if new.status = 'answered' then
      perform public.add_activity(new.asker_id, new.owner_id, 'answer',
        p_question => new.id, p_garment => new.garment_id, p_subject => garment_name,
        p_preview => coalesce(nullif(trim(new.answer), ''), new.answer_store, new.answer_url));
    end if;
  end if;
  return null;
end $$;
create trigger where_from_questions_activity after insert or update of status on public.where_from_questions
  for each row execute function public.on_question_activity();

-- Marks your activity as seen: all of it, or the ids given. Returns how many changed.
create or replace function public.mark_activity_read(p_ids uuid[] default null) returns integer
language plpgsql security definer set search_path = public as $$
declare
  changed integer;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  update public.activity set read_at = now()
  where recipient_id = auth.uid() and read_at is null and (p_ids is null or id = any (p_ids));
  get diagnostics changed = row_count;
  return changed;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Push
-- ---------------------------------------------------------------------------------------------

-- Which kinds of activity reach your phone. Likes stay in the app unless you turn them on.
alter table public.profiles
  add column push_prefs jsonb not null default '{"follows": true, "comments": true, "likes": false, "questions": true}'
  check (jsonb_typeof(push_prefs) = 'object');

-- One row per device (Expo push token). A device that changes account moves with it.
create table public.push_tokens (
  token text primary key check (char_length(token) between 10 and 200),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  locale text not null default 'es' check (locale in ('es', 'en')),
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
create policy "see my devices" on public.push_tokens for select to authenticated using (user_id = auth.uid());

create or replace function public.register_push_token(p_token text, p_platform text, p_locale text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  insert into public.push_tokens (token, user_id, platform, locale)
  values (p_token, auth.uid(), p_platform, case when p_locale = 'en' then 'en' else 'es' end)
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, locale = excluded.locale, updated_at = now();
end $$;

create or replace function public.unregister_push_token(p_token text) returns void
language sql security definer set search_path = public as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;

-- Hands each new item to the send-push function. pg_net sends it after the transaction commits,
-- so a failed send never undoes the comment, follow or answer that caused it.
create or replace function public.push_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  url text;
  secret text;
begin
  if not exists (select 1 from public.push_tokens t where t.user_id = new.recipient_id) then
    return null;
  end if;
  select decrypted_secret into url from vault.decrypted_secrets where name = 'push_function_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'push_webhook_secret';
  if url is null or secret is null then
    return null;
  end if;
  perform net.http_post(
    url := url,
    body := jsonb_build_object('activity_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret),
    timeout_milliseconds := 5000
  );
  return null;
end $$;
create trigger activity_push after insert or update of created_at on public.activity
  for each row execute function public.push_activity();

revoke execute on function public.add_activity(uuid, uuid, activity_kind, uuid, uuid, uuid, uuid, text, text) from public, anon, authenticated;
revoke execute on function public.on_follow_activity() from public, anon, authenticated;
revoke execute on function public.on_comment_activity() from public, anon, authenticated;
revoke execute on function public.on_like_activity() from public, anon, authenticated;
revoke execute on function public.on_question_activity() from public, anon, authenticated;
revoke execute on function public.push_activity() from public, anon, authenticated;
revoke execute on function public.mark_activity_read(uuid[]) from public, anon;
revoke execute on function public.register_push_token(text, text, text) from public, anon;
revoke execute on function public.unregister_push_token(text) from public, anon;
grant execute on function public.mark_activity_read(uuid[]) to authenticated;
grant execute on function public.register_push_token(text, text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;
