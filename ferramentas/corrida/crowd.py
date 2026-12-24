import sys; sys.path.insert(0,'/home/claude/render'); from alive import *
from props import box,mat
WHO=[('Professions/Business_Female_01','m_claphands_01',40),('Adults/Male_Adult_07','m_cell_phone_textmessage',480),('Professions/Construction_Male_03','m_cell_phone_textmessage',480),('Adults/Female_Adult_05','m_cell_phone_textmessage',300)]
for i in ([int(a) for a in sys.argv[1:]] or range(4)):
    path,mo,f=WHO[i]; reset(); w,(a,b)=load_run(mo); P=turned(sample(w,a+f)[0],-90+(12 if i%2 else -10))
    for o in list(bpy.data.objects): o.hide_render=True
    arm,me=avatar(path); z=P['Pelvis'].translation.z
    # olhar um pouco para quem vê, em vez de cravado na tela
    if i: P=rot(P,lambda n:n in('Head',),(1,0,0),-14)
    fast(arm,P,z,1.2 if i in (1,2) else .7); bpy.context.view_layer.update(); H=(arm.matrix_world@bone(arm,'Head').matrix).translation
    if i:
        g=lambda k:(arm.matrix_world@bone(arm,k).matrix).translation
        rh=(g('R Finger1')+g('R Finger2')+g('R Hand'))/3; c=g('R Finger12') if i else rh
        ph=box(.078,.011,.158,mat('cel','#12151C',.25,.3),bev=.005); c=(g('R Finger1')+g('L Finger1'))/2 if False else (g('R Finger11')+g('R Finger31')+g('R Finger0'))/3
        ph.location=c+Vector((.02,-.03,.045)); ph.rotation_euler=(math.radians(-38),0,math.radians(6))
    scene(780,700,24,ortho=.86,cz=H.z-.17); s=bpy.context.scene
    for o in bpy.data.objects:
        if o.is_shadow_catcher: o.hide_render=True
    s.camera.location.x=H.x; bpy.data.objects['sol'].rotation_euler=(math.radians(40),0,math.radians(24))
    s.render.filepath=f'/home/claude/render/crowd/{i}.png'; bpy.ops.render.render(write_still=True); print('ok',i)
