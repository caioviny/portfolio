"""Corpo MHR (Meta, Apache 2.0) em numpy: forma de escaneamentos reais, esqueleto e correções de pose. Saída em metros, z para cima, olhando para -y."""
import numpy as np, os
D='/home/claude/libs3d/mhr/'; C='/home/claude/corpo2/cache/'
def _prep():
    os.makedirs(C,exist_ok=True)
    if os.path.exists(C+'corr.npy'): return
    z=np.load(D+'lod1/lod1.npz')
    for k in('base_shape','shape_vectors','faces','texcoords','texcoord_faces','skin_indices','skin_weights'): np.save(C+k+'.npy',z[k])
    np.save(C+'corr.npy',z['corrective_blendshapes'].reshape(3000,-1).astype(np.float16))
_prep(); L=lambda k,m=None: np.load(C+k+'.npy',mmap_mode=m)
R=dict(np.load(D+'common/rig.npz')); BASE,SV,F,SI,SW=L('base_shape'),L('shape_vectors'),L('faces'),L('skin_indices'),L('skin_weights'); CORR=L('corr','r')
PT=R['parameter_transform'].astype(np.float64); PN=[str(s) for s in R['parameter_names']]; JN=[str(s) for s in R['joint_names']]; PAR=R['joint_parents']; OFF=R['joint_offsets'].astype(np.float64); PRE=R['joint_prerotations'].astype(np.float64); IB=R['inverse_bind_pose'].astype(np.float64)
P={n:i for i,n in enumerate(PN)}; J={n:i for i,n in enumerate(JN)}; NP=204; PO=PT[:,:NP]
from scipy.sparse import csr_matrix
_i=R['0.sparse_indices']; SPAR=csr_matrix((R['0.sparse_weight'],(_i[0],_i[1])),shape=(3000,750))
# níveis da árvore para cinemática em lote
_prof=np.zeros(len(PAR),int)
for j in range(len(PAR)): _prof[j]=0 if PAR[j]<0 else _prof[PAR[j]]+1
NIV=[np.where(_prof==k)[0] for k in range(1,_prof.max()+1)]
def q2m(q):
    q=q/np.linalg.norm(q,axis=-1,keepdims=True); x,y,z,w=np.moveaxis(q,-1,0)
    return np.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],-1).reshape(q.shape[:-1]+(3,3))
def e2m(e):
    cx,cy,cz=np.moveaxis(np.cos(e),-1,0); sx,sy,sz=np.moveaxis(np.sin(e),-1,0)
    return np.stack([cz*cy,cz*sy*sx-sz*cx,cz*sy*cx+sz*sx,sz*cy,sz*sy*sx+cz*cx,sz*sy*cx-cz*sx,-sy,cy*sx,cy*cx],-1).reshape(e.shape[:-1]+(3,3))
PREM=q2m(PRE); IBR=q2m(IB[:,3:7]); IBT=IB[:,:3]; IBS=IB[:,7]
def fk(par):
    """par (...,204) -> posição (cm), rotação global e escala de cada junta"""
    par=np.asarray(par,float); jp=(par@PO.T).reshape(par.shape[:-1]+(127,7)); t=jp[...,:3]+OFF; r=PREM@e2m(jp[...,3:6]); s=np.exp2(jp[...,6]); T=t.copy(); Q=r.copy(); S=s.copy()
    for n in NIV: p=PAR[n]; T[...,n,:]=T[...,p,:]+S[...,p,None]*(Q[...,p,:,:]@t[...,n,:,None])[...,0]; Q[...,n,:,:]=Q[...,p,:,:]@r[...,n,:,:]; S[...,n]=S[...,p]*s[...,n]
    return T,Q,S,jp
def forma(ident): 
    c=np.zeros(117); c[:len(ident)]=ident; return BASE+np.tensordot(c.astype(np.float32),SV,1)
def corrige(jp):
    m=e2m(jp[2:,3:6]); f=np.concatenate([m[:,:,0],m[:,:,1]],1); f[:,0]-=1; f[:,4]-=1; a=np.maximum(SPAR@f.ravel(),0); k=np.where(a>1e-5)[0]; return (a[k].astype(np.float32)@CORR[k].astype(np.float32)).reshape(-1,3)
def pele(par,rest,corr=1.):
    T,Q,S,jp=fk(par); X=rest+(corr*corrige(jp) if corr else 0); A=(S[:,None,None]*Q)@(IBS[:,None,None]*IBR); B=T+S[:,None]*(Q@IBT[...,None])[...,0]
    V=np.zeros_like(X,dtype=float)
    for k in range(SI.shape[1]): i=SI[:,k]; V+=SW[:,k,None]*((A[i]@X[...,None])[...,0]+B[i])
    return V,T,Q
Z=lambda V:np.stack([V[...,0],-V[...,2],V[...,1]],-1)/100   # cm, y para cima -> m, z para cima
