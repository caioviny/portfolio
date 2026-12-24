import sys,os; from PIL import Image,ImageChops; import numpy as np
src=open('pack.py').read(); exec(src[:src.index('W,H=620')])
D='/home/claude/portsrc/src/assets/corrida/'; X0,X1=145,825; FE=12
A=lambda m,b:np.asarray(m.getchannel('A'),float)[b-44:b-6,220:680]/255
def cell(f,ref,top,bot):
    x=clean(f); mv=lambda d:x.transform(x.size,Image.AFFINE,(1,0,d,0,1,0),Image.BICUBIC); r=A(ref,bot); d=min(range(-6,7),key=lambda d:np.abs(A(mv(d),bot)-r).mean()); q=np.array(mv(d) if d else x).astype(float)   # deslocamento inteiro: não perde nitidez
    for k in range(FE): q[bot-1-k,:,3]*=(k+.5)/FE
    return Image.fromarray(q.astype('uint8'),'RGBA').crop((X0,top,X1,bot)),d
for p in ([int(a) for a in sys.argv[1:]] or range(4)):
    ref=clean(f'life2/s{p}_09.png'); ref.save(D+f'parado-{p}.webp',quality=93,method=6,alpha_quality=95); top,bot=(0,614) if p else (180,691)
    for n,fs in (('vida',[f'v{p}_08']+[f't{p}_{i:02d}' for i in range(28)]),('cafe',[f'c{p}_{i:02d}' for i in range(21)] if p else [])):
        if not fs: continue
        c=[cell(f'life2/{f}.png',ref,top,bot) for f in fs]; w,h=c[0][0].size; S=Image.new('RGBA',(w*6,h*-(-len(c)//6))); [S.paste(x,(i%6*w,i//6*h)) for i,(x,_) in enumerate(c)]; S.save(D+f'{n}-{p}.webp',quality=87,method=4,alpha_quality=92); print(n,p,S.size,[d for _,d in c],os.path.getsize(D+f'{n}-{p}.webp')//1024)
