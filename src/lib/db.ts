import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { INITIAL_DB } from "./seed";
import type { LocalDatabase } from "./types";

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "liga-computer-data")
  : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");

let writeQueue: Promise<void> = Promise.resolve();

async function ensureDbFile(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DB_PATH);
  } catch {
    await fs.writeFile(DB_PATH, JSON.stringify(INITIAL_DB, null, 2), "utf8");
  }
}

export async function readDb(): Promise<LocalDatabase> {
  await ensureDbFile();
  const raw = await fs.readFile(DB_PATH, "utf8");
  return JSON.parse(raw) as LocalDatabase;
}

export async function writeDb(next: LocalDatabase): Promise<void> {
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
