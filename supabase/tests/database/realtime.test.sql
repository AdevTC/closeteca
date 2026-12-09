-- Live sync pings: what sends one, to whom, and who can listen. `npx supabase test db`.
begin;
select plan(14);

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
update public.profiles set handle = 'ana', name = 'Ana' where id = '00000000-0000-4000-8000-0000000000a1';
update public.profiles set handle = 'bruno', name = 'Bruno', is_private = false where id = '00000000-0000-4000-8000-0000000000b2';
delete from realtime.messages where topic like 'sync:%';

create function pg_temp.act_as(uid uuid, topic text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('realtime.topic', topic, true);
  select set_config('role', 'authenticated', true);
$$;
create function pg_temp.as_admin() returns void language sql as $$
  select set_config('role', 'postgres', true);
  select set_config('request.jwt.claims', '', true);
  select set_config('realtime.topic', '', true);
$$;
create function pg_temp.pings(owner uuid, ev text default 'changed') returns int language sql as $$
  select count(*)::int from realtime.messages where topic = 'sync:' || owner::text and event = ev;
$$;

-- One ping per statement and owner ----------------------------------------------------------------
insert into public.garments (id, owner_id, name, category) values
  ('00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-0000000000a1', 'Camisa', 'shirt'),
  ('00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-0000000000a1', 'Vaqueros', 'jeans'),
  ('00000000-0000-4000-8000-00000000a003', '00000000-0000-4000-8000-0000000000a1', 'Botas', 'boots');
select is(pg_temp.pings('00000000-0000-4000-8000-0000000000a1'), 1, 'three new garments, one ping');
select is((select payload->>'table' from realtime.messages where topic = 'sync:00000000-0000-4000-8000-0000000000a1'), 'garments', 'it says which table, nothing else');
select is((select private from realtime.messages where topic = 'sync:00000000-0000-4000-8000-0000000000a1'), true, 'on a private channel');

update public.garments set status = 'basket' where owner_id = '00000000-0000-4000-8000-0000000000a1';
select is(pg_temp.pings('00000000-0000-4000-8000-0000000000a1'), 2, 'an update pings');
delete from public.garments where id = '00000000-0000-4000-8000-00000000a003';
select is(pg_temp.pings('00000000-0000-4000-8000-0000000000a1'), 3, 'a delete pings');

insert into public.wear_logs (owner_id, worn_on, garment_ids) values ('00000000-0000-4000-8000-0000000000a1', '2026-12-10', '{00000000-0000-4000-8000-00000000a001}');
select ok(exists (select 1 from realtime.messages where payload->>'table' = 'wear_logs' and topic = 'sync:00000000-0000-4000-8000-0000000000a1'), 'wear logs ping their owner');
update public.profiles set city = 'Madrid' where id = '00000000-0000-4000-8000-0000000000a1';
select ok(exists (select 1 from realtime.messages where payload->>'table' = 'profiles' and topic = 'sync:00000000-0000-4000-8000-0000000000a1'), 'so does the profile');

insert into public.garments (owner_id, name, category) values
  ('00000000-0000-4000-8000-0000000000a1', 'Gorra', 'cap'),
  ('00000000-0000-4000-8000-0000000000b2', 'Abrigo', 'coat');
select is(array[pg_temp.pings('00000000-0000-4000-8000-0000000000a1') - 5, pg_temp.pings('00000000-0000-4000-8000-0000000000b2')], array[1, 1], 'one statement, two owners: one ping each');

-- Activity pings its recipient --------------------------------------------------------------------
insert into public.follows (follower_id, followee_id) values ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1');
select is(pg_temp.pings('00000000-0000-4000-8000-0000000000a1', 'activity'), 1, 'a follow request pings the bell');

-- Who can listen ---------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1', 'sync:00000000-0000-4000-8000-0000000000a1');
select ok((select count(*) from realtime.messages) > 0, 'you hear your own channel');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2', 'sync:00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from realtime.messages), 0, 'nobody else hears it');
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2', 'sync:00000000-0000-4000-8000-0000000000b2');
select ok((select count(*) from realtime.messages) > 0, 'Bruno hears his');
select throws_ok(
  $$insert into realtime.messages (topic, extension, event, payload, private) values ('sync:00000000-0000-4000-8000-0000000000a1', 'broadcast', 'changed', '{}', true)$$,
  '42501', null, 'and nobody can send to someone else''s channel');

select pg_temp.as_admin();
select ok(not has_function_privilege('authenticated', 'public.sync_ping()', 'execute'), 'the ping function is internal');

select * from finish();
rollback;
