import fs from "node:fs";
import path from "node:path";
import { databaseTls } from "./db-tls";

/**
 * The app's one database: Postgres. In production it is Supabase (DATABASE_URL, the transaction pooler);
 * without DATABASE_URL (tests, offline work) it is an in-process Postgres (PGlite) under data/pglite, or in
 * memory when PGLITE_DIR=memory. Both get the same schema from supabase/migrations.
 *
 * Queries use $1, $2… placeholders. Counts and other bigint results should be cast with ::int in SQL.
 */
export interface Db {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
  /** Run several statements in one transaction. */
  transaction<R>(fn: (tx: Db) => Promise<R>): Promise<R>;
  /** `waitS`: how long running queries may still take. */
  close(waitS?: number): Promise<void>;
}

// Kept on globalThis: in `next dev` pages and route handlers can load this module separately, and two PGlite
// instances on one folder do not see each other's writes (a profile saved by the API looks missing to a page).
const shared = globalThis as typeof globalThis & { __ptcDb?: Promise<Db> | null };

/** Folder for local files (the offline database, the generated sign-in secret). */
export function dataDir(): string {
  return process.env.APP_DATA_DIR ?? path.join(process.cwd(), "data");
}

export function db(): Promise<Db> {
  if (!shared.__ptcDb) {
    const opening = open();
    shared.__ptcDb = opening;
    // A database that could not be opened is tried again next time, not remembered as broken.
    opening.catch(() => {
      if (shared.__ptcDb === opening) shared.__ptcDb = null;
    });
  }
  return shared.__ptcDb;
}

/** First row or null. */
export async function one<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T | null> {
  return ((await many<T>(text, params))[0] ?? null) as T | null;
}

/** Postgres text cannot hold the null character (it can arrive in pasted text); leave it out. */
const storable = (params: unknown[]) => params.map((p) => (typeof p === "string" && p.includes("\0") ? p.replaceAll("\0", "") : p));

export async function many<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await db()).query<T>(text, storable(params));
}

/** Number of rows changed by an INSERT/UPDATE/DELETE that ends in RETURNING 1. */
export async function changed(text: string, params: unknown[] = []): Promise<number> {
  return (await many(text, params)).length;
}

/** Close and forget the connection (tests). */
export async function closeDb(): Promise<void> {
  const d = shared.__ptcDb;
  shared.__ptcDb = null;
  if (d) await (await d).close();
}

export function usesSupabase(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

async function open(): Promise<Db> {
  return process.env.DATABASE_URL ? openPostgres(process.env.DATABASE_URL) : openPglite();
}

/** Reads normally take well under a second; a write can carry a voice recording of up to 4 MB. */
const replyMs = (read: boolean) => Number(process.env.DATABASE_REPLY_MS ?? (read ? 10_000 : 30_000));
const isRead = (text: string) => /^\s*select\b/i.test(text);
class NoReply extends Error {}

/**
 * The pooler has been seen to lose a reply, which would leave a page waiting forever. After a lost reply later
 * queries use new connections (the waiting one stays busy and would fill the pool), and a read is asked once more.
 * Writes are not repeated: they may have gone through.
 */
async function openPostgres(url: string): Promise<Db> {
  const connect = await connector(url);
  let current = connect();
  return {
    async query<T>(text: string, params: unknown[] = []) {
      const used = current;
      try {
        return await inTime(used.query<T>(text, params), replyMs(isRead(text)));
      } catch (err) {
        if (!(err instanceof NoReply)) throw err;
        console.warn("[db] no reply in time; using new connections");
        if (current === used) {
          current = connect();
          // Queries other requests still have running there may finish first (a write is allowed 30 s).
          void used.close(35).catch(() => {});
        }
        if (!isRead(text)) throw err;
        return inTime(current.query<T>(text, params), replyMs(true));
      }
    },
    transaction: (fn) => current.transaction(fn),
    close: () => current.close(),
  };
}

function inTime<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  const late = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new NoReply("The database did not reply in time.")), ms)));
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

async function connector(url: string): Promise<() => Db> {
  const { default: postgres } = await import("postgres");
  // The Supabase transaction pooler does not keep prepared statements between transactions, and it can lose replies
  // when several queries are sent at once on one connection (a page then waits forever).
  // max_pipeline: 1 makes extra queries wait for a free connection instead.
  return () => {
  const sql = postgres(url, { ssl: databaseTls(url), prepare: false, max: Number(process.env.DATABASE_POOL_MAX ?? 5), max_pipeline: 1, idle_timeout: 20, onnotice: () => {} });
  const wrap = (s: typeof sql | import("postgres").TransactionSql): Db => ({
    async query<T>(text: string, params: unknown[] = []) {
      return (await s.unsafe(text, params as never[])) as unknown as T[];
    },
    async transaction<R>(fn: (tx: Db) => Promise<R>) {
      return (await sql.begin((tx) => fn(wrap(tx)))) as R;
    },
    async close(waitS = 5) {
      await sql.end({ timeout: waitS });
    },
  });
  return wrap(sql);
  };
}

async function openPglite(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { vector } = await import("@electric-sql/pglite-pgvector");
  const where = process.env.PGLITE_DIR ?? path.join(process.cwd(), "data", "pglite");
  const fresh = where === "memory" || !fs.existsSync(path.join(where, "PG_VERSION"));
  const pg = where === "memory" ? await PGlite.create({ extensions: { vector } }) : await PGlite.create(where, { extensions: { vector } });
  if (fresh) await migrate((text) => pg.exec(text).then(() => undefined));
  const normalise = (rows: Record<string, unknown>[]) =>
    rows.map((r) => {
      for (const k in r) if (r[k] instanceof Uint8Array && !Buffer.isBuffer(r[k])) r[k] = Buffer.from(r[k] as Uint8Array);
      return r;
    });
  type Q = { query: (t: string, p?: unknown[]) => Promise<{ rows: unknown[] }> };
  const wrap = (s: Q): Db => ({
    async query<T>(text: string, params: unknown[] = []) {
      return normalise((await s.query(text, params)).rows as Record<string, unknown>[]) as T[];
    },
    async transaction<R>(fn: (tx: Db) => Promise<R>) {
      return pg.transaction((tx) => fn(wrap(tx as unknown as Q)));
    },
    async close() {
      await pg.close();
    },
  });
  return wrap(pg as unknown as Q);
}

/** Apply supabase/migrations in order. PGlite has no Supabase roles or `extensions` schema, so create them first. */
async function migrate(exec: (text: string) => Promise<void>) {
  await exec(`create schema if not exists extensions;
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
    end $$;`);
  const dir = path.join(process.cwd(), "supabase", "migrations");
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".sql")).sort()) await exec(fs.readFileSync(path.join(dir, f), "utf8"));
}
