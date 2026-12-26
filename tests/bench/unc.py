# what the engine suspected and did not settle: on correct readings, and at the words said wrong
import json,glob,os,collections
C=collections.Counter(); L=[]
OK=['baq_','bas_','lead_','mulk_husary','mulk_ok','ok_','muh_','rc_','lt_ala_2_ok','lt_ala_33_ok','lt_min_2_ok','lt_min_33_ok','lt_shu_2_ok','lt_shu_33_ok']
for f in sorted(glob.glob('/tmp/bench/w/*.ev')+glob.glob('/tmp/bench/j/*.ev')):
    n=os.path.basename(f)[:-3]; E=json.load(open(f)); R=None
    if '/w/' in f: R=json.load(open(f[:-3]+'.json')); kind=R['kind']; kind='right' if kind in('ok','mid') else kind
    elif any(n.startswith(x) for x in OK): kind='right-real'
    else: continue
    fin={}; hist={}
    for t,e in E:
        if e['type']=='checker' and e['cls'] in('wrong_word','omitted_word','skipped_passage','added_word'): fin[e['id']]=e; hist.setdefault(e['id'],[]).append((round(t,1),e['state']))
    for i,e in fin.items():
        ex=''
        if R and kind in('omit','sub'): p=e['l'][2]; ex='exact' if p in R['pick'] else 'beside' if (p-1 in R['pick'] or p+1 in R['pick']) else 'far'
        C[kind,e['cls'],e['state'],ex]+=1
        if kind.startswith('right') and e['state']!='resolved': L.append((n,e['l'],e['cls'],e['state'],round(e['c'] or 0,2),hist[i]))
for a,b in sorted(C.items()): print(a,b)
for l in L: print(l)
print('=== the confidence of the unsettled wrong words')
g=[];b=[]
for f in sorted(glob.glob('/tmp/bench/w/*.ev')):
    E=json.load(open(f)); R=json.load(open(f[:-3]+'.json')); fin={}
    for t,e in E:
        if e['type']=='checker' and e['cls']=='wrong_word': fin[e['id']]=(e,t)
    for e,t in fin.values():
        if e['state']!='uncertain': continue
        p=e['l'][2]; near=any(abs(p-q)<=1 for q in R['pick'])
        (g if near else b).append(round(e['c'],2))
print('at a wrong word',sorted(g)); print('at a right one',sorted(b))
