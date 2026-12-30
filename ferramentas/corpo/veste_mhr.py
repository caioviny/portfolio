"""Troca o corpo do personagem pelo corpo MHR vestido com as peças simuladas. A cabeça e os sapatos continuam os dele."""
import sys; sys.path.insert(0,'/home/claude/corpo2'); import corpo as C, mhr_np as M, numpy as np, bpy, math; from scipy.spatial import cKDTree
from sim import Preso, junta, contorno, no_tubo, desliza, FIM, OSSO, CINT, V0 as B0, T0, ss, iZ, _T0,_Q0,_I0; import ve; from roupa_n import normais
J=M.J; Q_='/home/claude/corpo2/quadros/'; S0=C.O['s2_09']; un=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
hx=lambda h:tuple((lambda a:a/12.92 if a<=.04045 else ((a+.055)/1.055)**2.4)(int(h[i:i+2],16)/255) for i in(1,3,5))
LOOK={0:dict(enrolada=True,camisa='camisa',cor='#B4CCEA',calca='#222B3E',botao='#E8EDF4',cinto='#1a1715',sapato='#2a2a2c'),1:dict(camisa='camisa',cor='#D6DAE1',calca='#B79C74',botao='#F2F2F2',cinto='#4A2E20',sapato='#4a2c1e'),
      2:dict(camisa='camisa',cor='#1E4484',calca='#3A3C44',botao='#173668',cinto='#15151a',sapato='#101012'),3:dict(tee='#0B0B0D',metal=(.10,.10,.105),camisa='camisa',cor='#17181B',calca='#1E1D1E',botao='#0A0A0B',cinto='#0c0c0e',sapato='#0c0c0e')}
DESCE=float(__import__('os').environ.get('DESCE','.043'))      # ombros na altura certa: o tronco do MHR saía comprido demais e engolia o pescoço
BR_=[i for i,n in enumerate(M.JN) if any(k in n for k in('uparm','lowarm','wrist','index','middle','ring','pinky','thumb'))]
NUCA=float(__import__('os').environ.get('NUCA','.85'))      # a nuca (C7) já estava na altura certa: só ombros e frente descem
class Desce:
    """encurta o tronco entre a cintura e o peito; ombros, gola e braços descem inteiros"""
    def __init__(s,P,W):
        b=W[:,BR_].sum(1); s.w=b+(1-b)*np.interp(P[:,2],[1.015,1.05,1.30,1.36],[0,.05,.93,1.]); s.wf=s.w.copy(); nu=np.clip((P[:,1]+.060)/.150,0,1)*np.exp(-(P[:,0]/.115)**4)*(1-b); s.w=s.w*(1-NUCA*nu*ss(1.30,1.45,P[:,2]))*(1-.13*np.exp(-(P[:,0]/.10)**4)*ss(1.36,1.45,P[:,2])*(1-b)); s.g=nu*ss(1.33,1.46,P[:,2]); a,c=T0[J['r_uparm']],T0[J['r_wrist']]; u=c-a; L=np.linalg.norm(u); s.t=b*(P[:,0]<0)*np.clip((P-a)@(u/L)/L,0,1)
    def __call__(s,V,x,mao=1.,pano=False):
        e,f=eixos(x); m=1-(1-mao)*s.t; o=V-(DESCE*s.w*m)[:,None]*e+(FRENTE*s.wf*m)[:,None]*f; return o+s.g[:,None]*(SOBE*e+COLA*f) if pano else o
ENGROSSA=float(__import__('os').environ.get('ENGROSSA','1.08'))
FRENTE=float(__import__('os').environ.get('FRENTE','.014'))   # e um pouco para a frente: coluna ereta, sem corcunda
SOBE,COLA=[float(q) for q in __import__('os').environ.get('GOLA3','.004,.010').split(',')]
def eixos(x): T=C.corpo(x)[1]; e=un(T[J['c_neck']]-T[J['c_spine0']]); return e,un(np.cross(e,T[J['r_uparm']]-T[J['l_uparm']]))
def desloca(x): e,f=eixos(x); return DESCE*e-FRENTE*f
def mao_livre(k): return 1. if k[0]!='c' else float(1-ss(9,14,int(k[-2:])))      # tomando café a mão continua na boca
class Preso2(Preso):
    """preso à pele a partir da pose parada"""
    def __init__(s,P,x0=S0,k=8,so=None):
        B=C.corpo(x0)[0]; d,i=cKDTree(B).query(P,k=k); w=1/(d+.012)**2; w/=w.sum(1,keepdims=True); s.W=(w[...,None]*C.W[i]).sum(1); s.P=iZ(P); s.js=np.where(s.W.max(0)>1e-3)[0]; s.T,s.Q=junta(x0); s.I=np.linalg.inv(s.Q)
    def em(s,x):
        T,Q=junta(x); o=np.zeros_like(s.P)
        for j in s.js: A=Q[j]@s.I[j]; o+=s.W[:,j,None]*((s.P-s.T[j])@A.T+T[j])
        return M.Z(o)
class Liga:
    """pontos colados num triângulo do tecido, com altura sobre ele"""
    def __init__(s,P,V,F,h=None,raio=24):
        c=V[F].mean(1); _,I=cKDTree(c).query(P,k=raio); best=np.full(len(P),1e9); s.t=np.zeros(len(P),int); s.b=np.zeros((len(P),3)); N=normais(V,F); s.F=F
        for k in range(I.shape[1]):
            f=F[I[:,k]]; a,b,d=V[f[:,0]],V[f[:,1]],V[f[:,2]]; u,v,w=b-a,d-a,P-a; uu,uv,vv,wu,wv=[(x*y).sum(1) for x,y in((u,u),(u,v),(v,v),(w,u),(w,v))]; D=uu*vv-uv*uv+1e-18; y=(vv*wu-uv*wv)/D; z=(uu*wv-uv*wu)/D; B=np.clip(np.stack([1-y-z,y,z],1),0,None); B/=B.sum(1,keepdims=True); q=np.einsum('ij,ijk->ik',B,V[f]); e=((q-P)**2).sum(1); m=e<best; best[m]=e[m]; s.t[m]=I[m,k]; s.b[m]=B[m]
        f=F[s.t]; q=np.einsum('ij,ijk->ik',s.b,V[f]); n=un(np.einsum('ij,ijk->ik',s.b,N[f])); s.h=((P-q)*n).sum(1) if h is None else np.broadcast_to(h,(len(P),)).copy()
    def em(s,V,N): f=s.F[s.t]; q=np.einsum('ij,ijk->ik',s.b,V[f]); n=un(np.einsum('ij,ijk->ik',s.b,N[f])); return q+n*s.h[:,None],n
def grade(nu,nv,volta=False):
    F=[]
    for i in range(nu if volta else nu-1):
        for j in range(nv-1): a=i*nv+j; b=((i+1)%nu)*nv+j; F.append((a,b,b+1,a+1))
    return np.array(F)
def pano(nome,cor,rug=.86,linhas=(),brilho=.04,trama=.05,amassa=.20):
    m=bpy.data.materials.new(nome); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=rug; b.inputs['Specular IOR Level'].default_value=.22; b.inputs['Sheen Weight'].default_value=brilho; b.inputs['Sheen Roughness'].default_value=.5; c=nt.nodes.new('ShaderNodeRGB'); c.outputs[0].default_value=(*cor,1); sai=c.outputs[0]
    esc=.70 if max(cor)>.05 else 1.3
    for at,lar in linhas:
        a=nt.nodes.new('ShaderNodeAttribute'); a.attribute_name=at; r=nt.nodes.new('ShaderNodeMath'); r.operation='ABSOLUTE'; nt.links.new(a.outputs['Fac'],r.inputs[0]); mr=nt.nodes.new('ShaderNodeMapRange'); mr.interpolation_type='SMOOTHSTEP'; mr.inputs['From Min'].default_value=lar*.35; mr.inputs['From Max'].default_value=lar; mr.inputs['To Min'].default_value=esc; mr.inputs['To Max'].default_value=1.; nt.links.new(r.outputs[0],mr.inputs['Value']); mx=nt.nodes.new('ShaderNodeVectorMath'); mx.operation='SCALE'; nt.links.new(sai,mx.inputs[0]); nt.links.new(mr.outputs[0],mx.inputs['Scale']); sai=mx.outputs[0]
    co=nt.nodes.new('ShaderNodeAttribute'); co.attribute_name='molde'; 
    if trama:
        t=[]
        for esc_ in((700,40,700),(40,700,40)):
            mp=nt.nodes.new('ShaderNodeVectorMath'); mp.operation='MULTIPLY'; mp.inputs[1].default_value=esc_; nz=nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1.; nz.inputs['Detail'].default_value=2; nt.links.new(co.outputs['Vector'],mp.inputs[0]); nt.links.new(mp.outputs[0],nz.inputs['Vector']); t.append(nz.outputs[0])
        ad=nt.nodes.new('ShaderNodeMath'); ad.operation='ADD'; nt.links.new(t[0],ad.inputs[0]); nt.links.new(t[1],ad.inputs[1]); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=.6; mr.inputs['From Max'].default_value=1.4; mr.inputs['To Min'].default_value=1-trama; mr.inputs['To Max'].default_value=1+trama*.6; nt.links.new(ad.outputs[0],mr.inputs['Value']); mx=nt.nodes.new('ShaderNodeVectorMath'); mx.operation='SCALE'; nt.links.new(sai,mx.inputs[0]); nt.links.new(mr.outputs[0],mx.inputs['Scale']); sai=mx.outputs[0]
    cv=nt.nodes.new('ShaderNodeAttribute'); cv.attribute_name='dobra'; mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=-1; mr.inputs['From Max'].default_value=1; mr.inputs['To Min'].default_value=.70; mr.inputs['To Max'].default_value=1.10; nt.links.new(cv.outputs['Fac'],mr.inputs['Value']); mx=nt.nodes.new('ShaderNodeVectorMath'); mx.operation='SCALE'; nt.links.new(sai,mx.inputs[0]); nt.links.new(mr.outputs[0],mx.inputs['Scale']); sai=mx.outputs[0]
    if amassa:
        mp=nt.nodes.new('ShaderNodeVectorMath'); mp.operation='SCALE'; mp.inputs['Scale'].default_value=17; nz=nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1.; nz.inputs['Detail'].default_value=4; nz.inputs['Roughness'].default_value=.55; nz.inputs['Distortion'].default_value=1.4; nt.links.new(co.outputs['Vector'],mp.inputs[0]); nt.links.new(mp.outputs[0],nz.inputs['Vector']); bu=nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=amassa; bu.inputs['Distance'].default_value=.010; nt.links.new(nz.outputs[0],bu.inputs['Height']); nt.links.new(bu.outputs[0],b.inputs['Normal'])
    nt.links.new(sai,b.inputs['Base Color']); return m
def curva(V,F,A=None):
    '''vale escuro, crista clara'''
    return None
def simples(nome,cor,rug=.5,metal=0.,spec=.5): m=ve.mat(cor,rug); m.name=nome; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Metallic'].default_value=metal; b.inputs['Specular IOR Level'].default_value=spec; return m
def molde(o,P): a=o.data.attributes.new('molde','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',np.asarray(P,np.float32).ravel())
def atr(o,nome,v): a=o.data.attributes.new(nome,'FLOAT','POINT'); a.data.foreach_set('value',np.asarray(v,np.float32))
def poe(o,V): o.data.vertices.foreach_set('co',np.asarray(V,np.float32).ravel()); o.data.update()
def mods(o,sub=0,esp=0,off=1.):
    if sub: m=o.modifiers.new('sub','SUBSURF'); m.levels=m.render_levels=sub; m.boundary_smooth='PRESERVE_CORNERS'
    if esp: m=o.modifiers.new('esp','SOLIDIFY'); m.thickness=esp; m.offset=off; m.use_even_offset=False
    return o
class Viz:
    '''curvatura da dobra em cada ponto: fundo -1, crista +1'''
    def __init__(s,F,n): from scipy.sparse import coo_matrix,diags; e=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]; A=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); A.data[:]=1; s.A=diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
    def __call__(s,V,N):
        X=V
        for _ in range(6): X=s.A@X
        h=((V-X)*N).sum(1)
        for _ in range(2): h=s.A@h
        return np.clip(h/.0020,-1,1)
class Roupa:
    def __init__(s,c,fase,tom=(.200,.093,.043)):
        L=s.L=LOOK[fase]; s.fase=fase; s.obs=[]; z=np.load(f'/home/claude/corpo2/{L["camisa"]}.npz'); s.cV,s.cF=z['V'],z['F']; Lb=[z[k] for k in z.files if k[0]=='L']; q=np.load('/home/claude/corpo2/calca.npz'); s.pV,s.pF=q['V'],q['F']; s.solta=L['cinto'] is None; s.enrol=L.get('enrolada',False); s.enw=np.zeros(len(s.cV)); s.bm=C.grupo('uparm','lowarm','wrist')>.5
        s.cache={}; Vs=s.peca(L['camisa'],'s_09'); Ps=s.peca('calca','s_09'); V=s.cV; x,y,zz=V.T; ax=np.abs(x); mcam=pano('camisa',hx(L['cor']),linhas=(('cava',.0022),('lado',.0020),('barra',.0016)))
        fv=s.cF if s.solta else s.cF[(s.cV[s.cF][:,:,2]>CINT-.013).all(1)]; sob=np.zeros(len(s.cV),bool)     # o que fica por baixo do punho não aparece
        for sd in 'lr':
            a_,b_=T0[J[f'{sd}_lowarm']],T0[J[f'{sd}_wrist']]; u=(b_-a_)/np.linalg.norm(b_-a_); l=next(l for l in Lb if len(l)>20 and s.cV[l][:,0].mean()*(1 if sd=='l' else -1)>.2); al=(s.cV-b_)@u; sob|=(cKDTree(s.cV[l]).query(s.cV)[0]<.075)&(al-al[l].mean()>(-.030 if s.solta else -.043))
            if s.enrol: lado=s.cV[:,0]*(1 if sd=='l' else -1)>.2; sob|=lado&(al>-.245); s.enw=np.maximum(s.enw,lado*ss(-.375,-.305,al))
        fv=fv[~sob[fv].any(1)]; o=s.camisa=ve.malha('camisa',Vs,fv); o.data.materials.append(mcam); s.obs.append(o); molde(o,V); atr(o,'dobra',np.zeros(len(V))); s.vz=Viz(s.cF,len(V))
        atr(o,'cava',np.where(zz>1.27,ax-(.176+.020*ss(1.30,1.46,zz)),1)); atr(o,'lado',np.where((zz<1.27)&(ax<.21),y-.012,1)); 
        be=max((l for l in Lb if V[l][:,2].mean()<1.),key=len); d=cKDTree(V[be]).query(V)[0]; atr(o,'barra',d-.012 if s.solta else np.ones(len(V)))
        mcal=pano('calca',hx(L['calca']),.9,(('lado',.0022),('bolso',.0024),('braguilha',.0020)),.05); o=s.calca=ve.malha('calca',Ps,s.pF); o.data.materials.append(mcal); s.obs.append(o); molde(o,s.pV); atr(o,'dobra',np.zeros(len(s.pV))); s.vp=Viz(s.pF,len(s.pV)); px,py,pz=s.pV.T; pax=np.abs(px); xc=np.interp(pz,[0,.45,.85,1.],[.19,.142,.09,.09])
        atr(o,'lado',np.where((pax>xc+.02)&(pz<CINT-.015),py-np.interp(pz,[0,.45,.85],[.045,.02,.0]),1)); atr(o,'bolso',np.where((py<-.0)&(pz>.83)&(pz<CINT-.018),((pax-.100)*.92-(CINT-.018-pz)*.36),1)); atr(o,'braguilha',np.where((py<0)&(pz>.845)&(pz<CINT-.015),np.where(pz>.875,px-.030,np.where(px>.004,np.hypot(px,(pz-.875))-.030,.03)),1))
        s.nc,s.np_=normais(Vs,s.cF),normais(Ps,s.pF); s.dc=Desce(s.cV,Preso(s.cV).W); s.db=Desce(B0,C.W); s.monta_atleta(Vs,Ps); s.tr=np.where((C.grupo('neck','spine','clavicle','uparm')>.4)&(C.grupo('head','jaw')<.3)&(B0[:,2]>1.25))[0]; s.lw=lambda Q,h:(lambda d,i:((1/(d+.004)**2)*h[i]).sum(1)/(1/(d+.004)**2).sum(1))(*cKDTree(Vs).query(Q,k=8))
        s.pele(fase,tom); s.colarinho(Vs,Lb,L); s.vista(Vs,L); s.punhos(Vs,Lb,L)
        if not s.solta: s.cinto(Ps,L)
        s.sapatos(c,L)
        F=M.F[((B0[M.F][:,:,2]>.028)&(B0[M.F][:,:,2]<.33)).all(1)]; us=np.unique(F); mp=np.full(len(B0),-1); mp[us]=np.arange(len(us)); s.im=us; o=s.omeia=ve.malha('meia',C.corpo(S0)[0][us],mp[F]); o.data.materials.append(simples('meia_m',(.012,.012,.014) if fase!=1 else (.045,.028,.018),.95,0,.1)); s.obs.append(o)
    def monta_atleta(s,Vs,Ps):
        import scipy.sparse as sp, atleta as at; pc=Preso(s.cV); br=lambda W:W[:,BR_].sum(1); BC=s.db(C.corpo(S0)[0],S0); PT=at.peito(BC,C.W,br(C.W),M.F); s.ac_=at.Atleta(s.dc(Vs,S0),pc.W,br(pc.W),S0,PT); s.ab_=at.Atleta(BC,C.W,br(C.W),S0,PT,2,1e-5); pp=Preso(s.pV); s.ap_=at.Atleta(Ps,pp.W,br(pp.W),S0); s.at=at; s.Vs_=Vs
        F=s.cF; n=len(s.cV); i=np.concatenate([F[:,k] for k in range(F.shape[1])]); j=np.concatenate([F[:,(k+1)%F.shape[1]] for k in range(F.shape[1])]); G=sp.coo_matrix((np.ones(2*len(i)),(np.r_[i,j],np.r_[j,i])),(n,n)).tocsr(); G.data[:]=1; s.viz=sp.diags(1/np.maximum(np.asarray(G.sum(1)).ravel(),1))@G
        z=s.dc(Vs,S0)[:,2]; s.wt=(1-np.clip(br(pc.W)*1.6-.05,0,1))*ss(1.43,1.33,z); s.kt=.42-.24*ss(1.14,1.05,z); s.ft=.0085-.0030*ss(1.12,1.04,z); Z_=s.dc(Vs,S0); s.wp=.85*(1-np.clip(br(pc.W)*1.15-.05,0,1))*np.exp(-((z-1.31)/.11)**4)*ss(.03,-.03,Z_[:,1])*ss(.012,.035,np.abs(Z_[:,0])); s.wq=np.clip(s.wp*1.1,0,1)*ss(1.435,1.395,z); s.wb=(1-np.clip(br(pc.W)*1.6-.05,0,1))*ss(1.075,1.025,s.cV[:,2]); s.tb=np.where((br(C.W)<.3)&(B0[:,2]>.85)&(B0[:,2]<1.50))[0]
    def passa(s,V,n=22):
        S=V
        for _ in range(n): S=S+(s.viz@S-S)*s.wq[:,None]
        return S
    def corpo_em(s,x,ml=1.): return s.db(C.corpo(x)[0],x,ml)+s.ab_(x)
    def camisa_em(s,V,x,ml=1.,Bd=None):
        """camisa de corte ajustado: acompanha o tronco em vez de estufar"""
        V=s.dc(V,x,ml)+s.ac_(x); Bd=s.corpo_em(x,ml) if Bd is None else Bd; Q=Bd[s.tb]; q=np.where(s.wt>.01)[0]; d,j=cKDTree(Q).query(V[q],k=10,workers=2); p=1/(d+.005)**2; p/=p.sum(1,keepdims=True); c=(p[...,None]*Q[j]).sum(1); a=V[q]-c; l=np.linalg.norm(a,axis=1); o=np.zeros_like(V); o[q]=-a/np.maximum(l,1e-6)[:,None]*(np.maximum(0,l-s.ft[q])*(1-s.kt[q])*s.wt[q])[:,None]
        for _ in range(10): o=s.viz@o
        V=V+o; S=V      # tira os enrugadinhos do peito e da cava
        for _ in range(26): S=s.viz@S
        V=V+(S-V)*s.wp[:,None]; w=s.wb; S=V      # junto do cinto o pano entra liso na calça, sem amontoar
        for _ in range(30): S=s.viz@S
        V=V+(S-V)*w[:,None]; q=np.where(w>.01)[0]; d,j=cKDTree(Q).query(V[q],k=10,workers=2); p=1/(d+.005)**2; p/=p.sum(1,keepdims=True); c=(p[...,None]*Q[j]).sum(1); a=V[q]-c; l=np.linalg.norm(a,axis=1); o=np.zeros_like(V); o[q]=a/np.maximum(l,1e-6)[:,None]*((.0085-l)*w[q])[:,None]
        for _ in range(3): o=s.viz@o
        return V+o
    def peca(s,p,n):
        if (p,n) not in s.cache: s.cache={k:v for k,v in s.cache.items() if k[1]==n}; s.cache[(p,n)]=np.load(f'{Q_}{p}/{n}.npy').astype(float)
        return s.cache[(p,n)]
    def pele(s,fase,tom):
        W=C.W; g=C.grupo; br=g('wrist','lowarm','index','middle','ring','pinky','thumb','uparm'); mao=g('wrist','index','middle','ring','pinky','thumb'); cab=g('head','jaw','teeth','tongue','eye')+W[:,J['c_neck_twist0_proc']]*0
        vis=(br>.5) if s.solta or s.enrol else (mao>.25)|(g('lowarm')>.5); p=B0; vis|=(p[:,2]>1.36)&(p[:,2]<1.475)&(np.abs(p[:,0])<.075)&(p[:,1]<.0)&(cab<.2)|(p[:,2]>1.40)&(p[:,2]<1.500)&(np.abs(p[:,0])<.075)&(p[:,1]<.02)&(cab<.5)
        F=M.F[vis[M.F].all(1)]; us=np.unique(F); mp=np.full(len(B0),-1); mp[us]=np.arange(len(us)); s.pi=us; o=s.opele=ve.malha('pele',C.corpo(S0)[0][us],mp[F]); s.obs.append(o)
        N=normais(B0,M.F); unha=np.zeros(len(B0)); palma=np.zeros(len(B0)); no=np.zeros(len(B0))
        for sd in 'lr':
            w=T0[J[f'{sd}_wrist']]; a=T0[J[f'{sd}_index1']]; b=T0[J[f'{sd}_pinky1']]; pn=np.cross(a-w,b-w); pn=un(pn)*(1 if sd=='r' else -1); lado=np.sign(B0[:,0])==(1 if sd=='l' else -1); mm=lado&(mao>.4); q=N@pn; 
            if sd=='l': s.dirpalma=pn
            palma[mm]=ss(.05,.65,q[mm])*ss(-.004,.050,(B0[mm]-w)@un((a+b)/2-w))
            for f in('index','middle','ring','pinky','thumb'):
                t=T0[J[f'{sd}_{f}_null']]; j3=T0[J[f'{sd}_{f}3']]; e=un(t-j3); dn=pn if f!='thumb' else un(np.cross(e,np.cross(pn,e))+0*pn); d=B0-t; al=d@e; dorsal=-(N@dn); 
                if f=='thumb': cc=lado&(np.linalg.norm(d,axis=1)<.02); lat=un(T0[J[f'{sd}_index1']]-T0[J[f'{sd}_thumb2']]); dorsal=np.maximum(dorsal,0)
                late=np.abs(np.einsum('ij,j->i',d,un(np.cross(e,dn)))); r=.0062 if f=='thumb' else (.0042 if f=='pinky' else .0052); unha=np.maximum(unha,lado*ss(1.15,.80,np.hypot((al+.0045)/(.0068 if f!='thumb' else .008),late/r))*ss(.25,.6,dorsal))
                for k in(2,3) if f!='thumb' else(3,): jj=T0[J[f'{sd}_{f}{k}']]; no=np.maximum(no,lado*np.exp(-(np.linalg.norm(B0-jj,axis=1)/.0115)**2)*ss(.2,.6,dorsal))
        atr(o,'unha',unha[us]); atr(o,'palma',palma[us]); atr(o,'no',no[us])
        m=bpy.data.materials.new('pele'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.52; b.inputs['Specular IOR Level'].default_value=.35; b.inputs['Subsurface Weight'].default_value=.08; b.inputs['Subsurface Radius'].default_value=(.012,.005,.003); s.mpele=m
        def mis(a,b_,at,f):
            n=nt.nodes.new('ShaderNodeMix'); n.data_type='RGBA'; q=nt.nodes.new('ShaderNodeAttribute'); q.attribute_name=at; k=nt.nodes.new('ShaderNodeMath'); k.operation='MULTIPLY'; k.inputs[1].default_value=f; nt.links.new(q.outputs['Fac'],k.inputs[0]); nt.links.new(k.outputs[0],n.inputs['Factor']); nt.links.new(a,n.inputs['A']) if not isinstance(a,tuple) else None; n.inputs['B'].default_value=(*b_,1); return n
        t=np.array(tom); r=nt.nodes.new('ShaderNodeRGB'); r.outputs[0].default_value=(*t,1); nz=nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=55; co=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(co.outputs['Object'],nz.inputs['Vector']); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=.90; mr.inputs['To Max'].default_value=1.10; nt.links.new(nz.outputs[0],mr.inputs['Value']); mu=nt.nodes.new('ShaderNodeVectorMath'); mu.operation='SCALE'; nt.links.new(r.outputs[0],mu.inputs[0]); nt.links.new(mr.outputs[0],mu.inputs['Scale'])
        k=mis(mu.outputs[0],tuple(t*np.array([1.45,1.50,1.62])),'palma',.85); k=mis(k.outputs['Result'],tuple(t*np.array([.72,.66,.62])),'no',.55); k=mis(k.outputs['Result'],tuple(t*np.array([1.55,1.70,1.95])),'unha',.9); 
        # camiseta por baixo: gola careca na base do pescoço
        P_=B0[us]; tee=(1.463+.45*(P_[:,1]+.070))-P_[:,2]; tee=np.where((np.abs(P_[:,0])<.12)&(P_[:,2]>1.3),tee,-1.); atr(o,'tee',tee); s.teeo=(normais(B0,M.F)[us]*(.0050*ss(-.004,.002,tee)*ss(.040,.016,tee))[:,None],s.pi)
        def faixa(lo,hi,a_,b_):
            q=nt.nodes.new('ShaderNodeAttribute'); q.attribute_name='tee'; n=nt.nodes.new('ShaderNodeMapRange'); n.interpolation_type='SMOOTHSTEP'; [n.inputs[k_].default_value.__class__ and setattr(n.inputs[k_],'default_value',v_) for k_,v_ in(('From Min',lo),('From Max',hi),('To Min',a_),('To Max',b_))]; nt.links.new(q.outputs['Fac'],n.inputs['Value']); return n.outputs[0]
        def mistura(a,cor_,fac):
            n=nt.nodes.new('ShaderNodeMix'); n.data_type='RGBA'; nt.links.new(fac,n.inputs['Factor']); nt.links.new(a,n.inputs['A']); n.inputs['B'].default_value=(*cor_,1); return n.outputs['Result']
        ct=np.array(hx(s.L.get('tee','#C3C7CE'))); sk=mistura(k.outputs['Result'],tuple(t*.42),faixa(-.0035,-.0002,0.,.8)); sk=mistura(sk,tuple(ct),faixa(-.0004,.0004,0.,1.)); f1,f2=faixa(.0118,.0128,0.,1.),faixa(.0132,.0142,1.,0.); mm=nt.nodes.new('ShaderNodeMath'); mm.operation='MULTIPLY'; nt.links.new(f1,mm.inputs[0]); nt.links.new(f2,mm.inputs[1]); sk=mistura(sk,tuple(ct*.62),mm.outputs[0])
        nt.links.new(faixa(-.0004,.0004,.35,.05),b.inputs['Specular IOR Level']); nt.links.new(faixa(-.0004,.0004,.08,0.),b.inputs['Subsurface Weight']); nt.links.new(faixa(-.0004,.0004,.52,.9),b.inputs['Roughness'])
        nt.links.new(sk,b.inputs['Base Color']); o.data.materials.append(m)
        # o pescoço some aos poucos dentro da pele da cabeça: sem linha entre os dois
        Fm=mp[F]; e=np.sort(np.concatenate([Fm[:,[0,1]],Fm[:,[1,2]],Fm[:,[2,0]]]),1); ue,ct=np.unique(e,axis=0,return_counts=True); bd=np.unique(ue[ct==1]); P_=B0[us]; bd=bd[(P_[bd,2]>1.44)&(np.abs(P_[bd,0])<.1)]; atr(o,'some',np.where((np.abs(P_[:,0])<.12)&(P_[:,2]>1.3),ss(-.0006,.0002,tee),1.))
        q=nt.nodes.new('ShaderNodeAttribute'); q.attribute_name='some'; tr=nt.nodes.new('ShaderNodeBsdfTransparent'); mz=nt.nodes.new('ShaderNodeMixShader'); so=[n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'][0]; nt.links.new(q.outputs['Fac'],mz.inputs[0]); nt.links.new(tr.outputs[0],mz.inputs[1]); nt.links.new(b.outputs[0],mz.inputs[2]); nt.links.new(mz.outputs[0],so.inputs['Surface'])
    def colarinho(s,Vs,Lb,L):
        import gola; l=max((l for l in Lb if s.cV[l][:,2].mean()>1.42),key=len); B=s.corpo_em(S0); s.go=gola.Gola(s.fase,s.camisa_em(Vs,S0),s.cF,l,(B[s.tr],normais(B,M.F)[s.tr])); X=s.go.X
        o=s.ogola=ve.malha('gola_camisa',X,grade(s.go.n,s.go.nv)); mods(o,1,.0014,0); m=pano('gola_m',hx(L['cor']),linhas=(('ponto',.0010),)); o.data.materials.append(m); atr(o,'ponto',s.go.ponto()); molde(o,X); s.obs.append(o); s.pg=Preso2(X)
    def vista(s,Vs,L):
        V,F=s.cV,s.cF; fr=(V[:,1]<-.02)&(np.abs(V[:,0])<.05); zt=V[fr&(np.abs(V[:,0])<.012)][:,2]; z1=zt.max()-.002; z0=(zt.min()+.001) if s.solta else CINT-.01; nz=90; zz=np.linspace(z1,z0,nz); xs=np.array([-.0165,-.0163,-.0140,-.005,.005,.0140,.0163,.0165]); hs=np.array([.0002,.0013,.0016,.0016,.0016,.0016,.0013,.0002]); t=cKDTree(V[fr][:,[0,2]]); G=np.array([(x,0,z) for z in zz for x in xs]); G[:,1]=V[fr][t.query(G[:,[0,2]])[1],1]
        s.lv=Liga(G,V,F,(hs[None]*(.12+.88*ss(z1+.001,z1-.014,zz))[:,None]).ravel()); o=s.ovista=ve.malha('vista',s.lv.em(Vs,s.nc)[0],grade(nz,8)[:,::-1]); m=pano('vista_m',hx(L['cor']),linhas=(('ponto',.0011),)); atr(o,'ponto',np.tile(np.abs(np.abs(xs)-.0118),nz)); o.data.materials.append(m); s.obs.append(o)
        zb=np.arange(z1-.022,z0+(.05 if s.solta else .03),-.088); K=np.array([(0,V[fr][t.query([0,z])[1],1],z) for z in zb]); s.lb=Liga(K,V,F,.0026); a=np.linspace(0,2*np.pi,20,endpoint=False); pr=[(0,.0011),(.0030,.0009),(.0042,.0016),(.0052,.0014),(.0056,.0004),(.0056,-.0016)]; s.bp=np.array([(r*np.cos(q),r*np.sin(q),h) for r,h in pr for q in a]); fb=[]
        for i in range(len(zb)): fb.append(np.array([(i*len(s.bp)+j*20+k,i*len(s.bp)+j*20+(k+1)%20,i*len(s.bp)+(j+1)*20+(k+1)%20,i*len(s.bp)+(j+1)*20+k) for j in range(len(pr)-1) for k in range(20)])[:,::-1])
        o=s.obot=ve.malha('botoes',s.botoes(Vs,s.nc),np.concatenate(fb)); o.data.materials.append(simples('botao',hx(L['botao']),.62)); s.obs.append(o)
    def botoes(s,V,N):
        p,n=s.lb.em(V,N); e=un(np.cross(np.array([0,0,1.]),n)); g=np.cross(n,e); return np.concatenate([p[i]+s.bp[:,:1]*e[i]+s.bp[:,1:2]*g[i]+s.bp[:,2:]*n[i] for i in range(len(p))])
    def punhos(s,Vs,Lb,L):
        """punho abotoado (ou a dobra da manga), em peça própria e reta"""
        n=56; t=np.linspace(-np.pi,np.pi,n,endpoint=False); p='camisa_solta' if s.enrol else L['camisa']; h0,h1=FIM[p]; s.pu=[]; Fg=[]; X=[]; at=[]; nb=0
        pf=[(h0+.001,.0022),(h0+.0012,.0046),(h0+.006,.0054),((h0+h1)/2,.0054),(h1-.006,.0054),(h1-.0008,.0048),(h1,.0036),(h1-.0008,.0022),(h1-.012,.0014)] if p=='camisa' else [(h0,.0040),(h0+.001,.0085),(h0+.004,.0105),(h0+.020,.0108),(h1-.014,.0110),(h1-.006,.0112),(h1-.001,.0098),(h1,.0070),(h1-.002,.0045),(h1-.016,.0030)]
        for sd in 'lr':
            K=contorno(sd,h0,h1,0.); G=np.stack([no_tubo(K,np.full(n,h),t,m) for h,m in pf],1).reshape(-1,3); f=grade(n,len(pf),True); s.pu.append((sd,J[f'{sd}_{OSSO[p]}'],G)); Fg.append((f if sd=='l' else f)+nb); nb+=len(G); X.append(G); h=np.tile([q[0] for q in pf],n); at.append(np.minimum(np.abs(h-h0-.006),np.abs(h-h1+.007)))
        F=np.concatenate(Fg); P0=np.concatenate(X); fc=np.cross(P0[F[:,1]]-P0[F[:,0]],P0[F[:,3]]-P0[F[:,0]]); 
        o=s.opunho=ve.malha('punhos',s.punho_em(S0),F); mods(o,1); m=pano('punho_m',hx(L['cor']),linhas=(('ponto',.0011),)); o.data.materials.append(m); atr(o,'ponto',np.concatenate(at)); molde(o,P0); atr(o,'dobra',np.zeros(len(P0))); s.obs.append(o)
    def manga_enrolada(s,V,x):
        """perto da dobra a manga assenta no braço, para entrar por dentro dela"""
        Q=C.corpo(x)[0][s.bm]; q=np.where(s.enw>.01)[0]; w=s.enw[q]; V=V.copy(); d,j=cKDTree(Q).query(V[q],k=8); p=1/(d+.004)**2; p/=p.sum(1,keepdims=True); c=(p[...,None]*Q[j]).sum(1); a=V[q]-c; l=np.linalg.norm(a,axis=1); V[q]=c+a/np.maximum(l,1e-6)[:,None]*(l*(1-w)+np.minimum(l,.0085)*w)[:,None]; return V
    def punho_em(s,x,ex=0.,ml=1.):
        T,Q=junta(x); return np.concatenate([-ex*(ml if sd=='r' else 1.)+M.Z((iZ(G+(desliza(sd,x) if not (s.solta or s.enrol) else 0))-_T0[j])@(Q[j]@_I0[j]).T+T[j]) for sd,j,G in s.pu])
    def cinto(s,Ps,L):
        V,F=s.pV,s.pF; b=(np.abs(V[:,2]-CINT)<.03)&(np.abs(V[:,0])<.25); c=np.array([0,V[b][:,1].mean()]); a=np.arctan2(V[b][:,0],-(V[b][:,1]-c[1])); r=np.hypot(V[b][:,0],V[b][:,1]-c[1]); n=150; A=np.linspace(-np.pi,np.pi,n,endpoint=False); o=np.argsort(a); R=np.interp(A,np.r_[a[o]-2*np.pi,a[o],a[o]+2*np.pi],np.tile(r[o],3)); K=np.ones(9)/9; R=np.convolve(np.r_[R[-4:],R,R[:4]],K,'valid')
        hz=np.array([-.0165,-.0160,-.0140,-.005,.005,.0140,.0160,.0165]); ho=np.array([.0010,.0030,.0038,.0040,.0040,.0038,.0030,.0010]); G=np.array([((R[i]+h)*np.sin(A[i]),c[1]-(R[i]+h)*np.cos(A[i]),CINT-.002+z) for i in range(n) for z,h in zip(hz,ho)]); s.pc=Preso(G); X=s.pc.em(S0); s.apc=s.at.Atleta(X,s.pc.W,0*X[:,0],S0); X=X+s.apc(S0)
        o=s.ocinto=ve.malha('cinto',X,grade(n,8,True)[:,::-1]); mods(o,1); o.data.materials.append(simples('couro',hx(L['cinto']),.42,0,.45)); s.obs.append(o); s.ci=[i*8+4 for i in range(n)]; s.meio=(n//2)*8
        # fivela de metal e passantes
        w,h,e=.0215,.0205,.0040; q=[]; f=[]
        def caixa(x0,x1,y0,y1,z0,z1): i=len(q); q.extend([(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)]); f.extend([tuple(i+k for k in t) for t in((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3))])
        caixa(-w,w,0,.0032,h-e,h); caixa(-w,w,0,.0032,-h,-h+e); caixa(-w,-w+e,0,.0032,-h+e,h-e); caixa(w-e,w,0,.0032,-h+e,h-e); caixa(-.002,w-e*.3,.0030,.0046,-.0016,.0016); s.qf=np.array(q); o=s.ofiv=ve.malha('fivela',s.fivela(X),np.array(f),False); m=o.modifiers.new('b','BEVEL'); m.width=.0008; m.segments=2; o.data.materials.append(simples('metal',L.get('metal',(.55,.53,.50)),.28,1.)); s.obs.append(o)
        P=[]; fp=[]; 
        s.ipas=[]
        for an in(-42,42,-95,95,-150,150):
            i=int(round((np.radians(an)+np.pi)/(2*np.pi)*n))%n; s.ipas.append(i); 
            for z,hh in((-.026,.0008),(-.0245,.0052),(0,.0064),(.0205,.0052),(.0215,.0008)):
                for k in(-1,1): j=(i+k*0)%n; aa=A[j]+k*.0045/R[j]; P.append(((R[j]+hh)*np.sin(aa),c[1]-(R[j]+hh)*np.cos(aa),CINT-.002+z))
            b_=len(P)-10; fp+=[(b_+2*t,b_+2*t+1,b_+2*t+3,b_+2*t+2) for t in range(4)]
        s.pp=Preso(np.array(P)); s.app=s.at.Atleta(s.pp.em(S0),s.pp.W,np.zeros(len(P)),S0); o=s.opas=ve.malha('passantes',s.pp.em(S0),np.array(fp)); mods(o,0,.0014,1.); o.data.materials.append(pano('pass_m',hx(L['calca']),.9)); s.obs.append(o)
    def assenta(s,P,w,base,hb,nb):
        """o pescoço da cabeça nasce do pescoço do corpo: mesma largura e profundidade na base, sem degrau. devolve quanto cada ponto anda"""
        z=np.load('/home/claude/corpo2/pose/s2_09.npz'); Mh,Mn=z['cab']@hb@base,z['pesc']@nb@base; em=lambda M_:P@M_[:3,:3].T+M_[:3,3]; q=em(Mh)*(1-w[:,None])+em(Mn)*w[:,None]
        x=S0; B=s.corpo_em(x); g=C.grupo; k=(g('neck','spine','clavicle','uparm')>.55)&(g('head','jaw')<.35)&(B[:,2]>1.40)&(B[:,2]<1.62)&(np.abs(B[:,0])<.16)&(B[:,1]>-.085); B=B[k]
        cx,cy=.0,.008; pol=lambda X:(np.arctan2(X[:,1]-cy,X[:,0]-cx),np.hypot(X[:,0]-cx,X[:,1]-cy)); tb,rb=pol(B); tr=cKDTree(np.c_[np.cos(tb)*.06,np.sin(tb)*.06,B[:,2]])
        m=(w>.02)&(q[:,2]<1.625)&(np.abs(q[:,0])<.11); Q=q[m].copy(); t,r=pol(Q); A=np.linspace(-np.pi,np.pi,72,endpoint=False); zb=np.array([Q[np.abs((t-a+np.pi)%(2*np.pi)-np.pi)<.075][:,2].min() for a in A]); print('beirada crua',np.round(zb[::4],3).tolist())
        for _ in range(3): zb=np.maximum(zb,np.maximum(np.roll(zb,1),np.roll(zb,-1)))
        for _ in range(3): zb=.25*np.roll(zb,1)+.5*zb+.25*np.roll(zb,-1)
        z0=np.interp(t,np.r_[A,np.pi],np.r_[zb,zb[0]]); fim=1.445+.050*(np.sin(t)+1)/2; zt=np.maximum(1.555,z0+.03); Q[:,2]-=np.maximum(0,z0-fim)*np.clip((zt-Q[:,2])/(zt-z0),0,1)**1.25; print('beirada',np.round([zb.min(),zb.max()],3)); d,i=tr.query(np.c_[np.cos(t)*.06,np.sin(t)*.06,Q[:,2]],k=10); p=1/(d+.004)**2; p/=p.sum(1,keepdims=True); se=np.sin(t); alvo=np.minimum((p*rb[i]).sum(1)-.002-.012*ss(1.487,1.455,Q[:,2])*(se<0),np.where(se<0,.074-.018*se,.074-.016*se))
        a=ss(1.588,1.512,Q[:,2])*ss(.02,.6,w[m]); r2=r+(alvo-r)*a; r2*=1+(ENGROSSA-1)*ss(1.592,1.548,Q[:,2])*ss(1.488,1.520,Q[:,2])*ss(.02,.6,w[m]); N=Q.copy(); N[:,0]=cx+r2*np.cos(t); N[:,1]=cy+r2*np.sin(t); qm=q[m]; dl=(N-qm)*(1-ss(-.022,-.060,qm[:,1])*ss(1.522,1.560,qm[:,2]))[:,None]; vz_=cKDTree(qm).query(qm,k=16)[1]
        for _ in range(7): dl=dl[vz_].mean(1)      # sem vinco embaixo do queixo
        D=np.zeros_like(P); D[m]=dl@np.linalg.inv(Mn[:3,:3]).T
        print('pescoço',m.sum(),'raio antes',np.round([r.min(),r.max()],3),'depois',np.round([r2.min(),r2.max()],3)); return D
    def cinto_por_fora(s,X,V,P):
        """o cinto fica sempre por cima do cós e da camisa, mesmo quando a coxa empurra o tecido"""
        Q=X.reshape(-1,8,3); n=len(Q); m=(Q[:,3]+Q[:,4])/2; up=un(Q[:,6]-Q[:,1]); r=un(np.cross(np.roll(m,-2,0)-np.roll(m,2,0),up)); r*=np.sign(np.einsum('ij,ij->i',r,m-m.mean(0)))[:,None]
        T=np.concatenate([P[np.abs(s.pV[:,2]-CINT)<.06],V[(np.abs(s.cV[:,0])<.25)&(np.abs(s.cV[:,2]-CINT)<.10)]]); d,i=cKDTree(m).query(T); D=T-m[i]; h=np.einsum('ij,ij->i',D,r[i]); t=np.einsum('ij,ij->i',D,up[i]); q=(np.abs(t)<.0185)&(np.abs(h)<.03); o=np.zeros(n); np.maximum.at(o,i[q],h[q]+.0022)
        for _ in range(3): o=np.maximum(o,np.maximum(np.roll(o,1),np.roll(o,-1)))
        k=np.ones(9)/9; o=np.convolve(np.r_[o[-4:],o,o[:4]],k,'valid'); o=np.convolve(np.r_[o[-4:],o,o[:4]],k,'valid'); d=o[:,None]*r; return (Q+d[:,None]).reshape(-1,3),d
    def fivela(s,X):
        n=8; a=s.meio; p=X[a+4]*.5+X[a+3]*.5; e=un(X[a+2*n+4]-X[a-2*n+4]); g=un(X[a+6]-X[a+1]); f=un(np.cross(g,e)); f=f if f[1]<0 or True else -f; f=f*np.sign((f@(p-X[:, :].mean(0)))); return p+s.qf[:,:1]*e+s.qf[:,2:]*g+(s.qf[:,1:2]+.0004)*f
    def sapatos(s,c,L):
        """do boneco antigo ficam só os sapatos"""
        import bmesh; ob=c.me; me=ob.data; n=len(me.vertices); V=np.empty(n*3); me.vertices.foreach_get('co',V); V=V.reshape(-1,3)@np.array(ob.matrix_world)[:3,:3].T+np.array(ob.matrix_world)[:3,3]
        uv=np.empty(len(me.loops)*2); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)%1; vi=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',vi); U=np.zeros((n,2)); U[vi]=uv; x_,y_=U[:,0],1-U[:,1]; xm=np.minimum(x_,1-x_); pe=((y_>.695)&(xm<.302)&(xm>.225))|((y_>.862)&(xm<.32+(y_-.862)*.95)&(xm>.16)); fica=pe&(V[:,2]<.20)
        bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[f for f in bm.faces if not (f.material_index==0 and all(fica[v.index] for v in f.verts))],context='FACES'); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS'); bm.to_mesh(me); bm.free(); s.me=ob
        q=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',q); mw=np.array(ob.matrix_world); q=q.reshape(-1,3)@mw[:3,:3].T+mw[:3,3]
        alt=q[:,2]-q[:,2].min(); top=alt.max(); tp=q[alt>top-.012][:,:2]; c0=tp.mean(0); ex=np.linalg.svd(tp-c0,full_matrices=False)[2][0]
        for sg in(1,-1):      # a boca do sapato fica por dentro da barra da calça
            m=((q[:,:2]-c0)@ex)*sg>0; w=ss(top-.034,top-.004,alt)*m; ce=q[m&(alt>top-.012)].mean(0); q[:,:2]=q[:,:2]+(ce[:2]-q[:,:2])*(.36*w)[:,None]
        me.vertices.foreach_set('co',((q-mw[:3,3])@np.linalg.inv(mw[:3,:3]).T).ravel().astype(np.float32)); me.update(); print('sapato',len(me.vertices))
    def quadro(s,nome):
        k=nome[0]+'_'+nome[-2:] if '_' in nome else nome; k='s_09' if k[0] in 've' else k; x=C.O[k[0]+'2'+k[1:]]; ml=mao_livre(k); ml=max(ml,.42) if s.fase<2 else ml; ex=desloca(x); V=s.manga_enrolada(s.peca(s.L['camisa'],k),x) if s.enrol else s.peca(s.L['camisa'],k); G_=s.pg.em(x); Bd=s.corpo_em(x,ml); V=s.go.costura(s.camisa_em(V,x,ml,Bd),s.go.linha(G_),(Bd[s.tr],normais(Bd,M.F)[s.tr])); V=s.passa(V); N=normais(V,s.cF); P=s.peca('calca',k); P=P if k[0] not in 'tcgh' else (lambda A,w:A*(1-w)+P*w)(np.load(Q_+'calca/s_09.npy').astype(float),ss(.80,.96,s.pV[:,2])[:,None]); P=P+s.ap_(x); s.pulso=C.corpo(x)[1][J['r_wrist']]-ml*ex; poe(s.camisa,V); poe(s.calca,P); [o_.data.attributes['dobra'].data.foreach_set('value',vz_(X_,n_).astype(np.float32)) for o_,vz_,X_,n_ in((s.camisa,s.vz,V,N),(s.calca,s.vp,P,normais(P,s.pF)))]; B_=C.corpo(x)[0]; poe(s.opele,Bd[s.pi]+s.teeo[0]); poe(s.omeia,(B_-normais(B_,M.F)*.008)[s.im]); poe(s.ogola,G_); poe(s.ovista,s.lv.em(V,N)[0]); poe(s.obot,s.botoes(V,N)); poe(s.opunho,s.punho_em(x,ex,ml))
        if not s.solta: X,d=s.cinto_por_fora(s.pc.em(x)+s.apc(x),V,P); poe(s.ocinto,X); poe(s.ofiv,s.fivela(X)); Y=(s.pp.em(x)+s.app(x)).reshape(len(s.ipas),-1,3); poe(s.opas,(Y+d[s.ipas][:,None]).reshape(-1,3))
        for o in s.obs: o.hide_render=False
        if __import__('os').environ.get('DIAGP'):
            bpy.context.view_layer.update(); R={}
            for o in list(bpy.data.objects):
                if o.type=='MESH' and not o.hide_render and (o in s.obs or o.name.startswith('cabeca')): q=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',q); mw=np.array(o.matrix_world); R[o.name.replace('.','_')]=q.reshape(-1,3)@mw[:3,:3].T+mw[:3,3]
            np.savez(__import__('os').environ['DIAGP']+f'/{nome}.npz',**R)
        import os; f=f'/home/claude/corpo2/sapato{s.fase}.npz'
        if k=='s_09' and hasattr(s,'me') and not os.path.exists(f): e=s.me.evaluated_get(bpy.context.evaluated_depsgraph_get()); a=np.empty(len(e.data.vertices)*3); e.data.vertices.foreach_get('co',a); W=np.array(e.matrix_world); np.savez(f,V=a.reshape(-1,3)@W[:3,:3].T+W[:3,3],F=np.array([tuple(p.vertices)[:3] for p in e.data.polygons]+[(p.vertices[0],p.vertices[2],p.vertices[3]) for p in e.data.polygons if len(p.vertices)==4]))
