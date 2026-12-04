// Builds assets/data/questions.v1.json from the 2.x app's bundled question bank (legacy/src/questions.js), checking
// every question on the way: unique ids, a known category, four distinct options, the answer in range, and the same
// answer position in both languages. Run: npm run data:questions. CI checks the output is up to date.
import { writeFileSync } from "node:fs";

type Side = [string, string[], number, string];
interface Legacy { id: number; cat: string; type: string; en: Side; da: Side }

const root = new URL("../../", import.meta.url);
// A plain data module (ES exports), our own file.
const mod = (await import(new URL("legacy/src/questions.js", root).href)) as {
  Q: Legacy[]; CAT_EN: Record<string, string>; CAT_DA: Record<string, string>;
};

const problems: string[] = [];
const seen = new Set<number>();
const side = ([q, options, answer, why]: Side) => ({ q: q.trim(), options: options.map((o) => o.trim()), answer, why: why.trim() });

const questions = mod.Q.map((x) => {
  if (seen.has(x.id)) problems.push(`duplicate id ${x.id}`);
  seen.add(x.id);
  if (!(x.cat in mod.CAT_EN)) problems.push(`${x.id}: unknown category ${x.cat}`);
  for (const [lang, s] of [["en", x.en], ["da", x.da]] as const) {
    const [q, options, answer, why] = s;
    if (!q || !why) problems.push(`${x.id}/${lang}: empty question or explanation`);
    if (options.length !== 4 || new Set(options).size !== 4) problems.push(`${x.id}/${lang}: needs four distinct options`);
    if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) problems.push(`${x.id}/${lang}: answer out of range`);
  }
  if (x.en[2] !== x.da[2]) problems.push(`${x.id}: the answer is in a different position in English and Danish`);
  return { id: x.id, cat: x.cat, type: x.type, da: side(x.da), en: side(x.en) };
}).sort((a, b) => a.id - b.id);

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}

const categories = Object.fromEntries(Object.keys(mod.CAT_EN).map((k) => [k, { da: mod.CAT_DA[k], en: mod.CAT_EN[k] }]));
const out = JSON.stringify({ version: 1, source: "DANSK 2.x bundled question bank", categories, questions }, null, 1) + "\n";
writeFileSync(new URL("assets/data/questions.v1.json", root), out);
console.log(`questions: ${questions.length} in ${Object.keys(categories).length} categories`);
