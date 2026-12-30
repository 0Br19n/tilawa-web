import glob,os,json,subprocess,sys
k=float(sys.argv[1]); O=f'/home/claude/eng/fast{int(k*10)}/'; os.makedirs(O,exist_ok=True)
F=sorted(glob.glob('/tmp/bench/w/omit_*_1.wav'))+sorted(glob.glob('/tmp/bench/w/sub_*_1.wav'))+sorted(glob.glob('/tmp/bench/w/two_*_2.wav'))[:12]
F+=[f for f in sorted(glob.glob('skip/sk[0123]_*.wav')) if f.split('_')[1] in('0','3','4','5')]
for f in F:
    n=os.path.basename(f); subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-filter:a',f'atempo={k}','-ar','16000','-ac','1',O+n],check=True)
    R=json.load(open(f[:-4]+'.json')); R['t']=[[a]+[None if x is None else round(x/k,3) for x in r] for a,*r in R['t']]; json.dump(R,open(O+n[:-4]+'.json','w'))
print(k,len(F))
