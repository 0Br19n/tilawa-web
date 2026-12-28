from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
import numpy as np
import json,re,pickle,collections
L=json.load(open('/home/claude/app/web2/public/v1/mushaf-v2.json')); W=json.load(open('/home/claude/app/web2/public/v1/words-v3.json'))['a']
A=[x.split('|') for x in W]; src=open('/home/claude/app/web2/src/data.ts').read()+open('/home/claude/app/web2/src/mushaf.ts').read()
M={k:int(v) for k,v in re.findall(r'"(\d+:\d+)": *(\d+)',src[src.index('MERGED'):src.index('MERGED')+400])}; print(M)
class Flat(BasePen):
    def __init__(s,gs): super().__init__(gs); s.c=[]
    def _moveTo(s,p): s.c.append([p])
    def _lineTo(s,p): s.c[-1].append(p)
    def _curveToOne(s,a,b,c): s.c[-1].append(c)
    def _qCurveToOne(s,a,b):
        p=s.c[-1][-1]
        for i in range(1,7): t=i/6; s.c[-1].append(((1-t)**2*p[0]+2*t*(1-t)*a[0]+t*t*b[0],(1-t)**2*p[1]+2*t*(1-t)*a[1]+t*t*b[1]))
def bx(c,x):
    a=np.array(c,dtype='float64'); u,v=a[:,0],a[:,1]
    return (int(u.min()+x),int(u.max()+x),int(v.min()),int(v.max()),int(np.dot(u,np.roll(v,-1))-np.dot(v,np.roll(u,-1)))//2)
ids=0; out=[]; bad=0; upm=set()
aid=0; pos=1
for p in range(1,605):
    f=TTFont(f'v4/p{p}.woff2'); cm=f.getBestCmap(); C=f['COLR'].ColorLayers; gs=f.getGlyphSet(); upm.add((f['head'].unitsPerEm,f['hhea'].ascent,f['hhea'].descent,f['hhea'].lineGap,f['OS/2'].sTypoAscender,f['OS/2'].usWinAscent)); hm=f['hmtx']
    if p%100==0: print(p,flush=True)
    for ln,line in enumerate(L['pages'][p-1]):
        if isinstance(line,str): continue
        for code in line:
            s,a,t=A[aid]; ws=t.split(' '); m=M.get(f'{s}:{a}')
            if pos>len(ws)-(1 if m else 0): out.append((p,f'{s}:{a}:0',ln,'',hm[cm[ord(code[0])]][0],[])); aid+=1; pos=1; continue
            w=pos+1 if m and pos>m else pos; txt=ws[w-1]+(' '+ws[w] if m and pos==m else '')
            layers=[]; x=0
            for ch in code:
                g=cm.get(ord(ch))
                if g is None: bad+=1; continue
                for l in C.get(g,[]):
                    layers.append((l.colorID,(lambda pen:(gs[l.name].draw(pen),[bx(c,x) for c in pen.c if len(c)>3])[1])(Flat(gs))))
                x+=hm[g][0]
            out.append((p,f'{s}:{a}:{w}',ln,txt,x,layers)); pos+=1
print(len(out),aid,'nocmap',bad,upm)
pickle.dump(out,open('boxes.pkl','wb'))
