import sys,os,glob; from PIL import Image; import numpy as np
D='/home/claude/portsrc/src/assets/corrida/'; W,H=620,664; X0,X1=100,568
src=open('pack.py').read(); exec(src[:src.index('W,H=620')])
D='/home/claude/portsrc/src/assets/corrida/'
def big(f): return clean(f).resize((W,H),Image.LANCZOS)
def sheet(fs,cols,crop=None):
    c=[big(f) for f in fs]; c=[x.crop(crop) for x in c] if crop else c; w,h=c[0].size; r=-(-len(c)//cols); S=Image.new('RGBA',(w*cols,h*r)); [S.paste(x,(i%cols*w,i//cols*h)) for i,x in enumerate(c)]; return S
FE=8
def shift(x,ref,bot):
    # alinha o quadril com a pose parada (subpixel) e esmaece as últimas linhas, para emendar com as pernas
    A=lambda m:np.asarray(m.getchannel('A'),float)[bot-30:bot-4,150:470]/255
    a,r=A(x),A(ref); best=min((np.abs(np.asarray(x.getchannel('A').transform(x.size,Image.AFFINE,(1,0,d,0,1,0),Image.BICUBIC),float)[bot-30:bot-4,150:470]/255-r).mean(),d) for d in np.arange(-5,5.1,.25))
    y=x.transform(x.size,Image.AFFINE,(1,0,best[1],0,1,0),Image.BICUBIC); q=np.array(y).astype(float)
    for k in range(FE): q[bot-1-k,:,3]*=(k+.5)/FE
    q[bot:]=0; return Image.fromarray(q.clip(0,255).astype('uint8'),'RGBA'),best[1]
import cv2
DIS=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); DIS.setFinestScale(0)
def cells(fs,crop,ref): return [shift(big(f),ref,crop[3])[0].crop(crop) for f in fs]
def between(A,B,n):
    """n quadros intermediários por fluxo óptico: desloca os pixels em vez de misturar as imagens"""
    pm=lambda m:(lambda q:np.dstack([q[...,:3]*q[...,3:]/255,q[...,3]]))(np.asarray(m,np.float32)); a,b=pm(A),pm(B)
    g=lambda q:cv2.cvtColor((q[...,:3]+(255-q[...,3:])*np.float32([.9,.95,.93])).clip(0,255).astype(np.uint8),cv2.COLOR_RGB2GRAY)
    f=DIS.calc(g(a),g(b),None); r=DIS.calc(g(b),g(a),None); f,r=[cv2.GaussianBlur(z,(0,0),3) for z in(f,r)]; h,w=a.shape[:2]; X,Y=np.meshgrid(np.arange(w,dtype=np.float32),np.arange(h,dtype=np.float32)); O=[]
    for k in range(1,n+1):
        t=k/(n+1); wa=cv2.remap(a,X-t*f[...,0],Y-t*f[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT); wb=cv2.remap(b,X-(1-t)*r[...,0],Y-(1-t)*r[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT)
        q=wa*(1-t)+wb*t; al=q[...,3:].clip(0,255); O.append(Image.fromarray(np.dstack([q[...,:3]/np.maximum(al/255,1e-3),al]).clip(0,255).astype(np.uint8),'RGBA'))
    return O
def lay(c,cols=7):
    w,h=c[0].size; r=-(-len(c)//cols); S=Image.new('RGBA',(w*cols,h*r)); [S.paste(x,(i%cols*w,i//cols*h)) for i,x in enumerate(c)]; return S
for p in ([int(a) for a in sys.argv[1:]] or range(4)):
    L=lambda t,n:[f'life/{t}{p}_{i:02d}.png' for i in range(n)]
    sheet(L('a',9)+L('s',10),5).save(D+f'passagem-{p}.webp',quality=80,method=4,alpha_quality=85); big(f'life/s{p}_09.png').save(D+f'parado-{p}.webp',quality=86,method=6)
    b=(X0,0,X1,int(H*(1-(.36 if p else .28)))-2)
    ref=big(f'life/s{p}_09.png'); v=cells(L('v',9),b,ref); t=cells(L('t',19),b,ref); br=[]
    for k in range(8): br+=[v[k]]+between(v[k],v[(k+1)%8],3)
    s=lay(br+[v[8]]+between(v[0],t[0],4)+t); s.save(D+f'vida-{p}.webp',quality=80,method=4,alpha_quality=85); print(p,s.size)
    if p: c=cells(L('c',21),b,ref); lay(c+between(v[0],c[0],3)+between(c[11],c[12],2)).save(D+f'cafe-{p}.webp',quality=80,method=4,alpha_quality=85)
