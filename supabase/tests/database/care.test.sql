-- How a garment is washed: only what a label can say gets stored.
begin;
select plan(8);

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000a1', 'ana@example.test');
insert into public.garments (id, owner_id, name, category) values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'Camiseta', 'tshirt');

create function pg_temp.care(value text) returns void language sql as $$
  update public.garments set care = value::jsonb where id = '00000000-0000-4000-8000-000000000001';
$$;

select lives_ok($$ select pg_temp.care('{"wash": "machine", "temp": 40, "dryer": true}') $$, 'machine at 40 °C, with the dryer');
select lives_ok($$ select pg_temp.care('{"wash": "dryClean", "dryer": false}') $$, 'the dry cleaner, no temperature');
select lives_ok($$ select pg_temp.care(null) $$, 'empty again: the app works it out');
select throws_ok($$ select pg_temp.care('{"wash": "machine", "temp": 50, "dryer": true}') $$, '23514', null, 'only 30, 40 or 60 °C');
select throws_ok($$ select pg_temp.care('{"wash": "hand", "temp": 30, "dryer": false}') $$, '23514', null, 'no temperature outside the machine');
select throws_ok($$ select pg_temp.care('{"wash": "machine", "temp": 30}') $$, '23514', null, 'the dryer is always said');
select throws_ok($$ select pg_temp.care('{"dryer": true}') $$, '23514', null, 'and how it is washed');
select throws_ok($$ select pg_temp.care('{"wash": "machine", "temp": 30, "dryer": true, "notes": "x"}') $$, '23514', null, 'nothing else rides along');

select * from finish();
rollback;
