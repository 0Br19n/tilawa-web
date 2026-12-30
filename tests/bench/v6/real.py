# real learners: annotated mistakes (from a transcript, not by ear) against each engine's marks
import json,glob,os,sys,collections,re,difflib
I='/home/claude/eng/real/'; D=[a for a in sys.argv[1:] if a[0]!='-']
LEX=('wrong_word','omitted_word','skipped_passage','added_word')
WW={(int(x.split('|')[0]),int(x.split('|')[1])):x.split('|')[2].split(' ') for x in json.load(open('/home/claude/app748/web2/public/v1/words-v3.json'))['a']}
def sk(w):
    w=re.sub('[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u0653-\u0655]','',w); w=re.sub('[أإآٱءئؤ]','ا',w); w=w.replace('ى','ي').replace('ة','ه'); return w.replace('ا','')
MAP={}
def wmap(ay,ref):
    k=(ay,len(ref))
    if k in MAP: return MAP[k]
    s,a=int(ay[:3]),int(ay[3:]); W=WW[(s,a)]
    A=''.join(sk(x) for x in ref); ia=[i for i,x in enumerate(ref) for _ in sk(x)]; B=''.join(sk(x) for x in W); ib=[i for i,x in enumerate(W) for _ in sk(x)]
    m={}
    for i,j,n in difflib.SequenceMatcher(None,A,B,False).get_matching_blocks():
        for q in range(n): m.setdefault(ia[i+q],ib[j+q]+1)
    MAP[k]=m; return m
def truth(c):
    T=[]; ref={u['ayah_id']:u['reference_tokens'] for u in c['units'] if u['chunk_idx']>=0}
    for e in c['events']:
        r=e.get('reference')
        if not r or r['ayah_id'] not in ref: continue
        m=wmap(r['ayah_id'],ref[r['ayah_id']]); a,b=r['span']; ws=[m[i] for i in range(a,max(b,a+1)) if i in m]
        if not ws: ws=[m.get(max(0,a-1),1)]
        T.append((e['label'],int(r['ayah_id'][:3]),int(r['ayah_id'][3:]),min(ws),max(ws),e['note']))
    return T
def fin(f):
    F={}
    for t,e in json.load(open(f)):
        if e['type']=='checker' and e['cls'] in LEX and e.get('l'): F[e['id']]=(t,e)
    return [x for x in F.values()]
common=None
for d in D:
    s={os.path.basename(f)[:-3] for f in glob.glob(d+'/*.ev')}; common=s if common is None else common&s
if __name__=='__main__':
    print('recordings',len(common))
    for d in D:
        for name,ok in (('as it is',lambda e:e['state']=='confirmed'),('+rule',lambda e:e['state']=='confirmed' or (e['state']=='uncertain' and rule(e))),('+all uncertain',lambda e:e['state'] in('confirmed','uncertain'))):
            def rule(e):
                v=e.get('v')
                if not v: return False
                if v['r']=='none': return True
                return {'wrong_word':v['llr']>=5,'omitted_word':v['llr']>=15,'added_word':v['llr']>=4}.get(e['cls'],False)
            H=collections.Counter(); N=collections.Counter(); M=collections.Counter()
            for n in common:
                c=json.load(open(I+n+'.case.json')); T=truth(c); E=[e for _,e in fin(f'{d}/{n}.ev') if ok(e)]
                hit=lambda l,x: l[0]==x[1] and l[1]==x[2] and x[3]-2<=l[2]<=x[4]+2
                for x in T:
                    if 'benign' in x[0]: continue
                    N[x[0]]+=1; H[x[0]]+=any(hit(e['l'],x) for e in E)
                for e in E:
                    k=[x[0] for x in T if hit(e['l'],x)]
                    M['mistake' if any('mistake' in y for y in k) else 'corrected' if any('corrected' in y for y in k) else 'benign' if k else 'unmatched']+=1
            mk=[k for k in N if 'mistake' in k]
            print(f"{os.path.basename(d):8}{name:15} mistakes caught {sum(H[k] for k in mk)}/{sum(N[k] for k in mk)}", {k.split('_')[0]:f'{H[k]}/{N[k]}' for k in mk}, '| marks', dict(M))
