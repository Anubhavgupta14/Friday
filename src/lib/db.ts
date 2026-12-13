import postgres from "postgres";

type Sql = ReturnType<typeof postgres>;
const g = globalThis as unknown as { __gpSql?: Sql; __gpSqlUrl?: string };

/** Shared Postgres client (works with Supabase's pooler, Neon or local Postgres). */
export function db(): Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See README → Setup.");
  if (g.__gpSql && g.__gpSqlUrl === url) return g.__gpSql;
  // URL changed (e.g. .env edited while `next dev` runs): drop the old pool instead of reusing it.
  if (g.__gpSql) void g.__gpSql.end({ timeout: 0 }).catch(() => {});
  g.__gpSqlUrl = url;
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url) || process.env.DATABASE_SSL === "disable";
  g.__gpSql = postgres(url, {
    prepare: false, // required for Supabase's transaction pooler (port 6543)
    // Serverless: many short-lived instances, so keep one connection each (the pooler multiplexes).
    max: process.env.VERCEL ? 1 : 5,
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
    ssl: local ? false : "require",
    types: {
      // return DATE columns as plain 'YYYY-MM-DD' strings
      date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
    },
  });
  return g.__gpSql;
}
