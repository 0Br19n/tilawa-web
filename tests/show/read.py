# read.py <tag>: words shown before they were said, or never said
import json,sys,glob,os
tag=sys.argv[1]; V=len(sys.argv)>2; tot={}
for f in sorted(glob.glob(f'out/*{tag}.json')):
    n=os.path.basename(f)[:-len(tag+'.json')]; R=json.load(open(n+'.json')); O=json.load(open(f)); t0=O['t0']
    first={}; un={}
    for t,k,on in O['sh']:
        if k=='held' or not k.startswith(f"{R['s']}:{R['a']}:"): continue
        w=int(k.split(':')[2]); (first if on else un).setdefault(w,(t-t0)/1000)
        if not on and w in first: pass
    early=[];ghost=[];lat=[];miss=[];subs=[]
    for w,b,e in R['t']:
        t=first.get(w)
        if b is None:
            if t is not None: ghost.append((w,round(t-e,1),'taken back' if w in un else ''))
            continue
        if R['kind']=='sub' and w in R['pick']: 
            if t is not None: subs.append((w,round(t-b,1)))
            continue
        if t is None: miss.append(w); continue
        if t<b-0.05: early.append((w,round(t-b,2)))
        lat.append(t-e)
    lat.sort(); held=[(round((t-t0)/1000,1),on) for t,k,on in O['sh'] if k=='held' and (on or t-t0>1500)]
    a=tot.setdefault(R['kind'],[0]*6); a[0]+=len(R['t']);a[1]+=len(early);a[2]+=len(ghost);a[3]+=len(subs);a[4]+=len(miss);a[5]+=1
    print(n,'lat med',round(lat[len(lat)//2],2) if lat else '-','| early',early,'| omitted shown',ghost,'| replaced shown',subs,'| said not shown',miss if len(miss)<9 else len(miss),'| held',held,'| marks',[m for m in O['marks']])
print('kind: words, early, omitted shown, replaced shown, not shown, files'); [print(k,v) for k,v in tot.items()]
