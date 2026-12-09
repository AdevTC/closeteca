-- The free plan's garment limit: new garments stop at 150; edits, deletes and Pro don't.
begin;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'ana@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', 'bruno@example.test');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- Ana (free) has 149 garments, one of them in the bin.
insert into public.garments (id, owner_id, name, category)
  select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, '00000000-0000-4000-8000-0000000000a1', 'Prenda ' || n, 'tshirt'
  from generate_series(1, 150) n;
update public.garments set deleted_at = now() where id = '00000000-0000-4000-8000-000000000150';

select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select is(public.garment_limit(auth.uid()), 150, 'the free plan keeps 150 garments');
select lives_ok($$ insert into public.garments (owner_id, name, category) values (auth.uid(), 'La 150', 'jeans') $$, 'the 150th fits');
select throws_ok($$ insert into public.garments (owner_id, name, category) values (auth.uid(), 'La 151', 'jeans') $$, 'P0001', 'garment_limit_reached', 'the 151st does not');
select lives_ok($$ insert into public.garments (id, owner_id, name, category) values ('00000000-0000-4000-8000-000000000001', auth.uid(), 'Renamed', 'tshirt')
                  on conflict (id) do update set name = excluded.name $$, 'a full closet still syncs edits (upsert of an existing garment)');
select throws_ok($$ update public.garments set deleted_at = null where id = '00000000-0000-4000-8000-000000000150' $$, 'P0001', 'garment_limit_reached', 'nor does one come back from the bin');
update public.garments set deleted_at = now() where id = '00000000-0000-4000-8000-000000000002';
select lives_ok($$ insert into public.garments (owner_id, name, category) values (auth.uid(), 'Otra', 'jeans') $$, 'deleting one makes room');
select throws_ok($$ insert into public.garments (owner_id, name, category) select auth.uid(), 'Lote', 'tshirt' from generate_series(1, 2) $$, 'P0001', 'garment_limit_reached', 'a batch that overflows is refused as a whole');

-- Pro has no limit.
reset role;
update public.profiles set plan = 'pro' where id = '00000000-0000-4000-8000-0000000000a1';
select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select is(public.garment_limit(auth.uid()), null, 'Pro has no limit');
select lives_ok($$ insert into public.garments (owner_id, name, category) select auth.uid(), 'Pro ' || n, 'tshirt' from generate_series(1, 5) n $$, 'and keeps adding');

select * from finish();
rollback;
