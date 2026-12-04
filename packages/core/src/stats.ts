// Statistics over the log, for any mode or language (pass `include` to narrow it). Exam practice is counted as
// activity but, like in the schedule, not as reviews of what is known.
import { addStudyDays, DEFAULT_ROLLOVER, studyDay } from "./day.ts";
import type { ReviewEvent, StudyEvent } from "./events.ts";

const answers = (events: readonly StudyEvent[], include: (k: string) => boolean) =>
  events.filter((e): e is ReviewEvent => e.t === "review" && include(e.k));

/** Consecutive study days with at least one answer, ending today (or yesterday, if today is still empty). */
export function streak(events: readonly StudyEvent[], now: number, include: (k: string) => boolean = () => true, rolloverHour = DEFAULT_ROLLOVER): number {
  const days = new Set(answers(events, include).map((e) => studyDay(e.at, rolloverHour)));
  let n = 0;
  // Step by local study days, not 24 hours: around a DST change a day is 23 or 25 hours long.
  let t = now;
  if (!days.has(studyDay(t, rolloverHour))) t = addStudyDays(t, -1, rolloverHour);
  while (days.has(studyDay(t, rolloverHour))) { n++; t = addStudyDays(t, -1, rolloverHour); }
  return n;
}

/** Share of answers right on cards already seen before (first sightings excluded), since `since`. */
export function retention(events: readonly StudyEvent[], since = 0, include: (k: string) => boolean = () => true): number | null {
  const seen = new Set(events.filter((e) => e.t === "sm2-seed").map((e) => e.k));
  let n = 0, ok = 0;
  for (const e of [...answers(events, include)].sort((a, b) => a.at - b.at)) {
    if (seen.has(e.k) && e.at >= since && !e.practice) { n++; if (e.ok) ok++; }
    seen.add(e.k);
  }
  return n ? ok / n : null;
}

export interface DayStats { day: string; answers: number; correct: number; ms: number }

/** Answers per study day, oldest first, empty days left out. */
export function perDay(events: readonly StudyEvent[], include: (k: string) => boolean = () => true, rolloverHour = DEFAULT_ROLLOVER): DayStats[] {
  const days = new Map<string, DayStats>();
  for (const e of answers(events, include)) {
    const day = studyDay(e.at, rolloverHour);
    const d = days.get(day) ?? days.set(day, { day, answers: 0, correct: 0, ms: 0 }).get(day)!;
    d.answers++;
    if (e.ok) d.correct++;
    d.ms += Math.min(e.ms ?? 0, 120_000); // a phone left open on a card isn't two hours of study
  }
  return [...days.values()].sort((a, b) => a.day.localeCompare(b.day));
}
