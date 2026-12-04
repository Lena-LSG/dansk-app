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

/**
 * Distribution of the number right when `n` of these questions are drawn at random (without replacement) and each is
 * answered right with its own chance. Exact: the draw is sequential sampling (question i is drawn with chance
 * slots left / questions left), tracked jointly with the number right so far.
 */
export function drawDistribution(chances: readonly number[], n: number): number[] {
  const N = chances.length;
  const k = Math.min(n, N);
  // dp[j][r]: chance of having drawn j questions so far, r of them right.
  let dp = Array.from({ length: k + 1 }, () => new Array<number>(k + 1).fill(0));
  dp[0]![0] = 1;
  chances.forEach((p, i) => {
    const next = dp.map((row) => [...row]);
    for (let j = 0; j < k; j++) {
      const take = (k - j) / (N - i); // chance this question is drawn, given j drawn so far
      if (take <= 0) continue;
      for (let r = 0; r <= j; r++) {
        const w = dp[j]![r]!;
        if (!w) continue;
        next[j]![r]! -= w * take;
        next[j + 1]![r + 1]! += w * take * p;
        next[j + 1]![r]! += w * take * (1 - p);
      }
    }
    dp = next;
  });
  return dp[k]!;
}

/**
 * Chance of passing a random exam today, exactly: each question's own chance right, the random draw of 40 knowledge
 * and 5 values questions, and both pass rules.
 */
export function passChance(bank: readonly ExamQuestion[], cards: ReadonlyMap<string, CardState>, now: number, opts: SchedulerOptions = {}): number {
  const odds = (qs: readonly ExamQuestion[]) => qs.map((q) => chanceRight(cards.get(q.k), now, opts));
  const vals = bank.filter((q) => q.values), know = bank.filter((q) => !q.values);
  const nv = Math.min(EXAM.values, vals.length), nk = Math.min(EXAM.questions - nv, know.length);
  const dv = drawDistribution(odds(vals), nv), dk = drawDistribution(odds(know), nk);
  const needTotal = Math.ceil(((nv + nk) * EXAM.passTotal) / EXAM.questions), needValues = Math.min(EXAM.passValues, nv);
  let p = 0;
  dv.forEach((pv, v) => {
    if (v < needValues) return;
    dk.forEach((pk, k) => { if (v + k >= needTotal) p += pv * pk; });
  });
  return Math.min(1, Math.max(0, p));
}

/**
 * What a random exam today would most likely look like, to explain the pass chance: the expected number right in
 * all and among the values questions, and how many of the bank you have never answered (each counted as a guess
 * among four).
 */
export function examOutlook(bank: readonly ExamQuestion[], cards: ReadonlyMap<string, CardState>, now: number, opts: SchedulerOptions = {}) {
  const vals = bank.filter((q) => q.values), know = bank.filter((q) => !q.values);
  const nv = Math.min(EXAM.values, vals.length), nk = Math.min(EXAM.questions - nv, know.length);
  const mean = (qs: readonly ExamQuestion[]) => (qs.length ? qs.reduce((s, q) => s + chanceRight(cards.get(q.k), now, opts), 0) / qs.length : 0);
  const values = mean(vals) * nv;
  return {
    expected: values + mean(know) * nk,
    expectedValues: values,
    of: nv + nk,
    need: Math.ceil(((nv + nk) * EXAM.passTotal) / EXAM.questions),
    needValues: Math.min(EXAM.passValues, nv),
    // Never answered at all; a card carried over from 2.x that was seen counts as answered, even without a right answer.
    unseen: bank.filter((q) => !isStarted(cards.get(q.k))).length,
  };
}
