import "server-only";
import postgres from "postgres";

declare global {
  var __meetupSql: postgres.Sql | undefined;
}

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. See README.md for setup.");
  }
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url) || url.includes("host=/");
  return postgres(url, {
    // Supabase's connection pooler (port 6543) does not support prepared statements.
    prepare: false,
    ssl: local ? false : "require",
    max: 5,
    idle_timeout: 20,
  });
}

export function sql() {
  if (!globalThis.__meetupSql) globalThis.__meetupSql = connect();
  return globalThis.__meetupSql;
}
