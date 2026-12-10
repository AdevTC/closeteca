-- Activity and push: what creates an item, who sees it, devices and the call to send-push.
-- `npx supabase test db`.
begin;
select plan(34);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'ana@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', 'bruno@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'carla@example.test');
update public.profiles set handle = 'ana', name = 'Ana' where id = '00000000-0000-4000-8000-0000000000a1';
update public.profiles set handle = 'bruno', name = 'Bruno', is_private = false where id = '00000000-0000-4000-8000-0000000000b2';
update public.profiles set handle = 'carla', name = 'Carla', is_private = false where id = '00000000-0000-4000-8000-0000000000c3';

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;
create function pg_temp.as_admin() returns void language sql as $$
  select set_config('role', 'postgres', true);
  select set_config('request.jwt.claims', '', true);
$$;
create function pg_temp.kinds(uid uuid) returns text[] language sql as $$
  select coalesce(array_agg(kind::text order by kind::text), '{}') from public.activity where recipient_id = uid;
$$;

insert into public.garments (id, owner_id, name, category, visibility) values
  ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-0000000000a1', 'Camisa de lino', 'shirt', 'friends');
insert into public.garments (id, owner_id, name, category, visibility) values
  ('00000000-0000-4000-8000-00000000c001', '00000000-0000-4000-8000-0000000000c3', 'Abrigo', 'coat', 'public');
insert into public.wear_logs (id, owner_id, worn_on, garment_ids) values
  ('00000000-0000-4000-8000-0000000a10a1', '00000000-0000-4000-8000-0000000000a1', '2026-12-10', '{00000000-0000-4000-8000-00000000a001}'),
  ('00000000-0000-4000-8000-0000000c10c1', '00000000-0000-4000-8000-0000000000c3', '2026-12-10', '{00000000-0000-4000-8000-00000000c001}');

-- Follows ------------------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
insert into public.follows (follower_id, followee_id) values ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select is((select kind::text from public.activity), 'follow_request', 'a request to a private account reaches it');
select is((select count(*)::int from public.activity where read_at is null), 1, 'unread');
update public.follows set status = 'accepted' where follower_id = '00000000-0000-4000-8000-0000000000b2';
select is(pg_temp.kinds('00000000-0000-4000-8000-0000000000a1'), '{}', 'accepting clears the request');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
select is((select kind::text from public.activity), 'follow_accepted', 'and tells the follower');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
insert into public.follows (follower_id, followee_id) values ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c3');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000c3');
select is((select kind::text from public.activity), 'new_follower', 'following a public account is news for it');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
delete from public.follows where follower_id = auth.uid() and followee_id = '00000000-0000-4000-8000-0000000000c3';
select pg_temp.act_as('00000000-0000-4000-8000-0000000000c3');
select is((select count(*)::int from public.activity), 0, 'and unfollowing takes it back');

-- Comments and likes ------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
insert into public.wear_log_comments (id, wear_log_id, author_id, body) values
  ('00000000-0000-4000-8000-0000000c0001', '00000000-0000-4000-8000-0000000a10a1', auth.uid(), 'Qué bien te queda');
insert into public.wear_log_likes (wear_log_id, user_id) values ('00000000-0000-4000-8000-0000000a10a1', auth.uid());
delete from public.wear_log_likes where user_id = auth.uid();
insert into public.wear_log_likes (wear_log_id, user_id) values ('00000000-0000-4000-8000-0000000a10a1', auth.uid());
select is((select count(*)::int from public.activity), 1, 'people only see their own activity');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select is(pg_temp.kinds(auth.uid()), '{comment,like}', 'comments and likes on your outfit reach you, a like once');
select is((select preview from public.activity where kind = 'comment'), 'Qué bien te queda', 'with what they wrote');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
delete from public.wear_log_comments where id = '00000000-0000-4000-8000-0000000c0001';
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select is(pg_temp.kinds(auth.uid()), '{like}', 'a deleted comment takes its item with it');
insert into public.wear_log_comments (wear_log_id, author_id, body) values ('00000000-0000-4000-8000-0000000a10a1', auth.uid(), 'Gracias');
select is(pg_temp.kinds(auth.uid()), '{like}', 'your own comments are not news to you');

-- Questions and answers ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
insert into public.where_from_questions (id, garment_id, owner_id, asker_id, message) values
  ('00000000-0000-4000-8000-00000000f001', '00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-0000000000a1', auth.uid(), '¿De dónde es?');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select is((select subject || ' / ' || preview from public.activity where kind = 'question'), 'Camisa de lino / ¿De dónde es?', 'questions name the garment');
update public.where_from_questions set status = 'answered', answer = 'La compré en COS', answered_at = now() where id = '00000000-0000-4000-8000-00000000f001';
select isnt((select read_at from public.activity where kind = 'question'), null, 'answering settles the question');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
select is((select preview from public.activity where kind = 'answer'), 'La compré en COS', 'and the answer reaches who asked');

-- Read, blocks and suspensions -------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
select is(public.mark_activity_read(), 2, 'marking everything read');
select is((select count(*)::int from public.activity where read_at is null), 0, 'leaves nothing unread');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from public.activity where read_at is null), 1, 'and only for yourself');
select throws_ok($$ insert into public.activity (recipient_id, actor_id, kind) values (auth.uid(), '00000000-0000-4000-8000-0000000000b2', 'like') $$,
  '42501', null, 'nobody writes activity by hand');

select pg_temp.as_admin();
update public.profiles set suspended_at = now() where id = '00000000-0000-4000-8000-0000000000b2';
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from public.activity), 0, 'a suspended account''s activity is hidden');
select pg_temp.as_admin();
update public.profiles set suspended_at = null where id = '00000000-0000-4000-8000-0000000000b2';
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
insert into public.blocks (blocker_id, blocked_id) values (auth.uid(), '00000000-0000-4000-8000-0000000000b2');
select is((select count(*)::int from public.activity), 0, 'and so is a blocked one''s');

-- Devices and push --------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000c3');
select is((select push_prefs from public.profiles where id = auth.uid()), '{"follows": true, "comments": true, "likes": false, "questions": true}'::jsonb,
  'likes stay off the phone by default');
select lives_ok($$ select public.register_push_token('ExponentPushToken[carla-phone]', 'ios', 'en') $$, 'a device registers');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select lives_ok($$ select public.register_push_token('ExponentPushToken[carla-phone]', 'android', 'es') $$, 'the same device signed in as someone else');
select is((select user_id from public.push_tokens), '00000000-0000-4000-8000-0000000000a1'::uuid, 'moves to that account');
select lives_ok($$ select public.register_push_token('ExponentPushToken[carla-phone]', 'android', 'pt') $$, 'a phone in Portuguese registers in Portuguese');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000c3');
select is((select count(*)::int from public.push_tokens), 0, 'people only see their own devices');
select lives_ok($$ select public.unregister_push_token('ExponentPushToken[carla-phone]') $$, 'unregistering someone else''s device');
select pg_temp.as_admin();
select is((select count(*)::int from public.push_tokens), 1, 'does nothing');
select is((select locale from public.push_tokens), 'pt', 'and keeps its language');

-- Without the Vault secrets nothing is queued; with them, each new item is one call to send-push.
select pg_temp.as_admin();
delete from net.http_request_queue;
select pg_temp.act_as('00000000-0000-4000-8000-0000000000c3');
insert into public.follows (follower_id, followee_id) values (auth.uid(), '00000000-0000-4000-8000-0000000000a1');
select pg_temp.as_admin();
select is((select count(*)::int from net.http_request_queue), 0, 'no secrets, no push');
select vault.create_secret('http://127.0.0.1:9/functions/v1/send-push', 'push_function_url');
select vault.create_secret('test-secret', 'push_webhook_secret');
delete from public.follows where follower_id = '00000000-0000-4000-8000-0000000000c3';
select pg_temp.act_as('00000000-0000-4000-8000-0000000000c3');
insert into public.follows (follower_id, followee_id) values (auth.uid(), '00000000-0000-4000-8000-0000000000a1');
select pg_temp.as_admin();
select is((select count(*)::int from net.http_request_queue), 1, 'a new item asks send-push to deliver it');
select is((select convert_from(body, 'utf8')::jsonb ->> 'activity_id' from net.http_request_queue),
  (select id::text from public.activity where kind = 'follow_request'), 'naming the item');
select is((select headers ->> 'x-push-secret' from net.http_request_queue), 'test-secret', 'with the shared secret');
insert into public.wear_log_likes (wear_log_id, user_id) values ('00000000-0000-4000-8000-0000000c10c1', '00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from net.http_request_queue), 1, 'people without a device get no call');

select * from finish();
rollback;
