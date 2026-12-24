"""Balões infláveis: silhueta vetorial, relevo calculado a partir da distância até a borda, lateral colorida."""
import cv2,numpy as np,random,sys
from PIL import Image,ImageDraw,ImageFont,ImageChops
from shapely.geometry import box as sb,Polygon
A='/home/claude/portsrc/src/assets/'; F='/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf'
W,H=1040,920; S=2; PW,PH=1000,770
INK=['#8E3B1C','#7C5208','#3B36A8','#0B5F57']; SIDE=['#E08A5B','#E2AE4C','#8F9DEB','#6FBFAE']; h2=lambda c:np.array([int(c[i:i+2],16) for i in(1,3,5)],np.float32)
def code():
    im=Image.new('RGB',(PW,PH),'#1B2440'); d=ImageDraw.Draw(im); r=random.Random(3); c=['#C792EA','#82AAFF','#ECC48D','#7FDBCA','#5B6B8F']
    for k in range(10):
        x=60+(k%4 in(1,2))*80
        while x<PW-120: w=r.randint(90,280); d.rounded_rectangle([x,50+k*72,min(x+w,PW-50),82+k*72],16,fill=r.choice(c)); x+=w+34
    return im
def chart():
    im=Image.new('RGB',(PW,PH),'#FFF3D6'); d=ImageDraw.Draw(im)
    for k,(h,c) in enumerate(((.3,'#F2B632'),(.45,'#E4573D'),(.4,'#F2B632'),(.62,'#E4573D'),(.74,'#F2B632'),(.92,'#E4573D'))): d.rounded_rectangle([50+k*154,PH-40-h*680,170+k*154,PH+30],24,fill=c)
    return im
def crop(src,top=0,z=1,tint=None,left=.5):
    q=Image.open(A+src).convert('RGB'); s=max(PW/q.width,PH/q.height)*z; q=q.resize((round(q.width*s),round(q.height*s)),Image.LANCZOS); x=int((q.width-PW)*left); q=q.crop((x,int(top),x+PW,int(top)+PH))
    return ImageChops.multiply(q,Image.new('RGB',q.size,tint)) if tint else q
B=[(code,'Vai, Caio!',74),(chart,'Relatório\nno ponto!',62),(lambda:crop('dstop/img_04.jpg',top=150,tint='#D6D0FF'),'Demanda\nconcluída!',58),(lambda:crop('seeplace/tela-03.webp',z=1.15),'Qual é o\npróximo?',64)]
def sil(x,y,w,h,r,tail):
    g=sb(x+r,y+r,x+w-r,y+h-r).buffer(r,quad_segs=32); a,b,tip=tail; y0=y+h-30
    q=lambda p0,p1,p2,n=20:[((1-u)**2*p0[0]+2*u*(1-u)*p1[0]+u*u*p2[0],(1-u)**2*p0[1]+2*u*(1-u)*p1[1]+u*u*p2[1]) for u in (k/n for k in range(n+1))]
    ym=(y0+tip[1])/2; g=g.union(Polygon(q((a,y0),(a+8,ym),tip)+q(tip,(b,ym+25),(b,y0))[1:]))
    g=g.buffer(26,quad_segs=16).buffer(-26,quad_segs=16); g=g.buffer(-9,quad_segs=16).buffer(9,quad_segs=16); return np.array(g.exterior.coords)
def fill(p,dx=0,dy=0):
    m=np.zeros((H*S,W*S),np.uint8); cv2.fillPoly(m,[np.round((p+[dx,dy])*S*16).astype(np.int32)],255,cv2.LINE_AA,4); return m
def over(dst,rgb,a):
    """compõe rgb (float) com alfa a (0..1) sobre dst=[rgb pré-mult, alfa]"""
    dst[0]=rgb*a[...,None]+dst[0]*(1-a[...,None]); dst[1]=a+dst[1]*(1-a)
def body(D,p,i,depth=(20,16),puff=34):
    side,ink=h2(SIDE[i]),h2(INK[i]); n=26
    for k in range(n,0,-1):
        m=fill(p,depth[0]*k/n,depth[1]*k/n)/255.; over(D,(side*(1-.28*k/n)+0*ink)[None,None]*np.ones((H*S,W*S,1),np.float32),m)
    m=fill(p); d=np.minimum(cv2.distanceTransform((m>127).astype(np.uint8),cv2.DIST_L2,5)/(puff*S),1); h=np.sqrt(1-(1-d)**2)*puff*S; h=cv2.GaussianBlur(h.astype(np.float32),(0,0),5*S)
    gx,gy=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/8,cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/8; nz=1/np.sqrt(gx*gx+gy*gy+1); nx,ny=-gx*nz,-gy*nz
    L=np.array([-.42,-.62,.66]); L/=np.linalg.norm(L); lam=np.clip(nx*L[0]+ny*L[1]+nz*L[2],0,1)/L[2]; Hh=np.array([L[0],L[1],L[2]+1]); Hh/=np.linalg.norm(Hh); sp=np.clip(nx*Hh[0]+ny*Hh[1]+nz*Hh[2],0,1)**60
    shade=np.clip(1-lam,0,1)*.62; sp=np.where(nz<.985,sp,0); base=np.array([255,255,255],np.float32); c=base*(1-shade[...,None])+(side*.92)*shade[...,None]; c=c+(255-c)*(sp*.9)[...,None]; over(D,c,m/255.)
def paste(D,im,x,y):
    f=np.zeros((H*S,W*S,4),np.float32); q=im.resize((im.width*S,im.height*S),Image.LANCZOS) if im.width<900 else im; a=np.asarray(q,np.float32); f[y*S:y*S+a.shape[0],x*S:x*S+a.shape[1]]=a[:max(0,H*S-y*S),:max(0,W*S-x*S)]; return f
def save(D,n):
    a=D[1]; rgb=np.where(a[...,None]>1e-4,D[0]/np.maximum(a,1e-4)[...,None],0); o=np.dstack([rgb,a*255]).clip(0,255).astype(np.uint8)
    s=np.float32([[0,0],[W*S,0],[W*S,H*S],[0,H*S]]); t=np.float32([[18,14],[W-10,40],[W-10,H-34],[18,H-6]]); pm=o.astype(np.float32); pm[...,:3]*=pm[...,3:]/255; pm=cv2.GaussianBlur(pm,(0,0),.7); w=cv2.warpPerspective(pm,cv2.getPerspectiveTransform(s,t),(W,H),flags=cv2.INTER_AREA|cv2.INTER_LINEAR); w[...,:3]/=np.maximum(w[...,3:]/255,1e-3); Image.fromarray(w.clip(0,255).astype(np.uint8),'RGBA').save(f'props/{n}.png')
def one(i):
    bg,txt,size=B[i]; new=lambda:[np.zeros((H*S,W*S,3),np.float32),np.zeros((H*S,W*S),np.float32)]
    x,y,w,h=70,232,690,532; D=new(); body(D,sil(x,y,w,h,130,(130,300,(62,H-28))),i)
    b=30; pw,ph=w-2*b,h-2*b; m=Image.new('L',(pw*S,ph*S),0); ImageDraw.Draw(m).rounded_rectangle([0,0,pw*S-1,ph*S-1],102*S,fill=255)
    q=bg().resize((pw*S,ph*S),Image.LANCZOS).convert('RGBA'); q.putalpha(m); f=paste(D,q,x+b,y+b); a=f[...,3]/255
    inn=np.pad(np.asarray(m,np.float32)/255,20*S)[20*S:-20*S,20*S:-20*S]; col=f[...,:3]; sh=cv2.GaussianBlur(1-a,(0,0),9*S); M=np.float32([[1,0,5*S],[0,1,8*S]]); sh=cv2.warpAffine(sh,M,(W*S,H*S),borderValue=1); col=col*(1-.38*np.clip(sh*1.3-.1,0,1))[...,None]; over(D,col,a)
    # pessoa: passa da borda de cima e segue os cantos do painel embaixo
    P=Image.open(f'crowd/{i}.png').convert('RGBA'); hh=int(590*S); P=P.resize((round(P.width*hh/P.height),hh),Image.LANCZOS); C=np.zeros((H*S,W*S,4),np.float32); px=(x+w//2)*S-P.width//2-24*S; py=(y+h-b)*S-hh+8*S; pa=np.asarray(P,np.float32); x0=max(0,px); C[py:py+hh,x0:x0+P.width-(x0-px)]=pa[:,x0-px:]
    lim=Image.new('L',(W*S,H*S),0); ImageDraw.Draw(lim).rounded_rectangle([(x+b)*S,-300,(x+w-b)*S,(y+h-b)*S],102*S,fill=255); a=C[...,3]/255*np.asarray(lim,np.float32)/255
    s=cv2.warpAffine(cv2.GaussianBlur(a,(0,0),12*S),np.float32([[1,0,14*S],[0,1,12*S]]),(W*S,H*S))*(D[1]>.5)*.34; D[0]=D[0]*(1-s[...,None]); over(D,(C[...,:3]*1.08).clip(0,255),a); save(D,f'balao-{i}')
    D=new(); two='\n' in txt; fx,fy,fw,fh=(520,44,400,250) if two else (470,70,480,176); body(D,sil(fx,fy,fw,fh,88 if two else 84,(fx+62,fx+190,(fx-22,fy+fh+100))),i,(15,12),26)
    t=Image.new('L',(W*S,H*S),0); ImageDraw.Draw(t).multiline_text(((fx+fw/2)*S,(fy+fh/2-4)*S),txt,font=ImageFont.truetype(F,size*S),fill=255,anchor='mm',align='center',spacing=2*S); over(D,np.ones((H*S,W*S,1),np.float32)*h2(INK[i]),np.asarray(t,np.float32)/255); save(D,f'fala-{i}')
for i in range(4): one(i); print('ok',i)
