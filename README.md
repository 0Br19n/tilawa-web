# تلاوة — Tilawa (Android)

تطبيق أندرويد لتسميع القرآن الكريم وحفظه، مبني على محرك **[Tilawa](https://github.com/yazinsai/tilawa)** للأستاذ yazinsai. التطبيق يتابع القارئ كلمة كلمة ويكشف أخطاء الحفظ بدون إنترنت، والمحرك والنماذج كلها من مشروع Tilawa الأصلي.

An Android Quran recitation and memorization app built on **[Tilawa](https://github.com/yazinsai/tilawa)** by yazinsai. It uses `@tilawa/core` (engine and listener models, unmodified) to follow the reciter word by word offline and flag memorization mistakes. All credit for the recognition engine goes to the Tilawa project.

**Website, download and web version:** https://0br19n.github.io/tilawa-web/ (the web app is at `/app/`; it loads the Tilawa models from tilawa.dev).

**Current version: 6.18** · [Download the APK](https://github.com/0Br19n/tilawa-web/raw/downloads/tilawa.apk) (Android 8+) · [Open in the browser](https://0br19n.github.io/tilawa-web/app/)

| | | | |
|---|---|---|---|
| ![](shots/live.webp) | ![](shots/awrad.webp) | ![](shots/map.webp) | ![](shots/quiz.webp) |
| Reciting with the page hidden | الأوراد (daily plans) | Memorization map | اختبرني (quiz) |

## What this app adds on top of the engine

- A swipeable 604-page mushaf that follows recitation, hides the text (veil) and reveals a word or ayah on request (الفتح), turns the page at its last word. A "recite without the mushaf" mode shows only the words read so far.
- Recitation rules of tasmee': once the reciter has settled into a place, a forgotten ayah or a move to another place stops the follow until they go back (or tap «تابع من هنا» to carry on from where they are). One to three left-out words are only flagged. A setting switches to following the reciter anywhere instead.
- Printed-mushaf mode: the Madina mushaf (KFGQPC 1421, QPC V2 page fonts) and the colour-coded tajweed mushaf (V4), with word-level tracking kept.
- Mistakes: tap to dismiss false positives, mark your own mistakes, a result sheet after each take, weak-spot heat that darkens with repeated mistakes and fades when read correctly.
- Memorization plan (الجديد، الجوار، المراجعة): whole or half pages (half pages stop at an ayah end near the middle, a surah end or a quarter start, or a pause mark); from Al-Baqara forwards or from An-Nas backwards surah by surah (each surah from its first page); start from any surah or page; pages memorized before (in order or scattered) are skipped and reviewed; repetition counting by recitation, near and rotating review. When the wird is a single surah, the engine is told the passage (`startMemorization`) so checking starts from the first word.
- Khatm wird (ورد الختمة): pages per day or a target number of days, counted by recitation.
- Memorization map (every page coloured by how well it is held, editable by tap), a random-ayah quiz from what is memorized (اختبرني), progress and streaks, a review list of weak spots.
- Daily reminder (Android) covering both wirds, silent when the day's wird is done; an in-app notice when a new version is published.
- Tafsir (الميسر offline; السعدي، ابن كثير، الطبري on demand), 8 reciters with offline downloads, search across ayah/surah/page/juz, bookmarks, backup and restore.

## Changes

- **6.18** — smoother follow after a stop (continues from the stopped word), 1–3 left-out words flagged without stopping, «تابع من هنا», a follow-anywhere setting, khatm wird, quiz, editable map, reminder for both wirds, update notice; a full audit: offline web app survives updates, plan fixes (half pages, changing the start, review ticks kept), engine worker recovers after a crash, light model by default on phones (as the engine recommends), download list, search and memory fixes, dead code removed.
- **6.14** — start the plan from a page. **6.13** — stop on a forgotten ayah or a move; backwards plans surah by surah. **5.x** — printed mushafs, blind recitation, new icon, offline web app.

## Contributing back to Tilawa

Notes from real use of this app are sent upstream: [#55](https://github.com/yazinsai/tilawa/issues/55) (thanks and field notes), [#56](https://github.com/yazinsai/tilawa/pull/56) ("Built with Tilawa" section, merged), [#57](https://github.com/yazinsai/tilawa/issues/57) (flag moves in free recitation), [#62](https://github.com/yazinsai/tilawa/issues/62) (memorization passages that span surahs).

## Source

- `source/web/` — the app (TypeScript + Vite). `npm install && npm run build`. The engine's assets (`public/v2/`) are a mirror of tilawa.dev/v2 (Tilawa 2.0 models) and are not committed here; the build at the repo root includes them.
- `source/android/` — a minimal WebView shell (no Gradle: aapt2 → javac → d8 → apksigner, see `build.sh`; set `KS_PASS` and your own keystore).
- The repository root is the website served by GitHub Pages; `app/` is the built web version. The Android APK is on the `downloads` branch.

## Credits and licences

- Recognition engine and listener models: [yazinsai/tilawa](https://github.com/yazinsai/tilawa) (code MIT; model weights CC BY 4.0). Training data and other attributions are listed in Tilawa's [NOTICE.md](https://github.com/yazinsai/tilawa/blob/main/NOTICE.md), which apply to the models shipped here.
- Quran text: [Tanzil](https://tanzil.net) (Uthmani). Page layout and fonts of the printed mushafs: King Fahd Glorious Quran Printing Complex (QPC fonts), layout data via quran.com.
- Tafsir: الميسر from Tanzil; others from [spa5k/tafsir_api](https://github.com/spa5k/tafsir_api). Recitations: [everyayah.com](https://everyayah.com).
- Fonts: Amiri Quran, Readex Pro (OFL).

## Licence

The app's own code and design: **CC BY-NC-SA 4.0** — free to use, share and adapt with credit and under the same licence; **commercial use and selling are not allowed**. Third-party parts (the Tilawa engine, models, fonts, Quran text) keep their own licences; see `LICENSE`.

الرخصة: مسموح استخدام التطبيق ونشره ومشاركته وتعديله مجاناً مع ذكر المصدر ونشر التعديلات بنفس الرخصة، **ويُمنع بيعه أو استخدامه تجارياً**.
