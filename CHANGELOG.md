# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html) on a best-effort basis.

## [Unreleased]

### Added

- 3.0 rebuild, step 1: an npm-workspaces monorepo with `@dansk/core`, a language-agnostic study engine in TypeScript: an append-only event log, FSRS card state derived by replay, session building (shuffled reviews, new cards spread among them, a learning-step second check), a 04:00 study-day rollover, answer judging with language profiles (Danish æ/ø/å typed as ae/oe/aa as "almost"; one slipped or swapped letter as a typo), streaks and statistics per mode and in total, and SM-2 → FSRS migration with deterministic, idempotent seed events.
- Tests (Vitest with fast-check property tests), type-aware ESLint, a dependency audit with expiring exceptions, and CI on every push with SHA-pinned actions and a REUSE licence check. Dependabot with a two-week cooldown for routine updates; security fixes are taken at once.
- `docs/DECISIONS.md`.
- 3.0 rebuild, step 2: the app (Expo, web and Android) in the new Dannebrog design, light and dark: home with today's work, streak and pass chance; today's session (due questions shuffled, new ones spread among them, answer order shuffled every time, the explanation after every answer); a mock exam like the real test (45 questions incl. 5 on values, 45 minutes, results with every mistake explained); the question bank by category; statistics; settings (name, app and question language, appearance, new per day, memory target). Keyboard shortcuts on the web.
- One-time import of the 2.x data on the device: SM-2 progress becomes FSRS cards (Android), and the old history becomes answers that keep streaks and statistics going (Android and web). Read only and idempotent.
- The question bank as versioned JSON (`assets/data/questions.v1.json`), built and validated by `scripts/data/questions.ts`.
- Exam rules and an exact pass chance in the core.
- 3.0 rebuild, step 4: the language mode ("Sprog"). Sentences with a gap and their English translation; pick from four or type the word (with æ ø å buttons; ae/aa count as "almost"). Due words always, new words to fill a daily target (30 answers by default, adjustable), more on request. After each answer the word's lemma and meaning and the sentence's Tatoeba credit, linked. Its own streak and progress; the home screen counts both tracks. "Kilder og tak": every data source and licence.
- 3.0 rebuild, step 3: the Danish deck for the language mode (`assets/data/da.v1.json`): the 2,500 most common Danish words (by lemma), each with up to five Tatoeba sentences and their English translations, every sentence kept with its Tatoeba id and author. Built by a language-agnostic pipeline (`scripts/data/lang`): `npm run data:fetch -- da` snapshots the sources into `data/sources/da/`, `npm run data:deck -- da` builds the deck from the snapshot, deterministically (CI rebuilds and compares). Sources: Tatoeba (CC BY 2.0 FR), Wiktionary via kaikki.org, the Danish Dependency Treebank (Universal Dependencies) and FrequencyWords (all CC BY-SA 4.0).
- Android preview builds with EAS (a separate "DANSK (prøve)" app next to 2.x).
- Spørgsmål shows the language deck too: every word in groups of a hundred, with its meaning and all its sentences (English and Tatoeba credit).
- Statistics per track (all, the citizenship test, the language), and the pass chance explained: the expected score on a random exam, what it takes to pass, how unseen questions count and how it is worked out. The home screen's pass chance links there.

- Repository governance documentation: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `ARCHITECTURE.md`, `LICENSE`, and GitHub issue/pull request templates.
- Tappable history entries with a per-question detail view of past quiz attempts.

### Fixed

- Language deck: a word form is now the word it is in each sentence, decided by a part-of-speech tagger, so "Det er en mine" is no longer a sentence for "min". Words get plainer first sentences ("Det er mig" rather than ones full of names).
- The citizenship session no longer asks a question again after a right answer; a missed question comes back once, five to nine cards later. (Words keep their learning step.)
- The Eksamen button was cut off on narrow phones.
- Weak Spots now uses each question's spaced-repetition due date instead of its lifetime wrong-answer count, so a question drops off the list once it has actually been rescheduled, rather than staying flagged indefinitely.
- Session persistence: the Supabase client now uses an AsyncStorage-backed session store, so signing in survives an app restart instead of silently falling back to an anonymous session.
- Supabase keepalive workflow: switched from querying the `streaks` table (which correctly denies the `anon` role access) to a dedicated, empty `_keepalive` table created for this purpose, so the health check no longer requires widening access to real user data.
- Several instances of an emoji and adjacent text sharing a single `Text` node, which could cause the text portion to fail to render on some devices; each is now a separate sibling element.
- Home screen header layout, to remove unintended empty space above the title.
- Results screen confetti emoji and share button text alignment.

### Changed

- Licence: new code is GPL-3.0-only. The 2.x app moved, unchanged, to `legacy/` and stays MIT.

- Supabase client configuration moved to environment variables (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`); see `.env.example`.
- Mock Test and Exam Simulator mode descriptions now state explicitly which is untimed with explanations and which is timed without, to reduce ambiguity between the two.

## [2.0.0] - 2026-09-11

### Added

- Offline-first local cache: questions, progress and history are stored in SQLite via `expo-sqlite` and synced to Supabase through a deduplicated, idempotent sync queue, so the app is fully usable without a network connection.
- Email/password authentication, including upgrading an anonymous session to a registered account without losing local progress, matching the pattern already used by the companion web app.
- Supabase-backed question bank, replacing the previous bundled-only question set (the bundled set is retained as an offline cold-start fallback).

### Security

- Upgraded from Expo SDK 56 to SDK 57 (React Native 0.86), and applied targeted `npm` dependency overrides, closing all dependency vulnerabilities reported by `npm audit`.

### Fixed

- Category filter no longer resets incorrectly relative to the saved language preference on load.

## [1.0.0] - 2026-05-14

### Added

- Initial Supabase integration and a local SQLite schema skeleton.

### Changed

- Dependency updates addressing Dependabot alerts for `postcss` and `shell-quote`.

## [0.1.0] - 2026-04-07

### Added

- First working build, on Expo SDK 53 / React Native 0.79.2, with local progress tracking via AsyncStorage, the spaced-repetition weak-spot quiz mode, and the full question bank.
