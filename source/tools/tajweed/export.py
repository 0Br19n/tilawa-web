import pickle,json,collections,sys
from shapely import affinity
from full import WD,font
import rects as RC   # (runs its own pass; bands() is reused here)
from rects import rows,bands,P
W2='/home/claude/app/web2/public/v1/'
L=json.load(open(W2+'mushaf-v2.json')); ln=L['pages'][474][13]
if len(ln[5])==2: ln[6]=ln[5][1]+ln[6]; ln[5]=ln[5][0]; json.dump(L,open(W2+'mushaf-v2.json','w'),ensure_ascii=False,separators=(',',':')); print('layout: 40:77 put right')
P['40:77:4']=({7:0},None); P['40:77:5']=({8:0},None)
from full import full
from sep import cutx
from shapely.geometry import Polygon,box
_l=full('37:88:2')[1]; _7=[c for c in _l[0][2]]; _r=Polygon(max(_l[3][2],key=len)).buffer(0); _c=cutx(_r); print('37:88:2 cut',_c,_r.bounds)
P['37:88:2']=({},((7,),[_r.intersection(box(-99,-9999,_c,900)),Polygon(_l[3][2][4])],[_r.intersection(box(_c,-9999,9999,9999))]+[Polygon(c).buffer(0) for i,c in enumerate(_7) if i in (1,4,5,6,7,8,9,11)]))
T=['']; ix={'':0}; pages=[]; rl=[]; cur=None; B36='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'; big=0; nm={(7,):'7',(0,):'0',(0,7):'07',(8,):'8'}
def rect(k,sp):
    o=WD[k]; f=font(o[0]); cm=f.getBestCmap(); adv=[f['hmtx'][cm[ord(c)]][0] for c in o[2]]; n=len(adv); L=f['COLR'].ColorLayers; mi=max(range(n),key=lambda j:len({l.colorID for l in L.get(cm[ord(o[2][j])],[])}))
    off=[sum(adv[:j]) for j in range(n)]; new=[sum(adv[j+1:]) for j in range(n)]
    def mv(q):
        j=mi
        if 0 in sp[0] and n>1:
            x=q.centroid.x
            for z in range(n):
                if z!=mi and off[z]-100<=x<=off[z]+max(adv[z],1)+600 and x>off[mi]+adv[mi]-60: j=z
        return affinity.translate(q,new[j]-off[j],0)
    a=[mv(g) for g in sp[1] if not g.is_empty]; b=[mv(g) for g in sp[2] if not g.is_empty]; O=rows(b); best=None
    for G in ([a],[[g] for g in a]):
        rc=[];ms=0
        for g in G: r,x=bands(g,O); rc+=r; ms=max(ms,x)
        s=len(rc)+max(0,ms-6)*2
        if best is None or s<best[0]: best=(s,rc,ms)
    A=f['OS/2'].sTypoAscender; w=sum(adv); out=[]
    for x0,x1,y0,y1 in best[1]:
        if y1-y0<=16 and len(best[1])>4: pass
        out.append([-99 if x0<-9000 else round(x0/10),round(w/10)+99 if x1>9000 else round(x1/10),round((A-y1)/10),round((A-y0)/10)])
    if k=='70:11:1': # (its waqf mark has no width of its own, and pulls the word to the left of its box)
        for r in out: r[1]-=63
    # one next to another, never one over another (the ink part is cut out by the same outlines: twice inside is outside again)
    ys=sorted({v for r in out for v in r[2:]}); D=[]
    for a,b in zip(ys,ys[1:]):
        I=sorted([r[0],r[1]] for r in out if r[2]<=a and r[3]>=b); M=[]
        for x0,x1 in I:
            if M and x0<=M[-1][1]: M[-1][1]=max(M[-1][1],x1)
            else: M.append([x0,x1])
        for x0,x1 in M:
            for r in D:
                if r[0]==x0 and r[1]==x1 and r[3]==a: r[3]=b; break
            else: D.append([x0,x1,a,b])
    return D
cnt=collections.Counter()
for k,o in WD.items():
    if o[0]!=cur: pages.append(''); rl.append([]); cur=o[0]
    m,sp=P.get(k,({},None)); s=''.join(f'{c}>{v} ' for c,v in sorted(m.items()))+(('/'+nm[sp[0]]) if sp else ''); s=s.strip()+('<' if k=='37:88:2' else '')  # (its two parts go under the word: the font has a second copy of its other letters)
    if s not in ix: ix[s]=len(T); T.append(s)
    cnt[s]+=1; pages[-1]+=B36[ix[s]]
    if sp: rl[-1].append(' '.join(','.join(map(str,r)) for r in rect(k,sp)))
json.dump({'t':T,'p':pages,'r':[';'.join(r) for r in rl]},open(W2+'tajweed-v1.json','w'),separators=(',',':'))
import gzip,os; d=open(W2+'tajweed-v1.json','rb').read(); print(len(pages),len(T),T,len(d),len(gzip.compress(d))); print(cnt)
