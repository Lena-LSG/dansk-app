// The storage schema's history. Each step moves the database one version forward and must be safe to run on any
// install that reached the version before it. The rules that keep an update from ever losing data:
//   - only ever append a step; never edit or reorder one that has shipped;
//   - add, never drop: new tables, new columns with defaults, new indexes; no DROP, no DELETE, no destructive rewrite;
//   - events stay append-only and keep their JSON as written, so an older or newer app can still read them.
// The version is kept in SQLite's `PRAGMA user_version` (native) and the IndexedDB version (web).

/** SQLite steps, index i takes the database from version i to i + 1. */
export const SQLITE_STEPS: readonly string[] = [
  // 0 → 1: the original schema (3.0.0). A new file (dansk3.db): the 2.x app's dansk.db is only ever read, by lib/legacy.
  `CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY NOT NULL, at INTEGER NOT NULL, k TEXT NOT NULL, json TEXT NOT NULL, synced INTEGER NOT NULL DEFAULT 0);
   CREATE INDEX IF NOT EXISTS events_at ON events (at);
   CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY NOT NULL, json TEXT NOT NULL);`,
];

export const SQLITE_VERSION = SQLITE_STEPS.length;

/** IndexedDB version; bump it and add an `if (old < n)` block in store.web.ts for each new step. */
export const IDB_VERSION = 1;
