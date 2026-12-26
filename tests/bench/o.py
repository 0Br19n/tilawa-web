import json,collections
G,first,amb=json.load(open('/tmp/bench/an.json'))
print('origin minus where the reader began:',sorted(collections.Counter(x[4]-x[5] for x in first if x[2]).items()))
print([x for x in first if x[2] and x[4]-x[5]>2])
print('gaps', [ (x[0],x[1],x[2],x[3],x[5],x[6]) for x in G if not x[7]])
an=[x for x in G if x[7]]; print('anew gaps: unsaid',sum(x[1] for x in an),'said',sum(not x[1] for x in an))
