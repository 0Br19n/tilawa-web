import pickle,collections,json
from res import *
from shapely.geometry import MultiPoint
def upper(poly,x):
    b=poly.intersection(LineString([(x,-3000),(x,5000)])); return b.bounds[3] if not b.is_empty else None
def typ(q):
    x0,y0,x1,y1=q.bounds; w,h=x1-x0,y1-y0
    if len(getattr(q,'interiors',[])) and h>600: return 'D'
    if w<330 and h<330: return '.'
    if h<345 and w>480 and not slash(q): return '.'
    if w<560 and 330<h<430 and q.area>74000+0 and not slash(q): return 'S'
    return 'F' if slash(q) else 'S' if w<600 and h<450 else '?'
def slash(q): return q.area/q.convex_hull.area>.86
def want(c,m):
    out=[]
    if '\u0651' in m or '\u06e1' in m: out.append('S')
    if '\u064f' in m or ('\u064c' in m and '\u06e2' in m): out.append('D')
    if '\u064e' in m or '\u0650' in m and c!='ر' or (('\u064b' in m or ('\u064d' in m and c!='ر')) and '\u06e2' in m): out.append('F')
    return out
def lowup(poly,x):
    g=poly.intersection(LineString([(x,-3000),(x,5000)])); G=[z for z in getattr(g,'geoms',[g]) if not z.is_empty]
    return min(G,key=lambda z:z.bounds[1]).bounds[3] if G else None
def cutx(q,low=False):
    """where the ra's head ends: its upper edge climbs steeply from the tail to a corner"""
    x0,y0,x1,y1=q.bounds; xs=np.arange(x0+40,x1-20,10); up=np.array([(lowup if low else upper)(q,x) or -9999 for x in xs]); n=4
    for i in range(2,len(xs)-n):
        if up[i]>y0+560 and up[i+n]-up[i]<18 and up[max(0,i-12)]<up[i]-120: 
            k=i+int(up[i:i+n].argmax()); return xs[k]+150
    return None if low else cutx(q,True)
def parts(o,A):
    T,G=A[o[1]]; ls=letters(o[3]); sm,bd=split_small([c for i,L in o[5] if i==7 for c in L]); ra=[];ink=[];an={};note=[]
    for g,q in zip(G,bd):
        x0,y0,x1,y1=q.bounds
        if ls[g[-1]][0]!='ر':
            ink.append(q)
            for k,i in enumerate(g): an[i]=x1-(k+.5)*(x1-x0)/len(g)
        elif len(g)==1: ra.append(q); an[g[0]]=x1-250
        else:
            c=cutx(q)
            if c is None or c>x1-250: note.append('nocut'); c=x0+(x1-x0)/len(g)
            ra.append(q.intersection(box(-9999,-9999,c,9999))); R=q.intersection(box(c,-9999,99999,9999)); ink.append(R); an[g[-1]]=c-150
            for k,i in enumerate(g[:-1]): an[i]=x1-(k+.5)*(x1-c)/(len(g)-1)
            note.append('cut')
    B=collections.defaultdict(list); W=collections.defaultdict(list)
    for q in sm: B[typ(q)].append(q)
    for g in G:
        for i in g:
            for t in want(*ls[i]): W[t].append(i)
    for t,Q in B.items():
        if t=='.': ink+=Q; continue
        Q.sort(key=lambda q:-q.centroid.x); w=W.get(t,[])
        if len(w)==len(Q): L=w
        else:
            note.append('mark'+t); L=[min(an,key=lambda i:abs(an[i]-q.centroid.x)) for q in Q] if an else [next(i for i,z in enumerate(ls) if z[0]=='ر')]*len(Q)
        for i,q in zip(L,Q): (ra if ls[i][0]=='ر' else ink).append(q)
    return ra,ink,note
if __name__=='__main__':
    O=pickle.load(open('words.pkl','rb')); A=pickle.load(open('ass.pkl','rb')); st=collections.Counter(); ex=collections.defaultdict(list); P={}
    for o in O:
        if o[1] not in A: continue
        ra,ink,note=parts(o,A); P[o[1]]=(ra,ink,note)
        k=('ra' if ra else '')+('+ink' if ink else ''); st[k]+=1
        for n in note: st[n]+=1; ex[n].append((o[1],o[3]))
    print(st); [print(n,v[:25]) for n,v in ex.items() if n!='cut']
    pickle.dump(P,open('parts.pkl','wb'))
