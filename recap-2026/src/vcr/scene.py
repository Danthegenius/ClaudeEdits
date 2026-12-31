import bpy,sys,math
from mathutils import Vector
argv=sys.argv[sys.argv.index('--')+1:]; frames=argv[0]; samples=int(argv[1]); pct=int(argv[2]); outp=argv[3]
D=__file__.rsplit('/',1)[0]
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
def mat(n,col,rough=.5,metal=0,emit=0,img=None,noise=None,coat=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat
    if img:
        i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(f'{D}/{img}.png',check_existing=True); i.extension='EXTEND'
        t.links.new(i.outputs[0],b.inputs['Base Color'])
        if emit: t.links.new(i.outputs[0],b.inputs['Emission Color'])
    if emit:
        if not img: b.inputs['Emission Color'].default_value=(*col,1)
        b.inputs['Emission Strength'].default_value=emit
    if noise:
        tc=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=noise[0]
        nz=t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=noise[1]; nz.inputs['Detail'].default_value=2
        t.links.new(tc.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],nz.inputs['Vector'])
        if len(noise)>3:
            r=t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.35; r.color_ramp.elements[1].position=.68
            r.color_ramp.elements[0].color=(*noise[3],1); r.color_ramp.elements[1].color=(*noise[4],1); t.links.new(nz.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],b.inputs['Base Color'])
        bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=noise[2]; bp.inputs['Distance'].default_value=.01; t.links.new(nz.outputs[0],bp.inputs['Height']); t.links.new(bp.outputs[0],b.inputs['Normal'])
    return m
def box(n,c,s,m,bev=.02,par=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c); o=bpy.context.object; o.name=n; o.scale=s; bpy.ops.object.transform_apply(location=False,scale=True); o.data.materials.append(m)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=4; bpy.ops.object.shade_smooth_by_angle()
    if par: o.parent=par
    return o
def card(n,c,w,h,m,par=None): # faces -Y
    me=bpy.data.meshes.new(n); me.from_pydata([(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[],[(0,1,2,3)]); uv=me.uv_layers.new()
    for l,u in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]): l.uv=u
    o=bpy.data.objects.new(n,me); o.location=c; me.materials.append(m); S.collection.objects.link(o); o.parent=par; return o
def text(s,c,size,m):
    cu=bpy.data.curves.new(s,'FONT'); cu.body=s; cu.size=size; cu.align_x='CENTER'; cu.extrude=.001; o=bpy.data.objects.new(s,cu); o.location=c; o.rotation_euler=(math.pi/2,0,0); cu.materials.append(m); S.collection.objects.link(o)
plastic=mat('case',(.018,.018,.02),.38,noise=((1,1,1),160,.12)); face=mat('face',(.01,.01,.012),.2,coat=.5); dark=mat('dark',(.002,.002,.002),.7)
shell=mat('shell',(.012,.012,.013),.42,noise=((1,1,1),220,.2)); silver=mat('silver',(.55,.53,.5),.28,1); grey=mat('grey',(.45,.44,.42),.5)
wood=mat('wood',(.2,.07,.02),.3,noise=((.6,9,9),2.2,.15,(.05,.012,.004),(.34,.11,.03)),coat=.35)
import os; V=os.environ.get('TALL')=='1'
box('shelf',(0,-1.5,-.06) if V else (0,1,-.06),(14,11 if V else 6,.12),wood,.02)
# player: front face at y=0, built round an open slot
sx,sz,sw,sh=-.35,.72,1.98,.33; W,H=4.4,1.05; zb=.08
def fr(n,x0,x1,z0,z1,m=plastic): box(n,((x0+x1)/2,1.4,(z0+z1)/2),(x1-x0,2.8,z1-z0),m,.012)
fr('top',-W/2,W/2,sz+sh/2,zb+H); fr('bot',-W/2,W/2,zb,sz-sh/2); fr('l',-W/2,sx-sw/2,sz-sh/2,sz+sh/2); fr('r',sx+sw/2,W/2,sz-sh/2,sz+sh/2)
box('back',(sx,2.4,sz),(sw,.1,sh),dark,0)
for x in(-1.8,1.8): box('foot',(x,.3,.04),(.3,.3,.09),dark,.02)
box('trim',(0,-.012,.2),(W-.06,.03,.018),silver,.004)
box('glass',(sx+.02,-.012,.375),(2.1,.03,.27),face,.01)
for i,(n,a,b) in enumerate((('d0',1,66),('d1',66,108),('d2',108,999))):
    o=card(n,(sx+.02,-.0285,.375),1.42,.246,mat(n,(0,0,0),.3,emit=2.2,img=n))
    for f,v in((0,not(a<=0)),(a,False),(b,True)): 
        if n=='d0' and f==0: v=False
        o.hide_render=v; o.keyframe_insert('hide_render',frame=f)
for i in range(4): box('btn',(1.02+i*.29,-.03,.78),(.235,.07,.12),plastic,.02); 
for i,s in enumerate(('REW','PLAY','FF','STOP')): text(s,(1.02+i*.29,-.004,.655),.05,grey)
for i in range(3): box('b2',(1.1+i*.36,-.02,.42),(.26,.05,.07),silver,.015)
bpy.ops.mesh.primitive_cylinder_add(radius=.13,depth=.12,location=(-1.86,-.04,.42),rotation=(math.pi/2,0,0),vertices=64); o=bpy.context.object; o.data.materials.append(silver); b=o.modifiers.new('b','BEVEL'); b.width=.015; b.segments=3; bpy.ops.object.shade_smooth_by_angle()
text('POWER',(-1.86,-.004,.6),.055,grey); text('Hi-Fi STEREO',(-1.86,-.004,.9),.075,grey)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.018,location=(-1.6,-.01,.42)); led=mat('led',(1,.05,.02),.3,emit=9); bpy.context.object.data.materials.append(led)
# cassette
T=bpy.data.objects.new('tape',None); S.collection.objects.link(T)
tw,th,td=1.87,.25,1.03
box('t',(0,td/2,0),(tw,td,th),shell,.016,T)
box('rim',(0,-.003,0),(1.56,.012,.212),shell,.004,T)
card('label',(0,-.0105,0),1.48,.2,mat('label',(1,1,1),.75,img='label'),T)
for i in range(9):
    for s in(-1,1): box('rib',(s*(.82+.0115*i),-.001,0),(.004,.012,.2),dark,0,T)
flap=box('flap',(0,0,-sh/2),(sw-.02,.02,sh-.012),plastic,.006); 
for v in flap.data.vertices: pass
flap.location=(sx,.03,sz+sh/2-.004)
def ky(o,p,i,seq):
    for f,v in seq:
        if p=='loc': o.location[i]=v; o.keyframe_insert('location',index=i,frame=f)
        else: o.rotation_euler[i]=v; o.keyframe_insert('rotation_euler',index=i,frame=f)
T.location=(sx,-.62,sz-.02); ky(T,'loc',1,[(0,-.62),(60,-.40),(74,-.32),(100,.16),(112,.16)]); ky(T,'loc',2,[(100,sz-.02),(112,sz-.05)])
flap.data.transform(__import__('mathutils').Matrix.Translation((0,0,-(sh-.012)/2)))
ky(flap,'rot',0,[(0,math.radians(86)),(94,math.radians(86)),(106,0)])
# tapes stacked on top and warm room behind
import random; random.seed(3)
cols=[((.75,.12,.05),(.9,.55,.12)),((.05,.16,.34),(.85,.82,.7)),((.62,.42,.1),(.12,.08,.06))]
for i in range(3):
    z=zb+H+.135+i*.262; x=-1.05+random.uniform(-.06,.06); r=random.uniform(-.05,.05)
    o=box('st',(x,.75,z),(1.95,1.1,.25),mat(f's{i}',(.02,.02,.022),.35,coat=.4),.012); o.rotation_euler[2]=r
    for a,(c,w) in enumerate(((cols[i][0],.5),(cols[i][1],.3))):
        q=box('stl',(-.55+a*.55,-.553,0),(w,.004,.2),mat(f's{i}{a}',c,.5),0); q.parent=o; q.location=(-.55+a*.55,-.553,0)
box('wall',(0,5.2,3),(16,.1,8),mat('wall',(.10,.045,.02),.9),0)
for x,z,s,c,e in((-2.9,2.4,.42,(1,.5,.16),26),(2.6,1.9,.16,(1,.62,.25),30),(3.4,2.6,.12,(1,.42,.12),30),(1.7,2.7,.1,(1,.6,.3),26),(.6,2.3,.09,(1,.45,.16),26),(-1.2,2.9,.1,(1,.55,.2),24)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=s,location=(x,4.6,z)); bpy.context.object.data.materials.append(mat(f'bulb{x}',c,.5,emit=e))
def area(loc,tgt,size,p,c):
    l=bpy.data.lights.new('a','AREA'); l.energy=p; l.color=c; l.size=size; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o)
area((-3.2,-3.4,3.6),(sx,0,.6),1.6,190,(1,.74,.48)); area((3.6,-2.2,2.2),(0,0,.6),1.2,75,(.45,.62,1)); area((-.4,-3,.9),(sx,0,.7),1.2,22,(1,.9,.8))
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.02,.014,.01,1)
cam=bpy.data.cameras.new('c'); C=bpy.data.objects.new('c',cam); S.collection.objects.link(C); S.camera=C; cam.lens=50; cam.dof.use_dof=True; cam.dof.aperture_fstop=1.1/10*10; 
aim=bpy.data.objects.new('aim',None); S.collection.objects.link(aim); k=C.constraints.new('TRACK_TO'); k.target=aim; k.track_axis='TRACK_NEGATIVE_Z'; k.up_axis='UP_Y'
foc=bpy.data.objects.new('foc',None); S.collection.objects.link(foc); cam.dof.focus_object=foc
WIDE=((0,(.75,-4.9,1.62),(sx+.30,0,.82),(sx,-.62,sz)),(70,(.15,-3.9,1.22),(sx+.12,0,.70),(sx,-.36,sz)),(112,(-.22,-2.7,.86),(sx+.04,0,.56),(sx,-.03,.42)),(168,(sx+.02,-1.25,.40),(sx+.02,0,.375),(sx,-.03,.38)))
# a tall frame sees less width, so the camera stays further back on a wider lens
TALL=((0,(.45,-4.9,1.55),(sx+.10,0,.82),(sx,-.62,sz)),(70,(.02,-4.0,1.22),(sx+.04,0,.72),(sx,-.36,sz)),(112,(-.25,-3.3,.90),(sx+.02,0,.58),(sx,-.03,.42)),(168,(sx+.02,-2.62,.42),(sx+.02,0,.40),(sx,-.03,.38)))
import os; V=os.environ.get('TALL')=='1'
if V: cam.lens=35
for f,c,a,fo in(TALL if V else WIDE):
    for o,v in((C,c),(aim,a),(foc,fo)): o.location=v; o.keyframe_insert('location',frame=f)
S.render.engine='CYCLES'; cy=S.cycles; cy.samples=samples; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.denoising_quality='FAST'; cy.denoising_prefilter='FAST'; cy.max_bounces=3; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.08; S.render.use_persistent_data=True
S.render.resolution_x,S.render.resolution_y=(1080,1920) if V else (1920,1080); S.render.resolution_percentage=pct; S.render.use_motion_blur=False; S.render.motion_blur_shutter=.4
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=.35
S.render.image_settings.file_format='PNG'; S.render.threads_mode='AUTO'
fl=[int(x) for x in frames.split(',')] if ',' in frames else (range(*[int(x) for x in frames.split('-')]) if '-' in frames else [int(frames)])
import os
for f in fl:
    q=f'{outp}/{f:04d}.png'
    if os.path.exists(q): continue
    S.frame_set(f); S.render.filepath=q; bpy.ops.render.render(write_still=True)
