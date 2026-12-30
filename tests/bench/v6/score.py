# planted: per kind, caught / false on right words, per engine dir. usage: score.py <in> <dir>...
import json,glob,os,sys,collections
I=sys.argv[1]; D=sys.argv[2:]
LEX=('wrong_word','omitted_word','skipped_passage','added_word')
common=None
for d in D:
    s={os.path.basename(f)[:-3] for f in glob.glob(d+'/*.ev')}; common=s if common is None else common&s
print('files',len(common))
def fin(E):
    F={}
    for t,e in E:
        if e['type']=='checker': F[e['id']]=(t,e)
    return F
for d in D:
    N=collections.Counter(); H=collections.Counter(); X=collections.Counter(); U=collections.Counter(); P=collections.Counter(); PF=collections.Counter(); W=0; sec=0; lat=[]
    for n in sorted(common):
        R=json.load(open(f'{I}/{n}.json')); E=json.load(open(f'{d}/{n}.ev')); k=R['kind']; F=fin(E); sec+=R['t'][-1][2] or 0
        lx=[(e['l'],e['state'],e['cls'],t) for t,e in F.values() if e['cls'] in LEX and e.get('l')]
        conf=[x for x in lx if x[1]=='confirmed']; unc=[x for x in lx if x[1]=='uncertain']
        near=lambda l: l[0]==R['s'] and l[1]==R['a'] and any(p-1<=l[2]<=p+2 for p in R['pick'])
        for p in R['pick']:
            N[k]+=1
            if any(l[:2]==[R['s'],R['a']] and p-1<=l[2]<=p+2 for l,_,_,_ in conf): H[k]+=1
            elif any(l[:2]==[R['s'],R['a']] and p-1<=l[2]<=p+2 for l,_,_,_ in unc): U[k]+=1
        X[k]+=sum(not near(l) for l,_,_,_ in conf); P[k]+=sum(not near(l) for l,_,_,_ in unc)
        W+=sum(1 for x in R['t'] if x[1] is not None)
    print('==',d)
    for k in sorted(set(N)|set(X)|{'ok','mid'}): print(f'  {k:6} planted {N[k]:4} caught {H[k]:4} ({100*H[k]/max(1,N[k]):.0f}%)  only-uncertain {U[k]:4} | false marks {X[k]:3}  false-uncertain {P[k]:3}')
    print(f'  all: caught {sum(H.values())}/{sum(N.values())} = {100*sum(H.values())/max(1,sum(N.values())):.1f}%, with uncertain {100*(sum(H.values())+sum(U.values()))/max(1,sum(N.values())):.1f}%, false {sum(X.values())} (+{sum(P.values())} uncertain) of {W} words')
