# hold each word until the next one is reported right after it (or D seconds), then show: what is hidden, what it costs
import json,glob,os
F=[]
for f in sorted(glob.glob('/tmp/bench/w/*.ev')):
    n=f[:-3]; R=json.load(open(n+'.json')); E=json.load(open(f)); T={w:(b,e) for w,b,e in R['t']}
    pos=[];
    for t,e in E:
        if e['type']=='p' and e['state']=='locked' and e['o'] and e['o'][0]['w'][:2]==[R['s'],R['a']]:
            w=e['o'][0]['w'][2]
            if not pos or pos[-1][1]!=w: pos.append((t,w))
    sus=[(t,x['l'][2],x['cls'],x['state']) for t,x in E if x['type']=='checker' and x['l'][:2]==[R['s'],R['a']] and x['state'] in('suspected','confirmed') and x['cls'] in('omitted_word','skipped_passage')]
    F.append((os.path.basename(n),R,T,pos,sus))
def sim(D,early):
    hid=fl=0; lat=[];leftover=0; lost=0
    for n,R,T,pos,sus in F:
        for i,(t,w) in enumerate(pos):
            if w not in T: continue
            nxt=pos[i+1] if i+1<len(pos) else None
            show=t+D
            if early and nxt and nxt[1]==w+1 and nxt[0]+.1<show: show=nxt[0]+.1
            s=[x for x in sus if x[1]==w and t-.05<=x[0]<=show]
            if T[w][0] is None and t>=T[w][1]-.3:
                if R['kind']!='omit': continue
                late=[x for x in sus if x[1]==w and x[0]>show]
                if s: hid+=1
                elif late: fl+=1
                else: leftover+=1
            elif T[w][0] is not None and R['kind'] in('ok','mid') and i:
                lat.append(show-T[w][1])
                if s: lost+=1
    lat.sort(); q=lambda p: round(lat[int(len(lat)*p)],2)
    print(f'D={D} early={early}: left-out words hidden {hid}, flashed {fl}, never known {leftover} | correct words shown after their end by p10 {q(.1)} median {q(.5)} p75 {q(.75)} p90 {q(.9)}; suspected wrongly {lost}')
for D in (0,.4,.6,.8,1.0,1.2,1.5): sim(D,True)
sim(1.0,False)
print('--- with the pace')
import re,statistics
W={}
for x in json.load(open('/home/claude/app/web2/public/v1/words-v3.json'))['a']:
    s,a,w=x.split('|'); W[(int(s),int(a))]=[max(2,len(re.sub('[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]','',y))) for y in w.split(' ')]
def sim2(D,thr,D2,verbose=False):
    hid=fl=left=0; lat=[];ext=0;tot=0
    for n,R,T,pos,sus in F:
        L=W[(R['s'],R['a'])]; l=lambda w:L[w-1]; paces=[]
        for i,(t,w) in enumerate(pos):
            if w not in T: continue
            nxt=pos[i+1] if i+1<len(pos) else None; pv=pos[i-1] if i else None
            show=t+D; short=False
            if nxt and pv and nxt[1]==w+1 and pv[1]==w-1:
                r=(nxt[0]-pv[0])/(l(w-1)+l(w)); med=statistics.median(paces) if len(paces)>=4 else None
                if med and r<thr*med: short=True
                if not short or len(paces)<4: paces.append(r); paces[:]=paces[-12:]
            if nxt and nxt[1]==w+1 and nxt[0]+.1<show and not short: show=nxt[0]+.1
            if short and nxt[0]<show:
                n2=pos[i+2] if i+2<len(pos) else None; show=t+D2
                if n2 and n2[1]==w+2 and n2[0]+.1<show: show=n2[0]+.1
            s=[x for x in sus if x[1]==w and t-.05<=x[0]<=show]
            if T[w][0] is None and t>=T[w][1]-.3:
                if R['kind']!='omit': continue
                if s: hid+=1
                elif [x for x in sus if x[1]==w and x[0]>show]:
                    fl+=1
                    if verbose: print('  flash',n,w,'reported',round(t,2),'next',[(round(a-t,2),b) for a,b in pos[i-1:i+4]],'suspected after',[round(x[0]-t,2) for x in sus if x[1]==w][:1],short)
                else: left+=1
            elif T[w][0] is not None and R['kind'] in('ok','mid') and i:
                lat.append(show-T[w][1]); tot+=1; ext+=short
    lat.sort(); q=lambda p: round(lat[int(len(lat)*p)],2)
    print(f'D={D} thr={thr} D2={D2}: hidden {hid} flashed {fl} unknown {left} | correct: median {q(.5)} p75 {q(.75)} p90 {q(.9)} p97 {q(.97)} held longer {ext}/{tot}')
for thr in (0,.5,.6,.7,.8): 
    for D2 in (1.6,2.2): sim2(1.0,thr,D2)
sim2(1.0,.6,1.6,True)
print('--- until the next report, or half a second of silence')
hid=fl=left=0; lat=[]; now=[]
for n,R,T,pos,sus in F:
    # silences: where the made recordings have none known, the word's own end + .5 when the next begins later
    for i,(t,w) in enumerate(pos):
        if w not in T: continue
        nxt=pos[i+1] if i+1<len(pos) else None
        show=t+2.8
        if nxt and nxt[1]==w+1: show=min(show,nxt[0]+.12)
        if T[w][0] is None and t>=T[w][1]-.3:
            if R['kind']!='omit': continue
            x=[x for x in sus if x[1]==w]
            if [y for y in x if t-.05<=y[0]<=show]: hid+=1
            elif [y for y in x if y[0]>show]: fl+=1
            else: left+=1
        elif T[w][0] is not None and R['kind'] in('ok','mid') and i: lat.append(show-T[w][1]); now.append(t-T[w][1])
lat.sort(); q=lambda p: round(lat[int(len(lat)*p)],2); print('hidden',hid,'flashed',fl,'unknown',left,'correct after their end: p10',q(.1),'median',q(.5),'p75',q(.75),'p90',q(.9),'p97',q(.97))
