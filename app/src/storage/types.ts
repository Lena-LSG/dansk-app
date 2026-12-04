import type { StudyEvent } from "@dansk/core";

/**
 * Local, offline-first persistence. Events are append-only and keyed by id, so writing one twice is harmless.
 * `synced` marks what sync has already pushed to Supabase.
 */
export interface Store {
  loadEvents(): Promise<StudyEvent[]>;
  append(events: readonly StudyEvent[]): Promise<void>;
  getMeta<T>(key: string): Promise<T | undefined>;
  setMeta(key: string, value: unknown): Promise<void>;
  /** Every meta value, for export. */
  allMeta(): Promise<Record<string, unknown>>;
}
