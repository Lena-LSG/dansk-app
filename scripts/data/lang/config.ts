// Where each language's deck comes from. Adding a language is adding an entry here and a profile in the core
// (packages/core/src/language.ts); the fetch and build scripts don't know any language by name.

export interface LangSources {
  /** BCP 47 code, as in the core's language profiles and card keys. */
  code: string;
  /** Tatoeba's ISO 639-3 code. */
  tatoeba: string;
  /** The language's name in Wiktionary (as kaikki.org files it). */
  wiktionary: string;
  /** A Universal Dependencies treebank: repository and file prefix. */
  treebank: { repo: string; prefix: string; licence: string };
  /** The language's code in hermitdave/FrequencyWords (OpenSubtitles 2018). */
  frequency: string;
  /** A spaCy model trained on the treebank, to tag every sentence (tag.py; pinned in requirements.txt). */
  tagger: { model: string; version: string; licence: string; url: string; sha256: string; bytes: number };
  /** How many words the deck teaches. */
  words: number;
}

export const LANGS: Readonly<Record<string, LangSources>> = {
  da: {
    code: "da",
    tatoeba: "dan",
    wiktionary: "Danish",
    treebank: { repo: "UD_Danish-DDT", prefix: "da_ddt-ud", licence: "CC-BY-SA-4.0" },
    frequency: "da",
    tagger: {
      model: "da_core_news_md", version: "3.8.0", licence: "CC-BY-SA-4.0",
      url: "https://github.com/explosion/spacy-models/releases/download/da_core_news_md-3.8.0/da_core_news_md-3.8.0-py3-none-any.whl",
      sha256: "884380bf67bc587a8ddb829781a275f8dae488093cb457d346cc0808ea2eb355", bytes: 42185382,
    },
    words: 2500,
  },
};

export function langFromArgs(): LangSources {
  const code = process.argv[2] ?? "";
  const l = LANGS[code];
  if (!l) {
    console.error(`usage: <script> <lang>, one of: ${Object.keys(LANGS).join(", ")}`);
    process.exit(2);
  }
  return l;
}

/** Snapshots of the sources live in the repository, so the build is reproducible offline and in CI. */
export const sourcesDir = (code: string) => new URL(`../../../data/sources/${code}/`, import.meta.url);
export const deckFile = (code: string) => new URL(`../../../assets/data/${code}.v1.json`, import.meta.url);
