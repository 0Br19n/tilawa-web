import pyarrow.parquet as pq,json,os,collections,sys
D='/home/claude/eng/ds/'; O='/home/claude/eng/real/'; os.makedirs(O,exist_ok=True)
for sp in('train','test'):
    J={}
    for l in open(D+f'data_{sp}.jsonl'):
        c=json.loads(l); J[c['case_id']]=c
    t=pq.read_table(D+f'audio_{sp}.parquet').to_pylist()
    print(sp,len(t),t[0].keys())
    for r in t:
        n=r['case_id'].replace('/','_'); open(O+n+'.flac','wb').write(r['audio']['bytes']); c=J[r['case_id']]; c['reciter']=r.get('reciter'); json.dump(c,open(O+n+'.case.json','w'),ensure_ascii=False)
