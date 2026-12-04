# Decisions

Why DANSK 3.0 is built the way it is. Newest last; a decision is replaced by a later entry, not edited away.

## One codebase, Expo, a separate core

The 2.x app existed twice: a single-file web page and an Expo app, each with its own copy of SM-2. 3.0 is one Expo app for web and Android on top of `packages/core`, a TypeScript package with no UI and no platform code. Everything that decides what you study, and whether an answer is right, lives in the core and is tested there. The layout follows Kanjiskole, which proved it.

## An append-only event log, not stored card state

Every answer is an event (`review`), with a client-generated id. Cards are derived by replaying the log through FSRS. Consequences:

- Sync is a union of logs by id. Two devices never conflict, and nothing is double-counted.
- A different scheduler, new FSRS weights or a fixed bug is a replay away, without losing history.
- Replay must be deterministic: events sort by time then id, and FSRS fuzz is seeded from the card and the review time.
- Events a version can't use (damaged, or written by a newer version) are skipped, never fatal, and stay stored.

## Card keys carry the mode and language

`q:<id>` for a citizenship question, `w:<lang>:<lemma>` for a word. A new language is a new prefix; streaks, targets and statistics filter by key, so they work per mode, per language, and in total from the same log.

## FSRS schedules the word, not the sentence

In the language mode the card is the lemma. Each review records the sentence it was shown in (`context`), and the next review picks a different one, so you learn the word, not one sentence's shape.

## 04:00 study days

A study day runs from 04:00 to 04:00 local time. A session at 01:30 counts for the day it started; a card due at 03:00 is due "tonight". (2.x used the UTC date, which broke streaks for anyone studying late in Copenhagen.)

## Judging typed answers

Case, surrounding whitespace and punctuation never matter. A language profile lists letters people type another way without the right keyboard (Danish æ → ae, ø → oe or o, å → aa or a). An answer that matches only that way is **almost**: it counts as right and shows the proper spelling, unless the keyboard-less spelling is itself another word (*bager* is not an almost-*bæger*). One wrong, missing, extra or swapped letter in a word of five letters or more is a **typo**: shown, counted wrong, so the word comes back. Short words get no slack, because one letter there is often a different word.

## SM-2 → FSRS without losing anyone's progress

2.x kept only each card's current SM-2 state, so the history can't be replayed. Each card becomes one `sm2-seed` event with id `sm2:<user>:<question>`: stability ≈ the current interval, difficulty from the ease factor (2.5 ≈ 5 on FSRS's scale, lower ease = harder), due date kept (an overdue card is due now). Deterministic ids make the migration idempotent. A real FSRS review always wins over a seed. Seeded cards are never counted as "new today". The old tables stay until the move is verified.

## Licence

New code is GPL-3.0-only, like Kanjiskole. The 2.x code in `legacy/` stays under MIT, as released, including an outside contribution; MIT code may be combined with GPL code.

## Dependencies

Pinned exactly, free licences only, install scripts off. Routine updates wait two weeks (Dependabot cooldown), because hijacked releases are usually caught and pulled within days. Security fixes don't wait: a known hole is a bigger risk than a fresh release, so a fix is taken at once, after checking that it comes from the usual publisher and repository and that its diff is the advertised fix. Where there is a real choice of vendor, prefer European over American or Chinese ones, and avoid British brands. Supabase stays. `npm run audit` fails on high/critical advisories unless one is accepted with a reason and an expiry date, so an exception can't be forgotten.
