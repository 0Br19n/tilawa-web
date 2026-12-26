# in the real recordings: words the engine passed over without reporting, one at a time
import json,glob,os
P='/home/claude/app/web2/'; WW=[x.split('|') for x in json.load(open(P+'public/v1/words-v3.json'))['a']]
ID={(int(x[0]),int(x[1])):i for i,x in enumerate(WW)}; cum=[0]
for x in WW: cum.append(cum[-1]+len(x[2].split(' ')))
o=lambda w: cum[ID[(w[0],w[1])]]+w[2]
tot=0
for f in sorted(glob.glob('/tmp/bench/j/*.ev')):
    E=json.load(open(f)); last=None; g=[]; n=0; first=None
    for t,e in E:
        if e['type']!='p' or e['state']!='locked' or not e['o']: continue
        w=e['o'][0]['w']; fr=e['o'][0]['f']
        if first is None: first=(w,fr)
        if last and o(w)!=o(last): 
            n+=1
            if o(w)-o(last)==2: g.append(('anew' if o(fr)>o(last)+1 else 'same',last,'→',w,e['o'][0]['cost']))
        last=w
    tot+=n
    if g: print(os.path.basename(f)[:-3],n,first,g)
print('words',tot)
