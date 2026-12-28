# the site's page: python3 build.py <version> <MB> <apk url> → ../index.html
import re, sys, pathlib
D=pathlib.Path(__file__).parent; v,mb,apk=sys.argv[1:4]; rd=lambda n:(D/n).read_text(encoding="utf-8")
ar=lambda x:str(x).translate(str.maketrans("0123456789","٠١٢٣٤٥٦٧٨٩"))
icon=(D/"icon.svg").read_text(); word=re.search(r'<path d="([^"]{900,})"',icon).group(1)
bars="".join(f'<rect class="v" x="{x}" y="{y}" width="2.6" height="{h}" rx="1.3"/>' for x,y,h in ((40.3,72,4),(44.5,70,8),(48.7,68,12),(52.9,70,8),(57.1,72,4)))
MARK=f'<svg viewBox="19 19 62 62" role="img" aria-label="تلاوة" fill="currentColor"><path d="{word}" stroke="currentColor" stroke-width=".7" stroke-linejoin="round"/>{bars}<path d="M20 74H39M61 74H80" stroke="currentColor" stroke-width="1" opacity=".55"/></svg>'
IC={"lock":'<rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3M12 14.500v2"/>',"off":'<path d="M3 3l18 18M8.500 15.500a5 5 0 0 1 6-.7M5.500 12.200a9.500 9.500 0 0 1 4-2.300M2.500 8.800a14 14 0 0 1 4-2.500M18.500 12.200a9.500 9.500 0 0 0-3.300-2.100M21.500 8.800A14 14 0 0 0 10.500 5.100M12 19v.1"/>',"hand":'<path d="M9 12V5.500a1.750 1.750 0 0 1 3.500 0V11l4.700.9a2.300 2.300 0 0 1 1.800 2.500l-.5 3.600a3 3 0 0 1-3 2.500h-3.700a3 3 0 0 1-2.500-1.300L5.500 14.500a1.700 1.700 0 0 1 2.700-2z"/>',"book":'<path d="M12 6.5C10 5 7 4.7 4 5v13c3-.3 6 0 8 1.500 2-1.500 5-1.800 8-1.500V5c-3-.3-6 0-8 1.500zM12 6.500v13"/>',"grid":'<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>',"phone":'<rect x="6.500" y="3" width="11" height="18" rx="2.500"/><path d="M11 18h2"/>',"ask":'<circle cx="12" cy="12" r="8.500"/><path d="M9.700 9.500a2.400 2.400 0 1 1 3.400 2.200c-.8.4-1.100.9-1.100 1.700M12 16.300v.1"/>',"down":'<path d="M12 4v11m0 0 4.500-4.500M12 15l-4.500-4.500M5 20h14"/>',"mic":'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',"stop":'<rect x="7" y="7" width="10" height="10" rx="1.500" fill="currentColor" stroke="none"/>',"plus":'<path d="M12 5v14M5 12h14"/>',"moon":'<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>',"sun":'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>'}
ic=lambda n,c="":f'<svg class="ic {c}".strip() aria-hidden="true" viewBox="0 0 24 24">{IC[n]}</svg>'.replace('".strip()','"')
def shot(n,alt,cls="",one=False,lazy=True):
    L=' loading="lazy"' if lazy else ""
    im=lambda f,c:f'<img class="{c}" src="shots/{f}.webp" width="720" height="1560" alt="{alt}"{L} />'
    return f'<div class="shot {cls}">'.replace(' ">','">')+im(n,"night")+im(n+"-day","day")+"</div>"
# the memorized pages' map, as the app draws it: a column to a juz (an example)
J=[1,22,42,62,82,102,121,142,162,182,201,222,242,262,282,302,322,342,362,382,402,422,442,462,482,502,522,542,562,582,605]; E={9,14,27,28,58,71,85,86,566,589,590}; N=99
def cell(p):
    if p==N: return "t"
    if p<N or p>=562: return "e" if p in E else "o" if 33<p<52 or 571<p<579 else "h"
    return ""
MAP="".join("<div>"+"".join(f'<i class="{cell(p)}"></i>'.replace(' class=""',"") for p in range(J[j],J[j+1]))+"</div>" for j in range(30))
demo=re.sub(r'(<span class="w">[^<]*</span>) <span class="n">([^<]*)</span>',r'<span class="keep">\1 <span class="n">\2</span></span>',rd("demo.html"))
old=rd("old.html").replace("</summary>",ic("plus")+"</summary>")
s=rd("page.html")
s=re.sub(r"\{\{shot:([a-z]+)\|([^|}]*)(?:\|([^}]*))?\}\}",lambda m:shot(m[1],m[2],m[3] or ""),s); s=re.sub(r"\{\{ic:([a-z]+)(?:\|([^}]*))?\}\}",lambda m:ic(m[1],m[2] or ""),s)
for a,b in {"@CSS@":rd("stamp.css")+rd("tokens.css")+rd("base.css")+rd("page.css"),"@MARK@":MARK,"@MAP@":MAP,"@DEMO@":demo,"@OLD@":old,"@VER@":ar(v),"@MB@":ar(mb),"@APK@":apk}.items(): s=s.replace(a,b)
(D/"../index.html").write_text(s,encoding="utf-8")
