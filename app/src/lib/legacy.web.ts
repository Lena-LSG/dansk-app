// The 2.x web app kept its history in localStorage (dk_history) on the same domain; its progress lived only in
// Supabase and comes over with sync. Read only.
import type { LegacyHistoryEntry } from "@dansk/core";
import type { LegacyData } from "./legacy";

export function readLegacy(): Promise<LegacyData> {
  let history: LegacyHistoryEntry[] = [];
  try {
    const v: unknown = JSON.parse(globalThis.localStorage?.getItem("dk_history") ?? "[]");
    if (Array.isArray(v)) history = (v as unknown[]).filter((e): e is LegacyHistoryEntry => !!e && typeof e === "object");
  } catch { /* nothing readable: nothing to import */ }
  return Promise.resolve({ progress: [], history });
}
