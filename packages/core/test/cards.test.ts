import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isDue, preview, replay, seedFromSm2, stage, State } from "../src/cards.ts";
import { questionKey, wordKey, type StudyEvent } from "../src/events.ts";
import { legacyAnswers, sm2Seeds } from "../src/migrate.ts";
import { id, local } from "./helpers.ts";

const review = (k: string, at: number, ok: boolean, extra: Partial<StudyEvent> = {}): StudyEvent =>
  ({ id: id(), t: "review", k, at, ex: "mc", ok, grade: ok ? 3 : 1, ...extra }) as StudyEvent;

describe("cards from the event log", () => {
  it("replays the same log to the same cards, in any input order", () => {
    fc.assert(fc.property(fc.array(fc.tuple(fc.integer({ min: 0, max: 2 }), fc.integer({ min: 0, max: 60 }), fc.boolean()), { maxLength: 30 }), (spec) => {
      const log = spec.map(([q, day, ok], i) => ({ id: `e${i}`, t: "review" as const, k: questionKey(q), at: local(2026, 11, 1) + day * 864e5 + i, ex: "mc", ok, grade: ok ? 3 as const : 1 as const }));
      const a = replay(log), b = replay([...log].reverse());
      expect([...a.entries()].map(([k, c]) => [k, c.fsrs.due.getTime(), c.seen])).toEqual([...b.entries()].map(([k, c]) => [k, c.fsrs.due.getTime(), c.seen]));
    }));
  });

  it("counts answers and lapses, and keeps the last sentence a word was shown in", () => {
    const k = wordKey("da", "bog");
    const cards = replay([review(k, local(2026, 11, 1), true, { context: "s1" }), review(k, local(2026, 11, 20), false, { context: "s2" })]);
    expect(cards.get(k)).toMatchObject({ seen: 2, wrong: 1, lapses: 1, lastContext: "s2" });
  });

  it("exam practice counts as an answer but leaves the schedule alone", () => {
    const k = questionKey(7);
    const base = replay([review(k, local(2026, 11, 1), true)]);
    const withPractice = replay([review(k, local(2026, 11, 1), true), review(k, local(2026, 11, 2), false, { practice: true })]);
    expect(withPractice.get(k)!.fsrs.due).toEqual(base.get(k)!.fsrs.due);
    expect(withPractice.get(k)!.seen).toBe(2);
  });

  it("skips damaged events and kinds it doesn't know instead of throwing", () => {
    const cards = replay([review(questionKey(1), local(2026, 11, 1), true), { id: "x", t: "streak-freeze", k: "q:2", at: 1 } as unknown as StudyEvent, { id: "y", t: "review", k: "q:3", at: 1, ok: true, grade: 9, ex: "mc" } as unknown as StudyEvent]);
    expect([...cards.keys()]).toEqual(["q:1"]);
  });

  it("is due through the study day, until 04:00", () => {
    const k = questionKey(1);
    const c = replay([review(k, local(2026, 11, 1), true)]).get(k)!;
    const due = c.fsrs.due.getTime();
    expect(isDue(c, due - 864e5)).toBe(false);
    expect(isDue(c, due)).toBe(true);
  });

  it("previews increasing intervals for harder → easier grades", () => {
    const p = preview(undefined, local(2026, 11, 1));
    expect(p[2]).toBeLessThanOrEqual(p[3]);
    expect(p[3]).toBeLessThanOrEqual(p[4]);
  });
});

const realNow = Date.now;

describe("SM-2 → FSRS migration", () => {
  const now = local(2026, 12, 4);
  it("keeps the due date and makes a known card a review card, harder when the ease was low", () => {
    const easy = seedFromSm2(now, { n: 4, ef: 2.6, interval: 20, due: now + 10 * 864e5 });
    const hard = seedFromSm2(now, { n: 4, ef: 1.4, interval: 20, due: now + 10 * 864e5 });
    expect(easy.state).toBe(State.Review);
    expect(easy.due.getTime()).toBe(now + 10 * 864e5);
    expect(hard.difficulty).toBeGreaterThan(easy.difficulty);
  });

  it("a card never answered right starts fresh; overdue cards are due now, not in the past", () => {
    expect(seedFromSm2(now, { n: 0, ef: 2.5, interval: 1, due: now - 864e5 }).state).toBe(State.New);
    expect(seedFromSm2(now, { n: 3, ef: 2.5, interval: 6, due: now - 30 * 864e5 }).due.getTime()).toBe(now);
  });

  it("the old progress rows become cards with their counters, and running it twice adds nothing", () => {
    const rows = [
      { question_id: 1, n: 3, ef: 2.5, interval: 15, due: new Date(now + 5 * 864e5).toISOString(), wrong: 1, seen: 4, last_seen: new Date(now - 10 * 864e5).toISOString() },
      { question_id: 2, n: 0, ef: 2.3, interval: 1, due: now, wrong: 2, seen: 2 },
    ];
    const seeds = sm2Seeds(rows);
    const cards = replay([...seeds, ...sm2Seeds(rows)].filter((e, i, a) => a.findIndex((x) => x.id === e.id) === i));
    expect(cards.size).toBe(2);
    expect(cards.get("q:1")).toMatchObject({ seen: 4, wrong: 1 });
    expect(stage(cards.get("q:1"))).toBe(2);
    expect(new Set(seeds.map((e) => e.id)).size).toBe(2);
    expect(sm2Seeds(rows).map((e) => e.id)).toEqual(seeds.map((e) => e.id));
  });

  it("two devices migrating the same rows, at any time, write identical events (property)", () => {
    fc.assert(fc.property(
      fc.array(fc.record({
        question_id: fc.integer({ min: 1, max: 300 }), n: fc.integer({ min: 0, max: 12 }), ef: fc.double({ min: 1.3, max: 3, noNaN: true }),
        interval: fc.integer({ min: 0, max: 400 }), due: fc.oneof(fc.integer({ min: 0, max: 2e12 }), fc.constant("not a date")),
        last_seen: fc.option(fc.integer({ min: 0, max: 2e12 })),
      }), { maxLength: 10 }),
      fc.integer({ min: 0, max: 2e12 }),
      (rows, skew) => {
        const a = sm2Seeds(rows);
        Date.now = () => skew; // nothing may depend on the clock
        try { expect(sm2Seeds(rows)).toEqual(a); } finally { Date.now = realNow; }
        for (const e of a) expect(e.at).toBeLessThanOrEqual(e.due);
      },
    ));
  });

  it("imported history counts for streaks and stats but leaves cards and counters alone", () => {
    const rows = [{ question_id: 1, n: 2, ef: 2.5, interval: 6, due: now + 3 * 864e5, wrong: 1, seen: 3 }];
    const history = [
      { ts: now - 5 * 864e5, mode: "practice", answers: [{ id: 1, chosen: 0, ok: false }, { id: 2, chosen: 3, ok: true }] },
      { mode: "old entry without answers" }, { ts: now - 864e5 }, { ts: now - 2 * 864e5, answers: [null as never, { id: 1, ok: true }] },
    ];
    const imported = legacyAnswers(history);
    expect(imported).toHaveLength(3);
    expect(legacyAnswers(history)).toEqual(imported);
    const cards = replay([...sm2Seeds(rows), ...imported]);
    expect(cards.get("q:1")).toMatchObject({ seen: 3, wrong: 1 });
    expect(cards.has("q:2")).toBe(false);
    expect(imported.every((e) => e.practice && e.imported)).toBe(true);
  });

  it("an imported flag without practice is not a usable event", () => {
    const bad = { id: "x", t: "review", k: "q:1", at: now, ex: "mc", ok: true, grade: 3, imported: true } as StudyEvent;
    expect(replay([bad]).size).toBe(0);
  });

  it("real FSRS reviews win over a carried-over state", () => {
    const k = questionKey(1);
    const seed = sm2Seeds([{ question_id: 1, n: 5, ef: 2.5, interval: 40, due: now + 40 * 864e5 }]);
    const cards = replay([review(k, now - 2 * 864e5, false), ...seed]);
    expect(cards.get(k)!.seen).toBe(1);
  });
});
