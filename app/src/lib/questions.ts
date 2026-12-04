// The citizenship question bank, bundled (assets/data/questions.v1.json, built by scripts/data/questions.ts).
import { questionKey, type ExamQuestion } from "@dansk/core";
import raw from "../../../assets/data/questions.v1.json";

export type QLang = "da" | "en";
export interface Side { q: string; options: string[]; answer: number; why: string }
export interface Question extends ExamQuestion { id: number; cat: string; type: string; da: Side; en: Side }

interface Raw { categories: Record<string, { da: string; en: string }>; questions: { id: number; cat: string; type: string; da: Side; en: Side }[] }
const data = raw as Raw;

export const QUESTIONS: readonly Question[] = data.questions.map((q) => ({ ...q, k: questionKey(q.id), values: q.type === "val" }));
export const BY_KEY: ReadonlyMap<string, Question> = new Map(QUESTIONS.map((q) => [q.k, q]));
export const CATEGORIES = data.categories;
export const CATEGORY_ORDER = Object.keys(CATEGORIES);

/**
 * The order new questions are introduced in: one category after another, round-robin, so the first days already
 * touch every part of the test instead of 60 history questions in a row.
 */
export const NEW_ORDER: readonly string[] = (() => {
  const lists = CATEGORY_ORDER.map((c) => QUESTIONS.filter((q) => q.cat === c).map((q) => q.k));
  const out: string[] = [];
  for (let i = 0; out.length < QUESTIONS.length; i++) for (const l of lists) if (i < l.length) out.push(l[i]!);
  return out;
})();

export const categoryName = (cat: string, lang: QLang) => CATEGORIES[cat]?.[lang] ?? cat;
