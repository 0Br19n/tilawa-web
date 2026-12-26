import json,glob,os,collections
C=collections.Counter(); D=[]; okc=[]
for f in sorted(glob.glob('/tmp/bench/w/*.ev')):
    n=f[:-3]; R=json.load(open(n+'.json')); E=json.load(open(f)); T={w:(b,e) for w,b,e in R['t']}; k0=R['kind']
    pos=[(t,e['o'][0]['w'][2],e['o'][0]['cost'],e['o'][0]['c']) for t,e in E if e['type']=='p' and e['state']=='locked' and e['o'] and e['o'][0]['w'][:2]==[R['s'],R['a']]]
    chk=collections.defaultdict(list)
    for t,e in E:
        if e['type']=='checker' and e['l'][:2]==[R['s'],R['a']]: chk[e['l'][2]].append((round(t,1),e['state'],e['cls']))
    fl=pos[0][0] if pos else 0
    if k0 in('ok','mid'):
        prev=None
        for t,w,c,cf in pos:
            if prev is not None and w!=prev[0]: okc.append((round(c-prev[1],3),c))
            prev=(w,c)
        continue
    for p in R['pick']:
        b,e=T[p]; at=b if b is not None else e
        if at<fl+1: C[k0,'before the lock']+=1; continue
        hit=[(t,c,cf) for t,w,c,cf in pos if w==p and t>=at-.3]
        pre=[c for t,w,c,cf in pos if w<p]; pc=pre[-1] if pre else 0
        ck=[(x,y) for q in (p-1,p,p+1) for x in chk.get(q,[]) for y in [q] if x[0]>=at-.3]
        cl=[x for x,y in ck if x[1]!='resolved']
        if not hit: C[k0,'not reported']+=1; continue
        near=[x for x in cl if x[0]<=hit[0][0]+1.5]
        C[k0,'reported, marked within 1.5 s' if near else 'reported, marked later' if cl else 'reported, never marked']+=1
        D.append((k0,os.path.basename(n),p,'dt',round(hit[0][0]-at,2),'cost',round(pc,3),'->',round(hit[0][1],3),near[:2] or cl[:2]))
for k,v in sorted(C.items()): print(k,v)
for d in D[:70]: print(d)
print('ok: words',len(okc),'cost rise>0.05',sum(x[0]>.05 for x in okc),'>0.1',sum(x[0]>.1 for x in okc),'cost>0.1',sum(x[1]>.1 for x in okc))
