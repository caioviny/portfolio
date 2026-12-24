import sys,os; sys.path.insert(0,'.'); from cast import *
OUT='/home/claude/render/trans'; os.makedirs(OUT,exist_ok=True)
NA,NS,DD=9,10,1.0/2.36   # quadros de arrancada, de freada, ciclos percorridos em 1 m
SM=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
reset()
run,(a,b)=load_run('m_run_neutral'); L=b-a
RAW=lambda ph:sample(run,a+(ph%1)*L)[0]
sm=[RAW(i/18) for i in range(18)]
import json
json.dump([{k:[round(v,3) for v in m[k].translation] for k in m if k in('L Foot','R Foot','L Toe0','R Toe0','Pelvis')} for m in sm],open('pes.json','w'))
idle,(c,d)=load_run('m_idle_breathe_01'); I=sample(idle,c)[0]
TURN=(-16,-82)
def blend(ph,w):
    P=RAW(ph); T=Matrix.Rotation(math.radians(90+TURN[0]+(TURN[1]-TURN[0])*w),4,'Z'); o={}
    for k in P:
        if k not in I: continue
        q=P[k].to_quaternion().slerp(I[k].to_quaternion(),w); t=P[k].translation.lerp(I[k].translation,w); o[k]=T@Matrix.LocRotScale(t,q,None)
    return o
JO=[]
for i in range(NS): v=(i+1)/NS; JO.append(('s',i,blend(DD*(1-(1-v)**2),SM(.08,1,v)),SM(.08,1,v)))
for i in range(NA): v=(i+1)/(NA+1); JO.append(('a',i,blend(-DD*(1-v*v),1-SM(0,.95,v)),1-SM(0,.95,v)))
for o in list(bpy.data.objects): o.hide_render=True
scene(840,900,16,ortho=2.0,cz=.94)
bpy.data.objects['sol'].rotation_euler=(math.radians(34),0,math.radians(24)); bpy.context.scene.camera.location.x=-.10
C=[cast(i) for i in range(4)]
order=[(p,j) for p in (3,) for j in (9,4,13)]+[(p,j) for p in (3,2,1,0) for j in range(len(JO))]
for p,j in order:
    t,i,P,w=JO[j]; f=f'{OUT}/{t}{p}_{i:02d}.png'
    if os.path.exists(f): continue
    for x in C: x.show(False)
    x=C[p]; x.show(True); x.pose(P,lift=.018)
    dg=bpy.context.evaluated_depsgraph_get(); e=x.me.evaluated_get(dg); mz=min((e.matrix_world@v.co).z for v in e.to_mesh().vertices)
    x.pose(P,lift=.018*(1-w)-(mz)*w)
    bpy.context.scene.render.filepath=f; bpy.ops.render.render(write_still=True)
print('FIM')
