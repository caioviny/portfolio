import sys; src=open('/home/claude/render/life2.py').read(); a=src.index("T=[]\n"); b=src.index("for o in list(bpy.data.objects): o.hide_render=True\nscene("); 
pre=src[:a].replace("TEST=len(sys.argv)>1; ","TEST='teste' in sys.argv; ").replace("life2'","gest'"); exec(pre)
J=[]
# ---- toque na legenda, à esquerda de quem vê: braço estendido, dedo apontando
arm=lambda k:(k.startswith('R ') and UP(k))
def touch(u):
    """u 0..1 estica; passa um pouco além no toque"""
    p=lerp(B,W(20),SM(0,.8,u)*.55,arm); d0=(p['R Forearm'].translation-p['R UpperArm'].translation).normalized(); e0=(p['R Hand'].translation-p['R Forearm'].translation).normalized()
    s=SM(0,1,u); up=d0.lerp(Vector((-.90,-.36,-.22)),s); fo=e0.lerp(Vector((-.93,-.34,.12)),s)
    # no meio do caminho o cotovelo sobe antes de a mão abrir
    fo+=Vector((.0,-.35,.55))*math.sin(math.pi*min(1,u))*.8
    p=aim(p,'R UpperArm','R Forearm',up); p=aim(p,'R Forearm','R Hand',fo); p=rot(p,lambda n:n=='Head',(0,0,1),-24*s); p=rot(p,lambda n:UP(n) and n!='Root' and not n.startswith(('R ','L ')) ,(0,1,0),0)
    return p
for i in range(10): J.append((f'g_{i:02d}',touch((i+1)/10),1.1,0,0,0))
# ---- puxa a tela para cima: a mão desce à frente, agarra e sobe varrendo
KEY=[(0,(-.25,-.10,-.96),(-.15,-.30,-.94)),(.28,(-.35,-.55,-.76),(-.05,-.98,-.05)),(.60,(-.50,-.80,.10),(-.05,-.75,.70)),(1,(-.80,-.48,.17),(-.25,-.35,.90))]
def pull(u):
    p=dict(B); d0=(p['R Forearm'].translation-p['R UpperArm'].translation).normalized(); e0=(p['R Hand'].translation-p['R Forearm'].translation).normalized(); K=[(0,tuple(d0),tuple(e0))]+KEY[1:]
    for (a,x,y),(b,x2,y2) in zip(K,K[1:]):
        if a<=u<=b: t=SM(a,b,u); up,fo=Vector(x).lerp(Vector(x2),t),Vector(y).lerp(Vector(y2),t); break
    p=aim(p,'R UpperArm','R Forearm',up); p=aim(p,'R Forearm','R Hand',fo); return rot(p,lambda n:n=='Head',(1,0,0),10*SM(.3,1,u)-6*SM(0,.28,u)*(1-SM(.3,.6,u)))
for i in range(18): J.append((f'h_{i:02d}',pull((i+1)/18),1.2,0,0,0))
# ---- voltar: freada e arrancada correndo para o outro lado, sem espelhar
DD=1/2.36
def back(ph,w):
    f=ra+((ph+.5)%1)*RL; P=sample(run,f)[0]; o={k:Matrix.LocRotScale(P[k].translation.lerp(B[k].translation,w),P[k].to_quaternion().slerp(B[k].to_quaternion(),w),None) for k in P if k in B}; return turned(o,-164+82*w)
T=[]
for i in range(9): v=(i+1)/10; T.append((f'z_{i:02d}',DD*(1-(1-v)**2),SM(.08,1,v)))
for i in range(9): v=(i+1)/10; T.append((f'y_{i:02d}',-DD*(1-v*v),1-SM(0,.95,v)))
T=[(n,back(ph,w),w) for n,ph,w in T]
rest=src[b:]; c=rest.index("if TEST:"); exec(rest[:c].replace("s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=.18,.90,.36,1","s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=.02,.86,.36,1"))
if TEST:
    OUT='/tmp/gest'; os.makedirs(OUT,exist_ok=True); bpy.context.scene.render.resolution_percentage=50; Q={j[0]:j for j in J}
    for n in ('g_02','g_05','g_09','h_03','h_05','h_09','h_12','h_17'): shoot(3,*Q[n])
    R={t[0]:t for t in T}
    for n in('z_00','z_04','z_08','y_00','y_04','y_08'): shoot(2,n,R[n][1],R[n][2],0,0,1,R[n][2])
else:
    for p in (1,0):
        for j in J:
            if j[0][0]=='g': shoot(p,*j)
    print('GESTOS')
    for p in (3,2,1,0):
        for j in J:
            if j[0][0]=='g' or p==3: shoot(p,*j)
        for n,P,w in T: shoot(p,n,P,w,0,0,1,w)
    print('FIM')
