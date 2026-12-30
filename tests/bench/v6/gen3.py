# passages of consecutive ayahs with 1, 2, 3, 5 ayahs jumped over; and the whole
import json,subprocess,os,numpy as np,wave,urllib.request
SR=16000; O='/home/claude/eng/skip/'; M='/home/claude/eng/mp3/'; os.makedirs(O,exist_ok=True); os.makedirs(M,exist_ok=True)
def pcm(rec,s,a):
    f=M+f'{rec}_{s:03d}{a:03d}.mp3'
    if not os.path.exists(f): urllib.request.urlretrieve(f'https://everyayah.com/data/{rec}/{s:03d}{a:03d}.mp3',f)
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','s16le','-'],capture_output=True).stdout
    return np.frombuffer(r,dtype=np.int16).astype(np.float32)
R=['Alafasy_128kbps','Husary_128kbps','Minshawy_Murattal_128kbps','Maher_AlMuaiqly_64kbps','Yasser_Ad-Dussary_128kbps','Abdurrahmaan_As-Sudais_192kbps']
P=[(18,1,10),(36,1,14),(67,6,16),(25,63,72),(3,133,141),(78,1,18)]
rng=np.random.default_rng(5)
for ri,rec in enumerate(R):
    for s,a1,a2 in P:
        try: X={a:pcm(rec,s,a) for a in range(a1,a2+1)}
        except Exception as e: print(rec,s,e); continue
        for k in (0,1,2,3,5):
            at=a1+2+int(rng.integers(0,2)); gone=list(range(at+1,at+1+k))
            if gone and gone[-1]>a2-2: continue
            out=[np.zeros(SR)]; pos=SR; T=[]
            for a in range(a1,a2+1):
                if a in gone: continue
                T.append([a,round(pos/SR,2),round((pos+len(X[a]))/SR,2)]); out.append(X[a]); pos+=len(X[a])
            out.append(np.zeros(2*SR)); y=np.clip(np.concatenate(out)+rng.normal(0,12,pos+2*SR),-32767,32767).astype(np.int16)
            n=f'sk{k}_{ri}_{s}'
            with wave.open(O+n+'.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())
            json.dump({'s':s,'a':a1,'a2':a2,'gone':gone,'t':T},open(O+n+'.json','w'))
