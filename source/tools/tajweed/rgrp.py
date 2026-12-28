import pickle,json,collections,sys,itertools,numpy as np
from lab import *
NJ=set('اأإآٱدذرزوؤءةى')
SKN='\u06e1\u0652'; FDS='\u064e\u064f\u064b\u064c\u08f0\u08f1\u0657\u065e\u06e4'; KS='\u0650\u064d\u08f2\u0656'
def kind(m):
    return 'T' if any(v in m for v in '\u064e\u064f\u064b\u064c\u08f0\u08f1\u0657\u065e') else 'k' if any(v in m for v in '\u0650\u064d\u08f2') else 's'
def seq(ls):
    """indices of base letters with colour-7 state: 1 sure,0 no,None maybe"""
    S=[]
    for i,(c,m) in enumerate(ls):
        if c in ' ء': S.append(0); continue
        if c in HV:
            sk=any(v in m for v in SKN); bare=(m=='' )
            S.append(1 if not(sk and c in 'قط') and not bare else None)
        elif c=='ر': k=kind(m); S.append({'T':1,'k':0,'s':None}[k])
        else: S.append(0)
    return S
def groups(ls,S):
    G=[];prev=None
    for i,(c,m) in enumerate(ls):
        if S[i]:
            j=prev is not None and S[prev] and ls[prev][0] not in NJ and prev==i-1
            if j: G[-1].append(i)
            else: G.append([i])
        prev=i
    return G
def split_small(cs):
    small=[];body=[]
    for q in pieces(cs):
        if q.is_empty or q.area<500: continue
        x0,y0,x1,y1=q.bounds; w,h=x1-x0,y1-y0
        (small if q.area<205000 else body).append(q)
    body.sort(key=lambda q:-q.bounds[2]); return small,body
def assign(o):
    ls=letters(o[3]); cs=[c for i,L in o[5] if i==7 for c in L]; small,body=split_small(cs); S=seq(ls)
    fr=[i for i,v in enumerate(S) if v is None]; R=[]
    last=max([i for i,(c,m) in enumerate(ls)],default=0)
    if ls and ls[-1][0]!=' ':
        # the last letter of an ayah may be coloured as in stopping: both ways
        if S[-1]is not None and (ls[-1][0]=='ر' or ls[-1][0] in HV): fr.append(len(ls)-1)
    for v in itertools.product([1,0],repeat=len(fr)):
        T=[x or 0 for x in S]
        for i,x in zip(fr,v): T[i]=x
        G=groups(ls,T)
        if len(G)==len(body): R.append((T,G))
    return ls,small,body,R
if __name__=='__main__':
    O=pickle.load(open('words.pkl','rb')); st=collections.Counter(); ex=collections.defaultdict(list)
    for o in O:
        if 'ر' not in o[3] or not any(i==7 for i,_ in o[5]): continue
        ls,sm,bd,R=assign(o); RR={tuple(i for i,(c,_) in enumerate(ls) if c=='ر' and T[i]) for T,G in R}
        k=len({json.dumps(G) for T,G in R}),len(RR); st[k]+=1; ex[k].append((o[1],o[3],len(bd)))
    for k,v in sorted(st.items()): print(k,v,ex[k][:12] if k!=(1,1) else '',ex[k][-3:])
    pickle.dump(dict(ex),open('ex.pkl','wb'))
