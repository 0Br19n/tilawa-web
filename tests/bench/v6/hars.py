import json,glob,os,collections
LEX=('wrong_word','omitted_word','skipped_passage','added_word')
def go(D,thr):
    H=0;N=0;F=0;W=0;K=collections.Counter();lexhit=0
    for f in glob.glob(D+'/*.ev'):
        n=os.path.basename(f)[:-3]; R=json.load(open(f'har/{n}.json')); L={}
        for t,e in json.load(open(f)):
            if e.get('cls') and e['type']=='checker': L[e['id']]=e
        P={p:False for p in R['pick']}; W+=len(R['t'])
        for e in L.values():
            if e['state']!='confirmed': continue
            lah=e['cls'] not in LEX
            if lah and (e['c'] or 0)<thr: continue
            hit=[p for p in P if e['l'][:2]==[R['s'],R['a']] and abs(e['l'][2]-p)<=1]
            if hit:
                for p in hit: P[p]=True
                K[e['cls']]+=1
            elif lah: F+=1
        H+=sum(P.values()); N+=len(P)
    print(D,'thr',thr,f'caught {H}/{N}','false lahn',F,'of',W,dict(K))
for t in (0,.5,.7,.8,.85,.9,.93,.95): go('out/har6',t)
go('out/har3',0)
