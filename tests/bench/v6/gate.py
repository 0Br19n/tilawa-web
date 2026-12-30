# the uncertain ones of v6 by the gate's own probability and the likelihood ratio: true vs false
import json,glob,os,sys,collections
I,D=sys.argv[1:3]; LEX=('wrong_word','omitted_word','skipped_passage','added_word')
rows=[]
for f in glob.glob(D+'/*.ev'):
    n=os.path.basename(f)[:-3]; R=json.load(open(f'{I}/{n}.json')); E=json.load(open(f)); F={}
    for t,e in E:
        if e['type']=='checker' and e['cls'] in LEX: F[e['id']]=e
    for e in F.values():
        if e['state'] not in('confirmed','uncertain'): continue
        l=e['l']; tr=l[:2]==[R['s'],R['a']] and any(p-1<=l[2]<=p+2 for p in R['pick'])
        v=e.get('v') or {}; rows.append((tr,e['state'],e['cls'],v.get('p',-1),v.get('llr',-99),e['c'],v.get('r','-')))
print(collections.Counter((r[1],r[2],r[6],r[0]) for r in rows))
u=[r for r in rows if r[1]=='uncertain']
for c in LEX:
    a=sorted([r for r in u if r[2]==c],key=lambda r:-r[4]); 
    print(c,'true',[ (round(r[3],2),round(r[4]),round(r[5],2)) for r in a if r[0]][:45]); print('   false',[(round(r[3],2),round(r[4]),round(r[5],2)) for r in a if not r[0]][:45])
