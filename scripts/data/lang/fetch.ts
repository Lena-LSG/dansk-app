// Takes a fresh snapshot of a language's sources and keeps only what the deck build reads, gzipped, in
// data/sources/<lang>/, with SOURCES.json recording where each came from, when, its licence and checksum.
// Run by hand when the data should be refreshed (npm run data:fetch -- da; OFFLINE=1 reuses the last downloads); the
// build (build.ts) then works from the snapshot alone, so it is reproducible offline and checked in CI. Needs bunzip2 (Tatoeba ships .bz2) and Python
// with spaCy and the language's model (requirements.txt; PYTHON=<interpreter> to choose one).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { langFromArgs, sourcesDir } from "./config.ts";

const L = langFromArgs();
const cache = new URL(`../../../.cache/data/${L.code}/`, import.meta.url);
const out = sourcesDir(L.code);
mkdirSync(cache, { recursive: true });
mkdirSync(out, { recursive: true });
const today = new Date().toISOString().slice(0, 10);

interface Fetched { name: string; url: string; licence: string; use: string; fetched: string; sha256: string; bytes: number }
const fetched: Fetched[] = [];
const previous: Fetched[] = existsSync(new URL("SOURCES.json", out)) ? (JSON.parse(readFileSync(new URL("SOURCES.json", out), "utf8")) as Fetched[]) : [];

async function download(url: string, file: string, meta: Omit<Fetched, "url" | "fetched" | "sha256" | "bytes">): Promise<Buffer> {
  const path = new URL(file, cache);
  let data: Buffer;
  // Fresh downloads by default, so the snapshot and its date in SOURCES.json are true. OFFLINE=1 reuses the last
  // downloads in .cache (to iterate on the trimming) and keeps their original dates.
  if (existsSync(path) && process.env.OFFLINE === "1") {
    data = readFileSync(path);
  } else {
    console.log(`fetch ${url}`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    data = Buffer.from(await res.arrayBuffer());
    writeFileSync(path, data);
  }
  const when = process.env.OFFLINE === "1" ? (previous.find((p) => p.url === url)?.fetched ?? today) : today;
  fetched.push({ ...meta, url, fetched: when, sha256: createHash("sha256").update(data).digest("hex"), bytes: data.length });
  return data;
}

const bunzip = (b: Buffer) => execFileSync("bunzip2", ["-c"], { input: b, maxBuffer: 1 << 30 }).toString("utf8");
const lines = (s: string) => s.split("\n").filter((l) => l.length > 0);
const tsv = (rows: readonly (readonly (string | number)[])[]) => rows.map((r) => r.map((c) => String(c).replace(/[\t\n]/g, " ")).join("\t")).join("\n") + "\n";
const save = (file: string, rows: readonly (readonly (string | number)[])[]) => {
  writeFileSync(new URL(file, out), gzipSync(tsv(rows), { level: 9 }));
  console.log(`${file}: ${rows.length} rows`);
};

// --- Tatoeba: sentences in the language, and one English translation each (the lowest id: usually the original).
const T = "https://downloads.tatoeba.org/exports/per_language";
const tatoeba = { name: "Tatoeba", licence: "CC-BY-2.0-FR", use: "sentences and their English translations, with each sentence's id and author" };
const sentences = lines(bunzip(await download(`${T}/${L.tatoeba}/${L.tatoeba}_sentences_detailed.tsv.bz2`, "sentences.tsv.bz2", tatoeba)))
  .map((l) => l.split("\t"))
  .map(([id, , text, by]) => [Number(id), text!.trim(), by && by !== "\\N" ? by : ""] as const)
  .filter(([, text, by]) => text && by);
const links = new Map<number, number>();
for (const l of lines(bunzip(await download(`${T}/${L.tatoeba}/${L.tatoeba}-eng_links.tsv.bz2`, "links.tsv.bz2", tatoeba)))) {
  const [a, b] = l.split("\t").map(Number) as [number, number];
  if (!links.has(a) || b < links.get(a)!) links.set(a, b);
}
const wanted = new Set(links.values());
const english = new Map<number, [string, string]>();
for (const l of lines(bunzip(await download(`${T}/eng/eng_sentences_detailed.tsv.bz2`, "eng.tsv.bz2", tatoeba)))) {
  const tab = l.indexOf("\t");
  const id = Number(l.slice(0, tab));
  if (!wanted.has(id)) continue;
  const [, , text, by] = l.split("\t");
  if (text && by && by !== "\\N") english.set(id, [text.trim(), by]);
}
save("sentences.tsv.gz", sentences.flatMap(([id, text, by]) => {
  const enId = links.get(id);
  const en = enId === undefined ? undefined : english.get(enId);
  return en ? [[id, text, by, enId!, en[0], en[1]]] : [];
}).sort((a, b) => (a[0] as number) - (b[0] as number)));

// --- Wiktionary (kaikki.org extract): which lemma each word form belongs to, part of speech, a gloss.
const wikt = { name: "Wiktionary (via kaikki.org)", licence: "CC-BY-SA-4.0", use: "word forms and their lemmas, parts of speech, English glosses" };
const raw = await download(`https://kaikki.org/dictionary/${L.wiktionary}/kaikki.org-dictionary-${L.wiktionary}.jsonl`, "wiktionary.jsonl", wikt);
const SKIP_FORM = new Set(["table-tags", "inflection-template", "class", "perfect", "pluperfect", "future", "conditional", "romanization"]);
const ROUGH = new Set(["vulgar", "derogatory", "offensive", "slur"]);
interface Sense { glosses?: string[]; tags?: string[]; form_of?: { word: string }[]; alt_of?: { word: string }[] }
interface Entry { word: string; pos: string; forms?: { form: string; tags?: string[] }[]; senses?: Sense[] }
const forms = new Set<string>(); // form, lemma, pos, grammatical tags
const lemmas = new Map<string, [string, string, number]>(); // lemma|pos -> gloss, rough
const NOT_GRAMMAR = new Set(["form-of", "alt-of", "inflection", "nominative", "canonical", "error-unknown-tag"]);
const grammar = (tags: readonly string[] | undefined) => [...new Set((tags ?? []).filter((t) => !NOT_GRAMMAR.has(t)))].sort().join(" ");
for (const l of lines(raw.toString("utf8"))) {
  const e = JSON.parse(l) as Entry;
  const senses = e.senses ?? [];
  const isForm = senses.length > 0 && senses.every((s) => s.form_of?.length || s.alt_of?.length || s.tags?.includes("form-of"));
  for (const s of senses) for (const f of s.form_of ?? []) forms.add(`${e.word.toLowerCase()}\t${f.word}\t${e.pos}\t${grammar(s.tags)}`);
  if (isForm) continue;
  forms.add(`${e.word.toLowerCase()}\t${e.word}\t${e.pos}\tlemma`);
  for (const f of e.forms ?? []) {
    if (f.tags?.some((t) => SKIP_FORM.has(t)) || /\s/.test(f.form) || f.form === "-") continue;
    forms.add(`${f.form.toLowerCase()}\t${e.word}\t${e.pos}\t${grammar(f.tags)}`);
  }
  const plain = senses.filter((s) => !s.form_of?.length && !s.alt_of?.length && s.glosses?.length);
  const key = `${e.word}\t${e.pos}`;
  if (plain.length && !lemmas.has(key)) {
    const rough = plain.every((s) => s.tags?.some((t) => ROUGH.has(t))) ? 1 : 0;
    lemmas.set(key, [plain[0]!.glosses!.at(-1)!, e.pos, rough]);
  }
}
save("forms.tsv.gz", [...forms].sort().map((r) => r.split("\t")));
save("lemmas.tsv.gz", [...lemmas].map(([k, [gloss, , rough]]) => [...k.split("\t"), gloss, rough]).sort((a, b) => String(a[0]).localeCompare(String(b[0]), "en") || String(a[1]).localeCompare(String(b[1]), "en")));

// --- A Universal Dependencies treebank: how often each form is which lemma in running text (breaks ties).
const ud = { name: `Universal Dependencies ${L.treebank.repo}`, licence: L.treebank.licence, use: "which lemma an ambiguous word form usually is" };
const tb = new Map<string, number>();
for (const part of ["train", "dev", "test"]) {
  const url = `https://raw.githubusercontent.com/UniversalDependencies/${L.treebank.repo}/master/${L.treebank.prefix}-${part}.conllu`;
  for (const l of lines((await download(url, `ud-${part}.conllu`, ud)).toString("utf8"))) {
    const c = l.split("\t");
    if (c.length !== 10 || !/^\d+$/.test(c[0]!)) continue;
    const key = `${c[1]!.toLowerCase()}\t${c[2]}\t${c[3]}`;
    tb.set(key, (tb.get(key) ?? 0) + 1);
  }
}
save("treebank.tsv.gz", [...tb].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, n]) => [...k.split("\t"), n]));

// --- Word frequencies from film and TV subtitles: everyday spoken language, the order words are taught in.
const fw = { name: "FrequencyWords (OpenSubtitles 2018, Hermit Dave)", licence: "CC-BY-SA-4.0", use: "how common each word is" };
const freq = lines((await download(`https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/${L.frequency}/${L.frequency}_50k.txt`, "frequency.txt", fw)).toString("utf8"))
  .map((l) => l.split(" ")).map(([w, n]) => [w!, Number(n)] as const);
save("frequency.tsv.gz", freq);

// --- The tagger: which lemma and part of speech each word is in each sentence (tag.py, Python with spaCy).
console.log(`tag with ${L.tagger.model} ${L.tagger.version}`);
execFileSync(process.env.PYTHON ?? "python3", [new URL("tag.py", import.meta.url).pathname, out.pathname, L.tagger.model], { stdio: "inherit" });
fetched.push({
  name: `spaCy ${L.tagger.model} ${L.tagger.version}`, url: L.tagger.url, licence: L.tagger.licence,
  use: "which word each form is in each sentence (lemma and part of speech)",
  fetched: previous.find((p) => p.url === L.tagger.url)?.fetched ?? today, sha256: L.tagger.sha256, bytes: L.tagger.bytes,
});

writeFileSync(new URL("SOURCES.json", out), JSON.stringify(fetched, null, 1) + "\n");
console.log(`snapshot written to ${out.pathname}`);
