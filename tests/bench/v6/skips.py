import json,glob,os,sys,collections
LEX=('skipped_passage','omitted_word','wrong_word')
for D in sys.argv[1:]:
    A=collections.defaultdict(lambda:collections.Counter()); L=collections.defaultdict(list); bad=[]
    for f in sorted(glob.glob(D+'/*.ev')):
        n=os.path.basename(f)[:-3]; R=json.load(open(f'skip/{n}.json')); k=n[:3]; E=json.load(open(f)); A[k]['n']+=1
        ayt={x[0]:x for x in R['t']}
        pos=[(t,e['o'][0]['w']) for t,e in E if e['type']=='p' and e['state']=='locked' and e['o']]
        # false moves: a word of an ayah that is not being read (before it began, or long after)
        fm=0
        for t,w in pos:
            x=ayt.get(w[1]) if w[0]==R['s'] else None
            if not x or t<x[1]-1.5: fm+=1 if not (w[0]==R['s'] and w[2]==1) else 0
        A[k]['false place']+=fm>0
        if fm and k=='sk0': bad.append((n,fm))
        fal=[(e['cls'],e['l']) for t,e in E if e['type']=='checker' and e['state']=='confirmed' and e['cls'] in LEX+('added_word',) and not (R['gone'] and e['l'][0]==R['s'] and R['gone'][0]-1<=e['l'][1]<=R['gone'][-1]+1)]
        A[k]['false marks']+=len(fal)
        if R['gone']:
            nx=R['gone'][-1]+1; t0=ayt[nx][1]; go=[t for t,w in pos if w[0]==R['s'] and w[1]==nx and t>t0]
            if go: A[k]['followed']+=1; L[k].append(min(go)-t0)
            near=lambda e:e['l'][0]==R['s'] and R['gone'][0]-1<=e['l'][1]<=nx
            A[k]['suspected']+=any(e['type']=='checker' and e['state']=='suspected' and e['cls'] in LEX and near(e) for t,e in E if e.get('l'))
            A[k]['confirmed']+=any(e['type']=='checker' and e['state']=='confirmed' and e['cls'] in LEX and near(e) for t,e in E if e.get('l'))
            A[k]['early']+=any(e['type']=='early' and e['state']=='keep' and e['cls'] in LEX and near(e) for t,e in E if e.get('l'))
    print('==',D)
    for k in A: l=sorted(L[k]); print('  ',k,dict(A[k]),'followed after %.1fs / %.1fs'%(l[len(l)//2],l[-1]) if l else '')
    print('   ',bad)
