# every kind of mistake: how often it is told (the engine's own word, or 7.56's rule for a word passed over), and how often nothing is said
import json,glob,os,collections,re
P='/home/claude/app/web2/'; WW={(int(x.split('|')[0]),int(x.split('|')[1])):x.split('|')[2].split(' ') for x in json.load(open(P+'public/v1/words-v3.json'))['a']}
bare=lambda w: re.sub('[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]','',w)
C=collections.defaultdict(collections.Counter); S=[]; far=collections.Counter(); N=collections.Counter()
for f in sorted(glob.glob('/tmp/bench/w/*.ev')):
    R=json.load(open(f[:-3]+'.json')); E=json.load(open(f)); k=R['kind']; n=os.path.basename(f)[:-3]
    if k in('ok','mid'): continue
    pos=[(t,e['o'][0]['w'][2]) for t,e in E if e['type']=='p' and e['state']=='locked' and e['o'] and e['o'][0]['w'][:2]==[R['s'],R['a']]]
    fin={}
    for t,e in E:
        if e['type']=='checker' and e['cls'] in('wrong_word','omitted_word','skipped_passage','added_word') and e['l'][:2]==[R['s'],R['a']]: fin[e['id']]=(e['l'][2],e['state'],e['cls'])
    conf={w:c for w,s,c in fin.values() if s=='confirmed'}
    gap=[]
    for (t,a),(t2,b) in zip(pos,pos[1:]):
        if 2<=b-a<=4 and not any(w in conf for w in range(a,b+1)): gap+=[a+1]
    start=pos[0][1] if pos else 99
    N[k]+=len(R['pick'])
    for p in R['pick']:
        if p<start: C[k]['(before the lock)']+=1; continue
        r=range(p-1,p+3)
        if any(w in conf for w in r): C[k]['the engine tells']+=1
        elif any(w in gap for w in r): C[k]['7.56 tells']+=1
        else: C[k]['nothing said']+=1; S.append((k,bare(WW[(R['s'],R['a'])][p-1])))
for k in C: tot=sum(v for a,v in C[k].items() if a[0]!='('); print(k,dict(C[k]),'told %d%%'%round(100*(tot-C[k]['nothing said'])/tot))
L=collections.defaultdict(list)
for k,w in S: L[k].append(w)
for k in L: print(k,' '.join(L[k]))
print('=== were the unsettled ones told too')
T=collections.Counter(); 
for f in sorted(glob.glob('/tmp/bench/w/*.ev')):
    R=json.load(open(f[:-3]+'.json')); E=json.load(open(f)); k=R['kind']; fin={}
    for t,e in E:
        if e['type']=='checker' and e['cls'] in('wrong_word','omitted_word','added_word') and e['l'][:2]==[R['s'],R['a']]: fin[e['id']]=(e['l'][2],e['state'],e['cls'])
    unc=[w for w,s,c in fin.values() if s=='uncertain']; conf=[w for w,s,c in fin.values() if s=='confirmed']
    if k in('ok','mid'): T['right words']+=len([1 for x in R['t'] if x[1] is not None]); T['false']+=len(unc); continue
    for p in R['pick']:
        if not any(p-1<=w<=p+2 for w in conf) and any(p-1<=w<=p+2 for w in unc): T[k+' caught more']+=1
print(dict(T))
