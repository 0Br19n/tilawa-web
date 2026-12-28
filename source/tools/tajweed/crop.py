import collections
import sys,cv2,numpy as np,bisect,pickle
from collections import defaultdict
BX=pickle.load(open('boxes.pkl','rb')); PG=defaultdict(list)
for o in BX: PG[o[0]].append(o)
R,win,off=pickle.load(open('g.pkl','rb')); MA=defaultdict(list)
for a,b in R:
    if a: MA[a[2]].append((a[0],b and b[0],b and b[1]==a[1]))
MM=sorted((a[0],b[0]-a[0]) for a,b in R if a and b and a[1]==b[1])
src=open('extra.py').read(); exec(src[src.index('def ext'):src.index('def cols')]); O={o[1]:o for o in BX}
from blobs import im,frame
def crop(k,pad=.02):
    p=O[k][0]; e=[x for x in ext(p) if x[2]==k][0]; s0=(p-3)*15+e[0]; o=float(np.interp(s0,win+1,off)); s0+=o; s1=s0+e[1]-e[0]
    i=bisect.bisect(MM,(s0,0)); ds=[d for x,d in MM[max(0,i-3):i+3] if abs(x-s0)<.5]; d=float(np.median(ds)) if ds else 0
    s0+=d;s1+=d; mid=(s0+s1)/2; g=int(mid); pp,ln=g//15+3,g%15; u0,u1=s0-g-pad,s1-g+pad; x,y=frame(pp); c=im(pp); H,W=c.shape[:2]; a=int(x+8+977*(1-u1));b=int(x+8+977*(1-u0)); t=int(y+70+102.5*ln-62)
    return c[max(0,t):t+118,max(0,a):min(W,max(b,a+20))]
if __name__=='__main__':
    K=sys.argv[1:]; W,H=300,150; im_=np.full(((len(K)+7)//8*H,8*W,3),255,np.uint8)
    for j,k in enumerate(K):
        c=crop(k); s=min(1.6,(W-8)/c.shape[1],(H-22)/c.shape[0]); c=cv2.resize(c,None,fx=s,fy=s,interpolation=cv2.INTER_CUBIC); y,x=j//8*H+20,j%8*W+4; im_[y:y+c.shape[0],x:x+c.shape[1]]=c; cv2.putText(im_,k,(x,y-5),0,.5,(0,0,255),1)
    cv2.imwrite('mix.png',im_)
