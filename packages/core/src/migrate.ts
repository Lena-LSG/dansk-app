// Moving the old app's SM-2 progress onto the event log. The old `progress` rows hold each question's current SM-2
// state only, so each becomes one `sm2-seed` event; replay turns it into a seeded FSRS card (cards.ts). Event ids are
// derived from the user and question, so running the migration twice (two devices, a retry) adds nothing.
import type { Sm2SeedEvent } from "./events.ts";
import { questionKey } from "./events.ts";

/** One row of the old `progress` table (Supabase or the app's SQLite cache). */
export interface Sm2ProgressRow {
  question_id: number | string;
  n: number;
  ef: number;
  interval: number;
  /** Epoch ms or an ISO timestamp. */
  due: number | string;
  wrong?: number;
  seen?: number;
  last_seen?: number | string | null;
}

const ms = (t: number | string | null | undefined, fallback: number) =>
  t === null || t === undefined ? fallback : typeof t === "number" ? t : Number.isFinite(Date.parse(t)) ? Date.parse(t) : fallback;

export function sm2Seeds(userId: string, rows: readonly Sm2ProgressRow[], now: number): Sm2SeedEvent[] {
  return rows
    .filter((r) => Number.isFinite(r.n) && Number.isFinite(r.ef) && Number.isFinite(r.interval))
    .map((r) => {
      const due = ms(r.due, now);
      return {
        id: `sm2:${userId}:${r.question_id}`,
        t: "sm2-seed" as const,
        k: questionKey(r.question_id),
        // Seeded at the old card's last review when known, else now: the due date is what carries over.
        at: Math.min(ms(r.last_seen, now), now),
        n: r.n, ef: r.ef, interval: r.interval, due,
        wrong: r.wrong ?? 0, seen: r.seen ?? 0,
      };
    });
}
