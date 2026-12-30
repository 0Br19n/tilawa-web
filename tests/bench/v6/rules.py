import json,glob,os,collections,sys
LEX=('wrong_word','omitted_word','skipped_passage','added_word'); OM=('omitted_word','skipped_passage')
R0=lambda e:True
def mk(c,l,p,cw=0,lw=0,pw=0): return lambda e:(e['c']>=c and e['v']['llr']>=l and e['v']['p']>=p) if e['cls'] in OM else (e['c']>=cw and e['v']['llr']>=lw and e['v']['p']>=pw)
V={'all':R0,'c.85 l20 p.35':mk(.85,20,.35),'c.85 l25 p.4':mk(.85,25,.4)}
def tell(E,rule):
    res=set(); out=[]
    for t,e in E:
        if e.get('cls') not in LEX: continue
        if e['type']=='checker' and e['state']=='resolved': res.add(e['id'])
        if e['type']=='checker' and e['state']=='confirmed': out.append((t,e,'C'))
        if e['type']=='early' and e['ob']==50 and e['state']=='keep' and e['id'] not in res and rule(e): out.append((t,e,'E'))
    return out
for name,rule in V.items():
    s=name.ljust(14)
    for D,I in(('out/w6e','/tmp/bench/w'),('out/ph6e','phone')):
        H=set();He=set();N=0;F=set()
        for f in glob.glob(D+'/*.ev'):
            n=os.path.basename(f)[:-3]; R=json.load(open(f'{I}/{n}.json')); N+=len(R['pick'])
            for t,e,k in tell(json.load(open(f)),rule):
                q=[p for p in R['pick'] if e['l'][:2]==[R['s'],R['a']] and p-1<=e['l'][2]<=p+2]
                for p in q:
                    H.add((n,p)); 
                    if k=='E': He.add((n,p))
                if not q: F.add((n,tuple(e['l'])))
        s+=f' | {D[4:]}: caught {100*len(H)/N:.1f}% (early {100*len(He)/N:.1f}%) false {len(F)}'
    g=0;gc=0
    for f in glob.glob('out/g[0-9]*/*.ev'):
        for t,e,k in tell(json.load(open(f)),rule):
            if e['l'][:2]==[110,1]: continue
            if k=='E': g+=1
            else: gc+=1
    print(s,f'| right reading 255 min: early {g} engine {gc}')
