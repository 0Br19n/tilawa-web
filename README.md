# تلاوة — Tilawa Hifz

> تطبيق مستقل مبني على محرك Tilawa، وليس تابعاً لصاحبه ولا نسخة رسمية منه.
> An independent app built on the Tilawa engine. It is not part of the Tilawa project, nor affiliated with or endorsed by its author.

تطبيق أندرويد لتسميع القرآن الكريم وحفظه، مبني على محرك **[Tilawa](https://github.com/yazinsai/tilawa)** للأستاذ yazinsai. التطبيق يتابع القارئ كلمة كلمة ويكشف أخطاء الحفظ بدون إنترنت، والمحرك والنماذج كلها من مشروع Tilawa الأصلي.

**Tilawa Hifz** is an Android Quran recitation and memorization app built on **[Tilawa](https://github.com/yazinsai/tilawa)** by yazinsai. It uses `@tilawa/core` 2.5 (engine and listener models, unmodified) to follow the reciter word by word offline and flag memorization mistakes. All credit for the recognition engine goes to the Tilawa project.

**Website, download and web version:** https://0br19n.github.io/tilawa-web/ (the web app is at `/app/`; it loads the Tilawa models from tilawa.dev).

**Current version: 7.64** · [Download the APK](https://github.com/0Br19n/tilawa-web/raw/downloads/tilawa.apk) (Android 8+) · [Open in the browser](https://0br19n.github.io/tilawa-web/app/)

| | | | |
|---|---|---|---|
| ![](shots/live.webp) | ![](shots/result.webp) | ![](shots/madina.webp) | ![](shots/full.webp) |
| Reciting with the page hidden | Result of a take | Madina mushaf | Full page on a tap |
| ![](shots/awrad.webp) | ![](shots/hifz.webp) | ![](shots/stop.webp) | ![](shots/khatm.webp) |
| الأوراد (daily plans) | Today's memorization wird | Stopped at a left-out word | Khatm wird |
| ![](shots/map.webp) | ![](shots/quiz.webp) | ![](shots/talqin.webp) | ![](shots/tajweed.webp) |
| Memorization map | Quiz without the mushaf | التلقين (repeat after the reciter) | Tajweed mushaf |

## What this app adds on top of the engine

- A swipeable 604-page mushaf that follows recitation, hides the text (veil) and reveals a word or ayah on request (الفتح), turns the page at its last word. A "recite without the mushaf" mode shows only the words read so far.
- Recitation rules of tasmee': a word left out, a forgotten ayah or a move to another place stops the follow at the word it waits for until it is read, and is one mistake (a reciter who reads on past a left-out word is followed, and the word stays marked); the place is changed only by closing the microphone and opening it again. A switch in the reading options follows the reciter anywhere instead.
- Printed-mushaf mode: the Madina mushaf (KFGQPC 1421, QPC V2 page fonts) and the colour-coded tajweed mushaf (V4), with word-level tracking kept.
- Mistakes: dismiss false positives, mark your own with a long press, a result sheet after each take (pages, ayahs, duration, mistakes) with a «راجع أخطاء اليوم» list of the day's mistakes, weak-spot heat that darkens with repeated mistakes and fades when read correctly. An omission the engine reports as still owed (`due`, Tilawa 2.1) is shown at once and taken down if it resolves.
- Reading: a tap on the page hides the bars so the page fills the screen; a long press on a word (or a tap on the ayah number) opens its ayah; in landscape the printed mushaf fills the width and scrolls. First-run instruction cards.
- Memorization plan (الجديد، الجوار، المراجعة): whole or half pages (half pages stop at an ayah end near the middle, a surah end or a quarter start, or a pause mark); from Al-Baqara forwards or from An-Nas backwards surah by surah (each surah from its first page); start from any surah or page; pages memorized before (none, all before the start, or some, in order or scattered) are skipped and reviewed; the far review is set as pages a day or as "a full pass every N days" (the daily count then grows with what is memorized); a new plan is set up in a four-step wizard; repetition counting by recitation, near and rotating review. When the wird is a single surah, the engine is told the passage (`startMemorization`) so checking starts from the first word.
- Khatm wird (ورد الختمة): pages per day or a target number of days (30 days = 20 pages a day, 21 on the last four), counted by recitation. A consolidation wird (ورد التثبيت): pages of what is memorized, repeated a set number of times a day.
- Home-screen widget (Android): today's wirds as rows at any size, a tap starts the recitation or reading, «أتممت» marks one done after a confirmation; it follows the app's theme and its colour, opacity, corners and buttons can be changed.
- Tests (الاختبار): the opening of an ayah is given without the surah or the end point (a repeated ayah gets the context that tells it apart), recited with the mushaf hidden until «حسبك»; finished questions are kept if the test is left and resumed.
- Memorization map (every page coloured by how well it is held, editable by tap), a quiz from what is memorized (اختبرني) that asks more often from pages with past mistakes or left for long and says why it picked the ayah, on a chosen range and with a chosen number and length of questions, progress and streaks, a review list of weak spots.
- Reminders (Android): any number of them, each with its time, weekdays and kind (memorization, khatm, quiz, or all), silent when that wird is done; an in-app notice when a new version is published.
- Tafsir (الميسر offline; السعدي، ابن كثير، الطبري on demand), 10 reciters with offline downloads, gapless listening to a passage with its own repeat counts, and التلقين (the reciter reads a short stretch, the reader repeats it and the app follows and goes on), search across ayah/surah/page/juz, bookmarks, backup and restore.

## Changes

- **7.65** (dev, not released) — the tajweed mushaf coloured letter by letter as the printed one: dark blue for the heavy ra alone, words before a waqf mark coloured as read on, wasl hamza in ink.
- **7.64** — Tilawa 2.5.1; a word left out stops the follow; listening rewritten on Web Audio with no gap between ayahs (iPhone keeps the sound element, which plays with the switch on silent), any passage, repeat counts for the ayah and the passage; التلقين in short, line-long or longer stretches, long ayahs parted where the reciter pauses or where the meaning allows; «اختبرني» on a range, with a number and length of questions; mistakes reviewed after each question; several consolidation and khatm wirds; a take compared with the reciter ayah by ayah and shared as MP3; tajweed colours as printed; a wird's reading stays on its page (or its half) until it is done; the status line no longer covers the search button; much lighter on weak phones; many fixes from full reviews.
- **7.21** — review by juz (an advanced option: one to four juz a day in turn, only what is memorized of each); pages read several times are gone through the reciter's own way (rounds over all the pages, or each page all its times), detected from how he reads, with an advanced override; the pages of الجوار and المراجعة as full-width rows with − and +; each page is named as at the top of the printed mushaf of Madinah (checked against its 51 pages that hold more than one surah); a passed quiz can be retaken as a trial without touching the result; a wird's reading stays inside the wird, and a similar ayah on another page is marked as a mistake instead of being followed; hiding the page is one smooth cross-fade; a quiz's question stays when a message appears; a missing shadda is now part of «التجويد».
- **7.15** — a long press on text anywhere in the app no longer selects it and opens the system's copy/translate menu (typing boxes keep it).
- **7.14** — Tilawa 2.4.0 (changed word endings such as مؤمنون/مؤمنين are caught; a much quieter pronunciation mode); mistakes in harakat, shadda and makharij are always checked with the memorization mistakes, and «التجويد» adds the rules of tajweed, now with the obligatory madd; a button opposite «افتح عليّ» switches between hidden ayahs and no mushaf while reciting; going back to repeat a phrase and reading on is no longer taken for a forgotten ayah (a phrase like one in an earlier ayah could be heard there for a moment); a «ترك الشدّة» note on a word with no shadda is dropped; a line's last word is no longer cut at the page's edge.
- **7.10** — Tilawa 2.3.0 with the v3 models (more precise mistake detection and word timing, engine start about 9× faster by the engine's own measurements; its telemetry is turned off); «التجويد» in the bottom bar: an experimental check of makharij, harakat, shadda, ghunna, qalqalah and tafkheem (the natural madd is left out until the engine's thresholds are calibrated); past mistakes on the pages are hidden by default, with a switch in «أخطائي»; the app's start file is about a quarter of its size and rarely opened screens load on first use; `main.ts` split into `src/ui/`, `noUncheckedIndexedAccess` and `noImplicitReturns` on; a damaged mistake record no longer keeps the history, mistakes and map screens from opening; widget «أتممت» counts reading only; pickers and the time picker in the app's own look; the memorization wird sheet rebuilt and the plan wizard in five steps; Arabic or English numerals.
- **7.0** — home-screen widget rebuilt (one self-fitting layout, start/«أتممت» actions, theming); tests no longer name the surah or the end and hide the mushaf, and resume where they were left; consolidation wird; one-tap finish of a wird with confirmation and undo; khatma by days (30/60); link method reads a new part 5 times by default; a colour key for the tajweed mushaf and night colours for it; first-run cards rewritten; the APK is about 30 MB instead of 84 (the Madina mushaf fonts and the full listener model are downloaded in the app on demand; in the app the models are read from app files instead of being copied into Cache Storage); many fixes from a full review.
- **6.27** — Tilawa 2.1.0 (about half the CPU by the engine's own measurements, fewer false jumps, `withdrawn` words and `due` omissions handled); redesigned الأوراد hub and a four-step plan wizard; review by days or by pages with the other figure computed; multiple reminders; weighted quiz; pages and today's mistakes in the result sheet; bars hidden on a tap, long press for the ayah sheet, landscape layout for the printed mushafs, first-run cards; a wrong first guess on the open page is taken back when the first lock is elsewhere; fixes in backup restore, reminders and the review count.
- **6.18** — smoother follow after a stop (continues from the stopped word), 1–3 left-out words flagged without stopping, «تابع من هنا», a follow-anywhere setting, khatm wird, quiz, editable map, reminder for both wirds, update notice; a full audit: offline web app survives updates, plan fixes (half pages, changing the start, review ticks kept), engine worker recovers after a crash, light model by default on phones (as the engine recommends), download list, search and memory fixes, dead code removed.
- **6.14** — start the plan from a page. **6.13** — stop on a forgotten ayah or a move; backwards plans surah by surah. **5.x** — printed mushafs, blind recitation, new icon, offline web app.

## Contributing back to Tilawa

Notes from real use of this app are sent upstream: [#55](https://github.com/yazinsai/tilawa/issues/55) (thanks and field notes), [#56](https://github.com/yazinsai/tilawa/pull/56) ("Built with Tilawa" section, merged), [#57](https://github.com/yazinsai/tilawa/issues/57) (flag moves in free recitation; the app keeps its own stop-on-move rule until the engine's opt-in arrives), [#62](https://github.com/yazinsai/tilawa/issues/62) (memorization passages that span surahs).

## Source

- `source/web/` — the app (TypeScript + Vite). `npm install && npm run build`. The engine's assets (`public/v3/`) are a mirror of tilawa.dev/v3 (the Tilawa v3 models) and are not committed here; the build at the repo root includes them.
- `source/android/` — a minimal WebView shell (no Gradle: aapt2 → javac → d8 → apksigner, see `build.sh`; set `KS_PASS` and your own keystore).
- The repository root is the website served by GitHub Pages; `app/` is the built web version. The Android APK is on the `downloads` branch.

## Credits and licences

- Recognition engine and listener models: [yazinsai/tilawa](https://github.com/yazinsai/tilawa) (code MIT; model weights CC BY 4.0). Training data and other attributions are listed in Tilawa's [NOTICE.md](https://github.com/yazinsai/tilawa/blob/main/NOTICE.md), which apply to the models shipped here.
- Quran text: [Tanzil](https://tanzil.net) (Uthmani). Page layout and fonts of the printed mushafs: King Fahd Glorious Quran Printing Complex (QPC fonts), layout data via quran.com.
- Tafsir: الميسر from Tanzil; others from [spa5k/tafsir_api](https://github.com/spa5k/tafsir_api). Recitations: [everyayah.com](https://everyayah.com). Where a reciter pauses at the stop marks of long ayahs (`public/v1/waqf/`): derived from the word timings of [quran.com](https://quran.com)'s API.
- Fonts: Amiri Quran, Readex Pro (OFL).
- MP3 encoding of the takes' recordings: [lamejs](https://github.com/gideonstele/lamejs) (`@breezystack/lamejs`, LGPL-3.0), used unmodified as a separate worker file.

## Licence

The app's own code and design: **CC BY-NC-SA 4.0** — free to use, share and adapt with credit and under the same licence; **commercial use and selling are not allowed**. Third-party parts (the Tilawa engine, models, fonts, Quran text) keep their own licences; see `LICENSE`.

الرخصة: مسموح استخدام التطبيق ونشره ومشاركته وتعديله مجاناً مع ذكر المصدر ونشر التعديلات بنفس الرخصة، **ويُمنع بيعه أو استخدامه تجارياً**.
