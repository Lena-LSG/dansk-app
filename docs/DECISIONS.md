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

2.x kept only each card's current SM-2 state, so the history can't be replayed. Each card becomes one `sm2-seed` event with id `sm2:<question>` (ids are unique per user; the server keys rows by user, so the phone's old database and the old Supabase rows give the same ids and dedupe): stability ≈ the current interval, difficulty from the ease factor (2.5 ≈ 5 on FSRS's scale, lower ease = harder), due date kept (an overdue card is due now). Deterministic ids make the migration idempotent. A real FSRS review always wins over a seed. Seeded cards are never counted as "new today". The old tables stay until the move is verified.

## Licence

New code is GPL-3.0-only, like Kanjiskole. The 2.x code in `legacy/` stays under MIT, as released, including an outside contribution; MIT code may be combined with GPL code.

## Dependencies

Pinned exactly, free licences only, install scripts off. Routine updates wait two weeks (Dependabot cooldown), because hijacked releases are usually caught and pulled within days. Security fixes don't wait: a known hole is a bigger risk than a fresh release, so a fix is taken at once, after checking that it comes from the usual publisher and repository and that its diff is the advertised fix. Where there is a real choice of vendor, prefer European over American or Chinese ones, and avoid British brands. Supabase stays. `npm run audit` fails on high/critical advisories unless one is accepted with a reason and an expiry date, so an exception can't be forgotten.

## Old history comes along

The old app's history (each answer of each session, with the session time) becomes `review` events marked `practice` and `imported`. They count for streaks and statistics, so those go back as far as before; replay leaves cards alone for them, because the SM-2 seed already carries those answers in its counters. Ids are `legacy:<session time>:<position>`, so importing twice adds nothing.

## Exam and pass chance

The simulation follows the real test: 45 questions in 45 minutes, 5 of them about values; passing needs 36 right overall and 4 of the 5 values questions. Exam answers are `practice`: they count for statistics, not for the schedule. The pass chance on the home screen is computed, not guessed: each question's chance of being remembered now (FSRS retrievability; 25 % for one never seen, the odds of guessing among four), and the exact chance of meeting both pass rules over the random draw of questions (each question with its own chance, drawn without replacement), not an average per kind.

## Repeats within a session: once for facts, steps for words

Citizenship questions are multiple choice with fixed options. Asking one again a few cards after a right answer (a learning step) tests what was on screen a minute ago, not memory, and in use it read as "the same question again". So the test track has no learning step: a right answer leaves until FSRS brings it back, and a miss comes back once, five to nine cards later, then waits for its next day. Words keep the learning step: each showing is a different sentence and can be typed, so a second look is real practice. Both are `Pace` in the core (`"once"`, `"steps"`).

The pass chance is shown with its working: the expected score on a random exam, the pass mark, how unseen questions count (a guess among four) and that the chance is an exact sum over all possible exams. A bare percentage that moves for no visible reason isn't something to trust.

## Design

Dannebrog red on warm ivory, warm near-black in the dark, following the system unless chosen. Manrope for the interface, Fraunces for questions and explanations, both bundled on every platform (no font CDN). Home: a red band with the day's work and one button; streak and pass chance; the tracks. A floating tab bar with the exam as its own red button. Right and wrong always carry an icon and a label, not only a colour. Signed off on the canvas in December 2026.

## "Sidder" means learned

A question counts as known ("sidder") once FSRS gives it 21 days of stability or more; answered right once is "i gang" (started). Calling a question known after one right answer would make the progress bar flatter the work.

## Local data

The 3.0 app stores its log in a new file (`dansk3.db` on Android, IndexedDB `dansk3` on the web), versioned with additive-only migrations like Kanjiskole. The 2.x app's `dansk.db` is only ever read, by the one-time import, so a failed import leaves it intact and can run again.

## Answer order

The options of a question are shuffled every time it is shown, so a position can't be learned instead of the answer.

## The web switch waits for sync

On the web, 2.x progress lives only in Supabase. The one-time local import there carries the history only; the progress comes over when you sign in, from the sync step, which seeds cards independently of the local import (same deterministic ids, so it is idempotent). So `dansk.lenagibson.eu` moves to 3.0 only once sync has shipped: before that, a web learner would start with every card new.

## The language deck: where the words and sentences come from

A deck is static JSON built offline, never fetched or generated in the app. Four sources, each for what it does best:

- **Tatoeba** (CC BY 2.0 FR): the sentences, with an English translation each. Every sentence keeps its Tatoeba id and author, as the licence asks, and the app credits them.
- **FrequencyWords** (OpenSubtitles 2018, CC BY-SA 4.0): the order words are taught in. Subtitles are everyday spoken language, closer to what a learner hears than newspaper text. The licence was checked: MIT for the code, CC BY-SA 4.0 for the lists.
- **Wiktionary**, via kaikki.org's extract (CC BY-SA 4.0): which lemma each form belongs to (*bøger* → *bog*, *deltog* → *deltage*), its grammatical form, part of speech and an English gloss. The Danish treebank alone only knows about 80 % of the 3,000 most common forms; Wiktionary knows nearly all of them.
- **The Danish Dependency Treebank** (Universal Dependencies, CC BY-SA 4.0): which reading an ambiguous form usually has in real text (*er* is *være*, not one of the dozens of verbs whose perfect tense Wiktionary lists with *er*).

The deck as a whole is CC BY-SA 4.0 (share-alike from three of the sources), with Tatoeba's sentences under their own CC BY 2.0 FR. That is data, separate from the GPL code, and CC BY-SA 4.0 is one-way compatible with GPLv3 anyway. kaikki.org is a Finnish project; Tatoeba is French; the treebank is Danish.

Choices in the build:

- Words are ranked by lemma, summing all their forms, so *være* is first and not *er*. Names, symbols and words Wiktionary only knows as vulgar are left out.
- Each word gets up to five sentences that contain it exactly once, preferring sentences whose other words are no harder than it, then short ones, and never two that differ by one word. A word needs at least two sentences to be taught, so a review can always show a different sentence from the last one.
- Multiple-choice wrong options share the answer's part of speech and grammatical form (a past tense against past tenses, a definite noun against definite nouns), close in frequency. Otherwise the grammar would give the answer away. They can still occasionally fit the sentence too; the English translation shown with the sentence decides.

The sources are snapshotted into `data/sources/<lang>/`, trimmed to what the build reads (2.7 MB for Danish), with where each came from, when, its licence and checksum in `SOURCES.json`. Tatoeba's exports change every week and aren't archived, so without the snapshot the build couldn't be reproduced. With it the build is deterministic and CI rebuilds the deck and compares, byte for byte.

## Tagging: which word a form is in each sentence

A form can be more than one word: "mine" is "my" (plural) in "De var mine" and a landmine in "Det er en mine". The first deck gave every form to whichever lemma was most common for that spelling (14 to 3 in the treebank), so the mine became a cloze for "min". Now every sentence is tagged once, when the sources are fetched, by spaCy's Danish model (`da_core_news_md`, trained on the Danish Dependency Treebank, CC BY-SA 4.0), and the build trusts the tag: a word is the Wiktionary reading whose part of speech and lemma agree with it; a form that could be several words and agrees with none is left out of that sentence. The tags are a snapshot (`data/sources/<lang>/tagged.tsv.gz`), so building the deck and CI need no Python; only `npm run data:fetch` does (`scripts/data/lang/requirements.txt`, pinned with the model's hash).

Two corrections the tags needed: the model leaves capitalised words unlemmatised ("Mine", DET), so part of speech decides before lemma; and it calls unknown lowercase words names ("Tom er kosmonaut"), so a name must also be written with a capital. Names now count like a fairly common word when choosing sentences, so a word's first sentences are "Det er mig", not "Sami er DJ'en".

## Where the vocabulary goes next (3.1)

2,500 words is not fluency (coverage research puts comfortable listening at 6–7k word families and free reading at 8–9k), and Tatoeba runs out at about 3,700 Danish words with two usable sentences. Checked sources, all free:

- **DanNet** (CC BY-SA 4.0): Danish definitions, a semantic type per sense (themes), links to the English WordNet (CC BY 4.0) for English per sense.
- **COR**, via DanNet's integration (CC0): official lemma ids and inflections.
- **Danish Dynaword**: openly licensed Danish text; only the clean modern parts (TV2 news, Folketinget, a forum, conversation, Wikipedia) as Danish-only sentences from B1 up.
- **DSL's lemma frequency list** (30,000 lemmas, 880 million words, 1983–2016) is the best ranking, under DSL's open licence, which allows redistribution but not "a dictionary or a product competing with DSL's products"; asked DSL before using it. Until then, frequencies come from Dynaword, and the ranking is one swappable input.
- Not used: OpenSubtitles text (rights unclear despite a CC0 label), Den Danske Begrebsordbog (academic access only), COR.SEM's DDO part (CC BY-NC-ND). No open CEFR list for Danish exists, so levels will be frequency bands, labelled approximate.

## The language mode

- **A daily target in answers, not a cap.** Every due word comes up, however many. New words fill the rest of the target (30 answers by default), at about two answers each (the first and the learning-step check). Past the target, "10 more new words" is always one tap away. Nothing stops you; the target only says when the day counts as done.
- **First sight is multiple choice.** In typed mode a word never answered before is still four options: typing an unknown word is guessing, not recall. Once it has been shown, right or wrong, it is typed, retries included.
- **What counts as right when typing.** *Almost* (æ typed as ae, å as aa) is right and shows the spelling; a typo (one slipped letter in a longer word) is wrong, so the word comes back. Spelling is part of knowing a word. The list of the deck's own word forms keeps *bager* from being an almost-*bæger*.
- **A different sentence each time.** The sentence is chosen when the word comes up, never the one it was last reviewed in, and recorded with the answer (`context`).
- **Credit where it is shown.** After each answer the sentence's Tatoeba number, author and translator are shown and link to the sentence. *Kilder og tak* in the settings lists every source with its licence, read from the deck itself so it can't drift from the data.
- **One streak on the home screen, one per mode.** The home streak counts any study, test or language: the habit is the point. The language screen and the end of each session show that mode's own streak.
