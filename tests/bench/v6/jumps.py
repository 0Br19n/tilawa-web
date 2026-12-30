import json,glob,os,sys
LEX=('wrong_word','omitted_word','skipped_passage','added_word')
for D in sys.argv[1:]:
    print('==',D)
    for f in sorted(glob.glob('/home/claude/eng/jump/*.wav')):
        n=os.path.basename(f)[:-4]; p=f'{D}/{n}.ev'
        if not os.path.exists(p): continue
        E=json.load(open(p)); m=[]; seen=set(); moves=[]
        for t,e in E:
            if e['type']=='p' and e['state']=='locked' and e['o']:
                w=e['o'][0]['w']; k=(w[0],w[1])
                if not moves or moves[-1]!=k: moves.append(k)
            if e.get('cls') in LEX and ((e['type']=='checker' and e['state']=='confirmed') or (e['type']=='early' and e['state']=='keep' and e['ob']==50)):
                k=(e['type'][0],tuple(e['l']),e['cls'])
                if k not in seen: seen.add(k); m.append(f"{'E' if e['type']=='early' else 'C'}{round(t)}s:{e['cls'].split('_')[0]}@{':'.join(map(str,e['l']))}")
        sm=[moves[0]] if moves else []
        for a,b in zip(moves,moves[1:]):
            if b!=(a[0],a[1]+1): sm.append(b)
        print(f'  {n:20}',' '.join(m) or 'clean','| place:',sm)
