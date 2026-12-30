"""
Builds the 3D room's hero models in Blender and exports them as GLB for the site.

    blender --background --factory-startup --python blender/build_models.py -- <out_dir> [--blend <file.blend>]

Everything is authored in the site's three.js units and axes (metres, Y up, +Z toward the viewer)
and converted to Blender's Z-up on the way in, so the numbers match app/components/room/positions.ts.
Joints the site animates are empties with readable names (ShoulderR, ElbowR, Head, Swivel, Wheel...).
"""
import bpy, bmesh, json, math, os, sys, random
from mathutils import Vector, Matrix, Quaternion

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else 'public/models')
BLEND = argv[argv.index('--blend') + 1] if '--blend' in argv else None
os.makedirs(OUT, exist_ok=True)


# ---------- basics ----------
def P(x, y, z):
    """three.js (x, y, z) -> Blender (x, -z, y)."""
    return Vector((x, -z, y))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


MATS = {}


def mat(name, color, rough=0.5, metal=0.0, emit=None, emit_strength=0.0, clearcoat=0.0, sheen=0.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    c = tuple(int(color[i:i + 2], 16) / 255 for i in (1, 3, 5))
    # hex is sRGB; Blender wants linear
    lin = tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)
    b.inputs['Base Color'].default_value = (*lin, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if clearcoat and 'Coat Weight' in b.inputs:
        b.inputs['Coat Weight'].default_value = clearcoat
    if sheen and 'Sheen Weight' in b.inputs:
        b.inputs['Sheen Weight'].default_value = sheen
    if emit:
        e = tuple(int(emit[i:i + 2], 16) / 255 for i in (1, 3, 5))
        b.inputs['Emission Color'].default_value = (*e, 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    m.diffuse_color = (*lin, 1)
    MATS[name] = m
    return m


def finish(obj, material=None, smooth=True, parent=None, name=None):
    if material is not None:
        obj.data.materials.clear()
        obj.data.materials.append(material)
    if smooth and obj.type == 'MESH':
        obj.data.polygons.foreach_set('use_smooth', [True] * len(obj.data.polygons))
    if name:
        obj.name = name
    if parent is not None:
        set_parent(obj, parent)
    return obj


def set_parent(obj, parent):
    bpy.context.view_layer.update()
    mw = obj.matrix_world.copy()
    obj.parent = parent
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_world = mw


def empty(name, at=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.05
    bpy.context.scene.collection.objects.link(e)
    e.location = P(*at)
    bpy.context.view_layer.update()
    if parent is not None:
        set_parent(e, parent)
    return e


def active():
    return bpy.context.view_layer.objects.active


def subsurf(obj, levels=2):
    m = obj.modifiers.new('subsurf', 'SUBSURF')
    m.levels = levels
    m.render_levels = levels
    return obj


def bevel(obj, width=0.01, segments=3):
    m = obj.modifiers.new('bevel', 'BEVEL')
    m.width = width
    m.segments = segments
    m.limit_method = 'ANGLE'
    return obj


def box(size, at, material, rot=(0, 0, 0), round_=0.0, parent=None, name=None, segs=3):
    """size and at in three units; rot is three.js Euler (x, y, z)."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=P(*at))
    o = active()
    o.scale = (size[0], size[2], size[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.rotation_euler = (rot[0], -rot[2], rot[1])
    if round_:
        bevel(o, round_, segs)
    return finish(o, material, smooth=bool(round_), parent=parent, name=name)


def sphere(r, at, material, scale=(1, 1, 1), parent=None, name=None, segs=24, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=segs, ring_count=rings, location=P(*at))
    o = active()
    o.scale = (scale[0], scale[2], scale[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, material, parent=parent, name=name)


def cyl(r, depth, at, material, axis='y', r2=None, verts=24, parent=None, name=None, cap=True, round_=0.0):
    """A cylinder along a three.js axis."""
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=verts, location=P(*at), end_fill_type='NGON' if cap else 'NOTHING')
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=depth, vertices=verts, location=P(*at), end_fill_type='NGON' if cap else 'NOTHING')
    o = active()
    # Blender cylinders run along Blender Z, which is three.js Y
    if axis == 'x':
        o.rotation_euler = (0, math.pi / 2, 0)
    elif axis == 'z':
        o.rotation_euler = (math.pi / 2, 0, 0)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    if round_:
        bevel(o, round_, 2)
    return finish(o, material, parent=parent, name=name)


def tube(a, b, r, material, r_end=None, parent=None, name=None, verts=14):
    """A rounded limb from point a to point b (three units): a capsule."""
    A, B = P(*a), P(*b)
    d = B - A
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=verts, radius1=r, radius2=r_end or r, depth=d.length)
    for v in bm.verts:
        v.co.z += d.length / 2
    # domes at both ends
    for z, rr in ((0, r), (d.length, r_end or r)):
        s = bmesh.ops.create_uvsphere(bm, u_segments=verts, v_segments=8, radius=rr)
        for v in s['verts']:
            v.co.z += z
    me = bpy.data.meshes.new(name or 'limb')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name or 'limb', me)
    bpy.context.scene.collection.objects.link(o)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    o.matrix_world = Matrix.Translation(A) @ q.to_matrix().to_4x4()
    # merge the overlapping caps into one smooth shape
    rem = o.modifiers.new('weld', 'WELD')
    rem.merge_threshold = 0.0005
    bpy.context.view_layer.update()
    return finish(o, material, parent=parent)


def metaball_mesh(name, blobs, material, threshold=0.6, resolution=0.012, parent=None, decimate=None):
    """blobs: list of (three-coord centre, radius). Returns a mesh object."""
    mb = bpy.data.metaballs.new(name)
    mb.resolution = resolution
    mb.render_resolution = resolution
    mb.threshold = threshold
    ob = bpy.data.objects.new(name, mb)
    bpy.context.scene.collection.objects.link(ob)
    for c, r in blobs:
        e = mb.elements.new()
        e.co = P(*c)
        e.radius = r
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.convert(target='MESH')
    o = active()
    o.name = name
    if decimate:
        d = o.modifiers.new('decimate', 'DECIMATE')
        d.ratio = decimate
    return finish(o, material, parent=parent)


def skin_object(name, verts, edges, material, levels=2, root=None):
    """Grows a smooth shape from a skeleton: verts {key: (three-coord point, (radius_x, radius_y))}."""
    keys = list(verts)
    me = bpy.data.meshes.new(name)
    me.from_pydata([P(*verts[k][0]) for k in keys], [(keys.index(a), keys.index(b)) for a, b in edges], [])
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    sk = o.modifiers.new('skin', 'SKIN')
    sk.use_smooth_shade = True
    sk.branch_smoothing = 0.6
    layer = me.skin_vertices[0].data
    for i, k in enumerate(keys):
        layer[i].radius = verts[k][1]
        layer[i].use_root = (k == (root or keys[0]))
    subsurf(o, levels)
    return finish(o, material, smooth=False)


def build_hand(side, wrist, material):
    """A relaxed hand hanging from the wrist, palm toward the body, with a thumb and four 3-joint fingers."""
    wx, wy, wz = wrist
    inward = -side  # the palm faces the body
    v = {'wrist': ((wx, wy, wz), (0.016, 0.028)), 'palm': ((wx, wy - 0.05, wz + 0.002), (0.017, 0.038)), 'knuck': ((wx + inward * 0.002, wy - 0.088, wz + 0.002), (0.014, 0.036))}
    e = [('wrist', 'palm'), ('palm', 'knuck')]
    fingers = {'index': (0.026, (0.036, 0.024, 0.019)), 'middle': (0.009, (0.04, 0.026, 0.02)), 'ring': (-0.009, (0.037, 0.024, 0.019)), 'pinky': (-0.025, (0.028, 0.019, 0.016))}
    for f, (dz, segs) in fingers.items():
        x, y, z = wx + inward * 0.002, wy - 0.094, wz + dz
        prev = 'knuck'
        curl = 0.0
        for i, L in enumerate(segs):
            curl += 0.28
            x += inward * math.sin(curl) * L
            y -= math.cos(curl) * L
            r = 0.0088 - i * 0.0012
            key = f'{f}{i}'
            v[key] = ((x, y, z), (r, r))
            e.append((prev, key))
            prev = key
    # thumb: from the palm's front edge, pointing down and forward
    pts = [(wx + inward * 0.004, wy - 0.025, wz + 0.024), (wx + inward * 0.012, wy - 0.05, wz + 0.036), (wx + inward * 0.018, wy - 0.075, wz + 0.042), (wx + inward * 0.021, wy - 0.095, wz + 0.044)]
    prev = 'palm'
    for i, pt in enumerate(pts):
        key = f'thumb{i}'
        v[key] = (pt, (0.0115 - i * 0.0012,) * 2)
        e.append((prev, key))
        prev = key
    return skin_object('Hand', v, e, material, levels=2, root='wrist')


def flat_poly(points, z, thickness, material, name='poly'):
    """A thin flat shape in the three.js XY plane at depth z, facing +Z."""
    bm = bmesh.new()
    vs = [bm.verts.new(P(x, y, z)) for x, y in points]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in ext['geom']:
        if isinstance(v, bmesh.types.BMVert):
            v.co += P(0, 0, -thickness)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return finish(o, material, smooth=False)


def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    # apply modifiers first so joins keep their shapes
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = active()
    o.name = name
    return o


def export(path, objects, uvs=False):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
        for c in o.children_recursive:
            c.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
        export_texcoords=uvs,
        export_normals=True,
        export_vertex_color="MATERIAL",
    )
    print('exported', path, os.path.getsize(path) // 1024, 'KB')


# ---------- a sculpted human head ----------
# One continuous skin surface (skull, brow, sockets, cheekbones, nose, lips, jaw, chin), real eyelid
# openings with eyeballs behind them, painted with vertex colours, plus brows, ears, curly hair and glasses.
from mathutils import noise as mnoise


def smoothstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def spline(xs, ys, x):
    if x <= xs[0]:
        return ys[0]
    if x >= xs[-1]:
        return ys[-1]
    i = max(j for j in range(len(xs) - 1) if xs[j] <= x)
    def m(k):
        if k == 0:
            return (ys[1] - ys[0]) / (xs[1] - xs[0])
        if k == len(xs) - 1:
            return (ys[-1] - ys[-2]) / (xs[-1] - xs[-2])
        return (ys[k + 1] - ys[k - 1]) / (xs[k + 1] - xs[k - 1])
    h = xs[i + 1] - xs[i]
    t = (x - xs[i]) / h
    return ((2 * t ** 3 - 3 * t ** 2 + 1) * ys[i] + (t ** 3 - 2 * t ** 2 + t) * h * m(i)
            + (-2 * t ** 3 + 3 * t ** 2) * ys[i + 1] + (t ** 3 - t ** 2) * h * m(i + 1))


def g2(x, y, x0, y0, sx, sy):
    return math.exp(-((x - x0) / sx) ** 2 - ((y - y0) / sy) ** 2)


# lower head cross-sections, from eye level (s=0) to under the chin (s=1)
_S = [0, 0.25, 0.45, 0.62, 0.78, 0.9, 0.97, 1.0]
_Y = [0.015, -0.02, -0.05, -0.075, -0.097, -0.113, -0.121, -0.124]
_XW = [0.075, 0.074, 0.068, 0.06, 0.049, 0.033, 0.017, 0.0]
_ZF = [0.094, 0.095, 0.094, 0.091, 0.086, 0.077, 0.058, 0.0]
_ZB = [0.102, 0.095, 0.072, 0.05, 0.04, 0.03, 0.015, 0.0]
EYE = (0.032, 0.002)  # eye centre, x either side
LIP_Y = -0.0775


def lip_line(x):
    return LIP_Y + 0.0042 * (x / 0.025) ** 2  # the corners turn up: a gentle smile


def skull(th, ph):
    """Base head surface for an around-angle (0 = front, +x right) and a latitude, head-local metres."""
    if ph >= 0:
        c, s = max(0.0, math.cos(ph)), math.sin(min(ph, math.pi / 2))
        y = 0.015 + 0.105 * s
        xw, zf, zb = 0.075 * c ** 0.9, 0.094 * c, 0.102 * c
    else:
        s = -ph / (math.pi / 2)
        y, xw, zf, zb = (spline(_S, t, s) for t in (_Y, _XW, _ZF, _ZB))
    st, ct = math.sin(th), math.cos(th)
    e = 0.83
    x = xw * math.copysign(abs(st) ** e, st)
    z = (zf if ct >= 0 else zb) * math.copysign(abs(ct) ** e, ct)
    return Vector((x, y, z)), ct


def face_relief(x, y):
    """Forward (z) offsets that turn the skull into a face."""
    ax = abs(x)
    d = 0.0
    d += 0.003 * g2(x, y, 0, 0.05, 0.04, 0.03)  # forehead
    d += 0.0055 * g2(ax, y, 0.03, 0.023, 0.022, 0.0075)  # brow ridge
    d += 0.002 * g2(x, y, 0, 0.02, 0.008, 0.008)  # glabella
    d -= 0.007 * g2(ax, y, EYE[0], EYE[1] + 0.004, 0.017, 0.013)  # eye sockets
    d += 0.0016 * g2(ax, y, EYE[0] + 0.002, EYE[1] - 0.012, 0.012, 0.004)  # under the eyes
    d += 0.0055 * g2(ax, y, 0.048, -0.02, 0.018, 0.013)  # cheekbones
    d += 0.004 * g2(ax, y, 0.036, -0.047, 0.014, 0.014)  # smiling cheeks
    d -= 0.0018 * g2(ax, y, 0.026, -0.058, 0.004, 0.012)  # smile lines beside the nose
    d += 0.006 * g2(x, y, 0, -0.077, 0.03, 0.02)  # the mouth sits on a rounded muzzle
    # nose: bridge, dorsum, rounded tip, columella
    if -0.064 < y < 0.02:
        h = spline([-0.062, -0.057, -0.052, -0.046, -0.039, -0.028, -0.012, 0.004, 0.012, 0.02],
                   [0.0, 0.006, 0.0145, 0.0215, 0.0235, 0.0195, 0.0135, 0.0075, 0.004, 0.0], y)
        sx = spline([-0.06, -0.05, -0.04, -0.02, 0.0, 0.02], [0.0105, 0.0115, 0.0105, 0.0072, 0.006, 0.006], y)
        d += h * math.exp(-(x / sx) ** 2)
    d += 0.0105 * g2(ax, y, 0.0145, -0.049, 0.0062, 0.006)  # nostril wings
    d -= 0.0012 * g2(x, y, 0, -0.064, 0.0028, 0.004)  # philtrum groove
    # lips: upper with a cupid's bow, fuller lower lip, the line between them
    if ax < 0.034:
        yl = lip_line(x)
        fade = smoothstep(0.03, 0.022, ax)
        bow = 0.0012 * math.exp(-((ax - 0.006) / 0.004) ** 2)
        d += fade * 0.0042 * math.exp(-((y - yl - 0.0032 - bow) / 0.0033) ** 2)
        d += fade * 0.0052 * math.exp(-((y - yl + 0.0045) / 0.0042) ** 2)
        d -= smoothstep(0.03, 0.02, ax) * 0.003 * math.exp(-((y - yl) / 0.0014) ** 2)
    d -= 0.0022 * g2(ax, y, 0.027, lip_line(0.027) + 0.001, 0.003, 0.004)  # mouth corners
    d -= 0.0018 * g2(x, y, 0, -0.0935, 0.013, 0.0035)  # fold under the lower lip
    d += 0.0055 * g2(x, y, 0, -0.106, 0.014, 0.011)  # chin
    return d


def head_point(th, ph):
    p, ct = skull(th, ph)
    if ct > 0.1:
        p.z += face_relief(p.x, p.y) * smoothstep(0.1, 0.5, ct)
    return p


def almond(x, y, side):
    """Generalised radius of the eye opening: 1 on the lid margin, <1 inside."""
    dx = (x - side * EYE[0]) * side
    dy = y - EYE[1] - 0.0014 * dx / 0.012  # outer corner slightly higher
    b = 0.0057 if dy > 0 else 0.0043
    return (abs(dx / 0.0119) ** 1.5 + (dy / b) ** 2) ** 0.5


def sculpt_head(C, mats, segs=84, rings=66):
    """C: head centre in three.js world coords (eye level). Returns the objects, in Blender coords."""
    FACE, WHITE, IRIS, INK, HAIR, BROW, FRAME, SKIN = (mats[k] for k in ('face', 'white', 'iris', 'ink', 'hair', 'brow', 'frame', 'skin'))
    cx, cy, cz = C
    W = lambda v: P(cx + v.x, cy + v.y, cz + v.z)
    # ----- skin
    bm = bmesh.new()
    verts = []
    for j in range(rings + 1):
        w = j / rings
        w2 = w - 0.5 * (math.sin(2 * math.pi * (w - 0.44)) + math.sin(2 * math.pi * 0.44)) / (2 * math.pi)
        ph = -math.pi / 2 + w2 * math.pi
        row = []
        for i in range(segs):
            u = -1 + 2 * i / segs
            th = math.pi * (0.45 * u + 0.55 * u ** 3)
            row.append(bm.verts.new(head_point(th, ph)))
        verts.append(row)
    for j in range(rings):
        for i in range(segs):
            a, b2 = verts[j][i], verts[j][(i + 1) % segs]
            c, d = verts[j + 1][(i + 1) % segs], verts[j + 1][i]
            bm.faces.new((a, b2, c, d))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)  # weld the poles
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bm.verts.ensure_lookup_table()

    # ----- eyes: where the base surface sits, the eyeball sits just behind it
    R = 0.0122
    eyes = []
    for side in (-1, 1):
        ex, ey = side * EYE[0], EYE[1]
        # find the surface depth at the eye centre on the face (before the opening)
        zs = max((v.co.z for v in bm.verts if abs(v.co.x - ex) < 0.004 and abs(v.co.y - ey) < 0.004 and v.co.z > 0), default=0.085)
        ez = zs + 0.0035 - R
        eyes.append((side, Vector((ex, ey, ez))))
    # cut the openings and lay the lids over the eyeballs
    for side, ec in eyes:
        inside = [v for v in bm.verts if v.co.z > 0.03 and almond(v.co.x, v.co.y, side) < 1.0]
        bmesh.ops.delete(bm, geom=inside, context='VERTS')
        for v in bm.verts:
            if v.co.z < 0.03:
                continue
            r = almond(v.co.x, v.co.y, side)
            if r > 2.3:
                continue
            if v.is_boundary and r < 1.6:
                # snap the margin onto the almond curve
                lo, hi = 0.0, 1.0
                dx, dy = v.co.x - ec.x, v.co.y - ec.y
                for _ in range(30):
                    k = (lo + hi) / 2
                    if almond(ec.x + dx * k, ec.y + dy * k, side) < 1.0:
                        lo = k
                    else:
                        hi = k
                v.co.x, v.co.y = ec.x + dx * lo, ec.y + dy * lo
                r = 1.0
            ddx, ddy = v.co.x - ec.x, v.co.y - ec.y
            rr = R + 0.0006 + 0.0024 * smoothstep(1.0, 1.35, r)  # lid margin, then lid thickness
            dist = math.sqrt(ddx * ddx + ddy * ddy)
            lid_z = ec.z + math.sqrt(max(rr * rr - dist * dist, 0.0))
            if r <= 1.0:
                v.co.z = lid_z
            else:
                wl = smoothstep(2.3, 1.15, r) * smoothstep(rr, rr * 0.75, dist)
                v.co.z = lid_z * wl + v.co.z * (1 - wl)
    # lid margins tuck in behind the opening so nothing shows through
    rim = [e for e in bm.edges if e.is_boundary and e.verts[0].co.z > 0.03]
    ext = bmesh.ops.extrude_edge_only(bm, edges=rim)
    for v in [g for g in ext['geom'] if isinstance(g, bmesh.types.BMVert)]:
        ec = eyes[0][1] if v.co.x < 0 else eyes[1][1]
        v.co += (ec - v.co).normalized() * 0.0035
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    # ----- vertex colours: skin, lips, warmth, brows' shadow, hairline
    def hexlin(h):
        c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        return Vector([((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c])
    base, lip, warm, shade, dark, root = (hexlin(h) for h in ('#C78962', '#9C5546', '#C47A60', '#A96E50', '#4A2620', '#3A2A22'))
    cols = []
    for v in bm.verts:
        x, y, z = v.co
        ax = abs(x)
        c = base.copy()
        if z > 0.02:
            yl = lip_line(x)
            lm = smoothstep(0.029, 0.021, ax) * (smoothstep(0.0062, 0.0038, abs(y - yl - 0.0028)) if y > yl else smoothstep(0.0095, 0.006, abs(y - yl + 0.0045)))
            c = c.lerp(lip, lm)
            c = c.lerp(dark, 0.75 * smoothstep(0.03, 0.02, ax) * math.exp(-((y - yl) / 0.0011) ** 2))  # line between the lips
            c = c.lerp(warm, 0.45 * g2(ax, y, 0.045, -0.035, 0.016, 0.014) + 0.4 * g2(x, y, 0, -0.042, 0.007, 0.008))  # cheeks, nose tip
            c = c.lerp(shade, 0.6 * g2(ax, y, EYE[0], EYE[1], 0.02, 0.012))  # around the eyes
            c = c.lerp(dark, 0.85 * g2(ax, y, 0.0075, -0.0545, 0.0032, 0.0022))  # nostrils
            c = c.lerp(dark, 0.6 * smoothstep(1.25, 1.0, min(almond(x, y, -1), almond(x, y, 1))))  # lash line
        # darker roots under the hair, so the hairline reads soft
        hw = hair_weight(v.co)
        c = c.lerp(root, 0.9 * smoothstep(-0.004, 0.006, hw))
        cols.append(c)
    me = bpy.data.meshes.new('Face')
    bm.to_mesh(me)
    bm.free()
    attr = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
    for i, c in enumerate(cols):
        attr.data[i].color = (c.x, c.y, c.z, 1.0)
    for v in me.vertices:
        v.co = W(v.co)
    face = bpy.data.objects.new('Face', me)
    bpy.context.collection.objects.link(face)
    finish(face, FACE)
    out = [face]

    # ----- eyeballs, iris, pupil; closed lids for blinking
    lids = []
    for side, ec in eyes:
        eb = sphere(R, (cx + ec.x, cy + ec.y, cz + ec.z), WHITE, segs=20, rings=14)
        ir = sphere(0.0062, (cx + ec.x, cy + ec.y, cz + ec.z + R - 0.0014), IRIS, scale=(1, 1, 0.32), segs=20, rings=10)
        pu = sphere(0.0027, (cx + ec.x, cy + ec.y, cz + ec.z + R - 0.0004), INK, scale=(1, 1, 0.3), segs=12, rings=8)
        out += [eb, ir, pu]
        lid = sphere(R + 0.0021, (cx + ec.x, cy + ec.y + 0.0004, cz + ec.z), SKIN, segs=20, rings=14)
        lids.append(lid)

    # ----- brows: thick, slightly arched, sitting on the skin
    for side in (-1, 1):
        pts = []
        n = 10
        for k in range(n + 1):
            t = k / n
            x = 0.011 + 0.044 * t
            y = 0.0205 + 0.0085 * math.sin(math.pi * min(1.0, t * 1.15)) - 0.004 * t
            hgt = 0.0072 * (1 - t) + 0.0024 * t
            pts.append((x, y, hgt))
        bmb = bmesh.new()
        rows = []
        for x, y, hgt in pts:
            row = []
            for off, lift in ((-0.5, 0.0006), (0.0, 0.0019), (0.5, 0.0006)):
                yy = y + off * hgt
                zz = skull_z(x, yy)
                row.append(bmb.verts.new(Vector((side * x, yy, zz + lift))))
            rows.append(row)
        for a, b2 in zip(rows, rows[1:]):
            for q in range(2):
                f = (a[q], b2[q], b2[q + 1], a[q + 1]) if side > 0 else (a[q], a[q + 1], b2[q + 1], b2[q])
                bmb.faces.new(f)
        bmesh.ops.recalc_face_normals(bmb, faces=bmb.faces)
        mb = bpy.data.meshes.new('Brow')
        bmb.to_mesh(mb)
        bmb.free()
        for v in mb.vertices:
            v.co = W(v.co)
        ob = bpy.data.objects.new('Brow', mb)
        bpy.context.collection.objects.link(ob)
        finish(ob, BROW)
        sub = ob.modifiers.new('s', 'SUBSURF')
        sub.levels = 1
        sub.render_levels = 1
        out.append(ob)

    # ----- ears
    for side in (-1, 1):
        ear = sphere(1.0, (cx + side * 0.0755, cy - 0.012, cz - 0.014), SKIN, scale=(0.0075, 0.0305, 0.019), segs=18, rings=12)
        ear.rotation_euler = (0.22, 0, side * 0.42)
        bpy.context.view_layer.objects.active = ear
        out.append(ear)

    # ----- curly hair: a shell over the scalp, thick on top, faded short at the sides
    out.append(hair_shell(W, HAIR))

    # ----- glasses: thin dark rectangular frames
    gz = max(e[1].z for e in eyes) + R + 0.0115
    for side in (-1, 1):
        cxl = side * 0.0335
        pts = []
        hw, hh, rad = 0.0255, 0.0175, 0.007
        for k in range(32):
            a = k / 32 * math.pi * 2
            px = math.copysign(min(hw, abs(math.cos(a)) * hw * 1.6), math.cos(a))
            py = math.copysign(min(hh, abs(math.sin(a)) * hh * 1.6), math.sin(a))
            # round the corners
            qx = max(abs(px) - (hw - rad), 0)
            qy = max(abs(py) - (hh - rad), 0)
            if qx > 0 and qy > 0:
                ang = math.atan2(qy, qx)
                px = math.copysign(hw - rad + rad * math.cos(ang), px)
                py = math.copysign(hh - rad + rad * math.sin(ang), py)
            wrap = -0.005 * ((side * px + hw) / (2 * hw)) ** 2  # the outer side bends back round the face
            pts.append(P(cx + cxl + px, cy + 0.001 + py, cz + gz + wrap))
        out.append(curve_tube(pts, 0.0011, FRAME, cyclic=True))
        # temple arm back to the ear
        out.append(curve_tube([P(cx + side * 0.0592, cy + 0.009, cz + gz - 0.004), P(cx + side * 0.072, cy + 0.008, cz + gz - 0.03),
                               P(cx + side * 0.0805, cy + 0.004, cz - 0.0), P(cx + side * 0.079, cy - 0.012, cz - 0.03)], 0.0011, FRAME))
    out.append(curve_tube([P(cx - 0.0085, cy + 0.011, cz + gz), P(cx, cy + 0.0125, cz + gz + 0.003), P(cx + 0.0085, cy + 0.011, cz + gz)], 0.001, FRAME))
    return out, lids


def skull_z(x, y):
    """Front surface depth of the sculpted face at (x, y), by bisection on the around-angle and latitude."""
    best = None
    for ph_i in range(-40, 41):
        ph = ph_i / 40 * 0.9
        p, _ = skull(0, ph)
        if best is None or abs(p.y - y) < abs(best[1] - y):
            best = (ph, p.y)
    ph = best[0]
    th = 0.0
    for _ in range(3):
        lo, hi = -1.4, 1.4
        for _ in range(30):
            mid = (lo + hi) / 2
            if head_point(mid, ph).x < x:
                lo = mid
            else:
                hi = mid
        th = lo
        lo, hi = -math.pi / 2, math.pi / 2
        for _ in range(30):
            mid = (lo + hi) / 2
            if head_point(th, mid).y < y:
                lo = mid
            else:
                hi = mid
        ph = lo
    return head_point(th, ph).z


def hair_weight(p):
    """>0 where the scalp has hair: a real hairline, temples, sideburns, above the ears, the nape."""
    x, y, z = p
    th = abs(math.degrees(math.atan2(x, z)))
    h = spline([0, 25, 45, 62, 76, 86, 95, 112, 130, 155, 180], [0.073, 0.071, 0.064, 0.05, 0.034, -0.012, 0.022, 0.02, -0.025, -0.06, -0.068], th)
    return y - h


def hair_shell(W, HAIR, segs=110, rings=60):
    bm = bmesh.new()
    rowsv = []
    for j in range(rings + 1):
        ph = -0.95 + (math.pi / 2 + 0.95) * j / rings
        row = []
        for i in range(segs):
            th = -math.pi + 2 * math.pi * i / segs
            row.append((th, ph))
        rowsv.append(row)
    vmap = {}
    curl_list = []
    for j in range(rings + 1):
        for i in range(segs):
            th, ph = rowsv[j][i]
            p, ct = skull(th, ph)
            if ct > 0.1:
                p.z += face_relief(p.x, p.y) * smoothstep(0.1, 0.5, ct)
            hw = hair_weight(p)
            if hw < -0.004:
                continue
            # normal from neighbouring samples
            e = 1e-3
            pa = skull(th + e, ph)[0]
            pb = skull(th, ph + e)[0]
            n = (pa - skull(th - e, ph)[0]).cross(pb - skull(th, ph - e)[0]).normalized()
            if n.dot(p) < 0:
                n = -n
            top = smoothstep(0.02, 0.1, p.y)
            front = max(0.0, math.cos(th))
            thick = 0.0035 + 0.03 * top * (0.75 + 0.35 * front)
            fade = smoothstep(-0.004, 0.012, hw)
            curl = mnoise.noise(p * 260, noise_basis='VORONOI_F1')
            curl2 = mnoise.noise(p * 520 + Vector((3, 1, 2)), noise_basis='VORONOI_F1')
            amp = 0.0012 + 0.006 * top
            off = 0.0009 + fade * (thick + amp * (0.6 - curl) + 0.35 * amp * (0.5 - curl2))
            vmap[(j, i)] = (bm.verts.new(p + n * max(off, 0.0009)), curl)
            curl_list.append(curl)
    for j in range(rings):
        for i in range(segs):
            ks = [(j, i), (j, (i + 1) % segs), (j + 1, (i + 1) % segs), (j + 1, i)]
            if all(k in vmap for k in ks):
                bm.faces.new([vmap[k][0] for k in ks])
    loose = [v for v in bm.verts if not v.link_faces]
    keep_curl = [c for v, c in zip(bm.verts, curl_list) if v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('Hair')
    bm.to_mesh(me)
    bm.free()
    # colour: dark roots in the gaps between curls, a little warm sheen on the tips
    lo_c, hi_c = (0.004, 0.0028, 0.0022), (0.03, 0.019, 0.013)
    attr = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
    for v in me.vertices:
        v.co = W(v.co)
    me.update()
    ob = bpy.data.objects.new('Hair', me)
    bpy.context.collection.objects.link(ob)
    # shade by how far the vertex sticks out from the scalp
    for i, v in enumerate(me.vertices):
        k = keep_curl[i]
        t = max(0.0, min(1.0, 1.1 - k * 1.3))
        attr.data[i].color = (lo_c[0] + (hi_c[0] - lo_c[0]) * t, lo_c[1] + (hi_c[1] - lo_c[1]) * t, lo_c[2] + (hi_c[2] - lo_c[2]) * t, 1.0)
    finish(ob, HAIR)
    return ob


def curve_tube(points, radius, material, cyclic=False):
    cu = bpy.data.curves.new('tube', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = 2
    sp = cu.splines.new('POLY' if cyclic else 'NURBS')
    sp.points.add(len(points) - 1)
    for p, q in zip(sp.points, points):
        p.co = (q.x, q.y, q.z, 1)
    sp.use_cyclic_u = cyclic
    if not cyclic:
        sp.use_endpoint_u = True
        sp.order_u = min(3, len(points))
        sp.resolution_u = 8
    ob = bpy.data.objects.new('tube', cu)
    bpy.context.collection.objects.link(ob)
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.convert(target='MESH')
    ob = bpy.context.active_object
    finish(ob, material)
    return ob


def vcol_material(name, rough, sheen=0.0, subsurface=0.0):
    """Base colour from the mesh's vertex colours (exported to glTF as COLOR_0)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    a = nt.nodes.new('ShaderNodeVertexColor')
    a.layer_name = 'Col'
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    if sheen and 'Sheen Weight' in b.inputs:
        b.inputs['Sheen Weight'].default_value = sheen
    if subsurface and 'Subsurface Weight' in b.inputs:
        b.inputs['Subsurface Weight'].default_value = subsurface
        b.inputs['Subsurface Radius'].default_value = (0.012, 0.005, 0.003)
        if 'Subsurface Scale' in b.inputs:
            b.inputs['Subsurface Scale'].default_value = 0.5
    return m


# ---------- Dagim on his office chair ----------
def build_dagim():
    SKIN = mat('Skin', '#C68863', 0.55, sheen=0.2)
    SUIT = mat('Suit', '#17171C', 0.7, sheen=0.4)
    SHIRT = mat('Shirt', '#F6F4EE', 0.65)
    HAIR = mat('Hair', '#1A1210', 0.9)
    INK = mat('Ink', '#0C0C10', 0.35)
    SHOE = mat('Shoe', '#211714', 0.28, clearcoat=0.6)
    FABRIC = mat('Fabric', '#2346E0', 0.85, sheen=0.5)
    PLASTIC = mat('Plastic', '#1C1E2E', 0.45, 0.2)
    CHROME = mat('Chrome', '#D6DAE2', 0.15, 1.0)
    SUN = mat('Sun', '#FFCD1F', 0.6)
    WHITE = mat('EyeWhite', '#FAFAF7', 0.3)
    IRIS = mat('Iris', '#3B2416', 0.2)
    LIP = mat('Lip', '#A8644E', 0.45)
    MOUTH = mat('MouthLine', '#4A2018', 0.5)

    root = empty('Dagim')

    # gaming chair. The star base and casters do not swivel
    PU = mat('ChairPU', '#141418', 0.5, sheen=0.3)
    ACCENT = mat('ChairAccent', '#2346E0', 0.55, sheen=0.4)
    ALU = mat('Alu', '#9EA4AE', 0.3, 0.9)
    base_parts = []
    for i in range(5):
        a = i / 5 * math.pi * 2
        x, z = math.sin(a), math.cos(a)
        # tapered aluminium leg, curving down at the end
        base_parts.append(tube((x * 0.04, 0.1, z * 0.04), (x * 0.27, 0.085, z * 0.27), 0.026, ALU, 0.017))
        base_parts.append(cyl(0.02, 0.03, (x * 0.3, 0.075, z * 0.3), ALU, verts=14, round_=0.004))
        # dual-wheel caster: hood plus two wheels on one axle
        cx, cz = x * 0.31, z * 0.31
        hood = box((0.05, 0.035, 0.06), (cx, 0.052, cz + 0.0), PLASTIC, rot=(0, a, 0), round_=0.012, segs=3)
        base_parts.append(hood)
        for side in (-1, 1):
            ox, oz = math.cos(a) * side * 0.021, -math.sin(a) * side * 0.021
            w = cyl(0.03, 0.014, (cx + ox, 0.03, cz + oz), PLASTIC, axis='x', verts=24, round_=0.004)
            w.rotation_euler.z = -a
            base_parts.append(w)
            hub = cyl(0.012, 0.016, (cx + ox, 0.03, cz + oz), CHROME, axis='x', verts=12)
            hub.rotation_euler.z = -a
            base_parts.append(hub)
    base_parts.append(cyl(0.065, 0.05, (0, 0.11, 0), ALU, r2=0.045, verts=28, round_=0.008))
    base_parts.append(cyl(0.036, 0.16, (0, 0.2, 0), PLASTIC, r2=0.032, verts=20))  # telescopic shroud
    base_parts.append(cyl(0.024, 0.14, (0, 0.33, 0), CHROME, verts=20))  # gas lift
    base = join(base_parts, 'ChairBase')
    set_parent(base, root)

    swivel = empty('Swivel', parent=root)

    # racing-style bucket seat, tall winged back, pillows, 4D arm rests
    seat_parts = [
        box((0.26, 0.05, 0.24), (0, 0.41, 0), PLASTIC, round_=0.01),  # tilt mechanism
        box((0.03, 0.012, 0.2), (0.15, 0.405, 0.06), CHROME, rot=(0, 0.25, 0), round_=0.004),  # recline lever
        box((0.5, 0.085, 0.5), (0, 0.47, 0.02), PU, round_=0.04, segs=5),
        box((0.32, 0.02, 0.42), (0, 0.515, 0.03), ACCENT, round_=0.008, segs=3),  # seat centre panel
    ]
    for sd in (-1, 1):
        # seat side bolsters
        seat_parts.append(tube((sd * 0.2, 0.53, -0.18), (sd * 0.21, 0.54, 0.22), 0.04, PU, 0.036))
        # back: wings either side, shoulder wings at the top
        seat_parts.append(tube((sd * 0.2, 0.62, -0.29), (sd * 0.215, 1.22, -0.35), 0.045, PU, 0.04))
        seat_parts.append(tube((sd * 0.215, 1.22, -0.35), (sd * 0.17, 1.38, -0.37), 0.042, PU, 0.035))
        # arm rest: post and padded top
        seat_parts.append(box((0.035, 0.2, 0.05), (sd * 0.29, 0.56, -0.02), PLASTIC, round_=0.01))
        seat_parts.append(box((0.08, 0.03, 0.26), (sd * 0.29, 0.675, 0.02), PU, round_=0.014, segs=4))
        seat_parts.append(box((0.03, 0.1, 0.05), (sd * 0.24, 0.45, -0.02), PLASTIC, round_=0.008))
        # harness slots
        seat_parts.append(box((0.03, 0.08, 0.02), (sd * 0.09, 1.3, -0.33), PLASTIC, rot=(-0.12, 0, 0), round_=0.008))
    seat_parts += [
        box((0.38, 0.86, 0.08), (0, 0.98, -0.33), PU, rot=(-0.1, 0, 0), round_=0.035, segs=5),
        box((0.22, 0.7, 0.02), (0, 0.97, -0.285), ACCENT, rot=(-0.1, 0, 0), round_=0.008, segs=3),  # back centre panel
        box((0.26, 0.11, 0.07), (0, 1.27, -0.27), PU, rot=(-0.1, 0, 0), round_=0.035, segs=5),  # head pillow
        box((0.3, 0.13, 0.07), (0, 0.8, -0.25), mat('ChairPillow', '#FFCD1F', 0.6, sheen=0.4), rot=(-0.1, 0, 0), round_=0.035, segs=5),  # lumbar
    ]
    seat = join(seat_parts, 'Seat')
    set_parent(seat, swivel)

    body = empty('Body', at=(0, 0, 0.02), parent=swivel)

    # legs: one smooth Skin-modifier body from the pelvis to the ankles
    leg_parts = []
    for sd, nm in ((1, 'R'), (-1, 'L')):
        leg_parts.append(skin_object('Leg' + nm, {
            'hip': ((sd * 0.095, 0.585, -0.02), (0.084, 0.084)), 'knee': ((sd * 0.105, 0.575, 0.39), (0.063, 0.063)), 'ankle': ((sd * 0.105, 0.11, 0.43), (0.045, 0.045)),
        }, [('hip', 'knee'), ('knee', 'ankle')], SUIT, levels=2))
    leg_parts.append(metaball_mesh('Hips', [((0.085, 0.6, -0.06), 0.15), ((-0.085, 0.6, -0.06), 0.15), ((0, 0.62, -0.1), 0.16)], SUIT, threshold=0.9, resolution=0.014, decimate=0.5))
    legs = join(leg_parts, 'Legs')
    set_parent(legs, body)
    for sd in (-1, 1):
        set_parent(metaball_mesh('Shoe', [((sd * 0.105, 0.045, 0.43), 0.06), ((sd * 0.105, 0.04, 0.5), 0.058), ((sd * 0.105, 0.035, 0.56), 0.05)], SHOE, threshold=0.6, resolution=0.008), body)

    chest = empty('Chest', at=(0, 0.64, -0.02), parent=body)
    # torso: waist, belly, chest and shoulders grown from a skeleton, then subdivided
    torso = skin_object('Torso', {
        'waist': ((0, 0.66, -0.05), (0.15, 0.115)),
        'belly': ((0, 0.79, -0.05), (0.152, 0.112)),
        'chest': ((0, 0.93, -0.05), (0.168, 0.118)),
        'upper': ((0, 1.03, -0.05), (0.158, 0.105)),
        'neck': ((0, 1.1, -0.05), (0.066, 0.062)),
        'shR': ((0.15, 1.05, -0.05), (0.075, 0.07)), 'tipR': ((0.2, 1.03, -0.05), (0.064, 0.064)),
        'shL': ((-0.15, 1.05, -0.05), (0.075, 0.07)), 'tipL': ((-0.2, 1.03, -0.05), (0.064, 0.064)),
    }, [('waist', 'belly'), ('belly', 'chest'), ('chest', 'upper'), ('upper', 'neck'), ('upper', 'shR'), ('shR', 'tipR'), ('upper', 'shL'), ('shL', 'tipL')], SUIT, levels=2)
    set_parent(torso, chest)
    # shirt, tie, lapels, buttons and pin on the jacket front
    front = 0.055
    set_parent(flat_poly([(-0.055, 1.1), (0.055, 1.1), (0, 0.9)], front + 0.004, 0.012, SHIRT, 'ShirtV'), chest)
    for sd in (-1, 1):
        set_parent(flat_poly([(sd * 0.055, 1.1), (sd * 0.095, 1.04), (sd * 0.03, 0.86), (0, 0.9)], front + 0.008, 0.01, SUIT, 'Lapel'), chest)
    set_parent(flat_poly([(-0.013, 1.075), (0.013, 1.075), (0.021, 0.92), (0, 0.895), (-0.021, 0.92)], front + 0.012, 0.008, INK, 'Tie'), chest)
    set_parent(flat_poly([(-0.017, 1.098), (0.017, 1.098), (0.013, 1.072), (-0.013, 1.072)], front + 0.014, 0.01, INK, 'Knot'), chest)
    for y in (0.82, 0.74):
        set_parent(sphere(0.008, (0, y, front + 0.006), INK, segs=12, rings=8), chest)
    set_parent(sphere(0.007, (0.08, 1.0, front + 0.016), CHROME, segs=12, rings=8), chest)
    set_parent(cyl(0.062, 0.04, (0, 1.115, -0.045), SHIRT, r2=0.058), chest)
    set_parent(cyl(0.052, 0.11, (0, 1.165, -0.045), SKIN, r2=0.05), chest)

    # the head turns about the top of the neck
    hy, hz = 1.285, -0.035
    head = empty('Head', at=(0, hy - 0.085, hz - 0.01), parent=chest)
    FACE = vcol_material('Face', 0.5, sheen=0.25, subsurface=0.12)
    CURLS = vcol_material('HairCurls', 0.78, sheen=0.5)
    parts, lids = sculpt_head((0, hy, hz), {'face': FACE, 'white': WHITE, 'iris': IRIS, 'ink': INK, 'hair': CURLS,
                                            'brow': mat('Brow', '#140E0B', 0.85), 'frame': mat('Frame', '#24252C', 0.3, 0.6), 'skin': SKIN})
    for o in parts:
        set_parent(o, head)
    # closed eyelids, shown by the site for a blink
    blink = empty('Blink', at=(0, hy + 0.002, hz + 0.07), parent=head)
    for o in lids:
        set_parent(o, blink)
    empty('Mouth', at=(0, hy - 0.077, hz + 0.09), parent=head)

    # arms: sleeves grown from a skeleton, and real hands with five jointed fingers
    for side, nm in ((1, 'R'), (-1, 'L')):
        x0 = side * 0.215
        sh = empty('Shoulder' + nm, at=(x0, 1.035, -0.05), parent=chest)
        set_parent(skin_object('UpperArm' + nm, {'a': ((x0, 1.04, -0.05), (0.06, 0.06)), 'b': ((side * 0.225, 0.765, -0.05), (0.048, 0.048))}, [('a', 'b')], SUIT, levels=2), sh)
        el = empty('Elbow' + nm, at=(side * 0.225, 0.78, -0.05), parent=sh)
        set_parent(skin_object('Forearm' + nm, {'a': ((side * 0.225, 0.8, -0.05), (0.049, 0.049)), 'b': ((side * 0.225, 0.585, -0.05), (0.039, 0.039))}, [('a', 'b')], SUIT, levels=2), el)
        set_parent(cyl(0.036, 0.022, (side * 0.225, 0.578, -0.05), SHIRT, verts=16), el)
        set_parent(build_hand(side, (side * 0.225, 0.57, -0.05), SKIN), el)

    # merge static meshes per joint to keep draw calls low
    def merge_children(node, name):
        # meshes painted with vertex colours keep their own node: a merge would paint the rest black
        meshes = [c for c in node.children if c.type == 'MESH' and not c.data.color_attributes]
        if len(meshes) > 1:
            m = join(meshes, name)
            set_parent(m, node)
    for nm in ('Head', 'Chest', 'ElbowR', 'ElbowL', 'Blink', 'Mouth', 'ShoulderR', 'ShoulderL'):
        node = bpy.data.objects[nm]
        merge_children(node, nm + 'Mesh')
    return root


# ---------- Toy train: engine, two wagons, track, hill ----------
def build_train():
    R = 0.62
    RED = mat('TrainRed', '#D9412E', 0.3, clearcoat=0.8)
    COBALT = mat('TrainBlue', '#2346E0', 0.35, clearcoat=0.8)
    SUN = mat('TrainYellow', '#FFCD1F', 0.35, clearcoat=0.6)
    LEAF = mat('TrainGreen', '#19A463', 0.4, clearcoat=0.6)
    BLACK = mat('TrainBlack', '#16161C', 0.45)
    STEEL = mat('Steel', '#B8BEC9', 0.25, 1.0)
    WOOD = mat('Wood', '#9A6A40', 0.7)
    GRASS = mat('Grass', '#6DB35C', 0.9, sheen=0.6)
    PINE = mat('Pine', '#2E9254', 0.8)
    BRICK = mat('Brick', '#B4531B', 0.85)
    STONE = mat('Stone', '#E8DCC4', 0.8)
    GLASS = mat('Window', '#BFE3FF', 0.05, 0.1)
    LAMP = mat('Headlight', '#FFF2C2', 0.2, emit='#FFE08A', emit_strength=6)

    roots = []

    def wheels(parent, xs):
        for x in xs:
            for s in (-1, 1):
                w = cyl(0.024, 0.012, (x, 0.024, s * 0.047), RED, axis='z', verts=20, round_=0.003)
                hub = cyl(0.008, 0.014, (x, 0.024, s * 0.048), STEEL, axis='z', verts=10)
                ww = join([w, hub], 'Wheel')
                # wheel origin at its own centre so it can spin about its axle
                bpy.context.view_layer.objects.active = ww
                bpy.ops.object.select_all(action='DESELECT')
                ww.select_set(True)
                bpy.context.scene.cursor.location = P(x, 0.024, s * 0.047)
                bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
                set_parent(ww, parent)

    # engine, +x forward
    eng = empty('Engine')
    parts = [
        box((0.23, 0.025, 0.085), (0, 0.042, 0), BLACK, round_=0.005),
        cyl(0.04, 0.14, (0.035, 0.088, 0), RED, axis='x', verts=28, round_=0.004),
        cyl(0.0415, 0.008, (-0.01, 0.088, 0), SUN, axis='x', verts=28),
        cyl(0.0415, 0.008, (0.05, 0.088, 0), SUN, axis='x', verts=28),
        cyl(0.042, 0.014, (0.108, 0.088, 0), BLACK, axis='x', verts=28, round_=0.004),
        cyl(0.019, 0.05, (0.08, 0.145, 0), BLACK, r2=0.013, verts=16),
        cyl(0.022, 0.008, (0.08, 0.168, 0), BLACK, verts=16, round_=0.002),
        sphere(0.018, (0.02, 0.13, 0), SUN, segs=16, rings=10),
        box((0.075, 0.09, 0.092), (-0.07, 0.1, 0), COBALT, round_=0.008),
        box((0.095, 0.014, 0.108), (-0.07, 0.152, 0), SUN, round_=0.005),
        box((0.044, 0.032, 0.094), (-0.07, 0.112, 0), GLASS, round_=0.003),
        cyl(0.035, 0.035, (0.135, 0.03, 0), BLACK, r2=0.0, verts=4),
        sphere(0.01, (0.117, 0.1, 0), LAMP, segs=12, rings=8),
    ]
    j = join(parts, 'EngineBody')
    set_parent(j, eng)
    wheels(eng, (-0.07, 0.0, 0.07))
    roots.append(eng)

    for kind, nm in (('blocks', 'WagonBlocks'), ('tank', 'WagonTank')):
        w = empty(nm)
        parts = [box((0.17, 0.022, 0.08), (0, 0.042, 0), BLACK, round_=0.004), box((0.04, 0.008, 0.012), (0.1, 0.04, 0), STEEL)]
        if kind == 'blocks':
            parts.append(box((0.16, 0.05, 0.085), (0, 0.078, 0), SUN, round_=0.006))
            for i, (x, col) in enumerate(((-0.05, COBALT), (-0.017, RED), (0.017, LEAF), (0.05, STONE))):
                parts.append(box((0.03, 0.03, 0.03), (x, 0.118, (1 if i % 2 else -1) * 0.008), col, rot=(0, i * 0.3, 0), round_=0.004))
        else:
            parts.append(tube((-0.06, 0.094, 0), (0.06, 0.094, 0), 0.038, LEAF))
            parts.append(cyl(0.012, 0.014, (0, 0.137, 0), SUN, verts=12))
        set_parent(join(parts, nm + 'Body'), w)
        wheels(w, (-0.05, 0.05))
        roots.append(w)

    # track: rails and sleepers in one mesh
    trk = []
    for r in (R - 0.047, R + 0.047):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.0055, major_segments=120, minor_segments=5, location=P(0, 0.016, 0))
        trk.append(finish(active(), STEEL))
    for i in range(44):
        a = i / 44 * math.pi * 2
        trk.append(box((0.14, 0.012, 0.028), (math.cos(a) * R, 0.006, math.sin(a) * R), WOOD, rot=(0, -a, 0)))
    track = join(trk, 'Track')
    roots.append(track)

    # hill with trees and a tunnel over the track
    hill_parts = []
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.42, segments=40, ring_count=16, location=P(0, 0, 0))
    h = active()
    h.scale = (1, 1, 0.38)
    bpy.ops.object.transform_apply(scale=True)
    bm = bmesh.new()
    bm.from_mesh(h.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.001], context='VERTS')
    bm.to_mesh(h.data)
    bm.free()
    hill_parts.append(finish(h, GRASS))
    for (x, z, s) in ((0.15, 0.1, 0.9), (-0.1, 0.17, 1.1), (0.04, -0.19, 0.8), (-0.21, -0.04, 0.7)):
        y = 0.13 - math.hypot(x, z) * 0.26
        hill_parts.append(cyl(0.012 * s, 0.06 * s, (x, y + 0.03 * s, z), WOOD, verts=8))
        for k, (rr, hh, yy) in enumerate(((0.055, 0.09, 0.09), (0.045, 0.08, 0.13), (0.032, 0.07, 0.17))):
            hill_parts.append(cyl(rr * s, hh * s, (x, y + yy * s, z), PINE, r2=0.0, verts=12))
    hill_parts.append(cyl(0.004, 0.2, (-0.02, 0.25, 0), STEEL, verts=8))
    hill = join(hill_parts, 'Hill')
    roots.append(hill)
    flag = empty('Flag', at=(-0.02, 0.32, 0))
    for i, c in enumerate(('#1E9A4A', '#FCDD09', '#DA121A')):
        set_parent(box((0.08, 0.018, 0.003), (0.02, 0.338 - i * 0.018, 0), mat('Flag' + c, c, 0.7)), flag)
    roots.append(flag)

    ta = math.pi * 0.82
    tun = empty('Tunnel')
    tparts = []
    bpy.ops.mesh.primitive_cylinder_add(radius=0.115, depth=0.24, vertices=28, end_fill_type='NOTHING', location=(0, 0, 0))
    c = active()
    c.rotation_euler = (0, math.pi / 2, 0)
    bpy.ops.object.transform_apply(rotation=True)
    bm = bmesh.new()
    bm.from_mesh(c.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.001], context='VERTS')
    bm.to_mesh(c.data)
    bm.free()
    sol = c.modifiers.new('thick', 'SOLIDIFY')
    sol.thickness = 0.025
    tparts.append(finish(c, BRICK))
    for x in (-0.12, 0.12):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.118, minor_radius=0.018, major_segments=28, minor_segments=8, location=(x, 0, 0))
        t = active()
        t.rotation_euler = (0, math.pi / 2, 0)
        bpy.ops.object.transform_apply(rotation=True)
        bm = bmesh.new()
        bm.from_mesh(t.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.001], context='VERTS')
        bm.to_mesh(t.data)
        bm.free()
        tparts.append(finish(t, STONE))
    tj = join(tparts, 'TunnelMesh')
    set_parent(tj, tun)
    # three.js rotation about +Y is Blender rotation about +Z
    tun.location = P(math.cos(ta) * R, 0, math.sin(ta) * R)
    tun.rotation_euler = (0, 0, -ta - math.pi / 2)
    roots.append(tun)
    return roots


# ---------- The little robot on the shelf ----------
def build_robot():
    SHELL = mat('RobotShell', '#F1E8D8', 0.3, clearcoat=0.7)
    FACE = mat('RobotFace', '#14132F', 0.2)
    EYE = mat('RobotEye', '#5FE0C8', 0.3, emit='#5FE0C8', emit_strength=4)
    BULB = mat('RobotBulb', '#C8452F', 0.3, emit='#C8452F', emit_strength=3)
    ARM = mat('RobotArm', '#FFB03B', 0.35, clearcoat=0.5)
    CHEST = mat('RobotChest', '#2346E0', 0.3, emit='#2346E0', emit_strength=1)
    GREY = mat('RobotGrey', '#9A97B8', 0.4, 0.6)
    root = empty('Robot')
    body = empty('RobotBody', parent=root)
    set_parent(join([
        box((0.13, 0.14, 0.1), (0, 0.07, 0), SHELL, round_=0.022, segs=4),
        cyl(0.02, 0.004, (0, 0.08, 0.051), CHEST, axis='z', verts=20),
        cyl(0.03, 0.02, (0, 0.145, 0), GREY, verts=16),
    ], 'RobotBodyMesh'), body)
    head = empty('RobotHead', at=(0, 0.2, 0), parent=body)
    set_parent(join([
        box((0.15, 0.11, 0.11), (0, 0.2, 0), SHELL, round_=0.026, segs=4),
        box((0.11, 0.06, 0.006), (0, 0.2, 0.054), FACE, round_=0.002),
        cyl(0.004, 0.05, (0, 0.28, 0), GREY, verts=8),
    ], 'RobotHeadMesh'), head)
    for x in (-0.025, 0.025):
        e = cyl(0.011, 0.004, (x, 0.2, 0.058), EYE, axis='z', verts=16)
        e.name = 'RobotEyeMesh'
        set_parent(e, head)
    bulb = sphere(0.013, (0, 0.31, 0), BULB, segs=14, rings=10)
    bulb.name = 'RobotBulbMesh'
    set_parent(bulb, head)
    for side, nm in ((1, 'R'), (-1, 'L')):
        a = empty('RobotArm' + nm, at=(side * 0.075, 0.13, 0), parent=body)
        set_parent(tube((side * 0.078, 0.125, 0), (side * 0.085, 0.05, 0), 0.018, ARM), a)
    # feet
    for x in (-0.035, 0.035):
        set_parent(box((0.04, 0.02, 0.06), (x, -0.005, 0.005), GREY, round_=0.008), body)
    return root


# ---------- Desk lamp shell and the buna mug ----------
def build_desk():
    RED = mat('LampRed', '#C8452F', 0.3, 0.3, clearcoat=0.6)
    CREAM = mat('LampArm', '#F1E8D8', 0.25, 0.6)
    INNER = mat('LampInner', '#FFF4DC', 0.5, emit='#FFE6B0', emit_strength=0.4)
    BLUE = mat('MugBlue', '#2346E0', 0.25, clearcoat=0.8)
    YEL = mat('MugYellow', '#FFCD1F', 0.3, clearcoat=0.8)
    COFFEE = mat('Buna', '#3B2012', 0.08, clearcoat=1.0)

    lamp = empty('Lamp')
    set_parent(join([
        cyl(0.085, 0.024, (0, 0.012, 0), RED, r2=0.075, verts=36, round_=0.006),
        sphere(0.016, (0, 0.03, 0), CREAM, segs=14, rings=10),
        tube((0, 0.03, 0), (0.12, 0.4, 0.13), 0.009, CREAM),
        sphere(0.016, (0.12, 0.4, 0.13), CREAM, segs=14, rings=10),
        tube((0.12, 0.4, 0.13), (0.34, 0.51, 0.21), 0.009, CREAM),
    ], 'LampArmMesh'), lamp)
    head = empty('LampHead', at=(0.36, 0.5, 0.22), parent=lamp)
    bpy.ops.mesh.primitive_cone_add(radius1=0.08, radius2=0.03, depth=0.13, vertices=36, end_fill_type='NOTHING', location=P(0.36, 0.5, 0.22))
    shade = active()
    sol = shade.modifiers.new('thick', 'SOLIDIFY')
    sol.thickness = 0.004
    finish(shade, RED)
    inner = cyl(0.03, 0.01, (0.36, 0.565, 0.22), INNER, verts=24)
    hj = join([shade, inner, sphere(0.02, (0.36, 0.58, 0.22), CREAM, segs=14, rings=10)], 'LampHeadMesh')
    # the site tilts the head about this pivot, mesh points down by default
    hj.rotation_euler = (0, 0.5, 0)
    set_parent(hj, head)

    mug = empty('Mug')
    body = cyl(0.038, 0.09, (0, 0.045, 0), BLUE, r2=0.034, verts=36, cap=True, round_=0.004)
    band = cyl(0.0388, 0.012, (0, 0.07, 0), YEL, verts=36)
    buna = cyl(0.034, 0.004, (0, 0.084, 0), COFFEE, verts=32)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.022, minor_radius=0.007, major_segments=24, minor_segments=8, location=P(0.045, 0.048, 0))
    handle = active()
    handle.rotation_euler = (math.pi / 2, 0, 0)
    finish(handle, BLUE)
    set_parent(join([body, band, buna, handle], 'MugMesh'), mug)
    return lamp, mug


def screen_plane(w, h, at, yaw, name, material):
    """A flat screen with 0..1 UVs, facing three.js +Z turned by yaw."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
    o = active()
    o.scale = (w, h, 1)
    o.rotation_euler = (math.pi / 2, 0, 0)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.location = P(*at)
    o.rotation_euler = (0, 0, yaw)
    return finish(o, material, smooth=False, name=name)


def build_setup():
    """The developer desk setup around the main monitor (which the site draws itself)."""
    MAT = mat('DeskMat', '#23242C', 0.9, sheen=0.5)
    BLACK = mat('SetupBlack', '#15161B', 0.4, 0.4)
    ALU = mat('SetupAlu', '#B9BEC7', 0.28, 0.9)
    GLOW = mat('LightBarGlow', '#FFF1D6', 0.3, emit='#FFE6B8', emit_strength=5)
    SCREEN2 = mat('Screen2', '#101030', 0.2, emit='#202060', emit_strength=1)
    LAPSCREEN = mat('LaptopScreen', '#101030', 0.2, emit='#202060', emit_strength=1)
    roots = []
    roots.append(box((1.0, 0.004, 0.38), (-0.1, 0.762, -2.31), MAT, round_=0.012, name='DeskMat'))
    # monitor arm clamped to the back edge, holding the main screen
    arm = join([
        box((0.07, 0.05, 0.08), (-0.1, 0.745, -3.02), BLACK, round_=0.008),
        cyl(0.016, 0.5, (-0.1, 1.0, -3.02), ALU, verts=20),
        tube((-0.1, 1.2, -3.02), (-0.1, 1.27, -2.95), 0.018, BLACK),
        box((0.12, 0.12, 0.02), (-0.1, 1.29, -2.915), BLACK, round_=0.006),
    ], 'MonitorArm')
    roots.append(arm)
    # light bar on top of the main screen
    bar = join([
        cyl(0.013, 0.5, (-0.1, 1.66, -2.875), BLACK, axis='x', verts=20, round_=0.003),
        box((0.46, 0.004, 0.012), (-0.1, 1.646, -2.868), GLOW),
        box((0.03, 0.05, 0.03), (-0.1, 1.64, -2.9), BLACK, round_=0.006),
    ], 'LightBar')
    roots.append(bar)
    # second monitor, portrait, turned toward the chair
    yaw2 = -0.6
    m2 = empty('Monitor2')
    body = join([
        box((0.39, 0.66, 0.03), (0, 1.24, -0.015), BLACK, round_=0.01),
        cyl(0.02, 0.32, (0, 0.92, -0.04), ALU, verts=16),
        box((0.2, 0.012, 0.16), (0, 0.766, -0.04), ALU, round_=0.006),
    ], 'Monitor2Body')
    scr = screen_plane(0.36, 0.62, (0, 1.24, 0.0012), 0, 'Monitor2Screen', SCREEN2)
    for o in (body, scr):
        o.parent = m2
        o.matrix_parent_inverse = Matrix.Identity(4)
    m2.location = P(0.86, 0, -2.86)
    m2.rotation_euler = (0, 0, yaw2)
    roots.append(m2)
    # laptop on an aluminium stand, left of the main screen
    lap = empty('Laptop', at=(-0.8, 0.76, -2.72))
    stand = join([
        box((0.26, 0.008, 0.22), (0, 0.06, 0), ALU, rot=(0.35, 0, 0), round_=0.003),
        box((0.012, 0.1, 0.012), (-0.1, 0.03, -0.08), ALU),
        box((0.012, 0.1, 0.012), (0.1, 0.03, -0.08), ALU),
        box((0.3, 0.012, 0.21), (0, 0.075, 0.0), ALU, rot=(0.35, 0, 0), round_=0.004),
        box((0.3, 0.2, 0.008), (0, 0.18, -0.155), ALU, rot=(-0.25, 0, 0), round_=0.004),
    ], 'LaptopBody')
    lscr = screen_plane(0.28, 0.18, (0, 0.18, -0.15), 0, 'LaptopScreen', LAPSCREEN)
    lscr.rotation_euler = (0.25, 0, 0)
    for o in (stand, lscr):
        o.parent = lap
        o.matrix_parent_inverse = Matrix.Identity(4)
    lap.location = P(-0.8, 0.76, -2.72)
    lap.rotation_euler = (0, 0, 0.55)
    roots.append(lap)
    # headphones on a stand at the right of the desk
    hp = join([
        cyl(0.05, 0.012, (1.12, 0.766, -2.55), BLACK, verts=24, round_=0.003),
        cyl(0.008, 0.28, (1.12, 0.91, -2.55), ALU, verts=12),
        tube((1.06, 1.04, -2.55), (1.18, 1.04, -2.55), 0.012, BLACK),
        cyl(0.04, 0.03, (1.045, 0.97, -2.55), BLACK, axis='x', verts=24, round_=0.008),
        cyl(0.04, 0.03, (1.195, 0.97, -2.55), BLACK, axis='x', verts=24, round_=0.008),
        cyl(0.03, 0.008, (1.025, 0.97, -2.55), mat('HeadphoneAccent', '#2346E0', 0.4), axis='x', verts=20),
    ], 'HeadphoneStand')
    roots.append(hp)
    return roots



# ---------- Bed: he sleeps here at night ----------
def build_bed():
    """Local axes: the head end at -z, origin at the centre of the bed on the floor. Mattress top at 0.52."""
    OAK = mat('Oak', '#9A6A43', 0.55, clearcoat=0.3)
    UPH = mat('Headboard', '#2B3A67', 0.85, sheen=0.6)
    SHEET = mat('Sheet', '#F3EFE6', 0.8, sheen=0.3)
    COVER = mat('Blanket', '#D99A2B', 0.9, sheen=0.7)
    PILLOW = mat('Pillow', '#FBF8F2', 0.85, sheen=0.4)
    STRIPE = mat('BlanketStripe', '#2346E0', 0.9, sheen=0.6)
    LW, LL = 1.0, 2.05
    frame = [
        box((LW + 0.08, 0.2, LL + 0.04), (0, 0.22, 0), OAK, round_=0.02),  # side rails and foot
        box((LW + 0.1, 0.36, 0.06), (0, 0.18, LL / 2 + 0.01), OAK, round_=0.02),  # footboard
        box((LW + 0.14, 1.02, 0.08), (0, 0.51, -LL / 2 - 0.02), OAK, round_=0.025),  # headboard frame
    ]
    for sx in (-1, 1):
        for sz in (-1, 1):
            frame.append(cyl(0.028, 0.13, (sx * (LW / 2 - 0.02), 0.065, sz * (LL / 2 - 0.04)), OAK, r2=0.022, verts=12))
    root = empty('Bed')
    set_parent(join(frame, 'BedFrame'), root)
    # upholstered headboard with three soft panels
    pads = [box((0.33, 0.62, 0.06), (x, 0.66, -LL / 2 + 0.035), UPH, round_=0.028, segs=2) for x in (-0.34, 0, 0.34)]
    set_parent(join(pads, 'Headboard'), root)
    set_parent(box((LW - 0.02, 0.2, LL - 0.06), (0, 0.42, 0.0), SHEET, round_=0.05, segs=2, name='Mattress'), root)
    pil = [box((0.62, 0.12, 0.36), (0, 0.585, -LL / 2 + 0.26), PILLOW, rot=(-0.25, 0, 0), round_=0.055, segs=3)]
    set_parent(join(pil, 'Pillow'), root)
    # in the day: the blanket folded at the foot
    fold = join([box((LW + 0.02, 0.07, 0.42), (0, 0.555, LL / 2 - 0.3), COVER, round_=0.03, segs=3),
                 box((LW + 0.03, 0.072, 0.05), (0, 0.556, LL / 2 - 0.36), STRIPE, round_=0.02)], 'BlanketFolded')
    set_parent(fold, root)
    # at night: the blanket over a sleeping body (head on the pillow, feet at the foot end)
    nx, nz = 24, 32
    across = [-0.56, -0.545, -0.525] + [-0.5 + i / 18 for i in range(19)] + [0.525, 0.545, 0.56]
    bm = bmesh.new()
    grid = []
    z0, z1 = -0.58, LL / 2 + 0.02
    # his measured sleeping body (written by build_human.py), so nothing pokes through
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'body_profile.json')) as fh:
        prof = json.load(fh)
    body = [(i * prof['cell'], j * prof['cell'], h) for i, j, h in prof['top'] if j * prof['cell'] > z0 - 0.08]
    def height(x, z):
        ax = abs(x)
        # cloth lies on the highest points and slopes down between them
        lift = max(0.0, max(h - 1.7 * max(0.0, math.hypot(x - bx, z - bz) - 0.045) for bx, bz, h in body))
        top = 0.52 + 0.012 + (lift + 0.022 if lift > 0 else 0)
        # soft fall over the mattress sides
        return top + (0.32 - top) * smoothstep(0.5, 0.545, ax)  # hangs just outside the mattress edge
    for j in range(nz + 1):
        z = z0 + (z1 - z0) * j / nz
        row = []
        for i in range(nx + 1):
            x = across[i]
            row.append(bm.verts.new(P(x, height(x, z), z)))
        grid.append(row)
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('BlanketOver')
    bm.to_mesh(me)
    bm.free()
    over = bpy.data.objects.new('BlanketOver', me)
    bpy.context.collection.objects.link(over)
    sol = over.modifiers.new('s', 'SOLIDIFY')
    sol.thickness = 0.018
    finish(over, COVER)
    # the sheet turned down over the blanket at the chest
    bm = bmesh.new()
    rows = [[bm.verts.new(P(x * 1.012, height(x, zz) + 0.012, zz)) for x in across] for zz in (z0 - 0.012, z0 + 0.04, z0 + 0.1)]
    for lo, hi in zip(rows, rows[1:]):
        for i in range(nx):
            bm.faces.new((lo[i], lo[i + 1], hi[i + 1], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('SheetTurn')
    bm.to_mesh(me)
    bm.free()
    turn = bpy.data.objects.new('SheetTurn', me)
    bpy.context.collection.objects.link(turn)
    turn.modifiers.new('s', 'SOLIDIFY').thickness = 0.012
    finish(turn, SHEET)
    over2 = join([over, turn], 'BlanketOver')
    set_parent(over2, root)
    # nightstand with a lamp, a book and his glasses
    ns = empty('Nightstand', at=(-0.78, 0, -0.78), parent=root)
    parts = [box((0.42, 0.5, 0.38), (-0.78, 0.25, -0.78), OAK, round_=0.02),
             box((0.36, 0.14, 0.012), (-0.78, 0.33, -0.589), mat('Drawer', '#7C5333', 0.6), round_=0.004),
             cyl(0.012, 0.03, (-0.78, 0.33, -0.582), mat('Brass', '#C9A45C', 0.3, 0.9), axis='z', verts=12),
             cyl(0.06, 0.02, (-0.84, 0.51, -0.85), mat('LampBase', '#E8E2D4', 0.4), verts=20),
             cyl(0.008, 0.2, (-0.84, 0.62, -0.85), mat('Brass', '#C9A45C', 0.3, 0.9), verts=10),
             box((0.16, 0.035, 0.22), (-0.72, 0.518, -0.72), mat('Book', '#2346E0', 0.6), rot=(0, 0.3, 0), round_=0.004)]
    set_parent(join(parts, 'NightstandMesh'), ns)
    shade = cyl(0.085, 0.12, (-0.84, 0.76, -0.85), mat('NightShade', '#FFE7B8', 0.6, emit='#FFD08A', emit_strength=0.6), r2=0.06, verts=24, cap=False)
    sol2 = shade.modifiers.new('s', 'SOLIDIFY')
    sol2.thickness = 0.004
    shade.name = 'NightLamp'
    set_parent(shade, ns)
    return root



# ---------- his gaming chair, on its own (the realistic Dagim is built by build_human.py) ----------
def build_chair():
    PLASTIC = mat('Plastic', '#1C1E2E', 0.45, 0.2)
    CHROME = mat('Chrome', '#D6DAE2', 0.15, 1.0)
    root = empty('Chair')

    # gaming chair. The star base and casters do not swivel
    PU = mat('ChairPU', '#141418', 0.5, sheen=0.3)
    ACCENT = mat('ChairAccent', '#2346E0', 0.55, sheen=0.4)
    ALU = mat('Alu', '#9EA4AE', 0.3, 0.9)
    base_parts = []
    for i in range(5):
        a = i / 5 * math.pi * 2
        x, z = math.sin(a), math.cos(a)
        # tapered aluminium leg, curving down at the end
        base_parts.append(tube((x * 0.04, 0.1, z * 0.04), (x * 0.27, 0.085, z * 0.27), 0.026, ALU, 0.017))
        base_parts.append(cyl(0.02, 0.03, (x * 0.3, 0.075, z * 0.3), ALU, verts=14, round_=0.004))
        # dual-wheel caster: hood plus two wheels on one axle
        cx, cz = x * 0.31, z * 0.31
        hood = box((0.05, 0.035, 0.06), (cx, 0.052, cz + 0.0), PLASTIC, rot=(0, a, 0), round_=0.012, segs=3)
        base_parts.append(hood)
        for side in (-1, 1):
            ox, oz = math.cos(a) * side * 0.021, -math.sin(a) * side * 0.021
            w = cyl(0.03, 0.014, (cx + ox, 0.03, cz + oz), PLASTIC, axis='x', verts=24, round_=0.004)
            w.rotation_euler.z = -a
            base_parts.append(w)
            hub = cyl(0.012, 0.016, (cx + ox, 0.03, cz + oz), CHROME, axis='x', verts=12)
            hub.rotation_euler.z = -a
            base_parts.append(hub)
    base_parts.append(cyl(0.065, 0.05, (0, 0.11, 0), ALU, r2=0.045, verts=28, round_=0.008))
    base_parts.append(cyl(0.036, 0.16, (0, 0.2, 0), PLASTIC, r2=0.032, verts=20))  # telescopic shroud
    base_parts.append(cyl(0.024, 0.14, (0, 0.33, 0), CHROME, verts=20))  # gas lift
    base = join(base_parts, 'ChairBase')
    set_parent(base, root)

    swivel = empty('Swivel', parent=root)

    # racing-style bucket seat, tall winged back, pillows, 4D arm rests
    seat_parts = [
        box((0.26, 0.05, 0.24), (0, 0.41, 0), PLASTIC, round_=0.01),  # tilt mechanism
        box((0.03, 0.012, 0.2), (0.15, 0.405, 0.06), CHROME, rot=(0, 0.25, 0), round_=0.004),  # recline lever
        box((0.5, 0.085, 0.5), (0, 0.47, 0.02), PU, round_=0.04, segs=5),
        box((0.32, 0.02, 0.42), (0, 0.515, 0.03), ACCENT, round_=0.008, segs=3),  # seat centre panel
    ]
    for sd in (-1, 1):
        # seat side bolsters
        seat_parts.append(tube((sd * 0.2, 0.53, -0.18), (sd * 0.21, 0.54, 0.22), 0.04, PU, 0.036))
        # back: wings either side, shoulder wings at the top
        seat_parts.append(tube((sd * 0.2, 0.62, -0.29), (sd * 0.215, 1.22, -0.35), 0.045, PU, 0.04))
        seat_parts.append(tube((sd * 0.215, 1.22, -0.35), (sd * 0.17, 1.38, -0.37), 0.042, PU, 0.035))
        # arm rest: post and padded top
        seat_parts.append(box((0.035, 0.2, 0.05), (sd * 0.29, 0.56, -0.02), PLASTIC, round_=0.01))
        seat_parts.append(box((0.08, 0.03, 0.26), (sd * 0.29, 0.675, 0.02), PU, round_=0.014, segs=4))
        seat_parts.append(box((0.03, 0.1, 0.05), (sd * 0.24, 0.45, -0.02), PLASTIC, round_=0.008))
        # harness slots
        seat_parts.append(box((0.03, 0.08, 0.02), (sd * 0.09, 1.3, -0.33), PLASTIC, rot=(-0.12, 0, 0), round_=0.008))
    seat_parts += [
        box((0.38, 0.86, 0.08), (0, 0.98, -0.33), PU, rot=(-0.1, 0, 0), round_=0.035, segs=5),
        box((0.22, 0.7, 0.02), (0, 0.97, -0.285), ACCENT, rot=(-0.1, 0, 0), round_=0.008, segs=3),  # back centre panel
        box((0.26, 0.11, 0.07), (0, 1.27, -0.27), PU, rot=(-0.1, 0, 0), round_=0.035, segs=5),  # head pillow
        box((0.3, 0.13, 0.07), (0, 0.8, -0.25), mat('ChairPillow', '#FFCD1F', 0.6, sheen=0.4), rot=(-0.1, 0, 0), round_=0.035, segs=5),  # lumbar
    ]
    seat = join(seat_parts, 'Seat')
    set_parent(seat, swivel)
    return root


ONLY = argv[argv.index('--only') + 1].split(',') if '--only' in argv else None


def build_all():
    if ONLY:
        for name in ONLY:
            reset()
            MATS.clear()
            if name == 'bed':
                export(os.path.join(OUT, 'bed.glb'), [build_bed()])
            elif name == 'setup':
                export(os.path.join(OUT, 'setup.glb'), build_setup(), uvs=True)
            elif name == 'chair':
                export(os.path.join(OUT, 'chair.glb'), [build_chair()])
            elif name == 'dagim':
                export(os.path.join(OUT, 'dagim.glb'), [build_dagim()])
        return
    reset()
    d = build_dagim()
    export(os.path.join(OUT, 'dagim.glb'), [d])
    reset()
    MATS.clear()
    t = build_train()
    export(os.path.join(OUT, 'train.glb'), t)
    reset()
    MATS.clear()
    r = build_robot()
    export(os.path.join(OUT, 'robot.glb'), [r])
    reset()
    MATS.clear()
    lamp, mug = build_desk()
    export(os.path.join(OUT, 'desk.glb'), [lamp, mug])
    reset()
    MATS.clear()
    export(os.path.join(OUT, 'setup.glb'), build_setup(), uvs=True)
    reset()
    MATS.clear()
    export(os.path.join(OUT, 'bed.glb'), [build_bed()])


if __name__ == '__main__':
    build_all()
