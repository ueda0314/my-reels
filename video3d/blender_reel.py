"""Headless Blender renderer for the cinematic EV reel. Run inside Blender."""
import argparse
import json
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def args():
    p = argparse.ArgumentParser()
    p.add_argument("--slug", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--fps", type=int, default=24)
    p.add_argument("--width", type=int, default=720)
    p.add_argument("--height", type=int, default=1280)
    p.add_argument("--samples", type=int, default=12)
    p.add_argument("--preview", action="store_true")
    p.add_argument("--resume", action="store_true")
    p.add_argument("--engine", default="BLENDER_EEVEE_NEXT")
    return p.parse_args(sys.argv[sys.argv.index("--") + 1:])


def material(name, color, metallic=0, roughness=.45, emission=0):
    m = bpy.data.materials.new(name); m.diffuse_color = (*color, 1); m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metallic; b.inputs["Roughness"].default_value = roughness
    if emission:
        b.inputs["Emission Color"].default_value = (*color, 1); b.inputs["Emission Strength"].default_value = emission
    return m


def assign(o, mat):
    if mat: o.data.materials.append(mat)
    return o


def cube(name, location, dimensions, mat, bevel=.025, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location); o=bpy.context.object; o.name=name; o.dimensions=dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod=o.modifiers.new("Rounded edges", "BEVEL"); mod.width=bevel; mod.segments=3
        o.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    if parent: o.parent=parent
    return assign(o,mat)


def cylinder(name, loc, radius, depth, mat, parent=None, axis="Z", vertices=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=radius,depth=depth,location=loc)
    o=bpy.context.object;o.name=name
    if axis=="Y":o.rotation_euler.x=math.pi/2
    elif axis=="X":o.rotation_euler.y=math.pi/2
    for p in o.data.polygons:p.use_smooth=True
    if parent:o.parent=parent
    return assign(o,mat)


def sphere(name,loc,scale,mat,parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,location=loc)
    o=bpy.context.object;o.name=name;o.scale=scale
    for p in o.data.polygons:p.use_smooth=True
    if parent:o.parent=parent
    return assign(o,mat)


def empty(name, location=(0,0,0)):
    o=bpy.data.objects.new(name,None);bpy.context.scene.collection.objects.link(o);o.location=location;return o


def loft(name, sections, mat, parent):
    """Continuous, shaped automotive body skin, with closed tapered ends."""
    verts=[];faces=[];n=32
    for x, low, high, width in sections:
        for i in range(n):
            a=i*math.tau/n;h=(high+low)/2+math.sin(a)*(high-low)/2
            y=math.copysign(abs(math.cos(a))**.55,math.cos(a))*width
            verts.append((x,y,h))
    for j in range(len(sections)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n;faces.append((a,b,b+n,a+n))
    faces.extend([tuple(reversed(range(n))),tuple(range((len(sections)-1)*n,len(sections)*n))])
    data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update();o=bpy.data.objects.new(name,data)
    bpy.context.scene.collection.objects.link(o);o.parent=parent;assign(o,mat)
    for p in data.polygons:p.use_smooth=True
    sub=o.modifiers.new("Continuous body panels","SUBSURF");sub.levels=2;sub.render_levels=2
    return o


def linear(obj):
    if obj.animation_data and obj.animation_data.action:
        action=obj.animation_data.action
        if hasattr(action,"fcurves"):
            for fc in action.fcurves:
                for p in fc.keyframe_points:p.interpolation="LINEAR"


def key(obj,frame,loc=None,rotation=None,scale=None):
    if loc is not None:obj.location=loc;obj.keyframe_insert(data_path="location",frame=frame)
    if rotation is not None:obj.rotation_euler=rotation;obj.keyframe_insert(data_path="rotation_euler",frame=frame)
    if scale is not None:obj.scale=scale;obj.keyframe_insert(data_path="scale",frame=frame)


def car(start,end,power,space=False):
    paint=material("Silver pearlescent paint",(.21,.25,.29),.85,.22)
    b=paint.node_tree.nodes.get("Principled BSDF");b.inputs["Coat Weight"].default_value=.8;b.inputs["Coat Roughness"].default_value=.12
    black=material("Black plastic",(.008,.011,.014),.1,.4);glass=material("Tinted laminated glass",(.006,.012,.018),.18,.095)
    tire=material("Tire tread",(.016,.018,.019),0,.88);rim=material("Machined aluminum",(.53,.57,.60),.83,.25)
    white=material("LED headlamp",(.72,.88,1),.1,.16,3);red=material("Red tail lamp",(.65,.012,.018),.2,.2,1.8)
    root=empty("EV - animated chassis")
    if not space and power<5:
        shadow=bpy.data.materials.new('Soft contact shadow');shadow.use_nodes=True;n=shadow.node_tree.nodes;l=shadow.node_tree.links;n.clear()
        coords=n.new('ShaderNodeTexCoord');distance=n.new('ShaderNodeVectorMath');distance.operation='DISTANCE';distance.inputs[1].default_value=(.5,.5,0)
        ramp=n.new('ShaderNodeMapRange');ramp.inputs['From Min'].default_value=.15;ramp.inputs['From Max'].default_value=.52;ramp.inputs['To Min'].default_value=.67;ramp.inputs['To Max'].default_value=0
        trans=n.new('ShaderNodeBsdfTransparent');dark=n.new('ShaderNodeBsdfDiffuse');dark.inputs['Color'].default_value=(.002,.003,.004,1);mix=n.new('ShaderNodeMixShader');out=n.new('ShaderNodeOutputMaterial')
        l.new(coords.outputs['Generated'],distance.inputs[0]);l.new(distance.outputs['Value'],ramp.inputs['Value']);l.new(ramp.outputs[0],mix.inputs[0]);l.new(trans.outputs[0],mix.inputs[1]);l.new(dark.outputs[0],mix.inputs[2]);l.new(mix.outputs[0],out.inputs['Surface'])
        bpy.ops.mesh.primitive_plane_add(size=1,location=(0,0,.009));o=bpy.context.object;o.name='Ground contact shadow';o.parent=root;o.scale=(2.45,1.12,1);assign(o,shadow)
    loft("Sculpted body",[(-1.10,.11,.34,.28),(-1.01,.11,.43,.40),(-.71,.10,.48,.45),(-.42,.10,.45,.43),(0,.10,.43,.43),(.40,.10,.41,.44),(.72,.11,.39,.44),(.96,.12,.32,.37),(1.08,.14,.28,.25)],paint,root)
    loft("Dark glazing",[(-.73,.40,.43,.33),(-.53,.42,.56,.34),(-.31,.42,.67,.33),(.06,.42,.67,.32),(.30,.40,.57,.31),(.51,.39,.42,.34)],glass,root)
    loft("Roof panel",[(-.53,.55,.57,.28),(-.34,.63,.675,.30),(.05,.64,.68,.30),(.28,.56,.58,.29)],paint,root)
    for side in [-1,1]:
        cube("Front LED",(.98,side*.25,.32),(.055,.21,.032),white,.012,root)
        cube("Rear LED",(-.98,side*.26,.34),(.048,.21,.052),red,.015,root)
        cube("Mirror",(.23,side*.40,.52),(.12,.13,.065),paint,.026,root)
        cube("Door handle",(-.10,side*.416,.40),(.13,.015,.022),black,.008,root)
        cube("Rocker trim",(-.03,side*.415,.14),(1.14,.032,.045),black,.012,root)
        cube("B-pillar",(-.12,side*.322,.540),(.045,.024,.19),black,.012,root)
    cube("Front intake",(1.045,0,.175),(.07,.51,.095),black,.025,root)
    cube("Rear diffuser",(-1.0,0,.13),(.08,.50,.09),black,.015,root)
    for x in [-.65,.64]:
        for side in [-1,1]:
            w=empty("Rotating wheel",(x,side*.405,.185));w.parent=root
            cyl=cylinder("Rubber tire",(0,0,0),.184,.14,tire,w,"Y",48)
            cylinder("Rim face",(0,side*.076,0),.137,.018,rim,w,"Y",48)
            cylinder("Brake disc",(0,side*.09,0),.102,.012,black,w,"Y")
            for j in range(10):
                a=j*math.tau/10;o=cube("Alloy spoke",(.073*math.sin(a),side*.099,.073*math.cos(a)),(.022,.018,.128),rim,.004,w);o.rotation_euler.y=a
            cylinder("Wheel hub",(0,side*.104,0),.036,.017,rim,w,"Y")
            key(w,start,rotation=(0,0,0));key(w,end,rotation=(0,(end-start)*(.28+power*.22),0));linear(w)
    if space or power>=5:
        plume=material("Incandescent exhaust",(1,.21,.025),0,.2,8);core=material("White hot core",(1,.88,.48),0,.2,15)
        for j in range(5):
            o=sphere("Rocket exhaust",(-1.0-j*.21,0,.25),(.42,.13-j*.015,.13-j*.015),core if j<2 else plume,root)
            key(o,start,scale=(.36,.08,.08));key(o,(start+end)//2,scale=(.62,.15,.15));key(o,end,scale=(.38,.08,.08))
    if power>=3:
        sparkmat=material("Sparks",(1,.35,.045),0,.4,9);rng=random.Random(92)
        for i in range(24):
            a=cube("Hot fragment",(-.65+rng.uniform(-.2,.2),rng.uniform(-.55,.55),rng.uniform(.05,.26)),(.05+rng.random()*.17,.012,.012),sparkmat,.002,root)
            t=start+int(rng.random()*max(1,end-start-8));key(a,start,scale=(0,0,0));key(a,t,scale=(1,1,1));key(a,min(t+9,end),loc=(-1.8-rng.random()*.7,rng.uniform(-.8,.8),rng.uniform(.05,.7)),scale=(.05,.05,.05));linear(a)
        # Translucent billowing tire smoke expands behind the car as it accelerates.
        smoke=bpy.data.materials.new('Tire smoke');smoke.use_nodes=True;n=smoke.node_tree.nodes;l=smoke.node_tree.links;n.clear();tex=n.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=4;tex.inputs['Detail'].default_value=3
        volume=n.new('ShaderNodeVolumePrincipled');volume.inputs['Color'].default_value=(.72,.76,.79,1);multiply=n.new('ShaderNodeMath');multiply.operation='MULTIPLY';multiply.inputs[1].default_value=.50;l.new(tex.outputs['Fac'],multiply.inputs[0]);l.new(multiply.outputs[0],volume.inputs['Density']);output=n.new('ShaderNodeOutputMaterial');l.new(volume.outputs[0],output.inputs['Volume'])
        for i in range(5):
            p=sphere('Rolling smoke',(-.82-i*.09,(-1)**i*.30,.12+i*.025),(.20,.12,.10),smoke,root);key(p,start,scale=(.14,.09,.06));key(p,end,loc=(-1.5-i*.13,(-1)**i*.38,.20+i*.03),scale=(.40,.25,.19));linear(p)
    z0=0;z1=0;tilt=0
    if power>=5:z1=1.4;tilt=-.36
    if space:z0=.4;z1=1.45;tilt=-.3
    key(root,start,loc=(-.8,0,z0),rotation=(0,0,0));key(root,end,loc=(.95,0,z1),rotation=(0,tilt,0));linear(root)
    return root


def textured(name,m,scale,rough=.5):
    n=m.node_tree.nodes;l=m.node_tree.links;b=n.get("Principled BSDF");tex=n.new("ShaderNodeTexNoise");tex.inputs["Scale"].default_value=scale;tex.inputs["Detail"].default_value=3
    bump=n.new("ShaderNodeBump");bump.inputs["Strength"].default_value=rough;bump.inputs["Distance"].default_value=.025;l.new(tex.outputs["Fac"],bump.inputs["Height"]);l.new(bump.outputs["Normal"],b.inputs["Normal"])
    return m


def road(path,start,end,power):
    asphalt=textured("Textured asphalt",material("Asphalt",(.011,.013,.014),0,.91),110,.6)
    grass=textured("Grass verge",material("Grass",(.022,.042,.012),0,.95),50,.4)
    for m,lo,hi in [(asphalt,(.007,.009,.010,1),(.032,.037,.04,1)),(grass,(.008,.017,.004,1),(.058,.10,.025,1))]:
        n=m.node_tree.nodes;l=m.node_tree.links;tex=next(x for x in n if x.type=='TEX_NOISE');r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.2;r.color_ramp.elements[0].color=lo;r.color_ramp.elements[1].position=.8;r.color_ramp.elements[1].color=hi;l.new(tex.outputs['Fac'],r.inputs['Fac']);l.new(r.outputs['Color'],n.get('Principled BSDF').inputs['Base Color'])
    line=material("Road markings",(.76,.78,.77),0,.5);steel=material("Galvanized rail",(.36,.40,.43),.72,.4)
    cube("Road",(0,0,-.07),(130,5,.13),asphalt,.005);cube("Ground",(0,0,-.15),(140,75,.14),grass,0)
    for y in [-2.35,2.35]:cube("Edge paint",(0,y,.005),(120,.045,.01),line,0)
    markings=empty("Moving road stripe")
    for x in range(-45,46,3):cube("Lane dash",(x,0,.012),(1.38,.065,.015),line,0,markings)
    speed=3+power*5;key(markings,start,loc=(0,0,0));key(markings,end,loc=(-speed,0,0));linear(markings)
    guard=empty("Passing guardrail")
    cube("Rail",(0,2.65,.55),(100,.10,.16),steel,.035,guard)
    for x in range(-40,41,3):cube("Rail post",(x,2.65,.27),(.07,.09,.55),steel,.006,guard)
    key(guard,start,loc=(0,0,0));key(guard,end,loc=(-speed,0,0));linear(guard)
    plate=bpy.data.materials.new("Photographic mountain backdrop");plate.use_nodes=True;n=plate.node_tree.nodes;l=plate.node_tree.links;n.clear()
    image=n.new("ShaderNodeTexImage");image.image=bpy.data.images.load(str(path),check_existing=True);em=n.new("ShaderNodeEmission");out=n.new("ShaderNodeOutputMaterial");l.new(image.outputs['Color'],em.inputs['Color']);l.new(em.outputs[0],out.inputs['Surface'])
    bpy.ops.mesh.primitive_plane_add(size=1,location=(0,11,3.9),rotation=(math.pi/2,0,0));p=bpy.context.object;p.name="Mountain vista";p.scale=(42,14,1);assign(p,plate)
    key(p,start,loc=(-3,11,3.9));key(p,end,loc=(-3-speed*.15,11,3.9));linear(p)


def world(scene,space=False,garage=False):
    w=bpy.data.worlds.new("Environment");scene.world=w;w.use_nodes=True;n=w.node_tree.nodes;l=w.node_tree.links;bg=n.get("Background")
    if space:bg.inputs["Color"].default_value=(.006,.01,.025,1);bg.inputs["Strength"].default_value=.22
    elif garage:bg.inputs["Color"].default_value=(.11,.16,.22,1);bg.inputs["Strength"].default_value=.5
    else:
        sky=n.new("ShaderNodeTexSky");sky.sky_type="NISHITA";sky.sun_elevation=.55;sky.sun_rotation=2.0;l.new(sky.outputs[0],bg.inputs["Color"]);bg.inputs["Strength"].default_value=.35


def light(name,location,energy,size,target=(0,0,.3)):
    data=bpy.data.lights.new(name,"AREA");data.energy=energy;data.shape="DISK";data.size=size;o=bpy.data.objects.new(name,data);bpy.context.scene.collection.objects.link(o);o.location=location;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()


def camera(scene,start,end,loc1,loc2,target1,target2,lens=50):
    d=bpy.data.cameras.new("Tracking lens");d.lens=lens;o=bpy.data.objects.new("Tracking camera",d);scene.collection.objects.link(o);scene.camera=o
    for f,p,t in [(start,loc1,target1),(end,loc2,target2)]:
        o.location=p;o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();o.keyframe_insert(data_path="location",frame=f);o.keyframe_insert(data_path="rotation_euler",frame=f)
    linear(o)
    return o


def camera_cut(scene, frame, cam):
    marker=scene.timeline_markers.new(cam.name,frame=frame);marker.camera=cam


def moon():
    soil=textured("Lunar regolith",material("Moon soil",(.30,.29,.27),0,.97),20,.7)
    sphere("Moon",(1.4,4,1.0),(2.6,2.6,2.6),soil)
    rng=random.Random(10);rim=material("Crater shadow",(.16,.15,.14),0,.98)
    for _ in range(22):
        x=rng.uniform(-1.8,1.8);z=rng.uniform(-1.8,1.8);d=x*x+z*z
        if d>5:continue
        y=4-math.sqrt(2.6**2-d);r=rng.uniform(.07,.23);sphere("Crater detail",(1.4+x,y+.09,1+z),(r,.03,r),rim)


def garage():
    metal=textured("Workshop floor",material("Concrete",(.055,.063,.074),.05,.73),40,.4)
    cube("Workshop floor",(0,0,-.08),(16,16,.15),metal,0);cube("Workshop dark wall",(0,4,2),(18,.18,6),material("Wall",(.026,.038,.05),.1,.7),.005)
    for x in [-4,0,4]:cube("Illuminated strip",(x,3.89,2.1),(2.8,.035,.04),material("Strip light",(.62,.85,1),0,.3,3),.008)


def pack(name,loc,used=False):
    shell=material("Battery casing",(.07,.09,.11),.7,.38);cell=material("Cell jackets",(.27,.19,.09) if used else (.06,.22,.29),.45,.35);silver=material("Cell terminals",(.55,.58,.62),.8,.24)
    root=empty(name,loc);cube("Pack enclosure",(0,0,.08),(.95,.58,.16),shell,.02,root)
    for i in range(8):
        x=(i-3.5)*.105;cube("Cell module",(x,0,.25),(.093,.48,.22),cell,.014,root);cube("Terminal",(x,.17,.37),(.072,.065,.022),silver,.005,root)
    return root


def motor():
    root=empty("Motor cutaway");iron=material("Motor housing",(.14,.16,.18),.8,.29);alloy=material("Cooling fins",(.55,.58,.60),.75,.24);copper=material("Exposed copper windings",(.70,.20,.055),.67,.32)
    cylinder("Motor body",(0,0,.35),.29,.75,iron,root,"X",48)
    for i in range(10):cylinder("Cooling fin",(-.33+i*.073,0,.35),.315,.026,alloy,root,"X")
    cylinder("Shaft",(.48,0,.35),.087,.33,alloy,root,"X");cube("High-voltage connector",(.05,0,.66),(.29,.19,.12),copper,.025,root)
    return root


def diagnostic():
    root=empty("Battery diagnostic concept");black=material("Instrument shell",(.016,.024,.032),.35,.25);screen=material("Display glass",(.025,.055,.075),.1,.15);green=material("Display bars",(.03,.8,.72),0,.25,2)
    cube("Instrument enclosure",(0,0,.30),(.89,.40,.60),black,.045,root);cube("Display",(0,-.207,.35),(.76,.024,.34),screen,.014,root)
    for i in range(5):cube("Health bar",((i-2)*.125,-.226,.35),(.10,.012,.17),green,.009,root)
    red=material("Positive cable",(.51,.025,.035),0,.36)
    for x,m in [(-.27,black),(.27,red)]:
        c=bpy.data.curves.new("Lead","CURVE");c.dimensions='3D';c.bevel_depth=.016;s=c.splines.new('BEZIER');s.bezier_points.add(3)
        for p,co in zip(s.bezier_points,[(x,-.21,.12),(x,-.43,.08),(x*1.7,-.55,.045),(x*1.9,-.65,.025)]):p.co=co;p.handle_left_type=p.handle_right_type='AUTO'
        o=bpy.data.objects.new("Diagnostic lead",c);bpy.context.scene.collection.objects.link(o);o.parent=root;assign(o,m)
    return root


def build_scene(spec, start, end, opt, asset):
    ident=spec['id'];scene=bpy.data.scenes.new(ident);bpy.context.window.scene=scene
    scene.render.engine=opt.engine;scene.render.resolution_x=opt.width;scene.render.resolution_y=opt.height;scene.render.resolution_percentage=100
    scene.render.fps=opt.fps;scene.frame_start=start;scene.frame_end=end;scene.render.image_settings.file_format='JPEG';scene.render.image_settings.quality=93
    if opt.engine=='CYCLES':scene.cycles.samples=opt.samples;scene.cycles.use_denoising=True
    elif hasattr(scene,'eevee'):scene.eevee.taa_render_samples=opt.samples
    if hasattr(scene.render,'use_motion_blur'):scene.render.use_motion_blur=True;scene.render.motion_blur_shutter=.35
    scene.view_settings.view_transform='AgX'
    scene.view_settings.exposure=-.28
    power={'hook':0,'v400':1,'v800':2,'v1600':3,'v3200':4,'v6400':5,'predict':6}.get(ident)
    if power is not None:
        space=ident=='predict';world(scene,space=space)
        if space:moon()
        else:road(asset,start,end,power)
        light('Sun key',(2,-4,6),1850,5);light('Rim light',(-4,3,3),1400,4)
        if power>=4:
            scene.use_nodes=True;n=scene.node_tree.nodes;l=scene.node_tree.links;n.clear();layers=n.new('CompositorNodeRLayers');glow=n.new('CompositorNodeGlare');glow.glare_type='FOG_GLOW';output=n.new('CompositorNodeComposite');l.new(layers.outputs['Image'],glow.inputs['Image']);l.new(glow.outputs['Image'],output.inputs['Image'])
        car(start,end,power,space)
        # A different tracking angle at each increase in voltage.
        angles=[((3.8,-6.1,2.1),(4.3,-5.8,1.65)),((-4.0,-5.4,2.0),(-3.0,-6.0,1.6)),((4.0,-5.0,1.2),(4.4,-5.4,1.15)),((-3.8,-5.5,1.25),(-2.8,-5.9,1.65)),((2.6,-6.3,3.2),(3.2,-5.6,2.2)),((3.4,-7.2,2.9),(4.4,-6.7,3.0)),((3.2,-7.5,2.3),(4.6,-7.3,3.0))]
        p,q=angles[power];z=.55 if power<5 else 1.05
        cut=start+max(1,round((end-start)*.48));middle=(.05,0,.45 if power<5 else .82)
        cam1=camera(scene,start,cut,p,q,(-.6,0,.43),middle,lens=54 if power<5 else 46);camera_cut(scene,start,cam1)
        # Over-the-shoulder chase, low wheel-height and overhead angles alternate.
        alternate=[((-3.4,-5.4,.82),(-2.6,-5.3,.72)),((2.9,-5.3,.60),(4.0,-5.1,.69)),((-3.2,-4.9,2.9),(-2.2,-5.1,3.5)),((3.6,-5.3,.55),(4.1,-5.1,.84)),((-1.4,-5.1,4.8),(-.4,-5.4,4.3)),((-3.4,-6.6,.8),(-3.0,-6.5,1.4)),((-4.1,-7.0,1.1),(-3.0,-7.2,1.9))]
        a,b=alternate[power];cut2=end if power<5 else start+max(2,round((end-start)*.75))
        cam2=camera(scene,cut,cut2,a,b,middle,(.65,0,z),lens=47 if power<5 else 43);camera_cut(scene,cut,cam2)
        if power>=5 and cut2<end:
            c,d=((1.8,-7.5,1.2),(2.8,-7.3,2.6)) if power==5 else ((.8,-8.0,4.3),(2.0,-8.3,3.8))
            cam3=camera(scene,cut2,end,c,d,(.65,0,z),(1.0,0,z+.35),lens=40);camera_cut(scene,cut2,cam3)
        scene.camera=cam1
    else:
        world(scene,garage=True);garage();light('Studio softbox',(0,-3,6),1750,4);light('Edge softbox',(3,2,3),1100,3)
        if ident=='result':o=motor()
        elif ident in ('twist','question'):
            o=pack('Aged pack',(.40,0,0),True)
            if ident=='twist':pack('Healthy pack',(-.64,0,0))
        else:o=diagnostic();pack('Battery under diagnosis',(-.8,0,0))
        camera(scene,start,end,(2.3,-5.4,2.8),(1.8,-5.0,2.55),(-.20,0,.30),(-.20,0,.36),lens=52)
    return scene


def main():
    opt=args();out=Path(opt.out).resolve();out.mkdir(parents=True,exist_ok=True)
    spec=json.loads((out/'timed.json').read_text(encoding='utf-8'));asset=out.parent/'mountain.jpg'
    frames=out/'blender-frames';frames.mkdir(exist_ok=True);previews=out/'blender-sheet';previews.mkdir(exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True);all_scenes=[]
    for i,s in enumerate(spec['scenes']):
        start=round(s['start']*opt.fps)+1;end=round((s['start']+s['len'])*opt.fps)
        if end<start:end=start
        all_scenes.append(build_scene(s,start,end,opt,asset))
    bpy.context.window.scene=all_scenes[0];bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'ev-voltage.blend'))
    for scene in all_scenes:
        bpy.context.window.scene=scene
        if opt.preview:
            scene.frame_set((scene.frame_start+scene.frame_end)//2);scene.render.filepath=str(previews/f'{scene.name}.jpg');bpy.ops.render.render(write_still=True)
        elif not opt.resume:
            # Animation rendering retains the engine state between successive frames.
            scene.render.filepath=str(frames/'#####');bpy.ops.render.render(animation=True)
        else:
            for f in range(scene.frame_start,scene.frame_end+1):
                path=frames/f'{f:05d}.jpg'
                if opt.resume and path.is_file() and path.stat().st_size>1024:continue
                scene.frame_set(f);scene.render.filepath=str(path);bpy.ops.render.render(write_still=True)
    print('Blender renders completed',len(all_scenes),flush=True)


if __name__=='__main__':main()
