import pickle,json,collections,numpy as np
from sep import *
from full import full,WD,font
from shapely.ops import unary_union
from shapely.geometry import MultiPoint
BX=pickle.load(open('boxes.pkl','rb')); A=pickle.load(open('ass.pkl','rb')); nx={a[1]:b[1] for a,b in zip(BX,BX[1:])}
def partsL(o):
    """colour-7 pieces with the letter each belongs to: [(letter index, piece)]"""
    T,G=A[o[1]]; ls=letters(o[3]); sm,bd=split_small([c for i,L in o[5] if i==7 for c in L]); an={}; out=[]
    for g,q in zip(G,bd):
        x0,y0,x1,y1=q.bounds
        if ls[g[-1]][0]=='ر' and len(g)>1:
            c=cutx(q)
            if c is None or c>x1-250: print('nocut',o[1],o[3]); c=x0+(x1-x0)/len(g)
            out.append((g[-1],q.intersection(box(-9999,-9999,c,9999)))); an[g[-1]]=c-150
            out.append((g[-2],q.intersection(box(c,-9999,99999,9999))))
            for k,i in enumerate(g[:-1]): an[i]=x1-(k+.5)*(x1-c)/(len(g)-1)
        else:
            out.append((g[-1],q))
            for k,i in enumerate(g): an[i]=x1-250 if ls[i][0]=='ر' else x1-(k+.5)*(x1-x0)/len(g)
    B=collections.defaultdict(list); W=collections.defaultdict(list)
    for q in sm: B[typ(q)].append(q)
    for g in G:
        for i in g:
            for t in want(*ls[i]): W[t].append(i)
    nr=[i for i in an if ls[i][0]!='ر']
    for t,Q in B.items():
        if t=='.': out+=[(min(nr,key=lambda i:abs(an[i]-q.centroid.x)) if nr else -1,q) for q in Q]; continue
        Q.sort(key=lambda q:-q.centroid.x); w=W.get(t,[])
        L=w if len(w)==len(Q) else [min(an,key=lambda i:abs(an[i]-q.centroid.x)) for q in Q] if an else [max(i for i,z in enumerate(ls) if z[0]=='ر')]*len(Q)
        out+=list(zip(L,Q))
    return out
def plan(o):
    """→ (map of the font's colours, split) ; split=(colour, blue-or-kept pieces, other pieces, colour of the first, of the second)"""
    k=o[1]; ls=letters(o[3]); end=nx.get(k,'x:0').endswith(':0'); C={c for c,L in o[5] if L is None or len(L)}; m={}; sp=None
    if 4 in C and not end:
        v=[('\u0670' in mm) or c in 'ۥۦ' or '\u06e5' in mm or '\u06e6' in mm for c,mm in ls]; last=len(ls)-1; j=[i for i in range(len(ls)) if v[i]]
        # the madd before the last letter: a small alif keeps the natural madd's colour, a written letter none
        real=[i for i,(c,_) in enumerate(ls) if c!=' ']; mad=real[-2] if len(real)>1 else 0
        m[4]=5 if (v[mad]) else 0
    ra=[i for i,(c,_) in enumerate(ls) if c=='ر']; blue=lambda i:i in ra and (end or kind(ls[i][1])!='k')
    if 8 in C and not end and any(c==14 for c in C) and ls[-1][0] in 'قطبجد' and not any(v in ls[-1][1] for v in SKN):
        inner=[i for i,(c,mm) in enumerate(ls[:-1]) if c in 'قطبجد' and '\u06e1' in mm]
        if not inner: m[8]=0
        else:
            P8=pieces([c for i,n,cs in full(k)[1] if i==8 for c in cs]); P8.sort(key=lambda z:z.bounds[0]); x=max(z.bounds[2] for z in P8[:1]); sp=((8,),[z for z in P8 if z.centroid.x<=x],[z for z in P8 if z.centroid.x>x])
    heavy=any(c in HV for c,_ in ls) or 'لل' in o[3].replace('\u0651','')
    if 7 in C:
        if not any(blue(i) for i in ra): m[7]=0
        elif not (heavy and any(c in HV for c,_ in ls)) and all(blue(i) for i in ra): pass
        elif k in A and A[k][1]:
            L=partsL(o); b=[q for i,q in L if blue(i)]; r=[q for i,q in L if not blue(i)]
            if not b: m[7]=0
            elif r: sp=((7,),b,r) if not sp else print('TWO',k,o[3]) or sp
        
    # a heavy ra that the font leaves as ink, as it is said when stopping there
    if not end and ra and kind(ls[ra[-1]][1])=='T' and ra[-1]==len(ls)-1 and k in need0:
        P0=[q for q in pieces([c for i,n,cs in full(k)[1] if i==0 and n==0 for c in cs]) if q.area>500]
        bd=sorted([q for q in P0 if q.area>205000 or lone(q)],key=lambda q:q.bounds[0]); q=bd[0]; rest=[x for x in P0 if x is not q]
        n1=[q2 for i,n,cs in full(k)[1] if i==0 and n==1 for q2 in pieces(cs)]
        if lone(q): b=[q]
        else:
            c=cutx(q)
            if c is None: print('nocut0',k,o[3],q.bounds,q.area); c=q.bounds[0]+1200
            b=[q.intersection(box(-9999,-9999,c,9999))]; top=600 if k=='38:49:2' else 9999; b=[q.intersection(box(-9999,-9999,c,top))]; rest.append(q.difference(box(-9999,-9999,c,top)))
        # its haraka may be blue already, in a word whose heavy letters are to be ink: both colours are split at once
        if any(c in HV for c,_ in ls) and 7 in C:
            x1=max(z.bounds[2] for z in b); P7=pieces([c for i,n,cs in full(k)[1] if i==7 for c in cs]); 
            h=[z for z in P7 if z.area<205000 and typ(z)!='.' and z.centroid.x<x1+150 and z.centroid.y>400]; h=sorted(h,key=lambda z:z.centroid.x)[:1]
            if h: m.pop(7,None); return m,((0,7),b+h,rest+n1+[z for z in P7 if z is not h[0]])
        return m,((0,),b,rest+n1)
    return m,sp
need0=set()
for o in WD.values():
    if 'ر' not in o[3] or nx.get(o[1],'x:0').endswith(':0'): continue
    ls=letters(o[3])
    if ls[-1][0]=='ر' and kind(ls[-1][1])=='T' and any(c==14 for c,_ in o[5]) and not (o[1] in A and A[o[1]][0][-1]): need0.add(o[1])
if __name__=='__main__':
    print('need0',len(need0)); out={}; st=collections.Counter()
    for o in WD.values():
        m,sp=plan(o); 
        if m or sp: out[o[1]]=(m,sp); st[(tuple(sorted(m.items())),sp and sp[0])]+=1
    print(len(out)); [print(k,v) for k,v in st.most_common()]
    pickle.dump(out,open('plan.pkl','wb'))
