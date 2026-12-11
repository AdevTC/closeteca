-- The trip syncs with the account: every phone signed in sees the same suitcase, and ticking a
-- piece on one ticks it on the others. One row per person; the whole trip travels as JSON (the app
-- validates it on the way in, see parseTrip in packages/core/src/trip.ts). A cleared trip stays as
-- a row with trip = null, so other phones clear it too.

create table public.trips (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  trip jsonb check (trip is null or (jsonb_typeof(trip) = 'object' and octet_length(trip::text) <= 65536)),
  updated_at timestamptz not null default now()
);

alter table public.trips enable row level security;

create policy "own trip" on public.trips for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create trigger trips_touch before insert or update on public.trips for each row execute function public.touch_updated_at();

-- Open phones hear about it like any other change (see 20261213100000_realtime_sync.sql).
create trigger trips_ping_insert after insert on public.trips referencing new table as new_rows
  for each statement execute function public.sync_ping('owner_id', 'changed');
create trigger trips_ping_update after update on public.trips referencing new table as new_rows
  for each statement execute function public.sync_ping('owner_id', 'changed');
create trigger trips_ping_delete after delete on public.trips referencing old table as old_rows
  for each statement execute function public.sync_ping('owner_id', 'changed');

-- The data download includes the trip. The function from 20261219100000_rename_closeteca.sql,
-- with one line more.
create or replace function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'sign in to export your data' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'format', 'closeteca-export',
    'version', 1,
    'exported_at', now(),
    'account', (
      select jsonb_build_object('email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at,
                                'sign_in_methods', coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb))
      from auth.users u where u.id = me),
    'profile', (select to_jsonb(p) - 'id' from public.profiles p where p.id = me),
    'size_passport', coalesce((select jsonb_agg(to_jsonb(s) - 'owner_id' order by s.created_at, s.id) from public.size_passport s where s.owner_id = me), '[]'::jsonb),
    'garments', coalesce((select jsonb_agg(to_jsonb(g) - 'owner_id' order by g.created_at, g.id) from public.garments g where g.owner_id = me), '[]'::jsonb),
    'wear_logs', coalesce((select jsonb_agg(to_jsonb(w) - 'owner_id' order by w.worn_on, w.id) from public.wear_logs w where w.owner_id = me), '[]'::jsonb),
    'outfits', coalesce((select jsonb_agg(to_jsonb(o) - 'owner_id' order by o.created_at, o.id) from public.outfits o where o.owner_id = me), '[]'::jsonb),
    'planned_outfits', coalesce((select jsonb_agg(to_jsonb(po) - 'owner_id' order by po.planned_on) from public.planned_outfits po where po.owner_id = me), '[]'::jsonb),
    'trip', (select t.trip from public.trips t where t.owner_id = me),
    'ai_usage', coalesce((select jsonb_agg(to_jsonb(e) - 'owner_id' order by e.created_at, e.id) from public.usage_events e where e.owner_id = me), '[]'::jsonb),
    'following', coalesce((
      select jsonb_agg(jsonb_build_object('handle', p.handle, 'status', f.status, 'requested_at', f.created_at, 'accepted_at', f.accepted_at) order by f.created_at)
      from public.follows f join public.profiles p on p.id = f.followee_id where f.follower_id = me), '[]'::jsonb),
    'followers', coalesce((
      select jsonb_agg(jsonb_build_object('handle', p.handle, 'status', f.status, 'requested_at', f.created_at, 'accepted_at', f.accepted_at) order by f.created_at)
      from public.follows f join public.profiles p on p.id = f.follower_id where f.followee_id = me), '[]'::jsonb),
    'blocked', coalesce((
      select jsonb_agg(jsonb_build_object('handle', p.handle, 'since', b.created_at) order by b.created_at)
      from public.blocks b join public.profiles p on p.id = b.blocked_id where b.blocker_id = me), '[]'::jsonb),
    'likes', coalesce((
      select jsonb_agg(jsonb_build_object('wear_log_id', l.wear_log_id, 'owner', p.handle, 'worn_on', w.worn_on, 'liked_at', l.created_at) order by l.created_at)
      from public.wear_log_likes l join public.wear_logs w on w.id = l.wear_log_id join public.profiles p on p.id = w.owner_id
      where l.user_id = me), '[]'::jsonb),
    'comments', coalesce((
      select jsonb_agg((to_jsonb(c) - 'author_id') || jsonb_build_object('on_wear_log_of', p.handle) order by c.created_at)
      from public.wear_log_comments c join public.wear_logs w on w.id = c.wear_log_id join public.profiles p on p.id = w.owner_id
      where c.author_id = me), '[]'::jsonb),
    'questions_asked', coalesce((
      select jsonb_agg((to_jsonb(q) - 'asker_id' - 'owner_id') || jsonb_build_object('garment_owner', p.handle) order by q.created_at)
      from public.where_from_questions q join public.profiles p on p.id = q.owner_id where q.asker_id = me), '[]'::jsonb),
    'questions_received', coalesce((
      select jsonb_agg((to_jsonb(q) - 'asker_id' - 'owner_id') || jsonb_build_object('asked_by', p.handle) order by q.created_at)
      from public.where_from_questions q join public.profiles p on p.id = q.asker_id where q.owner_id = me), '[]'::jsonb),
    -- The snapshot is a copy of someone else's content, kept for moderation only.
    'reports_made', coalesce((
      select jsonb_agg(to_jsonb(r) - 'reporter_id' - 'snapshot' - 'resolved_by' order by r.created_at)
      from public.reports r where r.reporter_id = me), '[]'::jsonb),
    'moderation', coalesce((
      select jsonb_agg(jsonb_build_object('action', m.action, 'target', m.target, 'at', m.created_at) order by m.created_at)
      from public.moderation_log m where m.profile_id = me), '[]'::jsonb),
    'activity', coalesce((
      select jsonb_agg((to_jsonb(a) - 'recipient_id' - 'actor_id') || jsonb_build_object('from', p.handle) order by a.created_at)
      from public.activity a join public.profiles p on p.id = a.actor_id where a.recipient_id = me), '[]'::jsonb),
    -- The token itself only routes notifications; which devices get them is what's yours.
    'notification_devices', coalesce((
      select jsonb_agg(to_jsonb(t) - 'user_id' - 'token' order by t.updated_at)
      from public.push_tokens t where t.user_id = me), '[]'::jsonb),
    'listings', coalesce((select jsonb_agg(to_jsonb(li) - 'seller_id' order by li.created_at) from public.listings li where li.seller_id = me), '[]'::jsonb),
    'offers', coalesce((select jsonb_agg(to_jsonb(o) - 'buyer_id' - 'stripe_payment_intent' order by o.created_at) from public.offers o where o.buyer_id = me), '[]'::jsonb)
  );
end $$;
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;
