import sys,os; sys.path.insert(0,'.'); from cast import *
OUT='/home/claude/render/out'; os.makedirs(OUT,exist_ok=True); NR,NI=18,8
reset()
def track(f,turn,n,loop):
    run,(a,b)=load_run(f); T=Matrix.Rotation(math.radians(90+turn),4,'Z'); L=b-a; o=[]
    span=L if loop else min(L,60)
    for i in range(n): o.append({k:T@m for k,m in sample(run,a+span*(i/n if loop else i/(n-1)))[0].items()})
    return o
RUN=track('m_run_neutral',-16,NR,True); IDLE=track('m_idle_breathe_01',-58,NI,False)
for o in list(bpy.data.objects): o.hide_render=True
scene(840,900,16,ortho=2.0,cz=.94)
sun=bpy.data.objects['sol']; sun.rotation_euler=(math.radians(34),0,math.radians(24))
C=[cast(i) for i in range(4)]
for c in C: c.show(False)
cam=bpy.context.scene.camera; cam.location.x=-.10
jobs=[('r',0,9),('r',1,3),('r',2,14),('r',3,6),('i',3,0),('i',0,0)]
jobs+=[('i',1,0),('i',2,0)]
jobs+=[('r',p,k) for p in range(4) for k in range(NR)]
for t,p,k in jobs:
    f=f'{OUT}/{t}{p}_{k:02d}.png'
    if os.path.exists(f): continue
    for c in C: c.show(False)
    c=C[p]; c.show(True); P=(RUN if t=='r' else IDLE)[k]; c.pose(P,lift=.018 if t=='r' else 0)
    if t=='i':
        dg=bpy.context.evaluated_depsgraph_get(); e=c.me.evaluated_get(dg); mz=min((e.matrix_world@v.co).z for v in e.to_mesh().vertices); c.pose(P,lift=-mz)
    bpy.context.scene.render.filepath=f; bpy.ops.render.render(write_still=True)
print('FIM')
