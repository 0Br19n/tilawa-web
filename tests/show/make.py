# recordings with known word times, from the reciters' own ayah files (/tmp/ay2) and the app's word times:
#   ok    as read;  pause: 5 s of silence after some words;  omit: some words cut out;  sub: some words said as others
import json,subprocess,sys,os,numpy as np,wave
SR=16000; W='/home/claude/app/web2/public/v1/'
AY={}
for i,x in enumerate(json.load(open(W+'words-v3.json'))['a']):
    s,a,w=x.split('|'); AY[f'{s}:{a}']=(i+1,w.split(' '))
def pcm(f):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','s16le','-'],capture_output=True).stdout
    return np.frombuffer(r,dtype=np.int16).astype(np.float32)
def fade(x,n=160):
    x=x.copy(); n=min(n,len(x)//2); x[:n]*=np.linspace(0,1,n); x[-n:]*=np.linspace(1,0,n); return x
rng=np.random.default_rng(7)
def run(rec,s,a,kind,name):
    i,words=AY[f'{s}:{a}']; ends=json.load(open(W+f'waqf/{rec}.json'))['cuts'][str(i)]
    x=pcm(f'/tmp/ay2/{rec}_{s:03d}{a:03d}.mp3'); n=len(words)
    e=[int(t*SR/10) for t in ends]; st=[0]+e[:-1]; e[-1]=len(x)
    lo=15 if kind=='mid' else 1
    pick=list(range(9,n-4,9))[:6] if kind!='mid' else []          # words (from 1) the thing is done at
    LD=int(float(os.environ.get('LEAD','1'))*SR); out=[np.zeros(LD)]; pos=LD; T=[]        # T: [word, begins, ends] in seconds; begins None: not said
    for k in range(lo,n+1):
        seg=x[st[k-1]:e[k-1]]
        if kind=='omit' and k in pick: T.append([k,None,pos/SR]); continue
        if kind=='sub' and k in pick:
            j=(k+17)%n+1; seg=x[st[j-1]:e[j-1]]
        if kind!='ok' and (k in pick or k-1 in pick or k+1 in pick): seg=fade(seg)
        T.append([k,pos/SR,(pos+len(seg))/SR]); out.append(seg); pos+=len(seg)
        if kind=='pause' and k in pick: out.append(np.zeros(5*SR)); pos+=5*SR
    out.append(np.zeros(3*SR)); y=np.concatenate(out); y=y+rng.normal(0,12,len(y))
    y=np.clip(y,-32767,32767).astype(np.int16)
    with wave.open(f'../jump/{name}.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())
    json.dump({'s':s,'a':a,'kind':kind,'pick':pick,'t':T,'len':len(y)/SR,'w':words},open(f'{name}.json','w'),ensure_ascii=False)
    print(name,round(len(y)/SR,1),n,pick)
R={'ala':'Alafasy_128kbps','hus':'Husary_128kbps','min':'Minshawy_Murattal_128kbps','shu':'Saood_ash-Shuraym_128kbps'}
for r in ('ala','shu','min'):
    for s,a in ((2,255),(33,35)):
        for k in (sys.argv[1].split(',') if len(sys.argv)>1 else ('ok','pause','omit','sub')): run(R[r],s,a,k,f'{os.environ.get("PRE","sh")}_{r}_{s}_{k}')
