import pickle,numpy as np,bisect,collections
A,B=pickle.load(open('glob.pkl','rb')); a=np.array([x[0] for x in A]); BC={c:np.array([x[0] for x in B if x[1]==c]) for c in range(2,10)}
off=np.arange(-6,6.001,.02); win=np.arange(0,602*15,2.0); S=np.zeros((len(win),len(off)))
for w,x in enumerate(win):
    i,j=np.searchsorted(a,[x-.7,x+2.7]); 
    for t in A[i:j]:
        c=BC[t[1]]; k0,k1=np.searchsorted(c,[t[0]-6.1,t[0]+6.1]); d=c[k0:k1]-t[0]
        if len(d): S[w]+=np.exp(-((off[:,None]-d[None])/.03)**2).max(1)/(1+.0*len(d))
    S[w]/=max(1,j-i)
# the offset's path: small drifts are free, jumps cost
V=S[0].copy(); back=[]; n=len(off)
for w in range(1,len(win)):
    lo=V.max()-.5; best=np.full(n,lo); bi=np.full(n,V.argmax())
    for k in range(-6,7):
        s=np.roll(V,k)-abs(k)*.01; s[:max(0,k)]=-9; 
        if k<0: s[k:]=-9
        m=s>best; best[m]=s[m]; bi[m]=np.arange(n)[m]-k
    back.append(bi); V=best+S[w]
p=[int(V.argmax())]
for b in back[::-1]: p.append(int(b[p[-1]]))
p=p[::-1]; o=off[p]; print('mean score',np.mean([S[w,p[w]] for w in range(len(win))]), 'jumps',int((abs(np.diff(o))>.15).sum())); lowq=[(int(win[w]/15)+3,round(S[w,p[w]],2)) for w in range(len(win)) if S[w,p[w]]<.6]; print(len(lowq),lowq[:80])
of=np.interp(a,win+1,o); A2=[(x[0]+y,)+tuple(x[1:]) for x,y in zip(A,of)]; b=np.array([x[0] for x in B])
order=np.argsort([x[0] for x in A2],kind='stable'); 
# banded alignment
N,M=len(A2),len(B); INF=1e9; W=60; lo=[max(0,bisect.bisect(b,A2[i][0])-W) for i in range(N)]; 
for i in range(1,N): lo[i]=max(lo[i],lo[i-1])
lo=[0]+lo; D=np.full((N+1,2*W+1),INF); T=np.zeros((N+1,2*W+1),np.int8); D[0]=np.arange(2*W+1)*.6; T[0]=2
for i in range(1,N+1):
    x=A2[i-1]
    for q in range(2*W+1):
        j=lo[i]+q
        if j>M: break
        pj=j-lo[i-1]; v0=v1=v2=INF
        if j>0 and 0<=pj-1<=2*W:
            y=B[j-1]; v0=D[i-1,pj-1]+(0 if x[1]==y[1] else .9)+min(abs(x[0]-y[0])*8,3)
        if 0<=pj<=2*W: v1=D[i-1,pj]+.8
        if q>0: v2=D[i,q-1]+(.6 if B[j-1][3]>60 else .3)
        if v0<=v1 and v0<=v2: D[i,q]=v0
        elif v1<=v2: D[i,q]=v1; T[i,q]=1
        else: D[i,q]=v2; T[i,q]=2
i=N; j=M; j=min(j,lo[N]+2*W); R=[]
while i>0:
    k=T[i,j-lo[i]]
    if k==0: R.append((A2[i-1],B[j-1])); i-=1;j-=1
    elif k==1: R.append((A2[i-1],None)); i-=1
    else: R.append((None,B[j-1])); j-=1
R=R[::-1]; pickle.dump((R,win,o),open('g.pkl','wb'))
print('font marks',N,'same colour',sum(1 for x,y in R if x and y and x[1]==y[1])/N)
