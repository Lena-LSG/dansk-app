// SQLite on the device. The schema is versioned (migrations.ts) and reading is tolerant: a damaged row is skipped and
// reported, never fatal, so an update or a bad write can't make a history look lost.
import { isUsableEvent, type StudyEvent } from "@dansk/core";
import * as SQLite from "expo-sqlite";
import { SQLITE_STEPS, SQLITE_VERSION } from "./migrations";
import type { Store } from "./types";

let db: Promise<SQLite.SQLiteDatabase> | undefined;

/** Runs the steps this database hasn't had yet, each in its own transaction with its version bump. */
async function migrate(d: SQLite.SQLiteDatabase) {
  const row = await d.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  const from = row?.user_version ?? 0;
  if (from > SQLITE_VERSION) {
    // Written by a newer version (a downgrade): leave the schema alone; additive steps keep it readable.
    console.warn(`DANSK: database is version ${from}, this app knows ${SQLITE_VERSION}`);
    return;
  }
  for (let v = from; v < SQLITE_VERSION; v++) {
    await d.withTransactionAsync(async () => {
      await d.execAsync(SQLITE_STEPS[v]!);
      await d.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}

function open() {
  db ??= SQLite.openDatabaseAsync("dansk3.db").then(async (d) => {
    await d.execAsync("PRAGMA journal_mode = WAL;");
    await migrate(d);
    return d;
  });
  return db;
}

/** JSON.parse that returns undefined instead of throwing. */
function parse(json: string): unknown {
  try { return JSON.parse(json); } catch { return undefined; }
}

export const store: Store = {
  async loadEvents() {
    const rows = await (await open()).getAllAsync<{ id: string; json: string }>("SELECT id, json FROM events ORDER BY at, id");
    const events: StudyEvent[] = [];
    let skipped = 0;
    for (const r of rows) {
      const e = parse(r.json);
      if (isUsableEvent(e)) events.push(e);
      else skipped++;
    }
    if (skipped) console.warn(`DANSK: skipped ${skipped} unreadable event(s); they stay stored`);
    return events;
  },
  async append(events) {
    const d = await open();
    await d.withTransactionAsync(async () => {
      for (const e of events) {
        await d.runAsync("INSERT OR IGNORE INTO events (id, at, k, json) VALUES (?, ?, ?, ?)", e.id, e.at, e.k, JSON.stringify(e));
      }
    });
  },
  async getMeta<T>(key: string) {
    const row = await (await open()).getFirstAsync<{ json: string }>("SELECT json FROM meta WHERE key = ?", key);
    return row ? (parse(row.json) as T | undefined) : undefined;
  },
  async setMeta(key, value) {
    await (await open()).runAsync("INSERT OR REPLACE INTO meta (key, json) VALUES (?, ?)", key, JSON.stringify(value));
  },
  async allMeta() {
    const rows = await (await open()).getAllAsync<{ key: string; json: string }>("SELECT key, json FROM meta");
    // A damaged setting falls back to its default (AppState merges defaults), it doesn't stop the app opening.
    return Object.fromEntries(rows.flatMap((r) => { const v = parse(r.json); return v === undefined ? [] : [[r.key, v]]; }));
  },
};
