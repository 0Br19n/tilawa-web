import json,glob,os,collections,sys
LEX=('wrong_word','omitted_word','skipped_passage','added_word'); RULES=("missing_shadda","madd_natural","vowel_length","tafkheem","ghunna","qalqalah")
def clear(e): v=e['v']; return e['cls'] not in('short_vowel','long_vowel') or (v['verifierLlr']>=8 and v['verifierEditRatio']<=.26)
def go(D,I=None):
    H=set();N=0;F=[];P=[];n0=0;dur=0
    for f in glob.glob(D+'/*.ev'):
        n0+=1; n=os.path.basename(f)[:-3]; R=json.load(open(f'{I}/{n}.json')) if I else None; N+=len(R['pick']) if R else 0; E=json.load(open(f)); dur+=E[-1][0] if E else 0
        for t,e in E:
            if e.get('cls') and e['type']=='checker' and e['state']=='confirmed' and str(e['id']).startswith('v6-pron'):
                hit=[p for p in (R['pick'] if R else []) if e['l'][:2]==[R['s'],R['a']] and abs(e['l'][2]-p)<=1]
                if e['cls'] in LEX: P.append((n,e['cls'],e['l'],bool(hit))); [H.add((n,p)) for p in hit]; continue
                if e['cls'] in RULES or not clear(e): continue
                if hit: [H.add((n,p)) for p in hit]
                else: F.append((n,e['cls'],e['l'],round(e['v']['verifierLlr'],1),round(e['v']['verifierEditRatio'],2)))
    print(D,n0,'recordings',round(dur/60),'min | caught',len(H),'/',N,'| other notes',len(F),F[:30],'| words by the pronunciation check',P[:20])
go('out/har6','har'); go('out/ok6l'); go('out/real6m')
