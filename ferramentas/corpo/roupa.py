"""Costura as peças em volta do corpo: superfície folgada por fatia, cortada em gola, punho e barra, com malha uniforme para o tecido."""
import sys; sys.path.insert(0,'/home/claude/corpo2'); import corpo as C, mhr_np as M, numpy as np; from scipy.spatial import cKDTree, ConvexHull; from scipy import ndimage as nd
from skimage.measure import marching_cubes; from skimage.draw import polygon2mask
import pyvista as pv, pyacvd
H=.004; ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1)); J=M.J
V0,T0,_=C.corpo(C.costura()); F=M.F
def normais(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); o=np.zeros_like(V); [np.add.at(o,F[:,i],n) for i in range(3)]; return o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-12)
class Campo:
    """distância com sinal de uma parte do corpo numa grade"""
    def __init__(s,lo,hi):
        s.lo=np.array(lo); s.n=np.ceil((np.array(hi)-s.lo)/H).astype(int); g=[s.lo[i]+H*np.arange(s.n[i]) for i in range(3)]; s.g=g; s.X,s.Y,s.Z=np.meshgrid(*g,indexing='ij')
        N=normais(V0,F); c=V0[F].mean(1); n=np.cross(V0[F[:,1]]-V0[F[:,0]],V0[F[:,2]]-V0[F[:,0]]); P=np.r_[V0,c]; Nn=np.r_[N,n/np.linalg.norm(n,axis=1,keepdims=True)]; t=cKDTree(P); Q=np.stack([s.X,s.Y,s.Z],-1).reshape(-1,3); d,i=t.query(Q,k=6,workers=2,distance_upper_bound=.03)
        ok=np.isfinite(d[:,0]); i=np.where(np.isfinite(d),i,0); w=np.where(np.isfinite(d),1/(d+1e-4)**2,0); f=(w*((Q[:,None]-P[i])*Nn[i]).sum(-1)).sum(1)/np.maximum(w.sum(1),1e-12); inn=np.zeros(len(Q),bool); inn[ok]=f[ok]<0; inn=inn.reshape(s.X.shape); s.dentro=nd.binary_fill_holes(inn)
        _,j=cKDTree(V0).query(Q,workers=2); s.j=j.reshape(s.X.shape).astype(np.int32)
def dist(m): return ((nd.distance_transform_edt(~m)-nd.distance_transform_edt(m))*H).astype(np.float32)
def casca(m,n,eixo=2):
    """fecha cada fatia horizontal com o contorno convexo"""
    o=m.copy()
    for k in range(m.shape[2]):
        p=np.argwhere(m[:,:,k])
        if len(p)>8 and np.ptp(p[:,0])>2 and np.ptp(p[:,1])>2: h=p[ConvexHull(p).vertices]; o[:,:,k]|=polygon2mask(m.shape[:2],h)
    return o
smin=lambda a,b,k:(lambda h:b*(1-h)+a*h-k*h*(1-h))(np.clip(.5+.5*(b-a)/k,0,1))
def superficie(f,cp): v,t,_,_=marching_cubes(nd.gaussian_filter(f,1.6),0,spacing=(H,)*3); return pv.PolyData(v+cp.lo,np.c_[np.full(len(t),3),t].ravel())
def corta(m,campo): m=m.copy(); m['c']=campo(m.points); return m.clip_scalar(scalars='c',value=0,invert=False).triangulate().clean()
def uniforme(m,n):
    m=m.connectivity('largest').extract_surface(algorithm=None).triangulate().clean(); f_=np.array(m.regular_faces if m.is_all_triangles else m.triangulate().regular_faces); p_=np.array(m.points); a_=np.linalg.norm(np.cross(p_[f_[:,1]]-p_[f_[:,0]],p_[f_[:,2]]-p_[f_[:,0]]),axis=1); f_=f_[a_>1e-12]; m=pv.PolyData(p_,np.c_[np.full(len(f_),3),f_].ravel()).clean(point_merging=False); c=pyacvd.Clustering(m); c.subdivide(2 if m.n_points<150000 else 1); c.cluster(n); o=c.create_mesh().triangulate().clean(); return np.array(o.points,float),np.array(o.faces).reshape(-1,4)[:,1:].astype(int)
def bordas(F_,n):
    e=np.sort(np.r_[F_[:,[0,1]],F_[:,[1,2]],F_[:,[2,0]]],1); u,c=np.unique(e,axis=0,return_counts=True); b=u[c==1]; ad={}
    for a,d in b: ad.setdefault(a,[]).append(d); ad.setdefault(d,[]).append(a)
    L=[]; vis=set()
    for a in ad:
        if a in vis: continue
        l=[a]; vis.add(a); 
        while True:
            p=[q for q in ad[l[-1]] if q not in vis]
            if not p: break
            l.append(p[0]); vis.add(p[0])
        L.append(np.array(l))
    return sorted(L,key=len,reverse=True)
def tapa(F_,L):
    """fecha os furinhos que sobram da malha"""
    ex=[(l[0],l[k],l[k+1]) for l in L if len(l)<12 for k in range(1,len(l)-1)]; return (np.r_[F_,np.array(ex)] if ex else F_),[l for l in L if len(l)>=12]
def alisa_borda(V,L,it=6):
    V=V.copy()
    for l in L:
        for _ in range(it): V[l]=.5*V[l]+.25*(V[np.roll(l,1)]+V[np.roll(l,-1)])
    return V
arm_w=C.grupo('uparm','lowarm','wrist','index','middle','ring','pinky','thumb'); 
def ao_longo(P,a,b,c=None):
    """posição ao longo do braço: 0 no ombro, 1 no cotovelo, 2 no punho; e distância ao osso"""
    A,B,D=T0[J[a]],T0[J[b]],T0[J[c]]; r=[]
    for p,q in((A,B),(B,D)): u=(q-p); L=np.linalg.norm(u); u=u/L; t=((P-p)@u)/L; r.append((t,np.linalg.norm(P-p-np.outer(np.clip(t,0,1)*L,u),axis=1),L))
    k=r[1][0]>0; k=k&(r[1][1]<=r[0][1]+1e-9)|(r[0][0]>=1); return np.where(k,1+r[1][0],r[0][0]),np.where(k,r[1][1],r[0][1]),r[1][2]
CINT=.985   # altura do cinto na pose de costura
def camisa(dentro=True,manga=2.03,n=26000):
    cp=Campo((-.62,-.24,.80),(.62,.20,1.565)); P=np.stack([cp.X,cp.Y,cp.Z],-1); aw=arm_w[cp.j]; brac=cp.dentro&(aw>.5); pw=C.grupo('neck','head')[cp.j]; tor=cp.dentro&(aw<=.62)&(np.abs(cp.X)<.26)&(pw<.62); brac&=pw<.3; 
    # pescoço fora; ombro entra no tronco
    t2=casca(tor,cp.n); ft=dist(t2); fa=dist(brac); z=cp.Z; y=cp.Y
    et=.010+.007*ss(1.42,1.32,z)+.005*ss(1.32,1.12,z); 
    if dentro: et=et-.0185*ss(CINT+.05,CINT+.004,z)
    else: et=et+.006*ss(1.12,.95,z)
    s_=np.zeros_like(z); 
    for sd in 'lr':
        q=(cp.X>0) if sd=='l' else (cp.X<=0); t,_,_=ao_longo(P[q],f'{sd}_uparm',f'{sd}_lowarm',f'{sd}_wrist'); s_[q]=t
    ea=.015+.010*ss(.2,.8,s_)-.017*ss(1.40,1.95,s_)
    f=smin(ft-et,fa-ea,.020); m=superficie(f,cp)
    gx,gy,yc=.0675,.0735,-.002
    def gola(p): x,y,z=p.T; g=(np.sqrt((x/gx)**2+((y-yc)/gy)**2)-1)*.067; v=np.where(y<-.02,(np.abs(x)-np.clip((z-1.388)*.62,0,.06))*np.where(z>1.388,1,1)+np.where(z<1.388,(1.388-z),0),1); return np.where(z>1.30,np.minimum(np.minimum(g,v),1.548-.40*np.abs(y)-z),1.)
    def punho(p):
        r=np.ones(len(p))
        for sd in 'lr': q=(p[:,0]>.2) if sd=='l' else (p[:,0]<-.2); t,_,L=ao_longo(p[q],f'{sd}_uparm',f'{sd}_lowarm',f'{sd}_wrist'); r[q]=(manga-t)*L
        return r
    barra=(lambda p:p[:,2]-(CINT-.055)) if dentro else (lambda p:p[:,2]-(.862+.038*ss(.07,.165,np.abs(p[:,0]))))
    for c in(gola,punho,barra): m=corta(m,c)
    V,Fc=uniforme(m,n); Fc,L=tapa(Fc,bordas(Fc,len(V))); V=alisa_borda(V,L); return V,Fc,L
def calca(n=26000):
    cp=Campo((-.36,-.24,-.03),(.36,.20,1.06)); z=cp.Z; leg=cp.dentro&(z<1.06)&(arm_w[cp.j]<.4); esq=leg&(cp.X>0); di=leg&(cp.X<=0); cava=T0[J['l_upleg']][2]-.075
    pel=leg&(z>cava); kz=int((T0[J['l_foot']][2]+.045-cp.lo[2])/H)
    for q in(esq,di): q[:,:,:kz]=q[:,:,kz:kz+1]          # abaixo do tornozelo a perna da calça segue reta
    le,ld=casca(esq&(z<cava+.075),0),casca(di&(z<cava+.075),0); fp=dist(casca(pel,0)); e=.0070+.0085*ss(CINT-.02,.90,z)
    er=.019+.010*ss(.80,.50,z); xc=np.interp(z,[0,.45,.85,1.],[.19,.142,.09,.09]); er=er*(1-.78*ss(0,-.05,np.abs(cp.X)-xc)*ss(.58,.72,z)); er=er*ss(cava+.075,cava-.01,z)+.002; fl=np.minimum(dist(le),dist(ld))-er; f=smin(fp-e,fl,.018); m=superficie(f,cp)
    m=corta(m,lambda p:(CINT+.017)-p[:,2]); ty=T0[J['l_foot']][1]; m=corta(m,lambda p:p[:,2]-.016-.026*ss(ty+.020,ty-.055,p[:,1])); V,Fc=uniforme(m,n); Fc,L=tapa(Fc,bordas(Fc,len(V))); return alisa_borda(V,L),Fc,L
if __name__=='__main__':
    import time
    for nome,f in(('camisa',lambda:camisa()),('camisa_solta',lambda:camisa(False,1.16)),('calca',calca)):
        t=time.time(); V,Fc,L=f(); np.savez(f'/home/claude/corpo2/{nome}.npz',V=V,F=Fc,**{f'L{i}':l for i,l in enumerate(L)}); print(nome,V.shape,Fc.shape,[(len(l),V[l].mean(0).round(2).tolist()) for l in L],round(time.time()-t))
