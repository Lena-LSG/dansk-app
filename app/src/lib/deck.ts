// The Danish deck for the language mode, bundled (assets/data/da.v1.json, built by scripts/data/lang). Words are
// cards `w:da:<lemma>`, introduced in the deck's order (most common first).
import { DANISH, wordKey, type Deck, type DeckCloze, type DeckWord } from "@dansk/core";
import raw from "../../../assets/data/da.v1.json";

export const LANG = DANISH;
export const DECK = raw as unknown as Deck;
export const WORDS: ReadonlyMap<string, DeckWord> = new Map(DECK.words.map((w) => [wordKey(LANG.code, w.l), w]));
/** New words in teaching order. */
export const WORD_ORDER: readonly string[] = DECK.words.map((w) => wordKey(LANG.code, w.l));
/** Every word form the deck uses, so a keyboard-less spelling that is itself a word isn't judged "almost". */
export const FORMS: ReadonlySet<string> = new Set(DECK.words.flatMap((w) => w.c.flatMap(([s, start, len, wrong]) => [DECK.sentences[s]!.t.slice(start, start + len).toLowerCase(), ...wrong])));

/** What a cloze shows and expects: the sentence split around the gap, the answer, and the four options. */
export function clozeParts(c: DeckCloze) {
  const [si, start, len, wrong] = c;
  const s = DECK.sentences[si]!;
  const answer = s.t.slice(start, start + len);
  // Options take the answer's capital, so a sentence-initial gap doesn't give itself away.
  const cap = (w: string) => (answer[0] !== answer[0]!.toLowerCase() ? w[0]!.toUpperCase() + w.slice(1) : w);
  return { sentence: s, before: s.t.slice(0, start), after: s.t.slice(start + len), answer, options: [answer, ...wrong.map(cap)] };
}

export const tatoebaUrl = (id: number) => `https://tatoeba.org/sentences/show/${id}`;
