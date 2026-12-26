import json,glob,os,collections
G=[];first=[];amb=[];rep=collections.Counter()
for f in sorted(glob.glob('/tmp/bench/w/*.ev')):
    n=f[:-3]; R=json.load(open(n+'.json')); E=json.load(open(f)); T={w:(b,e) for w,b,e in R['t']}; pick=set(R['pick'])
    last=None; lc=0; locked=False
    for t,e in E:
        if e['type']!='p' or not e['o']: continue
        o=e['o'][0]; s,a,w=o['w']; here=(s,a)==(R['s'],R['a'])
        if not locked:
            if e['state']=='ambiguous':
                if here:
                    lead=[x for x in range(1,w+1) if x not in T or T[x][0] is None or T[x][0]>t]
                    span=[x for x in range(o['f'][2] if o['f'][1]==a else 1,w+1) if x not in T or T[x][0] is None or T[x][0]>t]
                    amb.append((os.path.basename(n),round(t,1),w,o['f'][2],e['n'],round(o['c'],2),round(o['cost'],2),len(lead),len(span)))
            if e['state']=='locked':
                locked=True; spoken=max([x for x in T if T[x][0] is not None and T[x][0]<=t] or [0])
                first.append((os.path.basename(n),round(t,1),here,w,o['f'][2],R['lo'],spoken,round(o['c'],2),round(o['cost'],2)))
        if e['state']!='locked' or not here: 
            continue
        if last and w-last==2 and lc is not None:
            m=w-1; G.append((R['kind'],m in pick or (m in T and T[m][0] is None),round(lc,3),round(o['cost'],3),round(o['cost']-lc,3),os.path.basename(n),m,o['f'][2]>m))
        last=w; lc=o['cost']
json.dump([G,first,amb],open('/tmp/bench/an.json','w'))
print('first locks',len(first),'wrong place',[x for x in first if not x[2]])
print('origin inside, start later than origin fill false:',[x for x in first if x[2] and x[5]>1][:40])
print('ambiguous on the ayah',len(amb),'with unread words if filled from the start',sum(x[7]>0 for x in amb),'from the evidence',sum(x[8]>0 for x in amb))
for x in amb: 
    if x[8]>0: print('  ',x)
g=[x for x in G if not x[7]]
print('gaps of one',len(G),'anew',len(G)-len(g)); 
for thr in (0.03,0.06,0.08,0.1,0.12,0.15,0.2):
    tp=sum(x[1] and x[3]>thr for x in g); fn=sum(x[1] and x[3]<=thr for x in g); fp=sum((not x[1]) and x[3]>thr for x in g); tn=sum((not x[1]) and x[3]<=thr for x in g)
    print('cost after >',thr,'unsaid hidden',tp,'unsaid shown',fn,'said hidden',fp,'said shown',tn)
for thr in (0.0,0.02,0.04,0.06,0.1):
    tp=sum(x[1] and x[4]>thr for x in g); fn=sum(x[1] and x[4]<=thr for x in g); fp=sum((not x[1]) and x[4]>thr for x in g); tn=sum((not x[1]) and x[4]<=thr for x in g)
    print('rise >',thr,'unsaid hidden',tp,'unsaid shown',fn,'said hidden',fp,'said shown',tn)
