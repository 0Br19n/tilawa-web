import pickle,re,collections,numpy as np
from shapely.geometry import Polygon,MultiPolygon,LineString,box
from shapely.ops import unary_union,split
from shapely import affinity
HV=set('خصضغطقظ'); NOJ=set('اأإآٱدذرزوؤءةىـ')-{'ى','ـ'}|{'ٰ'}
MK=re.compile('[\u064b-\u0652\u0670\u06d6-\u06ed\u0653-\u065f\u08d0-\u08ff]')
def letters(t):
    out=[]
    for ch in t:
        if ch==' ' : out.append([' ','']); continue
        if ch=='ـ': continue
        if MK.match(ch): 
            if out: out[-1][1]+=ch
        else: out.append([ch,''])
    return out
F,D,K,SH,SK='\u064e','\u064f','\u0650','\u0651','\u06e1'
def heavy_in(ls,i):
    c,m=ls[i]
    if c in HV: return not (c in 'قط' and (SK in m or '\u0652' in m))
    return False
def contours(cs):
    P=[]
    for c in cs:
        p=Polygon(c).buffer(0) if len(c)>3 else None
        if p is None or p.is_empty: continue
        P.append((p,c))
    return P
def pieces(cs):
    """solid pieces (their holes kept) of the layer"""
    from shapely import make_valid
    seen=set(); cc=[]
    for c in cs:
        h=(len(c),round(float(c[:,0].min())),round(float(c[:,1].min())),round(float(c[:,0].max())))
        if len(c)>3 and h not in seen: seen.add(h); cc.append(c)
    def ok(p):
        if p.is_valid: return p
        q=make_valid(p); G=[g for g in getattr(q,'geoms',[q]) if g.geom_type=='Polygon' or g.geom_type=='MultiPolygon']; G=[z for g in G for z in getattr(g,'geoms',[g])]
        return max(G,key=lambda g:g.area) if G else q
    ps=sorted([ok(Polygon(c)) for c in cc],key=lambda p:-p.area); out=[]
    for p in ps:
        for q in out:
            if q[0].buffer(1).contains(p): q[1].append(p); break
        else: out.append([p,[]])
    return [q.difference(unary_union(h)) if h else q for q,h in out]
