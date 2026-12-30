import json,glob,os,collections
LEX=('wrong_word','omitted_word','skipped_passage','added_word')
T=collections.defaultdict(list);F=[]
for D,I in(('out/w6e','/tmp/bench/w'),('out/ph6e','phone'),('out/ok6l',None),('out/j6e',None),('out/har6',None)):
    for f in glob.glob(D+'/*.ev'):
        n=os.path.basename(f)[:-3]
        if D=='out/j6e' and not n.startswith(('baq','bas','gh','lead','muh','mulk_h','mulk_o','ok','rc','yasin','wird','tq')): continue
        if D=='out/ok6l' and n.startswith(('ok_0','ok_1','ok_2','ok_3','ok_4','ok_5','mid')) : pass
        R=json.load(open(f'{I}/{n}.json')) if I else None; E=json.load(open(f)); res=set()
        for t,e in E:
            if e['type']=='checker' and e['state']=='resolved': res.add(e['id'])
            if e['type']=='early' and e['ob']==50 and e['state']=='keep' and e['cls'] in LEX and e['id'] not in res:
                v=e['v']; hit=R and e['l'][:2]==[R['s'],R['a']] and any(p-1<=e['l'][2]<=p+2 for p in R['pick'])
                r=(round(v['p'],2),round(v['llr']),round(e['c'],2))
                if hit: T[e['cls']].append(r)
                elif D!='out/har6' : F.append((D[4:],n,e['cls'],e['l'],r))
for c in T:
    p=sorted(x[0] for x in T[c]); l=sorted(x[1] for x in T[c]); q=sorted(x[2] for x in T[c]); print(c,len(p),'p',[p[int(len(p)*z)] for z in(0,.05,.1,.2,.5)],'llr',[l[int(len(l)*z)] for z in(0,.05,.1,.2,.5)],'conf',[q[int(len(q)*z)] for z in(0,.05,.1,.2,.5)])
print(len(F)); [print(*x) for x in F]
