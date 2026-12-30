# the same recordings as a phone hears them in a room: distance (echo), a fan, band of a phone microphone, AAC/Opus-like loss, low level
import glob,os,wave,numpy as np,subprocess,shutil
from scipy.signal import fftconvolve,butter,sosfilt
SR=16000; I='/tmp/bench/w/'; O='/home/claude/eng/phone/'; os.makedirs(O,exist_ok=True)
rng=np.random.default_rng(9); sos=butter(2,[120,6500],'band',fs=SR,output='sos')
fs=[f for k in('ok','omit','sub','swap') for f in sorted(glob.glob(I+k+'_*_1.wav'))]; print(len(fs))
for f in fs:
    n=os.path.basename(f)
    w=wave.open(f); x=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float64)
    rt=rng.uniform(.3,.6); L=int(rt*SR); h=rng.normal(0,1,L)*np.exp(-6.9*np.arange(L)/L); h[:40]=0; h=h/np.sqrt((h**2).sum())*rng.uniform(.35,.7); h[0]=1
    y=sosfilt(sos,fftconvolve(x,h)[:len(x)])
    a=np.sqrt(np.mean(y[np.abs(y)>100]**2)); snr=rng.uniform(12,20)
    p=np.fft.rfft(rng.normal(0,1,len(y))); fr=np.fft.rfftfreq(len(y),1/SR); p/=np.maximum(fr,60)**.5; nz=np.fft.irfft(p,len(y)); nz*=a*10**(-snr/20)/nz.std()
    y=(y+nz)*(2500/a); y=np.clip(y,-32767,32767).astype(np.int16)
    r=subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-c:a','libopus','-b:a','24k','-f','ogg','-'],input=y.tobytes(),capture_output=True).stdout
    z=subprocess.run(['ffmpeg','-v','error','-i','-','-f','s16le','-ar',str(SR),'-ac','1','-'],input=r,capture_output=True).stdout
    with wave.open(O+n,'wb') as q: q.setnchannels(1); q.setsampwidth(2); q.setframerate(SR); q.writeframes(z)
    shutil.copy(f[:-4]+'.json',O+n[:-4]+'.json')
