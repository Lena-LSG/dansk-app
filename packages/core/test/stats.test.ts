import { describe, expect, it } from "vitest";
import { isQuestionKey, isWordKey, type StudyEvent } from "../src/events.ts";
import { perDay, retention, streak } from "../src/stats.ts";
import { id, local } from "./helpers.ts";

const r = (k: string, at: number, ok = true): StudyEvent => ({ id: id(), t: "review", k, at, ex: "mc", ok, grade: ok ? 3 : 1 });

describe("statistics", () => {
  const log = [
    r("q:1", local(2026, 12, 1)), r("w:da:bog", local(2026, 12, 2)), r("w:da:bog", local(2026, 12, 3, 1, 30), false),
    r("q:1", local(2026, 12, 4)),
  ];
  const now = local(2026, 12, 4, 20);

  it("streaks with the 04:00 rollover: 01:30 on the 3rd still counts for the 2nd, so the 3rd is a gap", () => {
    expect(streak(log, now)).toBe(1);
    expect(streak([...log, r("q:9", local(2026, 12, 3, 18))], now)).toBe(4);
  });

  it("streaks per mode, and today not done yet doesn't break yesterday's streak", () => {
    const l = [r("w:da:bog", local(2026, 12, 2)), r("w:da:bog", local(2026, 12, 3)), r("q:1", local(2026, 12, 4))];
    expect(streak(l, now, isWordKey)).toBe(2);
    expect(streak(l, now, isQuestionKey)).toBe(1);
    expect(streak(l, now)).toBe(3);
  });

  it("retention only counts cards seen before", () => {
    expect(retention(log, 0, isWordKey)).toBe(0);
    expect(retention(log, 0, isQuestionKey)).toBe(1);
  });

  it("per day, with the 04:00 rollover", () => {
    expect(perDay(log, isWordKey).map((d) => [d.day, d.answers])).toEqual([["2026-12-02", 2]]);
  });
});
