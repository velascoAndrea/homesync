-- Phase 3: pets, their weight history, care schedules (medicines and other
-- care) and the daily care events people confirm.
--
-- Same privacy rule as Phase 2: rows belong to a household and only its active
-- members see them (private.my_household_ids()).
--
-- People are stored by user id (text, auth.uid()); the app shows their name from
-- members, including people who left (history keeps their name).
--
-- HomeSync only reminds and records what people write. Nothing here reads,
-- interprets or calculates medicines or doses: instructions are free text.
--
-- Care events are generated from the schedules when someone opens the app
-- (public.ensure_care_events), not by a timer. Confirming a dose is a
-- conditional update on the server (status = 'pending'), so two people
-- confirming at once leaves exactly one record.

-- Helpers ---------------------------------------------------------------------

-- [{"time": "08:00", "assignee": "<user id>" | null}, ...], 1 to 8 distinct times.
create function private.valid_care_slots(p jsonb) returns boolean
  language sql immutable set search_path = ''
as $$
  select jsonb_typeof(p) = 'array'
     and jsonb_array_length(p) between 1 and 8
     and not exists (
       select 1 from jsonb_array_elements(p) s
       where jsonb_typeof(s) <> 'object'
          or coalesce(s ->> 'time', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
          or (s ? 'assignee' and jsonb_typeof(s -> 'assignee') not in ('string', 'null'))
     )
     and (select count(distinct s ->> 'time') from jsonb_array_elements(p) s) = jsonb_array_length(p)
$$;
grant execute on function private.valid_care_slots(jsonb) to authenticated;

-- The name a person has (or had) in a household.
create function private.member_name(p_household uuid, p_user text) returns text
  language sql stable security definer set search_path = ''
as $$
  select m.display_name from public.members m
  where m.household_id = p_household and m.user_id = p_user
  order by m.left_at is null desc, m.joined_at desc
  limit 1
$$;
revoke execute on function private.member_name(uuid, text) from public;

-- Child rows take their household from their pet, so they cannot point elsewhere.
create function private.set_household_from_pet() returns trigger
  language plpgsql set search_path = ''
as $$
begin
  new.household_id := (select p.household_id from public.pets p where p.id = new.pet_id);
  return new;
end
$$;

create function private.touch_updated_at() returns trigger
  language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

-- Pets ------------------------------------------------------------------------

create table public.pets (
  id                 uuid primary key default gen_random_uuid(),
  household_id       uuid not null references public.households (id) on delete cascade,
  name               text not null check (char_length(btrim(name)) between 1 and 40),
  kind               text not null check (kind in ('dog', 'cat', 'other')),
  breed              text check (char_length(breed) <= 60),
  sex                text check (sex in ('female', 'male')),
  -- Exact birth date, or an estimate from "unos 5 años" (birth_date_approx).
  birth_date         date,
  birth_date_approx  boolean not null default false,
  sterilized         boolean,
  special_care       text check (char_length(special_care) <= 500),
  vet_name           text check (char_length(vet_name) <= 80),
  vet_phone          text check (char_length(vet_phone) <= 30),
  notes              text check (char_length(notes) <= 1000),
  color              text not null default 'orchid'
                       check (color in ('lilac', 'peach', 'sky', 'orchid', 'mint', 'sun')),
  created_by         text not null default auth.uid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index pets_household_idx on public.pets (household_id);
create trigger pets_touch_updated_at before update on public.pets
  for each row execute function private.touch_updated_at();

alter table public.pets enable row level security;
create policy "pets_select_member" on public.pets for select to authenticated
  using (household_id in (select private.my_household_ids()));
create policy "pets_insert_member" on public.pets for insert to authenticated
  with check (household_id in (select private.my_household_ids()));
create policy "pets_update_member" on public.pets for update to authenticated
  using (household_id in (select private.my_household_ids()))
  with check (household_id in (select private.my_household_ids()));
create policy "pets_delete_member" on public.pets for delete to authenticated
  using (household_id in (select private.my_household_ids()));

grant select, delete on public.pets to authenticated;
grant insert (household_id, name, kind, breed, sex, birth_date, birth_date_approx, sterilized,
              special_care, vet_name, vet_phone, notes, color) on public.pets to authenticated;
grant update (name, kind, breed, sex, birth_date, birth_date_approx, sterilized,
              special_care, vet_name, vet_phone, notes, color) on public.pets to authenticated;

-- Weight history ----------------------------------------------------------------

create table public.pet_weights (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  pet_id        uuid not null references public.pets (id) on delete cascade,
  value         numeric(6, 2) not null check (value > 0 and value < 1000),
  unit          text not null default 'kg' check (unit in ('kg', 'lb')),
  recorded_by   text not null default auth.uid(),
  recorded_at   timestamptz not null default now()
);

create index pet_weights_pet_idx on public.pet_weights (pet_id, recorded_at desc);
create index pet_weights_household_idx on public.pet_weights (household_id);
create trigger pet_weights_household before insert on public.pet_weights
  for each row execute function private.set_household_from_pet();

alter table public.pet_weights enable row level security;
create policy "pet_weights_select_member" on public.pet_weights for select to authenticated
  using (household_id in (select private.my_household_ids()));
create policy "pet_weights_insert_member" on public.pet_weights for insert to authenticated
  with check (household_id in (select private.my_household_ids()) and recorded_by = (select auth.uid()));

grant select on public.pet_weights to authenticated;
grant insert (pet_id, value, unit) on public.pet_weights to authenticated;

-- Care schedules (medicines and other care) ---------------------------------------

create table public.care_schedules (
  id                 uuid primary key default gen_random_uuid(),
  household_id       uuid not null references public.households (id) on delete cascade,
  pet_id             uuid not null references public.pets (id) on delete cascade,
  kind               text not null check (kind in ('medicine', 'care')),
  name               text not null check (char_length(btrim(name)) between 1 and 60),
  -- Exactly as the household wrote it. Never parsed.
  instructions       text check (char_length(instructions) <= 300),
  slots              jsonb not null check (private.valid_care_slots(slots)),
  -- null = every day; otherwise days of the week, 0 = Sunday.
  days               smallint[] check (days is null or (cardinality(days) between 1 and 7
                                       and days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[])),
  start_date         date not null,
  end_date           date check (end_date is null or end_date >= start_date),
  notify_all         boolean not null default true,
  notify             text[] not null default '{}',
  created_by         text not null default auth.uid(),
  created_at         timestamptz not null default now(),
  ended_at           timestamptz,
  -- Last local day whose events exist. Edits to times or days apply after it.
  generated_through  date
);

create index care_schedules_pet_idx on public.care_schedules (pet_id);
create index care_schedules_household_idx on public.care_schedules (household_id);
create trigger care_schedules_household before insert on public.care_schedules
  for each row execute function private.set_household_from_pet();

alter table public.care_schedules enable row level security;
create policy "care_schedules_select_member" on public.care_schedules for select to authenticated
  using (household_id in (select private.my_household_ids()));
create policy "care_schedules_insert_member" on public.care_schedules for insert to authenticated
  with check (household_id in (select private.my_household_ids()) and created_by = (select auth.uid()));
create policy "care_schedules_update_member" on public.care_schedules for update to authenticated
  using (household_id in (select private.my_household_ids()) and ended_at is null)
  with check (household_id in (select private.my_household_ids()));

grant select on public.care_schedules to authenticated;
grant insert (pet_id, kind, name, instructions, slots, days, start_date, end_date, notify_all, notify)
  on public.care_schedules to authenticated;
grant update (name, instructions, slots, days, end_date, notify_all, notify)
  on public.care_schedules to authenticated;

-- Care events: one per schedule, day and time -----------------------------------

create table public.care_events (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  pet_id        uuid not null references public.pets (id) on delete cascade,
  schedule_id   uuid not null references public.care_schedules (id) on delete cascade,
  local_date    date not null,
  local_time    time not null,
  due_at        timestamptz not null,
  assigned_to   text,
  status        text not null default 'pending' check (status in ('pending', 'done')),
  done_by       text,
  done_at       timestamptz,
  note          text check (char_length(note) <= 200),
  created_at    timestamptz not null default now(),
  constraint care_events_slot_unique unique (schedule_id, local_date, local_time),
  constraint care_events_done_consistent check ((status = 'done') = (done_at is not null))
);

create index care_events_household_day_idx on public.care_events (household_id, local_date);
create index care_events_pet_due_idx on public.care_events (pet_id, due_at desc);

alter table public.care_events enable row level security;
create policy "care_events_select_member" on public.care_events for select to authenticated
  using (household_id in (select private.my_household_ids()));

-- Read only: events change only through the functions below.
grant select on public.care_events to authenticated;

-- Functions the app calls -------------------------------------------------------

-- Creates the caller's household events from each schedule, from the day after
-- it was last generated (at most 30 days back) through today. Idempotent.
create function public.ensure_care_events() returns integer
  language plpgsql volatile security definer set search_path = ''
as $$
declare
  uid text := (select auth.uid());
  hid uuid;
  tz text;
  today date;
  created integer;
begin
  if uid is null then raise exception 'HS_NOT_SIGNED_IN'; end if;
  select m.household_id, h.time_zone into hid, tz
  from public.members m join public.households h on h.id = m.household_id
  where m.user_id = uid and m.left_at is null;
  if hid is null then raise exception 'HS_NO_HOUSEHOLD'; end if;

  today := (now() at time zone tz)::date;

  insert into public.care_events (household_id, pet_id, schedule_id, local_date, local_time, due_at, assigned_to)
  select hid, s.pet_id, s.id, d.day, slot.local_time, (d.day + slot.local_time) at time zone tz, slot.assignee
  from public.care_schedules s
  cross join lateral (
    select g::date as day
    from generate_series(
      greatest(s.start_date, coalesce(s.generated_through + 1, s.start_date), today - 30),
      least(today, coalesce(s.end_date, today)),
      interval '1 day'
    ) g
  ) d
  cross join lateral (
    select (e ->> 'time')::time as local_time, nullif(e ->> 'assignee', '') as assignee
    from jsonb_array_elements(s.slots) e
  ) slot
  where s.household_id = hid
    and s.ended_at is null
    and (s.days is null or extract(dow from d.day)::smallint = any (s.days))
    -- Nothing due long before the schedule existed (allow logging a dose given just before).
    and (d.day + slot.local_time) at time zone tz >= s.created_at - interval '2 hours'
  on conflict (schedule_id, local_date, local_time) do nothing;
  get diagnostics created = row_count;

  update public.care_schedules s set generated_through = today
  where s.household_id = hid and s.ended_at is null and s.start_date <= today
    and (s.generated_through is null or s.generated_through < today);

  return created;
end
$$;

-- Confirms a pending event as done by the caller. Only one confirmation wins:
-- the update matches status = 'pending', so a second person gets 'already_done'
-- with who did it and when.
create function public.confirm_care_event(p_event_id uuid, p_note text default null)
  returns table (result text, done_by text, done_by_name text, done_at timestamptz)
  language plpgsql volatile security definer set search_path = ''
as $$
declare
  uid text := (select auth.uid());
  ev record;
begin
  if uid is null then raise exception 'HS_NOT_SIGNED_IN'; end if;

  update public.care_events e
     set status = 'done', done_by = uid, done_at = now(),
         note = nullif(btrim(coalesce(p_note, '')), '')
   where e.id = p_event_id
     and e.status = 'pending'
     and e.household_id in (select private.my_household_ids())
  returning e.household_id, e.done_by, e.done_at into ev;

  if found then
    return query select 'done'::text, ev.done_by, private.member_name(ev.household_id, ev.done_by), ev.done_at;
    return;
  end if;

  select e.household_id, e.done_by, e.done_at into ev
  from public.care_events e
  where e.id = p_event_id and e.household_id in (select private.my_household_ids());
  if not found then raise exception 'HS_EVENT_NOT_FOUND'; end if;

  return query select 'already_done'::text, ev.done_by, private.member_name(ev.household_id, ev.done_by), ev.done_at;
end
$$;

-- "Deshacer": only who confirmed it, shortly after (the app offers 10 seconds).
create function public.undo_care_event(p_event_id uuid) returns void
  language plpgsql volatile security definer set search_path = ''
as $$
declare
  uid text := (select auth.uid());
begin
  if uid is null then raise exception 'HS_NOT_SIGNED_IN'; end if;
  update public.care_events e
     set status = 'pending', done_by = null, done_at = null, note = null
   where e.id = p_event_id
     and e.status = 'done'
     and e.done_by = uid
     and e.done_at > now() - interval '60 seconds'
     and e.household_id in (select private.my_household_ids());
  if not found then raise exception 'HS_UNDO_EXPIRED'; end if;
end
$$;

-- "Terminar tratamiento": no more reminders; history stays.
create function public.end_care_schedule(p_schedule_id uuid) returns void
  language plpgsql volatile security definer set search_path = ''
as $$
declare
  uid text := (select auth.uid());
begin
  if uid is null then raise exception 'HS_NOT_SIGNED_IN'; end if;
  update public.care_schedules s set ended_at = now()
   where s.id = p_schedule_id and s.ended_at is null
     and s.household_id in (select private.my_household_ids());
  if not found then raise exception 'HS_SCHEDULE_NOT_FOUND'; end if;
  delete from public.care_events e
   where e.schedule_id = p_schedule_id and e.status = 'pending' and e.due_at > now();
end
$$;

revoke execute on function public.ensure_care_events() from public, anon;
revoke execute on function public.confirm_care_event(uuid, text) from public, anon;
revoke execute on function public.undo_care_event(uuid) from public, anon;
revoke execute on function public.end_care_schedule(uuid) from public, anon;

grant execute on function public.ensure_care_events() to authenticated;
grant execute on function public.confirm_care_event(uuid, text) to authenticated;
grant execute on function public.undo_care_event(uuid) to authenticated;
grant execute on function public.end_care_schedule(uuid) to authenticated;
