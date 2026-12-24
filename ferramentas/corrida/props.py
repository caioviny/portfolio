import sys; sys.path.insert(0,'/home/claude/render'); from core import *
import random, numpy as np
A='/home/claude/portsrc/src/assets/'; OUT='/home/claude/render/props/'; os.makedirs(OUT,exist_ok=True)
def mat(n,c,rough=.5,metal=0,emit=None,img=None,es=1):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; f=lambda h:tuple(((int(h[i:i+2],16)/255)/12.92 if int(h[i:i+2],16)<=10 else ((int(h[i:i+2],16)/255+.055)/1.055)**2.4) for i in(1,3,5))+(1,)
    b.inputs['Base Color'].default_value=f(c); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if img:
        t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(img); m.node_tree.links.new(t.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=es; b.inputs['Base Color'].default_value=(0,0,0,1)
    elif emit: b.inputs['Emission Color'].default_value=f(emit); b.inputs['Emission Strength'].default_value=es
    return m
def box(sx,sy,sz,m,loc=(0,0,0),rot=(0,0,0),bev=.02,parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,rotation=False)
    if bev: x=o.modifiers.new('b','BEVEL'); x.width=bev; x.segments=5
    for p in o.data.polygons: p.use_smooth=True
    o.data.materials.append(m); o.parent=parent; return o
def cyl(r,h,m,loc=(0,0,0),rot=(0,0,0),bev=.01,v=64,r2=None,parent=None):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r if r2 is None else r2,depth=h,location=loc,rotation=rot); o=bpy.context.object
    if bev: x=o.modifiers.new('b','BEVEL'); x.width=bev; x.segments=4; x.limit_method='ANGLE'
    for p in o.data.polygons: p.use_smooth=True
    o.data.materials.append(m); o.parent=parent; return o
def empty(loc=(0,0,0),rot=(0,0,0)):
    e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e); e.location=loc; e.rotation_euler=rot; return e
def screen(w,h,img,parent,y=-.0,loc=(0,0,0),es=.95):
    bpy.ops.mesh.primitive_plane_add(size=1,rotation=(math.pi/2,0,0)); o=bpy.context.object; o.scale=(w,h,1); o.parent=parent; o.location=loc; o.data.materials.append(mat('tela','#000000',.18,img=img,es=es)); return o
def phone(img,loc,rot,h=2.0):
    e=empty(loc,rot); w=h*9/16*1.0; box(w+.09,.09,h+.09,mat('corpo','#12151C',.28,.5),bev=.075,parent=e); screen(w,h,img,e,loc=(0,-.0465,0)); return e
def start(w,h,orth,cz,cx=0):
    reset(); scene(w,h,48,ortho=orth,cz=cz); bpy.data.objects['sol'].rotation_euler=(math.radians(34),0,math.radians(24)); bpy.context.scene.camera.location.x=cx
def shot(n): bpy.context.scene.render.filepath=OUT+n+'.png'; bpy.ops.render.render(write_still=True); print('ok',n)
R_=random.Random(4)
def senai():
    start(1300,900,2.6,1.05)
    z=0
    for i,(c,w,t) in enumerate([('#23406E',1.5,.26),('#C8502F',1.36,.2),('#E9A93B',1.44,.24),('#2F7D6B',1.22,.18)]):
        e=empty((-.55,.1,z+t/2),(0,0,math.radians(R_.uniform(-9,9)-12))); cv=mat('capa'+str(i),c,.55); pg=mat('pag','#F3EBDB',.9)
        box(w,1.0,t*.72,pg,(.012,.0,0),bev=.004,parent=e); box(w+.05,1.06,t*.14,cv,(0,0,t*.43),bev=.012,parent=e); box(w+.05,1.06,t*.14,cv,(0,0,-t*.43),bev=.012,parent=e); box(.05,1.06,t,cv,(-w/2-.02,0,0),bev=.02,parent=e); z+=t
    k=mat('capelo','#15171D',.75); e=empty((-.58,.05,z),(math.radians(-7),math.radians(5),math.radians(24)))
    cyl(.34,.26,k,(0,0,.13),r2=.31,parent=e); box(1.02,1.02,.035,k,(0,0,.285),(0,0,math.radians(45)),bev=.01,parent=e); g=mat('ouro','#D9A031',.35,.4); cyl(.035,.03,g,(0,0,.315),parent=e)
    for i in range(9): cyl(.012,.09,g,(.02+i*.056,-.03-i*.045,.31-(max(0,i-6)*.0)),(0,math.pi/2,math.radians(-39)),bev=0,v=12,parent=e)
    cyl(.035,.3,g,(.53,-.43,.14),r2=.02,v=20,parent=e)
    # notebook aberto com código
    e=empty((1.05,-.1,0),(0,0,math.radians(-14))); al=mat('alu','#B9C0CA',.3,.75); box(1.25,.85,.045,al,(0,0,.0225),bev=.015,parent=e); box(1.1,.42,.004,mat('tec','#22262E',.6),(0,.12,.047),bev=0,parent=e)
    from PIL import Image,ImageDraw
    im=Image.new('RGB',(1280,800),'#111827'); d=ImageDraw.Draw(im); cols=['#C792EA','#82AAFF','#ECC48D','#7FDBCA','#94A3B8']
    for r in range(17):
        x=70+(r%5 in(1,2,3))*60+(r%7 in(2,3))*60
        for _ in range(R_.randint(1,4)): w=R_.randint(60,230); d.rounded_rectangle([x,40+r*43,x+w,58+r*43],9,fill=R_.choice(cols)); x+=w+22
    im.save('/tmp/cod.png'); l=empty((0,.43,.045),(math.radians(-14),0,0)); l.parent=e; box(1.25,.035,.82,al,(0,.02,.41),bev=.015,parent=l); screen(1.17,.74,'/tmp/cod.png',l,loc=(0,0,.415)); shot('senai')
def mj():
    start(1300,900,2.6,1.05)
    for x,y,n,c in((-1.05,.35,4,'#E4573D'),(-.15,.0,3,'#F2B632'),(.0,1.1,5,'#C8502F')):
        for i in range(n):
            cyl(.42,.34,mat('db',c,.32),(x,y,.19+i*.385),bev=.045,v=96); 
            if i<n-1: cyl(.375,.06,mat('vao','#2B1A14',.8),(x,y,.385+i*.385),bev=0)
            for k in range(3): cyl(.022,.02,mat('led','#FFFFFF',.3,emit='#9BFFB8' if k else '#FFF3C4',es=3),(x+.0+math.sin(math.radians(-22+k*11))*.422,y-math.cos(math.radians(-22+k*11))*.422,.19+i*.385),(math.pi/2,0,math.radians(-22+k*11)),bev=0,v=20)
    e=empty((1.2,.1,0),(0,0,math.radians(-16))); w=mat('branco','#F4EFE6',.45); box(1.35,.07,.95,mat('mold','#23262E',.35),(0,0,1.02),bev=.03,parent=e); box(1.25,.02,.85,w,(0,-.036,1.02),bev=.01,parent=e); cyl(.045,.55,mat('pe','#9AA1AC',.3,.7),(0,.03,.28),parent=e); cyl(.3,.03,mat('pe2','#9AA1AC',.3,.7),(0,.03,.015),parent=e)
    for i,(h,c) in enumerate(((.25,'#F2B632'),(.42,'#E4573D'),(.34,'#F2B632'),(.6,'#E4573D'),(.7,'#C8502F'))): box(.14,.07,h,mat('bar',c,.4),(-.44+i*.22,-.075,.64+h/2),bev=.012,parent=e)
    shot('mj')
def tubo():
    start(1700,1000,2.9,1.2)
    phone(A+'dstop/img_04.jpg',(-1.55,.35,1.1),(math.radians(-5),0,math.radians(22))); phone(A+'stoke/img_02.png',(-.15,.0,1.1),(math.radians(-5),0,math.radians(4))); phone(A+'tratagua/img_03.jpg',(1.2,.35,1.1),(math.radians(-5),0,math.radians(-16)))
    shot('tubomills')
def metro():
    start(1700,1000,2.9,1.05)
    n=170; xs=np.linspace(-1.9,1.9,n); ys=np.linspace(-1.0,1.0,int(n*.53)); X,Y=np.meshgrid(xs,ys); rg=np.random.default_rng(3); Z=np.zeros_like(X)
    for cx,cy,s,a in((-.95,.35,.42,.75),(-.2,.55,.5,.62),(.75,.45,.4,.95),(1.35,.0,.35,.4),(-1.4,-.3,.4,.3),(.2,-.3,.5,.16)): Z+=a*np.exp(-((X-cx)**2+(Y-cy)**2)/(2*s*s))
    lv=.062; Zq=np.floor(Z/lv)*lv; from PIL import Image
    H=np.concatenate([Zq]); v=[];f=[];
    def add(m,poly): i=len(v); v.extend(poly); f.append((tuple(range(i,i+len(poly))),m))
    # camadas empilhadas, como maquete de relevo
    import contourpy
    pal=['#0B5F57','#0F7568','#17907B','#35A88C','#62BE9D','#93D2B2','#C4E5CC','#EAF5E6']; mx=int(Z.max()/lv)
    g=contourpy.contour_generator(X,Y,np.pad(Z[1:-1,1:-1],1,constant_values=-1),fill_type='OuterOffset')
    for k in range(mx+1):
        P,O=g.filled((k+.0)*lv+1e-4,99); m=mat('n%d'%k,pal[min(7,int(k/mx*7.99))],.7)
        cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=lv/2; cu.bevel_depth=.004
        for p,o in zip(P,O):
            for a,b in zip(o[:-1],o[1:]):
                q=p[a:b-1:1]; 
                if len(q)<6: continue
                sp=cu.splines.new('POLY'); sp.points.add(len(q)-1); sp.use_cyclic_u=True
                for i,(x,y) in enumerate(q): sp.points[i].co=(x,y,0,1)
        o=bpy.data.objects.new('c',cu); bpy.context.collection.objects.link(o); cu.materials.append(m); o.location.z=.03+k*lv
    zf=lambda x,y: float(Z[np.abs(ys-y).argmin(),np.abs(xs-x).argmin()])//lv*lv+.065
    pipe=mat('cano','#2A7DE1',.25,.1); pts=[(-1.75,-.55),(-1.0,-.45),(-.45,-.62),(.25,-.55),(.8,-.35),(1.35,-.45),(1.8,-.3)]
    cu=bpy.data.curves.new('p','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.026; cu.bevel_resolution=6; s=cu.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u=True; s.order_u=4
    for i,(x,y) in enumerate(pts): s.points[i].co=(x,y,zf(x,y)+.05,1)
    o=bpy.data.objects.new('p',cu); bpy.context.collection.objects.link(o); cu.materials.append(pipe)
    red=mat('pin','#F05A3C',.3); wh=mat('pb','#FFFFFF',.4)
    for x,y,s in((-.95,.35,1.0),(.75,.42,1.25),(.1,-.35,.85)):
        z=zf(x,y); e=empty((x,y,z)); e.scale=(s,)*3; cyl(.001,.3,red,(0,0,.15),r2=.122,bev=0,parent=e); bpy.ops.mesh.primitive_uv_sphere_add(radius=.15,segments=48,ring_count=24,location=(0,0,.36)); b=bpy.context.object; b.parent=e; b.data.materials.append(red); [setattr(p,'use_smooth',True) for p in b.data.polygons]; cyl(.062,.02,wh,(0,-.143,.365),(math.pi/2,0,0),bev=0,parent=e)
    shot('metro')
if __name__=='__main__':
    for n in sys.argv[1:]: globals()[n]()
