"""tronco atlético: barriga reta, cintura mais fina, peito para a frente e costas largas.
o ajuste é medido com ele parado e vai junto com o osso em cada movimento"""
import numpy as np
from scipy.interpolate import PchipInterpolator as Pc
import mhr_np as M, scipy.sparse as sp
from scipy.spatial import cKDTree
from sim import junta,iZ,_I0
# altura (m): quanto a frente recua (+) ou avança (-), quanto as costas avançam (-), largura
Zs=np.array([.84,.90,.94,.98,1.02,1.06,1.10,1.14,1.18,1.22,1.26,1.30,1.34,1.38,1.42,1.46,1.50])
FR=Pc(Zs,np.array([0,.1,.35,.75,1.15,1.65,2.15,2.5,2.15,1.30,.25,-.75,-1.25,-1.40,-1.05,-.40,0])/100)
CO=Pc(Zs,np.array([0,0,-.3,-.8,-1.3,-1.3,-1.0,-.3,0,0,0,0,0,0,0,0,0])/100)
LA=Pc(Zs,np.array([1,1,.985,.965,.945,.94,.945,.965,1.0,1.03,1.045,1.05,1.045,1.03,1.015,1,1]))
Yf=Pc(Zs,np.array([-13.8,-13.1,-12.2,-11.6,-11.6,-12.8,-14.0,-14.9,-15.3,-15.4,-14.7,-13.6,-13.9,-12.9,-10.5,-8.5,-7])/100)
Yc=Pc(Zs,np.array([8.5,9.7,11.1,12.0,11.8,10.8,8.8,6.8,6.5,7.7,9.1,11.1,12.5,12.8,12.2,11,10])/100)
FORCA=1.
def campo(P,b):
    z=np.clip(P[:,2],Zs[0],Zs[-1]); f,c=Yf(z),Yc(z); a=np.clip((c-P[:,1])/(c-f),0,1); a=a+.35*a*(1-a)*(2*a-1); m=(1-np.clip(b*1.4-.1,0,1))*((P[:,2]>Zs[0])&(P[:,2]<Zs[-1]))*FORCA
    D=np.zeros_like(P); D[:,1]=(FR(z)*a+CO(z)*(1-a))*m; D[:,0]=(LA(z)-1)*P[:,0]*m; return D
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def peito(P,W,b,F,n=60,k=.9):
    """peitoral de homem: plano e largo. devolve os pontos do corpo e quanto cada um anda"""
    F=np.asarray(F); m=F.shape[1]; i=np.concatenate([F[:,q] for q in range(m)]); j=np.concatenate([F[:,(q+1)%m] for q in range(m)]); G=sp.coo_matrix((np.ones(2*len(i)),(np.r_[i,j],np.r_[j,i])),(len(P),)*2).tocsr(); G.data[:]=1; G=sp.diags(1/np.maximum(np.asarray(G.sum(1)).ravel(),1))@G
    A=P+campo(P,b); w=(1-np.clip(b*2.2-.05,0,1))*np.exp(-((P[:,2]-1.30)/.115)**4)*ss(-.01,-.07,P[:,1])*ss(.19,.13,np.abs(P[:,0])); S=A
    for _ in range(n): S=S+(G@S-S)*np.clip(w*1.5,0,1)[:,None]
    o=(S-A)*k; g=w>.6; o[:,1]-=np.average(o[g,1])*w; q=np.where((P[:,2]>.95)&(P[:,2]<1.5)&(b<.6))[0]; return P[q],o[q]
class Atleta:
    def __init__(s,P,W,b,S0,pt=None,kn=40,h=.03):
        """P: pontos com ele parado; W: pesos dos ossos; b: quanto é braço (não mexe)"""
        D=campo(P,b)
        if pt is not None: d,j=cKDTree(pt[0]).query(P,k=kn); p=1/(d+h)**2; p/=p.sum(1,keepdims=True); D+=(p[...,None]*pt[1][j]).sum(1)*(1-np.clip(b*2-.05,0,1))[:,None]
        s.i=np.where(np.abs(D).sum(1)>1e-6)[0]; W=W[s.i]; s.js=np.where(W.max(0)>1e-3)[0]; s.W=W[:,s.js]; s.n=len(P); s.de=np.einsum('nij,ni->nj',s.A(S0),iZ(D[s.i]))
    def A(s,x): T,Q=junta(x); return np.einsum('nj,jab->nab',s.W,np.stack([Q[j]@_I0[j] for j in s.js]))
    def __call__(s,x): o=np.zeros((s.n,3)); o[s.i]=M.Z(np.einsum('nij,nj->ni',s.A(x),s.de)); return o
