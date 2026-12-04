# DANSK

Practice for the Danish citizenship test (Indfødsretsprøven), and — new in 3.0 — the Danish language itself, one sentence at a time. Offline-first, web and Android, built with Expo.

> **Status: rebuild in progress.** Version 3.0 is being built on the `rebuild` branch, step by step, each step its own pull request with green CI. The 2.x app that people use today lives unchanged in [`legacy/`](legacy/) and on [dansk.lenagibson.eu](https://dansk.lenagibson.eu) until the new one reaches parity. Nobody's progress is reset: the old spaced-repetition state is carried over (see [Migration](#migration)).

## What 3.0 is

- **Indfødsretsprøven**: the citizenship questions, scheduled with FSRS instead of SM-2, plus exam simulation.
- **Sprog**: Danish in context. You see a real sentence with one word missing and pick or type it. FSRS schedules the *word*, not the sentence, so the next review shows it in a different sentence. Typed answers are forgiving where it's fair: case and punctuation never matter, `boeger` or `boger` for *bøger* counts as "almost" (right, shown with the proper spelling), one slipped or swapped letter in a longer word is a typo (shown, and the word comes back).
- **One history**: every answer is an event in an append-only log; cards, streaks and statistics are derived from it. Study days roll over at 04:00, so a late session still counts for the day you started it.
- **Offline-first, sync optional**: everything works without an account or a connection; signing in syncs the log.

## How it's built

```
packages/core     Language-agnostic study engine (TypeScript, no UI): event log, FSRS cards,
                  sessions, 04:00 study days, answer judging, streaks and statistics, SM-2 migration,
                  the exam rules and pass chance
app/              The Expo app (web and Android): home, today's session, mock exam, questions,
                  statistics, the language mode, settings, sources and thanks; local storage and the
                  one-time import of the 2.x data
assets/data/      The question bank and the language decks as versioned JSON, built by scripts/data
data/sources/     Snapshots of the language sources the decks are built from (scripts/data/lang/fetch.ts)
legacy/           The 2.x app (MIT), untouched until 3.0 replaces it
docs/DECISIONS.md Why things are the way they are
```

The core knows nothing about Danish beyond a small language profile (which letters people type another way without a Danish keyboard), so another language is a new profile and a new data set, not a new engine.

## Development

Node 22 (see `.nvmrc`).

```bash
npm ci
npm test          # Vitest, including property tests (fast-check)
npm run typecheck
npm run lint
npm run audit     # high/critical advisories fail, unless accepted with a reason and an expiry
npm run web       # the app in a browser
```

Language decks: `npm run data:fetch -- da` takes a fresh snapshot of the sources (Tatoeba, Wiktionary, a treebank, a frequency list) and tags every sentence with spaCy (only when the data should be refreshed; needs Python, see `scripts/data/lang/requirements.txt`), and `npm run data:deck -- da` builds `assets/data/da.v1.json` from the snapshot. A new language is an entry in `scripts/data/lang/config.ts` and a profile in the core.

CI runs all of these on every push, plus web and Android bundles, a check that the question data and the decks are exactly what their scripts build, and a REUSE licence check. Dependencies are pinned exactly; routine updates wait two weeks, security fixes don't; install scripts are disabled (`.npmrc`).

## Migration

The 2.x app stored each question's SM-2 state (repetitions, ease, interval, due date). 3.0 turns each into a one-off `sm2-seed` event: the card keeps its due date, its interval becomes FSRS stability and its ease becomes difficulty, and its answer counts are kept. Seed events have deterministic ids, so running the migration twice, or on two devices, adds nothing. Real FSRS reviews always win over a seed. The old history comes along too, as answers that count for streaks and statistics but not twice for the cards. On Android this happens on first start, from the old app's database on the phone (read only); on the web the history comes from the old site's local storage and the progress from Supabase when you sign in. The old tables stay in place until the move is verified.

## Security

See [SECURITY.md](SECURITY.md). No secrets in the repository; the Supabase anon key is public by design and access is enforced by Row Level Security. The service-role key is never used.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Licence

DANSK 3.0 is free software under the [GNU General Public Licence v3.0 only](LICENSE). The 2.x code in `legacy/` remains under the [MIT Licence](LICENSES/MIT.txt) it was released under. Per-file licensing is machine-readable in [REUSE.toml](REUSE.toml).
