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
- **Harakat** (`genhar.py`: 99 words put in place of the same word with another last vowel): 2.5.1 tells 29, 3.1.0 tells 68 with false ones; by `clearLahn` (llr ≥ 8, edit ≤ 0.26) 46, with 5 false in two hours of right reading. A threshold on `confidence` does not work: at 0.93 one of the 99 is left.
- **Taken back after the verifier agreed**: with real learners the reading had always gone back for the word (16 of 16); in the planted recordings where it had only gone on, the word had been left out (30 of 30). So a stop is not undone by it.

Showing the `uncertain` ones by the verifier's likelihood ratio looked good on clean sound and failed on phone sound (35 false) and on real learners: not to be used.

Real learners: `nurlingo/quran-recitation-events` (CC BY 4.0), `unpack.py`. The recordings are not in this repository.
