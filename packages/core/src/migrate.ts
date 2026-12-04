// Moving the old app's SM-2 progress onto the event log. The old `progress` rows hold each question's current SM-2
// state only, so each becomes one `sm2-seed` event; replay turns it into a seeded FSRS card (cards.ts). Event ids are
// derived from the question (and are unique per user: the server keys rows by user), so running the migration twice (two devices, a retry) adds nothing.
import type { ReviewEvent, Sm2SeedEvent } from "./events.ts";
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
export function sm2Seeds(rows: readonly Sm2ProgressRow[]): Sm2SeedEvent[] {
  return rows
    .filter((r) => Number.isFinite(r.n) && Number.isFinite(r.ef) && Number.isFinite(r.interval))
    .map((r) => {
      // An unreadable due date makes the card due at once (replay never schedules it before the seed).
      const due = ms(r.due) ?? 0;
      // Seeded at the old card's last review: recorded, else implied by SM-2 (due = last review + interval), and
      // never after the due date it set.
      const at = Math.min(ms(r.last_seen) ?? due - r.interval * 864e5, due);
      return {
        id: `sm2:${r.question_id}`,
        t: "sm2-seed" as const,
        k: questionKey(r.question_id),
        at,
        n: r.n, ef: r.ef, interval: r.interval, due,
        wrong: r.wrong ?? 0, seen: r.seen ?? 0,
      };
    });
}

/** One entry of the old app's history (SQLite `history.entry`, or the web app's `dk_history`). */
export interface LegacyHistoryEntry {
  /** Session time, epoch ms. */
  ts?: number;
  mode?: string;
  answers?: readonly { id: number | string; chosen?: number | null; ok?: boolean }[];
}

/**
 * The old history as imported practice answers, so streaks and statistics go back as far as the old app's. One event
 * per answer, a millisecond apart from the session time; ids from the session time and position, so importing the
 * same history twice, or from two devices, adds nothing. Entries without a time or answers (the oldest) are skipped.
 */
export function legacyAnswers(entries: readonly LegacyHistoryEntry[]): ReviewEvent[] {
  const out: ReviewEvent[] = [];
  for (const h of entries) {
    const ts = h.ts;
    if (typeof ts !== "number" || !Number.isFinite(ts) || !Array.isArray(h.answers)) continue;
    (h.answers as readonly unknown[]).forEach((x, i) => {
      if (x === null || typeof x !== "object") return;
      const a = x as { id?: unknown; ok?: unknown };
      if (typeof a.id !== "number" && typeof a.id !== "string") return;
      const ok = a.ok === true;
      out.push({
        id: `legacy:${ts}:${i}`, t: "review", k: questionKey(a.id), at: ts + i,
        ex: `legacy-${h.mode ?? "quiz"}`, ok, grade: ok ? 3 : 1, practice: true, imported: true,
      });
    });
  }
  return out;
}
