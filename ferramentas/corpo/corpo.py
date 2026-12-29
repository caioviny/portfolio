"""O corpo dele (MHR) nas poses; grava caches pc2 e a pose de costura."""
import sys; sys.path.insert(0,'/home/claude/corpo2'); import mhr_np as M, numpy as np
ID=[-1.1,-1.2,0,0,0]; REST=M.forma(ID); O=dict(np.load('/home/claude/corpo2/poses_mhr.npz')); BASE=O['s2_09']; P=M.P
ESC=[i for i in range(136,204)]
def costura():
    """pose de costura: braços a ~40 graus do corpo, pernas um pouco abertas, retas"""
    x=np.zeros(204); x[ESC]=BASE[ESC]; k=[i for i in range(30,50)]; m=.5*(BASE[k]+np.r_[BASE[40:50],BASE[30:40]]); x[k]=.42*m; return x   # braços a meio caminho, simétricos
def corpo(x,corr=1.): V,T,Q=M.pele(x,REST,corr); return M.Z(V),M.Z(T),Q
def pc2(f,X):
    X=np.asarray(X,np.float32); 
    with open(f,'wb') as a: a.write(b'POINTCACHE2\0'); a.write(np.array([1,X.shape[1]],'<i4').tobytes()); a.write(np.array([1.,1.],'<f4').tobytes()); a.write(np.array([X.shape[0]],'<i4').tobytes()); a.write(X.astype('<f4').tobytes())
W=np.zeros((len(REST),127)); np.add.at(W,(np.arange(len(REST))[:,None],M.SI),M.SW)
def grupo(*ks): return sum(W[:,i] for i,n in enumerate(M.JN) if any(n.startswith(k) or k in n for k in ks))
