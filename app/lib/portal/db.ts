import "server-only";
import { Pool, type QueryResultRow } from "pg";

// One pool per server instance. Neon's pooled connection string (with -pooler in the host)
// suits serverless functions; local Postgres works for development and tests.
const globalForPool = globalThis as unknown as { portalPool?: Pool };

function pool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const local = /localhost|127\.0\.0\.1|\/var\/run/.test(url);
  globalForPool.portalPool ??= new Pool({
    connectionString: url,
    ssl: local ? false : { rejectUnauthorized: true },
    max: 5,
    idleTimeoutMillis: 10_000,
  });
  return globalForPool.portalPool;
}

// Always parameterised: pass values in `params`, never interpolate them into `text`.
export async function query<T extends QueryResultRow>(text: string, params: unknown[] = []) {
  const res = await pool().query<T>(text, params);
  return res.rows;
}

export async function queryOne<T extends QueryResultRow>(text: string, params: unknown[] = []) {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

// Runs several statements together: either all of them are saved, or (on any error) none are.
export async function transaction<T>(work: (q: <R extends QueryResultRow>(text: string, params?: unknown[]) => Promise<R[]>) => Promise<T>) {
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    const result = await work(async <R extends QueryResultRow>(text: string, params: unknown[] = []) => (await client.query<R>(text, params)).rows);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
