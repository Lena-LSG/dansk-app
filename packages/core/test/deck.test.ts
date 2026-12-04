import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkDeck, clozeContext, pickCloze, seeded, type Deck } from "../src/index.ts";

const deck = (): Deck => ({
  version: 1,
  lang: "da",
  licence: "CC-BY-SA-4.0",
  sources: [{ name: "Tatoeba", url: "https://tatoeba.org", licence: "CC-BY-2.0-FR", use: "sentences", fetched: "2026-12-04" }],
  words: [{ l: "bog", p: "noun", g: "book", c: [[0, 4, 4, ["stol", "bil", "hund"]], [1, 7, 3, ["stol", "bil", "hus"]]] }],
  sentences: [
    { id: 10, t: "Min bog er rød.", by: "a", en: "My book is red.", enId: 20, enBy: "b" },
    { id: 11, t: "Jeg har en bog.", by: "a", en: "I have a book.", enId: 21, enBy: "b" },
  ],
});

describe("checkDeck", () => {
  it("accepts a sound deck", () => {
    const d = deck();
    d.words[0]!.c[1] = [1, 11, 3, ["stol", "bil", "hus"]];
    expect(checkDeck(d)).toEqual([]);
  });

  it("finds clozes outside the sentence, repeated options and unused sentences", () => {
    const d = deck();
    d.words[0]!.c = [[0, 4, 40, ["stol", "Stol", "hund"]]];
    const problems = checkDeck(d);
    expect(problems.some((p) => p.includes("outside"))).toBe(true);
    expect(problems.some((p) => p.includes("four distinct"))).toBe(true);
    expect(problems.some((p) => p.includes("used by no word"))).toBe(true);
  });

  it("the shipped Danish deck is sound and attributes every sentence", () => {
    const d = JSON.parse(readFileSync(new URL("../../../assets/data/da.v1.json", import.meta.url), "utf8")) as Deck;
    expect(checkDeck(d)).toEqual([]);
    expect(d.words.length).toBeGreaterThan(1000);
    expect(d.sources.map((s) => s.name)).toContain("Tatoeba");
    // Every cloze is a whole word, not part of one.
    for (const w of d.words) for (const [s, start, len] of w.c) {
      const t = d.sentences[s]!.t;
      expect(/\p{L}/u.test(t[start - 1] ?? " ") || /\p{L}/u.test(t[start + len] ?? " ")).toBe(false);
    }
  });

  it("a form is the word it is in that sentence: \"en mine\" is the noun, not \"min\"", () => {
    const d = JSON.parse(readFileSync(new URL("../../../assets/data/da.v1.json", import.meta.url), "utf8")) as Deck;
    const sentencesOf = (l: string) => d.words.find((w) => w.l === l)!.c.map(([s]) => d.sentences[s]!.t);
    expect(sentencesOf("min").some((t) => /\ben mine\b/i.test(t))).toBe(false);
    expect(sentencesOf("mine").some((t) => /\ben mine\b/i.test(t))).toBe(true);
  });
});

describe("pickCloze", () => {
  it("never repeats the last sentence when there is another", () => {
    const d = deck();
    const w = d.words[0]!;
    for (let i = 0; i < 50; i++) {
      expect(clozeContext(d, pickCloze(d, w, "10", seeded(i)))).toBe("11");
      expect(clozeContext(d, pickCloze(d, w, "11", seeded(i)))).toBe("10");
    }
  });

  it("shows the only sentence again", () => {
    const d = deck();
    d.words[0]!.c = [d.words[0]!.c[0]!];
    expect(clozeContext(d, pickCloze(d, d.words[0]!, "10", seeded(1)))).toBe("10");
  });
});
