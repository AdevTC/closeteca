-- Row level security and sync behaviour. Run with `npx supabase test db` (local stack).
begin;
select plan(28);

-- Two people. Ana follows Bruno (a public account); Bruno doesn't follow Ana.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'ana@example.test', '{"name": "Ana", "locale": "en"}'),
  ('00000000-0000-4000-8000-00000000000b', 'bruno@example.test', '{}');

select is((select handle from public.profiles where id = '00000000-0000-4000-8000-00000000000a'), 'u00000000000', 'new accounts get a placeholder handle');
select is((select locale from public.profiles where id = '00000000-0000-4000-8000-00000000000a'), 'en', 'and the locale they signed up with');
select is((select locale from public.profiles where id = '00000000-0000-4000-8000-00000000000b'), 'es', 'a sign-up that names no language starts in Spanish');
select is(public.supported_locale('pt-PT'), 'pt', 'every language the app speaks is kept');
select is(public.supported_locale('nl'), 'en', 'any other gets English');
select throws_ok($$ update public.profiles set locale = 'nl' where id = '00000000-0000-4000-8000-00000000000a' $$, '23514', null, 'a profile only stores a language the app speaks');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- Bruno's closet ---------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');

insert into public.garments (id, owner_id, name, category, visibility, updated_at)
values ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-00000000000b', 'Chaqueta vaquera', 'jacket', 'friends', '2001-01-01');
select isnt((select updated_at from public.garments where id = '00000000-0000-4000-8000-0000000000b1'), '2001-01-01'::timestamptz, 'the server sets updated_at on insert, whatever the client sends');
select lives_ok($$ update public.garments set image_signature = 'AQIDBA==' where id = '00000000-0000-4000-8000-0000000000b1' $$, 'the owner stores the image signature');
select throws_ok($$ update public.garments set image_signature = repeat('A', 401) where id = '00000000-0000-4000-8000-0000000000b1' $$, '23514', null, 'an oversized signature is refused');

insert into public.wear_logs (owner_id, worn_on, garment_ids) values ('00000000-0000-4000-8000-00000000000b', '2026-12-09', '{00000000-0000-4000-8000-0000000000b1}');
select lives_ok($$ select public.replace_size_passport('[{"slot":"top","size":{"system":"letter","value":"M"}},{"slot":"top","size":{"system":"letter","value":"L"}},{"slot":"shoes","brand":"Veja","size":{"system":"shoe_eu","value":"43"}}]') $$, 'size passport can be replaced');
select is((select count(*)::int from public.size_passport), 2, 'duplicate slot entries collapse to one');
select is((select size ->> 'value' from public.size_passport where slot = 'top'), 'L', 'the last duplicate wins');

select throws_ok($$ update public.profiles set plan = 'pro' where id = auth.uid() $$, '42501', null, 'nobody upgrades their own plan');
select throws_ok($$ update public.profiles set terms_version = '2026-12-09' where id = auth.uid() $$, '42501', null, 'terms are not accepted by editing the profile');
select lives_ok($$ select public.accept_terms('2026-12-09') $$, 'terms are accepted through accept_terms');
select is((select terms_version from public.profiles where id = auth.uid()), '2026-12-09', 'which records the version');
select ok((select terms_accepted_at > now() - interval '1 minute' from public.profiles where id = auth.uid()), 'and the server time');
update public.profiles set handle = 'bruno', is_private = false where id = auth.uid();

-- Ana, a follower ------------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select is((select count(*)::int from public.shared_garments('00000000-0000-4000-8000-00000000000b')), 0, 'friends-only garments are hidden before following');
insert into public.follows (follower_id, followee_id) values ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b');
select is((select count(*)::int from public.shared_garments('00000000-0000-4000-8000-00000000000b')), 1, 'and visible after following');
select is((select count(*)::int from public.wear_logs), 1, 'followers see what you wore');
select is(public.handle_available('bruno'), false, 'a taken handle is not available');
select is(public.handle_available('BRUNO'), false, 'handles compare in lowercase');
update public.garments set name = 'mine now' where id = '00000000-0000-4000-8000-0000000000b1';
select is((select name from public.shared_garments(null, '{00000000-0000-4000-8000-0000000000b1}')), 'Chaqueta vaquera', 'nobody edits another closet');

-- Bruno deletes: soft delete, tombstones stay private -------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
update public.garments set deleted_at = now() where id = '00000000-0000-4000-8000-0000000000b1';
update public.wear_logs set deleted_at = now(), garment_ids = '{}' where worn_on = '2026-12-09';
select is((select count(*)::int from public.garments where deleted_at is not null), 1, 'the owner still pulls the tombstone');
select is(public.handle_available('bruno'), true, 'your own handle counts as available to you');

select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select is((select count(*)::int from public.shared_garments('00000000-0000-4000-8000-00000000000b')), 0, 'deleted garments disappear for friends');
select is((select count(*)::int from public.wear_logs), 0, 'and so do cleared wear logs');

-- Anonymous callers -------------------------------------------------------------------------------
reset role;
set local role anon;
select throws_ok($$ select public.handle_available('bruno') $$, '42501', null, 'anonymous callers cannot probe handles');

select * from finish();
rollback;
