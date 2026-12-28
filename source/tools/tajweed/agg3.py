import pickle,collections
R,_,_=pickle.load(open('g.pkl','rb')); BX=pickle.load(open('boxes.pkl','rb')); O={o[1]:o for o in BX}; nx={a[1]:b[1] for a,b in zip(BX,BX[1:])}
W=pickle.load(open('words.pkl','rb')); h14={o[1] for o in W if any(c==14 for c,_ in o[5])}
N={2:'رمادي',3:'لازم',4:'جائز',5:'طبيعي',6:'غنة',7:'راء',8:'قلقلة',9:'واجب',None:'أسود'}
# only where the alignment holds: 8 of the 12 neighbours agree
ok=[bool(a and b and a[1]==b[1]) for a,b in R]; st=collections.defaultdict(collections.Counter); ex=collections.defaultdict(list); used=0;tot=0
for i,(a,b) in enumerate(R):
    if not a: continue
    tot+=1; nb=[ok[j] for j in range(max(0,i-8),min(len(R),i+9)) if j!=i and R[j][0]]
    if sum(nb)/max(1,len(nb))<.8: continue
    used+=1; k=a[2]; e='waqf' if k in h14 else 'end' if nx.get(k,'').endswith(':0') else 'mid'; y=b and b[1]; st[e,a[1]][y]+=1
    if y!=a[1]: ex[e,a[1],y].append(k)
print('used',used,'of',tot,'%.3f'%(used/tot)); T=sum(sum(c.values()) for c in st.values()); print('agree %.4f'%(sum(c[k[1]] for k,c in st.items())/T))
for k,c in sorted(st.items()): n=sum(c.values()); print(k[0],N[k[1]],n,'%.3f'%(c[k[1]]/n),[(N[y],m) for y,m in c.most_common(4) if y!=k[1]])
pickle.dump(dict(ex),open('mm.pkl','wb')); W3={k:v for k,v in ex.items() if k[2] is not None}
print('another colour',sum(map(len,W3.values())))
for k,v in sorted(ex.items(),key=lambda x:-len(x[1])): print(k[0],N[k[1]],'→',N[k[2]],len(v),' '.join(q+O[q][3] for q in v[::max(1,len(v)//12)][:12]))
