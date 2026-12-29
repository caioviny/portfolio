import sys,os; from PIL import Image,ImageChops; import numpy as np
src=open('pack.py').read(); exec(src[:src.index('W,H=700')])
D='/home/claude/portsrc/src/assets/corrida/'; X0,X1=145,825; FE=12
A=lambda m,b:np.asarray(m.getchannel('A'),float)[b-44:b-6,220:680]/255
def cell(f,ref,top,bot):
    x=clean(f); mv=lambda d:x.transform(x.size,Image.AFFINE,(1,0,d,0,1,0),Image.BICUBIC); r=A(ref,bot); d=min(range(-6,7),key=lambda d:np.abs(A(mv(d),bot)-r).mean()); q=np.array(mv(d) if d else x).astype(float)   # deslocamento inteiro: não perde nitidez
    for k in range(FE): q[bot-1-k,:,3]*=(k+.5)/FE
    return Image.fromarray(q.astype('uint8'),'RGBA').crop((X0,top,X1,bot)),d
import cv2
def so_olhos(f,ref,p):
    """mesma imagem parada, trocando só os olhos: nada mais no quadro se mexe"""
    v=clean(f'life2/v{p}_08.png'); bot=614; mv=lambda x,d:x.transform(x.size,Image.AFFINE,(1,0,d,0,1,0),Image.BICUBIC); r=A(ref,bot); d=min(range(-6,7),key=lambda d:np.abs(A(mv(v,d),bot)-r).mean()); R=np.asarray(ref).astype(np.float32); V=np.asarray(mv(v,d)).astype(np.float32); dif=cv2.GaussianBlur(np.abs(V[...,:3]-R[...,:3]).max(-1)*(R[...,3]>250),(0,0),1.6); al=np.asarray(ref.getchannel('A'))>120; top=np.where(al.sum(1)>12)[0][0]; dif[:top+30]=0; dif[top+110:]=0; q=(dif>16).astype(np.uint8); nb,lb,st,ce=cv2.connectedComponentsWithStats(q); k=[i for i in np.argsort(-st[:,4]) if i][:2]; m=cv2.dilate(np.isin(lb,k).astype(np.uint8),np.ones((9,9),np.uint8)).astype(np.float32); m=np.clip(cv2.GaussianBlur(m,(0,0),1.6),0,1)[...,None]; X=np.asarray(mv(clean(f),d)).astype(np.float32); o=R*(1-m)+X*m; o[...,3]=R[...,3]; print('olhos',f,[tuple(ce[i].round().astype(int)) for i in k],d); return Image.fromarray(o.clip(0,255).astype(np.uint8),'RGBA')
for p in ([int(a) for a in sys.argv[1:]] or range(4)):
    ref=clean(f'life2/s{p}_09.png'); nitido(ref).save(D+f'parado-{p}.webp',quality=94,method=6,alpha_quality=95); top,bot=(0,614)
    os.makedirs('/tmp/olh',exist_ok=True); [so_olhos(f'life2/{q}.png',ref,p).save(f'/tmp/olh/{q}.png') for q in [f'v{p}_08']+[f'e{p}_{i:02d}' for i in range(4)]]
    for n,fs in (('vida',[f'/tmp/olh/v{p}_08']+[f't{p}_{i:02d}' for i in range(28)]+[f'/tmp/olh/e{p}_{i:02d}' for i in range(4)]),('cafe',[f'c{p}_{i:02d}' for i in range(21)] if p else [])):
        if not fs: continue
        c=[cell(f'{f}.png' if f[0]=='/' else f'life2/{f}.png',ref,top,bot) for f in fs]; w,h=c[0][0].size; S=Image.new('RGBA',(w*6,h*-(-len(c)//6))); [S.paste(x,(i%6*w,i//6*h)) for i,(x,_) in enumerate(c)]; nitido(S).save(D+f'{n}-{p}.webp',quality=88,method=4,alpha_quality=92); print(n,p,S.size,[d for _,d in c],os.path.getsize(D+f'{n}-{p}.webp')//1024)
