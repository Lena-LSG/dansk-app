// A language deck: the words of one language in the order they are taught, each with the sentences it is practised
// in. Built offline by scripts/data/lang (from Tatoeba, Wiktionary, a treebank and a frequency list) into versioned
// static JSON; the app only reads it. Nothing here is Danish: a new language is a new deck with the same shape.

/** One sentence, kept with its Tatoeba id and author, as the CC BY licence asks. */
export interface DeckSentence {
  /** Tatoeba sentence id. */
  id: number;
  /** The sentence in the deck's language. */
  t: string;
  /** Tatoeba username of the author. */
  by: string;
  /** A translation (English), its Tatoeba id and author. */
  en: string;
  enId: number;
  enBy: string;
}

/**
 * Where a word is practised: a sentence (index into `sentences`), the word's place in it as [start, length] in
 * UTF-16 units, and three wrong options for multiple choice, in the same form class as the answer.
 */
export type DeckCloze = [sentence: number, start: number, length: number, wrong: [string, string, string]];

export interface DeckWord {
  /** Lemma, the card: `w:<lang>:<lemma>`. */
  l: string;
  /** Part of speech (Wiktionary's: noun, verb, adj, adv, prep, pron, conj, num, det, intj, particle). */
  p: string;
  /** A short English gloss of the lemma. */
  g: string;
  c: DeckCloze[];
}

export interface DeckSource {
  name: string;
  url: string;
  licence: string;
  /** What it gave the deck. */
  use: string;
  /** When the snapshot was taken (YYYY-MM-DD). */
  fetched: string;
}

export interface Deck {
  version: number;
  lang: string;
  /** SPDX id of the deck as a whole. */
  licence: string;
  sources: DeckSource[];
  /** In teaching order: the most frequent first. */
  words: DeckWord[];
  sentences: DeckSentence[];
}

/** Every problem with a deck, so a build or a test can fail with all of them at once. Empty means sound. */
export function checkDeck(d: Deck): string[] {
  const out: string[] = [];
  const lemmas = new Set<string>();
  const used = new Set<number>();
  for (const w of d.words) {
    if (lemmas.has(w.l)) out.push(`duplicate word ${w.l}`);
    lemmas.add(w.l);
    if (!w.l || !w.p || !w.g) out.push(`${w.l}: empty lemma, part of speech or gloss`);
    if (w.c.length === 0) out.push(`${w.l}: no sentences`);
    const here = new Set<number>();
    for (const [s, start, len, wrong] of w.c) {
      const sent = d.sentences[s];
      if (!sent) { out.push(`${w.l}: sentence ${s} missing`); continue; }
      if (here.has(s)) out.push(`${w.l}: sentence ${sent.id} twice`);
      here.add(s);
      used.add(s);
      const answer = sent.t.slice(start, start + len);
      if (start < 0 || len <= 0 || start + len > sent.t.length) out.push(`${w.l}: cloze outside sentence ${sent.id}`);
      const options = [answer.toLowerCase(), ...wrong.map((x) => x.toLowerCase())];
      if (new Set(options).size !== 4 || wrong.some((x) => !x)) out.push(`${w.l}: options in ${sent.id} must be four distinct words`);
    }
  }
  const ids = new Set<number>();
  d.sentences.forEach((s, i) => {
    if (ids.has(s.id)) out.push(`duplicate sentence ${s.id}`);
    ids.add(s.id);
    if (!s.t || !s.by || !s.en || !s.enBy) out.push(`sentence ${s.id}: missing text, translation or author`);
    if (!used.has(i)) out.push(`sentence ${s.id} is used by no word`);
  });
  if (!d.sources.length) out.push("no sources listed");
  return out;
}

/**
 * Which of a word's sentences to show: any but the one it was last reviewed in (the card's `lastContext`, a Tatoeba
 * sentence id), so the word is learnt and not one sentence. A word with a single sentence shows it again.
 */
export function pickCloze(deck: Deck, word: DeckWord, lastContext: string | undefined, rng: () => number): DeckCloze {
  const fresh = word.c.filter(([s]) => String(deck.sentences[s]!.id) !== lastContext);
  const from = fresh.length ? fresh : word.c;
  return from[Math.floor(rng() * from.length)]!;
}

/** The context to record with a review of this cloze. */
export const clozeContext = (deck: Deck, c: DeckCloze) => String(deck.sentences[c[0]]!.id);
