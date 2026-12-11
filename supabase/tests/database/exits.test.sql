-- Garments that left the closet (sold, donated…): hidden from others, outside the free plan's 150,
-- and a place is needed again to bring one back.
begin;
select plan(10);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'ana@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', 'bruno@example.test');
update public.profiles set is_private = false where id = '00000000-0000-4000-8000-0000000000a1';
insert into public.follows (follower_id, followee_id, status) values ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1', 'accepted');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- Ana (free) has a full closet: 150 garments, friends can see them.
insert into public.garments (id, owner_id, name, category, visibility)
  select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, '00000000-0000-4000-8000-0000000000a1', 'Prenda ' || n, 'tshirt', 'friends'
  from generate_series(1, 150) n;

select pg_temp.act_as('00000000-0000-4000-8000-0000000000a1');
select throws_ok($$ update public.garments set retired_at = current_date where id = '00000000-0000-4000-8000-000000000001' $$, '23514', null, 'a garment leaves with a reason');
select throws_ok($$ update public.garments set retired_at = current_date, retired_reason = 'donated', retired_price = 10 where id = '00000000-0000-4000-8000-000000000001' $$, '23514', null, 'only a sale has a price');
select lives_ok($$ update public.garments set retired_at = current_date, retired_reason = 'sold', retired_price = 25 where id = '00000000-0000-4000-8000-000000000001' $$, 'Ana sells one');
select lives_ok($$ insert into public.garments (owner_id, name, category) values (auth.uid(), 'La nueva', 'jeans') $$, 'what left makes room in the free plan');
select throws_ok($$ update public.garments set retired_at = null, retired_reason = null, retired_price = null where id = '00000000-0000-4000-8000-000000000001' $$, 'P0001', 'garment_limit_reached', 'bringing it back needs a place');
select lives_ok($$ insert into public.garments (id, owner_id, name, category, retired_at, retired_reason, retired_price) values ('00000000-0000-4000-8000-000000000001', auth.uid(), 'Prenda 1', 'tshirt', current_date, 'sold', 25)
                  on conflict (id) do update set name = excluded.name, retired_at = excluded.retired_at, retired_reason = excluded.retired_reason, retired_price = excluded.retired_price $$,
  'a full closet still syncs a garment that left (upsert)');
select is((select retired_price from public.garments where id = '00000000-0000-4000-8000-000000000001'), 25.00::numeric, 'with what it sold for');
select lives_ok($$ insert into public.garments (owner_id, name, category, retired_at, retired_reason) values (auth.uid(), 'Ya regalada', 'scarf', current_date, 'gifted') $$, 'one that arrives already gone takes no place');

-- Bruno follows her: he sees the garments she has, not the one she sold.
select pg_temp.act_as('00000000-0000-4000-8000-0000000000b2');
select is((select count(*)::int from public.shared_garments('00000000-0000-4000-8000-0000000000a1')), 149, 'followers see what is still in the closet');
select is((select count(*)::int from public.shared_garments(null, '{00000000-0000-4000-8000-000000000001}')), 0, 'not a garment that left');

select * from finish();
rollback;
