// The 2.x Android app kept its state in SQLite (dansk.db, same app id, so it is still here after the update). Read it,
// never write it: if anything goes wrong, the old data is untouched and the import can run again.
import * as SQLite from "expo-sqlite";
import type { LegacyHistoryEntry, Sm2ProgressRow } from "@dansk/core";
import type { LegacyData } from "./legacy";

const parse = (s: string): unknown => { try { return JSON.parse(s); } catch { return undefined; } };

export async function readLegacy(): Promise<LegacyData> {
  const db = await SQLite.openDatabaseAsync("dansk.db");
  try {
    const tables = new Set((await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")).map((r) => r.name));
    const progress = tables.has("progress")
      ? await db.getAllAsync<Sm2ProgressRow>("SELECT question_id, n, ef, interval, due, wrong, seen, last_seen FROM progress")
      : [];
    const history = tables.has("history")
      ? (await db.getAllAsync<{ entry: string }>("SELECT entry FROM history")).map((r) => parse(r.entry)).filter((e): e is LegacyHistoryEntry => !!e && typeof e === "object")
      : [];
    return { progress, history };
  } finally {
    await db.closeAsync().catch(() => undefined);
  }
}
