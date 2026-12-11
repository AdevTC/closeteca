-- The trip that syncs between a person's phones: only theirs, one row each, pings the others,
-- goes in the data download and goes with the account. `npx supabase test db`.
begin;
select plan(13);

-- The Realtime service creates the daily partitions of realtime.messages; CI runs without it.
do $$
declare
  day date := (now() at time zone 'utc')::date;
  name text := 'messages_' || to_char(day, 'YYYY_MM_DD');
begin
  if to_regclass('realtime.' || name) is null then
    execute format('create table realtime.%I partition of realtime.messages for values from (%L) to (%L)', name, day, day + 1);
  end if;
end;
$$;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'ana@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', 'bruno@example.test');
update public.profiles set handle = 'ana', name = 'Ana', is_private = false where id = '00000000-0000-4000-8000-0000000000a1';
update public.profiles set handle = 'bruno', name = 'Bruno', is_private = false where id = '00000000-0000-4000-8000-0000000000b2';
-- They follow each other: even then, a trip is nobody else's business.
insert into public.follows (follower_id, followee_id, status, accepted_at) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b2', 'accepted', now()),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1', 'accepted', now());
delete from realtime.messages where topic like 'sync:%';

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;
create function pg_temp.as_admin() returns void language sql as $$
  select set_config('role', 'postgres', true);
  select set_config('request.jwt.claims', '', true);
$$;

-- Ana plans a trip ---------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select lives_ok(
  $$ insert into public.trips (owner_id, trip) values ('00000000-0000-4000-8000-0000000000a1', '{"place": {"name": "Lisboa"}, "packed": []}')
     on conflict (owner_id) do update set trip = excluded.trip $$,
  'she saves her trip');
select lives_ok(
  $$ insert into public.trips (owner_id, trip) values ('00000000-0000-4000-8000-0000000000a1', '{"place": {"name": "Lisboa"}, "packed": ["g1"]}')
     on conflict (owner_id) do update set trip = excluded.trip $$,
  'and saves it again over the same row (one per person)');
select is((select trip -> 'packed' ->> 0 from public.trips), 'g1', 'with the latest suitcase');
select throws_ok(
  $$ insert into public.trips (owner_id, trip) values ('00000000-0000-4000-8000-0000000000b2', '{}') $$,
  '42501', null, 'she cannot write a trip for someone else');
select throws_ok(
  $$ update public.trips set trip = '[1, 2]' where owner_id = '00000000-0000-4000-8000-0000000000a1' $$,
  '23514', null, 'a trip is an object');
select throws_ok(
  format($$ update public.trips set trip = jsonb_build_object('notes', %L) where owner_id = '00000000-0000-4000-8000-0000000000a1' $$, repeat('x', 70000)),
  '23514', null, 'and not a huge one');

select pg_temp.as_admin();
select is((select count(*)::int from realtime.messages where topic = 'sync:00000000-0000-4000-8000-0000000000a1' and event = 'changed'), 2,
  'each save pings her other phones');
select ok((select updated_at is not null from public.trips where owner_id = '00000000-0000-4000-8000-0000000000a1'), 'the server stamps when it changed');

-- Bruno, who follows her, sees nothing --------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
select is((select count(*)::int from public.trips), 0, 'a follower cannot see her trip');
update public.trips set trip = null where owner_id = '00000000-0000-4000-8000-0000000000a1';
select pg_temp.as_admin();
select is((select trip -> 'place' ->> 'name' from public.trips where owner_id = '00000000-0000-4000-8000-0000000000a1'), 'Lisboa', 'nor clear it');

-- Clearing keeps the row, so her other phones clear it too ------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
update public.trips set trip = null;
select is((select count(*)::int from public.trips where trip is null), 1, 'a cleared trip stays as an empty row');

-- The data download, and deleting the account -------------------------------------------------------
update public.trips set trip = '{"place": {"name": "Oporto"}}';
select is((select public.export_my_data() -> 'trip' -> 'place' ->> 'name'), 'Oporto', 'her trip is in her data download');
select pg_temp.as_admin();
delete from auth.users where id = '00000000-0000-4000-8000-0000000000a1';
select is((select count(*)::int from public.trips where owner_id = '00000000-0000-4000-8000-0000000000a1'), 0, 'and goes with her account');

select * from finish();
rollback;
