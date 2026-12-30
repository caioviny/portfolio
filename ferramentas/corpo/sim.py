"""Simula o tecido: uso sim.py peca sequencia"""
import sys; sys.path.insert(0,'/home/claude/corpo2'); import corpo as C, mhr_np as M, numpy as np, bpy, time, os; from scipy.spatial import cKDTree
import ve; J=M.J; D='/home/claude/corpo2/'; ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1)); CINT=.985; SOBRA=float(os.environ.get('SOBRA','.10')); BARRA=float(os.environ.get('BARRA','.024')); PB=float(os.environ.get('PB','.22')); PM=float(os.environ.get('PM','.10'))
X0=C.costura(); V0,T0,_=C.corpo(X0)
def junta(x): T,Q,S,_=M.fk(x); return T,Q*S[:,None,None]
_T0,_Q0=junta(X0); _I0=np.linalg.inv(_Q0)
iZ=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1)*100
class Preso:
    """pontos da roupa que acompanham a pele"""
    def __init__(s,P,k=6):
        d,i=cKDTree(V0).query(P,k=k); w=1/(d+.004)**2; w/=w.sum(1,keepdims=True); s.W=(w[...,None]*C.W[i]).sum(1); s.P=iZ(P); s.js=np.where(s.W.max(0)>1e-3)[0]
    def em(s,x,P=None):
        P=s.P if P is None else iZ(P); T,Q=junta(x); o=np.zeros_like(P)
        for j in s.js: A=Q[j]@_I0[j]; o+=s.W[:,j,None]*((P-_T0[j])@A.T+T[j])
        return M.Z(o)
def mole(nome,V,F,G,pinos,tens,comp,bend,massa,ar,dist,auto,qual):
    o=ve.malha(nome,V,F); g=o.vertex_groups.new(name='pino'); 
    for i in np.where(pinos>1e-3)[0]: g.add([int(i)],float(pinos[i]),'REPLACE')
    m=o.modifiers.new('cache','MESH_CACHE'); m.cache_format='PC2'; m.filepath=G; m.frame_start=1; m.interpolation='LINEAR'
    m=o.modifiers.new('tecido','CLOTH'); s=m.settings; s.quality=qual; s.mass=massa; s.air_damping=ar; s.bending_model='ANGULAR'; s.tension_stiffness=tens; s.compression_stiffness=comp; s.shear_stiffness=tens*.4; s.bending_stiffness=bend; s.tension_damping=s.compression_damping=5; s.shear_damping=5; s.bending_damping=.5; s.vertex_group_mass='pino'; s.pin_stiffness=50.
    c=m.collision_settings; c.use_collision=True; c.distance_min=dist; c.collision_quality=4; c.use_self_collision=auto; c.self_distance_min=.003; c.self_friction=5; m.point_cache.frame_start=1; m.point_cache.frame_end=5000; return o,m
def duro(nome,V,F,G,esp=.002,atr=float(os.environ.get('ATR','.6'))):
    o=ve.malha(nome,V,F); m=o.modifiers.new('cache','MESH_CACHE'); m.cache_format='PC2'; m.filepath=G; m.frame_start=1; m.interpolation='LINEAR'; o.modifiers.new('col','COLLISION'); o.collision.thickness_outer=esp; o.collision.thickness_inner=.02; o.collision.cloth_friction=atr; o.collision.damping=.8; return o
def contorno(sd,h0,h1,folga):
    """contorno da pele do antebraço entre duas alturas (a partir do pulso), liso e com folga"""
    a_,b_=T0[J[f'{sd}_lowarm']],T0[J[f'{sd}_wrist']]; u=(b_-a_)/np.linalg.norm(b_-a_); e1=np.cross(u,[0,1.,0]); e1/=np.linalg.norm(e1); e2=np.cross(u,e1); g=C.grupo(f'{sd}_wrist',f'{sd}_lowarm')>.5; D=V0[g]-b_; h=D@u; m=(h>h0)&(h<h1); Q=np.stack([D[m]@e1,D[m]@e2],1); c=(Q.min(0)+Q.max(0))/2; q=Q-c; th=np.arctan2(q[:,1],q[:,0]); r=np.linalg.norm(q,axis=1)
    A=np.linspace(-np.pi,np.pi,48,endpoint=False); R=np.array([r[np.abs((th-t+np.pi)%(2*np.pi)-np.pi)<.22].max() for t in A])
    for _ in range(8): R=np.maximum(R,(np.roll(R,1)+np.roll(R,-1))/2)*.5+(np.roll(R,1)+np.roll(R,-1))*.25
    return b_,u,e1,e2,c,A,R+folga
def no_tubo(K,al,t,mais=0.): b_,u,e1,e2,c,A,R=K; rr=np.interp(t,np.r_[A,np.pi],np.r_[R,R[0]])+mais; return b_+np.outer(al,u)+np.outer(c[0]+rr*np.cos(t),e1)+np.outer(c[1]+rr*np.sin(t),e2)
FIM={'camisa':(-.060,.006),'camisa_solta':(-.290,-.236)}      # onde fica o punho: no pulso, ou a manga dobrada logo abaixo do cotovelo
def tubo(sd,P,al2,peca): K=contorno(sd,*FIM[peca],.0030 if peca=='camisa' else .0060); b_,u,e1,e2,c,_,_=K; d=P-b_; return no_tubo(K,al2,np.arctan2(d@e2-c[1],d@e1-c[0]))
def desliza(sd,x): u=T0[J[f'{sd}_lowarm']]-T0[J[f'{sd}_wrist']]; return u/np.linalg.norm(u)*.030*ss(.5,2.1,abs(x[M.P[f'{sd}_elbow_bend']]))
OSSO={'camisa':'lowarm_twist3_proc','camisa_solta':'lowarm_twist1_proc'}
def roda(peca,X,sub=None,grava=None,outros=(),folga=1.,**kw):
    """X: parâmetros por quadro de simulação (o primeiro é a pose de costura). devolve vértices nos quadros pedidos"""
    z=np.load(D+peca+'.npz'); V,F=z['V'],z['F']; n=len(X); ve.limpa(); s=bpy.context.scene; s.render.fps=30; s.frame_start=1; s.frame_end=n+1
    corpo=np.array([C.corpo(x)[0] for x in X]); C.pc2(f'/tmp/corpo_{peca}.pc2',corpo)
    pin=np.zeros(len(V)); rig=np.zeros(len(V)); Pl=V.copy(); w0=V[:,2]
    if peca!='calca':
        L=[z[k] for k in z.files if k[0]=='L']; gola=max((l for l in L if V[l][:,2].mean()>1.42),key=len); dg=cKDTree(V[gola]).query(V)[0]; pin=np.maximum(pin,ss(.022,.006,dg))
        if peca=='camisa':
            tr_=np.abs(V[:,0])<.3; pin=np.maximum(pin,tr_*ss(CINT+.004,CINT-.012,w0)); 
            for sd in(1,-1):
                l=min((l for l in L if len(l)>20 and V[l][:,0].mean()*sd>.3),key=lambda l:0); dp=cKDTree(V[l]).query(V)[0]; q=ss(.064,.054,dp); pin=np.maximum(pin,q); rig=np.maximum(rig,q); a_,b_=T0[J['l_lowarm' if sd>0 else 'r_lowarm']],T0[J['l_wrist' if sd>0 else 'r_wrist']]; u=(b_-a_)/np.linalg.norm(b_-a_)
                # punho abotoado: tubo justo no pulso, e a sobra da manga acumula acima dele
                i=q>0; al=(V[i]-b_)@u; fim=((V[l]-b_)@u).mean(); Pl[i]=tubo('l' if sd>0 else 'r',V[i],al-fim+.002,peca)
            Pl[:,2]+=.026*tr_*ss(CINT+.004,CINT-.012,w0)
        else:
            for sd in(1,-1):
                l=next(l for l in L if len(l)>20 and V[l][:,0].mean()*sd>.2); dp=cKDTree(V[l]).query(V)[0]; q=ss(.050,.040,dp); pin=np.maximum(pin,q); rig=np.maximum(rig,q); a_,b_=T0[J['l_lowarm' if sd>0 else 'r_lowarm']],T0[J['l_wrist' if sd>0 else 'r_wrist']]; u=(b_-a_)/np.linalg.norm(b_-a_); i=q>0; al=(V[i]-b_)@u; fim=((V[l]-b_)@u).mean(); Pl[i]=tubo('l' if sd>0 else 'r',V[i],al-fim-.240,peca)
    if peca!='calca':
        # a manga segue o braço de leve: não atravessa o cotovelo quando ele dobra
        for sd in 'lr': a_,b_,c_=T0[J[f'{sd}_uparm']],T0[J[f'{sd}_lowarm']],T0[J[f'{sd}_wrist']]; u=(c_-a_)/np.linalg.norm(c_-a_); lado=V[:,0]*(1 if sd=='l' else -1)>.18; t=(V-a_)@u; e=(b_-a_)@u; pin=np.maximum(pin,lado*(PM*ss(.08,.16,t)+PM*np.exp(-((t-e)/.09)**2)))
    else:
        # a barra acompanha a canela de leve: não sobe nem enrosca no sapato andando
        zb=np.minimum(cKDTree(V[z['L1']]).query(V)[0],cKDTree(V[z['L2']]).query(V)[0]); pin=np.maximum(ss(CINT-.024,CINT-.010,w0),PB*ss(.42,.02,zb)**1.5)
    if peca=='camisa_solta': pin=np.maximum(pin,(np.abs(V[:,0])<.26)*PF*ss(1.12,.97,w0))      # a fralda acompanha o quadril de leve: não sobe nem vira
    k=pin>1e-3; pr=Preso(V[k])
    if peca!='calca':
        for sd in 'lr':      # punho rígido no antebraço: não torce com a mão
            m_=(rig[k]>0)&(V[k][:,0]*(1 if sd=='l' else -1)>0); pr.W[m_]=0; pr.W[m_,J[f'{sd}_{OSSO[peca]}']]=1
        pr.js=np.where(pr.W.max(0)>1e-3)[0]
    G=np.repeat(V[None].astype(np.float32),n,0); 
    PUNHO.clear(); PUNHO.update(k=np.where(k)[0],rig=rig[k],g=1-(ss(.022,.006,dg) if peca!='calca' else 0*pin))
    for i,x in enumerate(X):
        r=ss(0,20,i); alvo=V[k]*(1-r)+Pl[k]*r
        if peca=='camisa':
            for sd in 'lr': m_=(rig[k]>0)&(V[k][:,0]*(1 if sd=='l' else -1)>0); alvo[m_]+=desliza(sd,x)*rig[k][m_,None]
        G[i][k]=pr.em(x,alvo)
        if grava is None or i in grava: PUNHO[i]=G[i][k].copy()
    C.pc2(f'/tmp/pino_{peca}.pc2',G); del G
    par=dict(tens=20,comp=16,bend=3. if peca!='calca' else 4.,massa=.13 if peca!='calca' else .2,ar=2.,dist=.003,auto=False,qual=7); par.update(kw)
    pe=C.grupo('foot','ball','talocrural','subtalar','transversetarsal'); Fk=M.F[(pe[M.F]<.35).all(1)]; co=duro('corpo',V0,F=Fk,G=f'/tmp/corpo_{peca}.pc2')
    if peca=='calca' and os.path.exists(D+'sapato1.npz'):
        from veste_mhr import Preso2
        zs=np.load(D+'sapato1.npz'); ps=Preso2(zs['V']); C.pc2('/tmp/sapato.pc2',np.array([ps.em(x) for x in X])); duro('sapato',zs['V'],zs['F'],'/tmp/sapato.pc2',.002)
    [duro(f'o{i}',v,f,g,.001) for i,(v,f,g) in enumerate(outros)]; o,m=mole('pano',V,F,f'/tmp/pino_{peca}.pc2',pin,**par)
    if peca!='calca':
        aw=np.zeros(len(V)); 
        for sd in 'lr': a_,b_,c_=T0[J[f'{sd}_uparm']],T0[J[f'{sd}_lowarm']],T0[J[f'{sd}_wrist']]; u=(c_-a_)/np.linalg.norm(c_-a_); lado=V[:,0]*(1 if sd=='l' else -1)>.18; aw=np.maximum(aw,lado*ss(.06,.14,(V-a_)@u))
        g=o.vertex_groups.new(name='sobra'); aw*=(1-rig); [g.add([int(i)],float(aw[i]),'REPLACE') for i in np.where(aw>.01)[0]]; m.settings.vertex_group_shrink='sobra'; m.settings.shrink_min=0.; m.settings.shrink_max=-(SOBRA if peca=='camisa' else .025)
    sai={}; t=time.time(); q=np.empty(len(V)*3)
    for f in range(1,n+1):
        s.frame_set(f); e=o.evaluated_get(bpy.context.evaluated_depsgraph_get())
        if grava is None or f-1 in grava: e.data.vertices.foreach_get('co',q); sai[f-1]=q.reshape(-1,3).astype(np.float32).copy()
        if f%20==0: print(peca,f,n,round(time.time()-t),flush=True)
    return sai,F
PUNHO={}
def punho(V,i):
    k,r=PUNHO['k'],PUNHO['rig']; V=V.copy(); V[k]=V[k]*(1-r[:,None])+PUNHO[i]*r[:,None]; return V
def rampa(a,b,n): return [a*(1-u)+b*u for u in ss(0,1,(np.arange(n)+1)/n)]
class Acaba:
    """tira a ondinha miúda da malha e garante a folga do corpo"""
    def __init__(s,F,n,fixo,it=6):
        from scipy.sparse import coo_matrix; e=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]; A=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); A.data[:]=1; d=np.asarray(A.sum(1)).ravel(); from scipy.sparse import diags; s.A=diags(1/np.maximum(d,1))@A; u,c=np.unique(np.sort(e,1),axis=0,return_counts=True); s.b=np.zeros(n,bool); s.b[u[c==1].ravel()]=True; s.k=(1-fixo)*~s.b; s.it=it
    def __call__(s,V,corpo=None,folga=.003):
        V=V.astype(float).copy()
        for _ in range(s.it): V+=(s.A@V-V)*(.55*s.k[:,None])
        if corpo is not None:
            B,N=corpo; d,i=cKDTree(B).query(V,k=3,workers=2); w=1/(d+1e-4)**2; w/=w.sum(1,keepdims=True); h=(w*((V[:,None]-B[i])*N[i]).sum(-1)).sum(1); n=(w[...,None]*N[i]).sum(1); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9); q=(d[:,0]<.07)&(h<folga)&(h>-.06); V[q]+=n[q]*(folga-h[q])[:,None]
        return V
if __name__=='__main__' and sys.argv[1]!='tudo':
    S=C.O['s2_09']; X=[X0]+rampa(X0,S,24)+[S]*30; KW=eval('dict('+(sys.argv[2] if len(sys.argv)>2 else '')+')')
    for p in sys.argv[1].split(','):
        r,F=roda(p,X,grava={len(X)-1,12},**KW); np.savez(f'/tmp/sim_{p}.npz',V=r[len(X)-1],V12=r[12],F=F)

_CZ={}
def liso(ac,d,n):
    for _ in range(n): d=ac.A@d
    return d
def ajusta_manga(ac,W,B,peca):
    """manga social: acompanha o braço, sem ficar bufante (guarda as dobras, tira o volume)"""
    if 'bm' not in _CZ: _CZ['bm']=C.grupo('uparm','lowarm','wrist')>.5
    z=_CZ.setdefault('z'+peca,None) if _CZ.get('z'+peca) is not None else _CZ.__setitem__('z'+peca,np.load(D+peca+'.npz')['V']) or _CZ['z'+peca]
    if 'wm'+peca not in _CZ:
        w=np.zeros(len(z))
        for sd in 'lr': a_,c_=T0[J[f'{sd}_uparm']],T0[J[f'{sd}_wrist']]; u=(c_-a_)/np.linalg.norm(c_-a_); lado=z[:,0]*(1 if sd=='l' else -1)>.19; w=np.maximum(w,lado*ss(.05,.17,(z-a_)@u))
        _CZ['wm'+peca]=liso(ac,w,6)*(w>0)
    if 'wo'+peca not in _CZ:      # na cabeça da manga a dobra não belisca
        g=np.zeros(len(z))
        for sd in 'lr': a_,c_=T0[J[f'{sd}_uparm']],T0[J[f'{sd}_wrist']]; u=(c_-a_)/np.linalg.norm(c_-a_); t=(z-a_)@u; g=np.maximum(g,(z[:,0]*(1 if sd=='l' else -1)>.14)*np.exp(-((t-.07)/.075)**4))
        _CZ['wo'+peca]=liso(ac,g,8); g=np.zeros(len(z))
        for sd in 'lr': a_,e_,c_=T0[J[f'{sd}_uparm']],T0[J[f'{sd}_lowarm']],T0[J[f'{sd}_wrist']]; u=(c_-a_)/np.linalg.norm(c_-a_); t=(z-e_)@u; g=np.maximum(g,(z[:,0]*(1 if sd=='l' else -1)>.14)*np.exp(-(t/.075)**4))
        _CZ['wc'+peca]=liso(ac,g,8)
    W=W+(liso(ac,W,10)-W)*(.6*_CZ['wc'+peca])[:,None]
    g=_CZ['wo'+peca]; W=W+(liso(ac,W,28)-W)*(.8*g)[:,None]
    w=_CZ['wm'+peca]; q=np.where(w>.01)[0]; Q=B[_CZ['bm']]; d,j=cKDTree(Q).query(W[q],k=10,workers=2); p=1/(d+.004)**2; p/=p.sum(1,keepdims=True); c=(p[...,None]*Q[j]).sum(1); v=W[q]-c; l=np.linalg.norm(v,axis=1); o=np.zeros_like(W); o[q]=-v/np.maximum(l,1e-6)[:,None]*(np.maximum(0,l-.0075)*(1-MANGA)*w[q])[:,None]
    return W+liso(ac,o,14)
def corte_reto(ac,cru,x):
    """calça social de corte reto: medida em pé, da coxa à barra em linha reta; devolve quanto cada ponto se afasta, na pose de costura"""
    from roupa_n import normais; z=np.load(D+'calca.npz'); V0c=z['V']; B,T=C.corpo(x)[:2]; W=ac(cru,(B,normais(B,M.F))); O=np.zeros_like(W); pr=Preso(V0c); Tj,Q=junta(x)
    for sd,sg in(('l',1),('r',-1)):
        m=(V0c[:,0]*sg>0)&(V0c[:,2]<.86); hp,kn,an=[T[J[f'{sd}_{k}']] for k in('upleg','lowleg','foot')]; Z=W[m][:,2]; zt,zb=.845,.075; cx=lambda h,k:np.interp(h,[an[2],kn[2],hp[2]],[an[k],kn[k],hp[k]]); ce=np.stack([cx(Z,0),cx(Z,1)],1); D_=W[m][:,:2]-ce; th=np.arctan2(D_[:,1],D_[:,0]); r=np.hypot(*D_.T)
        zs=np.linspace(zb,zt,46); ts=np.linspace(-np.pi,np.pi,40,endpoint=False); t=cKDTree(np.c_[np.cos(th)*.06,np.sin(th)*.06,Z]); g=np.array([[ (lambda d,j:((1/(d+.002)**2)*r[j]).sum()/(1/(d+.002)**2).sum())(*t.query([np.cos(a)*.06,np.sin(a)*.06,h],k=10)) for h in zs] for a in ts]); P=np.stack([np.interp(zs,[an[2],kn[2],hp[2]],[an[k],kn[k],hp[k]])[None]+g*f(ts)[:,None] for k,f in((0,np.cos),(1,np.sin))],-1)
        bl=C.grupo('upleg','lowleg','foot')>.5; Bq=B[bl&(B[:,0]*sg>-.02)]; Bq=Bq[np.abs(Bq[:,0]-cx(Bq[:,2],0))<.14]; db=Bq[:,:2]-np.stack([cx(Bq[:,2],0),cx(Bq[:,2],1)],1); tb=np.arctan2(db[:,1],db[:,0]); rb=np.hypot(*db.T); kb=cKDTree(np.c_[np.cos(tb)*.06,np.sin(tb)*.06,Bq[:,2]]); gb=np.array([[rb[kb.query([np.cos(a)*.06,np.sin(a)*.06,h],k=6)[1]].mean() for h in zs] for a in ts])
        u=(zs-zb)/(zt-zb); R0=P[:,:3].mean(1); R1=P[:,-3:].mean(1); dn=np.clip(-np.cos(ts)*sg,0,1)**.7; R1[:,0]=R1[:,0]*(1-dn)+sg*.006*dn; R1=R1*(1-(1-ESBELTO)*(1-dn))[:,None]; alvo=R0[:,None]*(1-u)[None,:,None]+R1[:,None]*u[None,:,None]; dd=alvo-P      # reta da coxa à barra
        rn=np.stack([np.cos(ts),np.sin(ts)],1)[:,None]; novo=((P+dd-(P-g[...,None]*rn))*rn).sum(-1); novo=np.maximum(novo,gb+.007); de=novo-g; de*=(ss(zt+.02,zt-.03,zs)[None]*dn[:,None]+ss(zt-.03,zt-.13,zs)[None]*(1-dn[:,None]))*ss(zb-.01,zb+.05,zs)[None]
        for _ in range(3): de=.25*np.roll(de,1,0)+.5*de+.25*np.roll(de,-1,0); de[:,1:-1]=.25*de[:,:-2]+.5*de[:,1:-1]+.25*de[:,2:]
        from scipy.ndimage import map_coordinates; o=map_coordinates(np.r_[de,de[:1]],[(th+np.pi)/(2*np.pi)*40,np.clip((Z-zb)/(zt-zb),0,1)*45],order=1); o*=ss(zt+.03,zt,Z)*ss(zb-.03,zb+.02,Z); O[m]=np.c_[np.cos(th)*o,np.sin(th)*o,0*o]; print('corte',sd,'mm',np.round([o.min()*1000,o.max()*1000],1))
    O=liso(ac,O,10); oc=iZ(O); r=np.zeros_like(oc)       # de volta para a pose de costura
    A=sum(pr.W[:,j,None,None]*(Q[j]@_I0[j])[None] for j in pr.js); return np.einsum('nij,ni->nj',A,oc),pr
def aplica(de,pr,x): Tj,Q=junta(x); A=sum(pr.W[:,j,None,None]*(Q[j]@_I0[j])[None] for j in pr.js); return M.Z(np.einsum('nij,nj->ni',A,de))
PF=float(os.environ.get('PF','.09')); ESBELTO=float(os.environ.get('ESBELTO','.93')); MANGA=float(os.environ.get('MANGA','.42'))
def prepara_calca(ac,cru,x):
    _CZ['corte']=corte_reto(ac,cru,x); V=np.load(D+'calca.npz')['V']; _CZ['virilha']=.75*np.exp(-((V[:,0]/.075)**2+((V[:,2]-.86)/.075)**2)**2)*(V[:,1]<V[:,1].mean()+.02)
def termina(p,ac,V,x,i):
    from roupa_n import normais; B=C.corpo(x)[0]; W=ac(V,(B,normais(B,M.F)))
    if p=='calca':
        de,pr=_CZ['corte']; W=W+aplica(de,pr,x); m_=_CZ['virilha']; W=W+(liso(ac,W,25)-W)*m_[:,None]; W=ac(W,(B,normais(B,M.F)),.004)
    if p!='calca':
        W=ajusta_manga(ac,W,B,p); W=punho(W,i); N=normais(B,M.F); t=cKDTree(B); liv=np.ones(len(W)); liv[PUNHO['k']]=1-PUNHO['rig']; liv=liv*(PUNHO['g'])
        for v_ in range(3):      # nenhum ponto da manga fica por dentro do braço
            d,j=t.query(W,k=4,workers=2); w=1/(d+1e-3)**2; w/=w.sum(1,keepdims=True); h=(w*((W[:,None]-B[j])*N[j]).sum(-1)).sum(1); n=(w[...,None]*N[j]).sum(1); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9); q=(d[:,0]<.07)&(h<.0035)&(h>-.06); W[q]+=n[q]*((.0035-h[q])*liv[q])[:,None]
            if v_<2: m_=np.zeros(len(W)); m_[q]=1; m_=ac.A@(ac.A@m_); W+=(ac.A@W-W)*(.5*np.clip(m_*2,0,1)*liv*~ac.b)[:,None]
        return W
    if 'd' not in _CZ:
        from veste_mhr import Preso2; z=np.load(D+'calca.npz'); V_=z['V']; _CZ['d']=[cKDTree(V_[z[l]]).query(V_)[0] for l in('L1','L2')]; _CZ['s']=[1 if V_[z[l]][:,0].mean()>0 else -1 for l in('L1','L2')]; zs=np.load(D+'sapato1.npz'); _CZ['ps']=Preso2(zs['V']); _CZ['F']=zs['F']
    T=C.corpo(x)[1]
    for d,sg in zip(_CZ['d'],_CZ['s']):
        sd='l' if sg>0 else 'r'; pe=T[J[f'{sd}_foot']]; u=pe-T[J[f'{sd}_lowleg']]; u/=np.linalg.norm(u); fr=T[J[f'{sd}_ball']]-pe; fr-=u*(fr@u); fr/=np.linalg.norm(fr); D_=W-pe; D_=D_-np.outer(D_@u,u); f=np.clip(D_@fr/.062,-1,1); k_=ss(.16,0,d); W+=np.outer(BARRA*k_**1.3*(1-.62*(f+1)/2),u); lado_=np.cross(u,fr); W-=np.outer(D_@lado_*.07*k_,lado_)      # barra em corte reto, levemente inclinado, sem abrir
    return W
def roteiro(peca='camisa'):
    """todas as cenas numa linha do tempo só, e o quadro de cada nome"""
    S=C.O['s2_09']; X=[X0]+rampa(X0,S,24)+[S]*36; N={'s_09':len(X)-1}; g=lambda n:C.O[n[0]+'2'+n[1:]]
    def vai(n,k,guarda=True):
        X.extend(rampa_l(X[-1],g(n),k)); 
        if guarda: N[n]=len(X)-1
    def volta(k=22,p=10): X.extend(rampa(X[-1],S,k)); X.extend([S]*p)
    [vai(f't_{i:02d}',4) for i in range(28)]; volta(); [[vai(f'c_{i:02d}',4) for i in range(21)],volta(26)] if peca!='camisa_solta' else 0; [vai(f'g_{i:02d}',5) for i in range(10)]; volta(26); [vai(f'a_{i:02d}',3) for i in range(10)]
    for v in range(3): [vai(f'w_{i:02d}' if v==2 else f'x_{i:02d}' if v==1 else f'w_{i:02d}',2,v>0) if v!=1 else (X.extend(rampa_l(X[-1],g(f'w_{i:02d}'),2)),N.__setitem__(f'x_{i:02d}',len(X)-1)) for i in range(28)]
    [vai(f's_{i:02d}',3) for i in range(9)]; volta(6,14); [vai(f'y_{i:02d}',3) for i in range(10)]; X.extend(rampa(X[-1],g('z_00'),12)); N['z_00']=len(X)-1; [vai(f'z_{i:02d}',3) for i in range(1,10)]
    if peca!='camisa_solta': volta(10,10); [vai(f'h_{i:02d}',5) for i in range(22)]
    return X,N
def ac_desl(X,N,de,para,V):
    """quanto a peça parada andaria se só acompanhasse a pele de uma pose à outra"""
    from veste_mhr import Preso2; return V-Preso2(V,X[N[de]]).em(X[N[para]])
def rampa_l(a,b,n): return [a*(1-u)+b*u for u in (np.arange(n)+1)/n]
if __name__=='__main__' and sys.argv[1]=='tudo':
    from roupa_n import normais
    import pickle
    for p in sys.argv[2].split(','):
        X,N=roteiro(p); print('quadros',len(X),flush=True); inv={}; [inv.setdefault(i,[]).append(k) for k,i in N.items()]
        outros=()
        if p=='camisa_solta': 
            zc=np.load(D+'calca.npz'); nc=len(zc['V']); A_=roteiro('camisa')[0]; i0=next(k for k in range(len(X)) if np.abs(A_[k]-X[k]).max()>1e-9); pul=next(q for q in range(300) if np.abs(A_[i0+q]-X[i0]).max()<1e-9 and np.abs(A_[i0+q+40]-X[i0+40]).max()<1e-9)
            tc=np.memmap('/home/claude/corpo2/calca_tudo.pc2','<f4','r',32,(len(A_),nc,3)); C.pc2('/tmp/calca_solta.pc2',tc[np.r_[:i0,i0+pul:pul+len(X)]]); outros=((zc['V'],zc['F'],'/tmp/calca_solta.pc2'),)
        cru=f'/home/claude/corpo2/cru_{p}.pkl'
        if len(sys.argv)>3: r,F,PU=pickle.load(open(cru,'rb')); PUNHO.update(PU)      # só refaz o acabamento
        else: r,F=roda(p,X,grava=None if p=='calca' else set(inv),outros=outros); pickle.dump(({i:r[i] for i in inv},F,{k:v for k,v in PUNHO.items() if not isinstance(k,int) or k in inv}),open(cru,'wb'))
        if p=='calca' and len(sys.argv)<4: C.pc2('/home/claude/corpo2/calca_tudo.pc2',np.array([r[i] for i in range(len(X))]))
        nv=len(next(iter(r.values()))); ac=Acaba(F,nv,np.zeros(nv),1 if p!='calca' else 2); O={}
        if p=='calca': prepara_calca(ac,r[N['s_09']],X[N['s_09']])
        so=sys.argv[4].split(',') if len(sys.argv)>4 else None
        for k,i in N.items():
            if so is None or k in so: O[k]=termina(p,ac,r[i],X[i],i)
        if so: [np.save(f'{D}quadros/{p}/{k}.npy',v.astype(np.float32)) for k,v in O.items()]; continue
        for j,w in((23,.12),(24,.3),(25,.5),(26,.72),(27,.92)): O[f'w_{j}']=O[f'w_{j}']*(1-w)+O[f'x_{j}']*w      # o ciclo da caminhada fecha
        for j,w in((6,.2),(7,.5),(8,.8)): O[f's_{j:02d}']=O[f's_{j:02d}']*(1-w)+(O['s_09']-ac_desl(X,N,'s_09',f's_{j:02d}',O['s_09']))*w
        for j,w in((7,.2),(8,.5),(9,.8)): O[f'z_{j:02d}']=O[f'z_{j:02d}']*(1-w)+(O['s_09']-ac_desl(X,N,'s_09',f'z_{j:02d}',O['s_09']))*w
        for k,v in O.items():
            if k[0]!='x': np.save(f'{D}quadros/{p}/{k}.npy',v.astype(np.float32))
        print('PRONTO',p,flush=True)
