from core import *
import numpy as np, random, bmesh
from PIL import Image as PI
SKIN=np.array([.36,.19,.115]) # média linear da pele-alvo (medida no rosto do Male_Adult_04)
def lin(a): return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def srgb(a): a=np.clip(a,0,1); return np.where(a<=.0031308,a*12.92,1.055*a**(1/2.4)-.055)
def measure(p,box):
    a=np.asarray(PI.open(p).convert('RGB'))/255.; h,w,_=a.shape; x0,y0,x1,y1=[int(v) for v in (box[0]*w,box[1]*h,box[2]*w,box[3]*h)]
    return lin(a[y0:y1,x0:x1]).reshape(-1,3).mean(0)
def skin_grade(target,face_box=(.42,.17,.58,.24),darkhair=.55):
    """leva pele do rosto e das mãos ao tom-alvo; as UVs são iguais em todos os avatares"""
    from PIL import ImageFilter
    def g(p,kind):
        if kind=='opacity': return p
        out='/tmp/gr_'+os.path.basename(p)[:-4]+'.png'
        im=PI.open(p).convert('RGB'); a=np.asarray(im)/255.; h,w,_=a.shape; L=lin(a)
        yy,xx=np.mgrid[0:h,0:w]; yy=yy/h; xx=xx/w
        if kind=='head':
            src=measure(p,face_box); lum=a.max(-1); m=np.clip((lum-.3)/.2,0,1)*(yy<.76); m[(xx<.205)&(yy>.592)]=0; m[(yy>.8)]=0
            hz=((yy<.5)&((abs(xx-.5)>.17)|(yy<.15))); base=np.where(((m<1)&hz)[...,None],L*(darkhair+(1-darkhair)*m[...,None]),L)
        else:
            z=(yy>.845)&((xx<.225)|(xx>.765)); r,gg,b=a[...,0],a[...,1],a[...,2]
            m=z*np.clip((r-b-.06)/.08,0,1)*np.clip((a.max(-1)-.3)/.12,0,1); base=L
            src=(L*m[...,None]).sum((0,1))/max(1,m.sum())
        m=np.asarray(PI.fromarray((m*255).astype('uint8')).filter(ImageFilter.GaussianBlur(3)))[...,None]/255.
        o=base*(1-m)+L*(np.asarray(target)/src)*m
        PI.fromarray((srgb(o)*255).astype('uint8')).save(out); return out
    return g
def beard_mask(n=1024):
    from PIL import ImageDraw, ImageFilter
    c=.503; half=[(-.222,.315),(-.19,.318),(-.172,.375),(-.12,.415),(-.088,.408),(-.066,.385),(-.034,.373),(0,.377)]
    low=[(0,.575),(-.09,.568),(-.165,.535),(-.205,.46),(-.226,.38)]
    pts=[(c+x,y) for x,y in half]+[(c-x,y) for x,y in half[::-1]]+[(c-x,y) for x,y in low[::-1]]+[(c+x,y) for x,y in low]
    im=PI.new('L',(n,n),0); d=ImageDraw.Draw(im); d.polygon([(x*n,y*n) for x,y in pts],fill=255)
    d.ellipse([(c-.058)*n,.388*n,(c+.058)*n,.428*n],fill=0)
    for sx in (-1,1): d.ellipse([(c+sx*.036-.017)*n,.430*n,(c+sx*.036+.017)*n,.452*n],fill=70)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(n*.0055)))/255.
def traits(b,beard):
    """sobrancelha grossa, degradê na têmpora e barba fechada, pintados fio a fio"""
    from PIL import ImageDraw, ImageFilter
    h,w,_=b.shape; yy,xx=np.mgrid[0:h,0:w]; yy=yy/h; xx=xx/w; rnd=random.Random(5)
    skin=measure_arr(b,(.34,.30,.40,.35))
    # fundo preto do pescoço vira pele
    blk=(b.max(-1)<.004)&(yy>.5)&(yy<.82)&~((xx<.205)&(yy>.592)); neck=measure_arr(b,(.45,.62,.55,.66)); b=np.where(blk[...,None],neck,b)
    # degradê
    side=np.exp(-((np.abs(xx-.503)-.245)/.062)**4); t=np.clip((yy-.135)/.085,0,1)*np.clip((.335-yy)/.03,0,1)*side
    noise=np.asarray(PI.fromarray((np.random.default_rng(1).random((h//2,w//2))*255).astype('uint8')).resize((w,h)))/255.
    t=np.asarray(PI.fromarray((t*255).astype('uint8')).filter(ImageFilter.GaussianBlur(w*.006)))/255.
    stub=.20+.80*np.clip((yy-.165)/.125,0,1)**1.1*(.72+.56*noise); b=b*(1-t[...,None])+skin*np.clip(stub,0,1)[...,None]*t[...,None]
    def strokes(items,bl=.8):
        im=PI.new('L',(w,h),0); d=ImageDraw.Draw(im)
        for x,y,dx,dy,a,wd in items: d.line([(x*w,y*h),((x+dx)*w,(y+dy)*h)],fill=a,width=wd)
        return np.asarray(im.filter(ImageFilter.GaussianBlur(bl)))[...,None]/255.
    k=[]
    for sx in (-1,1):
        for _ in range(1500):
            u=rnd.random(); x=.034+.098*u; mid=.2565-.0125*math.sin(math.pi*min(1,u*1.05))**1; th=.0115*(1-.62*max(0,u-.45)/.55)*(1 if u>.08 else .7)
            y=mid+rnd.uniform(-th,th); k.append((.503+sx*x,y,sx*rnd.uniform(.006,.012),rnd.uniform(-.004,.002),rnd.randint(150,255),2))
    m=strokes(k); dark=np.array([.012,.008,.006]); b=b*(1-m)+dark*m
    if beard:
        B=np.asarray(PI.fromarray((beard_mask()*255).astype('uint8')).resize((w,h)))/255.
        fade=np.clip((yy-.315)/.07,.25,1); base=(B*fade*.72)[...,None]; b=b*(1-base)+np.array([.03,.018,.013])*base
        k=[]
        while len(k)<26000:
            x=rnd.uniform(.27,.74); y=rnd.uniform(.31,.58)
            if rnd.random()<B[int(y*h),int(x*w)]*min(1,max(.2,(y-.315)/.06)): k.append((x,y,rnd.uniform(-.004,.004),rnd.uniform(.004,.010),rnd.randint(90,235),1))
        m=strokes(k,.6); b=b*(1-m)+dark*m
    return b
def measure_arr(a,box):
    h,w,_=a.shape; return a[int(box[1]*h):int(box[3]*h),int(box[0]*w):int(box[2]*w)].reshape(-1,3).mean(0)
def one_face(beard):
    """textura de cabeça única: rosto do Business_05; sem barba (jovem) ou com a barba do Adult_04"""
    from PIL import ImageFilter
    A=R+'Avatars/'; f16=A+'Professions/Business_Male_05/Textures/m016_head_color.tga'; f06=A+'Adults/Male_Adult_04/Textures/m006_head_color.tga'; fc=A+'Children/Male_Child_01/Textures/cm001_head_color.tga'
    o=lambda p: lin(np.asarray(PI.open(p).convert('RGB'))/255.)
    b=o(f16); h,w,_=b.shape; yy,xx=np.mgrid[0:h,0:w]; yy=yy/h; xx=xx/w
    bl=lambda m,k: np.asarray(PI.fromarray((np.clip(m,0,1)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(k*w/1024)))[...,None]/255.
    ref=measure(f16,(.42,.17,.58,.24))
    if beard:
        a=o(f06)*(ref/measure(f06,(.42,.17,.58,.24)))*1.0
        m=bl(((yy>.335)&(yy<.62)&(abs(xx-.5)<.27)).astype(float)*(yy<.6-.0*xx),26); b=b*(1-m)+a*m
    else:
        c=o(fc); box=(.36,.40,.42,.46); c=c*(measure(f16,box)/measure(fc,box))
        m=bl((((xx-.503)/.115)**2+((yy-.482)/.062)**2<1).astype(float),12); b=b*(1-m)+c*m
    b=traits(b,beard)
    p=f'/tmp/rosto_{int(beard)}.png'; PI.fromarray((srgb(b)*255).astype('uint8')).save(p); return p
def keep(me,cond):
    bm=bmesh.new(); bm.from_mesh(me.data); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if not cond(f,me)],context='FACES'); bm.to_mesh(me.data); bm.free(); me.data.update()
def kind(me,f): return me.data.materials[f.material_index].name.split('.')[0].split('_')[-1]
def bone(arm,k): return next(b for b in arm.pose.bones if short(b.name)==k)
def curls(arm,me,tdir,n=5200,length=.021,rad=.0042,seed=3,scale=1.0,up=.040,dark=.33,beard=False):
    """cabelo crespo curto: hélices de fio plantadas onde a textura da cabeça tem cabelo"""
    rnd=random.Random(seed); d=me.data; uv=d.uv_layers.active.data; W=me.matrix_world
    tex=np.asarray(PI.open(glob.glob(f'{tdir}/*head_color.tga')[0]).convert('L').resize((128,128)).resize((512,512)))/255.
    AW=arm.matrix_world; eye=((AW@bone(arm,'REye').matrix).translation+(AW@bone(arm,'LEye').matrix).translation)/2
    tris=[]
    for p in d.polygons:
        if d.materials[p.material_index].name.split('.')[0].split('_')[-1]!='head': continue
        vs=[W@d.vertices[i].co for i in p.vertices]; c=sum(vs,Vector())/len(vs); dz=(c.z-eye.z)/scale; dy=(c.y-eye.y)/scale
        us=[uv[l].uv for l in p.loop_indices]; u=sum((x[0] for x in us))/len(us); v=sum((x[1] for x in us))/len(us)
        lum=tex[min(511,max(0,int((1-v%1)*512))),min(511,int((u%1)*512))]
        U=u%1; V=1-v%1; ear=(.185<U<.30 or .69<U<.815) and .265<V<.44
        side=(dz>.036 and dy>.03)
        zone=((dz>up) or side or (dy>.112 and dz>-.055)) and not ear
        if zone and lum<dark:
            for i in range(1,len(vs)-1): tris.append((vs[0],vs[i],vs[i+1],((vs[i]-vs[0]).cross(vs[i+1]-vs[0])),max(.30,min(1,(dz-.018)/.072))))
    A=[t[3].length for t in tris]; print('area couro',round(sum(A)/2,4),len(tris))
    pts=[];rads=[];N=22; F=5
    for t in rnd.choices(tris,A,k=n):
        a,b=rnd.random(),rnd.random()
        if a+b>1:a,b=1-a,1-b
        o=t[0]+(t[1]-t[0])*a+(t[2]-t[0])*b; nr=t[3].normalized(); q0=t[4]
        dr=(nr+Vector((rnd.gauss(0,.45),rnd.gauss(-.12,.45),rnd.gauss(-.15,.4)))).normalized(); s1=dr.orthogonal().normalized(); s2=dr.cross(s1)
        L=length*scale*q0*rnd.uniform(.6,1.15); r=rad*scale*(.5+.5*q0)*rnd.uniform(.75,1.3); ph=rnd.random()*6.28; tw=rnd.choice((-1,1))*rnd.uniform(1.3,2.1)
        for j in range(F):
            of=Vector((rnd.gauss(0,1),rnd.gauss(0,1),rnd.gauss(0,1)))*.00055*scale; dp=rnd.gauss(0,.10); rr=r*rnd.uniform(.9,1.1)
            for i in range(N):
                k=i/(N-1); an=ph+dp+tw*k*6.28; q=rr*min(1,k*3.5)*(1-.25*k)
                pts.append(o-nr*.002+of*min(1,k*3)+dr*L*k+(s1*math.cos(an)+s2*math.sin(an))*q-s1*math.cos(ph)*q*.3); rads.append(.00034*scale*(1-.4*k))
    if beard:
        BM=beard_mask(512); bt=[]
        for p in d.polygons:
            if d.materials[p.material_index].name.split('.')[0].split('_')[-1]!='head': continue
            us=[uv[l].uv for l in p.loop_indices]; vs=[W@d.vertices[i].co for i in p.vertices]
            for i in range(1,len(vs)-1):
                cr=(vs[i]-vs[0]).cross(vs[i+1]-vs[0]); bt.append((vs[0],vs[i],vs[i+1],cr,us[0].copy(),us[i].copy(),us[i+1].copy()))
        AA=[t[3].length for t in bt]; got=0
        while got<9000:
            t=rnd.choices(bt,AA)[0]; a,b=rnd.random(),rnd.random()
            if a+b>1:a,b=1-a,1-b
            u=t[4]+(t[5]-t[4])*a+(t[6]-t[4])*b; U,V=u.x%1,1-u.y%1
            if not(.25<U<.76 and .3<V<.6) or rnd.random()>BM[int(V*512),int(U*512)]*min(1,max(.12,(V-.32)/.09)): continue
            o=t[0]+(t[1]-t[0])*a+(t[2]-t[0])*b; nr=t[3].normalized(); dr=(nr*.55+Vector((0,0,-.8))+Vector((rnd.gauss(0,.35),rnd.gauss(0,.35),rnd.gauss(0,.25)))).normalized(); L=scale*rnd.uniform(.003,.0075)*(.6+.6*min(1,max(0,(V-.36)/.14))); s1=dr.orthogonal().normalized()
            for i in range(N):
                k=i/(N-1); pts.append(o-nr*.0008+dr*L*k+nr*L*.25*math.sin(k*2.6)+s1*L*.12*math.sin(k*5+a*6)); rads.append(.00017*scale*(1-.5*k))
            got+=1
    n=len(pts)//N
    hc=bpy.data.hair_curves.new('cabelo'); hc.add_curves([N]*n); hc.attributes['position'].data.foreach_set('vector',[c for p in pts for c in p])
    ra=hc.attributes.get('radius') or hc.attributes.new('radius','FLOAT','POINT'); ra.data.foreach_set('value',rads)
    m=bpy.data.materials.new('fio'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); ou=nt.nodes.new('ShaderNodeOutputMaterial'); h=nt.nodes.new('ShaderNodeBsdfHairPrincipled'); h.parametrization='MELANIN'
    h.inputs['Melanin'].default_value=.985; h.inputs['Melanin Redness'].default_value=.6; h.inputs['Roughness'].default_value=.24; h.inputs['Radial Roughness'].default_value=.32; nt.links.new(h.outputs[0],ou.inputs[0]); hc.materials.append(m)
    ob=bpy.data.objects.new('cabelo',hc); bpy.context.collection.objects.link(ob); ob['rest']=[x for r in (AW@bone(arm,'Head').matrix) for x in r]
    return ob
class Person:
    def __init__(s,body,head,scale=1,grade_body=None,grade_head=None,hair={}):
        s.scale=scale; T=lambda p:f'{R}Avatars/{p}/Textures'
        s.arm,s.me=avatar(body,grade_body); s.parts=[(s.arm,s.me)]; s.hair=None
        if head!=body:
            s.harm,s.hme=avatar(head,grade_head)
            keep(s.me,lambda f,m:kind(m,f)=='body'); s.parts.append((s.harm,s.hme))
        else: s.harm,s.hme=s.arm,s.me
        AW=s.harm.matrix_world; eyes=[(AW@bone(s.harm,k).matrix).translation for k in('REye','LEye')]
        MW=s.hme.matrix_world
        near=lambda f:min((MW@f.calc_center_median()-e).length for e in eyes)<.035
        same=head==body
        s.hair=curls(s.harm,s.hme,T(head),**hair)
        keep(s.hme,lambda f,m:(kind(m,f)=='head') or (kind(m,f)=='opacity' and near(f)) or (same and kind(m,f)=='body'))
        s.root=bpy.data.objects.new('raiz',None); bpy.context.collection.objects.link(s.root); s.root.scale=(scale,)*3
        s.zr=(s.arm.matrix_world@bone(s.arm,'Pelvis').matrix).translation.z
        s.objs=[s.me,s.hme,s.hair]
    def pose(s,p,lift=0):
        s.root.scale=(1,1,1); bpy.context.view_layer.update()
        apply(s.arm,p,z=p['Pelvis'].translation.z*s.zr/.93+lift)
        if s.harm!=s.arm:
            s.harm.location=(0,0,0); bpy.context.view_layer.update(); apply(s.harm,p,z=p['Pelvis'].translation.z*s.zr/.93)
            d=(s.arm.matrix_world@bone(s.arm,'Neck').matrix).translation-(s.harm.matrix_world@bone(s.harm,'Neck').matrix).translation
            s.harm.location+=d; bpy.context.view_layer.update()
        r=s.hair['rest']; r=Matrix([r[i*4:i*4+4] for i in range(4)]); s.hair.matrix_world=(s.harm.matrix_world@bone(s.harm,'Head').matrix)@r.inverted()
    def show(s,v):
        for o in s.objs: o.hide_render=not v
