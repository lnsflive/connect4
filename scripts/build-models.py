"""Build the original four-in-a-row set and export the two web models."""

from math import cos, sin, tau
from pathlib import Path
from mathutils import Quaternion
import bpy

ROOT = Path(__file__).resolve().parents[1]
MODEL_DIR = ROOT / "models"
SEGMENTS = 32


def material(name, hex_color, metallic=0.0, roughness=0.38):
    def linear(byte):
        channel = int(byte, 16) / 255
        return ((channel + 0.055) / 1.055) ** 2.4 if channel > 0.04045 else channel / 12.92

    color = tuple(linear(hex_color[i:i + 2]) for i in (0, 2, 4)) + (1.0,)
    result = bpy.data.materials.new(name)
    result.diffuse_color = color
    result.use_nodes = True
    shader = result.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = color
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return result


def mesh_object(name, vertices, faces, materials, slots):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for item in materials:
        mesh.materials.append(item)
    for polygon, slot in zip(mesh.polygons, slots):
        polygon.material_index = slot
        polygon.use_smooth = slot != 0
    return obj


def ring_faces(start, rings):
    return [
        (start + ring * SEGMENTS + step, start + ring * SEGMENTS + following,
         start + (ring + 1) * SEGMENTS + following, start + (ring + 1) * SEGMENTS + step)
        for ring in range(rings - 1)
        for step in range(SEGMENTS)
        for following in [(step + 1) % SEGMENTS]
    ]


def faceplate(name, sign, materials):
    vertices, faces, slots = [], [], []
    # Successive rings form the square sheet, lip and recessed wall of each opening.
    profile = [(None, 0.44), (0.422, 0.44), (0.395, 0.48),
               (0.352, 0.48), (0.326, 0.43), (0.326, 0.21)]
    for x in range(-3, 4):
        for row in range(6):
            start = len(vertices)
            for radius, depth in profile:
                for step in range(SEGMENTS):
                    angle = tau * (step / SEGMENTS + 0.125)
                    u, v = cos(angle), sin(angle)
                    extent = radius if radius is not None else 0.5 / max(abs(u), abs(v))
                    vertices.append((x + u * extent, -sign * depth, 0.72 + row + v * extent))
            quads = ring_faces(start, len(profile))
            faces.extend(quads if sign == 1 else [quad[::-1] for quad in quads])
            slots.extend(slot for slot in (0, 1, 1, 1, 2) for _ in range(SEGMENTS))
    return mesh_object(name, vertices, faces, materials, slots)


def block(name, center, size, surface, edge=0.08):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(surface)
    bevel = obj.modifiers.new("Rounded edges", "BEVEL")
    bevel.width = edge
    bevel.segments = 3
    return obj


def chip(surface, rim):
    profile = [
        (0.20, -0.125), (0.245, -0.125), (0.26, -0.15), (0.31, -0.15),
        (0.354, -0.126), (0.369, -0.08), (0.369, 0.08), (0.354, 0.126),
        (0.31, 0.15), (0.26, 0.15), (0.245, 0.125), (0.20, 0.125),
    ]
    vertices = [
        (radius * cos(tau * step / SEGMENTS), depth, radius * sin(tau * step / SEGMENTS))
        for radius, depth in profile
        for step in range(SEGMENTS)
    ]
    faces = ring_faces(0, len(profile))
    faces.extend([tuple(range(SEGMENTS))[::-1], tuple(range(len(vertices) - SEGMENTS, len(vertices)))])
    faces = [face[::-1] for face in faces]
    slots = [slot for slot in (1, 2, 1, 1, 2, 2, 2, 1, 1, 2, 1) for _ in range(SEGMENTS)]
    return mesh_object("Chip", vertices, faces, [surface, surface, rim], [*slots, 0, 0])


def export(name, objects):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(MODEL_DIR / f"{name}.glb"), export_format="GLB",
        use_selection=True, export_apply=True,
    )


bpy.ops.wm.read_factory_settings(use_empty=True)
MODEL_DIR.mkdir(parents=True, exist_ok=True)
case = material("Indigo enamel", "303E8F", 0.18)
lip = material("Machined rim", "6178D6", 0.24)
liner = material("Slot liner", "222854")
feet = material("Dark housing", "222648", 0.15)
trim = material("Brushed nickel", "A3B1E5", 0.52)
ivory = material("Chip face", "FFFFFF", 0.12, 0.28)
edge = material("Chip edge", "FFFFFF", 0.31, 0.30)
board = [
    faceplate("Front plate", 1, [case, lip, liner]),
    faceplate("Rear plate", -1, [case, lip, liner]),
    block("Lower housing", (0, 0, 0.17), (7.35, 1.05, 0.27), case),
    block("Left cap", (-3.58, 0, 3.28), (0.22, 1.04, 6.23), case),
    block("Right cap", (3.58, 0, 3.28), (0.22, 1.04, 6.23), case),
    block("Front rail", (0, -0.33, 6.24), (7.34, 0.30, 0.12), lip, 0.05),
    block("Rear rail", (0, 0.33, 6.24), (7.34, 0.30, 0.12), lip, 0.05),
]
for x in (-2.85, 2.85):
    board.append(block("Foot", (x, 0, 0.03), (1.37, 1.64, 0.17), feet))
    board.append(block("Nickel inlay", (x, -0.83, 0.035), (0.93, 0.025, 0.035), trim, 0.008))
for divider in range(-3, 3):
    board.append(block("Slot divider", (divider + 0.5, 0, 6.17), (0.07, 0.43, 0.17), liner, 0.025))

token = chip(ivory, edge)
export("board", board)
export("chip", [token])
token.location.x = 5.0
bpy.ops.object.select_all(action="DESELECT")
token.select_set(True)
bpy.context.view_layer.objects.active = token
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active.region_3d
            view.view_location = (0.7, 0.0, 3.1)
            view.view_rotation = Quaternion((0.94, 0.34, 0.0, 0.0))
            view.view_distance = 12
            area.spaces.active.shading.color_type = "MATERIAL"
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "models" / "connect-four.blend"))
