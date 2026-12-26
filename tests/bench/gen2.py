import re,json,subprocess,sys,os,numpy as np,wave
SR=16000; W='/home/claude/app/web2/public/v1/'
AY={}
for i,x in enumerate(json.load(open(W+'words-v3.json'))['a']):
    s,a,w=x.split('|'); AY[(int(s),int(a))]=(i+1,w.split(' '))
def pcm(f):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','s16le','-'],capture_output=True).stdout
    return np.frombuffer(r,dtype=np.int16).astype(np.float32)
def fade(x,n=160):
    x=x.copy(); n=min(n,len(x)//2)
    if n: x[:n]*=np.linspace(0,1,n); x[-n:]*=np.linspace(1,0,n)
    return x
rng=np.random.default_rng(int(sys.argv[1]) if len(sys.argv)>1 else 1)
R=['Alafasy_128kbps','Husary_128kbps','Minshawy_Murattal_128kbps','Saood_ash-Shuraym_128kbps','Abdul_Basit_Murattal_192kbps','Abu_Bakr_Ash-Shaatree_128kbps']
os.makedirs('w',exist_ok=True)
tot=0
for ri,rec in enumerate(R):
    C=json.load(open(W+f'waqf/{rec}.json'))['cuts']
    for s,a in ((2,255),(2,282),(4,12),(24,35),(33,35),(2,177)):
        f=f'/tmp/ay2/{rec}_{s:03d}{a:03d}.mp3'
        if not os.path.exists(f): continue
        i,words=AY[(s,a)]; ends=C.get(str(i))
        if not ends or len(ends)!=len(words): print('no times',rec,s,a); continue
        x=pcm(f); n=len(words); e=[int(t*SR/10) for t in ends]; st=[0]+e[:-1]; e[-1]=len(x)
        if abs(len(x)/SR-ends[-1]/10)>3: print('off',rec,s,a,len(x)/SR,ends[-1]/10)
        for kind in sys.argv[2].split(','):
            lo=1; hi=min(n,64)
            if kind=='mid': lo=int(rng.integers(8,max(9,n-22))); hi=min(n,lo+20)
            if n>64 and kind in('omit','sub','ok'): lo=int(rng.integers(0,(n-60)//2))+1; hi=lo+60
            pick=[]; k=lo+int(rng.integers(9,14))
            while kind in('swap','add','two','short') and k<hi-6: pick.append(k); k+=int(rng.integers(11,16))
            if kind=='short': pick=[q for q in range(lo+9,hi-5) if len(re.sub('[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]','',words[q-1]))<=3]; pick=[q for i,q in enumerate(pick) if all(q-r>=9 for r in pick[:i] if r in pick[:i])] if len(pick)<2 else [q for q in pick if (q-pick[0])%1==0]; 
            if kind=='short':
                keep=[]; 
                for q in pick:
                    if not keep or q-keep[-1]>=10: keep.append(q)
                pick=keep
            order=list(range(lo,hi+1))
            if kind=='swap':
                for q in pick: i0=order.index(q); order[i0],order[i0+1]=order[i0+1],order[i0]
            out=[np.zeros(SR)]; pos=SR; T=[]
            for k in order:
                seg=x[max(0,st[k-1]):e[k-1]]
                if (kind=='short' and k in pick) or (kind=='two' and (k in pick or k-1 in pick)): T.append([k,None,pos/SR]); continue
                if kind=='add' and k in pick: j=int(rng.integers(1,n+1)); xs=fade(x[max(0,st[j-1]):e[j-1]]); out.append(xs); pos+=len(xs)
                if kind=='sub' and k in pick:
                    while True:
                        j=int(rng.integers(1,n+1))
                        if words[j-1][:3]!=words[k-1][:3]: break
                    seg=x[max(0,st[j-1]):e[j-1]]
                if any(abs(k-q)<=2 for q in pick) or k in(lo,hi): seg=fade(seg)
                T.append([k,pos/SR,(pos+len(seg))/SR]); out.append(seg); pos+=len(seg)
            out.append(np.zeros(3*SR)); y=np.concatenate(out); y=np.clip(y+rng.normal(0,12,len(y)),-32767,32767).astype(np.int16); tot+=len(y)/SR
            name=f'{kind}_{ri}_{s}_{a}_{sys.argv[1]}'
            with wave.open(f'w/{name}.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())
            json.dump({'s':s,'a':a,'kind':kind,'pick':pick,'lo':lo,'t':T,'n':n},open(f'w/{name}.json','w'))
print('seconds',round(tot))
