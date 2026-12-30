"""colarinho de camisa social: faixa em pé acompanhando o pescoço, dobra e aba caindo rente, pontas na frente.
tudo é medido no pescoço dele (pose parada, já com os ombros na altura certa); a camisa é costurada na faixa em cada quadro"""
import numpy as np
from scipy.spatial import cKDTree
from roupa_n import normais
CE=np.array([.002,.010])
un=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def suave(G,n,ini=0,fim=None):
    for _ in range(n): G[1:-1,ini:fim]=.25*G[:-2,ini:fim]+.5*G[1:-1,ini:fim]+.25*G[2:,ini:fim]
    return G
class Pescoco:
    def __init__(s,fase):
        q=np.load('/home/claude/corpo2/pescoco.npz')[f'p{fase}']; q=q[(np.abs(q[:,0])<.1)&~((q[:,1]<-.045)&(q[:,2]>1.555))]; t=np.arctan2(q[:,1]-CE[1],q[:,0]-CE[0]); s.r=np.hypot(q[:,0]-CE[0],q[:,1]-CE[1]); s.t=cKDTree(np.c_[np.cos(t)*.06,np.sin(t)*.06,q[:,2]])
    def __call__(s,th,z): d,j=s.t.query(np.c_[np.cos(th)*.06,np.sin(th)*.06,z],k=10); w=1/(d+.004)**2; w/=w.sum(1,keepdims=True); return (w*s.r[j]).sum(1)
def pol(th,r,z): return np.stack([CE[0]+r*np.cos(th),CE[1]+r*np.sin(th),z],-1)
ABRE=np.radians(16)
def faixa(fase,n):
    """costura e topo da faixa, de uma ponta à outra passando pela nuca"""
    P=Pescoco(fase); v=np.linspace(-1,1,n); th=np.pi/2-v*(np.pi-ABRE); se=np.sin(th); fr=np.abs(v)      # v=0 na nuca; v=+1 no lado esquerdo dele
    z0=1.5235+.0315*se-.0105*se*se; al=.034-.012*ss(.45,1,fr); z1=z0+al
    r0=P(th,z0)+.0095; r1=np.minimum(P(th,z1)+.0065+.002*ss(.7,1,fr),r0-.0005)
    k=np.ones(15)/15; li=lambda r:np.convolve(np.r_[np.full(7,r[0]),r,np.full(7,r[-1])],k,'valid')
    for _ in range(2): r0,r1=li(r0),li(r1)
    return v,th,fr,pol(th,r0,z0),pol(th,r1,z1),al
class Gola:
    NP,NC=8,5
    def __init__(s,fase,Vf,F,beira,corpo):
        """Vf: camisa parada na posição final; beira: contorno do decote, em ordem; corpo: pele do tronco na mesma pose"""
        n=s.n=161; s.v,s.th,s.fr,A,B,al=faixa(fase,n); s.A,s.B=A,B; s.F=F; s.beira=beira
        # onde cada ponto do decote é costurado
        P=Vf[beira]; i0=np.argmin(P[:,2]+2*np.abs(P[:,0])); o=np.roll(np.arange(len(P)),-i0); 
        if P[o[len(o)//4],0]<0: o=np.r_[o[:1],o[1:][::-1]]
        P=P[o]; d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[P,P[:1]],axis=0),axis=1))]; L=d[-1]; d=d[:-1]; s.bi=beira[o]; s.bico=s.bi[0]
        la=np.r_[0,np.cumsum(np.linalg.norm(np.diff(A,axis=0),axis=1))]; lv=[np.linalg.norm(A[i]-P[0]) for i in(-1,0)]; T=lv[0]+la[-1]+lv[1]; q=d/L*T      # sai do bico do V, sobe pela esquerda dele, dá a volta e desce
        s.lado=np.where(q<lv[0],1,np.where(q>lv[0]+la[-1],-1,0)); s.a=np.where(s.lado==1,q/lv[0],np.where(s.lado==-1,(T-q)/lv[1],0)); s.col=np.interp(lv[0]+la[-1]-q,la,np.arange(n)); 
        # quanto cada ponto da camisa acompanha a costura
        dd,ii=cKDTree(P).query(Vf,k=8); s.m=np.where(dd[:,0]<.135)[0]; dd,ii=dd[s.m],ii[s.m]; w=1/(dd+.0015)**2; s.w=w/w.sum(1,keepdims=True); s.ii=ii; s.f=ss(.135,.002,dd[:,0]); s.g=ss(.135,.075,dd[:,0])*(Vf[s.m][:,2]>1.42)
        V=s.costura(Vf,A,corpo); N=normais(V,F); s.X=s.aba(V,N,A,B,al)
    def costura(s,V,A,corpo):
        """leva o decote até a faixa e deixa o ombro assentar"""
        i=np.clip(s.col.astype(int),0,s.n-2); f=(s.col-i)[:,None]; anel=A[i]*(1-f)+A[i+1]*f; b=V[s.bico]; ponta=np.where(s.lado[:,None]==1,A[-1],A[0]); alvo=np.where(s.lado[:,None]==0,anel,b+(ponta-b)*s.a[:,None]); D=alvo-V[s.bi]; V=V.copy(); V[s.m]+=(s.w[...,None]*D[s.ii]).sum(1)*s.f[:,None]
        B,BN=corpo; t=cKDTree(B); q=s.m
        for _ in range(3): d,j=t.query(V[q],k=5); w=1/(d+.002)**2; w/=w.sum(1,keepdims=True); h=(w*((V[q][:,None]-B[j])*BN[j]).sum(-1)).sum(1); nn=un((w[...,None]*BN[j]).sum(1)); V[q]+=nn*((np.clip(.0062-h,0,.02)-.45*np.clip(h-.0085,0,.03)*s.g)*(d[:,0]<.05))[:,None]
        return V
    def aba(s,V,N,A,B,al):
        n,v,th,fr=s.n,s.v,s.th,s.fr; r=np.stack([np.cos(th),np.sin(th),0*th],1); up=un(B-A); pe=[A-up*.006+r*-.0015]+[A+(B-A)*a+r*(.0012*np.sin(np.pi*a)) for a in np.linspace(0,1,s.NP-1)]
        cu=[B+up*(.0032*np.sin(np.pi*a))+r*(.0060*(1-np.cos(np.pi*a))/2) for a in np.linspace(.2,1,s.NC)]; b=cu[-1]
        com=.043+.001*ss(.25,.65,fr)+.026*ss(.60,1.,fr)**1.3; nl=16; tau=np.arctan2(np.einsum('ij,ij->i',A-B,r),al); be=tau+np.radians(5+6*ss(.5,1,fr)); lad=np.stack([np.sign(v)*1.,0*v,0*v],1); fora=ss(.60,1.,fr)
        dr=un(-np.cos(be)[:,None]*np.array([0,0,1.])+np.sin(be)[:,None]*r+lad*(.44*fora)[:,None]); t=cKDTree(V); G=[b]; p=b.copy(); ts=np.linspace(0,1,nl+1)[1:]
        def sobre(X,mi,ma):
            d,j=t.query(X,k=8); w=1/(d+.002)**2; w/=w.sum(1,keepdims=True); h=(w*((X[:,None]-V[j])*N[j]).sum(-1)).sum(1); nn=un((w[...,None]*N[j]).sum(1)); return X+nn*(np.clip(mi-h,0,.03)-np.clip(h-ma,0,.03)*.6)[:,None]
        for k in ts:
            p=p+dr*(com/nl)[:,None]; q=sobre(p,.0058-.0034*k,.0058+.05*(1-ss(.45,1.,k))-.0030*k); p=q; G.append(p.copy())
        G=np.stack(G,1)
        for _ in range(5):
            G=suave(G,5,1); G[:,1:-1]=.25*G[:,:-2]+.5*G[:,1:-1]+.25*G[:,2:]
            for i,k in enumerate(ts): G[:,i+1]=G[:,i+1] if k<.3 else sobre(G[:,i+1],.0056-.0032*k,.06)
        s.com=com; s.ts=np.r_[0,ts]; X=np.concatenate([np.stack(pe,1),np.stack(cu[:-1],1),G],1); s.nv=X.shape[1]; return X.reshape(-1,3)
    def ponto(s):
        """distância até a beirada da aba, para o pesponto"""
        nl=len(s.ts); D=np.full((s.n,s.nv),1.); lado=(1-s.fr)*.193; D[:,-nl:]=np.minimum(s.com[:,None]*(1-s.ts)[None],lado[:,None]+.0*s.ts[None]); return D.ravel()-.0055
    def linha(s,G): return G.reshape(s.n,s.nv,3)[:,1]
