import pg from "pg";

// Return DATE columns as plain 'YYYY-MM-DD' strings (not JS Dates shifted by timezone).
pg.types.setTypeParser(pg.types.builtins.DATE, (x: string) => x);

class JsonParam {
  constructor(readonly value: unknown) {}
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

/**
 * Tagged-template SQL over a node-postgres pool: sql`select … where id = ${id}`.
 * Interpolated values become $1, $2… parameters, never raw SQL.
 */
export interface Sql {
  (strings: TemplateStringsArray, ...values: unknown[]): Promise<Row[]>;
  /** Mark a value to be sent as JSON (for json/jsonb columns). */
  json(value: unknown): JsonParam;
  /** Run raw SQL text with no parameters (may contain several statements). */
  unsafe(text: string): Promise<void>;
  end(): Promise<void>;
}

const g = globalThis as unknown as { __gpSql?: Sql; __gpSqlUrl?: string };

function makeSql(pool: pg.Pool): Sql {
  const sql = (async (strings: TemplateStringsArray, ...values: unknown[]) => {
    let text = strings[0];
    for (let i = 0; i < values.length; i++) text += `$${i + 1}${strings[i + 1]}`;
    const params = values.map((v) => (v instanceof JsonParam ? JSON.stringify(v.value) : v));
    const res = await pool.query(text, params);
    return res.rows;
  }) as Sql;
  sql.json = (value) => new JsonParam(value);
  sql.unsafe = async (text) => {
    await pool.query(text);
  };
  sql.end = () => pool.end();
  return sql;
}

/** Shared Postgres client (works with Supabase's pooler, Neon or local Postgres). */
export function db(): Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See README → Setup.");
  if (g.__gpSql && g.__gpSqlUrl === url) return g.__gpSql;
  // URL changed (e.g. .env edited while `next dev` runs): drop the old pool instead of reusing it.
  if (g.__gpSql) void g.__gpSql.end().catch(() => {});
  g.__gpSqlUrl = url;
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url) || process.env.DATABASE_SSL === "disable";
  const pool = new pg.Pool({
    connectionString: url,
    // Serverless: many short-lived instances, so keep the pool small (Supabase's transaction pooler
    // on port 6543 multiplexes them). >1 lets a page's parallel queries actually run in parallel.
    max: process.env.VERCEL ? 3 : 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 15_000,
    // Fail a stuck query instead of hanging the request forever.
    query_timeout: 30_000,
    ssl: local ? false : { rejectUnauthorized: false },
  });
  pool.on("error", (e) => console.error("[db] idle client error:", e.message));
  g.__gpSql = makeSql(pool);
  return g.__gpSql;
}
