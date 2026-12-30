import json,glob,os,sys,collections
LEX=('wrong_word','omitted_word','skipped_passage','added_word')
def run(I,D,modes):
    fs=sorted(glob.glob(D+'/*.ev'))
    for m in modes:
        H=set(); N=0; F=[]; K=collections.Counter(); KN=collections.Counter(); lat=[]
        for f in fs:
            n=os.path.basename(f)[:-3]; R=json.load(open(f'{I}/{n}.json')); T={x[0]:x for x in R['t']}; N+=len(R['pick']); KN[R['kind']]+=len(R['pick']); seen=set()
            for t,e in json.load(open(f)):
                if e.get('cls') not in LEX: continue
                ok=(e['type']=='checker' and e['state']=='confirmed') or ('early' in m and e['type']=='early' and e['ob']==50 and e['state']=='keep')
                if not ok: continue
                q=[p for p in R['pick'] if e['l'][:2]==[R['s'],R['a']] and p-1<=e['l'][2]<=p+2]
                for p in q:
                    if (n,p) not in H: H.add((n,p)); K[R['kind']]+=1; lat.append(t-(T.get(p,[0,0,t])[2] or t))
                k=tuple(e['l'])
                if not q and k not in seen: seen.add(k); F.append((n,e['cls'],k))
        lat.sort(); print(f'{D:18} {m:12} caught {len(H)}/{N} = {100*len(H)/N:.1f}%  false {len(F)}  said after the word: median {lat[len(lat)//2]:.1f}s, 90% {lat[int(len(lat)*.9)]:.1f}s ',{k:f'{100*K[k]/KN[k]:.0f}%' for k in KN if KN[k]})
if __name__=='__main__':
    run('/tmp/bench/w','/tmp/bench/v3e',['conf']); run('/tmp/bench/w','out/w6e',['conf','conf+early']); run('phone','out/ph3',['conf']); run('phone','out/ph6e',['conf','conf+early'])
