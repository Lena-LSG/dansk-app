import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { replay } from "../src/cards.ts";
import type { StudyEvent } from "../src/events.ts";
import { chanceRight, EXAM, examResult, passChance, pickExam } from "../src/exam.ts";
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

describe("pass chance", () => {
  const now = local(2026, 12, 4);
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
