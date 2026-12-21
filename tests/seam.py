# أحداث المحرك الخام (ملف RAW من ev.mjs) حول موضع: مواضعه وأخطاؤه بأزمنتها، لمعرفة ما قاله المحرك ومتى.
#   python3 seam.py <raw.json> [S:A]     (S:A: أول آية بعد الموضع المقصود، كأول آية السورة التالية بعد بسملة)
import json,sys
f=sys.argv[1]; around=sys.argv[2] if len(sys.argv)>2 else None   # "S:A" of the first ayah after the seam
ev=json.load(open(f))
pos=[e for e in ev if e.get('type')=='position']
t0=pos[0]['timeMs'] if pos else 0
def W(w): return f"{w['surah']}:{w['ayah']}:{w['word']}" if w else '-'
rows=[]
for e in ev:
    t=e.get('timeMs')
    if e.get('type')=='position':
        o=(e.get('observed') or [None])[0]
        rows.append((t, f"pos {e['state'][:4]:4} {W(o['word']) if o else '-':10} from {W(o['span']['start']) if o and o.get('span') else '-':10} {('prefix='+o['prefix']) if o and o.get('prefix') else ''} {'wd='+str(len(e['withdrawn'])) if e.get('withdrawn') else ''}"))
    elif e.get('type')=='checker':
        rows.append((t, f"CHK {e['state']:9} {e['errorClass']:16} @ {W(e['location'])} {'due' if e.get('due') else ''}"))
    else:
        rows.append((t, f"{e.get('type')} {json.dumps(e)[:120]}"))
# find index of first pos in surah S ayah A
idx=None
if around:
    s,a=map(int,around.split(':'))
    for i,(t,r) in enumerate(rows):
        if r.startswith('pos') and f" {s}:{a}:" in r: idx=i; break
lo,hi=(max(0,idx-8),idx+14) if idx is not None else (0,len(rows))
last=None
for t,r in rows[lo:hi]:
    if r==last: continue
    last=r
    print(f"{(t-t0)/1000 if t is not None else -1:7.1f} {r}")
