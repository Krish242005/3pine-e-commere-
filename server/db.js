import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
let pending;
export function database() {
  return (pending ??= connect());
}
async function connect() {
  const files = await Promise.all(
    ["schema", "seed"].map((name) =>
      readFile(new URL("../db/" + name + ".sql", import.meta.url), "utf8"),
    ),
  );
  if (process.env.DATABASE_URL) {
    const pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
    });
    return {
      query: (...a) => pool.query(...a),
      transaction: async (fn) => {
        const c = await pool.connect();
        try {
          await c.query("begin");
          const result = await fn(c);
          await c.query("commit");
          return result;
        } catch (e) {
          await c.query("rollback");
          throw e;
        } finally {
          c.release();
        }
      },
    };
  }
  if (process.env.VERCEL)
    throw Error("Configure DATABASE_URL for persistent deployment");
  const local = new PGlite(process.env.THREEPINE_DATA || ".data");
  await local.exec(
    "create table if not exists local_accounts(customer text primary key,email text unique not null,password text not null,admin boolean not null default false);",
  );
  await local.exec(files[0]);
  await local.exec(
    "create table if not exists shop_migrations(id text primary key)",
  );
  await local.transaction(async (tx) => {
    const applied = await tx.query(
      "insert into shop_migrations values('initial-catalogue') on conflict do nothing returning id",
    );
    if (applied.rows.length) await tx.exec(files[1]);
  });
  return local;
}
