-- Phase 2: households, members and invites.
--
-- Privacy rule: a household and everything in it is visible only to its active
-- members. Policies read the caller's memberships through
-- private.my_household_ids(), a SECURITY DEFINER helper in a schema the Data API
-- does not serve (a policy on members that reads members would recurse).
--
-- Members are never deleted when they leave or are removed: left_at is set, so
-- history keeps their name ("lo que agregó se queda") while they lose access.
--
-- Writes that need rules (create, invite, join, leave, remove) go through the
-- functions at the end. They raise HS_* messages that the app maps to Spanish.

create schema if not exists private;
grant usage on schema private to authenticated;

-- Households --------------------------------------------------------------

create table public.households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  time_zone   text not null default 'America/Guatemala',
  created_by  text not null,
  created_at  timestamptz not null default now()
);

-- Members -----------------------------------------------------------------

create table public.members (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  user_id       text not null references auth."user" (id) on delete cascade,
  display_name  text not null check (char_length(btrim(display_name)) between 1 and 40),
  color         text not null check (color in ('lilac', 'peach', 'sky', 'orchid', 'mint', 'sun')),
  role          text not null default 'member' check (role in ('creator', 'member')),
  joined_at     timestamptz not null default now(),
  left_at       timestamptz
);

create index members_household_idx on public.members (household_id);
create index members_user_idx on public.members (user_id);
-- v1: a person belongs to one household at a time.
create unique index members_one_active_household_idx on public.members (user_id) where left_at is null;
-- One creator per household.
create unique index members_one_creator_idx on public.members (household_id)
  where role = 'creator' and left_at is null;

-- Invites -----------------------------------------------------------------

create table public.invites (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  -- 6 characters without look-alikes (no 0/O, 1/I/L); shown as K7P-42Q.
  code          text not null unique check (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'),
  created_by    text not null,
  created_at    timestamptz not null default now(),
  expires_at    timestamptz not null default now() + interval '7 days',
  revoked_at    timestamptz
);

create index invites_household_idx on public.invites (household_id);

-- Membership helper -------------------------------------------------------

create function private.my_household_ids() returns setof uuid
  language sql stable security definer set search_path = ''
as $$
  select m.household_id from public.members m
  where m.user_id = (select auth.uid()) and m.left_at is null
$$;

revoke execute on function private.my_household_ids() from public;
grant execute on function private.my_household_ids() to authenticated;

-- Row level security ------------------------------------------------------

alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;

create policy "households_select_member" on public.households for select to authenticated
  using (id in (select private.my_household_ids()));
create policy "households_update_member" on public.households for update to authenticated
  using (id in (select private.my_household_ids()))
  with check (id in (select private.my_household_ids()));

-- Members of my household, including those who left (history shows their names).
create policy "members_select_same_household" on public.members for select to authenticated
  using (household_id in (select private.my_household_ids()));
-- Each person edits only their own active row (and only display_name: see grants).
create policy "members_update_self" on public.members for update to authenticated
  using (user_id = (select auth.uid()) and left_at is null)
  with check (user_id = (select auth.uid()) and left_at is null);

create policy "invites_select_member" on public.invites for select to authenticated
  using (household_id in (select private.my_household_ids()));

-- No insert/delete grants: those go through the functions below.
grant select on public.households to authenticated;
grant update (name) on public.households to authenticated;
grant select on public.members to authenticated;
grant update (display_name) on public.members to authenticated;
grant select on public.invites to authenticated;

-- Internal helpers (not callable through the Data API) -------------------

-- Least-used avatar color in the household, in palette order.
create function private.next_member_color(p_household uuid) returns text
  language sql stable security definer set search_path = ''
as $$
  select p.c
  from unnest(array['lilac', 'peach', 'sky', 'orchid', 'mint', 'sun']) with ordinality as p (c, ord)
  order by (
    select count(*) from public.members m
    where m.household_id = p_household and m.color = p.c and m.left_at is null
  ), p.ord
  limit 1
$$;

-- Random 6-character invite code from a 31-symbol alphabet, without modulo bias.
create function private.new_invite_code() returns text
  language plpgsql volatile set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea;
  b int;
  result text := '';
begin
  while char_length(result) < 6 loop
    bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    for i in 0..15 loop
      continue when i in (6, 8);   -- uuid v4 version/variant bits are not random
      b := get_byte(bytes, i);
      continue when b >= 248;      -- 248 = 31 * 8: keep every symbol equally likely
      result := result || substr(alphabet, (b % 31) + 1, 1);
      exit when char_length(result) = 6;
    end loop;
  end loop;
  return result;
end
$$;

create function private.normalize_invite_code(p_code text) returns text
  language sql immutable set search_path = ''
as $$ select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) $$;

revoke execute on function private.next_member_color(uuid) from public;
revoke execute on function private.new_invite_code() from public;
revoke execute on function private.normalize_invite_code(text) from public;

-- Functions the app calls (backend.rpc) ----------------------------------

-- Create a household with the caller as its creator.
create function public.create_household(p_name text, p_display_name text) returns uuid
  language plpgsql volatile security definer set search_path = ''
as $$
declare
  uid text := (select auth.uid());
  hid uuid;
begin
  if uid is null then raise exception 'HS_NOT_SIGNED_IN'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 60 then
    raise exception 'HS_INVALID_HOUSE_NAME';
  end if;
  if char_length(btrim(coalesce(p_display_name, ''))) not between 1 and 40 then
    raise exception 'HS_INVALID_DISPLAY_NAME';
  end if;
  if exists (select 1 from public.members m where m.user_id = uid and m.left_at is null) then
    raise exception 'HS_ALREADY_IN_HOUSEHOLD';
  end if;

  insert into public.households (name, created_by) values (btrim(p_name), uid) returning id into hid;
  insert into public.members (household_id, user_id, display_name, color, role)
    values (hid, uid, btrim(p_display_name), 'lilac', 'creator');
  return hid;
exception
  when unique_violation then raise exception 'HS_ALREADY_IN_HOUSEHOLD';
end
$$;

-- The household's invite: reuses the current one while it has more than a day
-- left (one link for the whole house), otherwise creates a new 7-day invite.
create function public.create_invite() returns table (invite_code text, invite_expires_at timestamptz)
  language plpgsql volatile security definer set search_path = ''
as $$
declare
  uid text := (select auth.uid());
  hid uuid;
  attempts int := 0;
  new_code text;
  new_expires timestamptz;
begin
  if uid is null then raise exception 'HS_NOT_SIGNED_IN'; end if;
  select m.household_id into hid from public.members m where m.user_id = uid and m.left_at is null;
  if hid is null then raise exception 'HS_NO_HOUSEHOLD'; end if;

  return query
    select i.code, i.expires_at from public.invites i
    where i.household_id = hid and i.revoked_at is null and i.expires_at > now() + interval '1 day'
    order by i.expires_at desc
    limit 1;
  if found then return; end if;

  loop
    begin
      insert into public.invites (household_id, code, created_by)
      values (hid, private.new_invite_code(), uid)
      returning invites.code, invites.expires_at into new_code, new_expires;
      return query select new_code, new_expires;
      return;
    exception
      when unique_violation then
        attempts := attempts + 1;
        if attempts >= 5 then raise; end if;
    end;
  end loop;
end
$$;

-- What an invite leads to, for the "Te invitaron" screen. Reveals the house,
-- the inviter and member initials only for a valid code.
create function public.invite_preview(p_code text)
  returns table (
    status text,                 -- ok | not_found | expired | already_member | other_household
    household_name text,
    inviter_name text,
    member_initials jsonb,       -- [{ "initial": "S", "color": "lilac" }, ...]
    current_household_name text  -- for other_household
  )
  language plpgsql stable security definer set search_path = ''
as $$
declare
  uid text := (select auth.uid());
  inv record;
  my_hid uuid;
  my_house text;
begin
  if uid is null then raise exception 'HS_NOT_SIGNED_IN'; end if;

  select i.household_id, i.expires_at, i.revoked_at, i.created_by into inv
  from public.invites i where i.code = private.normalize_invite_code(p_code);
  if not found then
    return query select 'not_found'::text, null::text, null::text, null::jsonb, null::text;
    return;
  end if;
  if inv.revoked_at is not null or inv.expires_at <= now() then
    return query select 'expired'::text, null::text, null::text, null::jsonb, null::text;
    return;
  end if;

  select m.household_id, h.name into my_hid, my_house
  from public.members m join public.households h on h.id = m.household_id
  where m.user_id = uid and m.left_at is null;

  return query
    select
      case
        when my_hid = inv.household_id then 'already_member'
        when my_hid is not null then 'other_household'
        else 'ok'
      end,
      h.name,
      coalesce(
        (select m.display_name from public.members m
         where m.household_id = h.id and m.user_id = inv.created_by and m.left_at is null),
        (select m.display_name from public.members m
         where m.household_id = h.id and m.role = 'creator' and m.left_at is null)
      ),
      (select coalesce(jsonb_agg(jsonb_build_object('initial', upper(left(m.display_name, 1)), 'color', m.color)
                                 order by m.joined_at), '[]'::jsonb)
       from public.members m where m.household_id = h.id and m.left_at is null),
      case when my_hid is not null and my_hid <> inv.household_id then my_house end
    from public.households h where h.id = inv.household_id;
end
$$;

-- Join with an invite code. A person is in one household at a time.
create function public.join_household(p_code text, p_display_name text) returns uuid
  language plpgsql volatile security definer set search_path = ''
as $$
declare
  uid text := (select auth.uid());
  inv record;
begin
  if uid is null then raise exception 'HS_NOT_SIGNED_IN'; end if;
  if char_length(btrim(coalesce(p_display_name, ''))) not between 1 and 40 then
    raise exception 'HS_INVALID_DISPLAY_NAME';
  end if;

  select i.household_id, i.expires_at, i.revoked_at into inv
  from public.invites i where i.code = private.normalize_invite_code(p_code);
  if not found then raise exception 'HS_INVITE_NOT_FOUND'; end if;
  if inv.revoked_at is not null or inv.expires_at <= now() then raise exception 'HS_INVITE_EXPIRED'; end if;
  if exists (select 1 from public.members m where m.user_id = uid and m.left_at is null) then
    raise exception 'HS_ALREADY_IN_HOUSEHOLD';
  end if;

  -- Serialize joins to the same house so colors are assigned one at a time.
  perform 1 from public.households h where h.id = inv.household_id for update;
  insert into public.members (household_id, user_id, display_name, color, role)
    values (inv.household_id, uid, btrim(p_display_name), private.next_member_color(inv.household_id), 'member');
  return inv.household_id;
exception
  when unique_violation then raise exception 'HS_ALREADY_IN_HOUSEHOLD';
end
$$;

-- Leave the household. The last person out deletes it (the app confirms first);
-- a leaving creator hands the role to the longest-standing member.
create function public.leave_household() returns text
  language plpgsql volatile security definer set search_path = ''
as $$
declare
  uid text := (select auth.uid());
  me record;
  others int;
begin
  if uid is null then raise exception 'HS_NOT_SIGNED_IN'; end if;
  select m.id, m.household_id, m.role into me
  from public.members m where m.user_id = uid and m.left_at is null;
  if not found then raise exception 'HS_NO_HOUSEHOLD'; end if;

  perform 1 from public.households h where h.id = me.household_id for update;
  select count(*) into others from public.members m
  where m.household_id = me.household_id and m.left_at is null and m.id <> me.id;

  if others = 0 then
    delete from public.households h where h.id = me.household_id;
    return 'deleted';
  end if;

  update public.members m set left_at = now(), role = 'member' where m.id = me.id;
  if me.role = 'creator' then
    update public.members m set role = 'creator'
    where m.id = (
      select m2.id from public.members m2
      where m2.household_id = me.household_id and m2.left_at is null
      order by m2.joined_at, m2.id
      limit 1
    );
  end if;
  return 'left';
end
$$;

-- The creator removes someone. What they added stays.
create function public.remove_member(p_member_id uuid) returns void
  language plpgsql volatile security definer set search_path = ''
as $$
declare
  uid text := (select auth.uid());
  me record;
  target record;
begin
  if uid is null then raise exception 'HS_NOT_SIGNED_IN'; end if;
  select m.id, m.household_id, m.role into me
  from public.members m where m.user_id = uid and m.left_at is null;
  if not found then raise exception 'HS_NO_HOUSEHOLD'; end if;

  select m.id, m.household_id into target
  from public.members m where m.id = p_member_id and m.left_at is null;
  if not found then raise exception 'HS_MEMBER_NOT_FOUND'; end if;
  if target.household_id <> me.household_id then raise exception 'HS_MEMBER_NOT_FOUND'; end if;
  if target.id = me.id then raise exception 'HS_CANNOT_REMOVE_SELF'; end if;
  if me.role <> 'creator' then raise exception 'HS_NOT_CREATOR'; end if;

  update public.members m set left_at = now() where m.id = target.id;
end
$$;

revoke execute on function public.create_household(text, text) from public, anon;
revoke execute on function public.create_invite() from public, anon;
revoke execute on function public.invite_preview(text) from public, anon;
revoke execute on function public.join_household(text, text) from public, anon;
revoke execute on function public.leave_household() from public, anon;
revoke execute on function public.remove_member(uuid) from public, anon;

grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.create_invite() to authenticated;
grant execute on function public.invite_preview(text) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;
grant execute on function public.leave_household() to authenticated;
grant execute on function public.remove_member(uuid) to authenticated;
