"""Seat construction transcribed from the user's six screenshots.
Metres; +Y aft. Shapes/ratios photo-derived, not certified physical dimensions.
Imported by the airframe builder; no scene reset or asset export here.
"""
import math
import bpy
from mathutils import Vector

def material(name, rgb, metal=0, rough=.65):
    m=bpy.data.materials.new(name); m.diffuse_color=(*rgb,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*rgb,1)
    p.inputs['Metallic'].default_value=metal; p.inputs['Roughness'].default_value=rough
    return m

def build_seat(name, location):
    grey=material(name+' seat cast grey',(.16,.18,.18),.2)
    black=material(name+' seat black upholstery',(.009,.012,.013),0,.48)
    brown=material(name+' seat brown harness',(.12,.068,.038),0,.95)
    steel=material(name+' seat satin buckles',(.45,.48,.47),.8,.3)
    rubber=material(name+' seat black armrest rubber',(.018,.022,.023),0,.85)
    rib_mat=material(name+' seat armrest dark ribs',(.065,.075,.077),0,.8)
    red=material(name+' seat red rear pocket',(.24,.027,.024),0,.8)
    root=bpy.data.objects.new(name+' reference seat',None); bpy.context.collection.objects.link(root)
    root.location=location; root['reference']='User Seat screenshots 2026-10-08, six views'
    root['dimensionStatus']='Screenshot proportions; no calibrated seat dimensions supplied'
    def box(part,dims,loc,mat=grey,bevel=.006,rot=(0,0,0)):
        bpy.ops.mesh.primitive_cube_add(); o=bpy.context.object; o.name=name+' '+part
        o.dimensions=dims; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        o.location=loc; o.rotation_euler=rot; o.parent=root; o.data.materials.append(mat)
        if bevel:
            b=o.modifiers.new('Reference edge radius','BEVEL'); b.width=min(bevel,min(dims)*.42); b.segments=4
            o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
        return o
    def prism(part,profile,thickness,axis,loc,mat=grey,bevel=.005):
        # Profile in Y/Z for side plates, or X/Z for rear/front shells.
        verts=[]
        for d in (-thickness/2,thickness/2):
            for a,b in profile: verts.append((d,a,b) if axis=='x' else (a,d,b))
        n=len(profile); faces=[tuple(reversed(range(n))),tuple(range(n,n*2))]
        faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        mesh=bpy.data.meshes.new(part); mesh.from_pydata(verts,[],faces); mesh.update()
        o=bpy.data.objects.new(name+' '+part,mesh); bpy.context.collection.objects.link(o)
        o.location=loc; o.parent=root; mesh.materials.append(mat)
        if bevel:
            b=o.modifiers.new('Cast edge radii','BEVEL'); b.width=bevel; b.segments=3
            o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
        return o
    def cylinder(part,rad,depth,loc,mat=grey,axis='x'):
        bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=rad,depth=depth)
        o=bpy.context.object; o.name=name+' '+part; o.location=loc; o.parent=root
        o.rotation_euler=(0,math.pi/2,0) if axis=='x' else (math.pi/2,0,0) if axis=='y' else (0,0,0)
        o.data.materials.append(mat)
        b=o.modifiers.new('Circular edge rounding','BEVEL'); b.width=.002; b.segments=3
        o.modifiers.new('Weighted normals','WEIGHTED_NORMAL'); return o
    def tube(part,points,radius,mat=steel):
        curve=bpy.data.curves.new(part,'CURVE'); curve.dimensions='3D'; curve.resolution_u=1
        curve.bevel_depth=radius; curve.bevel_resolution=3
        s=curve.splines.new('POLY'); s.points.add(len(points)-1)
        for p,co in zip(s.points,points): p.co=(*co,1)
        o=bpy.data.objects.new(name+' '+part,curve); bpy.context.collection.objects.link(o); o.parent=root
        curve.materials.append(mat); return o
    def strap(part,points,width=.018):
        verts=[]
        for x,y,z in points: verts.extend([(x-width/2,y,z),(x+width/2,y,z)])
        faces=[(i*2,i*2+1,i*2+3,i*2+2) for i in range(len(points)-1)]
        mesh=bpy.data.meshes.new(part); mesh.from_pydata(verts,[],faces); mesh.update()
        o=bpy.data.objects.new(name+' '+part,mesh); bpy.context.collection.objects.link(o); o.parent=root
        mesh.materials.append(brown); s=o.modifiers.new('Woven webbing thickness','SOLIDIFY'); s.thickness=.002
        return o
    def buckle(part,x,y,z):
        tube(part,[(x-.013,y,z-.008),(x-.012,y,z+.008),(x+.012,y,z+.008),
                   (x+.013,y,z-.008),(x-.013,y,z-.008)],.002)
        box(part+' tongue',(.014,.006,.013),(x,y-.002,z),steel,.001)

    # Tapered enclosed lifting base, not an exposed scissor stool.
    prism('seat tapered lifting base',[(-.105,.025),(.255,.025),(.24,.20),(.12,.38),
          (-.06,.38),(-.21,.27)],.40,'x',(0,0,0))
    for x in (-.14,.14):
        box('seat floor track',(.018,.40,.018),(x,.075,.017),steel,.002)
        prism('seat base inset',[(-.095,.065),(.21,.065),(.12,.27),(-.16,.27)],.006,'x',(x*1.44,0,0),grey,.003)
    box('seat pan frame',(.48,.51,.024),(0,-.025,.43),grey,.008)
    # One continuous cushion, not three detached pads. Concave plan perimeter
    # preserves the exposed front tray and the rounded inward-facing lobes.
    outline=[(-.225,.185),(.225,.185),(.238,.13),(.24,-.265),(.215,-.315),
             (.14,-.315),(.105,-.28),(.10,-.145),(.075,-.105),(-.075,-.105),
             (-.10,-.145),(-.105,-.28),(-.14,-.315),(-.215,-.315),(-.24,-.265),(-.238,.13)]
    verts=[(x,y,z) for top in (False,True) for x,y in outline
           for z in [(.497+.032*(y+.315)/.5) if top else .435]]
    count=len(outline)
    faces=[tuple(reversed(range(count))),tuple(range(count,count*2))]
    faces += [(i,(i+1)%count,(i+1)%count+count,i+count) for i in range(count)]
    mesh=bpy.data.meshes.new('Continuous U cushion'); mesh.from_pydata(verts,[],faces); mesh.update()
    cushion=bpy.data.objects.new(name+' seat cushion',mesh); bpy.context.collection.objects.link(cushion)
    cushion.parent=root; cushion['cushionOutlineMetres']=[list(p) for p in outline]; mesh.materials.append(black)
    bevel=cushion.modifiers.new('Rounded upholstered U perimeter','BEVEL'); bevel.width=.022; bevel.segments=6
    cushion.modifiers.new('Upholstery weighted normals','WEIGHTED_NORMAL')
    box('seat exposed notch tray',(.175,.19,.02),(0,-.244,.428),grey,.004)
    box('seat front tray face',(.185,.035,.049),(0,-.328,.411),grey,.004)
    for x in (-.048,.048):
        tube('seat front latch loop',[(x-.017,-.335,.427),(x-.017,-.335,.451),
             (x,-.326,.463),(x+.017,-.335,.451),(x+.017,-.335,.427)],.003)
        box('seat front latch plate',(.045,.038,.004),(x,-.29,.441),steel,.001)

    back=box('seat back grey shell',(.465,.065,.62),(0,.204,.824),grey,.020,(-.07,0,0))
    box('seat black back upholstery',(.422,.054,.595),(0,.141,.819),black,.021,(-.07,0,0))
    for x in (-.155,.155):
        box('seat lower back pocket',(.078,.010,.13),(x,.095,.657),black,.004)
    tube('seat back horizontal seam',[(-.21,.119,.94),(-.14,.117,.94),(-.10,.122,.98),
         (.10,.122,.98),(.14,.117,.94),(.21,.119,.94)],.0012,rubber)
    # Headrest: padded crossbar with two silver retaining bands and rear bracket.
    box('seat headrest support',(.255,.025,.10),(0,.226,1.178),grey,.004)
    prism('seat headrest',[(.25,1.215),(.18,1.215),(.135,1.23),(.12,1.265),
          (.127,1.32),(.152,1.357),(.18,1.366),(.25,1.366)],.42,'x',(0,0,0),black,.014)
    for x in (-.10,.10):
        tube('seat headrest retaining band',[(x,.26,1.36),(x,.18,1.369),(x,.15,1.36),
             (x,.124,1.321),(x,.117,1.265),(x,.132,1.228),(x,.18,1.212),(x,.26,1.216)],.0035,grey)
    box('seat headrest rear bracket',(.28,.055,.105),(0,.27,1.276),grey,.008)
    box('seat headrest bracket inset',(.105,.003,.020),(0,.301,1.276),rubber,.002)
    for x in (-.081,.081): cylinder('seat headrest mounting bolt',.010,.010,(x,.236,1.139),rubber,'z')

    for sign in (-1,1):
        x=sign*.245
        # Side cheek has large recline and lift bosses plus a quadrilateral linkage.
        prism('seat back side cheek',[(.20,.30),(.28,.32),(.29,.42),(.21,.61),
               (.26,.68),(.29,.80),(.265,1.11),(.173,1.145),(.115,.80),
               (-.035,.66),(.055,.62),(.11,.48)],.029,'x',(x,0,0))
        cylinder('seat recline pivot',.047,.031,(x,.181,.80))
        cylinder('seat recline dark hub',.028,.035,(x+sign*.003,.181,.80),rubber)
        cylinder('seat recline centre',.012,.039,(x+sign*.006,.181,.80),grey)
        cylinder('seat lift boss',.066,.045,(x,.164,.435))
        cylinder('seat lift boss cap',.052,.049,(x+sign*.004,.164,.435))
        for a in range(6):
            t=a*math.tau/6
            cylinder('seat lift boss fastener',.003,.051,(x+sign*.005,.164+math.sin(t)*.056,.435+math.cos(t)*.056),steel)
        # Connected linkage, not a crossed scissor or a solid pedestal slab.
        prism('seat lifting diagonal',[(-.16,.405),(-.135,.41),(-.08,.33),(.07,.34),
              (.16,.405),(.145,.425),(.05,.36),(-.105,.35)],.022,'x',(x,0,0),grey,.004)
        prism('seat lifting upper rail',[(-.18,.435),(.16,.445),(.17,.414),(-.17,.403)],.024,'x',(x,0,0),grey,.004)
        prism('seat linkage face',[(-.18,.435),(.10,.445),(.17,.408),(.075,.32),
              (-.105,.305),(-.16,.365)],.018,'x',(x,0,0),grey,.003)
        prism('seat linkage recessed panel',[(-.13,.400),(.066,.412),(.119,.391),
              (.055,.344),(-.09,.338)],.001,'x',(x+sign*.012,0,0),rib_mat,.001)
        for y,z in [(-.16,.405),(-.11,.31),(.16,.405)]:
            cylinder('seat linkage pivot',.023,.037,(x,y,z))
            cylinder('seat linkage dark centre',.012,.041,(x+sign*.004,y,z),rubber)
        # Short, square, grooved pads on flat metal shelves, as in all six views.
        box('seat armrest shelf',(.096,.18,.008),(x+sign*.048,.025,.652),grey,.002)
        box('seat armrest pad',(.086,.156,.043),(x+sign*.048,.025,.677),rubber,.005)
        for rib in range(7):
            box('seat armrest rib',(.074,.008,.006),(x+sign*.048,-.034+rib*.019,.701),rib_mat,.001)
        box('seat armrest end cap',(.063,.005,.033),(x+sign*.048,-.055,.677),grey,.002)
        tube('seat adjustment handle',[(x,-.09,.50),(x+sign*.040,-.06,.545),
               (x+sign*.040,.02,.51),(x,.03,.49)],.006,grey)
    # Brown webbing follows the pictured detached lap/shoulder layout.
    for sign in (-1,1):
        x=sign*.091
        strap('seat shoulder harness',[(x,.215,1.126),(x,.132,1.125),(x,.123,.99),
               (x,.112,.83),(x,.105,.733)])
        buckle('seat shoulder buckle',x,.118,.974)
        tube('seat shoulder D ring',[(x-.016,.107,.974),(x-.016,.107,.991),
             (x-.010,.107,1.001),(x+.010,.107,1.001),(x+.016,.107,.991),
             (x+.016,.107,.974),(x-.016,.107,.974)],.002)
        box('seat shoulder adjuster',(.026,.014,.030),(x,.115,.949),steel,.002)
        box('seat shoulder adjuster black tab',(.020,.008,.009),(x,.106,.941),rubber,.001)
        tube('seat shoulder end ring',[(x-.012,.102,.727),(x,.102,.712),
             (x+.012,.102,.727),(x+.009,.102,.736),(x-.009,.102,.736),(x-.012,.102,.727)],.002)
        strap('seat lap harness',[(sign*.22,.015,.49),(sign*.14,-.01,.519),(sign*.12,-.15,.519)],.016)
        buckle('seat lap buckle',sign*.12,-.15,.523)
        strap('seat crotch harness',[(sign*.05,-.27,.444),(sign*.05,-.12,.523),(sign*.05,.035,.523)],.017)
        buckle('seat crotch buckle',sign*.05,.04,.528)
    # Rear reference: red stowage pocket and black mechanism shroud with slots.
    box('seat red rear pocket',(.35,.081,.14),(0,.269,.937),red,.006)
    box('seat rear pocket recess',(.30,.003,.100),(0,.311,.937),red,.001)
    for z in (.874,1.0): box('seat rear pocket rim',(.35,.023,.014),(0,.320,z),red,.003)
    for x in (-.167,.167): box('seat rear pocket side rim',(.016,.023,.14),(x,.320,.937),red,.003)
    for x in (-.17,.17): box('seat rear pocket retaining rail',(.010,.068,.151),(x,.298,.937),grey,.002)
    box('seat rear mechanism shroud',(.29,.14,.39),(0,.298,.623),rubber,.028)
    for z in (.515,.533,.551): box('seat rear shroud slot',(.105,.004,.004),(0,.371,z),grey,.001)
    tube('seat rear grab bar',[(-.108,.374,.714),(0,.378,.707),(.108,.374,.714)],.003,grey)
    for x in (-.125,.125):
        for z in (.52,.69): cylinder('seat rear shroud fastener',.002,.004,(x,.371,z),steel,'y')
    recess=cylinder('seat rear base foot recess',.05,.004,(0,.253,.073),rubber,'y')
    recess.scale=(1.6,.28,1)
    return root
