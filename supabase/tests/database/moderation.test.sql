-- Moderation: who can see reports, what each decision does, and what a suspension takes away.
-- `npx supabase test db`.
begin;
select plan(49);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000d1', 'mod@example.test'),
  ('00000000-0000-4000-8000-0000000000a1', 'ana@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', 'bruno@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'carla@example.test');
update public.profiles set handle = 'moderadora', name = 'Mod' where id = '00000000-0000-4000-8000-0000000000d1';
update public.profiles set handle = 'ana', name = 'Ana', is_private = false where id = '00000000-0000-4000-8000-0000000000a1';
update public.profiles set handle = 'bruno', name = 'Bruno', is_private = false where id = '00000000-0000-4000-8000-0000000000b2';
update public.profiles set handle = 'carla', name = 'Carla' where id = '00000000-0000-4000-8000-0000000000c3';
insert into public.moderators (user_id) values ('00000000-0000-4000-8000-0000000000d1');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;
create function pg_temp.as_admin() returns void language sql as $$
  select set_config('role', 'postgres', true);
  select set_config('request.jwt.claims', '', true);
$$;

-- Ana and Bruno are public and follow each other; Carla follows Ana.
insert into public.follows (follower_id, followee_id) values
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b2'),
  ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000a1');
insert into public.garments (id, owner_id, name, category, visibility, image_path) values
  ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-0000000000a1', 'Camiseta', 'tshirt', 'public', '00000000-0000-4000-8000-0000000000a1/a001.png'),
  ('00000000-0000-4000-8000-00000000b001', '00000000-0000-4000-8000-0000000000b2', 'Chaqueta', 'jacket', 'private', '00000000-0000-4000-8000-0000000000b2/b001.png');
insert into storage.objects (bucket_id, name) values
  ('garments', '00000000-0000-4000-8000-0000000000a1/a001.png'),
  ('garments', '00000000-0000-4000-8000-0000000000b2/b001.png');
insert into public.wear_logs (id, owner_id, worn_on, garment_ids) values
  ('00000000-0000-4000-8000-0000000a10a1', '00000000-0000-4000-8000-0000000000a1', '2026-12-10', '{00000000-0000-4000-8000-00000000a001}'),
  ('00000000-0000-4000-8000-0000000b10b1', '00000000-0000-4000-8000-0000000000b2', '2026-12-10', '{00000000-0000-4000-8000-00000000b001}');
-- Bruno comments twice on Ana's outfit and asks about her t-shirt.
insert into public.wear_log_comments (id, wear_log_id, author_id, body) values
  ('00000000-0000-4000-8000-0000000c0001', '00000000-0000-4000-8000-0000000a10a1', '00000000-0000-4000-8000-0000000000b2', 'Compra seguidores en mi web'),
  ('00000000-0000-4000-8000-0000000c0002', '00000000-0000-4000-8000-0000000a10a1', '00000000-0000-4000-8000-0000000000b2', 'Bonita camiseta');
insert into public.where_from_questions (id, garment_id, owner_id, asker_id, message) values
  ('00000000-0000-4000-8000-00000000f001', '00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b2', 'Insulto');

-- Reports -----------------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
insert into public.reports (id, reporter_id, comment_id, question_id, profile_id, reason) values
  ('00000000-0000-4000-8000-00000000e001', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000c0001', null, '00000000-0000-4000-8000-0000000000c3', 'spam'),
  ('00000000-0000-4000-8000-00000000e004', '00000000-0000-4000-8000-0000000000a1', null, null, '00000000-0000-4000-8000-0000000000b2', 'impersonation'),
  ('00000000-0000-4000-8000-00000000e005', '00000000-0000-4000-8000-0000000000a1', null, '00000000-0000-4000-8000-00000000f001', null, 'harassment');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000c3');
insert into public.reports (id, reporter_id, comment_id, reason) values
  ('00000000-0000-4000-8000-00000000e002', '00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000c0001', 'harassment');
insert into public.reports (id, reporter_id, garment_id, reason) values
  ('00000000-0000-4000-8000-00000000e003', '00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-00000000a001', 'inappropriate');

select pg_temp.as_admin();
select is((select profile_id from public.reports where id = '00000000-0000-4000-8000-00000000e001'), '00000000-0000-4000-8000-0000000000b2'::uuid,
  'a report points at the author of what was reported, whatever the app sent');
select is((select target_kind::text from public.reports where id = '00000000-0000-4000-8000-00000000e003'), 'garment', 'and records what kind of thing it is');

-- Only moderators -----------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from public.reports), 0, 'reporters can''t read reports');
select throws_ok($$ select * from public.moderation_queue() $$, '42501', null, 'nor open the queue');
select throws_ok($$ select public.resolve_report('00000000-0000-4000-8000-00000000e001', 'dismissed') $$, '42501', null, 'nor resolve a report');
select throws_ok($$ select * from public.suspended_profiles() $$, '42501', null, 'nor list suspended accounts');
select throws_ok($$ insert into public.moderators (user_id) values ('00000000-0000-4000-8000-0000000000a1') $$, '42501', null, 'nobody makes themselves a moderator');
select is((select count(*)::int from public.moderators), 0, 'and non-moderators see no moderators');
select is(public.is_moderator(), false, 'Ana is not a moderator');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
select throws_ok($$ update public.profiles set suspended_at = now() where id = auth.uid() $$, '42501', null, 'nobody suspends or unsuspends themselves');
select throws_ok($$ update public.profiles set suspension_reason = 'x' where id = auth.uid() $$, '42501', null, 'nor writes the reason');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000d1');
select is(public.is_moderator(), true, 'the moderator is one');
select is((select count(*)::int from public.moderators), 1, 'and sees their own row');
select is((select count(*)::int from public.moderation_queue()), 5, 'the queue has every open report');
select is((select content from public.moderation_queue() where id = '00000000-0000-4000-8000-00000000e001'), 'Compra seguidores en mi web', 'with the content as it is now');
select is((select profile_handle from public.moderation_queue() where id = '00000000-0000-4000-8000-00000000e003'), 'ana', 'and whose it is');
select is((select count(*)::int from public.reports), 5, 'moderators read reports');

-- Decisions -----------------------------------------------------------------------------------------
select throws_ok($$ select public.resolve_report('00000000-0000-4000-8000-00000000e004', 'content_removed') $$, '22023', null,
  'a profile report has no content to remove');
select throws_ok($$ select public.resolve_report('00000000-0000-4000-8000-00000000e004', 'suspension_lifted') $$, '22023', null,
  'lifting is not a way to resolve a report');
select is(public.resolve_report('00000000-0000-4000-8000-00000000e001', 'content_removed', 'Spam'), 2, 'removing a comment closes every report about it');
select pg_temp.as_admin();
select is((select count(*)::int from public.wear_log_comments where id = '00000000-0000-4000-8000-0000000c0001'), 0, 'and deletes it');
select is((select resolved_by from public.reports where id = '00000000-0000-4000-8000-00000000e002'), '00000000-0000-4000-8000-0000000000d1'::uuid, 'recording who decided');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000d1');
select throws_ok($$ select public.resolve_report('00000000-0000-4000-8000-00000000e002', 'dismissed') $$, '55000', null, 'a resolved report stays resolved');

select is(public.resolve_report('00000000-0000-4000-8000-00000000e003', 'content_removed'), 1, 'removing a garment');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
select is((select count(*)::int from public.shared_garments('00000000-0000-4000-8000-0000000000a1')), 0, 'hides it from followers');
select is((select count(*)::int from storage.objects where name like '00000000-0000-4000-8000-0000000000a1/%'), 0, 'with its image');
select is(jsonb_array_length(public.public_profile('ana') -> 'garments'), 0, 'and from the public page');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from public.garments where moderated_at is not null), 1, 'but it stays in its owner''s closet');
select throws_ok($$ update public.garments set moderated_at = null where owner_id = auth.uid() $$, '42501', null, 'and the owner can''t bring it back');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000d1');
select is(public.resolve_report('00000000-0000-4000-8000-00000000e005', 'user_suspended', 'Insultos'), 2,
  'suspending closes every open report about that person');
select is((select count(*)::int from public.moderation_queue()), 0, 'the queue is empty');
select is((select handle from public.suspended_profiles()), 'bruno', 'Bruno is suspended');

-- What a suspension takes away -------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from public.where_from_questions), 0, 'the reported question is gone');
select is((select count(*)::int from public.search_profiles('bruno')), 0, 'suspended people don''t show up in search');
select is((select count(*)::int from public.profiles where id = '00000000-0000-4000-8000-0000000000b2'), 0, 'nor as a profile');
select is((select count(*)::int from public.wear_logs where owner_id = '00000000-0000-4000-8000-0000000000b2'), 0, 'nor in the feed');
select is((select count(*)::int from public.wear_log_comments), 0, 'and their comments disappear');
select is(public.public_profile('bruno'), null, 'and their public page');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
select is((select count(*)::int from public.garments), 1, 'Bruno keeps his own closet');
select is((select count(*)::int from public.wear_log_comments), 1, 'and still sees what he wrote');
select throws_ok($$ insert into public.wear_log_comments (wear_log_id, author_id, body) values ('00000000-0000-4000-8000-0000000a10a1', auth.uid(), 'Hola') $$,
  '42501', null, 'but can''t comment');
select throws_ok($$ insert into public.follows (follower_id, followee_id) values (auth.uid(), '00000000-0000-4000-8000-0000000000c3') $$,
  '42501', null, 'nor follow anyone');

-- Lifting it -------------------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000d1');
select lives_ok($$ select public.lift_suspension('00000000-0000-4000-8000-0000000000b2', 'Revisado') $$, 'a moderator lifts a suspension');
select throws_ok($$ select public.lift_suspension('00000000-0000-4000-8000-0000000000b2') $$, 'P0002', null, 'only once');
select is((select array_agg(action::text order by action::text) from public.moderation_log),
  array['content_removed', 'content_removed', 'suspension_lifted', 'user_suspended'], 'every decision is in the log');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from public.search_profiles('bruno')), 1, 'and Bruno is back');

-- Photos of reported garments -------------------------------------------------------------------
-- Ana's pyjamas are private: only their report lets a moderator open the photo, and only while open.
select pg_temp.as_admin();
insert into public.garments (id, owner_id, name, category, visibility, image_path) values
  ('00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-0000000000a1', 'Pijama', 'tshirt', 'private', '00000000-0000-4000-8000-0000000000a1/a002.png');
insert into storage.objects (bucket_id, name) values ('garments', '00000000-0000-4000-8000-0000000000a1/a002.png');
insert into public.reports (id, reporter_id, garment_id, reason) values
  ('00000000-0000-4000-8000-00000000e006', '00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-00000000a002', 'inappropriate');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000d1');
select is((select array_agg(name) from storage.objects where name like '%/a002.png' or name like '%/b001.png'), array['00000000-0000-4000-8000-0000000000a1/a002.png'],
  'moderators open the photo of a reported private garment, and no other private photo');
select lives_ok($$ select public.resolve_report('00000000-0000-4000-8000-00000000e006', 'dismissed') $$, 'once dismissed');
select is((select count(*)::int from storage.objects where name like '%/a002.png'), 0, 'the photo is private again');

select * from finish();
rollback;
