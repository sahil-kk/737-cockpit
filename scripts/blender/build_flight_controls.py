"""Build neutral 737-style dual control wheels and rudder/toe-brake pedals.

Run: blender --background --python scripts/blender/build_flight_controls.py
Coordinates use the existing cockpit source's Blender frame (Z up, -Y forward).
The 737 yoke dimensions in the references are scaled to the source model, not
presented as full-size or certified dimensions. No flight dynamics are implied.
"""
from pathlib import Path
import math
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, metallic=0, roughness=.65):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    return mat


GRAPHITE = material('Wheel and pedal graphite', (.052, .059, .063), .12)
GRIP = material('Rubber hand grips', (.022, .026, .028), 0, .88)
METAL = material('Satin alloy', (.27, .29, .29), .65, .38)
BLACK = material('Switch caps', (.015, .019, .021), .04)
WHITE = material('Switch lettering', (.73, .74, .70))


def root(name, position, parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = position
    if parent:
        obj.parent = parent
    return obj


def box(name, size, position, mat, parent, radius=.002):
    bpy.ops.mesh.primitive_cube_add(size=1, location=position)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.parent = parent
    obj.data.materials.append(mat)
    if radius:
        bevel = obj.modifiers.new('Rounded edges', 'BEVEL')
        bevel.width = min(radius, min(size) * .4)
        bevel.segments = 3
        obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return obj


def rod(name, start, end, radius, mat, parent):
    a, b = Vector(start), Vector(end)
    mid = (a + b) / 2
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=radius, depth=(b-a).length, location=mid)
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = (b-a).to_track_quat('Z', 'Y').to_euler()
    obj.parent = parent
    obj.data.materials.append(mat)
    bevel = obj.modifiers.new('Soft rim', 'BEVEL')
    bevel.width = radius * .3
    bevel.segments = 2
    obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return obj


def tube(name, points, radius, mat, parent):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 24
    curve.bevel_depth = radius
    curve.bevel_resolution = 4
    spline = curve.splines.new('BEZIER')
    spline.bezier_points.add(len(points) - 1)
    for point, position in zip(spline.bezier_points, points):
        point.co = position
        point.handle_left_type = 'AUTO'
        point.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    curve.materials.append(mat)
    return obj


for seat, x in [('Captain', .18), ('FirstOfficer', -.18)]:
    # Wheel silhouette: broad twin upper horns, narrower lower rim and central hub.
    # Wheel plane faces the seat (-Y), with a sloping column below it.
    station = root(seat + '_flight_controls', (x, 0, 0))
    # Move only the column and wheel 0.02 toward the forward panel (-Y).
    # Rudder/toe-brake tracks below remain in their original positions.
    box(seat + '_column_boot', (.075, .085, .023), (0, -.785, .68), GRAPHITE, station, .009)
    rod(seat + '_control_column', (0, -.789, .69), (0, -.689, 1.015), .017, METAL, station)
    rod(seat + '_column_shroud', (0, -.763, .78), (0, -.703, .985), .022, GRAPHITE, station)
    wheel = root(seat + '_wheel_roll_pivot', (0, -.673, 1.048), station)
    wheel['controlId'] = 'yoke' + seat
    box(seat + '_hub', (.064, .023, .050), (0, 0, 0), GRAPHITE, wheel, .012)
    box(seat + '_horn_bridge', (.098, .021, .019), (0, -.002, .049), GRAPHITE, wheel, .009)
    tube(seat + '_rim', [(-.040, 0, -.028), (-.069, 0, -.016), (-.075, 0, .024),
                            (-.067, 0, .079), (-.039, 0, .080), (0, 0, .052),
                            (.039, 0, .080), (.067, 0, .079), (.075, 0, .024),
                            (.069, 0, -.016), (.040, 0, -.028)], .008, GRIP, wheel)
    for sign, hand in [(-1, 'left'), (1, 'right')]:
        box(seat + '_' + hand + '_thumb_rest', (.029, .013, .016),
            (sign * .051, -.014, .045), GRAPHITE, wheel, .005)
        box(seat + '_' + hand + '_trim_switch', (.013, .006, .009),
            (sign * .051, -.024, .055), BLACK, wheel, .002)
        box(seat + '_' + hand + '_switch_mark', (.005, .001, .002),
            (sign * .051, -.028, .056), WHITE, wheel, .0004)
    box(seat + '_hub_badge', (.032, .002, .014), (0, -.013, .003), METAL, wheel, .003)

    # Four independent footplates. Toe-brake plates pivot above the rudder
    # pedal hinge; roots are named for later binding to a braking model.
    box(seat + '_pedal_track', (.19, .20, .009), (0, -.831, .579), GRAPHITE, station, .004)
    for side, offset in [('left', -.050), ('right', .050)]:
        pedal = root(seat + '_' + side + '_rudder_pivot', (offset, -.849, .592), station)
        pedal['controlId'] = 'rudder' + seat + side.title()
        rod(seat + '_' + side + '_pedal_arm', (0, .024, -.005), (0, -.012, .069), .007, METAL, pedal)
        box(seat + '_' + side + '_pedal_lower', (.064, .012, .069),
            (0, -.021, .049), METAL, pedal, .007)
        brake = root(seat + '_' + side + '_toe_brake_pivot', (0, -.024, .082), pedal)
        brake['controlId'] = 'brake' + seat + side.title()
        box(seat + '_' + side + '_brake_plate', (.063, .014, .043),
            (0, -.002, .017), METAL, brake, .006)
        for stripe in range(3):
            box(seat + '_' + side + '_brake_grip_' + str(stripe), (.048, .002, .003),
                (0, -.010, .006 + stripe * .012), GRIP, brake, .0008)
        rod(seat + '_' + side + '_hinge', (-.035, -.014, 0),
            (.035, -.014, 0), .004, BLACK, brake)

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'assets/blender/flight-controls.blend'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/models/flight-controls.glb'),
                          export_format='GLB', use_selection=True, export_apply=True,
                          export_extras=True)
