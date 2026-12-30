import json,glob,os,collections,sys
from rules import tell,V
D,I,EJ=sys.argv[1:4]; G=json.load(open(EJ)); rule=V['c.85 l20 p.35']
O=lambda k:tuple(map(int,k.split(':')))
r={'app now':[set(),collections.Counter(),[]],'ear':[set(),collections.Counter(),[]],'both':[set(),collections.Counter(),[]]}; KN=collections.Counter(); N=0; F={'app now':0,'ear':0}
for n,gs in G.items():
    R=json.load(open(f'{I}/{n}.json')); T={x[0]:x for x in R['t']}; pick=R['pick']; N+=len(pick); KN[R['kind']]+=len(pick)
    nx=lambda p: next((x[1] for x in R['t'] if x[0]>p and x[1] is not None),0)
    first=collections.defaultdict(dict)
    if os.path.exists(f'{D}/{n}.ev'):
        for t,e,k in tell(json.load(open(f'{D}/{n}.ev')),rule):
            q=[p for p in pick if e['l'][:2]==[R['s'],R['a']] and p-1<=e['l'][2]<=p+2]
            for p in q: first[p].setdefault('app now',t)
            if not q: F['app now']+=1
    for ty,t,a,b,m in gs:
        if ty!='gap': continue
        a,b=O(a),O(b); q=[p for p in pick if a<(R['s'],R['a'],p+1) and b>(R['s'],R['a'],p-1)]
        for p in q: first[p].setdefault('ear',t)
        if not q: F['ear']+=1
    for p,d in first.items():
        for k in ('app now','ear'):
            if k in d: r[k][0].add((n,p)); r[k][1][R['kind']]+=1; r[k][2].append(d[k]-nx(p))
        r['both'][0].add((n,p)); r['both'][1][R['kind']]+=1; r['both'][2].append(min(d.values())-nx(p))
for k,(H,K,l) in r.items():
    l.sort(); print(f'{k:8} {100*len(H)/N:.1f}%  median {l[len(l)//2]:.1f}s 90% {l[int(len(l)*.9)]:.1f}s ',{x:f'{100*K[x]/KN[x]:.0f}%' for x in KN if KN[x]},'false',F.get(k))
