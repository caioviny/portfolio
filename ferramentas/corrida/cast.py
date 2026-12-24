from person import *
TG=np.array([.235,.108,.055]); print('alvo',TG)
G0=skin_grade(TG)
FACE=[one_face(False),one_face(False),one_face(True),one_face(True)]
def G(i): return lambda p,k: G0(FACE[i],k) if k=='head' else G0(p,k)
HEAD='Professions/Business_Male_05'
def black_shirt(p,kind):
    """camisa branca -> preta, mantendo as dobras do tecido"""
    if kind!='body': return p
    im=PI.open(p).convert('RGB'); a=np.asarray(im)/255.; h,w,_=a.shape; yy=np.mgrid[0:h,0:w][0]/h; mx,mn=a.max(-1),a.min(-1)
    m=((mx-mn)<.07)&(mx>.24)&(yy<.845); v=.036+np.clip((mx-.45)/.48,0,1)**1.7*.088
    o=np.where(m[...,None],np.stack([v*.98,v,v*1.06],-1),a); out='/tmp/camisa_preta_body_color.png'; PI.fromarray((o*255).astype('uint8')).save(out); return out
def cast(i):
    if i==0: return Person('Children/Male_Child_01','Children/Male_Child_01',1,G(0),G(0),dict(n=1900,length=.021,rad=.0048,scale=.94,up=.045,dark=.55))
    b,sc={1:('Adults/Male_Adult_17',.93),2:('Adults/Male_Adult_04',.98),3:('Professions/Business_Male_06',1)}[i]
    gb=(lambda p,k: G0(black_shirt(p,k),k)) if i==3 else G(i)
    return Person(b,HEAD,sc,gb,G(i),dict(n=2300,length=.024,rad=.0052,up=.047,dark=.55,beard=i>1))
def cyc(f='m_run_neutral',turn=-18):
    run,(a,b)=load_run(f); T=Matrix.Rotation(math.radians(90+turn),4,'Z')
    out=[{k:T@m for k,m in sample(run,x)[0].items()} for x in range(a,b)]
    for o in list(bpy.data.objects): o.hide_render=True
    return out
