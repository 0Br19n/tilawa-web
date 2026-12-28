import pickle,json,numpy as np,collections
from shapely.geometry import box
P=pickle.load(open('plan.pkl','rb')); S=16; INF=30000
def rows(G):
    """row → list of (x0,x1) of the pieces"""
    D=collections.defaultdict(list)
    for g in G:
        for a in getattr(g,'geoms',[g]):
            if a.geom_type!='Polygon' or a.is_empty: continue
            p=np.array(a.exterior.coords); x,y=p[:,0],p[:,1]; lo={};hi={}
            for i in range(len(p)-1):
                n=max(2,int(abs(y[i+1]-y[i])/6)+int(abs(x[i+1]-x[i])/40)+2)
                for t in np.linspace(0,1,n):
                    X=x[i]+(x[i+1]-x[i])*t; r=int((y[i]+(y[i+1]-y[i])*t)//S)
                    lo[r]=min(lo.get(r,1e9),X); hi[r]=max(hi.get(r,-1e9),X)
            for r in lo: D[r].append((lo[r],hi[r]))
    return D
def bands(a,O,pad=30):
    """rectangles that hold the pieces `a` and none of the others"""
    A=rows(a); R=sorted(A); out=[]; cur=None; miss=0
    for r in range(R[0],R[-1]+1):
        if r in A: aL=min(q[0] for q in A[r]); aR=max(q[1] for q in A[r])
        else: aL=aR=None
        oth=O.get(r,[])
        if aL is None:
            if cur is None: continue
            # nothing of ours: the band goes on only if nobody else is in it (or none can be kept out)
            gl,gh,fl,fh,r0,r1=cur; 
            for q in oth:
                if q[1]<=fl and q[0]<gh and q[1]>gl: gl=max(gl,q[1])
                elif q[0]>=gh and q[0]<fh: fh=min(fh,q[0])
                else:
                    if q[1]<gl or q[0]>fh: continue
                    out.append(cur); cur=None; break
                if gl>gh or fl>fh: out.append(cur); cur=None; break
            else: cur=[gl,gh,fl,fh,r0,r]
            continue
        mid=(aL+aR)/2; l=-INF; h=INF
        for q in oth:
            m=(q[0]+q[1])/2
            if m<mid: l=max(l,q[1])
            else: h=min(h,q[0])
        if l>aL: miss=max(miss,l-aL); l=aL
        if h<aR: miss=max(miss,aR-h); h=aR
        if cur:
            gl,gh,fl,fh,r0,r1=cur; n=[max(gl,l),min(gh,aL),max(fl,aR),min(fh,h),r0,r]
            if n[0]<=n[1] and n[2]<=n[3]: cur=n; continue
            out.append(cur)
        cur=[l,aL,aR,h,r,r]
    out.append(cur); rc=[]
    for gl,gh,fl,fh,r0,r1 in out:
        x0=-INF if gl==-INF else (gl+gh)/2 if gh-gl<2*pad else gh-max(pad,(gh-gl)*.4); x1=INF if fh==INF else (fl+fh)/2 if fh-fl<2*pad else fl+max(pad,(fh-fl)*.4)
        rc.append([x0,x1,r0*S,(r1+1)*S])
    # room above and below, where no one is
    for i,q in enumerate(rc):
        for side in (0,1):
            e=q[2+side]; step=-S if side==0 else S; n=0
            while n<6:
                r=int((e-S if side==0 else e)//S)
                if any(z[1]>q[0] and z[0]<q[1] for z in O.get(r,[])) : break
                e+=step; n+=1
            q[2+side]=e
    return rc,miss
out={}; st=collections.Counter(); bad=[]
for k,(m,sp) in P.items():
    if not sp: continue
    a=[g for g in sp[1] if not g.is_empty]; b=[g for g in sp[2] if not g.is_empty]; O=rows(b); best=None
    for G in ([a],[[g] for g in a]):
        rc=[];ms=0
        for g in G: r,x=bands(g,O); rc+=r; ms=max(ms,x)
        s=len(rc)+max(0,ms-6)*2
        if best is None or s<best[0]: best=(s,rc,ms)
    out[k]=best[1]; st[len(best[1])]+=1
    if best[2]>12: bad.append((k,round(best[2])))
print(sorted(st.items()),'overlap',len(bad),bad[:40]); pickle.dump(out,open('rects.pkl','wb'))
