import sys; sys.path.insert(0,'/home/claude/corpo2'); import numpy as np, corpo as C, veste_mhr as Q
from sim import V0,T0,J
from scipy.spatial import ConvexHull
NOVO=len(sys.argv)>2
def tabela(arq):
    d=Q.Desce(V0,C.W); x=C.O['s2_09']; B=d(C.corpo(x)[0],x); 
    import atleta as at; B=B+(at.Atleta(B,C.W,C.W[:,Q.BR_].sum(1),x)(x) if NOVO else 0)
    tr=C.grupo('uparm','lowarm','wrist')<.35; z=np.load(arq); S,P,ci=z['camisa'],z['calca'],z['cinto_001']; sw=np.load('camisa.npz')['V']
    pr=Q.Preso(sw); arm=pr.W[:,Q.BR_].sum(1)<.35
    def sec(X,h,m=None,w=.008):
        q=X[(np.abs(X[:,2]-h)<w)&(m if m is not None else True)]
        if len(q)<8: return '-'
        H=ConvexHull(q[:,:2]); return f"{np.ptp(q[:,0])*100:5.1f} {np.ptp(q[:,1])*100:5.1f} {H.area*100:6.1f} [{q[:,1].min()*100:5.1f} {q[:,1].max()*100:5.1f}]"
    print('z     corpo: larg fundo volta [frente costas] | camisa | calça | cinto')
    for h in np.arange(.86,1.46,.04): print(f'{h:.2f}',sec(B,h,tr),'|',sec(S,h,arm),'|',sec(P,h),'|',sec(ci,h))
if __name__=='__main__': tabela(sys.argv[1])
