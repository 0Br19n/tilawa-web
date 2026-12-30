import json,glob,os,sys
LEX=('wrong_word','omitted_word','skipped_passage','added_word'); RULES=("missing_shadda","madd_natural","vowel_length","tafkheem","ghunna","qalqalah")
T=[];F=[]
def rows(D,I=None):
    for f in glob.glob(D+'/*.ev'):
        n=os.path.basename(f)[:-3]; R=json.load(open(f'{I}/{n}.json')) if I else None
        for t,e in json.load(open(f)):
            if e.get('cls') and e['type']=='checker' and e['cls'] not in LEX and e['cls'] not in RULES and e['state'] in('confirmed','uncertain'):
                hit=R and e['l'][:2]==[R['s'],R['a']] and any(abs(e['l'][2]-p)<=1 for p in R['pick'])
                yield hit,n,e
for h,n,e in rows('out/har6','har'): (T if h else F).append((n,e))
for h,n,e in rows('out/ok6l'): F.append((n,e))
if __name__=='__main__':
    show=lambda x:(x[1]['cls'],x[1]['state'][:4],round(x[1]['c'],2),'V%.1f'%x[1]['v']['verifierLlr'],'S%.1f'%x[1]['v']['streamLlr'],'q%.2f'%x[1]['v']['signalQuality'],'er%.2f'%x[1]['v']['verifierEditRatio'])
    print('TRUE',len(T)); [print('  ',*show(x)) for x in sorted(T,key=lambda x:-x[1]['v']['verifierLlr'])]
    print('FALSE',len(F)); [print('  ',x[0],x[1]['l'],*show(x)) for x in sorted(F,key=lambda x:-x[1]['v']['verifierLlr'])]
