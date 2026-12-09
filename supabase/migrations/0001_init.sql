-- Meetup: groups, members, outings and availability.
-- Run this once in the Supabase SQL editor (or with `psql`).
--
-- Meetup shares a Supabase project with other apps, so everything lives in
-- its own `meetup` schema, and the app logs in as its own `meetup_app` role.
-- That role can only reach the `meetup` schema, not the other apps' tables.
--
-- After running this, give the role a password (see README.md):
--   alter role meetup_app with password '...';

create schema if not exists meetup;

create table if not exists meetup.groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table if not exists meetup.members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references meetup.groups(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  color smallint not null default 0,
  pin_hash text,
  pin_failed smallint not null default 0,
  pin_locked_until timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists members_group_name_key on meetup.members (group_id, lower(name));

-- A member can be signed in on several devices; each device has its own token.
-- Only a SHA-256 hash of each token is stored.
create table if not exists meetup.member_tokens (
  token_hash text primary key,
  member_id uuid not null references meetup.members(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists member_tokens_member_idx on meetup.member_tokens (member_id);

create table if not exists meetup.outings (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references meetup.groups(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  notes text check (notes is null or char_length(notes) <= 500),
  start_date date not null,
  end_date date not null,
  day_start smallint not null,       -- minutes after midnight, e.g. 1080 = 6pm
  day_end smallint not null,         -- minutes after midnight, up to 1440
  duration smallint not null,        -- how long the outing lasts, in minutes
  timezone text not null,            -- e.g. Asia/Singapore; all slots are in this zone
  created_by uuid references meetup.members(id) on delete set null,
  final_start text,                  -- e.g. 2026-12-19T19:00 (local time in `timezone`)
  final_end text,
  locked_by uuid references meetup.members(id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date < 28),
  check (day_start >= 0 and day_end <= 1440 and day_end > day_start),
  check (duration between 30 and 720)
);
create index if not exists outings_group_idx on meetup.outings (group_id);

-- One row per member per outing. `slots` holds the start of every
-- 30-minute slot the member is free, e.g. {2026-12-19T19:00, 2026-12-19T19:30}.
create table if not exists meetup.availability (
  outing_id uuid not null references meetup.outings(id) on delete cascade,
  member_id uuid not null references meetup.members(id) on delete cascade,
  slots text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (outing_id, member_id)
);
create index if not exists availability_member_idx on meetup.availability (member_id);

-- The app's own login. It has no password until you set one, so nobody can
-- log in as it yet. Its default schema is `meetup`, so the app's queries
-- find the tables without a prefix.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'meetup_app') then
    create role meetup_app login noinherit;
  end if;
end $$;
alter role meetup_app set search_path = meetup;
alter role meetup_app set statement_timeout = '10s';

grant usage on schema meetup to meetup_app;
grant select, insert, update, delete on all tables in schema meetup to meetup_app;

-- Keep Supabase's public API roles out of the meetup schema entirely.
revoke all on schema meetup from public, anon, authenticated;
revoke all on all tables in schema meetup from public, anon, authenticated;

-- Row level security is on for every table. Only `meetup_app` has a rule
-- letting it in, so nothing else (e.g. Supabase's public API) can read it.
do $$
declare t text;
begin
  foreach t in array array['groups', 'members', 'member_tokens', 'outings', 'availability'] loop
    execute format('alter table meetup.%I enable row level security', t);
    execute format('drop policy if exists meetup_app_all on meetup.%I', t);
    execute format(
      'create policy meetup_app_all on meetup.%I for all to meetup_app using (true) with check (true)', t);
  end loop;
end $$;
