import cv2,numpy as np,pickle
im=lambda n:cv2.imread(f'scan/s-{n:03d}.jpg')
T={}
for par,n in((0,76),(1,417)):
    i=im(n); X=(i.shape[1])
    xl=[236,72][par]; xr=[1231,1064][par]
    # corners: bottom frame y ~ (1052/1160)*1870=1696 ; top ~ 68/1160*1870=110
    T[par]=[(i[y-60:y+60,x-60:x+60],x,y) for x,y in((xl,110),(xr,110),(xl,1696),(xr,1696))]
F={}
for n in range(3,605):
    i=im(n); out=[]
    for t,x,y in T[n%2]:
        a=i[max(0,y-130):y+130,max(0,x-130):x+130]; r=cv2.matchTemplate(a,t,cv2.TM_CCOEFF_NORMED); _,v,_,l=cv2.minMaxLoc(r); out.append((max(0,x-130)+l[0]+60,max(0,y-130)+l[1]+60,round(v,2)))
    F[n]=out
pickle.dump(F,open('frame.pkl','wb'))
v=np.array([[c[2] for c in o] for o in F.values()]); print(v.min(0),np.percentile(v,5,axis=0),np.median(v,0))
w=np.array([[o[1][0]-o[0][0],o[3][0]-o[2][0],o[2][1]-o[0][1],o[3][1]-o[1][1]] for o in F.values()]); print(np.percentile(w,[0,2,50,98,100],axis=0)); print(F[76],F[417],F[562])
