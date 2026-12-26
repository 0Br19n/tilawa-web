import json,glob,os,bisect
P='/home/claude/app/web2/'
W=[tuple(map(int,x.split('|')[:2])) for x in json.load(open(P+'public/v1/words-v3.json'))['a']]; ID={k:i+1 for i,k in enumerate(W)}
NW={i+1:len(x.split('|')[2].split(' ')) for i,x in enumerate(json.load(open(P+'public/v1/words-v3.json'))['a'])}
ps=json.load(open(P+'src/meta.json'))['pageStart']
pg=lambda i: bisect.bisect_right(ps,i)
rows=[]
for f in sorted(glob.glob('/tmp/bench/w/*.ev')):
    n=f[:-3]; R=json.load(open(n+'.json')); E=json.load(open(f)); T={w:(b,e) for w,b,e in R['t']}; id0=ID[(R['s'],R['a'])]
    open_=pg(id0) if NW[id0]<100 else None
    lock=next((t for t,e in E if e['type']=='p' and e['state']=='locked'),99)
    for t,e in E:
        if t>=lock: break
        if e['type']!='p' or e['state'] in('lost','acquiring') or not e['o']: continue
        onp=[o for o in e['o'] if (o['w'][0],o['w'][1]) in ID and pg(ID[(o['w'][0],o['w'][1])])==pg(id0)]
        o=e['o'][0]; i=ID.get((o['w'][0],o['w'][1]))
        if i is None or pg(i)!=pg(id0): continue
        right=i==id0 and o['w'][2] in T and T[o['w'][2]][0] is not None and T[o['w'][2]][0]<=t+.05
        fromok=i==id0 and o['f'][1]==R['a'] and o['f'][2]>=R['lo']
        rows.append((right and fromok,e['n'],len(onp),o['w'][2]-o['f'][2]+1 if o['w'][1]==o['f'][1] else 9,round(o['cost'],2),round(o['c'],2),round(lock-t,1),os.path.basename(n),o['w'],o['f'],t))
print('shown now before the lock: right',sum(r[0] for r in rows),'wrong',sum(not r[0] for r in rows))
for r in rows:
    if not r[0]: print(r)
for nm,ok in {'n==1':lambda r:r[1]==1,'n<=3':lambda r:r[1]<=3,'span>=2 cost<=.1':lambda r:r[3]>=2 and r[4]<=.1,'span>=3 cost<=.1':lambda r:r[3]>=3 and r[4]<=.1,'c>=.5 span>=3':lambda r:r[3]>=3 and r[5]>=.5,'span>=3 cost 0':lambda r:r[3]>=3 and r[4]==0}.items():
    s=[r for r in rows if ok(r)]; fs={}
    for r in s:
        if r[0]: fs.setdefault(r[7],r[6])
    print(nm,'right',sum(r[0] for r in s),'wrong',sum(not r[0] for r in s),'files helped',len(fs),'mean s earlier',round(sum(fs.values())/max(1,len(fs)),1))
