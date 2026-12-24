import bpy, math, os, glob
from mathutils import Matrix, Vector, Quaternion
R='/home/claude/rocketbox/Assets/'
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def imp(f):
    b=set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f)
    return [o for o in bpy.data.objects if o not in b]
def short(n): return n.split(' ',1)[1] if ' ' in n else 'Root'
def image(p,data=False):
    im=bpy.data.images.load(p,check_existing=True)
    if data: im.colorspace_settings.name='Non-Color'
    return im
def material(m,tdir,skin_only=False,grade=None):
    """grade: função que recebe caminho da cor e devolve outro (textura ajustada)"""
    name=m.name.split('.')[0]; kind=name.split('_')[-1]
    f=lambda k: (glob.glob(f'{tdir}/*{kind}_{k}.tga') or [None])[0]
    m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
    out=nt.nodes.new('ShaderNodeOutputMaterial'); b=nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0],out.inputs[0])
    c=nt.nodes.new('ShaderNodeTexImage'); p=f('color'); p=grade(p,kind) if grade else p; c.image=image(p); nt.links.new(c.outputs[0],b.inputs['Base Color'])
    if kind=='opacity':
        nt.links.new(c.outputs[1],b.inputs['Alpha']); b.inputs['Roughness'].default_value=.6
    if f('normal'):
        n=nt.nodes.new('ShaderNodeTexImage'); n.image=image(f('normal'),True); nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs[0],nm.inputs['Color']); nt.links.new(nm.outputs[0],b.inputs['Normal'])
    if f('specular'):
        s=nt.nodes.new('ShaderNodeTexImage'); s.image=image(f('specular'),True); r=nt.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value=.82; r.inputs[4].default_value=.36; nt.links.new(s.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs['Roughness'])
    if kind=='head':
        b.inputs['Subsurface Weight'].default_value=.12; b.inputs['Subsurface Radius'].default_value=(.012,.005,.003); b.inputs['Subsurface Scale'].default_value=1
    b.inputs['Specular IOR Level'].default_value=.35
def avatar(path,grade=None):
    n=os.path.basename(path); obs=imp(f'{R}Avatars/{path}/Export/{n}.fbx')
    arm=[o for o in obs if o.type=='ARMATURE'][0]; me=[o for o in obs if o.type=='MESH'][0]
    arm.animation_data_clear(); 
    for m in me.data.materials: material(m,f'{R}Avatars/{path}/Textures',grade=grade)
    for p in me.data.polygons: p.use_smooth=True
    return arm,me
def load_run(f='m_run_neutral'):
    d='xy' if 'run' in f else 'static'
    arm=[o for o in imp(f'{R}Animations/all_animations_max_motextr_{d}/{f}.max.fbx') if o.type=='ARMATURE'][0]
    return arm, tuple(int(x) for x in arm.animation_data.action.frame_range)
def sample(arm,fr):
    s=bpy.context.scene; s.frame_set(int(fr),subframe=fr-int(fr)); bpy.context.view_layer.update()
    return {short(b.name):(arm.matrix_world@b.matrix).copy() for b in arm.pose.bones}, arm.matrix_world.copy()
def apply(tgt,pose,z=None,face=None):
    """copia as rotações de mundo osso a osso; quadril na altura z"""
    W=tgt.matrix_world; Wi=W.inverted()
    bones=sorted(tgt.pose.bones,key=lambda b:len(b.parent_recursive))
    for b in bones:
        k=short(b.name)
        if k not in pose or any(t in k for t in ('Eye','Mouth','Lip','Cheek','brow','Nose','Jaw','Tongue','Masseter','Caninus','lip')): continue
        q=pose[k].to_quaternion(); M=q.to_matrix().to_4x4()
        loc=(W@b.matrix).translation if b.parent else Vector((0,0,z if z else (W@b.matrix).translation.z))
        M.translation=loc
        sc=W.to_scale()[0]
        L=Wi@M; L=Matrix.LocRotScale(L.translation,L.to_quaternion(),None)
        b.matrix=L; bpy.context.view_layer.update()
def scene(w,h,samples=40,ortho=2.1,cz=.95):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.device='CPU'
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.film_transparent=True; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.view_settings.exposure=.35
    wd=bpy.data.worlds.new('w'); s.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.95,.95,1,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.75
    L=bpy.data.lights.new('sol','SUN'); L.energy=4; L.angle=.12; L.color=(1,.94,.84); o=bpy.data.objects.new('sol',L); s.collection.objects.link(o); o.rotation_euler=(math.radians(48),0,math.radians(28))
    c=bpy.data.cameras.new('c'); c.type='PERSP'; c.lens=85; c.sensor_width=36; co=bpy.data.objects.new('c',c); s.collection.objects.link(co); s.camera=co
    c.sensor_fit='VERTICAL'; c.sensor_height=24; d=ortho/2/math.tan(c.angle_y/2); co.location=(0,-d,cz+.18); co.rotation_euler=(math.radians(90)-math.atan(.18/d),0,0)
    bpy.ops.mesh.primitive_plane_add(size=8); bpy.context.object.is_shadow_catcher=True
