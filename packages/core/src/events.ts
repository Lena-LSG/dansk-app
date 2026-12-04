// Progress is an append-only log of events, for every mode and language. Card state is derived by replaying it
// (cards.ts), so sync is a union of logs keyed by id: nothing to merge, nothing to duplicate, and undo or a new
// scheduler is a replay away.

/**
 * What a card is, as a key: the mode, then the item. Citizenship questions are `q:<id>`; words in a language are
 * `w:<lang>:<lemma>` (`w:da:bog`). Language-agnostic by construction: a new language is a new key prefix.
 */
export type CardKey = string;

export const questionKey = (id: number | string): CardKey => `q:${id}`;
export const wordKey = (lang: string, lemma: string): CardKey => `w:${lang}:${lemma}`;
export const isQuestionKey = (k: CardKey) => k.startsWith("q:");
export const isWordKey = (k: CardKey, lang?: string) => k.startsWith(lang ? `w:${lang}:` : "w:");
/** The language of a word key (`w:da:bog` → `da`), or undefined for other keys. */
export const langOf = (k: CardKey) => (isWordKey(k) ? k.split(":")[1] : undefined);

/** FSRS grades: 1 Again, 2 Hard, 3 Good, 4 Easy. */
export type Grade = 1 | 2 | 3 | 4;

interface Base {
  /** Client-generated id; the sync key. */
  id: string;
  /** Epoch ms. */
  at: number;
  k: CardKey;
}

export interface ReviewEvent extends Base {
  t: "review";
  /** Exercise type, free text so modes can add their own ("mc", "typed", "exam", "cloze-mc", "cloze-typed"). */
  ex: string;
  ok: boolean;
  grade: Grade;
  /** What was answered, for history and explanations. */
  answer?: string;
  /** The sentence or variant a word was shown in, so the next review can pick a different one. */
  context?: string;
  ms?: number;
  /** Practice outside the schedule (an exam simulation): recorded, not a review for FSRS. */
  practice?: boolean;
  /**
   * An answer carried over from the old app's history: it counts for streaks and statistics, but its card's counters
   * already include it (the `sm2-seed` carries them), so replay leaves the card alone. Always with `practice`.
   */
  imported?: boolean;
}

/**
 * A card carried over from the old SM-2 app: its state when the move happened. Replay turns it into a seeded FSRS
 * card, so nobody starts from zero.
 */
export interface Sm2SeedEvent extends Base {
  t: "sm2-seed";
  n: number;
  ef: number;
  interval: number;
  due: number;
  wrong: number;
  seen: number;
}

export type StudyEvent = ReviewEvent | Sm2SeedEvent;

/**
 * Whether a stored value is an event this version can apply. Anything else (a damaged row, an event a newer version
 * wrote) is skipped, never fatal: one bad row must not make a history look lost, and it stays stored for a version
 * that understands it.
 */
export function isUsableEvent(x: unknown): x is StudyEvent {
  if (!x || typeof x !== "object") return false;
  const e = x as Record<string, unknown>;
  if (typeof e.id !== "string" || typeof e.k !== "string" || !e.k || typeof e.at !== "number" || !Number.isFinite(e.at)) return false;
  switch (e.t) {
    case "review":
      return typeof e.ok === "boolean" && (e.grade === 1 || e.grade === 2 || e.grade === 3 || e.grade === 4) && typeof e.ex === "string"
        && (e.imported === undefined || (e.imported === true && e.practice === true));
    case "sm2-seed":
      return [e.n, e.ef, e.interval, e.due, e.wrong, e.seen].every((n) => typeof n === "number" && Number.isFinite(n));
    default:
      return false;
  }
}

/** Replay order: time, then id, so equal timestamps replay identically on every device. */
export const byTime = (a: StudyEvent, b: StudyEvent) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Union two logs by id. */
export function mergeLogs(a: readonly StudyEvent[], b: readonly StudyEvent[]): StudyEvent[] {
  const m = new Map<string, StudyEvent>();
  for (const e of a) m.set(e.id, e);
  for (const e of b) if (!m.has(e.id)) m.set(e.id, e);
  return [...m.values()].sort(byTime);
}
