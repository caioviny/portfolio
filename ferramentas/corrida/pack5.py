import sys; sys.argv=[sys.argv[0]]+sys.argv[1:]; from PIL import Image
src=open('pack4.py').read(); exec(src[:src.index('for p in ([int(a)')])
for p in ([int(a) for a in sys.argv[1:]] or range(4)):
    ref=clean(f'life2/s{p}_09.png'); top,bot=(0,614) if p else (180,691); X0,X1=40,720
    fs=[f'gest/g{p}_{i:02d}.png' for i in range(10)]+([f'gest/h{p}_{i:02d}.png' for i in range(18)] if p==3 else [])
    c=[cell(f,ref,top,bot) for f in fs]; w,h=c[0][0].size; S=Image.new('RGBA',(w*6,h*-(-len(c)//6))); [S.paste(x,(i%6*w,i//6*h)) for i,(x,_) in enumerate(c)]; S.save(D+f'gestos-{p}.webp',quality=87,method=4,alpha_quality=92); print(p,S.size,[d for _,d in c])
    if not os.path.exists(f'gest/y{p}_08.png') or not os.path.exists(f'gest/z{p}_08.png'): continue
    V=[clean(f'gest/{k}{p}_{i:02d}.png').resize((620,664),Image.LANCZOS) for k in 'zy' for i in range(9)]; S=Image.new('RGBA',(3100,2656)); [S.paste(x,(i%5*620,i//5*664)) for i,x in enumerate(V)]; S.save(D+f'volta-{p}.webp',quality=82,method=4,alpha_quality=88)
