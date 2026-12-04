import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { replay } from "../src/cards.ts";
import type { StudyEvent } from "../src/events.ts";
import { chanceRight, drawDistribution, EXAM, examOutlook, examResult, passChance, pickExam } from "../src/exam.ts";
import { seeded } from "../src/rng.ts";
import { id, local } from "./helpers.ts";

const bank = Array.from({ length: 263 }, (_, i) => ({ k: `q:${i}`, values: i % 20 === 0 }));

describe("the exam", () => {
  it("has 45 questions, exactly 5 about values, no repeats", () => {
    fc.assert(fc.property(fc.integer(), (seed) => {
      const e = pickExam(bank, seeded(seed));
      expect(e).toHaveLength(EXAM.questions);
      expect(e.filter((q) => q.values)).toHaveLength(EXAM.values);
      expect(new Set(e.map((q) => q.k)).size).toBe(EXAM.questions);
    }));
  });

  it("passes with 36 right and 4 of 5 values, not with 35 or with 3 values", () => {
    const answers = (right: number, valuesRight: number) =>
      Array.from({ length: 45 }, (_, i) => (i < 5 ? { values: true, ok: i < valuesRight } : { values: false, ok: i - 5 < right - valuesRight }));
    expect(examResult(answers(36, 4)).passed).toBe(true);
    expect(examResult(answers(35, 5)).passed).toBe(false);
    expect(examResult(answers(44, 3)).passed).toBe(false);
    expect(examResult(answers(36, 4))).toMatchObject({ right: 36, total: 45, valuesRight: 4, valuesTotal: 5 });
    expect(examResult([]).passed).toBe(false);
  });
});

/** Brute force: every subset of size n equally likely, Poisson-binomial within it. */
function brute(ps: number[], n: number): number[] {
  const out = new Array<number>(n + 1).fill(0);
  let subsets = 0;
  const rec = (start: number, chosen: number[]) => {
    if (chosen.length === n) {
      subsets++;
      let dist = [1];
      for (const i of chosen) {
        const next = new Array<number>(dist.length + 1).fill(0);
        dist.forEach((q, k) => { next[k]! += q * (1 - ps[i]!); next[k + 1]! += q * ps[i]!; });
        dist = next;
      }
      dist.forEach((q, k) => { out[k]! += q; });
      return;
    }
    for (let i = start; i < ps.length; i++) rec(i + 1, [...chosen, i]);
  };
  rec(0, []);
  return out.map((x) => x / subsets);
}

describe("the draw distribution", () => {
  it("equals brute force over every possible draw (property)", () => {
    fc.assert(fc.property(fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { minLength: 1, maxLength: 9 }), fc.integer({ min: 0, max: 9 }), (ps, n) => {
      const k = Math.min(n, ps.length);
      const got = drawDistribution(ps, k), want = brute(ps, k);
      got.forEach((x, i) => expect(x).toBeCloseTo(want[i]!, 10));
    }));
  });

  it("differs from averaging when questions differ: 4 of 5 from 3 sure and 3 hopeless", () => {
    // Exact: 4 right needs 4 sure ones among the 5 drawn, impossible with 3 sure: chance 0. An average of 0.5 says 19 %.
    const d = drawDistribution([1, 1, 1, 0, 0, 0], 5);
    expect(d[4]! + d[5]!).toBeCloseTo(0, 12);
  });
});

describe("pass chance", () => {
  const now = local(2026, 12, 4);
  it("outlook: nothing known is a quarter of each exam expected right, every question unseen", () => {
    const o = examOutlook(bank, new Map(), now);
    expect(o.of).toBe(EXAM.questions);
    expect(o.need).toBe(EXAM.passTotal);
    expect(o.needValues).toBe(EXAM.passValues);
    expect(o.expected).toBeCloseTo(EXAM.questions / 4, 9);
    expect(o.expectedValues).toBeCloseTo(EXAM.values / 4, 9);
    expect(o.unseen).toBe(bank.length);
    // A 2.x card seen but never right (SM-2 n = 0, so no FSRS reps) has been answered: not unseen.
    const migrated = replay([{ id: "s", t: "sm2-seed", k: bank[0]!.k, at: now - 864e5, n: 0, ef: 2.5, interval: 0, due: now, wrong: 3, seen: 3 }]);
    expect(examOutlook(bank, migrated, now).unseen).toBe(bank.length - 1);
  });

  it("is tiny when nothing is known (guessing) and high when everything was just answered right", () => {
    expect(passChance(bank, new Map(), now)).toBeLessThan(1e-6);
    const log: StudyEvent[] = bank.flatMap((q) => [0, 3, 12].map((d) => ({ id: id(), t: "review" as const, k: q.k, at: now - (20 - d) * 864e5, ex: "mc", ok: true, grade: 3 as const })));
    expect(passChance(bank, replay(log), now - 7 * 864e5)).toBeGreaterThan(0.9);
  });

  it("never seen is a one-in-four guess; always between 0 and 1 (property)", () => {
    expect(chanceRight(undefined, now)).toBe(0.25);
    fc.assert(fc.property(fc.array(fc.tuple(fc.integer({ min: 0, max: 262 }), fc.integer({ min: 1, max: 90 }), fc.boolean()), { maxLength: 60 }), (spec) => {
      const log = spec.map(([q, d, ok]) => ({ id: id(), t: "review" as const, k: `q:${q}`, at: now - d * 864e5, ex: "mc", ok, grade: ok ? 3 as const : 1 as const }));
      const p = passChance(bank, replay(log), now);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
    }));
  });
});
