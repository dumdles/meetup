// Which account features are switched on. Only booleans: safe to send to the browser.
// Accounts need BETTER_AUTH_SECRET; Google sign-in also needs GOOGLE_CLIENT_ID and
// GOOGLE_CLIENT_SECRET; password-reset emails need RESEND_API_KEY (in development the
// email is printed to the terminal instead).

export type AccountsConfig = { enabled: boolean; google: boolean; passwordReset: boolean };

export function accountsConfig(): AccountsConfig {
  const enabled = !!process.env.BETTER_AUTH_SECRET && !!process.env.DATABASE_URL;
  return {
    enabled,
    google: enabled && !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET,
    passwordReset: enabled && (!!process.env.RESEND_API_KEY || process.env.NODE_ENV !== "production"),
  };
}
