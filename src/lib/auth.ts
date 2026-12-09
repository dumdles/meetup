import "server-only";
// Accounts (optional): sign in with Google or email + password, using Better Auth.
// The tables live in Meetup's own schema (users, sessions, logins, verifications),
// so these accounts are separate from any other app in the same Supabase project.
import { betterAuth } from "better-auth";
import { Pool } from "pg";
import { accountsConfig } from "./auth-config";
import { sendEmail } from "./email";
import { siteUrl } from "./site";

function createAuth() {
  const url = new URL(process.env.DATABASE_URL!);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  url.searchParams.delete("sslmode"); // SSL is set below; pg would otherwise insist on a verified certificate
  const pool = new Pool({ connectionString: url.toString(), ssl: local ? false : { rejectUnauthorized: false }, max: 3, idleTimeoutMillis: 20_000 });

  const config = accountsConfig();
  return betterAuth({
    appName: "Meetup",
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: {
      allowedHosts: ["meetup.dumdles.com", "*.vercel.app", "localhost:*", "127.0.0.1:*"],
      fallback: siteUrl(),
    },
    database: pool,
    advanced: { database: { generateId: "uuid" } },
    telemetry: { enabled: false },
    user: {
      modelName: "users",
      deleteUser: { enabled: true },
    },
    session: {
      modelName: "sessions",
      expiresIn: 60 * 60 * 24 * 180, // stay signed in for 6 months
      updateAge: 60 * 60 * 24,
    },
    account: {
      modelName: "logins",
      // allowDifferentEmails: a signed-in person may connect a Google account with a
      // different email (they choose to, while signed in). Automatic linking at sign-in
      // still needs matching, checked emails.
      accountLinking: { enabled: true, trustedProviders: ["google"], allowDifferentEmails: true },
    },
    verification: { modelName: "verifications" },
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 60 * 60,
      sendResetPassword: config.passwordReset
        ? async ({ user, url: link }) => {
            await sendEmail({
              to: user.email,
              subject: "Reset your Meetup password",
              text: `Hi ${user.name},\n\nTap this link to choose a new password for Meetup:\n${link}\n\nIt works for one hour. If you didn't ask for this, you can ignore this email.`,
              html: resetEmailHtml(user.name, link),
            });
          }
        : undefined,
    },
    socialProviders: config.google
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            prompt: "select_account",
          },
        }
      : {},
  });
}

let instance: ReturnType<typeof createAuth> | null = null;

/** The Better Auth instance, or null when accounts are switched off (no BETTER_AUTH_SECRET). */
export function getAuth() {
  if (!accountsConfig().enabled) return null;
  instance ??= createAuth();
  return instance;
}

/** The signed-in account behind this request, if any. Never throws. */
export async function getSessionUser(req: Request): Promise<{ id: string; email: string; name: string } | null> {
  const auth = getAuth();
  if (!auth) return null;
  try {
    const s = await auth.api.getSession({ headers: req.headers });
    return s ? { id: s.user.id, email: s.user.email, name: s.user.name } : null;
  } catch (e) {
    console.error("getSessionUser", e);
    return null;
  }
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function resetEmailHtml(name: string, link: string) {
  const safeLink = escapeHtml(link);
  return `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#17142B">
  <p style="font-size:20px;font-weight:800;margin:0 0 16px">Meetup</p>
  <p>Hi ${escapeHtml(name)},</p>
  <p>Tap the button to choose a new password. The link works for one hour.</p>
  <p style="margin:28px 0"><a href="${safeLink}" style="background:#5B3DF5;color:#fff;text-decoration:none;padding:14px 22px;border-radius:14px;font-weight:700;display:inline-block">Choose a new password</a></p>
  <p style="color:#6B6785;font-size:14px">If you didn't ask for this, you can ignore this email.</p>
</div>`;
}
