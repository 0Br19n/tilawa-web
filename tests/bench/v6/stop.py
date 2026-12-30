# when would the follow stop for ayahs passed over: 7.68 (the engine's place two words into where the reading went on, or its mistake told), and the ear
import json,glob,os,sys,collections
from rules import tell,V
rule=V['c.85 l20 p.35']
for D,I,EJ in ((sys.argv[i:i+3]) for i in range(1,len(sys.argv),3)):
    G=json.load(open(EJ)); A=collections.defaultdict(lambda:[0,[],[],[]])
    for f in sorted(glob.glob(D+'/sk[1235]*.ev')):
        n=os.path.basename(f)[:-3]; R=json.load(open(f'{I}/{n}.json')); k=n[:3]; E=json.load(open(f)); g=R['gone']; nx=g[-1]+1; t0=next(x[1] for x in R['t'] if x[0]==nx); a=A[k]; a[0]+=1
        seen=[]; e1=None
        for t,e in E:
            if e['type']=='p' and e['state']=='locked' and e['o'] and t>t0:
                w=e['o'][0]['w']
                if w[0]==R['s'] and w[1]>=nx and w not in seen: seen.append(w)
                if len(seen)>=2: e1=t; break
        m=[t for t,e,_ in tell(E,rule) if e['cls'] in('omitted_word','skipped_passage') and e['l'][0]==R['s'] and g[0]-1<=e['l'][1]<=nx and t>t0]
        old=min([x for x in (e1,min(m) if m else None) if x is not None],default=None)
        ear=[x[1] for x in G.get(n,[]) if x[0]=='gap' and t0-1<x[1]]
        if old is not None: a[1].append(old-t0)
        if ear: a[2].append(ear[0]-t0)
        b=[x for x in (old,ear[0] if ear else None) if x is not None]
        if b: a[3].append(min(b)-t0)
    q=lambda l:(sorted(l)[len(l)//2],sorted(l)[int(len(l)*.9)],max(l)) if l else (0,0,0)
    for k,a in A.items(): print(D,k,a[0],'| 7.68:',len(a[1]),'%.1f/%.1f/%.1f'%q(a[1]),'| ear:',len(a[2]),'%.1f/%.1f/%.1f'%q(a[2]),'| both:',len(a[3]),'%.1f/%.1f/%.1f'%q(a[3]))
