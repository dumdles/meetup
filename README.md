# Meetup

Find a time that works for everyone. Make a group, share the link, and friends drag over the times they're free. No account needed, just a name. (Accounts are optional, for keeping your groups across devices.)

Built with **Next.js** (App Router), **Supabase** (Postgres) and hosted on **Vercel**.

## What's in it

- **Groups** with a private link (`/g/k7m2xq9pde`). Anyone with the link can join with a nickname.
- **Optional 4-digit PIN**, so nobody else can use your name or edit your times. 5 wrong tries locks the name for 15 minutes.
- **Outings** inside each group: pick dates (up to 4 weeks), a time of day, and how long it lasts.
- **Drag to select** free times, on phones and computers. Your picks save automatically.
- **Everyone view**: a heatmap that gets darker where more people are free. Tap or hover a slot to see who.
- **Best times**: the top 3 time slots, ranked by how many people can make it.
- **Lock it in**, then add it to Google Calendar, Apple Calendar or Outlook, or share it to the group chat.
- **Light and dark mode** (follows your device, or tap the switch in the top corner).
- **Group settings** (the gear icon): rename the group, see who's in it, remove people, leave, or delete the group. Only the **organiser** (whoever made the group) can rename, remove people or delete. If the organiser leaves, the next person who joined takes over.
- **Optional accounts**: sign in with Google or an email and password to save your groups. Sign in on another phone or computer and they all come back. Names saved to an account can only be used by signing in (or with that name's PIN).

## How it works (the short version)

- The browser never talks to the database directly. All reads and writes go through the API routes in `src/app/api`, which run on Vercel.
- When you join a group, the server gives your browser a random secret ("token"), which is kept in the browser's local storage. Only a scrambled copy (a hash) is stored in the database. The token proves who you are when you save times.
- The server logs in as `meetup_app`, a database user that can only reach the `meetup` schema.
- Row Level Security is switched on for every table, with a rule that only lets `meetup_app` in. Supabase's public API can't read anything.

```
src/
  app/
    page.tsx                  Home: your groups + start a group
    account/page.tsx          Sign in, create an account, your saved groups
    g/[slug]/page.tsx         Group page (or the "You're invited" join screen)
    g/[slug]/new/page.tsx     Plan an outing
    g/[slug]/o/[id]/page.tsx  Outing: time grid, best times, lock in
    api/…                     Server routes
  components/                 Screens and the drag-to-select grid
  lib/                        Time maths, "best time" ranking, database helpers
supabase/migrations/          Database tables, in the `meetup` schema (run once in Supabase)
scripts/setup-local.sh        Sets everything up to test on your own computer
```

## Test it on your computer first

This runs the whole app on your Mac, with its own practice database, so you can try changes before they go live. Nothing you do locally touches the real site.

You need:
- **Node.js 20 or newer** ([nodejs.org](https://nodejs.org), or `brew install node`)
- **Homebrew** on a Mac ([brew.sh](https://brew.sh)). The setup script uses it to install Postgres, the database.

**First time only.** Open Terminal and run these one at a time:

```bash
mkdir -p ~/Documents/Projects
```

```bash
cd ~/Documents/Projects && git clone https://github.com/dumdles/meetup.git
```

```bash
cd ~/Documents/Projects/meetup && bash scripts/setup-local.sh
```

The script checks Node.js, installs and starts Postgres if needed (it asks first), makes a local database called `meetup_dev`, writes your `.env.local` file, and installs the packages. You can run it again any time. It skips whatever is already done.

**Every time you want to test:**

```bash
cd ~/Documents/Projects/meetup && npm run dev
```

Then open http://localhost:3000. Edits to the code show up in the browser straight away. Press `Ctrl + C` in Terminal to stop.

**Trying a branch before it's merged** (for example, a pull request):

```bash
git fetch origin && git switch BRANCH-NAME && bash scripts/setup-local.sh
```

Tips:
- To see the phone layout, use Chrome's phone view: right-click the page → **Inspect** → click the phone icon at the top left of the panel.
- Email sign-in works locally straight away. "Forgot password" emails are printed in the Terminal instead of being sent.
- Sign in with Google needs the two Google values in `.env.local` (see **Accounts** below).
- `npm run build` checks that everything compiles, the same way Vercel does.

## Set up for real (Supabase + Vercel + Cloudflare)

### 1. Supabase (the database)

Meetup shares the **portfolio-tracker** Supabase project (Singapore), because the free plan only allows 2 projects. To keep the two apps apart:

- Meetup's tables live in their own **`meetup` schema** (a separate folder inside the database).
- The app logs in as its own **`meetup_app`** user. That user can only see the `meetup` schema. It gets "permission denied" on everything else, including the portfolio tables.

The tables and the `meetup_app` user are already created (from the files in [`supabase/migrations`](supabase/migrations)). To finish:

1. **Give `meetup_app` a password.** In the Supabase dashboard, open **portfolio-tracker → SQL Editor → New query**, and run:
   ```sql
   alter role meetup_app with password 'PUT-A-LONG-RANDOM-PASSWORD-HERE';
   ```
   Use only letters and numbers (30+ characters), so it works inside a URL. Save it somewhere safe.
2. **Build the connection string.** Click **Connect** (top of the dashboard) and copy the **Transaction pooler** string. It looks like:
   ```
   postgresql://postgres.uetiifiykrlhnobbvcbz:[YOUR-PASSWORD]@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres
   ```
   Change two things:
   - `postgres.uetiifiykrlhnobbvcbz` → `meetup_app.uetiifiykrlhnobbvcbz`
   - `[YOUR-PASSWORD]` → the password from step 1

   The result is your `DATABASE_URL`. Keep it secret. Don't use the main `postgres` login here: it can see your finance data, and it won't find Meetup's tables anyway.

**Starting fresh in a new Supabase project instead?** Paste each file in `supabase/migrations` into the SQL Editor, in order, and run it. Then follow the two steps above. The files are safe to run more than once.

### 2. Vercel (the website)

1. In Vercel, click **Add New → Project** and import this GitHub repo.
2. Before deploying, open **Environment Variables** and add:
   - Name: `DATABASE_URL`
   - Value: the connection string from step 1.4
3. Click **Deploy**. When it finishes, open the `.vercel.app` link and try creating a group.

`vercel.json` runs the server code in Singapore (`sin1`), next to the database, so the app stays fast.

To switch on accounts, also add the variables in **Accounts** below.

### Accounts (optional)

Accounts are off until `BETTER_AUTH_SECRET` is set. Without it, everything works as before, with no sign-in button.

**1. The secret.** Make a long random value (run this in Terminal), and add it in Vercel as `BETTER_AUTH_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Use a different value for your local `.env.local` (the setup script makes one for you). Changing it later signs everyone out, but their groups stay saved.

**2. Sign in with Google.**
1. Go to [Google Cloud Console](https://console.cloud.google.com) and make a project (or pick one).
2. Open **APIs & Services → OAuth consent screen**. Choose **External**, app name `Meetup`, and your email. Add `dumdles.com` under authorised domains. Save, then **Publish app** so anyone can sign in.
3. Open **APIs & Services → Credentials → Create credentials → OAuth client ID**. Choose **Web application**.
4. Under **Authorised redirect URIs**, add both:
   - `https://meetup.dumdles.com/api/auth/callback/google`
   - `http://localhost:3000/api/auth/callback/google`
5. Click **Create**. Copy the **Client ID** and **Client secret** into Vercel as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Put the same two lines in your local `.env.local` to test Google sign-in on your computer.

Vercel preview links (`*.vercel.app`) can use email sign-in. Google only allows the exact addresses listed in step 4.

Once Google is set up, anyone who already has an email-and-password account can add Google from their account page: **Ways to sign in → Google → Connect**. After that they can sign in either way. The account page also has **Delete account**, which removes the account and its sign-ins but keeps the person's groups on their device.

**3. Password-reset emails.** On the real site, "Forgot password?" needs an email service:
1. Sign up at [resend.com](https://resend.com) and add `dumdles.com` as a domain. Resend shows a few DNS records. Add them in Cloudflare (**DNS → Records**), with the grey cloud.
2. Make an API key. Add it in Vercel as `RESEND_API_KEY`, and add `EMAIL_FROM` set to something like `Meetup <hello@dumdles.com>`.

Until this is set, the "Forgot password?" link is hidden on the real site.

**4. Redeploy** in Vercel (Deployments → ⋯ → Redeploy) so the new variables take effect.

How it fits together: when you sign in, the groups on that device are saved to your account. Signing in on another device brings them all back. Account data lives in the same `meetup` schema, in the `users`, `sessions`, `logins` and `verifications` tables. Passwords are stored as scrambled hashes, never as plain text.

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

## Ideas for later

- Import busy times from a calendar link (Google, Apple and Outlook "secret iCal address").
- Reminders before a locked-in outing.
- A quick vote on where to go.
