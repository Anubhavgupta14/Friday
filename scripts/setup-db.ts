// One-time database setup:  npm run db:setup -- --done-through=5
// Creates the tables and (optionally) marks Pratyush sheet days 1..N as already done.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

for (const f of [".env.local", ".env"]) if (existsSync(f)) process.loadEnvFile(f);

async function main() {
  const { db } = await import("../src/lib/db");
  const { importSheetProgress } = await import("../src/lib/state");
  const sql = db();
  const schema = readFileSync(join(process.cwd(), "db", "schema.sql"), "utf8");
  await sql.unsafe(schema);
  console.log("✓ tables ready");

  const arg = process.argv.find((a) => a.startsWith("--done-through="));
  if (arg) {
    const n = Number(arg.split("=")[1]);
    if (Number.isFinite(n) && n > 0) {
      const count = await importSheetProgress(n);
      console.log(`✓ marked ${count} tasks from sheet days 1–${n} as done`);
    }
  }
  if (process.env.PARTNER_TOKEN && process.env.APP_URL) {
    console.log(`Partner link: ${process.env.APP_URL.replace(/\/$/, "")}/p/${process.env.PARTNER_TOKEN}`);
  }
  await sql.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
