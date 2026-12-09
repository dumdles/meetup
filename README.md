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
- Row Level Security is switched on for every table with no rules, so Supabase's public API can't read anything.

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
supabase/migrations/          Database tables (run once in Supabase)
```

## Run it on your computer

You need Node.js 20+ and a Postgres database. A free Supabase project works, or a local Postgres.

```bash
npm install
cp .env.example .env.local   # then put your DATABASE_URL in .env.local
npm run dev
```

Open http://localhost:3000.

## Set up for real (Supabase + Vercel + Cloudflare)

### 1. Supabase (the database)

1. Go to [supabase.com](https://supabase.com) and create a new project.
   - **Region:** Southeast Asia (Singapore), so it's close to you.
   - Save the **database password** somewhere safe. You'll need it in a moment.
2. In the project, open **SQL Editor**, then **New query**.
3. Paste everything from [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) and press **Run**. This creates the tables.
4. Click **Connect** (top of the dashboard), then choose the **Transaction pooler** connection string. It looks like:
   ```
   postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres
   ```
   Replace `[YOUR-PASSWORD]` with your database password. This full line is your `DATABASE_URL`. Keep it secret.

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
