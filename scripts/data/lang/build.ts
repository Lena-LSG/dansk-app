// Builds a language deck (assets/data/<lang>.v1.json) from the snapshot in data/sources/<lang>/ (see fetch.ts):
//
// 1. Every word form gets one lemma for ranking: Wiktionary lists which lemmas a form can belong to; the treebank says
//    which one it usually is in running text; failing that, the lemma whose other forms are more common wins. In a
//    sentence, though, the tagger (tagged.tsv.gz, see tag.py) decides: "mine" in "Det er en mine" is the noun, not a
//    form of "min". A form that could be more than one word and wasn't tagged is left out of that sentence's words.
// 2. Lemmas are ranked by how common their forms are in subtitles, the order they are taught in. Names, symbols and
//    words Wiktionary only knows as vulgar are left out.
// 3. Each lemma gets up to five Tatoeba sentences that have an English translation and contain it exactly once,
//    preferring sentences whose other words are no harder than it, then fewer names, then short ones: you meet a new word among words
//    you already know.
// 4. Each sentence gets three wrong options of the same part of speech and, where possible, the same ending, close
//    in frequency, so multiple choice tests the word, not the grammar around it.
//
// Deterministic: the same snapshot gives the same file, byte for byte (CI checks this).
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { checkDeck, seeded, shuffle, type Deck, type DeckCloze, type DeckSentence, type DeckWord } from "@dansk/core";
import { deckFile, langFromArgs, sourcesDir } from "./config.ts";

const L = langFromArgs();
const dir = sourcesDir(L.code);
const read = (f: string) => gunzipSync(readFileSync(new URL(f, dir))).toString("utf8").split("\n").filter(Boolean).map((l) => l.split("\t"));

const PER_WORD = 5;
const MIN_SENTENCES = 2;
const TEACH = new Set(["noun", "verb", "adj", "adv", "prep", "pron", "conj", "det", "num", "intj", "particle", "article", "postp"]);
const UNKNOWN = 1e6;
const NAME_COST = 500;

// --- 1. Forms → lemma.
const freq = new Map(read("frequency.tsv.gz").map(([w, n]) => [w!, Number(n)]));
const candidates = new Map<string, { lemma: string; pos: string }[]>();
const formsOf = new Map<string, Set<string>>();
// What grammatical form each (form, lemma, part of speech) is, e.g. "past" or "definite plural"; gender and voice
// aside, which Wiktionary records unevenly.
const shapes = new Map<string, Set<string>>();
const ASIDE = new Set(["active", "common-gender", "neuter"]);
for (const [form, lemma, pos, tags] of read("forms.tsv.gz")) {
  if (!TEACH.has(pos!) && pos !== "name") continue;
  const key = `${form}\t${lemma}\t${pos}`;
  const shape = (tags ?? "").split(" ").filter((t) => t && !ASIDE.has(t)).join(" ");
  const known = shapes.get(key);
  if (known) { known.add(shape); continue; }
  shapes.set(key, new Set([shape]));
  const c = candidates.get(form!) ?? [];
  c.push({ lemma: lemma!, pos: pos! });
  candidates.set(form!, c);
  const f = formsOf.get(lemma!) ?? new Set<string>();
  f.add(form!);
  formsOf.set(lemma!, f);
}
// Universal Dependencies tags → Wiktionary parts of speech, to know which reading of a form the treebank saw.
const UPOS: Record<string, string[]> = {
  NOUN: ["noun"], PROPN: ["name"], VERB: ["verb"], AUX: ["verb"], ADJ: ["adj"], ADV: ["adv"], ADP: ["prep", "postp"],
  CCONJ: ["conj"], SCONJ: ["conj"], PRON: ["pron"], DET: ["det", "article", "pron"], NUM: ["num"], INTJ: ["intj"], PART: ["particle", "adv"],
};
const treebank = new Map<string, number>();
for (const [form, lemma, upos, n] of read("treebank.tsv.gz")) {
  for (const pos of UPOS[upos!] ?? []) {
    const k = `${form}\t${lemma!.toLowerCase()}\t${pos}`;
    treebank.set(k, (treebank.get(k) ?? 0) + Number(n));
  }
}
const weight = (lemma: string, except: string) => {
  let w = 0;
  for (const f of formsOf.get(lemma) ?? []) if (f !== except) w += freq.get(f) ?? 0;
  return w;
};
const lemmaCache = new Map<string, { lemma: string; pos: string } | null>();
function lemmaOf(form: string): { lemma: string; pos: string } | null {
  const hit = lemmaCache.get(form);
  if (hit !== undefined) return hit;
  const c = candidates.get(form);
  let best: { lemma: string; pos: string } | null = null;
  if (c) {
    const score = (x: { lemma: string; pos: string }) => (treebank.get(`${form}\t${x.lemma.toLowerCase()}\t${x.pos}`) ?? 0) * 1e12 + weight(x.lemma, form);
    best = [...c].sort((a, b) => score(b) - score(a) || (a.lemma < b.lemma ? -1 : a.lemma > b.lemma ? 1 : a.pos < b.pos ? -1 : 1))[0]!;
  }
  lemmaCache.set(form, best);
  return best;
}

// --- 2. Rank lemmas.
const glosses = new Map<string, { gloss: string; rough: boolean }>();
for (const [lemma, pos, gloss, rough] of read("lemmas.tsv.gz")) glosses.set(`${lemma}\t${pos}`, { gloss: gloss!, rough: rough === "1" });
const teachable = (x: { lemma: string; pos: string }) => {
  if (x.pos === "name" || !TEACH.has(x.pos)) return false;
  if (!/^\p{Ll}[\p{Ll}'-]*$/u.test(x.lemma)) return false;
  const g = glosses.get(`${x.lemma}\t${x.pos}`);
  return !!g && !g.rough;
};
const lemmaFreq = new Map<string, number>();
const lemmaPos = new Map<string, Map<string, number>>();
for (const [form, n] of freq) {
  const x = lemmaOf(form);
  if (!x || !teachable(x)) continue;
  lemmaFreq.set(x.lemma, (lemmaFreq.get(x.lemma) ?? 0) + n);
  const p = lemmaPos.get(x.lemma) ?? new Map<string, number>();
  p.set(x.pos, (p.get(x.pos) ?? 0) + n);
  lemmaPos.set(x.lemma, p);
}
const ranked = [...lemmaFreq].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([l]) => l);
const rank = new Map(ranked.map((l, i) => [l, i]));
const posOf = (lemma: string) => [...lemmaPos.get(lemma)!].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]![0];

// --- 3. Sentences.
// The tagger's reading of each word in each sentence: start offset → lemma and Universal Dependencies tag.
const tagged = new Map<number, Map<number, { lemma: string; upos: string }>>();
for (const [id, ...words] of read("tagged.tsv.gz")) {
  const m = new Map<number, { lemma: string; upos: string }>();
  for (const w of words) {
    const [start, , lemma, upos] = w.split(",");
    m.set(Number(start), { lemma: lemma!.toLowerCase(), upos: upos! });
  }
  tagged.set(Number(id), m);
}
/**
 * Which word a form is in this sentence: the Wiktionary reading that agrees with the tagger, part of speech first
 * (the tagger leaves capitalised words unlemmatised, "Mine" DET, but its tag is still right), then lemma; null if no
 * reading agrees. Untagged, only a form that can be just one word.
 */
function lemmaIn(form: string, tag: { lemma: string; upos: string } | undefined): { lemma: string; pos: string } | null {
  const c = candidates.get(form) ?? [];
  if (!tag) return new Set(c.map((x) => x.lemma)).size === 1 ? lemmaOf(form) : null;
  const poss = UPOS[tag.upos] ?? [];
  const fit = (x: { lemma: string; pos: string }) => (poss.includes(x.pos) ? 2 : 0) + (x.lemma.toLowerCase() === tag.lemma ? 1 : 0);
  const best = [...c].sort((a, b) => fit(b) - fit(a) || weight(b.lemma, "") - weight(a.lemma, "") || (a.lemma < b.lemma ? -1 : a.lemma > b.lemma ? 1 : a.pos < b.pos ? -1 : 1))[0];
  return best && fit(best) > 0 ? best : null;
}
interface Token { start: number; len: number; form: string; lemma: string | null; name: boolean }
interface Sent { id: number; t: string; by: string; enId: number; en: string; enBy: string; tokens: Token[] }
const WORD = /\p{L}(?:[\p{L}'’-]*\p{L})?/gu;
const sentences: Sent[] = [];
for (const [id, t, by, enId, en, enBy] of read("sentences.tsv.gz")) {
  if (t!.length > 100 || /\d/.test(t!)) continue;
  const tokens: Token[] = [];
  const tags = tagged.get(Number(id));
  for (const m of t!.matchAll(WORD)) {
    const form = m[0].toLowerCase();
    const tag = tags?.get(m.index);
    const x = lemmaIn(form, tag);
    const capital = m[0][0] !== form[0] && m.index > 0;
    // The tagger calls unknown lowercase words names too ("Tom er kosmonaut"); a name here is written with a capital.
    tokens.push({ start: m.index, len: m[0].length, form, lemma: x && teachable(x) ? x.lemma : null, name: capital || x?.pos === "name" || (tag?.upos === "PROPN" && m[0][0] !== form[0]) });
  }
  if (tokens.length < 3 || tokens.length > 14) continue;
  if (tokens.filter((k) => !k.lemma && !k.name).length > 1) continue;
  sentences.push({ id: Number(id), t: t!, by: by!, enId: Number(enId), en: en!, enBy: enBy!, tokens });
}
const byLemma = new Map<string, Sent[]>();
for (const s of sentences) {
  const seen = new Set<string>();
  for (const k of s.tokens) {
    if (!k.lemma || k.name || seen.has(k.lemma)) continue;
    seen.add(k.lemma);
    const list = byLemma.get(k.lemma) ?? [];
    list.push(s);
    byLemma.set(k.lemma, list);
  }
}

interface Chosen { lemma: string; pos: string; picks: { s: Sent; tok: Token }[] }
const chosen: Chosen[] = [];
for (const lemma of ranked) {
  if (chosen.length >= L.words) break;
  const r = rank.get(lemma)!;
  const options = (byLemma.get(lemma) ?? []).flatMap((s) => {
    const hits = s.tokens.filter((k) => k.lemma === lemma);
    if (hits.length !== 1 || hits[0]!.name) return [];
    // A name is easy to read but teaches nothing: it counts like a fairly common word, so "Det er mig" beats "Sami er DJ'en".
    const hardest = Math.max(0, ...s.tokens.filter((k) => k !== hits[0]).map((k) => (k.name ? NAME_COST : k.lemma ? rank.get(k.lemma) ?? UNKNOWN : UNKNOWN)));
    return [{ s, tok: hits[0]!, cost: Math.max(hardest, r), names: s.tokens.filter((k) => k.name).length }];
  }).sort((a, b) => a.cost - b.cost || a.names - b.names || a.s.tokens.length - b.s.tokens.length || a.s.id - b.s.id);
  // Not five times the same sentence shape: one sentence text per word.
  // Not the same sentence twice with one word swapped ("Hvor er hans/hendes familie?").
  const picks: { s: Sent; tok: Token }[] = [];
  const near = (a: Sent, b: Sent) => a.tokens.length === b.tokens.length && a.tokens.filter((k, i) => k.form !== b.tokens[i]!.form).length <= 1;
  for (const o of options) {
    if (picks.length >= PER_WORD) break;
    if (picks.some((p) => near(p.s, o.s))) continue;
    picks.push(o);
  }
  if (picks.length >= MIN_SENTENCES) chosen.push({ lemma, pos: posOf(lemma), picks });
}

// --- 4. Wrong options.
interface Pooled { form: string; lemma: string; rank: number; shapes: Set<string> }
const shapeOf = (form: string, lemma: string, pos: string) => shapes.get(`${form}\t${lemma}\t${pos}`) ?? new Set<string>();
const pools = new Map<string, Pooled[]>();
const all: Pooled[] = [];
const pooled = new Set<string>();
for (const w of chosen) for (const { tok } of w.picks) {
  if (pooled.has(tok.form)) continue;
  pooled.add(tok.form);
  const p = { form: tok.form, lemma: w.lemma, rank: rank.get(w.lemma)!, shapes: shapeOf(tok.form, w.lemma, w.pos) };
  all.push(p);
  pools.set(w.pos, [...(pools.get(w.pos) ?? []), p]);
}
const hash = (s: string) => [...s].reduce((h, ch) => Math.imul(h ^ ch.codePointAt(0)!, 16777619) >>> 0, 2166136261);
function wrongFor(w: Chosen, s: Sent, tok: Token): [string, string, string] {
  const own = formsOf.get(w.lemma) ?? new Set<string>();
  const r = rank.get(w.lemma)!;
  const ending = tok.form.slice(-2);
  const mine = shapeOf(tok.form, w.lemma, w.pos);
  const sameShape = (p: Pooled) => [...p.shapes].some((x) => mine.has(x));
  const fits = (p: Pooled) => p.lemma !== w.lemma && !own.has(p.form) && p.form !== tok.form && !s.tokens.some((k) => k.form === p.form);
  const pool = (pools.get(w.pos) ?? []).filter(fits);
  const source = pool.length >= 8 ? pool : [...pool, ...all.filter((p) => fits(p) && !pool.includes(p))];
  const best = source
    .map((p) => ({ p, score: (sameShape(p) ? 0 : 2000) + (p.form.endsWith(ending) ? 0 : 500) + Math.abs(p.rank - r) / 10 + Math.abs(p.form.length - tok.form.length) * 5 }))
    .sort((a, b) => a.score - b.score || (a.p.form < b.p.form ? -1 : 1))
    .slice(0, 12)
    .map((x) => x.p.form);
  const picked: string[] = [];
  for (const f of shuffle(seeded(hash(`${s.id}:${w.lemma}`)), best)) if (!picked.includes(f) && picked.length < 3) picked.push(f);
  return picked as [string, string, string];
}

// --- Assemble.
const index = new Map<number, number>();
const out: DeckSentence[] = [];
const words: DeckWord[] = chosen.map((w) => {
  // "To convey or hand over something." → "to convey or hand over something"
  const g = glosses.get(`${w.lemma}\t${w.pos}`)!.gloss.replace(/\.$/, "").replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase());
  const c: DeckCloze[] = w.picks.map(({ s, tok }) => {
    if (!index.has(s.id)) {
      index.set(s.id, out.length);
      out.push({ id: s.id, t: s.t, by: s.by, en: s.en, enId: s.enId, enBy: s.enBy });
    }
    return [index.get(s.id)!, tok.start, tok.len, wrongFor(w, s, tok)];
  });
  return { l: w.lemma, p: w.pos, g: g.length > 80 ? `${g.slice(0, 77).trimEnd()}…` : g, c };
});

const sources = (JSON.parse(readFileSync(new URL("SOURCES.json", dir), "utf8")) as { name: string; url: string; licence: string; use: string; fetched: string }[])
  .filter((s, i, a) => a.findIndex((x) => x.name === s.name) === i)
  .map(({ name, url, licence, use, fetched }) => ({ name, url: name.startsWith("Tatoeba") ? "https://tatoeba.org" : name.startsWith("spaCy") ? "https://spacy.io/models/da" : url, licence, use, fetched }));
const deck: Deck = { version: 1, lang: L.code, licence: "CC-BY-SA-4.0", sources, words, sentences: out };
const problems = checkDeck(deck);
if (problems.length) {
  console.error(problems.slice(0, 50).join("\n"));
  process.exit(1);
}
// One word or sentence per line, so a refresh reads as a diff.
const json = `{"version":1,"lang":${JSON.stringify(L.code)},"licence":"CC-BY-SA-4.0",\n"sources":${JSON.stringify(sources)},\n"words":[\n${words.map((w) => JSON.stringify(w)).join(",\n")}\n],\n"sentences":[\n${out.map((s) => JSON.stringify(s)).join(",\n")}\n]}\n`;
writeFileSync(deckFile(L.code), json);
console.log(`${L.code}: ${words.length} words, ${out.length} sentences, ${(json.length / 1024).toFixed(0)} KiB`);
