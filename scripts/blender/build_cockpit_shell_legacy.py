"""Archived mixed-scale enclosure. Do not use to build the current airframe.

Run: blender --background --python scripts/blender/build_cockpit_shell.py
Coordinates match the source GLB (Blender Z up and -Y forward). This is an
original, approximate interior, not an aircraft-certified reconstruction.
"""
from pathlib import Path
import math
import random
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, metallic=0, roughness=.7, alpha=1):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, alpha)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, alpha)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Alpha'].default_value = alpha
    if alpha < 1:
        mat.surface_render_method = 'DITHERED'
    return mat


FRAME = material('Window frame charcoal', (.095, .106, .112), .15)
TRIM = material('Interior warm grey', (.29, .30, .29), .02, .84)
SIDE = material('Sidewall dark grey', (.16, .175, .18), .05, .79)
FLOOR = material('Non-slip floor', (.095, .10, .105), 0, .96)
CARPET = material('Footwell carpet', (.065, .073, .077), 0, 1)
PANEL = material('Instrument carrier', (.075, .084, .09), .10)
EDGE = material('Panel edge satin', (.19, .205, .21), .35, .52)
GLASS = material('Unpowered flight display', (.006, .014, .021), .08, .24)
WINDOW = material('Neutral cockpit glazing', (.47, .55, .56), 0, .18, .075)
GASKET = material('Window elastomer seal', (.025, .028, .029), 0, .94)
HEADLINER = material('Moulded roof liner', (.47, .46, .42), 0, .88)
FASTENER = material('Trim fasteners', (.28, .29, .28), .35, .66)
STENCIL = material('Escape equipment red stencil', (.34, .045, .035), 0, .9)
PLACARD = material('Equipment placard white', (.73, .73, .68), 0, .9)
SEAT = material('Crew seat fabric', (.12, .145, .15), 0, .96)
fabric_rng = random.Random(737)
fabric = bpy.data.images.new('Grey sheepskin upholstery grain', width=256, height=256)
pixels = []
for _ in range(256*256):
    value = .53 + fabric_rng.uniform(-.10,.10)
    pixels.extend((value, value*.98, value*.93, 1))
fabric.pixels = pixels
fabric.filepath_raw = str(ROOT/'assets/blender/seat-fabric.png')
fabric.file_format = 'PNG'; fabric.save()
tex = SEAT.node_tree.nodes.new('ShaderNodeTexImage'); tex.image=fabric
SEAT.node_tree.links.new(tex.outputs['Color'],SEAT.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
SEAT_EDGE = material('Seat shell', (.065, .072, .077), .06)


def box(name, dims, location, mat, bevel=.002):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new('Edge radii', 'BEVEL')
        mod.width = min(bevel, min(dims) * .4)
        mod.segments = 3
        obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return obj


def beam(name, a, b, width, mat):
    a, b = Vector(a), Vector(b)
    obj = box(name, (width, width, (b-a).length), (a+b)/2, mat, width * .14)
    obj.rotation_euler = (b-a).to_track_quat('Z', 'Y').to_euler()
    return obj


def quad(name, corners, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(corners, [], [tuple(range(len(corners)))])
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def skin(name, corners, mat, depth=.006):
    """Solid, double-faced liner, rather than a floating open frame."""
    obj = quad(name, corners, mat)
    solid = obj.modifiers.new('Liner thickness', 'SOLIDIFY')
    solid.thickness = depth
    return obj


def ring(name, corners, outer_scale, inner_scale, mat, normal, offset=0):
    points = [Vector(p) for p in corners]
    center = sum(points, Vector()) / len(points)
    vertices = [center+(p-center)*factor+normal*offset
                for factor in (outer_scale, inner_scale) for p in points]
    count = len(points)
    faces = [(i, (i+1) % count, (i+1) % count+count, i+count) for i in range(count)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(mat)
    solid = obj.modifiers.new('Recessed surround thickness', 'SOLIDIFY')
    solid.thickness = .006
    bevel = obj.modifiers.new('Moulded surround radii', 'BEVEL')
    bevel.width, bevel.segments = .003, 3
    return obj


def aperture(name, side, number, corners):
    points = [Vector(p) for p in corners]
    center = sum(points, Vector()) / 4
    normal = (points[1]-points[0]).cross(points[3]-points[0]).normalized()
    if normal.dot(Vector((0, -.55, 1.32))-center) < 0:
        normal.negate()
    glass = quad(name, corners, WINDOW)
    glass['windowNumber'], glass['seatSide'] = number, side
    glass['apertureCorners'] = [list(p) for p in corners]
    ring(name+' structural surround', corners, 1.20, 1.045, TRIM, normal, .003)
    ring(name+' dark reveal', corners, 1.065, .985, FRAME, normal, .007)
    ring(name+' glazing gasket', corners, 1.012, .980, GASKET, normal, .011)
    # Visible perimeter fasteners, not a coarse rectangular extrusion.
    for edge in range(4):
        a, b = points[edge], points[(edge+1) % 4]
        for t in (.20, .50, .80):
            point = a.lerp(b, t)
            point = center+(point-center)*1.10+normal*.013
            bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=6, radius=.0018, location=point)
            screw = bpy.context.object
            screw.name = name+' surround screw '+str(edge)+' '+str(t)
            screw.data.materials.append(FASTENER)
    return points


def roof_label(name, body, parent, location):
    curve = bpy.data.curves.new(name, 'FONT')
    curve.body, curve.align_x, curve.align_y = body, 'CENTER', 'CENTER'
    curve.size, curve.extrude = .009, .00002
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = location
    obj.rotation_euler = (math.pi, 0, 0)
    curve.materials.append(STENCIL)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)


# Floor, forward bulkhead and shallow footwell. Everything stays behind the
# existing yoke boots and forward-mounted panel controls.
box('Cabin floor', (.95, 1.51, .027), (0, -.27, .492), FLOOR, .015)
box('Captain footwell carpet', (.315, .47, .003), (.23, -.77, .509), CARPET, .008)
box('First officer footwell carpet', (.315, .47, .003), (-.23, -.77, .509), CARPET, .008)
box('Forward lower pressure bulkhead', (.93, .025, .50), (0, -.992, .745), SIDE, .018)
for sign in (-1, 1):
    side = 'Captain' if sign > 0 else 'FirstOfficer'
    x = sign * .474
    box(side + ' lower sidewall', (.025, 1.31, .71), (x, -.29, .87), SIDE, .012)
    box(side + ' side-console ledge', (.125, .80, .029), (sign * .41, -.34, 1.019), PANEL, .01)
    box(side + ' sidewall cap', (.080, 1.30, .020), (sign * .455, -.30, 1.232), TRIM, .006)
    for y in (-.69, -.51, -.33):
        box(side + ' side-console inset', (.065, .082, .002),
            (sign * .407, y, 1.036), EDGE, .004)
        box(side + ' side-console switchwell', (.049, .058, .002),
            (sign * .407, y, 1.038), PANEL, .003)

    # Seat backs are aft of the virtual pilot's eye (y=-.55): no camera clip.
    # IPECO construction reference: separate tracks, open lifting linkage,
    # sculpted upholstery, folding armrests and five-point harness; not boxes
    # stacked on a solid pedestal. Proportions estimated for this scaled shell.
    cx = sign * .205
    for dx in (-.082, .082):
        box(side+' seat floor track', (.018,.34,.012), (cx+dx,-.27,.542), EDGE, .002)
        box(side+' seat track runner', (.012,.18,.025), (cx+dx,-.27,.559), SEAT_EDGE, .003)
        beam(side+' seat lifting diagonal', (cx+dx,-.36,.574), (cx+dx,-.16,.773), .014, EDGE)
        beam(side+' seat lifting crosslink', (cx+dx,-.16,.574), (cx+dx,-.36,.773), .014, EDGE)
    box(side+' seat pan frame', (.215,.245,.021), (cx,-.28,.78), SEAT_EDGE, .007)
    box(side+' seat cushion', (.212,.235,.055), (cx,-.285,.812), SEAT, .022)
    for dx in (-.091,.091):
        box(side+' seat cushion bolster', (.032,.217,.062), (cx+dx,-.28,.823), SEAT, .014)
        beam(side+' seat back metal spine', (cx+dx,-.154,.77), (cx+dx,-.098,1.23), .013, EDGE)
        back = box(side+' seat back side bolster', (.039,.057,.295), (cx+dx,-.112,1.016), SEAT, .016)
        back.rotation_euler.x=-.12
        beam(side+' seat armrest support', (cx+dx,-.131,.87), (cx+dx*1.28,-.21,.96), .012, EDGE)
        box(side+' seat armrest pad', (.033,.172,.025), (cx+dx*1.28,-.225,.967), SEAT_EDGE, .009)
        box(side+' seat adjustment handle', (.016,.045,.013), (cx+dx*1.35,-.306,.765), SEAT_EDGE, .004)
    back=box(side+' seat back upholstery', (.151,.049,.31), (cx,-.101,1.015), SEAT, .018)
    back.rotation_euler.x=-.12
    box(side+' seat lumbar pad', (.147,.029,.067), (cx,-.14,.906), SEAT, .014)
    box(side+' seat headrest', (.167,.057,.095), (cx,-.082,1.216), SEAT, .019)
    # Webbing is laid on the cushion/back, rather than floating in front.
    for dx in (-.042,.042):
        strap=box(side+' seat shoulder harness', (.013,.003,.252), (cx+dx,-.145,1.038), SEAT_EDGE, .001)
        strap.rotation_euler.x=-.12
        box(side+' seat lap belt', (.065,.012,.004), (cx+dx,-.267,.846), SEAT_EDGE, .001)
    box(side+' seat harness buckle', (.023,.017,.009), (cx,-.267,.85), EDGE, .003)
    box(side+' seat crotch strap', (.012,.065,.003), (cx,-.315,.843), SEAT_EDGE, .001)
    box(side + ' headrest', (.19, .08, .103), (sign * .205, -.083, 1.33), SEAT, .024)
    box(side + ' outer armrest', (.050, .24, .040),
        (sign * .366, -.29, .965), SEAT_EDGE, .014)

# Behind the front/overhead modules: avoid a solid slab through the pilot's view.
box('Front instrument backing', (.92, .033, .284), (0, -.951, 1.116), PANEL, .017)
# The contoured glareshield and all six display units belong to front-panel.glb.
box('Centre pedestal understructure', (.181, .45, .33), (0, -.57, .859), PANEL, .014)
box('Centre pedestal raised shoulder', (.20, .39, .017), (0, -.557, 1.033), EDGE, .006)
box('Pedestal aft end cap', (.201, .022, .36), (0, -.34, .85), PANEL, .008)

# Six joined NG apertures: paired No.1 windscreens, No.2 sliding side windows
# and No.3 aft fixed side windows. No eyebrow windows on this modeled variant.
# Shared corner coordinates make the windscreen/sidewindow junction continuous.
center_bottom, center_top = (0, -1.064, 1.338), (0, -.845, 1.633)
beam('Windscreen centre structural pillar', center_bottom, center_top, .020, TRIM)
beam('Windscreen centre gasket', (0,-1.068,1.338), (0,-.849,1.633), .008, GASKET)
for sign, name in ((1, 'Captain'), (-1, 'FirstOfficer')):
    a = (sign*.405, -1.010, 1.338)
    b = (sign*.345, -.815, 1.625)
    c = (sign*.495, -.585, 1.285)
    d = (sign*.475, -.425, 1.605)
    e = (sign*.515, -.200, 1.285)
    f = (sign*.490, -.180, 1.590)
    aperture('Front windshield pane '+name, name, 1, [center_bottom, a, b, center_top])
    aperture(name+' side window pane', name, 2, [a, c, d, b])
    aperture(name+' aft fixed window pane', name, 3, [c, e, f, d])
    beam(name+' windscreen corner post', a, b, .028, TRIM)
    beam(name+' side window structural post', c, d, .028, TRIM)
    beam(name+' aft window structural post', e, f, .032, TRIM)
    # The broad sill and cheek connect the aperture to the instrument panel,
    # rather than leaving sky-visible gaps below the window or behind the MIP.
    skin(name+' windscreen lower cheek', [center_bottom, a,
         (sign*.455,-.940,1.281), (0,-.975,1.281)], PANEL)
    skin(name+' window sill transition', [a, c,
         (sign*.482,-.585,1.230), (sign*.455,-.940,1.230)], TRIM)
    skin(name+' aft window sill transition', [c, e,
         (sign*.474,-.200,1.230), (sign*.482,-.585,1.230)], TRIM)
    beam(name+' sliding window lower track', a, c, .012, EDGE)
    beam(name+' sliding window upper track', b, d, .011, EDGE)
    for idx, (p0, p1) in enumerate([
        ((sign*.478,-.640,1.348), (sign*.456,-.640,1.348)),
        ((sign*.456,-.640,1.348), (sign*.456,-.555,1.348)),
        ((sign*.456,-.555,1.348), (sign*.482,-.555,1.348)),
    ]):
        beam(name+' window grab rail '+str(idx), p0, p1, .006, FRAME)
    # Solid curved shoulder beside the fixed glass, extending into the rear wall.
    skin(name+' aft upper sidewall', [e, (sign*.505,.345,1.285),
         (sign*.480,.345,1.590), f], HEADLINER, .010)
    skin(name+' rear shoulder liner', [(sign*.474,-.200,1.230),
         (sign*.474,.345,1.230), (sign*.505,.345,1.285), e], TRIM)
    # Equipment access door on the shoulder behind the fixed side window.
    box(name+' spare bulbs access panel', (.007,.17,.19),
        (sign*.491,-.075,1.422), TRIM, .004)
    box(name+' spare bulbs placard', (.001,.10,.022),
        (sign*.486,-.075,1.486), PLACARD, .001)
    curve = bpy.data.curves.new(name+' spare bulbs caption', 'FONT')
    curve.body, curve.size, curve.align_x, curve.align_y = 'SPARE BULBS', .006, 'CENTER', 'CENTER'
    label = bpy.data.objects.new(name+' spare bulbs caption', curve)
    bpy.context.collection.objects.link(label)
    label.location = (sign*.485,-.075,1.486)
    label.rotation_euler = (math.pi/2,0,-sign*math.pi/2)
    curve.materials.append(FRAME)
    bpy.context.view_layer.objects.active = label
    label.select_set(True)
    bpy.ops.object.convert(target='MESH')
    label.select_set(False)
    beam(name+' spare bulbs pull top', (sign*.484,-.133,1.445),
         (sign*.473,-.133,1.424), .005, FRAME)
    beam(name+' spare bulbs pull grip', (sign*.473,-.133,1.424),
         (sign*.473,-.133,1.360), .005, FRAME)
    # Lower sidewall service-panel seams and the molded stowage pocket.
    box(name+' sidewall service panel', (.005,.28,.21), (sign*.457,-.26,1.10), TRIM, .008)
    box(name+' map pocket backing', (.006,.21,.13), (sign*.449,-.45,.94), FRAME, .005)
    box(name+' map pocket front', (.018,.21,.07), (sign*.433,-.45,.91), TRIM, .004)

# Curved, narrowing roof liner joins the windshield header to the side-window
# shoulders and rear partition. The forward overhead stays below this surface.
stations = [(-.845,.345,1.625,1.718), (-.425,.475,1.605,1.755),
            (-.180,.490,1.590,1.770), (.345,.480,1.590,1.760)]
vertices, faces = [], []
fractions = [-1, -.78, -.48, 0, .48, .78, 1]
for y, width, edge_z, crown_z in stations:
    for fraction in fractions:
        vertices.append((width*fraction, y, edge_z+(crown_z-edge_z)*math.cos(abs(fraction)*math.pi/2)))
for row in range(len(stations)-1):
    for col in range(len(fractions)-1):
        i = row*len(fractions)+col
        faces.append((i, i+1, i+1+len(fractions), i+len(fractions)))
mesh = bpy.data.meshes.new('Curved ceiling liner')
mesh.from_pydata(vertices, [], faces)
mesh.update()
roof = bpy.data.objects.new('Ceiling crown', mesh)
bpy.context.collection.objects.link(roof)
mesh.materials.append(HEADLINER)
for polygon in mesh.polygons:
    polygon.use_smooth = True
roof.modifiers.new('Moulded roof shell thickness', 'SOLIDIFY').thickness = .012
for sign, name in ((1, 'Captain'), (-1, 'FirstOfficer')):
    skin(name+' windshield brow liner', [center_top, (sign*.345,-.815,1.625),
         (sign*.345,-.845,1.625), (0,-.845,1.718)], HEADLINER)
    skin(name+' upper window shoulder', [(sign*.345,-.815,1.625),
         (sign*.475,-.425,1.605), (sign*.370,-.425,1.650),
         (sign*.269,-.845,1.661)], HEADLINER)
    # 737 roof reference: escape-rope access hatch and perforated speaker cover.
    hatch_mount = bpy.data.objects.new(name+' roof hatch mount', None)
    bpy.context.collection.objects.link(hatch_mount)
    hatch_mount.location = (sign*.323,-.075,1.657)
    hatch_mount.rotation_euler.y = sign*.46
    hatch = box(name+' emergency rope access hatch', (.155,.21,.008), (0,0,0), TRIM, .012)
    hatch.parent = hatch_mount
    roof_label(name+' emergency rope stencil', 'EMERGENCY\nESCAPE\nROPE',
               hatch_mount, (0,-.045,-.0047))
    pull = box(name+' rope hatch recessed pull', (.040,.018,.006), (0,.022,-.006), FRAME, .003)
    pull.parent = hatch_mount
    speaker_mount = bpy.data.objects.new(name+' roof speaker mount', None)
    bpy.context.collection.objects.link(speaker_mount)
    speaker_mount.location = (sign*.316,-.340,1.656)
    speaker_mount.rotation_euler.y = sign*.46
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.027, depth=.014,
        location=(0,0,.005))
    speaker = bpy.context.object
    speaker.name = name+' roof speaker grille'
    speaker.parent = speaker_mount
    speaker.data.materials.append(SIDE)
    for ix in range(7):
        for iy in range(7):
            if (ix-3)**2+(iy-3)**2 > 9:
                continue
            hole = box(name+' speaker perforation '+str(ix)+' '+str(iy), (.0025,.0025,.0007),
                ((ix-3)*.006, (iy-3)*.006, -.0025), GASKET, .0003)
            hole.parent = speaker_mount
    for dx in (-.062,.062):
        for dy in (-.085,.085):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=6, radius=.002,
                location=(dx, dy, -.0046))
            bpy.context.object.name = name+' roof hatch fastener'
            bpy.context.object.parent = hatch_mount
            bpy.context.object.data.materials.append(FASTENER)
    cover_mount = bpy.data.objects.new(name+' roof inspection cover mount', None)
    bpy.context.collection.objects.link(cover_mount)
    cover_mount.location = (sign*.285,-.490,1.666)
    cover_mount.rotation_euler.y = sign*.42
    cover = box(name+' roof inspection cover', (.085,.065,.005), (0,0,0), TRIM, .002)
    cover.parent = cover_mount
    shroud = box(name+' roof fixture shroud', (.040,.020,.009), (0,0,-.006), PLACARD, .003)
    shroud.parent = cover_mount
    beam(name+' overhead cradle rail', (sign*.213,-.785,1.680),
         (sign*.213,-.310,1.700), .014, FRAME)

# Keep the carrier above the raised overhead; never place a slab through controls.
box('Overhead console upper carrier', (.42, .40, .012),
     (0, -.633, 1.695), FRAME, .005)

# A rear boundary completes the cockpit without placing a solid wall in front
# of the seats. A door-shaped darker recess is visible when looking aft.
rear_outline = [(-.480,.350,.519), (.480,.350,.519)]
rear_outline += [(x,.350,z) for x, _, z in reversed(vertices[-len(fractions):])]
skin('Rear cockpit partition', rear_outline, TRIM, .020)
box('Rear door recess', (.30, .004, .92), (0, .341, 1.008), FRAME, .009)
box('Rear door inner panel', (.267, .002, .84), (0, .337, 1.006), PANEL, .006)
box('Rear door handle', (.045, .008, .012), (.091, .331, 1.013), EDGE, .004)

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'assets/blender/cockpit-shell.blend'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/models/cockpit-shell.glb'),
                          export_format='GLB', use_selection=True,
                          export_apply=True, export_extras=True)
