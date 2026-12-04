// The citizenship test (Indfødsretsprøven): 45 questions in 45 minutes, 5 of them about values. Passing needs 36 right
// overall and at least 4 of the 5 values questions. Exam answers are recorded as practice: statistics, not schedule.
import type { CardState } from "./cards.ts";
import { isStarted, scheduler, type SchedulerOptions } from "./cards.ts";
import { shuffle, type Rng } from "./rng.ts";

export const EXAM = { questions: 45, values: 5, minutes: 45, passTotal: 36, passValues: 4 } as const;

/** What the exam needs to know about a question. */
export interface ExamQuestion { k: string; values: boolean }

/** A random exam: 40 knowledge questions and 5 values questions, in random order (fewer if the bank is small). */
export function pickExam<Q extends ExamQuestion>(bank: readonly Q[], rng: Rng = Math.random): Q[] {
  const values = shuffle(rng, bank.filter((q) => q.values)).slice(0, EXAM.values);
  const knowledge = shuffle(rng, bank.filter((q) => !q.values)).slice(0, EXAM.questions - values.length);
  return shuffle(rng, [...knowledge, ...values]);
}

export interface ExamResult { right: number; total: number; valuesRight: number; valuesTotal: number; passed: boolean }

export function examResult(answers: readonly { values: boolean; ok: boolean }[]): ExamResult {
  const right = answers.filter((a) => a.ok).length;
  const vals = answers.filter((a) => a.values);
  const valuesRight = vals.filter((a) => a.ok).length;
  // Scaled for a short bank, so a 45-question exam uses exactly the official marks.
  const needTotal = Math.ceil((answers.length * EXAM.passTotal) / EXAM.questions);
  const needValues = Math.min(EXAM.passValues, vals.length);
  return { right, total: answers.length, valuesRight, valuesTotal: vals.length, passed: answers.length > 0 && right >= needTotal && valuesRight >= needValues };
}

/** Chance of answering a question right now: FSRS retrievability, or 1 in 4 (a guess) for one never seen. */
export function chanceRight(c: CardState | undefined, now: number, opts: SchedulerOptions = {}): number {
  if (!isStarted(c) || c.fsrs.reps === 0) return 0.25;
  return Math.max(0.25, scheduler(opts).get_retrievability(c.fsrs, new Date(now), false));
}

/** Distribution of the number of successes in `n` independent tries with chance `p` each. */
function binomial(n: number, p: number): number[] {
  let dist = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array<number>(dist.length + 1).fill(0);
    dist.forEach((q, k) => { next[k]! += q * (1 - p); next[k + 1]! += q * p; });
    dist = next;
  }
  return dist;
}

/**
 * Chance of passing a random exam today: average chance right per kind of question, then the exact chance that both
 * pass rules hold. Averages, not per-question odds, because which 45 questions come up is itself random.
 */
export function passChance(bank: readonly ExamQuestion[], cards: ReadonlyMap<string, CardState>, now: number, opts: SchedulerOptions = {}): number {
  const avg = (qs: readonly ExamQuestion[]) => (qs.length ? qs.reduce((s, q) => s + chanceRight(cards.get(q.k), now, opts), 0) / qs.length : 0);
  const vals = bank.filter((q) => q.values), know = bank.filter((q) => !q.values);
  const nv = Math.min(EXAM.values, vals.length), nk = Math.min(EXAM.questions - nv, know.length);
  const dv = binomial(nv, avg(vals)), dk = binomial(nk, avg(know));
  const needTotal = Math.ceil(((nv + nk) * EXAM.passTotal) / EXAM.questions), needValues = Math.min(EXAM.passValues, nv);
  let p = 0;
  dv.forEach((pv, v) => {
    if (v < needValues) return;
    dk.forEach((pk, k) => { if (v + k >= needTotal) p += pv * pk; });
  });
  return Math.min(1, p);
}
