-- Follow requests, privacy, blocking, likes and "where is it from?". `npx supabase test db`.
begin;
select plan(41);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'ana@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', 'bruno@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'carla@example.test');
update public.profiles set handle = 'ana', name = 'Ana' where id = '00000000-0000-4000-8000-0000000000a1';
update public.profiles set handle = 'bruno', name = 'Bruno', is_private = false where id = '00000000-0000-4000-8000-0000000000b2';
update public.profiles set handle = 'carla_v', name = 'Carla Vidal' where id = '00000000-0000-4000-8000-0000000000c3';

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- Ana (private) has a friends-only shirt and a public scarf, and wore the shirt today.
insert into public.garments (id, owner_id, name, category, visibility, purchase_store, purchase_url) values
  ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-0000000000a1', 'Camisa lino', 'shirt', 'friends', 'COS', 'https://cos.com/shirt'),
  ('00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-0000000000a1', 'Bufanda', 'scarf', 'public', null, null),
  ('00000000-0000-4000-8000-00000000a003', '00000000-0000-4000-8000-0000000000a1', 'Pijama', 'tshirt', 'private', null, null);
update public.garments set image_path = '00000000-0000-4000-8000-0000000000a1/' || id || '.png' where id in ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-00000000a003');
insert into storage.objects (bucket_id, name) select 'garments', image_path from public.garments where image_path is not null;
insert into public.wear_logs (id, owner_id, worn_on, garment_ids) values
  ('00000000-0000-4000-8000-0000000a10a1', '00000000-0000-4000-8000-0000000000a1', '2026-12-10', '{00000000-0000-4000-8000-00000000a001}');

-- Requests ---------------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
insert into public.follows (follower_id, followee_id) values ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1');
select is((select status::text from public.follows where follower_id = auth.uid()), 'pending', 'following a private account is a request');
select is((select count(*)::int from public.shared_garments('00000000-0000-4000-8000-0000000000a1')), 0, 'a private account shows nothing until it accepts you, not even public garments');
select is((select count(*)::int from public.garments), 0, 'other people''s garments are never read directly');
select is((select count(*)::int from public.wear_logs), 0, 'and no outfits');
-- RLS lets only the followee approve: this touches no rows.
update public.follows set status = 'accepted' where follower_id = auth.uid();
select is((select status::text from public.follows where follower_id = auth.uid()), 'pending', 'nobody approves their own request');
insert into public.follows (follower_id, followee_id, status) values ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000c3', 'accepted');
select is((select status::text from public.follows where followee_id = '00000000-0000-4000-8000-0000000000c3'), 'pending', 'nobody inserts an accepted follow to a private account');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
update public.follows set status = 'accepted' where follower_id = '00000000-0000-4000-8000-0000000000b2';
select isnt((select accepted_at from public.follows where follower_id = '00000000-0000-4000-8000-0000000000b2'), null, 'approving stamps accepted_at');
select is((select followers from public.follow_counts('00000000-0000-4000-8000-0000000000a1')), 1, 'follower counts include accepted follows');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
select is((select count(*)::int from public.shared_garments('00000000-0000-4000-8000-0000000000a1')), 2, 'approved followers see friends-only garments, not private ones');
select is((select purchase_store from public.shared_garments(null, '{00000000-0000-4000-8000-00000000a001}')), 'COS', 'with where it was bought');
select is((select count(*)::int from storage.objects), 1, 'and only images of garments they can see');
select is((select count(*)::int from public.wear_logs), 1, 'and today''s outfit');

-- Public accounts accept at once ------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
insert into public.follows (follower_id, followee_id) values ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b2');
select is((select status::text from public.follows where follower_id = auth.uid()), 'accepted', 'following a public account is immediate');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000c3');
insert into public.follows (follower_id, followee_id) values ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000a1');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
update public.profiles set is_private = false where id = auth.uid();
select is((select status::text from public.follows where follower_id = '00000000-0000-4000-8000-0000000000c3'), 'accepted', 'going public accepts waiting requests');
update public.profiles set is_private = true where id = auth.uid();

-- Likes -------------------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
select lives_ok($$ insert into public.wear_log_likes (wear_log_id, user_id) values ('00000000-0000-4000-8000-0000000a10a1', '00000000-0000-4000-8000-0000000000b2') $$, 'followers can like today''s outfit');
select is((select count(*)::int from public.wear_log_likes), 1, 'and see the like');
select lives_ok($$ insert into public.wear_log_comments (id, wear_log_id, author_id, body) values ('00000000-0000-4000-8000-0000000c0001', '00000000-0000-4000-8000-0000000a10a1', '00000000-0000-4000-8000-0000000000b2', 'Qué bien te queda') $$, 'followers comment on today''s outfit');
select throws_ok($$ insert into public.wear_log_comments (wear_log_id, author_id, body) values ('00000000-0000-4000-8000-0000000a10a1', '00000000-0000-4000-8000-0000000000b2', '   ') $$, '23514', null, 'comments cannot be blank');
select lives_ok($$ insert into public.reports (reporter_id, comment_id, reason) values ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000c0001', 'spam') $$, 'anyone can report');
select is((select count(*)::int from public.reports), 0, 'but nobody reads reports from the app');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
delete from public.follows where follower_id = '00000000-0000-4000-8000-0000000000c3';
select is((select count(*)::int from public.follows where followee_id = auth.uid()), 1, 'you can remove a follower');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000c3');
select is((select count(*)::int from public.wear_log_comments), 0, 'people who do not follow see no comments');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
delete from public.wear_log_comments where id = '00000000-0000-4000-8000-0000000c0001';
select is((select count(*)::int from public.wear_log_comments), 0, 'the outfit''s owner removes comments on it');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');

-- Where is it from? -------------------------------------------------------------------------------
select lives_ok($$ insert into public.where_from_questions (garment_id, asker_id, owner_id, message) values ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1', '¿De dónde es?') $$, 'followers ask about visible garments');
select throws_ok($$ insert into public.where_from_questions (garment_id, asker_id, owner_id) values ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1') $$, '23505', null, 'one open question per garment and person');
select throws_ok($$ insert into public.where_from_questions (garment_id, asker_id, owner_id) values ('00000000-0000-4000-8000-00000000a003', '00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1') $$, '42501', null, 'nobody asks about a private garment');
select throws_ok($$ update public.where_from_questions set answer = 'mine' where asker_id = auth.uid() $$, 'P0001', null, 'the asker cannot answer');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
update public.where_from_questions set answer = 'De COS, en rebajas', answer_store = 'COS', answer_url = 'https://cos.com/shirt', status = 'answered';
select isnt((select answered_at from public.where_from_questions), null, 'answering stamps answered_at');
select throws_ok($$ update public.where_from_questions set answer_url = 'javascript:alert(1)' $$, '23514', null, 'answer links must be http(s)');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
select is((select answer_url from public.where_from_questions), 'https://cos.com/shirt', 'the asker reads the answer');
select lives_ok($$ update public.where_from_questions set seen_at = now() $$, 'and marks it seen');

-- Search ------------------------------------------------------------------------------------------
select is((select array_agg(handle order by handle) from public.search_profiles('a')), null, 'searches need two characters');
select is((select handle from public.search_profiles('carl')), 'carla_v', 'search by handle');
select is((select handle from public.search_profiles('vidal')), 'carla_v', 'search by name');
select is((select follow::text from public.search_profiles('ana')), 'accepted', 'search says whether you follow them');

-- Blocking ----------------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
insert into public.blocks (blocker_id, blocked_id) values ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b2');
select is((select count(*)::int from public.follows where '00000000-0000-4000-8000-0000000000b2' in (follower_id, followee_id)), 0, 'blocking removes follows both ways');
select is((select handle from public.blocked_profiles()), 'bruno', 'you can still see who you blocked, to unblock them');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
select is((select count(*)::int from public.shared_garments('00000000-0000-4000-8000-0000000000a1')), 0, 'blocked people see none of your garments, not even public ones');
select is((select count(*)::int from public.search_profiles('ana')), 0, 'nor find you in search');
select throws_ok($$ insert into public.follows (follower_id, followee_id) values ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1') $$, '42501', null, 'nor follow you again');

-- Public page -------------------------------------------------------------------------------------
reset role;
set local role anon;
select is((public.public_profile('ana') -> 'garments'), '[]'::jsonb, 'private accounts show no garments on the web');

select * from finish();
rollback;
