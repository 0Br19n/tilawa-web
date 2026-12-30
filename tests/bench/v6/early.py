# the early verdict (0.5, 1, 2 s after the suspicion) against the truth of the planted recordings
import json,glob,os,sys,collections
I,D=sys.argv[1:3]; LEX=('wrong_word','omitted_word','skipped_passage','added_word')
fs=sorted(glob.glob(D+'/*.ev')); print('files',len(fs))
def cond(cls,v,L):
    if v['r']=='none': return False
    return v.get('llr',-99)>=L.get(cls,1e9)
RULES={'gate':lambda e:e['state']=='keep','gate|llr':lambda e:e['state']=='keep' or cond(e['cls'],e['v'],{'wrong_word':10,'omitted_word':15,'added_word':8}),'llr30':lambda e:e['v'].get('llr',-99)>=30}
N=0; W=0; tot=collections.Counter()
ALL=collections.defaultdict(lambda:[set(),collections.Counter(),[],[]])
for f in fs:
    n=os.path.basename(f)[:-3]; R=json.load(open(f'{I}/{n}.json')); E=json.load(open(f)); T={x[0]:x for x in R['t']}
    N+=len(R['pick']); W+=sum(1 for x in R['t'] if x[1] is not None)
    for p in R['pick']: tot[R['kind']]+=1
    pk=lambda l:[p for p in R['pick'] if l[:2]==[R['s'],R['a']] and p-1<=l[2]<=p+2]
    last={}
    for t,e in E:
        if e['type']=='checker': last[e['id']]=e['state']
    for name,r in RULES.items():
        for at in(50,100,200):
            A=ALL[(name,at)]
            for t,e in E:
                if e['type']=='early' and e['cls'] in LEX and e['ob']==at and r(e):
                    q=pk(e['l'])
                    if q:
                        for p in q:
                            if (n,p) not in A[0]: A[0].add((n,p)); A[1][R['kind']]+=1; A[2].append(t-(T.get(p,[0,0,t])[2] or t))
                    else: A[3].append((n,e['cls'],e['l'][2],round(e['v'].get('llr',0)),round(e['v']['p'],2),last.get(e['id'])))
                if e['type']=='checker' and e['state']=='confirmed' and e['cls'] in LEX and at==100:
                    pass
print('planted',N,dict(tot),'right words',W)
for k,(h,c,l,x) in ALL.items():
    l=sorted(l); print(k,f'caught {len(h)} = {100*len(h)/N:.1f}%',dict(c),'| after the word: %.1f / %.1f s'%(l[len(l)//2],l[int(len(l)*.9)]) if l else '','| false',len(x))
print(ALL[('gate',100)][3][:20]); print(ALL[('gate|llr',100)][3][:20])
