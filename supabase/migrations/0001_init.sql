-- Meetup: groups, members, outings and availability.
-- Run this once in the Supabase SQL editor (or with `psql`).

create table if not exists groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  color smallint not null default 0,
  pin_hash text,
  pin_failed smallint not null default 0,
  pin_locked_until timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists members_group_name_key on members (group_id, lower(name));

-- A member can be signed in on several devices; each device has its own token.
-- Only a SHA-256 hash of each token is stored.
create table if not exists member_tokens (
  token_hash text primary key,
  member_id uuid not null references members(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists member_tokens_member_idx on member_tokens (member_id);

create table if not exists outings (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  notes text check (notes is null or char_length(notes) <= 500),
  start_date date not null,
  end_date date not null,
  day_start smallint not null,       -- minutes after midnight, e.g. 1080 = 6pm
  day_end smallint not null,         -- minutes after midnight, up to 1440
  duration smallint not null,        -- how long the outing lasts, in minutes
  timezone text not null,            -- e.g. Asia/Singapore; all slots are in this zone
  created_by uuid references members(id) on delete set null,
  final_start text,                  -- e.g. 2026-12-19T19:00 (local time in `timezone`)
  final_end text,
  locked_by uuid references members(id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date < 28),
  check (day_start >= 0 and day_end <= 1440 and day_end > day_start),
  check (duration between 30 and 720)
);
create index if not exists outings_group_idx on outings (group_id);

-- One row per member per outing. `slots` holds the start of every
-- 30-minute slot the member is free, e.g. {2026-12-19T19:00, 2026-12-19T19:30}.
create table if not exists availability (
  outing_id uuid not null references outings(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  slots text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (outing_id, member_id)
);

-- The app only talks to the database from the server. Turning on row level
-- security with no policies blocks Supabase's public API from reading anything.
alter table groups enable row level security;
alter table members enable row level security;
alter table member_tokens enable row level security;
alter table outings enable row level security;
alter table availability enable row level security;
