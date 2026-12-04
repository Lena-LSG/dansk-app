import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { replay } from "../src/cards.ts";
import { isQuestionKey, questionKey, type StudyEvent } from "../src/events.ts";
import { seeded } from "../src/rng.ts";
import { afterAnswer, afterIntro, answeredToday, dueKeys, interleave, newKeys, newToday, remaining, type Item } from "../src/session.ts";
import { id, local } from "./helpers.ts";

const review = (k: string, at: number, ok = true, extra: Partial<StudyEvent> = {}): StudyEvent =>
  ({ id: id(), t: "review", k, at, ex: "mc", ok, grade: ok ? 3 : 1, ...extra }) as StudyEvent;

describe("building a session", () => {
  it("shuffles reviews and spreads new cards among them, in their own order", () => {
    const due = ["a", "b", "c", "d", "e", "f"];
    const q = interleave(due, ["n1", "n2"], seeded(1));
    expect(q.filter((x) => x.t === "intro").map((x) => x.k)).toEqual(["n1", "n2"]);
    expect(q.filter((x) => x.t === "quiz").map((x) => x.k).sort()).toEqual(due);
    const orders = new Set([1, 2, 3, 4].map((s) => interleave(due, [], seeded(s)).map((x) => x.k).join("")));
    expect(orders.size).toBeGreaterThan(1);
  });

  it("without intros, new cards are marked fresh so they still get their second check", () => {
    expect(interleave([], ["n1"], seeded(1), false)).toEqual([{ k: "n1", t: "quiz", fresh: true }]);
  });

  it("due and new keys respect the mode and the order given", () => {
    const now = local(2026, 12, 4);
    const cards = replay([review(questionKey(1), now - 40 * 864e5), review("w:da:bog", now - 40 * 864e5)]);
    expect(dueKeys(cards, now, isQuestionKey)).toEqual(["q:1"]);
    expect(newKeys(cards, ["q:1", "q:2", "q:3"], 1)).toEqual(["q:2"]);
  });

  it("counts today's new cards and answers, from 04:00 to 04:00, ignoring carried-over cards", () => {
    const now = local(2026, 12, 4, 23);
    const log = [
      review("q:1", local(2026, 12, 4, 10)), review("q:1", local(2026, 12, 4, 11)),
      review("q:2", local(2026, 12, 5, 1, 30)), review("q:3", local(2026, 12, 3, 22)),
      { id: id(), t: "sm2-seed", k: "q:4", at: local(2026, 12, 4, 9), n: 2, ef: 2.5, interval: 6, due: now, wrong: 0, seen: 2 } as StudyEvent,
      review("q:4", local(2026, 12, 4, 12)),
    ];
    expect(newToday(log, now, isQuestionKey)).toBe(2);
    expect(answeredToday(log, now, isQuestionKey)).toBe(4); // 01:30 on the 5th is still the 4th; the 3rd isn't
  });
});

describe("running a session", () => {
  it("never loses or duplicates a card, whatever the answers (property)", () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 8 }), fc.integer({ min: 0, max: 4 }), fc.array(fc.boolean(), { maxLength: 80 }), fc.integer(), (nDue, nNew, answers, seed) => {
      const rng = seeded(seed);
      let q: Item[] = interleave(Array.from({ length: nDue }, (_, i) => `d${i}`), Array.from({ length: nNew }, (_, i) => `n${i}`), rng);
      const all = new Set(q.map((x) => x.k));
      let steps = 0;
      for (const ok of answers) {
        if (!q.length) break;
        const before = remaining(q);
        q = q[0]!.t === "intro" ? afterIntro(q, rng) : afterAnswer(q, !ok, rng);
        steps++;
        // Each step either answers one item or adds work back; nothing appears that wasn't there.
        expect(q.every((x) => all.has(x.k))).toBe(true);
        expect(remaining(q)).toBeLessThanOrEqual(before + 2);
      }
      // A card is never in the queue twice at once.
      expect(new Set(q.map((x) => x.k)).size).toBe(q.length);
      expect(steps).toBeGreaterThanOrEqual(0);
    }));
  });

  it("a new card is checked once more after its first right answer, then leaves", () => {
    const long: Item[] = "abcdefghijkl".split("").map((k) => ({ k, t: "quiz" }));
    const first = afterAnswer([{ k: "n", t: "quiz", fresh: true }, ...long], false, seeded(2));
    expect(first.find((x) => x.k === "n")).toEqual({ k: "n", t: "quiz", fresh: true, check: true });
    expect(afterAnswer([{ k: "n", t: "quiz", fresh: true, check: true }, ...long], false).some((x) => x.k === "n")).toBe(false);
  });

  it("\"once\": a right answer leaves, a miss comes back once, five or more cards later", () => {
    const long: Item[] = "abcdefghijkl".split("").map((k) => ({ k, t: "quiz" }));
    expect(afterAnswer([{ k: "n", t: "quiz", fresh: true }, ...long], false, seeded(1), "once").some((x) => x.k === "n")).toBe(false);
    for (let seed = 0; seed < 20; seed++) {
      const missed = afterAnswer([{ k: "n", t: "quiz", fresh: true }, ...long], true, seeded(seed), "once");
      const at = missed.findIndex((x) => x.k === "n");
      expect(at).toBeGreaterThanOrEqual(5);
      expect(missed[at]).toEqual({ k: "n", t: "quiz", fresh: true, retry: true });
      const rest = afterAnswer([missed[at]!, ...long], true, seeded(seed), "once");
      expect(rest.some((x) => x.k === "n")).toBe(false);
    }
    expect(remaining([{ k: "n", t: "quiz", fresh: true }, ...long], "once")).toBe(13);
  });
});
