"""Roupas de trabalho das três primeiras fases: mesmos corpos da biblioteca, tecido tingido sem perder dobras e costuras."""
import numpy as np, os, hashlib
from PIL import Image as PI, ImageFilter
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
srgb=lambda a:np.where(a<=.0031308,np.clip(a,0,1)*12.92,1.055*np.clip(a,0,1)**(1/2.4)-.055)
hexa=lambda h:lin(np.array([int(h[i:i+2],16) for i in(1,3,5)])/255.)
def suave(m,s=1.2): return np.asarray(PI.fromarray((np.clip(m,0,1)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(s)))/255.
xm_=lambda x:np.minimum(x,1-x)
def limpa(m,k=9): return np.asarray(PI.fromarray((m*255).astype('uint8')).filter(ImageFilter.MedianFilter(k)))>127
def tinge(L,m,cor,dobra=1.,lo=.12,hi=1.7):
    if isinstance(dobra,tuple): dobra,hi=dobra
    """troca a cor do tecido: guarda a variação de luz (dobras) e aplica a cor nova"""
    y=L@np.array([.2126,.7152,.0722]); liso=isinstance(cor,tuple); cor=cor[0] if liso else cor
    if liso: z=np.where(m>.5,y,np.median(y[m>.5])); gd=np.asarray(PI.fromarray(z.astype(np.float32)).resize((64,64),PI.BOX).resize(z.shape[::-1],PI.BICUBIC)); y=z/np.maximum(gd,1e-3)*np.median(y[m>.5])
    ref=np.median(y[m>.5]); d=np.clip(y/ref,lo,hi)**dobra; o=np.asarray(cor)*d[...,None]; k=suave(m)[...,None]; return L*(1-k)+o*k
def regioes(a,yy,xx,quem):
    lum=a.max(-1); sat=lum-a.min(-1); r,g,b=a[...,0],a[...,1],a[...,2]; lado=(xx<.305)|(xx>.695); fundo=lum<.012; xm=np.minimum(xx,1-xx); pe=((yy>.695)&(xm<.302)&(xm>.225))|((yy>.862)&(xm<.32+(yy-.862)*.95)&(xm>.16)); pel_=(xm<.262)&(r>b+.12)&(lum>.3)
    if quem=='08':
        pele=(yy>.71)&((xx<.262)|(xx>.738))&(r>b+.12)&(lum>.3); cal=lado&(yy<.468)&~((b>r*1.12)&(lum>.33)); cam=(b>r*1.10)&(lum>.25)&~cal&(yy<.93); tee=(yy>.878)&(abs(xx-.5)<.10)&(b<r*1.17)&(lum>.3); cam&=~tee; sap=(yy>.70)&~pele&~cam&~tee&~fundo&(abs(xx-.5)>.10); return dict(pele=pele,calca=cal,camisa=cam,tee=tee,sapato=sap)
    if quem=='14':
        pele=(yy>.835)&((xx<.262)|(xx>.738))&(r>b+.12)&(lum>.3); cin=lado&(yy<.034); cal=lado&(yy>=.034)&(yy<.462)&(r>b+.04); cal=lado&(yy>=.034)&(yy<.462)&((r>b+.04)|(yy<.42)|(xm<.02)); sp=pe&~pele&(r>g+.012); cam=(sat<.14)&(lum>.10)&~pele&~cal&~sp&(yy>.14)&(yy<.90)&~((yy>.72)&(xm>.225)&(xm<.30)&(r>g+.01))&~((yy>.862)&(xm<.32)); return dict(pele=pele,cinto=cin,calca=cal,camisa=cam,sapato=sp)
    if quem=='06':
        cam=(sat<.075)&(lum>.24)&(yy<.845)&(xm>=0); cal=lado&(yy>.018)&(yy<.468)&~cam; pele=(yy>.835)&(xm<.262)&(r>b+.10)&(lum>.25); return dict(pele=pele,calca=cal,camisa=cam)
    if quem=='07':
        pele=(yy>.835)&((xx<.262)|(xx>.738))&(r>b+.12)&(lum>.3); cin=lado&(yy<.032); cal=lado&(yy<.468)&~cin&((xx<.285)|(xx>.72))&((yy<.425)|(b>r*1.25)); qu=(r>b*1.45)&(r>.16)&~pele&~cin&~cal&~pe&(xm>.255); qu=limpa(qu,11); sp=pe&~pele&~qu&((yy>.862)|(r>g+.015)); bl=(lum>.03)&~cal&~cin&~pele&~qu&~sp&(xm>=0)&~((yy>.835)&(xm<.30)); return dict(pele=pele,cinto=cin,calca=cal,camisa=qu,paleto=bl,sapato=sp)
def sem_fivela(o,xx,yy):
    """a fivela da textura entorta na malha: vira couro liso, e a fivela entra em 3D"""
    h,w=yy.shape; Y=lambda v:int(v*h); X=lambda v:int(v*w); s=o.copy(); n_=Y(.040)
    for a_,b_ in((0,.305),(.695,1)): A_,B_=X(a_),X(b_); s[:n_,A_:B_]=o[n_+4:2*n_+4,A_:B_][::-1]
    return s
def veste(p,quem,cores,pele,extra=None):
    im=PI.open(p).convert('RGB'); a=np.asarray(im)/255.; h,w,_=a.shape; yy,xx=np.mgrid[0:h,0:w]; yy=yy/h; xx=xx/w; L=lin(a); R=regioes(a,yy,xx,quem); o=L
    for k,(cor,dobra) in cores.items():
        if cor[0]=='x': q=suave(R[k].astype(float))[...,None]; o=o*(1-q)+o*np.array([float(v) for v in cor[1:].split(',')])*q; continue
        o=tinge(o,R[k].astype(float),(hexa(cor[1:]),) if cor[0]=='~' else hexa(cor),dobra)
    if quem=='08':
        co=hexa(cores['camisa'][0]); z=suave((abs(xx-.5)<.045)&(yy>.445)&(yy<.566)&(a.max(-1)<.45)&~R['tee'],2.)[...,None]; o=o*(1-z)+co*np.where(yy<.475,.55,.9)[...,None]*z
        z=suave((xm_(xx)>.300)&(xm_(xx)<.350)&(yy>.790)&(yy<.850),1.5)[...,None]; o=o*(1-z)+co*.94*z
        z=suave((yy>.838)&(yy<.866)&(abs(xx-.5)<.075)&~R['tee'],3.)[...,None]; o=o*(1-z)+np.minimum(o*1.9,1)*z
    if quem=='06': o=sem_fivela(o,xx,yy)
    if quem=='14': o=sem_fivela(o,xx,yy); z=suave((abs(xx-.5)<.03)&(yy>.52)&(yy<.575)&(a.max(-1)<.05),2.)[...,None]; o=o*(1-z)+hexa('#C8CDD4')*z
    m=R['pele'].astype(float); src=(L*m[...,None]).sum((0,1))/max(1,m.sum()); k=suave(m,2.5)[...,None]; o=o*(1-k)+L*(np.asarray(pele)/src)*k
    out=f'/tmp/veste_{quem}_{hashlib.md5(repr(cores).encode()).hexdigest()[:6]}.png'; PI.fromarray((srgb(o)*255).astype('uint8')).save(out)
    if extra is not None: extra.update(R)
    return out
LOOK={0:('08',{'camisa':('#A9C6E6',.9),'calca':('#1D2638',.8),'tee':('#E9ECEF',.6)}),
      1:('14',{'camisa':('#D2D7DE',.75),'calca':('#A08660',.85),'sapato':('x.62,.56,.52',1),'cinto':('x1,1,1',1)}),
      2:('06',{'camisa':('#1E3F7A',.85),'calca':('~#2B2D34',.45)}),
      22:('07',{'paleto':('#141F38',(.8,1.25)),'camisa':('#D2D7DE',.55),'calca':('~#33363E',.5),'cinto':('x.6,.55,.55',1),'sapato':('x.17,.19,.21',1)})}
def alisa_normal(p,quem):
    if quem not in('14','06'): return p
    a=np.asarray(PI.open(p).convert('RGB')).copy(); h,w,_=a.shape; yy,xx=np.mgrid[0:h,0:w]; m=suave((yy/h<.050)&(xm_(xx/w)<.305),4.)[...,None]; o=a*(1-m)+np.array([127,127,255])*m; out=f'/tmp/normal_{quem}.png'; PI.fromarray(o.astype('uint8')).save(out); return out
CORPO={'08':'Adults/Male_Adult_08','14':'Adults/Male_Adult_14','07':'Adults/Male_Adult_07','06':'Professions/Business_Male_06'}
def acerta(c,res):
    """depois de o corpo ser refeito: a calça some por baixo da barra da camisa e o cinto ganha fivela de metal"""
    import bpy; from mathutils import Matrix, Vector
    q=LOOK[c.fase][0]; ob=c.me; me=ob.data; n=len(me.vertices); MW=np.array(ob.matrix_world); V=np.empty(n*3); me.vertices.foreach_get('co',V); V=V.reshape(-1,3)@MW[:3,:3].T+MW[:3,3]
    uv=np.empty(len(me.loops)*2); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)%1; vi=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',vi); U=np.zeros((n,2)); U[vi]=uv; x_,y_=U[:,0],1-U[:,1]; xm=np.minimum(x_,1-x_); cal=(xm<.302)&(y_<.455)&(V[:,2]>c.P1['L Calf'][2])&(V[:,2]<c.P1['Pelvis'][2]+.14*c.alt/1.78)&(np.abs(V[:,0])<.21*c.alt/1.78); esc=c.alt/1.78
    if q=='07': cal&=xm<.283
    if q in('08','07'):
        tr=(xm>.31)&(V[:,2]>c.P1['L Calf'][2]+.12*esc)&(V[:,2]<c.P1['Pelvis'][2]+.10*esc); barra=np.percentile(V[tr,2],3); f=np.clip((V[:,2]-(barra+.004*esc))/(.03*esc),0,1)*cal; f=f*f*(3-2*f); eixo=np.array([(V[cal&(f>0),i].min()+V[cal&(f>0),i].max())/2 for i in(0,1)]); d=V[:,:2]-eixo; r=np.linalg.norm(d,axis=1)+1e-6; k=(.020*esc*f/r); V[:,:2]-=d*k[:,None]; print('barra',round(float(barra),3),'pontos da calça para dentro',int((f>0).sum()))
        inv=np.linalg.inv(MW[:3,:3]).T; me.vertices.foreach_set('co',((V-MW[:3,3])@inv).astype(np.float32).ravel()); me.update()
    me.set_sharp_from_angle(angle=float(os.environ.get('VINCO','.96')))  # colarinho, punho e lapela: sem isto o avesso sai preto
    grava=lambda:(me.vertices.foreach_set('co',((V-MW[:3,3])@np.linalg.inv(MW[:3,:3]).T).astype(np.float32).ravel()),me.update())
    # o que já ficava por baixo (forro da barra, vista dos botões, abas) continua por baixo: 5 mm para dentro
    from mathutils.bvhtree import BVHTree
    N=res['V1']; bv=BVHTree.FromPolygons([tuple(v) for v in N],[tuple(p.vertices) for p in me.polygons]); ei=np.array([0,c.P1['Spine1'][1]]); tronco=(xm>.262)&(N[:,2]>c.P1['L Calf'][2]+.2*esc)&(N[:,2]<c.P1['Neck'][2]-.03*esc)&(np.abs(N[:,0])<.19*esc)|cal; dentro=np.zeros(n)
    for i in np.where(tronco)[0]:
        d=np.r_[N[i,:2]-ei,0]; d/=np.linalg.norm(d)+1e-9; h_=bv.ray_cast(Vector(N[i]+d*.0008),Vector(d),.022)
        if h_[0] is not None and abs(np.dot(np.array(h_[1]),d))>.25: dentro[i]=1
    E_=np.empty(len(me.edges)*2,int); me.edges.foreach_get('vertices',E_); E_=E_.reshape(-1,2); gr=np.bincount(E_.ravel(),minlength=n); k=dentro.copy()
    for _ in range(3): S=np.zeros(n); np.add.at(S,E_[:,0],k[E_[:,1]]); np.add.at(S,E_[:,1],k[E_[:,0]]); k=np.maximum(dentro,0)*np.maximum(k*.5+.5*S/np.maximum(gr,1),.6)
    d=V[:,:2]-ei; V[:,:2]-=d/(np.linalg.norm(d,axis=1)[:,None]+1e-6)*(k*.0055*esc)[:,None]; print('por baixo',int(dentro.sum()),'de',int(tronco.sum()))
    if q=='08':
        for sd in 'LR':
            a_,b_=c.P1[f'{sd} Forearm'],c.P1[f'{sd} Hand']; e=(b_-a_)/np.linalg.norm(b_-a_); pb_=(xm<.262)&(y_>.7288)&(y_<.80)&((V[:,0]>0)==(a_[0]>0)); d=V-a_; ax=np.outer(d@e,e); ra=d-ax; k_=np.clip((.785-y_)/.035,0,1)*pb_; V-=ra/(np.linalg.norm(ra,axis=1)[:,None]+1e-6)*(k_*.0075*esc)[:,None]
        solto=(abs(V[:,0])<.05*esc)&(V[:,1]<ei[1])&(abs(V[:,2]-1.10/1.406*c.alt)<.05*esc)&(xm<.40)&(y_>.76); 
        # vista dos botões: a peça de trás e a borda da frente ficam no mesmo plano, sem degrau
        zc=1.10/1.406*c.alt; perto=(np.abs(V[:,0])<.045*esc)&(V[:,1]<ei[1])&(np.abs(V[:,2]-zc)<.050*esc)&~solto&(np.abs(x_-.5)<.08)&(y_>.50)&(y_<.70); f_=lambda P:np.c_[np.ones(len(P)),P[:,0],P[:,2]-zc,P[:,0]**2,(P[:,2]-zc)**2,P[:,0]*(P[:,2]-zc)]; cf=np.linalg.lstsq(f_(V[perto]),V[perto,1],rcond=None)[0]; mk=np.clip((.030*esc-np.hypot(V[:,0],V[:,2]-zc))/(.010*esc),0,1)*(perto|solto); V[:,1]=V[:,1]*(1-mk)+(f_(V)@cf+.0003*solto)*mk; print('retalho',int(solto.sum()))
        # a borda da frente vai até a linha dos botões: sem a mordida no tecido abaixo do primeiro botão
        k_=c.alt/1.78; zz=V[:,2]/k_; xb=np.interp(zz,[1.3515,1.3600,1.3630,1.3710,1.3770,1.3830,1.3880,1.3910,1.3960],[-.0117,-.0140,-.0170,-.0170,-.0155,-.0120,-.0075,-.0008,.0012])*k_; xp=np.interp(zz,[1.3515,1.3620,1.3690,1.3790,1.3880,1.3960],[-.0098,-.0058,-.0040,-.0004,.0020,.0042])*k_
        esq=(V[:,1]<ei[1])&(xm>.31)&(y_>.50)&(y_<.70)&(V[:,0]<=xb+.0012*k_)&(V[:,0]>-.075*k_)&(zz>1.3515)&(zz<1.3960); pk=np.clip(1-(xb-V[:,0])/(.052*k_),0,1); dx=(xp-xb)*pk*pk*(3-2*pk)*esq; V[:,0]+=dx; pu=np.clip(dx/(.002*k_),0,1); V[:,1]=V[:,1]*(1-pu)+(f_(V)@cf+.0007)*pu; V[:,1]+=.0045*k_*solto; print('vista',int(esq.sum()),'maior passo mm',round(dx.max()*1000,1))
        # colarinho na medida do pescoço dele
        nk=c.P1['Neck']; t=np.clip((V[:,2]-(nk[2]-.030*esc))/(.045*esc),0,1); t=t*t*(3-2*t); r=np.linalg.norm(V[:,:2]-nk[:2],axis=1); t*=np.clip((.125*esc-r)/(.03*esc),0,1); V[:,:2]-=(V[:,:2]-nk[:2])*(t*float(os.environ.get('COLAR','.17')))[:,None]
    grava(); me.set_sharp_from_angle(angle=float(os.environ.get('VINCO','.96')))
    if q=='08':
        # vista: tira fina por cima do encontro das duas frentes, na mesma cor, sem fresta nem mordida
        fr=np.where((V[:,1]<ei[1])&(np.abs(V[:,2]-zc)<.09)&(np.abs(V[:,0])<.07)&(xm>.31)&(y_>.50)&(y_<.70)&~solto)[0]
        zg=np.linspace(1.3400,1.4105,22)*k_; xg=np.interp(zg/k_,[1.3400,1.3530,1.3620,1.3690,1.3790,1.3880,1.3970,1.4120],[-.0122,-.0106,-.0088,-.0070,-.0038,-.0008,.0020,.0076])*k_; ab=np.clip((zg/k_-1.3400)/.022,0,1)[:,None]; de=np.linspace(-.0090,.0030,6)*k_
        PT=np.array([(x+d*a_[0],0,z) for x,z,a_ in zip(xg,zg,ab) for d in de])
        FS=[tuple(p_.vertices) for p_ in me.polygons]; so_=set(np.where(solto)[0].tolist()); bf=BVHTree.FromPolygons([tuple(map(float,v)) for v in V],[f for f in FS if f[0] not in so_]); alt_y=lambda x,z:next((h[0][1] for h in [bf.ray_cast((float(x),-1.,float(z)),(0,1,0))] if h[0]),np.nan)
        # rente ao tecido dos dois lados: a altura vem da própria camisa em cada borda
        Y_=np.zeros((22,6)); Yl=np.array([alt_y(PT[r_*6,0]-.0015*k_,PT[r_*6,2]) for r_ in range(22)]); Yr=np.array([alt_y(PT[r_*6+5,0]+.0010*k_,PT[r_*6+5,2]) for r_ in range(22)])
        for Q_ in(Yl,Yr):
            for _ in range(5): Q_[1:-1]=(Q_[:-2]+2*Q_[1:-1]+Q_[2:])/4
        for r_ in range(22): Y_[r_]=np.interp(np.arange(6),[0,5],[Yl[r_],Yr[r_]])
        Y0_=np.array([alt_y(*p[[0,2]]) for p in PT]).reshape(22,6); Y0_=np.where(np.isnan(Y0_),Y_,Y0_); P_=np.pad(np.minimum(Y0_,Y_),1,mode='edge'); Y_=np.min([P_[1+a_:23+a_,1+b_:7+b_] for a_ in(-1,0,1) for b_ in(-1,0,1)],0); P_=np.pad(Y_,1,mode='edge'); Y_=np.mean([P_[1+a_:23+a_,1+b_:7+b_] for a_ in(-1,0,1) for b_ in(-1,0,1)],0); Y_[:,0]=Y_[:,0]*.35+Yl*.65; Y_[:,5]=Y_[:,5]*.35+Yr*.65
        print('vista y',Yl.round(4)[::5],Yr.round(4)[::5]); PT[:,1]=Y_.ravel()-.0004*k_
        mf=bpy.data.meshes.new('forro'); mf.from_pydata([tuple(map(float,v)) for v in PT],[],[(r_*6+i,r_*6+i+1,r_*6+i+7,r_*6+i+6) for r_ in range(21) for i in range(5)]); fo=bpy.data.objects.new('forro',mf); bpy.context.scene.collection.objects.link(fo); [setattr(p_,'use_smooth',True) for p_ in mf.polygons]
        lm=np.array([me.polygons[i].material_index for i in range(len(me.polygons))]); prim=next(p_ for p_ in me.polygons if p_.vertices[0] in set(fr.tolist())); mf.materials.append(me.materials[prim.material_index]); ul=mf.uv_layers.new(name=me.uv_layers.active.name); gn={g_.index:g_.name for g_ in ob.vertex_groups}; gp={}; uvp=[]
        for j,p in enumerate(PT):
            q8=fr[np.argsort(np.linalg.norm(V[fr]-p,axis=1))[:6]]; al=fr[np.argmin(np.linalg.norm(V[fr]-(p+np.array([-.020*k_,0,-.012*k_])),axis=1))]; uvp.append((x_[al],1-y_[al])); ac={}
            for v in q8:
                for g_ in me.vertices[v].groups: ac[gn[g_.group]]=ac.get(gn[g_.group],0)+g_.weight/6
            for nome_,w_ in ac.items():
                if nome_ not in gp: gp[nome_]=fo.vertex_groups.new(name=nome_)
                gp[nome_].add([j],w_,'REPLACE')
        for l_ in mf.loops: ul.data[l_.index].uv=uvp[l_.vertex_index]
        md=fo.modifiers.new('esq','ARMATURE'); md.object=c.arm; c.extras=[fo]
    if q in('14','06'):
        cos=(xm<.302)&(y_<.034)&(y_>.006); z=(np.percentile(V[cos,2],3)+np.percentile(V[cos,2],97))/2; alt=.036; cc=cal|cos; ct=np.array([(V[cos,i].min()+V[cos,i].max())/2 for i in(0,1)]); NA_=120; th=np.linspace(0,2*np.pi,NA_,endpoint=False); dire=np.stack([np.sin(th),-np.cos(th)],1)
        def raio(z_):
            fx=cc&(abs(V[:,2]-z_)<.013); d=V[fx,:2]-ct; an=np.arctan2(d[:,0],-d[:,1]); rr=np.linalg.norm(d,axis=1); R=np.array([np.percentile(rr[np.abs((an-t+np.pi)%(2*np.pi)-np.pi)<.11],88) if (np.abs((an-t+np.pi)%(2*np.pi)-np.pi)<.11).any() else np.nan for t in th]); ok=~np.isnan(R); R=np.interp(th,th[ok],R[ok],period=2*np.pi)
            for _ in range(8): R=(np.roll(R,1)+2*R+np.roll(R,-1))/4
            return R
        ct=np.array([(V[cos,i].min()+V[cos,i].max())/2 for i in(0,1)]); Rb,Rm,Rt=raio(z-alt/2),raio(z),raio(z+alt/2); Rm=np.maximum(Rm,(Rb+Rt)/2); R0=Rm; per=[]
        for of,dz in((-.002,-alt/2),(.0038,-alt/2+.0008),(.0050,-alt/2+.004),(.0052,0),(.0050,alt/2-.004),(.0038,alt/2-.0008),(-.002,alt/2)):
            u_=dz/(alt/2); Rz=np.where(u_<0,Rm+(Rb-Rm)*-u_,Rm+(Rt-Rm)*u_); per.append(np.c_[ct+dire*(Rz+of)[:,None],np.full(NA_,z+dz)])
        VB=np.concatenate(per); k=len(per); FB=[(j*NA_+i,j*NA_+(i+1)%NA_,(j+1)*NA_+(i+1)%NA_,(j+1)*NA_+i) for j in range(k-1) for i in range(NA_)]
        mb=bpy.data.meshes.new('cinto'); mb.from_pydata([tuple(v) for v in VB],[],FB); mb.update(); cb=bpy.data.objects.new('cinto',mb); bpy.context.scene.collection.objects.link(cb); [setattr(p_,'use_smooth',True) for p_ in mb.polygons]
        mt=bpy.data.materials.new('couro'); mt.use_nodes=True; bs=mt.node_tree.nodes['Principled BSDF']; bs.inputs['Base Color'].default_value=(.052,.022,.012,1) if q=='14' else (.010,.010,.012,1); bs.inputs['Roughness'].default_value=.42; bs.inputs['Specular IOR Level'].default_value=.4; ns=mt.node_tree.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=900; bu=mt.node_tree.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.12; bu.inputs['Distance'].default_value=.0006; mt.node_tree.links.new(ns.outputs[0],bu.inputs['Height']); mt.node_tree.links.new(bu.outputs[0],bs.inputs['Normal']); mb.materials.append(mt)
        gn={g_.index:g_.name for g_ in ob.vertex_groups}; ix=np.where(cc)[0]; gp={}
        for j in range(NA_):
            p=np.r_[ct+dire[j]*R0[j],z]; q8=ix[np.argsort(np.linalg.norm(V[ix]-p,axis=1))[:8]]; ac={}
            for v in q8:
                for g_ in me.vertices[v].groups: ac[gn[g_.group]]=ac.get(gn[g_.group],0)+g_.weight/8
            for nome_,w_ in ac.items():
                gg=gp.setdefault(nome_,cb.vertex_groups.new(name=nome_) if nome_ not in gp else gp[nome_]); gg.add([j+NA_*t for t in range(k)],w_,'REPLACE')
        md=cb.modifiers.new('esq','ARMATURE'); md.object=c.arm; y=float((ct+dire[0]*(R0[0]+.0052))[1]); print('cinto',round(float(z),3),'raio',R0.min().round(3),R0.max().round(3))
        co_=None
        if q=='14':
            # camiseta branca no decote
            ce=(abs(V[:,0])<.012)&(V[:,1]<c.P1['Neck'][1]-.02)&(y_>.50)&(y_<.66)&(abs(x_-.5)<.05); vb=V[ce]; vb=vb[vb[:,2].argmax()]; vt=V[ce&(V[:,2]<vb[2]-.05)&(V[:,2]>vb[2]-.10)]; sl=(vb[1]-vt[:,1].mean())/max(.01,vb[2]-vt[:,2].mean()); print('decote',vb.round(3),'inclina',round(float(sl),2))
            G_=[(x0,vb[1]+.010+x0*x0*6+max(0,z0)*min(1.,max(.2,sl)),vb[2]+z0+(z0+.05)/.095*x0*x0*9) for z0 in np.linspace(-.05,.020,9) for x0 in np.linspace(-.035,.035,9)]; mc=bpy.data.meshes.new('camiseta'); mc.from_pydata([tuple(map(float,v)) for v in G_],[],[(r_*9+i,r_*9+i+1,r_*9+i+10,r_*9+i+9) for r_ in range(8) for i in range(8)]); co_=bpy.data.objects.new('camiseta',mc); bpy.context.scene.collection.objects.link(co_); [setattr(p_,'use_smooth',True) for p_ in mc.polygons]; mw=bpy.data.materials.new('malha'); mw.use_nodes=True; mw.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.62,.64,.67,1); mw.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.95; mc.materials.append(mw)
        m=bpy.data.materials.new('metal'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.42,.40,.37,1); b.inputs['Metallic'].default_value=1; b.inputs['Roughness'].default_value=.32
        L=[]; hw,hh,e=.0235,.0215,.0040
        for cx,cz,sx,sz in((0,hh-e/2,hw,e/2),(0,-hh+e/2,hw,e/2),(-hw+e/2,0,e/2,hh),(hw-e/2,0,e/2,hh),(.006,0,hw*.62,.0013)):
            bpy.ops.mesh.primitive_cube_add(size=2,location=(cx,y-.0018,z+cz)); o=bpy.context.object; o.scale=(sx,.0022,sz); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); bv=o.modifiers.new('b','BEVEL'); bv.width=.0012; bv.segments=3; o.data.materials.append(m); [setattr(p_,'use_smooth',True) for p_ in o.data.polygons]; L.append(o)
        pb=next(b for b in c.arm.pose.bones if b.name.split(' ',1)[-1]=='Pelvis'); bpy.context.view_layer.update()
        s2=next(b for b in c.arm.pose.bones if b.name.split(' ',1)[-1]=='Spine2')
        for o,osso in [(o,pb) for o in L]+([(co_,s2)] if co_ else []): w=o.matrix_world.copy(); o.parent=c.arm; o.parent_type='BONE'; o.parent_bone=osso.name; bpy.context.view_layer.update(); o.matrix_world=w
        bpy.context.view_layer.update(); c.extras=L+[cb]+([co_] if co_ else [])
if __name__=='__main__':
    import glob; R_='/home/claude/rocketbox/Assets/Avatars/'; T=[.235,.108,.055]; O=PI.new('RGB',(2700,1800))
    for i in range(3):
        q,c=LOOK[i]; f=glob.glob(R_+CORPO[q]+'/Textures/*body_color.tga')[0]; M={}; O.paste(PI.open(veste(f,q,c,T,M)).resize((900,900)),(i*900,0)); C=np.zeros((2048,2048,3),np.uint8)
        for (k,m),cor in zip(M.items(),((255,120,80),(80,160,255),(90,220,120),(240,220,60),(200,90,240),(0,255,255))): C[m]=cor
        O.paste(PI.fromarray(C).resize((900,900)),(i*900,900))
    O.save('/tmp/veste.png')

