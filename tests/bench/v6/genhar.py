# planted vowel mistakes: a word put in place of the same word with another last vowel (ٱللَّهُ for ٱللَّهِ), same reciter, from inside another ayah
import json,re,os,subprocess,wave,numpy as np,urllib.request,collections,sys
SR=16000; W='/home/claude/app748/web2/public/v1/'; O='/home/claude/eng/har/'; M='/home/claude/eng/mp3/'
AY={}; ID={}
for i,x in enumerate(json.load(open(W+'words-v3.json'))['a']):
    s,a,w=x.split('|'); AY[i+1]=(int(s),int(a),w.split(' '))
V='\u064E\u064F\u0650'
def key(w):
    w=re.sub('[\u06D6-\u06DC\u06DE-\u06ED]','',w)
    if w and w[-1] in V: return w[:-1],w[-1]
    return None
rng=np.random.default_rng(3)
def pcm(rec,i):
    s,a,_=AY[i]; f=M+f'{rec}_{s:03d}{a:03d}.mp3'
    if not os.path.exists(f): urllib.request.urlretrieve(f'https://everyayah.com/data/{rec}/{s:03d}{a:03d}.mp3',f)
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','s16le','-'],capture_output=True).stdout,dtype=np.int16).astype(np.float32)
def fade(x,n=120):
    x=x.copy(); n=min(n,len(x)//2); x[:n]*=np.linspace(0,1,n); x[-n:]*=np.linspace(1,0,n); return x
tot=0
for ri,rec in enumerate(['Alafasy_128kbps','Husary_128kbps','Minshawy_Murattal_128kbps','Abu_Bakr_Ash-Shaatree_128kbps']):
    C={int(k):v for k,v in json.load(open(W+f'waqf/{rec}.json'))['cuts'].items()}
    by=collections.defaultdict(lambda:collections.defaultdict(list))
    ids=[i for i in C if len(C[i])==len(AY[i][2])]
    for i in ids:
        for j,w in enumerate(AY[i][2][:-1]):
            k=key(w)
            if k and j>0 and not re.search('[\u06D6-\u06DB]',w): by[k[0]][k[1]].append((i,j))
    good=[i for i in ids if 25<=len(AY[i][2])<=45]; rng.shuffle(good); made=0
    for i in good:
        if made>=12: break
        s,a,ws=AY[i]; pick={}; k=int(rng.integers(6,9))
        while k<len(ws)-5:
            q=key(ws[k]) if not re.search('[\u06D6-\u06DB]',ws[k]) else None
            if q:
                o=[(v,x) for v,l in by[q[0]].items() if v!=q[1] for x in l]
                if o: pick[k]=o[int(rng.integers(len(o)))]; k+=int(rng.integers(8,12)); continue
            k+=1
        if len(pick)<2: continue
        try: x=pcm(rec,i); D={k:pcm(rec,v[1][0]) for k,v in pick.items()}
        except Exception as e: print(e); continue
        e=[int(t*SR/10) for t in C[i]]; st=[0]+e[:-1]; e[-1]=len(x)
        if abs(len(x)/SR-C[i][-1]/10)>2: continue
        out=[np.zeros(SR)]; pos=SR; T=[]
        for k in range(len(ws)):
            seg=x[st[k]:e[k]]
            if k in pick:
                di,dj=pick[k][1]; de=[int(t*SR/10) for t in C[di]]; ds=[0]+de[:-1]; seg=D[k][ds[dj]:de[dj]]
            if k in pick or k-1 in pick or k+1 in pick: seg=fade(seg)
            T.append([k+1,pos/SR,(pos+len(seg))/SR]); out.append(seg); pos+=len(seg)
        out.append(np.zeros(2*SR)); y=np.concatenate(out); y=np.clip(y+rng.normal(0,12,len(y)),-32767,32767).astype(np.int16); tot+=len(y)/SR
        n=f'har_{ri}_{s}_{a}'
        with wave.open(O+n+'.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())
        json.dump({'s':s,'a':a,'kind':'har','pick':[k+1 for k in pick],'lo':1,'t':T,'said':{str(k+1):[ws[k],AY[v[1][0]][2][v[1][1]]] for k,v in pick.items()}},open(O+n+'.json','w'),ensure_ascii=False); made+=1
print('files',len(os.listdir(O))//2,'sec',round(tot))
