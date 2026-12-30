import json,glob,os,collections
LEX=('wrong_word','omitted_word','skipped_passage','added_word'); n=0; mins=0
A=[]
for f in sorted(glob.glob('out/g[0-9]*/*.ev')):
    E=json.load(open(f)); n+=1; mins+=E[-1][0]/60 if E else 0; res=set()
    for t,e in E:
        if e['type']=='checker' and e['state']=='resolved': res.add(e['id'])
        if e['type']=='early' and e['ob']==50 and e['state']=='keep' and e['cls'] in LEX and e['id'] not in res:
            v=e['v']; A.append((os.path.basename(f)[:-3],f.split('/')[1],round(t),e['cls'],tuple(e['l']),'p%.2f'%v['p'],'llr%.0f'%v['llr'],'c%.2f'%e['c']))
print(n,'recordings',round(mins),'min',len(A)); [print(*x) for x in sorted(A)]
