-- Live sync between open devices. When a user's own data changes, the database sends a ping
-- (no data) to that user's private Realtime channel `sync:<user id>`; each open device then
-- runs its normal incremental sync. New activity pings its recipient the same way, so the bell
-- updates without waiting.
--
-- One ping per statement and owner, not per row: a sync that upserts 200 garments sends one.

create or replace function public.sync_ping()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_column text := tg_argv[0];
  event text := coalesce(tg_argv[1], 'changed');
  owner uuid;
begin
  -- Only the transition table that exists for this event is read.
  if tg_op = 'DELETE' then
    for owner in execute format('select distinct %I from old_rows', owner_column) loop
      perform realtime.send(jsonb_build_object('table', tg_table_name), event, 'sync:' || owner::text, true);
    end loop;
  else
    for owner in execute format('select distinct %I from new_rows', owner_column) loop
      perform realtime.send(jsonb_build_object('table', tg_table_name), event, 'sync:' || owner::text, true);
    end loop;
  end if;
  return null;
end;
$$;

revoke all on function public.sync_ping() from public, anon, authenticated;

-- Three statement triggers per table: a trigger with transition tables can only have one event.
do $$
declare
  t record;
begin
  for t in
    select * from (values
      ('garments', 'owner_id', 'changed'),
      ('wear_logs', 'owner_id', 'changed'),
      ('outfits', 'owner_id', 'changed'),
      ('planned_outfits', 'owner_id', 'changed'),
      ('size_passport', 'owner_id', 'changed'),
      ('profiles', 'id', 'changed'),
      ('activity', 'recipient_id', 'activity')
    ) as v(tbl, owner_column, event)
  loop
    execute format(
      'create trigger %I after insert on public.%I referencing new table as new_rows for each statement execute function public.sync_ping(%L, %L)',
      t.tbl || '_ping_insert', t.tbl, t.owner_column, t.event);
    execute format(
      'create trigger %I after update on public.%I referencing new table as new_rows for each statement execute function public.sync_ping(%L, %L)',
      t.tbl || '_ping_update', t.tbl, t.owner_column, t.event);
    execute format(
      'create trigger %I after delete on public.%I referencing old table as old_rows for each statement execute function public.sync_ping(%L, %L)',
      t.tbl || '_ping_delete', t.tbl, t.owner_column, t.event);
  end loop;
end;
$$;

-- Only you can listen to your channel.
create policy "listen to my sync channel"
  on realtime.messages for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and realtime.topic() = 'sync:' || (select auth.uid())::text
  );
