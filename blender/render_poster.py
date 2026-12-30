"""
Renders a still of the Blender models (Dagim at his desk, the train, the robot) with Cycles.

    blender --background --factory-startup --python blender/render_poster.py -- <models_dir> <out.png> [width height samples] [--view poster|hero|front] [--save scene.blend]
"""
import bpy, math, os, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
MODELS, OUT = argv[0], argv[1]
W = int(argv[2]) if len(argv) > 2 and argv[2].isdigit() else 1600
H = int(argv[3]) if len(argv) > 3 and argv[3].isdigit() else 1000
SAMPLES = int(argv[4]) if len(argv) > 4 and argv[4].isdigit() else 96
VIEW = argv[argv.index('--view') + 1] if '--view' in argv else 'hero'


def P(x, y, z):
    return Vector((x, -z, y))


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def load(name, at=(0, 0, 0), yaw=0.0, keep=None):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, name))
    new = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in new if o.parent is None]
    for r in roots:
        if keep and r.name.split('.')[0] not in keep:
            continue
        r.location = r.location + P(*at)
        r.rotation_euler.z += yaw
    return new


def material(color, rough=0.6):
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    return m


def box(size, at, color, rough=0.6):
    bpy.ops.mesh.primitive_cube_add(size=1, location=P(*at))
    o = bpy.context.active_object
    o.scale = (size[0], size[2], size[1])
    o.data.materials.append(material(color, rough))
    bev = o.modifiers.new('b', 'BEVEL')
    bev.width = 0.01
    bev.segments = 3
    return o


# a slice of the room: floor, back wall, desk
box((8, 0.1, 6), (0, -0.05, -1), (0.42, 0.24, 0.12), 0.45)
box((8, 3.3, 0.1), (0, 1.65, -3.25), (0.82, 0.74, 0.62), 0.9)
box((2.7, 0.05, 1.0), (0, 0.735, -2.55), (0.36, 0.2, 0.1), 0.4)
for x in (-1.3, 1.3):
    box((0.06, 0.71, 0.9), (x, 0.355, -2.55), (0.03, 0.03, 0.06), 0.5)
box((1.11, 0.69, 0.04), (-0.1, 1.29, -2.88), (0.01, 0.01, 0.02), 0.3)
scr = box((1.04, 0.62, 0.01), (-0.1, 1.29, -2.855), (0.05, 0.08, 0.25), 0.2)
em = scr.data.materials[0].node_tree.nodes['Principled BSDF']
em.inputs['Emission Color'].default_value = (0.25, 0.4, 1.0, 1)
em.inputs['Emission Strength'].default_value = 1.6
box((0.6, 0.022, 0.19), (-0.1, 0.771, -2.3), (0.08, 0.08, 0.2), 0.4)

load('dagim.glb', at=(-0.05, 0, -1.7), yaw=0.8)
# pose: left hand on the lap, right hand waving (three.js X is Blender X, three.js Z is Blender -Y)
POSE = {'ShoulderL': (-0.3, -0.1), 'ElbowL': (-1.15, 0.1), 'ShoulderR': (-0.25, 2.5), 'ElbowR': (-0.2, 0.6), 'Head': (-0.05, 0.12)}
for name, (rx, rz) in POSE.items():
    o = bpy.data.objects.get(name)
    if o:
        o.rotation_mode = 'XYZ'
        o.rotation_euler = (rx, -rz, 0)
load('desk.glb', at=(0, 0, 0))
for o in bpy.data.objects:
    if o.parent is None and o.name.startswith('Lamp'):
        o.location = P(-1.18, 0.76, -2.88)
    if o.parent is None and o.name.startswith('Mug'):
        o.location = P(-0.72, 0.76, -2.22)
load('robot.glb', at=(0.7, 0.76, -2.75), yaw=-0.3)
load('setup.glb')
train = load('train.glb')
R = 0.62
c = P(1.2, 0, -1.1) if VIEW == 'poster' else P(1.0, 0, -0.5)  # in front of the chair, to the right
for o in train:
    if o.parent is not None:
        continue
    n = o.name.split('.')[0]
    if n in ('Track', 'Hill', 'Flag', 'Tunnel'):
        o.location = o.location + c
    else:
        back = {'Engine': 0.0, 'WagonBlocks': 0.25, 'WagonTank': 0.45}[n]
        a = (3.75 if VIEW == 'poster' else 2.1) - back / R
        o.location = c + P(math.cos(a) * R, 0.012, math.sin(a) * R)
        o.rotation_euler.z = -a - math.pi / 2

# light: warm sun through a window on the left, soft fill, the lamp
bpy.ops.object.light_add(type='SUN', location=(-6, 2, 6))
sun = bpy.context.active_object
sun.data.energy = 3.2
sun.data.angle = math.radians(6)
sun.data.color = (1.0, 0.86, 0.68)
sun.rotation_euler = (math.radians(52), math.radians(-38), math.radians(-70))
bpy.ops.object.light_add(type='AREA', location=P(2.5, 2.8, 2.0))
fill = bpy.context.active_object
fill.data.energy = 260
fill.data.size = 3
fill.data.color = (0.78, 0.85, 1.0)
fill.rotation_euler = (math.radians(55), 0, math.radians(130))
bpy.ops.object.light_add(type='POINT', location=P(-0.85, 1.2, -2.66))
lamp = bpy.context.active_object
lamp.data.energy = 35
lamp.data.color = (1.0, 0.75, 0.45)
lamp.data.shadow_soft_size = 0.05

world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (0.55, 0.65, 0.85, 1)
bg.inputs['Strength'].default_value = 0.35

# camera
cam_data = bpy.data.cameras.new('cam')
cam = bpy.data.objects.new('cam', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
if VIEW == 'poster':
    pos, tgt, lens = P(2.0, 1.3, 1.0), P(0.25, 0.62, -1.5), 30
elif VIEW == 'face':
    pos, tgt, lens = P(0.36, 1.33, -1.25), P(-0.04, 1.27, -1.68), 85
elif VIEW == 'desk':
    pos, tgt, lens = P(0.6, 1.9, -0.6), P(0.0, 1.0, -2.7), 30
elif VIEW == 'front':
    pos, tgt, lens = P(0.2, 1.25, 0.2), P(-0.05, 0.85, -1.7), 50
else:
    pos, tgt, lens = P(2.6, 1.9, 1.6), P(-0.05, 0.75, -1.85), 38
cam.location = pos
cam.rotation_euler = (tgt - pos).to_track_quat('-Z', 'Y').to_euler()
cam_data.lens = lens
if VIEW == 'poster':
    cam_data.shift_x = -0.2  # subject to the right; the entry panel covers the left
cam_data.dof.use_dof = True
cam_data.dof.focus_object = None
cam_data.dof.focus_distance = (tgt - pos).length
cam_data.dof.aperture_fstop = 4.0

scene.render.engine = 'CYCLES'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.device = 'CPU'
scene.render.resolution_x = W
scene.render.resolution_y = H
scene.render.film_transparent = False
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.render.filepath = os.path.abspath(OUT)
if '--save' in argv:
    # save the scene for opening in Blender instead of rendering it
    path = os.path.abspath(argv[argv.index('--save') + 1])
    bpy.ops.wm.save_as_mainfile(filepath=path)
    print('saved', path)
else:
    bpy.ops.render.render(write_still=True)
    print('rendered', OUT)
