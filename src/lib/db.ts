import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import { INITIAL_DB } from "./seed";
import { DEFAULT_CATEGORIES, type LocalDatabase } from "./types";

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "liga-computer-data")
  : path.join(process.cwd(), "data");
const DB_PATH = process.env.LOCAL_DB_PATH
  ? path.resolve(process.env.LOCAL_DB_PATH)
  : path.join(DATA_DIR, "db.json");

let writeQueue: Promise<void> = Promise.resolve();
let pgInitialized = false;

function getSql() {
  const url = process.env.DATABASE_URL;
  return url ? neon(url) : null;
}

async function ensurePgTable() {
  const sql = getSql();
  if (!sql) return null;
  if (!pgInitialized) {
    await sql`
      CREATE TABLE IF NOT EXISTS liga_store_state (
        id TEXT PRIMARY KEY,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    const rows = await sql`SELECT id FROM liga_store_state WHERE id = 'main'`;
    if (rows.length === 0) {
      await sql`
        INSERT INTO liga_store_state (id, payload)
        VALUES ('main', ${JSON.stringify(INITIAL_DB)}::jsonb)
        ON CONFLICT (id) DO NOTHING
      `;
    }
    pgInitialized = true;
  }
  return sql;
}

async function ensureDbFile(): Promise<void> {
  await fs.mkdir(path.dirname(DB_PATH), { recursive: true });
  try {
    await fs.access(DB_PATH);
  } catch {
    await fs.writeFile(DB_PATH, JSON.stringify(INITIAL_DB, null, 2), "utf8");
  }
}

function normalizeDb(db: LocalDatabase): LocalDatabase {
  const categories =
    Array.isArray(db.storeConfig?.categories) && db.storeConfig.categories.length > 0
      ? db.storeConfig.categories
      : Array.from(
          new Set([
            ...DEFAULT_CATEGORIES,
            ...(db.storeConfig?.enabledCategories || []),
            ...(db.products || []).map((p) => p.category),
          ]),
        );
  return {
    ...db,
    storeConfig: {
      ...db.storeConfig,
      categories,
      enabledCategories:
        Array.isArray(db.storeConfig?.enabledCategories) &&
        db.storeConfig.enabledCategories.length > 0
          ? db.storeConfig.enabledCategories
          : categories,
    },
    discounts: Array.isArray(db.discounts) ? db.discounts : [],
    users: Array.isArray(db.users) ? db.users : [],
  };
}

export async function readDb(): Promise<LocalDatabase> {
  const sql = await ensurePgTable();
  if (sql) {
    const rows = await sql`SELECT payload FROM liga_store_state WHERE id = 'main'`;
    if (rows[0]?.payload) {
      return normalizeDb(rows[0].payload as LocalDatabase);
    }
    return normalizeDb(INITIAL_DB);
  }
  await ensureDbFile();
  const raw = await fs.readFile(DB_PATH, "utf8");
  return normalizeDb(JSON.parse(raw) as LocalDatabase);
}

export async function writeDb(next: LocalDatabase): Promise<void> {
  const sql = await ensurePgTable();
  if (sql) {
    await sql`
      INSERT INTO liga_store_state (id, payload, updated_at)
      VALUES ('main', ${JSON.stringify(next)}::jsonb, NOW())
      ON CONFLICT (id) DO UPDATE
      SET payload = EXCLUDED.payload, updated_at = NOW()
    `;
    return;
  }
  await ensureDbFile();
  const tmpPath = `${DB_PATH}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(next, null, 2), "utf8");
  await fs.rename(tmpPath, DB_PATH);
}

export async function mutateDb<T>(
  updater: (db: LocalDatabase) => T | Promise<T>,
): Promise<T> {
  let result!: T;
  const task = writeQueue.then(async () => {
    const db = await readDb();
    result = await updater(db);
    await writeDb(db);
  });
  writeQueue = task.catch(() => undefined);
  await task;
  return result;
}
