from PIL import Image
import glob,os,numpy as np
src=open('pack.py').read(); exec(src[:src.index('W,H=620')])
W,H=620,664
for p in range(4):
    f=lambda t,i: f'trans/{t}{p}_{i:02d}.png' if os.path.exists(f'trans/{t}{p}_{i:02d}.png') else f'out/{"i%d_00"%p if p<9 else ""}.png'
    S=Image.new('RGBA',(W*5,H*4)); L=[f('a',i) for i in range(9)]+[f('s',i) for i in range(10)]
    for i,x in enumerate(L): S.paste(clean(x).resize((W,H),Image.LANCZOS),(i%5*W,i//5*H))
    S.save(D+f'passagem-{p}.webp',quality=80,method=4,alpha_quality=85); clean(L[-1]).save(D+f'parado-{p}.webp',quality=86,method=6)
    print(p,sum('trans' in x for x in L))
