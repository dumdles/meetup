-- Meetup 0002: group organisers, and optional accounts.
-- Only adds things, so the current app keeps working. Safe to run more than once.

-- ---------- Organisers ----------
-- Each group has an organiser, who can rename it, remove people or delete it.
-- Existing groups get the person who created them (their first member).
-- If the organiser leaves, the longest-standing member takes over.
alter table meetup.groups
  add column if not exists created_by uuid references meetup.members(id) on delete set null;

update meetup.groups g set created_by = (
  select m.id from meetup.members m where m.group_id = g.id order by m.created_at, m.id limit 1
) where g.created_by is null;

-- ---------- Accounts ----------
-- Optional sign-in with Google or email + password (Better Auth). These tables
-- belong to Meetup alone, separate from other apps in the same Supabase project.
-- Table and column names are the ones Better Auth expects; don't rename them.
create table if not exists meetup.users (
  "id" uuid default pg_catalog.gen_random_uuid() not null primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" boolean not null,
  "image" text,
  "createdAt" timestamptz default current_timestamp not null,
  "updatedAt" timestamptz default current_timestamp not null
);

create table if not exists meetup.sessions (
  "id" uuid default pg_catalog.gen_random_uuid() not null primary key,
  "expiresAt" timestamptz not null,
  "token" text not null unique,
  "createdAt" timestamptz default current_timestamp not null,
  "updatedAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" uuid not null references meetup.users ("id") on delete cascade
);
create index if not exists "sessions_userId_idx" on meetup.sessions ("userId");

-- One row per way of signing in: Google, or a password (stored hashed).
create table if not exists meetup.logins (
  "id" uuid default pg_catalog.gen_random_uuid() not null primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" uuid not null references meetup.users ("id") on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope" text,
  "password" text,
  "createdAt" timestamptz default current_timestamp not null,
  "updatedAt" timestamptz not null
);
create index if not exists "logins_userId_idx" on meetup.logins ("userId");

create table if not exists meetup.verifications (
  "id" uuid default pg_catalog.gen_random_uuid() not null primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz default current_timestamp not null,
  "updatedAt" timestamptz default current_timestamp not null
);
create index if not exists "verifications_identifier_idx" on meetup.verifications ("identifier");

-- A member can be saved to an account (at most one member per account in each group).
-- Deleting the account keeps the member; it just isn't saved to an account any more.
alter table meetup.members
  add column if not exists user_id uuid references meetup.users ("id") on delete set null;
create unique index if not exists members_group_user_key on meetup.members (group_id, user_id) where user_id is not null;
create index if not exists members_user_idx on meetup.members (user_id) where user_id is not null;

-- ---------- Access ----------
-- Same rules as 0001: only the app's own login can use these tables.
grant select, insert, update, delete on meetup.users, meetup.sessions, meetup.logins, meetup.verifications to meetup_app;
revoke all on meetup.users, meetup.sessions, meetup.logins, meetup.verifications from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['users', 'sessions', 'logins', 'verifications'] loop
    execute format('alter table meetup.%I enable row level security', t);
    execute format('drop policy if exists meetup_app_all on meetup.%I', t);
    execute format(
      'create policy meetup_app_all on meetup.%I for all to meetup_app using (true) with check (true)', t);
  end loop;
end $$;
