import sys,pickle,random,cv2,numpy as np
from full import *
P=pickle.load(open('plan.pkl','rb')); BL=(200,60,0); 
def pd(K,fn,cols=9,W=285,H=200):
    im=np.full(((len(K)+cols-1)//cols*H,cols*W,3),255,np.uint8)
    for j,k in enumerate(K):
        o,L,adv=full(k); m,sp=P.get(k,({},None)); s=min(.042,(W-20)/max(adv,1)); x0,y0=j%cols*W+10,j//cols*H+135; tr=lambda a:(np.asarray(a)*[s,-s]+[x0,y0]).astype(np.int32)
        for c,n,cs in L:
            if not cs or c==14 or (sp and c in sp[0]): continue
            c=m.get(c,c); c=0 if c==15 else c; cv2.fillPoly(im,[tr(a) for a in cs],PAL.get(c,(0,255,0)),cv2.LINE_AA)
        if sp:
            for G,col in ((sp[2],PAL[0] if sp[0]!=(8,) else PAL[8]),(sp[1],BL if sp[0]!=(8,) else PAL[0])):
                for g in G:
                    for a in getattr(g,'geoms',[g]):
                        if a.geom_type=='Polygon' and not a.is_empty: cv2.fillPoly(im,[tr(a.exterior.coords)]+[tr(i.coords) for i in a.interiors],col,cv2.LINE_AA)
        cv2.putText(im,k,(x0,y0-119),0,.45,(0,0,255),1)
    cv2.imwrite(fn,im)
if __name__=='__main__':
    S=[k for k,(m,sp) in P.items() if sp and (sp[0]!=(7,))]
    if sys.argv[1]!='0': random.seed(int(sys.argv[1])); S=random.sample([k for k,(m,sp) in P.items() if (sp and sp[0]==(7,)) or 4 in m or 8 in m or sys.argv[1]>'5'],54)
    print(len(S)); pd(S,'mix.png')
