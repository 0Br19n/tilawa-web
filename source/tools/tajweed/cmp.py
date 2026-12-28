import pickle,collections,sys,numpy as np
from blobs import blobs,frame
from multiprocessing import Pool
BX=pickle.load(open('boxes.pkl','rb')); PG=collections.defaultdict(list)
for o in BX: PG[o[0]].append(o)
PL=pickle.load(open('plan.pkl','rb'))
def clus(items,gap):
    """items (colour,x0,x1,size,tag) of one line, x growing leftwards → clusters of one colour"""
    out=[]
    for c in {i[0] for i in items}:
        cur=None
        for it in sorted([i for i in items if i[0]==c],key=lambda i:i[1]):
            if cur and it[1]<=cur[2]+gap and it[4]==cur[4]: cur[2]=max(cur[2],it[2]); cur[3]+=it[3]
            else: cur=[*it]; out.append(cur)
    return sorted(out,key=lambda i:(i[1]+i[2])/2)
def fontside(p):
    L=collections.defaultdict(list)
    for o in PG[p]: L[o[2]].append(o)
    W=max(sum(o[4] for o in l) for l in L.values()); res=[]
    for ln,l in L.items():
        tot=sum(o[4] for o in l); g=(W-tot)/max(1,len(l)-1) if tot>W*.72 else W*.012; u=0; its=[]
        if tot<=W*.72: u=(W-tot-g*(len(l)-1))/2
        for o in l:
            adv=o[4]; f=lambda x:(u+adv-x)/W
            m,sp=PL.get(o[1],({},None)); seen=set()
            def put(cc,bs):
                for b in bs:
                    if abs(b[4])>9000 and (cc,b) not in seen: seen.add((cc,b)); its.append((cc,f(b[1]),f(b[0]),abs(b[4]),o[1]))
            for c,bs in o[5]:
                c0=c; c=m.get(c,c)
                if c in(0,15,13,14) or c>9 or not bs or (sp and c0 in sp[0]): continue
                put(2 if c==1 else c,bs)
            if sp:
                bb=lambda Q:[(int(q.bounds[0]),int(q.bounds[2]),int(q.bounds[1]),int(q.bounds[3]),int(q.area)) for q in Q if not q.is_empty]
                if sp[0]==(8,): put(8,bb(sp[2]))
                else: put(7,bb(sp[1]))
            u+=adv+g
        res+=[(ln+(k[1]+k[2])/2,k[0],k[4],k[3],k[2]-k[1]) for k in clus(its,.02)]
    return sorted(res)
def printside(p):
    lines=collections.defaultdict(list); ok={o[2] for o in PG[p]}
    for b in blobs(p):
        ln=b[1]
        if ln not in ok: continue
        lines[ln].append((b[0],(993-b[3]-b[5]-8)/977,(993-b[3]-8)/977,b[7],0))
    res=[]
    for ln,its in lines.items():
        for k in clus(its,.012):
            if k[3]>=(30 if k[0]!=2 else 45): res.append((ln+(k[1]+k[2])/2,k[0],0,k[3],k[2]-k[1]))
    return sorted(res)
def align(A,B):
    n,m=len(A),len(B); INF=1e9; D=np.full((n+1,m+1),INF); T=np.zeros((n+1,m+1),np.int8); D[0,:]=np.arange(m+1)*.6; D[:,0]=np.arange(n+1)*.8; T[0,:]=2; T[:,0]=1
    for i in range(1,n+1):
        for j in range(1,m+1):
            d=abs(A[i-1][0]-B[j-1][0]); c=(0 if A[i-1][1]==B[j-1][1] else .9)+min(d*4,3); v=(D[i-1,j-1]+c,D[i-1,j]+.8,D[i,j-1]+(.6 if B[j-1][3]>60 else .3)); k=int(np.argmin(v)); D[i,j]=v[k]; T[i,j]=k
    i,j=n,m; R=[]
    while i or j:
        k=T[i,j] if i and j else (1 if i else 2)
        if k==0: R.append((A[i-1],B[j-1])); i-=1;j-=1
        elif k==1: R.append((A[i-1],None)); i-=1
        else: R.append((None,B[j-1])); j-=1
    return R[::-1]
def one(p): return p,align(fontside(p),printside(p))
if __name__=='__main__':
    if len(sys.argv)>1:
        tx={o[1]:o[3] for o in BX}
        for a,b in one(int(sys.argv[1]))[1]:
            if not(a and b and a[1]==b[1]): print(a and (round(a[0],3),a[1],a[2],tx[a[2]],round(a[4],3)),b and (round(b[0],3),b[1],b[3],round(b[4],3)))
    else:
        with Pool(2) as q: R=dict(q.imap_unordered(one,range(3,605),8))
        pickle.dump(R,open('cmp.pkl','wb'))
        st=collections.Counter((a and a[1],b and b[1]) for r in R.values() for a,b in r); print(st.most_common(60))
