"""acrescenta as poses do gesto de rolar (h) às já ajustadas"""
import ik; from ik import *
O=dict(np.load('poses_mhr.npz')); base=O['s2_09'].astype(float); x=base.copy(); L=[f'h2_{i:02d}' for i in range(22)]
for n in L:
    pr=.65*x; pr[ESCALA]=base[ESCALA]; pr[:6]=x[:6]; x,c=resolve(alvo(f'pose/{n}.npz'),x,SK,pr,REG,30); O[n]=x; e=erro(x,alvo(f'pose/{n}.npz')); print(n,round(c,1),max(e.items(),key=lambda t:t[1]),flush=True)
np.savez('poses_mhr.npz',**O); print(len(O))
