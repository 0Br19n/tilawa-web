import pickle,collections,json
from rgrp import *
def tail(q):
    x0,y0,x1,y1=q.bounds; e=q.exterior if q.geom_type=='Polygon' else max(q.geoms,key=lambda g:g.area).exterior
    p=np.array(e.coords); t=p[p[:,0].argmin()]; b=q.intersection(box(x0,-9999,x0+160,9999)).bounds
    return t[1]<y0+330 and b[3]-b[1]<340 and y0<-250
def lone(q): return 205000<q.area<350000 and q.bounds[2]-q.bounds[0]<1700 and not len(getattr(q,'interiors',[]))
def cost(ls,body,T,G,has8):
    c=0
    for g,q in zip(G,body):
        r=ls[g[-1]][0]=='ر'; t=tail(q); l=lone(q)
        if r and not t: c+=2
        if len(g)==1 and r and not l: c+=3
        if len(g)>1 and l: c+=3
        if not r and l and t: c+=3
        if not r and t and ls[g[-1]][0] not in 'خغقضص' : c+=1
        if not r and t and q.bounds[1]>-900 and g[-1]<len(ls)-1 : c+=1
    if has8:
        for i,(ch,m) in enumerate(ls):
            if ch in 'قط' and T[i] and kind(m)=='s' : c+=1
    if T[-1] and ls[-1][0]=='ر' and kind(ls[-1][1])=='k': c+=.1
    return c
if __name__=='__main__':
    O=pickle.load(open('words.pkl','rb')); st=collections.Counter(); bad=[];out={}
    for o in O:
        if 'ر' not in o[3] or not any(i==7 for i,_ in o[5]): continue
        ls,sm,bd,R=assign(o); h8=any(i==8 for i,_ in o[5])
        C=sorted([(cost(ls,bd,T,G,h8),i) for i,(T,G) in enumerate(R)])
        if not C: st['none']+=1; continue
        tie=len(C)>1 and C[1][0]==C[0][0] and {i for i,x in enumerate(R[C[0][1]][0]) if x and ls[i][0]=='ر'}!={i for i,x in enumerate(R[C[1][1]][0]) if x and ls[i][0]=='ر'}
        st[(round(C[0][0]),'tie' if tie else '')]+=1
        if C[0][0]>=1 or tie: bad.append((o[1],o[3],C[:3],len(bd)))
        out[o[1]]=(R[C[0][1]])
    print(st); 
    import random; random.seed(1); print(*random.sample(bad,min(60,len(bad))),sep='\n')
    pickle.dump(out,open('ass.pkl','wb')); pickle.dump(bad,open('bad.pkl','wb'))
