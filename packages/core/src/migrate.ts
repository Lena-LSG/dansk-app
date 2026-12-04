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

const ms = (t: number | string | null | undefined): number | undefined =>
  typeof t === "number" ? (Number.isFinite(t) ? t : undefined) : typeof t === "string" && Number.isFinite(Date.parse(t)) ? Date.parse(t) : undefined;

/**
 * The seed events for a user's old progress rows. Every field comes from the row alone, never from the device's
 * clock: two devices migrating the same row must write the same event, or the copies of one id could differ.
 */
export function sm2Seeds(userId: string, rows: readonly Sm2ProgressRow[]): Sm2SeedEvent[] {
  return rows
    .filter((r) => Number.isFinite(r.n) && Number.isFinite(r.ef) && Number.isFinite(r.interval))
    .map((r) => {
      // An unreadable due date makes the card due at once (replay never schedules it before the seed).
      const due = ms(r.due) ?? 0;
      // Seeded at the old card's last review: recorded, else implied by SM-2 (due = last review + interval), and
      // never after the due date it set.
      const at = Math.min(ms(r.last_seen) ?? due - r.interval * 864e5, due);
      return {
        id: `sm2:${userId}:${r.question_id}`,
        t: "sm2-seed" as const,
        k: questionKey(r.question_id),
        at,
        n: r.n, ef: r.ef, interval: r.interval, due,
        wrong: r.wrong ?? 0, seen: r.seen ?? 0,
      };
    });
}
