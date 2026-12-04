import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { distance, judge, normalize } from "../src/judge.ts";
import { DANISH } from "../src/language.ts";

describe("judging typed Danish", () => {
  it("ignores case, spaces and surrounding punctuation", () => {
    expect(judge("  Bøger. ", ["bøger"], DANISH)).toMatchObject({ ok: true, how: "exact" });
  });

  it("accepts the keyboard-less spelling as almost, and says which letters", () => {
    expect(judge("boeger", ["bøger"], DANISH)).toMatchObject({ ok: true, how: "almost", letters: ["ø"] });
    expect(judge("boger", ["bøger"], DANISH)).toMatchObject({ ok: true, how: "almost" });
    expect(judge("paa", ["på"], DANISH)).toMatchObject({ ok: true, how: "almost", letters: ["å"] });
    expect(judge("baereposer", ["bæreposer"], DANISH)).toMatchObject({ ok: true, how: "almost" });
  });

  it("doesn't call it almost when the keyboard-less spelling is another word", () => {
    expect(judge("bager", ["bæger"], DANISH, new Set(["bager"]))).toMatchObject({ ok: false });
  });

  it("one slip in a longer word is a typo, not right; short words get no slack", () => {
    expect(judge("bøgre", ["bøger"], DANISH)).toMatchObject({ ok: false, how: "typo", expected: "bøger" });
    expect(judge("bøgerne", ["bøger"], DANISH)).toMatchObject({ ok: false, how: "wrong" });
    expect(judge("by", ["bo"], DANISH)).toMatchObject({ ok: false, how: "wrong" });
  });

  it("lower-cases without the device locale (Turkish would make I into ı)", () => {
    expect(normalize("Is")).toBe("is");
    expect(judge("IS", ["is"], DANISH)).toMatchObject({ ok: true, how: "exact" });
  });

  it("swapped neighbouring letters are one edit", () => {
    expect(distance("bøgre", "bøger", 3)).toBe(1);
    expect(distance("kitten", "sitting", 5)).toBe(3);
    expect(distance("abc", "abc", 0)).toBe(0);
  });

  it("any accepted answer counts, and the first is the one shown", () => {
    expect(judge("ikke", ["ej", "ikke"], DANISH)).toMatchObject({ ok: true, expected: "ej" });
  });

  it("the expected answer, however it is cased or padded, is always exactly right (property)", () => {
    fc.assert(fc.property(fc.stringMatching(/^[a-zæøå]{1,12}$/), fc.boolean(), (w, upper) => {
      const typed = ` ${upper ? w.toUpperCase() : w} `;
      expect(judge(typed, [w], DANISH)).toMatchObject({ ok: true, how: "exact" });
      expect(normalize(typed)).toBe(w);
    }));
  });
});
