// Judging a typed answer, for any language. Deterministic and offline. Case, surrounding space and punctuation never
// matter; a missing special letter typed the keyboard-less way (ae for æ) is "almost"; one slip of a letter in a
// longer word is "typo". Both are shown with the right spelling; whether they count as right is the caller's choice
// (the language mode counts "almost" as right and "typo" as wrong, so the word comes back).
import type { LanguageProfile } from "./language.ts";

export type Verdict =
  | { ok: true; how: "exact"; expected: string; got: string }
  /** Right once special letters are read the keyboard-less way (boeger or boger for bøger), unless that spelling is another word. */
  | { ok: true; how: "almost"; expected: string; got: string; letters: string[] }
  /** One letter wrong, missing or extra, or two neighbours swapped, in a word of five letters or more. */
  | { ok: false; how: "typo"; expected: string; got: string }
  | { ok: false; how: "wrong"; expected: string; got: string };

/** Lower case (independent of the device locale: Turkish would turn I into ı), NFC, trimmed, inner whitespace collapsed, surrounding punctuation dropped. */
export function normalize(s: string): string {
  return s.normalize("NFC").toLowerCase().trim().replace(/\s+/g, " ").replace(/^[\s.,;:!?¡¿"'«»()-]+|[\s.,;:!?¡¿"'«»()-]+$/g, "");
}

/** Every way `expected` can be typed without the language's special letters (bøger → boger, boeger). */
function keyboardless(expected: string, lang: LanguageProfile): { spelling: string; letters: string[] }[] {
  let out: { spelling: string; letters: string[] }[] = [{ spelling: "", letters: [] }];
  for (const ch of expected) {
    const alts = lang.letters[ch];
    out = out.flatMap((p) => [
      { spelling: p.spelling + ch, letters: p.letters },
      ...(alts ?? []).map((a) => ({ spelling: p.spelling + a, letters: [...p.letters, ch] })),
    ]);
    if (out.length > 256) out = out.slice(0, 256); // long words with many special letters: enough variants
  }
  return out.filter((v) => v.letters.length > 0);
}

/**
 * Edit distance where swapping two neighbouring letters is one edit (optimal string alignment), so "bøgre" is one
 * slip from "bøger". Works on code points, stopping early above `max`.
 */
export function distance(x: string, y: string, max: number): number {
  const a = [...x], b = [...y];
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2]! + 1);
      cur[j] = d;
      best = Math.min(best, d);
    }
    if (best > max) return max + 1;
    before = prev;
    prev = cur;
  }
  return prev[b.length]!;
}

/**
 * Judge `input` against the accepted answers (the first is the one shown). "Almost" is only granted when the
 * keyboard-less spelling isn't itself one of `otherWords` (bager is a word, so it isn't an almost-bæger).
 */
export function judge(input: string, accepted: readonly string[], lang: LanguageProfile, otherWords: ReadonlySet<string> = new Set()): Verdict {
  const got = normalize(input);
  const expected = accepted[0]!;
  const targets = accepted.map(normalize);
  if (targets.includes(got)) return { ok: true, how: "exact", expected, got };
  if (!otherWords.has(got)) {
    for (const t of targets) {
      const hit = keyboardless(t, lang).find((v) => v.spelling === got);
      if (hit) return { ok: true, how: "almost", expected, got, letters: [...new Set(hit.letters)] };
    }
  }
  if ([...got].length >= 5 && targets.some((t) => distance(got, t, 1) <= 1)) return { ok: false, how: "typo", expected, got };
  return { ok: false, how: "wrong", expected, got };
}
