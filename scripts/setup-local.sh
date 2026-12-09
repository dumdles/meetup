#!/usr/bin/env bash
# Sets up Meetup to run on your own computer (macOS or Linux):
#   1. checks Node.js
#   2. finds Postgres (on a Mac with Homebrew, offers to install it)
#   3. makes a local database called meetup_dev and sets up its tables
#   4. writes .env.local (only the lines that are missing)
#   5. installs the npm packages
# Safe to run again: it skips anything that's already done.
#
# Usage:  bash scripts/setup-local.sh        (add --yes to skip the questions)

set -euo pipefail
cd "$(dirname "$0")/.."

DB_NAME="meetup_dev"
DB_PASS="meetup_local"   # only for the local database on your computer
ASSUME_YES=false
[[ "${1:-}" == "--yes" ]] && ASSUME_YES=true

say()  { printf "\n\033[1;35m▸ %s\033[0m\n" "$*"; }
ok()   { printf "  \033[32m✓\033[0m %s\n" "$*"; }
warn() { printf "  \033[33m!\033[0m %s\n" "$*"; }
die()  { printf "\n\033[31m✗ %s\033[0m\n" "$*" >&2; exit 1; }
ask()  {
  $ASSUME_YES && return 0
  read -r -p "  $1 [Y/n] " reply
  [[ -z "$reply" || "$reply" =~ ^[Yy] ]]
}

# ---------- 1. Node.js ----------
say "Checking Node.js"
command -v node >/dev/null || die "Node.js isn't installed. Get version 20 or newer from https://nodejs.org (or: brew install node), then run this again."
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
(( NODE_MAJOR >= 20 )) || die "Node.js $(node -v) is too old. Please install version 20 or newer."
ok "Node.js $(node -v)"

# ---------- 2. Postgres ----------
say "Checking Postgres"
if ! command -v psql >/dev/null; then
  # Homebrew installs psql without adding it to PATH; look there first.
  for dir in /opt/homebrew/opt/postgresql@16/bin /usr/local/opt/postgresql@16/bin; do
    [[ -x "$dir/psql" ]] && export PATH="$dir:$PATH" && break
  done
fi
if ! command -v psql >/dev/null; then
  if command -v brew >/dev/null; then
    ask "Postgres isn't installed. Install it with Homebrew (brew install postgresql@16)?" || die "Postgres is needed. Install it and run this again."
    brew install postgresql@16
    export PATH="$(brew --prefix postgresql@16)/bin:$PATH"
  else
    die "Postgres isn't installed. On a Mac, install Homebrew (https://brew.sh) and run this again. On Linux: sudo apt install postgresql"
  fi
fi
ok "psql found: $(command -v psql)"

# Find a way to log in as a Postgres admin.
PSQL=()
# -w: never stop to ask for a password; just try the next way.
try_admin() { "$@" -w -d postgres -Atqc "select 1" </dev/null >/dev/null 2>&1; }
connect_admin() {
  if try_admin psql; then PSQL=(psql)                                   # Homebrew: your Mac user is the admin
  elif try_admin psql -h localhost -U postgres; then PSQL=(psql -h localhost -U postgres)
  elif command -v sudo >/dev/null && sudo -n true 2>/dev/null && try_admin sudo -u postgres psql; then PSQL=(sudo -u postgres psql)
  else return 1; fi
}
if ! connect_admin; then
  if command -v brew >/dev/null && brew list postgresql@16 >/dev/null 2>&1; then
    warn "Postgres isn't running. Starting it in the background (brew services start postgresql@16)."
    brew services start postgresql@16 >/dev/null
    for _ in {1..20}; do connect_admin && break; sleep 1; done
  elif [[ "$(uname)" == "Linux" ]] && command -v sudo >/dev/null; then
    warn "Trying the postgres admin user (you may be asked for your computer password)."
    try_admin sudo -u postgres psql && PSQL=(sudo -u postgres psql)
  fi
fi
(( ${#PSQL[@]} )) || die "Couldn't connect to Postgres. Make sure it's running (Mac: brew services start postgresql@16), then run this again."
ok "Connected to Postgres as an admin"

sql() { "${PSQL[@]}" -v ON_ERROR_STOP=1 -Atq "$@"; }

# ---------- 3. Database and tables ----------
say "Setting up the local database ($DB_NAME)"
# The migrations mention Supabase's built-in roles. A plain Postgres doesn't have them, so add stand-ins.
sql -d postgres <<'SQL'
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
SQL
if [[ "$(sql -d postgres -c "select 1 from pg_database where datname = '$DB_NAME'")" != "1" ]]; then
  sql -d postgres -c "create database $DB_NAME"
  ok "Made the database"
else
  ok "Database already there"
fi
for f in supabase/migrations/*.sql; do
  # Hide the "already exists, skipping" notes when this runs again.
  sql -d "$DB_NAME" -c "set client_min_messages = warning" -f "$f" >/dev/null
  ok "Applied $(basename "$f")"
done
sql -d postgres -c "alter role meetup_app with login password '$DB_PASS'"
ok "The app's database user (meetup_app) is ready"

# ---------- 4. .env.local ----------
say "Writing .env.local"
touch .env.local
add_env() {
  if grep -q "^$1=" .env.local; then ok "$1 already set (left as is)"
  else printf '%s=%s\n' "$1" "$2" >> .env.local; ok "Added $1"; fi
}
add_env DATABASE_URL "postgres://meetup_app:$DB_PASS@localhost:5432/$DB_NAME"
add_env BETTER_AUTH_SECRET "$(node -e 'console.log(require("crypto").randomBytes(32).toString("base64url"))')"
grep -q "^GOOGLE_CLIENT_ID=" .env.local || warn "Sign in with Google is off until you add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (see README). Email sign-in works without it."

# ---------- 5. Packages ----------
say "Installing packages (npm install)"
npm install --no-audit --no-fund --loglevel=error

say "All set!"
cat <<'EOF'
  Start the app:   npm run dev
  Then open:       http://localhost:3000

  Password-reset emails are printed in the terminal while testing locally.
  Your local data lives in the meetup_dev database, separate from the real site.
EOF
