# real learners: what each way tells: v3 (as now), v3 suspicion, v6 as is, v6 early check, v6 early + llr; agreed by the annotation / the other engine / nobody
import sys
from real import *
A,B=sys.argv[1:3]  # A=v6 early dir, B=v3 dir
def marks(f,mode):
    E=json.load(open(f)); out={}
    for t,e in E:
        if e.get('cls') not in LEX or not e.get('l'): continue
        l=tuple(e['l']); v=e.get('v') or {}
        if mode=='conf' and e['type']=='checker' and e['state']=='confirmed': out.setdefault(l,(t,e))
        if mode=='susp' and e['type']=='checker' and e['state']=='suspected': out.setdefault(l,(t,e))
        if mode.startswith('early'):
            ok=e['type']=='early' and e['ob']==100 and (e['state']=='keep' or ('llr' in mode and v.get('r')!='none' and v.get('llr',-99)>={'wrong_word':10,'omitted_word':15,'added_word':8}.get(e['cls'],1e9)))
            if '+c' in mode: ok=ok or (e['type']=='checker' and e['state']=='confirmed')
            if ok: out.setdefault(l,(t,e))
    M=[]
    for l,(t,e) in sorted(out.items(),key=lambda x:x[1][0]):
        if any(m[0][:2]==l[:2] and abs(m[0][2]-l[2])<=2 and abs(m[1]-t)<8 for m in M): continue
        M.append((l,t,e))
    return M
for name,(d,o,mode) in {'v3 now (confirmed)':(B,A,'conf'),'v3 suspicion':(B,A,'susp'),'v6 as is':(A,B,'conf'),'v6 early':(A,B,'early'),'v6 early+c':(A,B,'early+c'),'v6 early llr+c':(A,B,'early llr+c')}.items():
    C=collections.Counter(); H=set(); N=0; U=[]
    for n in sorted(common):
        T=[x for x in truth(json.load(open(I+n+'.case.json'))) if 'benign' not in x[0]]; N+=len(T)
        O=[e for _,e in fin(f'{o}/{n}.ev')]
        for l,t,e in marks(f'{d}/{n}.ev',mode):
            hit=[i for i,q in enumerate(T) if l[0]==q[1] and l[1]==q[2] and q[3]-2<=l[2]<=q[4]+2]
            y=any(z['l'][:2]==list(l[:2]) and abs(z['l'][2]-l[2])<=2 for z in O)
            for i in hit: H.add((n,i))
            C['annotated' if hit else 'other engine' if y else 'alone']+=1
            if not hit and not y: U.append((n,round(t),e['cls'],l,WW[l[:2]][l[2]-1],round((e.get('v') or {}).get('llr',0))))
    s=sum(C.values()); print(f'{name:20} annotated events reached {len(H)}/{N} | marks {s}: {dict(C)} | backed {100*(s-C["alone"])/max(1,s):.0f}%')
    if '-u' in sys.argv: print('     ',U)
