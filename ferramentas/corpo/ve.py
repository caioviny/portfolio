"""Vista rápida em barro: lista de (V,F,cor,desloca) lado a lado."""
import bpy, numpy as np, math
def malha(nome,V,F,liso=True):
    me=bpy.data.meshes.new(nome); F=np.asarray(F); k=F.shape[1]; me.vertices.add(len(V)); me.vertices.foreach_set('co',np.asarray(V,np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel().astype(np.int32)); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,k,dtype=np.int32)); me.update(calc_edges=True); me.validate()
    if liso: me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool))
    o=bpy.data.objects.new(nome,me); bpy.context.scene.collection.objects.link(o); return o
def cena(larg,alt,x0,x1,z0,z1,ams=16,az=0,luz=1.):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=ams; s.cycles.use_denoising=True; s.cycles.max_bounces=3; s.render.resolution_x,s.render.resolution_y=larg,alt; s.view_settings.view_transform='AgX'; s.view_settings.exposure=.2
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=max(x1-x0,(z1-z0)*larg/alt) if larg>=alt else max(z1-z0,(x1-x0)*alt/larg); o=bpy.data.objects.new('c',c); s.collection.objects.link(o); s.camera=o; o.location=((x0+x1)/2,-8,(z0+z1)/2); o.rotation_euler=(math.pi/2,0,0)
    w=bpy.data.worlds.new('w'); w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.85,.9,1); w.node_tree.nodes['Background'].inputs[1].default_value=.35*luz; s.world=w
    for p,e,t in(((-3,-4,4),420,1.6),((4,-3,2),110,3),((1.5,4,3.5),260,1.5)):
        l=bpy.data.lights.new('l','AREA'); l.energy=e*luz; l.size=t; q=bpy.data.objects.new('l',l); q.location=((x0+x1)/2+p[0],p[1],p[2]); s.collection.objects.link(q); from mathutils import Vector; q.rotation_euler=(Vector(((x0+x1)/2,0,1.))-q.location).to_track_quat('-Z','Y').to_euler()
def mat(cor,r=.55):
    m=bpy.data.materials.new('m'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*cor,1); b.inputs['Roughness'].default_value=r; return m
def salva(f): bpy.context.scene.render.filepath=f; bpy.ops.render.render(write_still=True)
def limpa(): bpy.ops.wm.read_factory_settings(use_empty=True)
