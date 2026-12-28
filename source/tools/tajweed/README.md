# ألوان مصحف التجويد كالمطبوع (7.65)

كيف صُنع `public/v1/tajweed-v1.json` (العمل في مجلد مؤقت `/tmp/cf`: `v4/p1..604.woff2` خطوط الصفحات، و`scan/s-000..604.jpg` من `pdfimages -j -f 9 -l 613` على ملف المصحف المطبوع):

1. `ex.py` كل كلمة وطبقاتها في الخط → `words.pkl`، و`ex2_.py` حدودها → `boxes.pkl`.
2. `res.py` أي حرف تحت كل قطعة زرقاء (7) → `ass.pkl`، و`sep.py` فصل الراء عمّا اتصل بها.
3. `plan.py` لون كل كلمة كما في المطبوع → `plan.pkl` (القواعد في أول `tjWords` من `qpc.ts`).
4. `export.py` (مع `rects.py`) → `tajweed-v1.json`.
5. المقارنة بالمطبوع: `fr.py` ثم `glob.py` (مع `blobs.py` و`cmp.py`) ثم `glob2.py` ثم `agg3.py`؛ و`crop.py 2:20:4 …` يقصّ الكلمات من المطبوع.
6. `tests/tajseam765.mjs` (كل الكلمات ذات اللونين تُرسم كاملة)، و`tajshare.mjs` (نصيب الراء كما رُسم مقابل المحسوب).
