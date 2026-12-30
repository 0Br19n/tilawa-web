# the early verdict is dropped when the engine itself had already taken the suspicion back
import json,glob,os
for d in ('w6e','ph6e','real6e','j6e','sk6e'):
    os.makedirs('out/'+d+'r',exist_ok=True); k=0
    for f in glob.glob(f'out/{d}/*.ev'):
        E=json.load(open(f)); done=set(); O=[]
        for t,e in E:
            if e['type']=='checker' and e['state'] in('resolved',): done.add(e['id'])
            if e['type']=='early' and e['id'] in done: k+=e['state']=='keep' and e['ob']==50; continue
            O.append([t,e])
        json.dump(O,open(f'out/{d}r/'+os.path.basename(f),'w'))
    print(d,'dropped',k)
