import cv2,numpy as np,pickle,collections,sys
F=pickle.load(open('frame.pkl','rb')); im=lambda n:cv2.imread(f'scan/s-{n:03d}.jpg')
def frame(n):
    o=F[n]; xs=[o[0][0],o[2][0],o[1][0]-993,o[3][0]-993]; ys=[o[0][1],o[1][1],o[2][1]-1586,o[3][1]-1586]; return float(np.median(xs)),float(np.median(ys))
def classes(n):
    x,y=frame(n); i=im(n); H,W=i.shape[:2]
    c=cv2.warpAffine(i,np.float32([[1,0,-x],[0,1,-y]]),(993,1586),borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    paper=np.percentile(c[20:1560,20:970].reshape(-1,3),80,axis=0); r=np.clip(c/paper,0,1.05)[:,:,::-1]
    mx=r.max(2); mn=r.min(2); sat=mx-mn; R,G,B=r[:,:,0],r[:,:,1],r[:,:,2]
    hsv=cv2.cvtColor(np.clip(r,0,1).astype(np.float32),cv2.COLOR_RGB2HSV); h=hsv[:,:,0]
    m=np.zeros(h.shape,np.uint8); col=sat>.2
    m[col&((h<14)|(h>335))]=9; m[col&(h>=14)&(h<34)]=4; m[col&(h>=34)&(h<62)]=5; gr=(sat>.105)&(h>=95)&(h<178)&(mx<.93); m[gr]=6; m[(sat>.14)&(h>=190)&(h<250)&(mx<.93)]=7
    lum=r.mean(2); er=cv2.erode(lum,np.ones((3,3)))
    gm=(~col)&(sat<.1)&(er>.5)&(er<.84)&(lum<.86); g=cv2.morphologyEx(gm.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8)); m[(g>0)&(m==0)]=2
    return m,r,lum
def blobs(n):
    m,r,lum=classes(n); m[:, :8]=0; m[:, -8:]=0; out=[]
    for k in(2,4,5,6,7,9):
        q=(m==k).astype(np.uint8)
        N,_,st,ce=cv2.connectedComponentsWithStats(q,connectivity=8); lab=_
        for j in range(1,N):
            x,y,w,h,a=st[j]
            if a<(16 if k!=2 else 24) : continue
            pts=r[y:y+h,x:x+w][lab[y:y+h,x:x+w]==j]; v=pts.sum(1); core=pts[v<=np.percentile(v,40)].mean(0)
            ln=int(round((ce[j][1]-70)/102.5)); kk=k
            if k==7: kk=7 if core[2]<.68 else 8
            if k==9 and core[0]<.76: kk=3
            out.append((kk,min(max(ln,0),14),(993-ce[j][0])/993,int(x),int(y),int(w),int(h),int(a),tuple(np.round(core,2))))
    return out
if __name__=='__main__':
    n=int(sys.argv[1]); B=blobs(n); print(len(B)); print(collections.Counter(b[0] for b in B))
    for k in(7,8,9,3,4,5,2): print(k,[b[8] for b in B if b[0]==k][:14])
    m,r,_=classes(n); pal=np.array([[255,255,255],[0]*3,[150,150,150],[60,0,120],[0,120,255],[0,190,200],[0,140,0],[150,60,0],[255,160,0],[0,0,255]],np.uint8); v=pal[m]; blk=(m==0)&(r.mean(2)<.6); v[blk]=(225,225,225)
    cv2.imwrite('mix.png',v[0:1000])
