import sys; from props import *
from PIL import Image,ImageDraw,ImageFont
F='/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf'
P=[('SeePlace','#0B7F73','seeplace/tela-03.webp'),('DSTOP','#5546E0','dstop/home.jpg'),('Stoke','#13728F','stoke/home.png'),('Tratágua','#0B55B5','tratagua/home.jpg'),('DSTOP BI','#1D4FA3','dstop_bi/img_01.png'),('Neo Finance','#0A8240','neofinance/homeImg_neo.png'),('JWEAR','#8A5A34','jwear/home.png'),('Plugins QGIS','#4C7A1E',None)]
W_,H_=1020,630   # face de .68 x .42
def face(n,c,img,out):
    im=Image.new('RGBA',(W_,H_),c+'00'); d=ImageDraw.Draw(im); ph=img and Image.open(A+img).convert('RGB'); tall=ph and ph.height>ph.width
    if tall:
        h=520; w=int(h*ph.width/ph.height); x,y=W_-w-90,(H_-h)//2; m=Image.new('L',(w,h),0); ImageDraw.Draw(m).rounded_rectangle([0,0,w-1,h-1],36,fill=255); d.rounded_rectangle([x-14,y-14,x+w+13,y+h+13],48,fill='#12151C'); im.paste(ph.resize((w,h),Image.LANCZOS),(x,y),m)
        f=ImageFont.truetype(F,120 if len(n)<7 else 104); d.text((64,H_/2),n,font=f,fill='white',anchor='lm')
    elif ph:
        w,h=W_-100,400; s=max(w/ph.width,h/ph.height); q=ph.resize((round(ph.width*s),round(ph.height*s)),Image.LANCZOS); q=q.crop((0,0,w,h)); m=Image.new('L',(w,h),0); ImageDraw.Draw(m).rounded_rectangle([0,0,w-1,h-1],30,fill=255); im.paste(q,(50,186),m)
        d.text((56,98),n,font=ImageFont.truetype(F,104),fill='white',anchor='lm')
    else:
        d.text((56,98),n,font=ImageFont.truetype(F,104),fill='white',anchor='lm'); d.rounded_rectangle([50,186,W_-50,586],30,fill='#16210C'); f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf',46)
        for i,(t,k) in enumerate((('from qgis.core import *','#C5E89A'),('camada = iface.activeLayer()','#FFFFFF'),('for rede in camada:','#C5E89A'),('    desenhar(rede)','#FFD27A'))): d.text((90,216+i*88),t,font=f,fill=k)
    im.save(out)
def block(n,c,img,x,y,z,w=.68,h=.42,dp=.62):
    face(n,c,img,f'/tmp/f_{n}.png'); m=mat('b'+n,c,.38); box(w,dp,h-.012,m,(x,y,z+h/2),bev=.035)
    bpy.ops.mesh.primitive_plane_add(size=1,location=(x,y-dp/2-.0015,z+h/2),rotation=(math.pi/2,0,0)); o=bpy.context.object; o.scale=(w-.075,h-.075,1); q=mat('f'+n,'#FFFFFF',.4); b=q.node_tree.nodes['Principled BSDF']; t=q.node_tree.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f'/tmp/f_{n}.png'); q.node_tree.links.new(t.outputs[0],b.inputs['Emission Color']); q.node_tree.links.new(t.outputs[1],b.inputs['Alpha']); b.inputs['Emission Strength'].default_value=1.15; b.inputs['Base Color'].default_value=(0,0,0,1); o.data.materials.append(q)
def escada():
    start(1500,1240,2.42,1.05); w,h=.70,.42; X=[-.86,-.14,.58]; rows=[[7,1],[6,2,3],[5,4,0]]
    for x,r in zip(X,rows):
        for k,i in enumerate(r): block(*P[i],x,.0,k*h)
    # próximo degrau: vidro claro, ainda por preencher
    x,z=X[2],3*h; g=bpy.data.materials.new('v'); g.use_nodes=True; b=g.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.55,.93,.84,1); b.inputs['Alpha'].default_value=.34; b.inputs['Roughness'].default_value=.12
    box(.68,.62,h-.012,g,(x,0,z+h/2),bev=.035)
    e=mat('risco','#0B7F73',.4); s=mat('tx','#0B5F57',.5); cu=bpy.data.curves.new('t','FONT'); cu.body='Próximo'; cu.font=bpy.data.fonts.load(F); cu.size=.13; cu.align_x='CENTER'; cu.extrude=.006; o=bpy.data.objects.new('t',cu); bpy.context.collection.objects.link(o); o.location=(x,-.325,z+.09); o.rotation_euler=(math.pi/2,0,0); cu.materials.append(s)
    box(.13,.03,.034,s,(x,-.325,z+.29),bev=.012); box(.034,.032,.13,s,(x,-.3255,z+.29),bev=.012)
    dash=lambda a,b,c,l,ax: box(l if ax==0 else .012,.012,l if ax==1 else .012,e,(a,b,c),bev=.004)
    for k in range(6):
        for zz in(z+.012,z+h-.018): dash(x-.29+k*.116,-.31,zz,.062,0)
    for k in range(4):
        for xx in(x-.338,x+.338): dash(xx,-.31,z+.062+k*.1,.055,1)
    e=empty((0,0,0),(0,0,math.radians(-9)))
    for o in list(bpy.data.objects):
        if o.type in('MESH','FONT') and not o.is_shadow_catcher and not o.parent: o.parent=e
    shot('escada')
escada()
# onde cada bloco aparece na imagem, para virar botão no site
from bpy_extras.object_utils import world_to_camera_view as wc
import json; s=bpy.context.scene; bpy.context.view_layer.update(); R={}
for o in bpy.data.objects:
    if o.type=='MESH' and o.data.materials and o.data.materials[0].name[0]=='b' and o.data.materials[0].name[1:] in [p[0] for p in P]:
        v=[wc(s,s.camera,o.matrix_world@Vector(c)) for c in o.bound_box if c[1]<0]; xs=[q.x for q in v]; ys=[1-q.y for q in v]
        R[o.data.materials[0].name[1:]]=[round(100*k,1) for k in(min(xs),min(ys),max(xs)-min(xs),max(ys)-min(ys))]
print('BOX',json.dumps(R,ensure_ascii=False))
