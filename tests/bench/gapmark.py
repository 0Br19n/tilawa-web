# words passed over without a report (one to three): how many are really wrong, and what the engine itself says of them
import json,glob,os,collections
P='/home/claude/app/web2/'; WW=[x.split('|') for x in json.load(open(P+'public/v1/words-v3.json'))['a']]
ID={(int(x[0]),int(x[1])):i for i,x in enumerate(WW)}; cum=[0]
for x in WW: cum.append(cum[-1]+len(x[2].split(' ')))
o=lambda w: cum[ID[(w[0],w[1])]]+w[2]
def gaps(E):
    last=None; run=0; g=[]
    for t,e in E:
        if e['type']!='p' or e['state']!='locked' or not e['o']: continue
        w=e['o'][0]['w']; f=e['o'][0]['f']
        if last:
            d=o(w)-o(last)
            if 2<=d<=4 and run>=6 and w[0]==last[0]: g.append((t,o(last)+1,o(w)-1,o(f)>o(last)+1,e['o'][0]['cost']))
            run=run+d if 0<=d<=4 else 0
        last=w
    return g
C=collections.Counter(); D=[]
allp=collections.Counter()
for f in sorted(glob.glob('/tmp/bench/w/*.ev')):
    n=f[:-3]; R=json.load(open(n+'.json')); E=json.load(open(f)); base=o([R['s'],R['a'],0]); bad=set(base+p for p in R['pick']); g=gaps(E); k=R['kind']
    ck={}
    for t,e in E:
        if e['type']=='checker' and e['l']: ck.setdefault(o(e['l']),[]).append((t,e['state'],e['cls']))
    said={}
    for t,e in E:
        if e['type']=='p' and e['state']=='locked' and e['o']: said.setdefault(o(e['o'][0]['w']),t)
    for t,a,b,anew,c in g:
        for x in range(a,b+1):
            later=any(o(e['o'][0]['w'])==x and tt>t for tt,e in E if e['type']=='p' and e['state']=='locked' and e['o'])
            if later: C[k,'read later']+=1; continue
            st=[s for s in ck.get(x,[])]; eng='confirmed' if any(s[1]=='confirmed' for s in st) else 'suspected' if any(s[1]=='suspected' for s in st) else 'silent'
            tr='exact' if x in bad else 'beside' if (x-1 in bad or x+1 in bad) else 'far'
            C[k,f'gap{b-a+1}','anew' if anew else 'same',tr,eng]+=1
    if k in('omit','sub'):
        for p in R['pick']:
            x=base+p; T=dict((w,(q,r)) for w,q,r in R['t'])[p]; 
            st=[s for s in ck.get(x,[])]; ing=any(a<=x<=b for _,a,b,_,_ in g); near=any(a<=x+1 and b>=x-1 for _,a,b,_,_ in g)
            allp[k,'confirmed' if any(s[1]=='confirmed' for s in st) else 'suspected' if any(s[1]=='suspected' for s in st) else 'silent','in a gap' if ing else 'beside a gap' if near else 'no gap']+=1
for a,b in sorted(C.items()): print(a,b)
print('--- each wrong word'); 
for a,b in sorted(allp.items()): print(a,b)
print('--- the real recordings, read right')
for f in sorted(glob.glob('/tmp/bench/j/*.ev')):
    if 'sh_' in f or 'lt_' in f: continue
    g=gaps(json.load(open(f)))
    if g: print(os.path.basename(f)[:-3],[(round(t,1),WW[next(i for i,c in enumerate(cum) if c>=a)-1][:2],a-cum[next(i for i,c in enumerate(cum) if c>=a)-1],b-a+1,'anew' if an else 'same') for t,a,b,an,c in g])
