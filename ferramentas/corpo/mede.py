"""medidas do boneco parado contra a média real de homens (ANSUR II, 4.082 homens), na estatura dele"""
import numpy as np,sys; z=np.load(sys.argv[1]); H=z['cabeca']; sola=.020; top=H[:,2].max(); e=top-sola; k=e/1.7562
mid=np.abs(H[:,0]-.004)<.008; F=H[mid&(H[:,1]<-.10)]; menton=F[F[:,2]>1.55][:,2].min()
def per(h):
    q=H[(np.abs(H[:,2]-h)<.007)&(np.abs(H[:,0])<.10)&(H[:,1]>-.085)]; c=[0,.008]; a=np.arctan2(q[:,1]-c[1],q[:,0]-c[0]); r=np.hypot(q[:,0]-c[0],q[:,1]-c[1]); A=np.linspace(-np.pi,np.pi,48,endpoint=False); R=np.array([r[np.argsort(np.abs((a-t+np.pi)%(2*np.pi)-np.pi))[:4]].max() for t in A]); X=np.c_[R*np.cos(A),R*np.sin(A)]; return np.linalg.norm(X-np.roll(X,1,0),axis=1).sum(),np.ptp(X[:,0]),np.ptp(X[:,1])
import corpo as C, veste_mhr as Q; from sim import V0,T0
d=Q.Desce(V0,C.W); x=C.O['s2_09']; B=d(C.corpo(x)[0],x); T=C.corpo(x)[1]; J=C.M.J if hasattr(C,'M') else __import__('mhr_np').J; g=C.grupo('neck','spine','clavicle')>.4
f=B[g&(np.abs(B[:,0]-.004)<.012)&(B[:,1]<0)&(B[:,2]>1.42)&(B[:,2]<1.53)]; f=f[np.argsort(f[:,2])]; i=np.argmax(f[:,1]); notch=f[i,2]
de=Q.desloca(x); ac=[]
for sd in 'lr': a=T[J[sd+'_uparm']]-de; q=B[(np.abs(B[:,0]-a[0])<.012)&(B[:,2]>a[2])]; ac.append(q[:,2].max())
pu=np.mean([T[J[s+'_wrist']][2]-de[2] for s in 'lr'])
L=[('queixo (altura)',menton,.868*e+sola),('base do pescoço na frente',notch,.8192*e+sola),('queixo até a base do pescoço',menton-notch,(.868-.8192)*e),('ombro (altura)',np.mean(ac),.8204*e+sola),('punho (altura)',pu,.4826*e+sola)]
print('estatura sem sapato',round(e,3))
for n,m,a in L: print(f'{n:32s} boneco {m*100:6.1f}  real {a*100:6.1f}  dif {100*(m-a):+.1f} cm')
for h in(1.51,1.525,1.54,1.555): p,w,dd=per(h); print(f'pescoço em {h}: volta {p*100:.1f} (real {39.76*k:.1f}) largura {w*100:.1f} fundo {dd*100:.1f}')

P2=lambda s:np.mean([ (T[J[a+s]]-(de if 'arm' in s else 0))[2] for a in('l_','r_')])
for n,a,b in(('cotovelo',P2('lowarm'),.630*e+sola),('quadril',P2('upleg'),.530*e+sola),('joelho',P2('lowleg'),.285*e+sola)): print(f'{n:32s} boneco {a*100:6.1f}  proporção padrão {b*100:6.1f}  dif {100*(a-b):+.1f} cm')
print('largura entre as juntas dos ombros',np.round(np.linalg.norm(T[J['l_uparm']]-T[J['r_uparm']])*100,1),'(biacromial real',round(41.57*k,1),')')
