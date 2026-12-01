# تلاوة — Tilawa (Android)

تطبيق أندرويد لتسميع القرآن الكريم وحفظه، مبني على محرك **[Tilawa](https://github.com/yazinsai/tilawa)** للأستاذ yazinsai. التطبيق يتابع القارئ كلمة كلمة ويكشف أخطاء الحفظ بدون إنترنت، والمحرك والنماذج كلها من مشروع Tilawa الأصلي.

An Android Quran recitation and memorization app built on **[Tilawa](https://github.com/yazinsai/tilawa)** by yazinsai. It uses `@tilawa/core` (engine and listener models, unmodified) to follow the reciter word by word offline and flag memorization mistakes. All credit for the recognition engine goes to the Tilawa project.

**Website, download and web version:** https://0br19n.github.io/tilawa-web/ (the web app is at `/app/`; it loads the Tilawa models from tilawa.dev).

## What this app adds on top of the engine

- A swipeable 604-page mushaf that follows recitation, hides the text (veil) and reveals a word or ayah on request (الفتح), turns the page at its last word.
- Printed-mushaf mode: the Madina mushaf (KFGQPC 1421, QPC V2 page fonts) and the colour-coded tajweed mushaf (V4), with word-level tracking kept.
- Mistakes: tap to dismiss false positives, mark your own mistakes, a result sheet after each take, weak-spot heat that darkens with repeated mistakes and fades when read correctly.
- Memorization plan (الجديد، الجوار، المراجعة): whole or half pages (half pages stop at an ayah end near the middle, a surah end or a quarter start, or a pause mark), repetition counting by recitation, near and rotating review, a memorization map, a daily reminder.
- Tafsir (الميسر offline; السعدي، ابن كثير، الطبري on demand), 8 reciters with offline downloads, search across ayah/surah/page/juz, bookmarks, backup and restore.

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
