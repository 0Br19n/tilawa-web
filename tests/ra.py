import json,glob,sys,os
T=json.load(open('/home/claude/eng/truth.json'))
D=sys.argv[1]; full='-v' in sys.argv
tot=hit=stop=fal=0
for f in sorted(glob.glob(D+'/*.json')):
    r=json.load(open(f)); n=r['n']; m=[x for x in T.get(n,[]) if 'mistake' in x[0] or 'corrected' in x[0]]
    sm=[(k['cls'],k['s'],k['a'],k['w']) for k in (r.get('sess') or {}).get('mistakes',[])]
    H=[any(s==x[1] and a==x[2] and x[3]-2<=w<=x[4]+2 for c,s,a,w in sm) for x in m]
    F=[k for k in sm if not any(k[1]==x[1] and k[2]==x[2] and x[3]-2<=k[3]<=x[4]+2 for x in m)]
    st=[(t[0],t[2]) for i,t in enumerate(r['tl']) if t[1] and not (i and r['tl'][i-1][1])]
    tot+=len(m); hit+=sum(H); fal+=len(F)
    ear=[f"{e['type']} {':'.join(map(str,e['from'].values()))}→{':'.join(map(str,e['to'].values()))}" for t,e in r['ev'] if e['type'] in('gap',)]
    if full: print(f"{n} ayahs {len((r.get('sess') or {}).get('ayahs',[]))} | annotated {sum(H)}/{len(m)}", [x[0][:12]+f' {x[1]}:{x[2]}:{x[3]}-{x[4]}' for x,h in zip(m,H) if not h], '| other', F, '| stops', st, '| ear', ear)
print('annotated told',hit,'/',tot,'others',fal)
