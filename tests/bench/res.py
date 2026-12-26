import json,glob,os
P='/home/claude/app/web2/'
for f in sorted(glob.glob('/tmp/bench/w/*.ev')+glob.glob('/tmp/bench/j/*.ev')):
    E=json.load(open(f)); R=json.load(open(f[:-3]+'.json')) if '/w/' in f else None; last=None; g=[]
    for t,e in E:
        if e['type']=='p' and e['state']=='locked' and e['o']:
            w=e['o'][0]['w']
            if last and w[:2]==last[:2] and 2<=w[2]-last[2]<=4: g+=[(w[0],w[1],x,t) for x in range(last[2]+1,w[2])]
            last=w
    for s,a,x,t in g:
        h=[(round(tt,1),e['cls'],e['state']) for tt,e in E if e['type']=='checker' and e['l']==[s,a,x] and e['cls'] in('omitted_word','wrong_word','skipped_passage')]
        if any(y[2]=='resolved' for y in h) and not any(y[2]=='confirmed' for y in h): print(os.path.basename(f)[:-3],x,round(t,1),h, 'WRONG' if R and (x in R['pick'] or x-1 in R['pick'] or x+1 in R['pick']) else 'right?')
