# Meetup

Find a time that works for everyone. Make a group, share the link, and friends drag over the times they're free. No accounts, just a name.

Built with **Next.js** (App Router), **Supabase** (Postgres) and hosted on **Vercel**.

## What's in Version 1

- **Groups** with a private link (`/g/k7m2xq9pde`). Anyone with the link can join with a nickname.
- **Optional 4-digit PIN**, so nobody else can use your name or edit your times. 5 wrong tries locks the name for 15 minutes.
- **Outings** inside each group: pick dates (up to 4 weeks), a time of day, and how long it lasts.
- **Drag to select** free times, on phones and computers. Your picks save automatically.
- **Everyone view**: a heatmap that gets darker where more people are free. Tap or hover a slot to see who.
- **Best times**: the top 3 time slots, ranked by how many people can make it.
- **Lock it in**, then add it to Google Calendar, Apple Calendar or Outlook, or share it to the group chat.
- **Light and dark mode** (follows your device, or tap the switch in the top corner).

## How it works (the short version)

- The browser never talks to the database directly. All reads and writes go through the API routes in `src/app/api`, which run on Vercel.
- When you join a group, the server gives your browser a random secret ("token"), which is kept in the browser's local storage. Only a scrambled copy (a hash) is stored in the database. The token proves who you are when you save times.
- The server logs in as `meetup_app`, a database user that can only reach the `meetup` schema.
- Row Level Security is switched on for every table, with a rule that only lets `meetup_app` in. Supabase's public API can't read anything.

```
src/
  app/
    page.tsx                  Home: your groups + start a group
    g/[slug]/page.tsx         Group page (or the "You're invited" join screen)
    g/[slug]/new/page.tsx     Plan an outing
    g/[slug]/o/[id]/page.tsx  Outing: time grid, best times, lock in
    api/…                     Server routes
  components/                 Screens and the drag-to-select grid
  lib/                        Time maths, "best time" ranking, database helpers
supabase/migrations/          Database tables, in the `meetup` schema (run once in Supabase)
```

## Run it on your computer

You need Node.js 20+ and a Postgres database. The easiest is to use the same `DATABASE_URL` as production (see below). For a local Postgres, run `supabase/migrations/0001_init.sql`, give `meetup_app` a password, and connect as `meetup_app`.

```bash
npm install
cp .env.example .env.local   # then put your DATABASE_URL in .env.local
npm run dev
```

Open http://localhost:3000.

## Set up for real (Supabase + Vercel + Cloudflare)

### 1. Supabase (the database)

Meetup shares the **portfolio-tracker** Supabase project (Singapore), because the free plan only allows 2 projects. To keep the two apps apart:

- Meetup's tables live in their own **`meetup` schema** (a separate folder inside the database).
- The app logs in as its own **`meetup_app`** user. That user can only see the `meetup` schema. It gets "permission denied" on everything else, including the portfolio tables.

The tables and the `meetup_app` user are already created (from [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)). To finish:

1. **Give `meetup_app` a password.** In the Supabase dashboard, open **portfolio-tracker → SQL Editor → New query**, and run:
   ```sql
   alter role meetup_app with password 'PUT-A-LONG-RANDOM-PASSWORD-HERE';
   ```
   Use only letters and numbers (30+ characters), so it works inside a URL. Save it somewhere safe.
2. **Build the connection string.** Click **Connect** (top of the dashboard) and copy the **Transaction pooler** string. It looks like:
   ```
   postgresql://postgres.uetiifiykrlhnobbvcbz:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres
   ```
   Change two things:
   - `postgres.uetiifiykrlhnobbvcbz` → `meetup_app.uetiifiykrlhnobbvcbz`
   - `[YOUR-PASSWORD]` → the password from step 1

   The result is your `DATABASE_URL`. Keep it secret. Don't use the main `postgres` login here: it can see your finance data, and it won't find Meetup's tables anyway.

**Starting fresh in a new Supabase project instead?** Paste all of `0001_init.sql` into the SQL Editor and run it, then follow the two steps above.

### 2. Vercel (the website)

1. In Vercel, click **Add New → Project** and import this GitHub repo.
2. Before deploying, open **Environment Variables** and add:
   - Name: `DATABASE_URL`
   - Value: the connection string from step 1.4
3. Click **Deploy**. When it finishes, open the `.vercel.app` link and try creating a group.

`vercel.json` runs the server code in Singapore (`sin1`), next to the database, so the app stays fast.

### 3. Cloudflare DNS (meetup.dumdles.com)

1. In Vercel, open the project, then go to **Settings → Domains**.
2. Type `meetup.dumdles.com` and click **Add**.
3. Vercel shows a **CNAME** record to create. Copy the value it gives you. It ends in `vercel-dns.com` (for example `cname.vercel-dns.com`).
4. In Cloudflare, open **dumdles.com → DNS → Records → Add record**:
   - **Type:** `CNAME`
   - **Name:** `meetup`
   - **Target:** the value from Vercel
   - **Proxy status:** turn the orange cloud **off** (grey cloud, "DNS only")
   - **TTL:** Auto
5. Click **Save**. Go back to Vercel's Domains page. Within a few minutes it should say **Valid Configuration**, and Vercel sets up HTTPS for you.

Why grey cloud? Vercel already provides HTTPS and a fast global network. Cloudflare's proxy on top can cause redirect loops and certificate errors. If you want the orange cloud anyway, set Cloudflare's **SSL/TLS** mode to **Full (strict)** first.

## Ideas for Version 2

- Import busy times from a calendar link (Google, Apple and Outlook "secret iCal address").
- Rename or delete a group, and remove members.
- Reminders before a locked-in outing.
- A quick vote on where to go.
