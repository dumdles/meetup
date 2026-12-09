// The site's public address, used to build full links for previews.
// Set NEXT_PUBLIC_SITE_URL to override (e.g. https://meetup.dumdles.com).
export function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const host =
    process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : (process.env.VERCEL_BRANCH_URL ?? process.env.VERCEL_URL);
  return host ? `https://${host}` : "http://localhost:3000";
}
