import pickle,sys,collections,numpy as np,bisect
from multiprocessing import Pool
from cmp import *
import cmp as C
def ps(p):
    C_ok=set(range(15)); L=collections.defaultdict(list)
    for b in blobs(p): L[b[1]].append((b[0],(993-b[3]-b[5]-8)/977,(993-b[3]-8)/977,b[7],0))
    res=[]
    for ln,its in L.items():
        if sum(i[3] for i in its if i[0]==5)>2500: continue   # a surah's title
        for k in clus(its,.012):
            if k[3]>=(30 if k[0]!=2 else 45): res.append(((p-3)*15+ln+(k[1]+k[2])/2,k[0],0,k[3],k[2]-k[1]))
    return sorted(res)
def fs(p): return [((p-3)*15+a[0],)+tuple(a[1:]) for a in fontside(p)]
if __name__=='__main__':
    with Pool(2) as q: A=[x for l in q.map(fs,range(3,605),8) for x in l]; B=[x for l in q.map(ps,range(3,605),8) for x in l]
    A.sort();B.sort(); print(len(A),len(B))
    pickle.dump((A,B),open('glob.pkl','wb'))
