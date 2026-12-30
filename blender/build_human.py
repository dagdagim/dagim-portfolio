"""
Builds the realistic Dagim for the 3D room with MPFB 2 (MakeHuman for Blender, GPL) and the
MakeHuman CC0 system assets, then shapes and textures the face from his photo.

    blender --background --python blender/build_human.py -- <out_dir> [--stage shape|full] [--photo <front.jpg>]

Run without --factory-startup: MPFB is a user extension and has to be enabled.
Free tools only: Blender, MPFB, MakeHuman CC0 assets.
"""
import bpy, os, sys, math, json
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else 'public/models')
STAGE = argv[argv.index('--stage') + 1] if '--stage' in argv else 'full'
PHOTO = argv[argv.index('--photo') + 1] if '--photo' in argv else None

import addon_utils
addon_utils.enable('bl_ext.user_default.mpfb', default_set=False, persistent=False)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.objectservice import ObjectService

# what he looks like, from his photos: early twenties, slim, tall, a long oval face with a narrow chin,
# full curly hair that is tall on top and short at the sides, a thin moustache and a light chin beard
PHENOTYPE = {
    'gender': 1.0, 'age': 0.5, 'muscle': 0.5, 'weight': 0.38, 'proportions': 0.75, 'height': 0.62,
    'cupsize': 0.5, 'firmness': 0.5,
    'race': {'african': 0.72, 'caucasian': 0.23, 'asian': 0.05},
}
FACE_TARGETS = {
    # measured against his photo: eyes 172 px apart, cheeks 385 px wide, eyes to mouth 190, eyes to chin 312
    'head-oval': 0.6,
    'head-scale-horiz-decr': 0.35,
    'chin-width-decr': 0.45,
    'chin-prominent-incr': 0.15,
    'chin-height-decr': 0.35,
    'l-eye-trans-out': 0.25, 'r-eye-trans-out': 0.25,
    'nose-trans-up': 0.4,
    'nose-scale-vert-decr': 0.2,
    'nose-scale-horiz-decr': 0.1,
    'nose-flaring-decr': 0.15,
    'nose-hump-incr': 0.1,
    'mouth-trans-up': 0.6,
    'mouth-scale-horiz-decr': 0.05,
    'mouth-lowerlip-volume-incr': 0.2,
    'l-cheek-bones-incr': 0.2, 'r-cheek-bones-incr': 0.2,
    'l-cheek-volume-decr': 0.35, 'r-cheek-volume-decr': 0.35,
    'neck-scale-horiz-decr': 0.2,
}


def human_info():
    return {
        'phenotype': PHENOTYPE,
        'rig': 'game_engine',
        'eyes': 'high-poly/high-poly.mhclo',
        'eyebrows': 'eyebrow006/eyebrow006.mhclo',
        'eyelashes': 'eyelashes02/eyelashes02.mhclo',
        'tongue': '',
        'teeth': '',
        'hair': 'afro01/afro01.mhclo',
        'proxy': '',
        'targets': [{'target': k, 'value': v} for k, v in FACE_TARGETS.items()],
        'clothes': ['male_elegantsuit01/male_elegantsuit01.mhclo', 'shoes06/shoes06.mhclo'],
        'clothes_material_type': 'GAMEENGINE',
        'skin_mhmat': 'young_african_male/young_african_male.mhmat',
        'skin_material_type': 'GAMEENGINE',
        'eyes_material_type': 'GAMEENGINE',
        'skin_material_settings': {},
        'eyes_material_settings': {},
        'expressions': [],
        'alternative_materials': {},
        'color_adjustments': {},
    }


def brown_iris(img):
    """The stock brown iris is close to red; move it to a dark brown."""
    if img.get('dagim_brown'):
        return
    import numpy as np
    px = np.empty(len(img.pixels), dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(-1, 4)
    red = px[:, 0] > 1.7 * px[:, 1]
    r = px[red, 0]
    px[red, 0], px[red, 1], px[red, 2] = r * 0.72, r * 0.42, r * 0.24
    img.pixels.foreach_set(px.ravel())
    img.update()
    img.pack()
    img['dagim_brown'] = True


def build():
    bpy.ops.wm.read_homefile(use_empty=True)
    settings = HumanService.get_default_deserialization_settings()
    settings['subdiv_levels'] = 0
    body = HumanService.deserialize_from_dict(human_info(), settings)
    body.name = 'DagimBody'
    data = os.path.join(bpy.utils.extension_path_user('bl_ext.user_default.mpfb'), 'data')
    for o in bpy.data.objects:
        if o.type != 'MESH':
            continue
        # brown eyes, like his
        if 'high-poly' in o.name or o.name.endswith('eyes'):
            for m in o.data.materials:
                for n in m.node_tree.nodes if m and m.use_nodes else []:
                    if n.type == 'TEX_IMAGE' and n.image and 'normal' not in n.image.name.lower():
                        n.image = bpy.data.images.load(os.path.join(data, 'eyes', 'materials', 'brown_eye.png'), check_existing=True)
                        brown_iris(n.image)
        # his curls: taller on top, closer at the sides
        if 'afro' in o.name:
            bpy.context.view_layer.update()
            pts = [o.matrix_world @ v.co for v in o.data.vertices]
            c = sum(pts, Vector()) / len(pts)
            inv = o.matrix_world.inverted()
            for v, p in zip(o.data.vertices, pts):
                q = Vector((c.x + (p.x - c.x) * 0.9, p.y, p.z + max(0.0, p.z - c.z) * 0.22))
                v.co = inv @ q
    return body


def portrait(path, size=900):
    """A straight-on portrait, framed like his passport photo, to compare the two."""
    scene = bpy.context.scene
    head = [o for o in bpy.data.objects if o.type == 'ARMATURE']
    bones = head[0].pose.bones if head else None
    hb = head[0].matrix_world @ bones['head'].head if bones and 'head' in bones else Vector((0, 0, 1.65))
    cam_data = bpy.data.cameras.new('c')
    cam = bpy.data.objects.new('c', cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    target = hb + Vector((0, 0, 0.07))
    cam.location = target + Vector((0, -1.6, 0))
    cam.rotation_euler = (math.pi / 2, 0, 0)
    cam_data.lens = 135
    light = bpy.data.lights.new('k', 'AREA')
    light.energy = 120
    light.size = 1.5
    lo = bpy.data.objects.new('k', light)
    lo.location = target + Vector((0.6, -1.2, 0.5))
    lo.rotation_euler = (math.radians(60), 0, math.radians(25))
    scene.collection.objects.link(lo)
    w = bpy.data.worlds.new('w')
    scene.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.9, 0.92, 0.95, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.8
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    scene.view_settings.view_transform = 'AgX'
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('rendered', path)




# ---------- poses and clips ----------
F, U = Vector((0, -1, 0)), Vector((0, 0, 1))  # he faces -Y in Blender


def d(x, y, z):
    return Vector((x, y, z)).normalized()


def aim(arm, name, world_dir):
    """Turn a pose bone so it points along world_dir, keeping its twist as close as possible."""
    pb = arm.pose.bones.get(name)
    if pb is None:
        return
    bpy.context.view_layer.update()
    M = arm.matrix_world @ pb.matrix
    cur = (M.to_3x3() @ Vector((0, 1, 0))).normalized()
    q = cur.rotation_difference(world_dir.normalized())
    T = M.translation.copy()
    newM = Matrix.Translation(T) @ q.to_matrix().to_4x4() @ Matrix.Translation(-T) @ M
    pb.matrix = arm.matrix_world.inverted() @ newM
    bpy.context.view_layer.update()


def move_pelvis(arm, world_delta):
    pb = arm.pose.bones['pelvis']
    bpy.context.view_layer.update()
    M = arm.matrix_world @ pb.matrix
    pb.matrix = arm.matrix_world.inverted() @ (Matrix.Translation(world_delta) @ M)
    bpy.context.view_layer.update()


ORDER = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head',
         'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
         'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r']


def pose(arm, dirs, pelvis=Vector((0, 0, 0)), fingers=0.25):
    """dirs: bone -> world direction (side-aware: x is his left). Resets the pose first."""
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
    bpy.context.view_layer.update()
    if pelvis.length:
        move_pelvis(arm, pelvis)
    for name in ORDER:
        if name in dirs:
            aim(arm, name, dirs[name])
    # relaxed, slightly curled fingers
    for pb in arm.pose.bones:
        if any(pb.name.startswith(f) for f in ('index', 'middle', 'ring', 'pinky')):
            pb.rotation_quaternion = Matrix.Rotation(fingers * (1.3 if pb.name[-4] == '2' else 1.0), 4, 'X').to_quaternion()


def both(dirs, name, v):
    """Mirror a direction for the right side (x flips)."""
    dirs[name + '_l'] = d(v[0], v[1], v[2])
    dirs[name + '_r'] = d(-v[0], v[1], v[2])


def key_all(arm, frame):
    for pb in arm.pose.bones:
        pb.keyframe_insert('rotation_quaternion', frame=frame)
        if pb.name == 'pelvis':
            pb.keyframe_insert('location', frame=frame)


def seated_dirs(lean=0.12):
    dd = {}
    both(dd, 'thigh', (0.06, -1, -0.07))  # low enough that his soles meet the floor from the chair
    both(dd, 'calf', (0.0, -0.15, -1))
    both(dd, 'foot', (0.0, -1, -0.4))
    for s in ('spine_01', 'spine_02', 'spine_03'):
        dd[s] = d(0, lean, 1)
    dd['neck_01'] = d(0, -0.05, 1)
    dd['head'] = d(0, -0.02, 1)
    both(dd, 'upperarm', (0.12, -0.45, -1))
    both(dd, 'lowerarm', (-0.12, -1, -0.3))
    both(dd, 'hand', (-0.08, -1, -0.45))
    return dd


def standing_dirs():
    dd = {}
    both(dd, 'thigh', (0.04, 0.0, -1))
    both(dd, 'calf', (0.0, 0.03, -1))
    both(dd, 'foot', (0.0, -1, -0.5))
    for s in ('spine_01', 'spine_02', 'spine_03'):
        dd[s] = d(0, 0.02, 1)
    dd['neck_01'] = d(0, -0.06, 1)
    dd['head'] = d(0, -0.02, 1)
    both(dd, 'upperarm', (0.16, 0.03, -1))
    both(dd, 'lowerarm', (0.05, -0.18, -1))
    both(dd, 'hand', (0.02, -0.12, -1))
    return dd


def make_clips(arm, seat_pelvis):
    """Clips the site blends between. seat_pelvis: how far the pelvis moves to sit on the chair."""
    fps = 30
    bpy.context.scene.render.fps = fps
    clips = {}

    def clip(name, frames):
        act = bpy.data.actions.new(name)
        arm.animation_data_create()
        arm.animation_data.action = act
        for f, (dirs, pel, fing) in frames:
            pose(arm, dirs, pel, fing)
            key_all(arm, f)
        act.use_fake_user = True
        arm.animation_data.action = None
        clips[name] = act

    # sitting at ease: slow breathing
    a, b = seated_dirs(0.12), seated_dirs(0.15)
    clip('Sit', [(1, (a, seat_pelvis, 0.3)), (60, (b, seat_pelvis + Vector((0, 0, 0.004)), 0.3)), (120, (a, seat_pelvis, 0.3))])

    # typing: forearms forward to the keyboard, hands tapping in turn
    frames = []
    for i, f in enumerate((1, 6, 11, 16, 21)):
        dd = seated_dirs(-0.1)
        both(dd, 'upperarm', (0.2, -0.6, -1))
        tap = 0.08 if i % 2 else -0.04
        dd['lowerarm_l'] = d(-0.22, -1, 0.1 + tap)
        dd['lowerarm_r'] = d(0.22, -1, 0.1 - tap)
        both(dd, 'hand', (-0.12, -1, -0.2))
        frames.append((f, (dd, seat_pelvis + Vector((0, -0.04, 0)), 0.45)))
    clip('Type', frames)

    # waving hello with the right hand, the left on his lap
    frames = []
    for i, f in enumerate((1, 8, 15, 22, 29)):
        dd = seated_dirs(0.08)
        sway = (-0.45, 0.25)[i % 2]
        dd['upperarm_r'] = d(-0.85, -0.3, 0.45)
        dd['lowerarm_r'] = d(-0.1 + sway, -0.25, 1)
        dd['hand_r'] = d(-0.05 + sway * 1.2, -0.3, 1)
        dd['head'] = d(0.05, -0.12, 1)
        frames.append((f, (dd, seat_pelvis, 0.1)))
    clip('Wave', frames)

    # standing: slow breathing
    a = standing_dirs()
    b = standing_dirs()
    for s in ('spine_02', 'spine_03'):
        b[s] = d(0, 0.04, 1)
    clip('Stand', [(1, (a, Vector((0, 0, 0)), 0.25)), (60, (b, Vector((0, 0, 0.003)), 0.25)), (120, (a, Vector((0, 0, 0)), 0.25))])

    # walking: one full cycle (two steps) in 1.1 s
    n = 8
    frames = []
    for k in range(n + 1):
        ph = 2 * math.pi * k / n
        dd = standing_dirs()
        for side, sgn in (('l', 1), ('r', -1)):
            a_ = 0.42 * math.sin(ph) * sgn  # thigh swing, + is forward
            bend = 0.12 + 0.55 * max(0.0, -math.sin(ph + 1.1) * sgn)  # the knee folds as the leg swings through
            x = 0.04 if side == 'l' else -0.04
            dd['thigh_' + side] = d(x, -math.sin(a_), -math.cos(a_))
            dd['calf_' + side] = d(0, -math.sin(a_ - bend), -math.cos(a_ - bend))
            arm_a = -0.32 * math.sin(ph) * sgn
            dd['upperarm_' + side] = d(0.14 * (1 if side == 'l' else -1), -math.sin(arm_a), -math.cos(arm_a))
            dd['lowerarm_' + side] = d(0.04 * (1 if side == 'l' else -1), -math.sin(arm_a + 0.3), -math.cos(arm_a + 0.3))
        frames.append((1 + round(k * 33 / n), (dd, Vector((0, 0, 0.012 * math.cos(2 * ph) - 0.012)), 0.25)))
    clip('Walk', frames)

    # asleep on his back (the site lays the whole body down); arms resting at his sides, under the blanket
    def lie(breath):
        dd = standing_dirs()
        both(dd, 'upperarm', (0.2, 0.1, -1))
        both(dd, 'lowerarm', (0.12, 0.0, -1))
        both(dd, 'hand', (0.05, -0.05, -1))
        both(dd, 'foot', (0.12, -0.45, -1))  # relaxed: toes fall toward the foot of the bed
        dd['head'] = d(0, -0.12 - breath, 1)
        for s in ('spine_02', 'spine_03'):
            dd[s] = d(0, 0.02 - breath, 1)
        return dd
    clip('Lie', [(1, (lie(0.0), Vector((0, 0, 0)), 0.35)), (75, (lie(0.03), Vector((0, 0, 0)), 0.35)), (150, (lie(0.0), Vector((0, 0, 0)), 0.35))])
    # NLA tracks only now: a track that exists while a later clip is keyed leaks its pose into that
    # clip's first key (the stray low pelvis that made him sink and his head twist on the site)
    for name, act in clips.items():
        tr = arm.animation_data.nla_tracks.new()
        tr.name = name
        tr.strips.new(name, 1, act)
    return clips


# ---------- his photo on the face ----------
# Landmarks measured on his passport-style front photo (pixels): pupils, mouth centre, chin.
LANDMARKS = {'eye_r': (483, 418), 'eye_l': (655, 428), 'mouth': (562, 612), 'chin': (565, 735),
             'cheek_r': (430, 520), 'cheek_l': (700, 525), 'face_top': 250, 'face_bottom': 780, 'face_left': 380, 'face_right': 745}


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def eye_centres():
    eyes = next(o for o in bpy.data.objects if o.type == 'MESH' and ('high-poly' in o.name or 'low-poly' in o.name))
    pts = [eyes.matrix_world @ v.co for v in eyes.data.vertices]
    out = {}
    for side, sel in (('l', [p for p in pts if p.x > 0]), ('r', [p for p in pts if p.x < 0])):
        c = sum(sel, Vector()) / len(sel)
        front = min(p.y for p in sel)
        out[side] = Vector((c.x, front, c.z))
    return out


def project_photo(body, photo_path, strength=1.0):
    img = bpy.data.images.load(photo_path)
    W, H = img.size
    eyes = eye_centres()
    me = body.data
    mw = body.matrix_world
    # similarity transform from the eyes, then a vertical stretch fitted to the chin
    pr, pl = Vector(LANDMARKS['eye_r']), Vector(LANDMARKS['eye_l'])
    mr, ml = eyes['r'], eyes['l']
    s = (pl - pr).length / (ml - mr).length
    roll = math.atan2(pl.y - pr.y, pl.x - pr.x)
    cpx = (pr + pl) / 2
    cm = (mr + ml) / 2
    # the shaped face: base positions plus every shape key at its value
    cos = [v.co.copy() for v in me.vertices]
    if me.shape_keys:
        kb = me.shape_keys.key_blocks
        basis = kb[0]
        for key in kb[1:]:
            if key.value == 0 or key.mute:
                continue
            for i, (a, b) in enumerate(zip(key.data, basis.data)):
                cos[i] += (a.co - b.co) * key.value
    verts = [mw @ c for c in cos]
    me.calc_normals_split() if hasattr(me, 'calc_normals_split') else None
    normals = [(mw.to_3x3() @ v.normal).normalized() for v in me.vertices]
    chin_z = min((p.z for p, n in zip(verts, normals) if abs(p.x) < 0.01 and n.y < -0.4 and cm.z - 0.2 < p.z < cm.z - 0.05), default=cm.z - 0.12)
    ky = 1.0  # the face shape is already fitted to his proportions
    print('photo fit: scale', round(s), 'px/m, roll', round(math.degrees(roll), 1), 'deg, vertical', round(ky, 3))

    def to_px(p):
        x, y = (p.x - cm.x) * s, -(p.z - cm.z) * s * ky
        c, sn = math.cos(roll), math.sin(roll)
        return Vector((cpx.x + x * c - y * sn, cpx.y + x * sn + y * c))

    # UVs for the photo, and a soft mask: the front of the face only
    uv = me.uv_layers.new(name='photo')
    mask = me.color_attributes.new('photo_mask', 'FLOAT_COLOR', 'POINT')
    L = LANDMARKS
    fx, fy = (L['face_left'] + L['face_right']) / 2, (L['face_top'] + L['face_bottom']) / 2
    ax, ay = (L['face_right'] - L['face_left']) / 2, (L['face_bottom'] - L['face_top']) / 2
    covered = 0
    for i, (p, n) in enumerate(zip(verts, normals)):
        px = to_px(p)
        r = ((px.x - fx) / ax) ** 2 + ((px.y - fy) / ay) ** 2
        w = smooth(0.15, 0.55, -n.y) * smooth(1.0, 0.72, r) * (1.0 if p.y < cm.y + 0.06 else 0.0)
        mask.data[i].color = (w, w, w, 1)
        covered += w > 0.5
    print('photo mask covers', covered, 'vertices')
    for loop in me.loops:
        px = to_px(verts[loop.vertex_index])
        uv.data[loop.index].uv = (px.x / W, 1 - px.y / H)

    # bake skin + photo into one texture on the body's own UVs
    mat = body.active_material
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    base_link = bsdf.inputs['Base Color'].links[0] if bsdf.inputs['Base Color'].links else None
    skin_tex = base_link.from_node if base_link else None
    # match the skin texture's tone to his cheeks in the photo
    def avg_photo(pt, r=18):
        px = list(img.pixels)
        acc = Vector((0, 0, 0)); n = 0
        for yy in range(int(pt[1]) - r, int(pt[1]) + r, 3):
            for xx in range(int(pt[0]) - r, int(pt[0]) + r, 3):
                k = ((H - 1 - yy) * W + xx) * 4
                acc += Vector(px[k:k + 3]); n += 1
        return acc / n
    cheek = (avg_photo(L['cheek_r']) + avg_photo(L['cheek_l'])) / 2
    tint = Vector((1, 1, 1))
    ptint = Vector((1, 1, 1))
    if skin_tex and skin_tex.image:
        si = skin_tex.image
        sp = list(si.pixels)
        sw, sh = si.size
        uv0 = me.uv_layers[0]
        acc = Vector((0, 0, 0)); n = 0
        for loop in me.loops:
            p = verts[loop.vertex_index]
            if abs(p.x) > 0.03 and abs(p.z - (cm.z - 0.04)) < 0.02 and normals[loop.vertex_index].y < -0.5:
                u, v = uv0.data[loop.index].uv
                k = (int(v * (sh - 1)) * sw + int(u * (sw - 1))) * 4
                acc += Vector(sp[k:k + 3]); n += 1
        if n:
            tex_cheek = acc / n
            ratio = [min(4.0, max(0.25, cheek[i] / max(tex_cheek[i], 1e-4))) for i in range(3)]
            tint = Vector([r ** 0.4 for r in ratio])  # body skin moves 40% toward his photo
            ptint = Vector([r ** -0.6 for r in ratio])  # the photo moves 60% toward the warm skin
    print('skin tint to match photo', [round(t, 2) for t in tint])

    target = bpy.data.images.new('DagimSkin', 2048, 2048)
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = target
    ph = nt.nodes.new('ShaderNodeTexImage'); ph.image = img; ph.extension = 'EXTEND'
    uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'photo'
    nt.links.new(uvn.outputs['UV'], ph.inputs['Vector'])
    mk = nt.nodes.new('ShaderNodeVertexColor'); mk.layer_name = 'photo_mask'
    mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'
    mul.inputs['Factor'].default_value = 1.0
    if skin_tex:
        nt.links.new(skin_tex.outputs['Color'], mul.inputs[6])
    else:
        mul.inputs[6].default_value = (0.3, 0.17, 0.11, 1)
    mul.inputs[7].default_value = (*tint, 1)
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    nt.links.new(mk.outputs['Color'], mix.inputs[0])
    nt.links.new(mul.outputs[2], mix.inputs[6])
    pm = nt.nodes.new('ShaderNodeMix'); pm.data_type = 'RGBA'; pm.blend_type = 'MULTIPLY'
    pm.inputs[0].default_value = 1.0
    nt.links.new(ph.outputs['Color'], pm.inputs[6])
    pm.inputs[7].default_value = (*ptint, 1)
    nt.links.new(pm.outputs[2], mix.inputs[7])
    em = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(mix.outputs[2], em.inputs['Color'])
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    old = out.inputs['Surface'].links[0].from_socket if out.inputs['Surface'].links else None
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    for n in nt.nodes:
        n.select = False
    tn.select = True
    nt.nodes.active = tn
    me.uv_layers.active = me.uv_layers[0]
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 1
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.bake(type='EMIT', margin=8)
    # the baked texture becomes the skin's colour
    if old:
        nt.links.new(old, out.inputs['Surface'])
    nt.links.new(tn.outputs['Color'], bsdf.inputs['Base Color'])
    for n in (ph, uvn, mk, mul, pm, mix, em):
        nt.nodes.remove(n)
    if skin_tex:
        nt.nodes.remove(skin_tex)
    me.uv_layers.remove(me.uv_layers['photo'])
    me.color_attributes.remove(me.color_attributes['photo_mask'])
    target.pack()
    print('baked his photo into the skin')
    return target


# ---------- finishing for the web ----------
FACE_UNITS = ['eyeBlinkLeft', 'eyeBlinkRight', 'mouthSmileLeft', 'mouthSmileRight', 'jawOpen']


def add_face_units(body):
    from bl_ext.user_default.mpfb.services.targetservice import TargetService
    TargetService.bake_targets(body)
    base = os.path.join(bpy.utils.extension_path_user('bl_ext.user_default.mpfb'), 'data', 'targets', 'faceunits')
    if not body.data.shape_keys:
        body.shape_key_add(name='Basis', from_mix=False)
    for name in FACE_UNITS:
        path = os.path.join(base, name + '.target')
        if os.path.exists(path):
            TargetService.load_target(body, path, weight=0.0, name=name)
        else:
            print('missing face unit', path)


def drop_hidden(body):
    """Delete what the mask modifiers hide (helpers, skin under the clothes), then drop the masks."""
    import bmesh
    keep = None
    for m in list(body.modifiers):
        if m.type != 'MASK':
            continue
        g = body.vertex_groups.get(m.vertex_group)
        sel = set()
        if g:
            gi = g.index
            sel = {v.index for v in body.data.vertices if any(e.group == gi and e.weight > 0.5 for e in v.groups)}
        visible = (set(range(len(body.data.vertices))) - sel) if m.invert_vertex_group else sel
        keep = visible if keep is None else keep & visible
        body.modifiers.remove(m)
    if keep is None:
        return
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.mode_set(mode='EDIT')
    bm = bmesh.from_edit_mesh(body.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in keep], context='VERTS')
    bmesh.update_edit_mesh(body.data)
    bpy.ops.object.mode_set(mode='OBJECT')
    print('body verts after hiding', len(body.data.vertices))


def slim_textures(skin_size=2048, other=1024):
    for img in bpy.data.images:
        if not img.size[0]:
            continue
        lim = skin_size if img.name.startswith('DagimSkin') else other
        if 'normal' in img.name.lower() or 'nor' in img.name.lower().split('.')[0][-4:]:
            lim = 512
        if img.size[0] > lim:
            img.scale(lim, int(lim * img.size[1] / img.size[0]))
            img.pack()


def body_profile(arm, path, cell=0.025, back=0.118):
    """How high his sleeping body stands above the mattress, on a grid in the bed's own axes.
    build_models.py drapes the blanket over it, so the two always fit. Matches LIE_AT in Dagim.tsx."""
    arm.animation_data.action = bpy.data.actions['Lie']
    top = {}
    for f in (1, 75):
        bpy.context.scene.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        for o in arm.children_recursive:
            if o.type != 'MESH':
                continue
            ev = o.evaluated_get(dg)
            me = ev.to_mesh()
            for v in me.vertices:
                p = ev.matrix_world @ v.co
                key = (round(p.x / cell), round((0.795 - p.z) / cell))
                top[key] = max(top.get(key, 0), back - p.y)
            ev.to_mesh_clear()
    arm.animation_data.action = None
    bpy.context.scene.frame_set(1)
    with open(path, 'w') as fh:
        json.dump({'cell': cell, 'top': [[i, j, round(h, 3)] for (i, j), h in sorted(top.items()) if h > 0]}, fh)
    print('body profile', len(top), 'cells, highest', round(max(top.values()), 3))


def export_glb(path, arm):
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    for c in arm.children_recursive:
        c.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_yup=True,
        export_apply=False, export_skins=True, export_morph=True, export_morph_normal=False,
        export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True,
        export_image_format='WEBP', export_image_quality=82, export_cameras=False, export_lights=False,
        export_extras=False, export_texcoords=True, export_normals=True,
    )
    print('exported', path, os.path.getsize(path) // 1024, 'KB')


if __name__ == '__main__':
    body = build()
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    print('objects', [(o.name, o.type, len(o.data.vertices) if o.type == 'MESH' else 0) for o in bpy.data.objects])
    if STAGE == 'shape':
        portrait(os.path.join(OUT, 'human_front.png'))
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'human_stage.blend'))
        sys.exit(0)
    if PHOTO:
        project_photo(body, PHOTO)
    if STAGE == 'face':
        portrait(os.path.join(OUT, 'human_face.png'))
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'human_stage.blend'))
        sys.exit(0)
    add_face_units(body)
    drop_hidden(body)
    # sitting: hips on the cushion, about 0.6 m up and a little back
    bpy.context.view_layer.update()
    pel = arm.matrix_world @ arm.pose.bones['pelvis'].head
    seat = Vector((0, 0.11, 0.6)) - Vector((0, pel.y, pel.z))  # hips back in the seat
    make_clips(arm, seat)
    body_profile(arm, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'body_profile.json'))
    arm.name = 'Dagim'
    slim_textures()
    export_glb(os.path.join(OUT, 'dagim_human.glb'), arm)
