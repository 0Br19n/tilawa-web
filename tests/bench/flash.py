# a word left out that the engine reports all the same: how long until it suspects it, and what comes between
import json,glob,os,statistics as st
rows=[];never=0;okgap=[]
for f in sorted(glob.glob('/tmp/bench/w/*.ev')):
    n=f[:-3]; R=json.load(open(n+'.json')); E=json.load(open(f)); T={w:(b,e) for w,b,e in R['t']}; k0=R['kind']
    pos=[(t,e['o'][0]['w'][2],e['o'][0]['cost']) for t,e in E if e['type']=='p' and e['state']=='locked' and e['o'] and e['o'][0]['w'][:2]==[R['s'],R['a']]]
    if k0 in('ok','mid'):
        for (t,w,c),(t2,w2,c2) in zip(pos,pos[1:]):
            if w2==w+1 and w in T and T[w][0] is not None: okgap.append((round(t2-t,2),round(t-T[w][1],2)))
        continue
    if k0!='omit': continue
    for p in R['pick']:
        b,e=T[p]; hit=[t for t,w,c in pos if w==p and t>=e-.3]
        if not hit or e<pos[0][0]+1: continue
        h=hit[0]
        sus=[(t,x['cls'],x['l'][2]) for t,x in E if x['type']=='checker' and x['l'][:2]==[R['s'],R['a']] and abs(x['l'][2]-p)<=1 and t>=h-.1 and x['state'] in('suspected','confirmed')]
        nx=[(round(t-h,2),w) for t,w,c in pos if t>h and w>p][:4]
        if not sus: never+=1; print('NEVER',os.path.basename(n),p,nx); continue
        rows.append((round(sus[0][0]-h,2),sus[0][1],sus[0][2]-p,os.path.basename(n),p,'next',nx))
rows.sort(); [print(r) for r in rows]
print('reported though left out',len(rows)+never,'never suspected',never)
d=[r[0] for r in rows]
for x in (.2,.3,.4,.5,.6,.8,1,1.5): print('hidden if held',x,'s:',sum(y<=x for y in d),'/',len(d)+never)
g=sorted(a for a,b in okgap); l=sorted(b for a,b in okgap)
print('correct words',len(g),'time to the next report: median',g[len(g)//2],'p75',g[len(g)*3//4],'p90',g[len(g)*9//10]); print('reported relative to the end of the word: p10',l[len(l)//10],'median',l[len(l)//2],'p90',l[len(l)*9//10])
