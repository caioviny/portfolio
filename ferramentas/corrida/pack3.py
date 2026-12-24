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
def upper(fs,cols,crop,ref):
    c=[]; D_=[]
    for f in fs: y,d=shift(big(f),ref,crop[3]); c.append(y.crop(crop)); D_.append(float(d))
    print(D_); w,h=c[0].size; r=-(-len(c)//cols); S=Image.new('RGBA',(w*cols,h*r)); [S.paste(x,(i%cols*w,i//cols*h)) for i,x in enumerate(c)]; return S
for p in ([int(a) for a in sys.argv[1:]] or range(4)):
    L=lambda t,n:[f'life/{t}{p}_{i:02d}.png' for i in range(n)]
    sheet(L('a',9)+L('s',10),5).save(D+f'passagem-{p}.webp',quality=80,method=4,alpha_quality=85); big(f'life/s{p}_09.png').save(D+f'parado-{p}.webp',quality=86,method=6)
    b=(X0,0,X1,int(H*(1-(.36 if p else .28)))-2)
    ref=big(f'life/s{p}_09.png'); s=upper(L('v',9)+L('t',19),7,b,ref); s.save(D+f'vida-{p}.webp',quality=82,method=4,alpha_quality=85); print(p,b,s.size)
    if p: upper(L('c',21),7,b,ref).save(D+f'cafe-{p}.webp',quality=82,method=4,alpha_quality=85)

