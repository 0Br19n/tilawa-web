from fontTools.pens.basePen import BasePen
import pickle,numpy as np
from fontTools.ttLib import TTFont
from functools import lru_cache
import re
src=open('ex.py').read(); exec(src[src.index('class Flat'):src.index('ids=0')])
WD={o[1]:o for o in pickle.load(open('words.pkl','rb'))}
@lru_cache(8)
def font(p): return TTFont(f'v4/p{p}.woff2')
def full(k):
    o=WD[k]; f=font(o[0]); cm=f.getBestCmap(); C=f['COLR'].ColorLayers; gs=f.getGlyphSet(); x=0; out=[]
    for n,ch in enumerate(o[2]):
        g=cm[ord(ch)]
        for l in C.get(g,[]):
            pen=Flat(gs); gs[l.name].draw(pen); out.append((l.colorID,n,[np.array([(q[0]+x,q[1]) for q in c]) for c in pen.c if len(c)>3]))
        x+=f['hmtx'][g][0]
    return o,out,x
PAL={0:(40,40,40),13:(90,90,90),14:(200,120,255),15:(170,170,170),1:(150,150,150),2:(150,150,150),3:(40,0,120),4:(0,130,255),5:(0,170,200),6:(0,150,0),7:(200,60,0),8:(255,180,0),9:(0,0,255)}
def draw(K,fn,cols=8,W=320,H=210):
    import cv2
    im=np.full(((len(K)+cols-1)//cols*H,cols*W,3),255,np.uint8)
    for j,k in enumerate(K):
        o,L,adv=full(k); s=min(.045,(W-20)/max(adv,1)); x0,y0=j%cols*W+10,j//cols*H+140
        for c,n,cs in L:
            if cs: cv2.fillPoly(im,[(a*[s,-s]+[x0,y0]).astype(np.int32) for a in cs],PAL.get(c,(0,255,0)),cv2.LINE_AA)
        cv2.putText(im,f'{k} {len(o[2])}',(x0,y0-122),0,.5,(0,0,255),1)
    cv2.imwrite(fn,im)
