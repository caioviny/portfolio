from cast import *
import time
FACE=('Eye','Mouth','Lip','Cheek','brow','Nose','Jaw')
def smile_offsets(k):
    """deslocamentos em metros (x para fora, y para frente é negativo, z para cima) de um sorriso de boca fechada"""
    s=1 if k.startswith('L') else -1
    if 'MouthCorner' in k: return Vector((s*.0092,.0040,.0112))
    if 'Cheek' in k: return Vector((s*.0035,-.0030,.0065))
    if k=='MUpperLip': return Vector((0,.0008,.0030))
    if k=='MBottomLip': return Vector((0,.0010,-.0034))
    if 'MouthBottom' in k: return Vector((s*.0030,.0015,.0030))
    if 'BlinkBottom' in k: return Vector((0,0,.0016))
    if 'BlinkTop' in k: return Vector((0,0,-.0004))
    if 'InnerEyebrow' in k: return Vector((s*.0008,0,.0052))
    if 'MiddleEyebrow' in k: return Vector((0,0,.0042))
    if 'OuterEyebrow' in k: return Vector((0,0,.0036))
def fast(arm,pose,z,smile=0,blink=0):
    W=arm.matrix_world; Wq=W.to_quaternion().inverted(); sc=W.to_scale()[0]; Wi=W.inverted(); M={}
    for b in sorted(arm.pose.bones,key=lambda b:len(b.parent_recursive)):
        k=short(b.name); L=b.bone.matrix_local; rel=(M[b.parent.name]@b.parent.bone.matrix_local.inverted()@L) if b.parent else L.copy(); face=any(t in k for t in FACE)
        if face or k not in pose:
            loc=Vector(); 
            if face:
                o=(smile_offsets(k) or Vector())*smile
                if 'BlinkTop' in k: o=o+Vector((0,0,-.0105))*blink
                loc=L.to_quaternion().inverted()@(Wq@o)/sc
            T=rel@Matrix.Translation(loc)
        else: T=Matrix.LocRotScale(rel.translation,Wq@pose[k].to_quaternion(),None)
        if not b.parent: T.translation=Wi@Vector((0,0,z)) if k=='Pelvis' or k=='Root' else T.translation
        M[b.name]=T; b.matrix_basis=rel.inverted()@T
    return M
def put(c,p,lift=0,smile=0,blink=0):
    k=c.zr/.93
    root=[b for b in c.arm.pose.bones if not b.parent][0]
    z=p['Pelvis'].translation.z*k+lift
    fast(c.arm,p,z,smile,blink); bpy.context.view_layer.update()
    d0=z-(c.arm.matrix_world@bone(c.arm,'Pelvis').matrix).translation.z
    if abs(d0)>1e-4: c.arm.location.z+=d0; bpy.context.view_layer.update()
    pv=(c.arm.matrix_world@bone(c.arm,'Pelvis').matrix).translation; c.arm.location.x-=pv.x; c.arm.location.y-=pv.y; bpy.context.view_layer.update()
    if c.harm!=c.arm:
        fast(c.harm,p,z,smile,blink); bpy.context.view_layer.update()
        c.harm.location+=(c.arm.matrix_world@bone(c.arm,'Neck').matrix).translation-(c.harm.matrix_world@bone(c.harm,'Neck').matrix).translation; bpy.context.view_layer.update()
    r=c.hair['rest']; r=Matrix([r[i*4:i*4+4] for i in range(4)]); c.hair.matrix_world=(c.harm.matrix_world@bone(c.harm,'Head').matrix)@r.inverted()
def low(c):
    dg=bpy.context.evaluated_depsgraph_get(); e=c.me.evaluated_get(dg); return min((e.matrix_world@v.co).z for v in e.to_mesh().vertices)
def turned(p,t):
    T=Matrix.Rotation(math.radians(90+t),4,'Z'); return {k:T@m for k,m in p.items()}

ARM=['R UpperArm','R Forearm','R Hand']; LOWER=('Pelvis','Thigh','Calf','Foot','Toe')
def desc(k): 
    i=ARM.index(k); return ARM[i:]+['R Finger*']
def aim(p,k,child,new):
    """gira um osso do braço direito (e o que vem depois dele) para apontar na direção dada"""
    d=(p[child].translation-p[k].translation).normalized(); q=d.rotation_difference(Vector(new).normalized()); o=dict(p); piv=p[k].translation.copy()
    for n in p:
        if n in ARM[ARM.index(k):] or n.startswith('R Finger'): m=p[n]; o[n]=Matrix.LocRotScale(piv+q@(m.translation-piv),q@m.to_quaternion(),None)
    return o
def lerp(a,b,w,only=None):
    return {k:(Matrix.LocRotScale(a[k].translation.lerp(b[k].translation,w),a[k].to_quaternion().slerp(b[k].to_quaternion(),w),None) if (only is None or only(k)) else a[k]) for k in a if k in b}
UP=lambda k: not any(t in k for t in LOWER)
def rot(p,names,axis,deg):
    o=dict(p); q=Quaternion(axis,math.radians(deg))
    for n in p:
        if names(n): m=p[n]; o[n]=Matrix.LocRotScale(m.translation,q@m.to_quaternion(),None)
    return o
def mug(scale=1):
    e=bpy.data.objects.new('caneca',None); bpy.context.collection.objects.link(e); L=[]
    def m(n,c,r):
        x=bpy.data.materials.new(n); x.use_nodes=True; b=x.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=c; b.inputs['Roughness'].default_value=r; return x
    wh=m('louca',(.86,.83,.78,1),.22); br=m('cafe',(.035,.014,.006,1),.15); ac=m('faixa',(.02,.22,.18,1),.3)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=.043,depth=.098); o=bpy.context.object; o.data.materials.append(wh); b=o.modifiers.new('b','BEVEL'); b.width=.006; b.segments=4; b.limit_method='ANGLE'; L.append(o)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=.0436,depth=.022,location=(0,0,-.018)); o=bpy.context.object; o.data.materials.append(ac); L.append(o)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.037,depth=.003,location=(0,0,.0485)); o=bpy.context.object; o.data.materials.append(br); L.append(o)
    bpy.ops.mesh.primitive_torus_add(major_radius=.027,minor_radius=.0065,location=(-.05,0,0),rotation=(math.pi/2,0,0)); o=bpy.context.object; o.data.materials.append(wh); L.append(o)
    for o in L:
        for p in o.data.polygons: p.use_smooth=True
        o.parent=e
    return e,L
