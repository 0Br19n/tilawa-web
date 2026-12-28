# the site's page: python3 site/make.py <version> <MB> <apk url>  → index.html at the repository's root
import sys, pathlib
D = pathlib.Path(__file__).parent; v, mb, apk = sys.argv[1:4]
rd = lambda n: (D / n).read_text(encoding="utf-8")
ar = lambda x: x.translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"))
s = rd("src.html")
for a, b in {"@VER@": ar(v), "@MB@": ar(mb), "@APK@": apk, "@DEMO@": rd("demo.html"), "@OLD@": rd("oldnews.html")}.items(): s = s.replace(a, b)
(D.parent / "index.html").write_text(s, encoding="utf-8")
