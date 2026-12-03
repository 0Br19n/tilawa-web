# تلاوة — Tilawa (Android)

تطبيق أندرويد لتسميع القرآن الكريم وحفظه، مبني على محرك **[Tilawa](https://github.com/yazinsai/tilawa)** للأستاذ yazinsai. التطبيق يتابع القارئ كلمة كلمة ويكشف أخطاء الحفظ بدون إنترنت، والمحرك والنماذج كلها من مشروع Tilawa الأصلي.

An Android Quran recitation and memorization app built on **[Tilawa](https://github.com/yazinsai/tilawa)** by yazinsai. It uses `@tilawa/core` 2.1 (engine and listener models, unmodified) to follow the reciter word by word offline and flag memorization mistakes. All credit for the recognition engine goes to the Tilawa project.

**Website, download and web version:** https://0br19n.github.io/tilawa-web/ (the web app is at `/app/`; it loads the Tilawa models from tilawa.dev).

**Current version: 6.27** · [Download the APK](https://github.com/0Br19n/tilawa-web/raw/downloads/tilawa.apk) (Android 8+) · [Open in the browser](https://0br19n.github.io/tilawa-web/app/)

| | | | |
|---|---|---|---|
| ![](shots/live.webp) | ![](shots/result.webp) | ![](shots/madina.webp) | ![](shots/full.webp) |
| Reciting with the page hidden | Result of a take | Madina mushaf | Full page on a tap |
| ![](shots/awrad.webp) | ![](shots/hifz.webp) | ![](shots/plan.webp) | ![](shots/khatm.webp) |
| الأوراد (daily plans) | Today's memorization wird | New plan in four steps | Khatm wird |
| ![](shots/map.webp) | ![](shots/quiz.webp) | ![](shots/reminders.webp) | ![](shots/tajweed.webp) |
| Memorization map | اختبرني (quiz) | Reminders | Tajweed mushaf |

## What this app adds on top of the engine

- A swipeable 604-page mushaf that follows recitation, hides the text (veil) and reveals a word or ayah on request (الفتح), turns the page at its last word. A "recite without the mushaf" mode shows only the words read so far.
- Recitation rules of tasmee': once the reciter has settled into a place, a forgotten ayah or a move to another place stops the follow until they go back (or tap «تابع من هنا» to carry on from where they are). One to three left-out words are only flagged. A setting switches to following the reciter anywhere instead.
- Printed-mushaf mode: the Madina mushaf (KFGQPC 1421, QPC V2 page fonts) and the colour-coded tajweed mushaf (V4), with word-level tracking kept.
- Mistakes: dismiss false positives, mark your own with a long press, a result sheet after each take (pages, ayahs, duration, mistakes) with a «راجع أخطاء اليوم» list of the day's mistakes, weak-spot heat that darkens with repeated mistakes and fades when read correctly. An omission the engine reports as still owed (`due`, Tilawa 2.1) is shown at once and taken down if it resolves.
- Reading: a tap on the page hides the bars so the page fills the screen; a long press on a word (or a tap on the ayah number) opens its ayah; in landscape the printed mushaf fills the width and scrolls. First-run instruction cards.
- Memorization plan (الجديد، الجوار، المراجعة): whole or half pages (half pages stop at an ayah end near the middle, a surah end or a quarter start, or a pause mark); from Al-Baqara forwards or from An-Nas backwards surah by surah (each surah from its first page); start from any surah or page; pages memorized before (none, all before the start, or some, in order or scattered) are skipped and reviewed; the far review is set as pages a day or as "a full pass every N days" (the daily count then grows with what is memorized); a new plan is set up in a four-step wizard; repetition counting by recitation, near and rotating review. When the wird is a single surah, the engine is told the passage (`startMemorization`) so checking starts from the first word.
- Khatm wird (ورد الختمة): pages per day or a target number of days, counted by recitation.
- Memorization map (every page coloured by how well it is held, editable by tap), a quiz from what is memorized (اختبرني) that asks more often from pages with past mistakes or left for long and says why it picked the ayah, progress and streaks, a review list of weak spots.
- Reminders (Android): any number of them, each with its time, weekdays and kind (memorization, khatm, quiz, or all), silent when that wird is done; an in-app notice when a new version is published.
- Tafsir (الميسر offline; السعدي، ابن كثير، الطبري on demand), 8 reciters with offline downloads, search across ayah/surah/page/juz, bookmarks, backup and restore.

## Changes

- **6.27** — Tilawa 2.1.0 (about half the CPU by the engine's own measurements, fewer false jumps, `withdrawn` words and `due` omissions handled); redesigned الأوراد hub and a four-step plan wizard; review by days or by pages with the other figure computed; multiple reminders; weighted quiz; pages and today's mistakes in the result sheet; bars hidden on a tap, long press for the ayah sheet, landscape layout for the printed mushafs, first-run cards; a wrong first guess on the open page is taken back when the first lock is elsewhere; fixes in backup restore, reminders and the review count.
- **6.18** — smoother follow after a stop (continues from the stopped word), 1–3 left-out words flagged without stopping, «تابع من هنا», a follow-anywhere setting, khatm wird, quiz, editable map, reminder for both wirds, update notice; a full audit: offline web app survives updates, plan fixes (half pages, changing the start, review ticks kept), engine worker recovers after a crash, light model by default on phones (as the engine recommends), download list, search and memory fixes, dead code removed.
- **6.14** — start the plan from a page. **6.13** — stop on a forgotten ayah or a move; backwards plans surah by surah. **5.x** — printed mushafs, blind recitation, new icon, offline web app.

## Contributing back to Tilawa

Notes from real use of this app are sent upstream: [#55](https://github.com/yazinsai/tilawa/issues/55) (thanks and field notes), [#56](https://github.com/yazinsai/tilawa/pull/56) ("Built with Tilawa" section, merged), [#57](https://github.com/yazinsai/tilawa/issues/57) (flag moves in free recitation; the app keeps its own stop-on-move rule until the engine's opt-in arrives), [#62](https://github.com/yazinsai/tilawa/issues/62) (memorization passages that span surahs).

## Source

- `source/web/` — the app (TypeScript + Vite). `npm install && npm run build`. The engine's assets (`public/v2/`) are a mirror of tilawa.dev/v2 (the Tilawa v2 models, unchanged in 2.1) and are not committed here; the build at the repo root includes them.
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
