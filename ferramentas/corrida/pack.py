from PIL import Image
import glob,os,sys,numpy as np
D='/home/claude/portsrc/src/assets/corrida/'; os.makedirs(D,exist_ok=True)
def clean(p):
    im=Image.open(p).convert('RGBA'); a=np.asarray(im).copy(); al=a[...,3].astype(float); h,w=al.shape
    al=np.clip((al-14)/241*255,0,255); e=np.minimum(np.arange(w),np.arange(w)[::-1])/40; dark=a[...,:3].max(-1)<6; edge=np.clip(e,0,1)
    bt=np.clip(np.arange(h)[::-1]/22,0,1)[:,None]; al=al*edge[None]; al=np.where(dark,al*bt,al); a[...,3]=al.astype('uint8'); return Image.fromarray(a)
W,H=620,664
for p in range(4):
    fs=sorted(glob.glob(f'out/r{p}_*.png'));  fs=fs if len(fs)==18 else sorted(glob.glob(f'velho/r{p}_*.png'))
    if len(fs)==18:
        S=Image.new('RGBA',(W*6,H*3))
        for i,f in enumerate(fs): S.paste(clean(f).resize((W,H),Image.LANCZOS),(i%6*W,i//6*H))
        S.save(D+f'fase-{p}.webp',quality=80,method=4,alpha_quality=85)
    if os.path.exists(f'out/i{p}_00.png'): clean(f'out/i{p}_00.png').save(D+f'parado-{p}.webp',quality=86,method=6)
for a in ('senai','mj','tubomills','metro'):
    if os.path.exists(f'props/{a}.png'): clean(f'props/{a}.png').save(D+f'cenario-{a}.webp',quality=84,method=6)
