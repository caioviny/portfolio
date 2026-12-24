import sys,os; sys.path.insert(0,'.'); from alive import *
TEST=len(sys.argv)>1; OUT='/home/claude/render/life'; os.makedirs(OUT,exist_ok=True)
SM=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
reset()
run,(ra,rb)=load_run('m_run_neutral'); RL=rb-ra
idle,(c0,_)=load_run('m_idle_breathe_01'); I=sample(idle,c0)[0]
wv,(wa,wb)=load_run('m_wave_01'); dk,(da,db)=load_run('m_drink_drinking')
W=lambda f:sample(wv,wa+f)[0]; D=lambda f:sample(dk,da+f)[0]
# --- vida parado: respira, balança o tronco e a cabeça
def alive(t):
    a=t*2*math.pi; p=dict(I)
    trunk=lambda n: UP(n) and n!='Root'
    p=rot(p,trunk,(1,0,0),.7*math.sin(a)); p=rot(p,trunk,(0,1,0),.9*math.sin(a+1.1))
    head=lambda n: n in('Head',)
    p=rot(p,head,(0,0,1),4.5*math.sin(a+.6)); p=rot(p,head,(0,1,0),2.6*math.sin(a+2)); return p
B=alive(0)
def wave(f):
    p=lerp(B,W(f),1,UP); w=SM(6,24,f); arm=lerp(p,I,.36*w,lambda k:k=='R UpperArm'); return rot(arm,lambda n:n=='Head',(0,1,0),-5*w)
HOLD=lerp(B,D(4),1,lambda k:k.startswith('R ') and UP(k))
def behind(p):
    p=aim(p,'R UpperArm','R Forearm',(-.30,.62,-.80)); return aim(p,'R Forearm','R Hand',(.62,.50,-.55))
BH=behind(HOLD)
# sobe até a boca no trecho em que a mão fica mais alta
hz=[(D(f)['R Hand'].translation.z,f) for f in range(0,340,5)]; top=max(hz)[1]; start=max(f for z,f in hz if f<top and z<1.13)
def drink(v): return lerp(B,D(start+(top-start)*v),1,lambda k:(k.startswith('R ') or k in('Head','Neck')) and UP(k))
J=[]  # nome, pose, sorriso, piscada, caneca, inteiro
for i in range(8): J.append((f'v_{i:02d}',alive(i/8),1,0,0,0))
J.append(('v_08',alive(0),1,1,0,0))
for i in range(11): J.append((f't_{i:02d}',wave(4+i*2.4),1.15,0,0,0))
for i in range(8): J.append((f't_{11+i:02d}',wave(30.4+i*3.2),1.2,0,0,0))
for i in range(6): J.append((f'c_{i:02d}',lerp(B,BH,SM(0,1,(i+1)/6),lambda k:k.startswith('R ') and UP(k)),1,0,0,0))
for i in range(6): J.append((f'c_{6+i:02d}',lerp(BH,HOLD,SM(0,1,(i+1)/6),lambda k:k.startswith('R ') and UP(k)),1,0,1,0))
for i in range(9): v=SM(0,1,(i+1)/9); J.append((f'c_{12+i:02d}',lerp(HOLD,drink(max(.001,v)),min(1,v*3),UP),1-.75*SM(.5,1,v),0.8 if i==8 else 0,1,0))
print('beber',start,top)
DD=1/2.36
def mixrun(ph,w):
    f=ra+(ph%1)*RL; P=sample(run,f)[0]; o={k:Matrix.LocRotScale(P[k].translation.lerp(B[k].translation,w),P[k].to_quaternion().slerp(B[k].to_quaternion(),w),None) for k in P if k in B}
    return turned(o,-16+(-82+16)*w)
T=[]
for i in range(10): v=(i+1)/10; w=SM(.08,1,v); T.append((f's_{i:02d}',DD*(1-(1-v)**2),w))
for i in range(9): v=(i+1)/10; w=1-SM(0,.95,v); T.append((f'a_{i:02d}',-DD*(1-v*v),w))
T=[(n,mixrun(ph,w),w) for n,ph,w in T]
for o in list(bpy.data.objects): o.hide_render=True
scene(700,750,12,ortho=2.0,cz=.94); s=bpy.context.scene; s.render.use_persistent_data=True; s.camera.location.x=-.10
bpy.data.objects['sol'].rotation_euler=(math.radians(34),0,math.radians(24))
s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=.18,.90,.36,1
cup,cl=mug(); C=[cast(i) for i in range(4)]
def cupat(c):
    # caneca presa à mão: posição medida na pose de segurar, de pé
    put(c,turned(HOLD,-82)); g=lambda k:(c.arm.matrix_world@bone(c.arm,k).matrix)
    mid=(g('R Finger02').translation+g('R Finger22').translation+g('R Finger12').translation)/3
    h=g('R Hand'); hand=h.translation; out=(mid-hand); out.z=0
    M=Matrix.LocRotScale(mid+Vector((0,0,.012)),Quaternion((0,0,1),math.atan2(out.y,out.x)),None); c.cup=Matrix.LocRotScale(h.translation,h.to_quaternion(),None).inverted()@M
def shoot(p,name,pose,smile,blink,cupv,full,w=1):
    f=f'{OUT}/{name[0]}{p}{name[1:]}.png'
    if os.path.exists(f) and not TEST: return
    c=C[p]; [x.show(False) for x in C]; c.show(True); P=pose if full else turned(pose,-82); sm=smile*(1.25 if p else 1)
    if full: put(c,P,smile=sm); put(c,P,lift=.018*(1-w)-low(c)*w,smile=sm)
    else:
        if not hasattr(c,'floor'): put(c,turned(B,-82)); c.floor=-low(c)
        put(c,P,lift=c.floor,smile=sm,blink=blink)
    for o in cl: o.hide_render=not cupv
    if cupv: h=c.arm.matrix_world@bone(c.arm,'R Hand').matrix; cup.matrix_world=Matrix.LocRotScale(h.translation,h.to_quaternion(),None)@c.cup
    s.render.use_border=not full; s.render.border_min_y=.36 if p else .28; s.render.filepath=f; t=time.time(); bpy.ops.render.render(write_still=True); print('TEMPO',f[-10:],round(time.time()-t,1),flush=True)
for c in C: cupat(c); c.show(False)
if TEST:
    OUT='/tmp/life'; os.makedirs(OUT,exist_ok=True); Q={j[0]:j for j in J}
    for p,n in ((3,'t_10'),(3,'t_15'),(3,'c_05'),(3,'c_11'),(3,'c_16'),(3,'c_20'),(0,'t_13'),(1,'c_11')): shoot(p,*Q[n])
else:
    for p in (3,2,1,0):
        for n,P,w in T: shoot(p,n,P,w,0,0,1,w)
        for j in J:
            if p or j[0][0]!='c': shoot(p,*j)
    print('FIM')
