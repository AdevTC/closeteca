-- "Download my data": export_my_data() returns everything about the caller and nobody else.
begin;
select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'ana@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', 'bruno@example.test');
update public.profiles set handle = 'ana', name = 'Ana', is_private = false where id = '00000000-0000-4000-8000-0000000000a1';
update public.profiles set handle = 'bruno', name = 'Bruno', is_private = false where id = '00000000-0000-4000-8000-0000000000b2';

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

insert into public.garments (id, owner_id, name, category, visibility, image_path) values
  ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-0000000000a1', 'Camisa lino', 'shirt', 'public', '00000000-0000-4000-8000-0000000000a1/a001.png'),
  ('00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-0000000000a1', 'Bufanda', 'scarf', 'private', null),
  ('00000000-0000-4000-8000-00000000b001', '00000000-0000-4000-8000-0000000000b2', 'Chaqueta', 'jacket', 'public', null);
insert into public.wear_logs (id, owner_id, worn_on, garment_ids) values
  ('00000000-0000-4000-8000-0000000a10a1', '00000000-0000-4000-8000-0000000000a1', '2026-12-10', '{00000000-0000-4000-8000-00000000a001}');
insert into public.follows (follower_id, followee_id, status, accepted_at) values
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1', 'accepted', now());
insert into public.wear_log_comments (wear_log_id, author_id, body) values
  ('00000000-0000-4000-8000-0000000a10a1', '00000000-0000-4000-8000-0000000000b2', 'Qué buena camisa');
insert into public.reports (reporter_id, garment_id, reason, snapshot) values
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-00000000a001', 'spam', 'Camisa lino (copy of Ana''s garment)');
insert into public.push_tokens (token, user_id, platform) values ('ExponentPushToken[bruno-device-1]', '00000000-0000-4000-8000-0000000000b2', 'ios');

select set_config('role', 'anon', true);
select throws_ok($$ select public.export_my_data() $$, '42501', null, 'nobody exports without signing in');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
create temp table ana as select public.export_my_data() as x;
select is((select x ->> 'format' from ana), 'vaultrobe-export', 'the export says what it is');
select is((select x -> 'account' ->> 'email' from ana), 'ana@example.test', 'with the account email');
select is((select x -> 'profile' ->> 'handle' from ana), 'ana', 'the profile');
select is((select jsonb_array_length(x -> 'garments') from ana), 2, 'all of her garments, private ones too, and nobody else''s');
select ok((select not (x -> 'garments' -> 0 ? 'owner_id') from ana), 'without internal ids');
select is((select g ->> 'image_path' from ana, jsonb_array_elements(x -> 'garments') g where g ->> 'id' = '00000000-0000-4000-8000-00000000a001'), '00000000-0000-4000-8000-0000000000a1/a001.png', 'with where each picture is stored');
select is((select x -> 'followers' -> 0 ->> 'handle' from ana), 'bruno', 'followers by their @username');
select is((select jsonb_array_length(x -> 'comments') from ana), 0, 'comments others wrote on her outfits are theirs, not hers');

select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
create temp table bruno as select public.export_my_data() as x;
select is((select x -> 'comments' -> 0 ->> 'body' from bruno), 'Qué buena camisa', 'the comments you wrote');
select is((select x -> 'comments' -> 0 ->> 'on_wear_log_of' from bruno), 'ana', 'and whose outfit they were on');
select ok((select not (x -> 'reports_made' -> 0 ? 'snapshot') from bruno), 'reports leave out the copy of the other person''s content');
select is((select x -> 'notification_devices' -> 0 ->> 'platform' from bruno), 'ios', 'which devices get notifications');
select ok((select position('bruno-device-1' in x::text) = 0 from bruno), 'but not the push token');

select * from finish();
rollback;
