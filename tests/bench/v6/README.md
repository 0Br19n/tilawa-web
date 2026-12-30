# Engine 3.1.0 (v6) against 2.5.1 (v3 lite), measured 2026-12-30

Both engines alone in Node, free recitation, `confirm: next-word`. Nothing here is part of the app.

`early.patch` (the first try; the app's own is `source/web/scripts/early.mjs`) (over `@tilawa/core` 3.1.0, `dist/runtime/v6-session.js`): the engine runs its own acoustic verifier only when an error is confirmed, which for a passed-over word is the end of the ayah. The patch runs it half a second after the suspicion and sends the answer as an event of type `early` (`state: "keep"` when the engine's own gate confirms). An answer that comes after the engine took the suspicion back is to be dropped (`fixearly.py`).

| | 2.5.1 | 3.1.0 as it is | 3.1.0 + early check |
|---|---|---|---|
| planted, clean sound (565 mistakes, 11,270 right words) | 71.9%, 6 false | 66.2%, 3 false | 77.7%, 11 false |
| planted, phone in a room (185, 4,558) | 55.1%, 6 false | 60.0%, 0 false | 76.2%, 2 false |
| planted, declared ayah (185) | 75.1%, 5 false | 62.2%, 0 false | 75.1%, 2 false |
| real learners (162 recordings, 236 min): marks, and those nobody else backs | 46, 6 | 40, 3 | 60, 4 |
| annotated events reached there (of 223; annotated from a transcript, not by ear) | 31 | 32 | 45 |
| said after the word (median, clean sound) | 20.7 s | 21.6 s | 1.6 s |
| ayahs passed over, place followed (1 / 3 / 5 ayahs) | 36/36, 30/36, 18/22 | the same | the same |
| vowels (`short_vowel`, `long_vowel`, `makharij`) on 24 right recordings | 0 false (its own classes, 31 planted-set recordings) | 9 false | 9 false |

## Afterwards, for the trial (7.68)

- **A word left out stops the reader, so the verifier's word is taken only when nothing in it is weak** (`sureOmit` in `src/gate.ts`: confidence ≥ 0.85, llr ≥ 20, p ≥ 0.35). In the app the early check had stopped two right readings of six (مريم ٦، الكهف ٢). Over 255 minutes of right reading (`good`, four phases of the engine's frames): 5 false without the rule, 0 with it. Planted: 77.7 → 75.8% on clean sound, 76.2 → 75.1% as a phone hears. Real learners: the same 46 events reached.
- **Harakat** (`genhar.py`: 99 words put in place of the same word with another last vowel): 2.5.1 tells 29, 3.1.0 tells 68 with false ones; by `clearLahn` (llr ≥ 8, edit ≤ 0.26) 46, with 5 false in two hours of right reading. From 7.70 the two must also have as many sounds (`swapped`): the 46 all have, and five of the seven false ones have not. A threshold on `confidence` does not work: at 0.93 one of the 99 is left.
- **Taken back after the verifier agreed**: with real learners the reading had always gone back for the word (16 of 16); in the planted recordings where it had only gone on, the word had been left out (30 of 30). So a stop is not undone by it.

## The app's own ear (7.69)

The owner tried 7.68: mistakes noticed late, after he had gone on, and many not at all, forgotten ayahs above all. On the recordings the engine hears what is said well enough; what is slow is its place. It holds to the ayah it expects, and gives it up only after some words of the next do not fit. So the app now reads the same hearing itself (`source/web/src/trail.ts`: the engine's five likeliest sounds for each 40 ms, laid against 400 words around the place; `ear.ts`: what it means for the reader). It costs about a hundredth of the engine's own time.

The app's own measure of how far behind the voice the engine is was wrong until 7.69: sound sent while the engine was at work had not reached its thread, and was not counted. It is counted from the screen's side now, and the trial says it after each take («تأخر السماع»).

`post.mjs` keeps the engine's hearing of a recording (`.pf`), so the ear is tried in minutes; `ee.mjs` runs it as the app does, with the engine's places from `run.mjs`; `stop.py`, `union.py` compare. `fast.py` makes the same recordings read 1.6 and 2.1 times as fast.

When the follow would stop, in seconds after the reader has gone on (median / nine in ten / most):

| ayahs passed over | 7.68 | the ear | both, as in 7.69 |
|---|---|---|---|
| one (36) | 36: 1.9 / 3.0 / 5.2 | 34: 2.0 / 3.7 / 4.1 | 36: 1.7 / 2.8 / 4.1 |
| three (36) | 36: 5.6 / 9.7 / 14.3 | 36: 1.6 / 3.2 / 4.7 | 36: 1.6 / 3.1 / 4.5 |
| five (22) | 22: 4.9 / 7.3 / 14.8 | 22: 1.9 / 3.8 / 5.8 | 22: 1.9 / 3.6 / 5.6 |
| three, read 1.6 times as fast (24) | 24: 3.3 / 4.7 / 5.4 | 24: 1.2 / 1.5 / 3.1 | 24: 1.2 / 1.5 / 1.7 |

(In the app 7.68 did worse than this column: its own rules for a move asked for more.)

| planted mistakes in words | 7.68 | the ear | both |
|---|---|---|---|
| clean sound (565) | 75.8%, median 1.8 s, nine in ten 5.2 | 58.6%, 1.0, 3.0 | 82.8%, 1.1, 3.2 |
| as a phone hears (185) | 75.1%, 1.8, 4.0 | 48.6%, 1.0, 2.8 | 81.6%, 1.2, 3.0 |

Told wrongly by the ear: in 17 hours of recordings (some of them the same passage with other ayahs left out), right but for what was planted, six places, four of them in one master's readings, whose voice the engine hears badly. With real learners (`ereal.mjs`, 162 recordings, 236 minutes): 41 told; 35 are in the annotations, and the other 6, listened to sound by sound in what the engine heard, are words the learner did leave out or say in another order.

- **A spell in which the engine makes nothing out** (two or three seconds of a voice, no sound) looks like words left out. Where it is long enough for them (60 ms a sound, 0.8 s at least) nothing is said (`unheard`), and the engine's own «skipped» there is not taken either.
- **Read fast, the engine misses short words.** Above 8 sounds a second a few words left out must be clearer; above 12 they are not told, ayahs still are. At 2.1 times the speed, without that: 52 wrong in two hours; with it 14 (all in stretched recordings; no one read so fast in them).
- **Lost, the search finds itself a place anywhere**: a gap counts only after three words followed up to it.
- **Words read already** (he went back over some, and on from where he had reached) are no gap.

## Speed (7.71)

`tests/speed.mjs` runs the app's own worker in the browser through a minute of sound, one thread as in Android's WebView (times real time on the machine the tests run on; a phone is some three to four times slower):

| | |
|---|---|
| 7.70, harakat asked about for every word | 3.1–3.6 |
| 7.70, harakat off | 5.5–7.3 |
| 7.71 | 5.1–5.2 |
| 7.67 on engine 2.5.1 | 5.0–6.3 |

So 7.70 was below real time on a phone four times slower. The sound sent four times as fast as it was said (`LIVE=4`), a minute and a half of it: how far behind the engine was, median / nine in ten / most: 7.70 4.5 / 6.0 / 7.8 s and growing, 7.71 0.3 / 1.5 / 2.2 s.

A word is asked about when the listener's likelihood ratio for something other than a lawful form of it is over 0.001 (`streamLlr`): 46 of the 46 harakat told, one of the two false ones, for 102 words of 233. Over 3 and over 5, three and six of the 46 are lost. The planted mistakes in words are as they were (115 of 185 by the engine's own end, 1 false).

How loud the recording is changes nothing: 12, 24 and 36 dB quieter, the same is heard.

Showing the `uncertain` ones by the verifier's likelihood ratio looked good on clean sound and failed on phone sound (35 false) and on real learners: not to be used.

Real learners: `nurlingo/quran-recitation-events` (CC BY 4.0), `unpack.py`. The recordings are not in this repository.
