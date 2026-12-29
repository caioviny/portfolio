import numpy as np
def normais(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); o=np.zeros_like(V); [np.add.at(o,F[:,i],n) for i in range(3)]; return o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-12)
