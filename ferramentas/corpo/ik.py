"""Leva as poses do boneco (pose/*.npz) para o corpo MHR: juntas nas mesmas posições, mão e pé na mesma direção, dedo por dedo."""
import sys; sys.path.insert(0,'/home/claude/corpo2'); import mhr_np as M, numpy as np, glob, os
P,J=M.P,M.J; iZ=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1)*100
CORPO=[('l_upleg','L Thigh',1.),('r_upleg','R Thigh',1.),('l_lowleg','L Calf',2.),('r_lowleg','R Calf',2.),('l_foot','L Foot',4.),('r_foot','R Foot',4.),('l_uparm','L UpperArm',.6),('r_uparm','R UpperArm',.6),('c_neck','Neck',2.),('c_head','Head',2.)]
DIR=[(f'{s}_wrist',f'{s}_{d}1',f'{S} Hand',f'{S} Finger{k}',5.) for s,S in(('l','L'),('r','R')) for d,k in(('index',1),('middle',2),('ring',3),('pinky',4))]+[(f'{s}_foot',f'{s}_ball',f'{S} Foot',f'{S} Toe0',12.) for s,S in(('l','L'),('r','R'))]
BRACO=[(f'{s}_uparm',f'{s}_lowarm',f'{S} UpperArm',f'{S} Forearm',45.) for s,S in(('l','L'),('r','R'))]+[(f'{s}_lowarm',f'{s}_wrist',f'{S} Forearm',f'{S} Hand',45.) for s,S in(('l','L'),('r','R'))]; ALC=0.   # braço no comprimento natural do corpo: segue a direção, não a distância
DED=[(f'{s}_{d}{a}',f'{s}_{d}{b}',f'{S} Finger{k}{p}',f'{S} Finger{k}{q}',4.) for s,S in(('l','L'),('r','R')) for d,k in(('index',1),('middle',2),('ring',3),('pinky',4)) for a,b,p,q in((1,2,'','1'),(2,3,'1','2'))]+[(f'{s}_thumb1',f'{s}_thumb2',f'{S} Finger0',f'{S} Finger01',4.) for s,S in(('l','L'),('r','R'))]+[(f'{s}_thumb2',f'{s}_thumb3',f'{S} Finger01',f'{S} Finger02',4.) for s,S in(('l','L'),('r','R'))]
FLEX=[i for i,n in enumerate(M.PN[:136]) if 'flexible' in n]; SK=[i for i in range(136) if i not in FLEX]; ESCALA=[P[k] for k in('scale_spine_length','scale_neck_length','scale_shoulder_width','scale_uparms','scale_lowarms','scale_hip_width','scale_uplegs','scale_lowlegs')]
LMI,LMA,LIX=M.R['limit_min'],M.R['limit_max'],M.R['limit_parameter_index']; SEL=[k for k in range(len(LIX)) if LIX[k]<136]; LMI,LMA,LIX=LMI[SEL],LMA[SEL],LIX[SEL]
def alvo(f):
    z=np.load(f); n=[str(x) for x in z['nomes']]; return {k:iZ(z['M'][i][:3,3]) for i,k in enumerate(n)}
u=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def residuo(X,A,p0,reg):
    T,Q,S,_=M.fk(X); r=[w*(T[:,J[a]]-A[b]) for a,b,w in CORPO]+[w*(u(T[:,J[b]]-T[:,J[a]])-u(A[d]-A[c])) for a,b,c,d,w in DIR+DED+BRACO]+[ALC*(T[:,J['r_wrist']]-A['R Hand'])]; r=np.concatenate(r,1)
    lim=np.concatenate([np.maximum(0,X[:,LIX]-LMA),np.maximum(0,LMI-X[:,LIX])],1)*20
    return np.concatenate([r,lim,(X-p0)*reg],1)
def resolve(A,x,livres,p0,reg,it=25):
    lam=1e-2; livres=np.array(livres); h=1e-4; x=x.copy(); r=residuo(x[None],A,p0,reg)[0]; c=r@r
    for _ in range(it):
        B=np.repeat(x[None],len(livres),0); B[np.arange(len(livres)),livres]+=h; Jm=(residuo(B,A,p0,reg)-r).T/h; H=Jm.T@Jm; g=Jm.T@r
        for _k in range(6):
            d=np.linalg.solve(H+lam*np.diag(np.diag(H)+1e-6),-g); y=x.copy(); y[livres]+=d; r2=residuo(y[None],A,p0,reg)[0]
            if r2@r2<c: x,r,ganho,c=y,r2,c-r2@r2,r2@r2; lam=max(lam/4,1e-6); break
            lam*=5
        else: break
        if ganho<1e-5*c: break
    return x,c
REG=np.full(204,.25); REG[[i for i in range(136) if 'spine' in M.PN[i]]]=4.; REG[:3]=0; REG[3:6]=.02; REG[ESCALA]=12.; REG[P['scale_uparms']]=REG[P['scale_lowarms']]=60.; REG[[P[f'{s}_uparm_twist'] for s in 'lr']]=.6; REG[[P[k] for k in('neck_twist','neck_lean','neck_bend','head_twist','head_lean','head_bend')]]=3.
for d in('clavicle_rx','clavicle_ry','clavicle_rz'): REG[[P[f'{s}_{d}'] for s in 'lr']]=3.
def erro(x,A): T=M.fk(x)[0]; return {b:round(float(np.linalg.norm(T[J[a]]-A[b])),1) for a,b,w in CORPO}
if __name__=='__main__':
    A=alvo('pose/s2_09.npz'); x=np.zeros(204); p0=np.zeros(204); p0[ESCALA]=np.log2(178/172.6); p0[P['scale_uparms']]=.36; p0[P['scale_lowarms']]=.10
    x,c=resolve(A,x,SK+ESCALA,p0,REG,80); print('parado',round(c,1),erro(x,A)); esc={M.PN[i]:round(x[i],3) for i in ESCALA}; print(esc); base=x.copy(); O={'s2_09':x}
    ordem={'t':[f't2_{i:02d}' for i in range(28)],'c':[f'c2_{i:02d}' for i in range(21)],'g':[f'g2_{i:02d}' for i in range(10)],'w':[f'w2_{i:02d}' for i in range(28)]+[f'w2_{i:02d}' for i in range(4)],'s':[f's2_{i:02d}' for i in range(8,-1,-1)],'a':[f'a2_{i:02d}' for i in range(9,-1,-1)],'z':[f'z2_{i:02d}' for i in range(9,-1,-1)],'y':[f'y2_{i:02d}' for i in range(9,-1,-1)]}
    for k,L in ordem.items():
        x=base.copy()
        for n in L:
            globals()['ALC']=3. if k=='c' and int(n[3:])>=12 else 0.; q=REG.copy(); q0=.0*base+base*0; q0[ESCALA]=base[ESCALA]; ini=x; 
            # suaviza no tempo: puxa de leve para o quadro anterior
            pr=.65*x; pr[ESCALA]=base[ESCALA]; pr[:6]=x[:6]; x,c=resolve(alvo(f'pose/{n}.npz'),x,SK,pr,q,30); O[n]=x
        e=erro(x,alvo(f'pose/{L[-1]}.npz')); print(k,L[-1],round(c,1),max(e.items(),key=lambda t:t[1]),flush=True)
    np.savez('poses_mhr.npz',**O); print(len(O))
