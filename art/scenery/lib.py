"""Blender helpers for the scenery and item art. Runs headless, never through MCP.

Convention: the camera looks along +Y, X is right, Z is up. One unit is 100 px
in the scenes. Light comes from the upper left and is warm, shadows lean
blue-green (docs/ART.md).
"""
import math, os, random, sys
import bpy
import numpy as np
from mathutils import Vector, Matrix, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
TMP = os.environ.get('LURK_TMP', '/tmp/lurkwood-art')
os.makedirs(TMP, exist_ok=True)
INK = '#2a1710'


def rgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


def mixhex(a, b, t):
    pa = [int(a.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)]
    pb = [int(b.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)]
    return '#%02x%02x%02x' % tuple(round(x + (y - x) * t) for x, y in zip(pa, pb))


# ---------------------------------------------------------------- scene

def reset(w, h, width_units, tilt=0.0, center=(0, 0), transparent=True, sun=(38, 42), samples=32,
          soft=6.0, ambient=.22):
    """Empty scene with an orthographic camera seeing `width_units` across."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    COUNT[0] = 0
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.eevee.taa_render_samples = samples
    s.eevee.use_shadows = True
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.resolution_percentage = 100
    s.render.film_transparent = transparent
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.render.image_settings.color_depth = '8'
    s.render.image_settings.compression = 15
    s.render.dither_intensity = 0
    s.render.filter_size = 1.2
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    # sensor fit is on the larger side by default: pin it to the width
    cam.data.sensor_fit = 'HORIZONTAL'
    cam.data.ortho_scale = width_units
    cam.data.clip_end = 400
    t = math.radians(tilt)
    d = Vector((0, math.cos(t), -math.sin(t)))
    c = Vector((center[0], 0, center[1]))
    cam.location = c - d * 100
    cam.rotation_euler = (math.pi / 2 - t, 0, 0)
    s.camera = cam
    w_ = bpy.data.worlds.new('w')
    s.world = w_
    w_.use_nodes = True
    bg = next(n for n in w_.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (1, 1, 1, 1)
    bg.inputs[1].default_value = ambient
    l = bpy.data.lights.new('sun', 'SUN')
    l.energy = math.pi
    l.angle = math.radians(soft)
    l.shadow_filter_radius = 2.5
    l.use_shadow_jitter = True
    o = bpy.data.objects.new('sun', l)
    s.collection.objects.link(o)
    az, el = math.radians(sun[0]), math.radians(sun[1])
    # direction from the subject to the light: left, up, towards the camera
    v = Vector((-math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    o.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()
    return s


def render(name):
    s = bpy.context.scene
    p = os.path.join(TMP, name + '.png')
    s.render.filepath = p
    bpy.ops.render.render(write_still=True)
    return p


# ---------------------------------------------------------------- materials

MATS = {}
COUNT = [0]


class N:
    """Tiny node-graph builder."""

    def __init__(self, mat):
        mat.use_nodes = True
        self.t = mat.node_tree
        self.t.nodes.clear()

    def n(self, kind, **kw):
        x = self.t.nodes.new(kind)
        for k, v in kw.items():
            setattr(x, k, v)
        return x

    def l(self, a, b):
        self.t.links.new(a, b)

    def val(self, sock, v):
        if hasattr(v, 'links') or isinstance(v, bpy.types.NodeSocket):
            self.l(v, sock)
        else:
            sock.default_value = v

    def math(self, op, a, b=0.0, c=0.0, clamp=False):
        x = self.n('ShaderNodeMath', operation=op, use_clamp=clamp)
        self.val(x.inputs[0], a)
        self.val(x.inputs[1], b)
        self.val(x.inputs[2], c)
        return x.outputs[0]

    def mix(self, f, a, b, mode='MIX'):
        x = self.n('ShaderNodeMix', data_type='RGBA', blend_type=mode, clamp_factor=True)
        cs = [i for i in x.inputs if i.type == 'RGBA']
        fs = [i for i in x.inputs if i.type == 'VALUE' and i.enabled]
        self.val(fs[0], f)
        for s, v in zip(cs, (a, b)):
            if isinstance(v, str):
                v = rgb(v) + [1]
            self.val(s, v)
        return next(o for o in x.outputs if o.type == 'RGBA')

    def smooth(self, x, lo, hi):
        m = self.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        self.val(m.inputs[0], x)
        m.inputs[1].default_value, m.inputs[2].default_value = lo, hi
        m.inputs[3].default_value, m.inputs[4].default_value = 0, 1
        return m.outputs[0]

    def noise(self, scale, detail=2, coord='Object', stretch=(1, 1, 1), rough=.5, rnd=True):
        c = self.n('ShaderNodeTexCoord')
        mp = self.n('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = stretch
        self.l(c.outputs[coord], mp.inputs[0])
        x = self.n('ShaderNodeTexNoise', noise_dimensions='4D')
        self.l(mp.outputs[0], x.inputs['Vector'])
        x.inputs['Scale'].default_value = scale
        x.inputs['Detail'].default_value = detail
        x.inputs['Roughness'].default_value = rough
        if rnd:
            oi = self.n('ShaderNodeObjectInfo')
            # the pass index, not Random: a tiled copy must carry the same brush marks
            self.l(self.math('MULTIPLY', oi.outputs['Object Index'], 1.37), x.inputs['W'])
        return next(o for o in x.outputs if o.type == 'VALUE')


def paint(dark, mid, light, rim='#ffe2a0', rim_amt=.5, brush=.16, bscale=2.2, t1=.30, t2=.66, w=.07,
          stretch=(1, 1, 1), streak=None, streak_amt=.35, streak_scale=3, streak_stretch=(1, 1, .12),
          spots=None, gloss=0.0, gloss_size=.955, glow=None, glow_amt=0.0, grad=None, alpha=None,
          key=None, vcol=False, moss=None):
    """Hand-painted toon material: three tones with brushy edges, a warm rim from
    the light side, optional streaks (grain), spots, a hard gloss mark and glow.

    grad = (z0, z1, hex, amount): object-space gradient towards a colour.
    vcol: multiply by the 'tint' colour attribute.
    """
    k = key or repr((dark, mid, light, rim, rim_amt, brush, bscale, t1, t2, w, stretch, streak, streak_amt,
                     streak_scale, streak_stretch, spots, gloss, gloss_size, glow, glow_amt, grad, alpha, vcol, moss))
    if k in MATS:
        return MATS[k]
    m = bpy.data.materials.new('paint')
    g = N(m)
    d = g.n('ShaderNodeBsdfDiffuse')
    d.inputs[0].default_value = (1, 1, 1, 1)
    sr = g.n('ShaderNodeShaderToRGB')
    g.l(d.outputs[0], sr.inputs[0])
    bw = g.n('ShaderNodeRGBToBW')
    g.l(sr.outputs[0], bw.inputs[0])
    n1 = g.noise(bscale, 3, stretch=stretch)
    lit = g.math('ADD', bw.outputs[0], g.math('MULTIPLY', g.math('SUBTRACT', n1, .5), brush * 2))
    c = g.mix(g.smooth(lit, t1 - w, t1 + w), dark, mid)
    c = g.mix(g.smooth(lit, t2 - w, t2 + w), c, light)
    if grad:
        tc = g.n('ShaderNodeTexCoord')
        sp = g.n('ShaderNodeSeparateXYZ')
        g.l(tc.outputs['Object'], sp.inputs[0])
        f = g.math('MULTIPLY', g.smooth(sp.outputs[2], grad[0], grad[1]) if grad[1] > grad[0]
                   else g.math('SUBTRACT', 1, g.smooth(sp.outputs[2], grad[1], grad[0])), grad[3])
        c = g.mix(f, c, grad[2])
    if streak:
        s_ = g.noise(streak_scale, 3, stretch=streak_stretch, rough=.6)
        c = g.mix(g.math('MULTIPLY', g.smooth(s_, .52, .60), streak_amt), c, streak)
    if moss:  # (dark, light, scale, threshold): moss creeping over the lit side
        s_ = g.noise(moss[2], 4, rough=.65)
        f = g.smooth(g.math('ADD', s_, g.math('MULTIPLY', g.math('SUBTRACT', bw.outputs[0], .5), .10)), moss[3], moss[3] + .03)
        c = g.mix(f, c, g.mix(g.smooth(lit, .38, .55), moss[0], moss[1]))
    if spots:
        vo = g.n('ShaderNodeTexVoronoi', feature='F1')
        tc = g.n('ShaderNodeTexCoord')
        g.l(tc.outputs['Object'], vo.inputs['Vector'])
        vo.inputs['Scale'].default_value = spots[1]
        wob = g.math('MULTIPLY', g.math('SUBTRACT', g.noise(5, 1), .5), .12)
        f = g.math('SUBTRACT', 1, g.smooth(g.math('ADD', vo.outputs['Distance'], wob), spots[2], spots[2] + .04))
        c = g.mix(g.math('MULTIPLY', f, spots[3] if len(spots) > 3 else 1), c, spots[0])
    if vcol:
        a = g.n('ShaderNodeVertexColor', layer_name='tint')
        c = g.mix(1.0, c, a.outputs[0], 'MULTIPLY')
    # rim light, only on the upper-left side, in camera space
    geo = g.n('ShaderNodeNewGeometry')
    tr = g.n('ShaderNodeVectorTransform', vector_type='NORMAL', convert_from='WORLD', convert_to='CAMERA')
    g.l(geo.outputs['Normal'], tr.inputs[0])
    if rim_amt:
        lw = g.n('ShaderNodeLayerWeight')
        lw.inputs[0].default_value = .5
        dt = g.n('ShaderNodeVectorMath', operation='DOT_PRODUCT')
        g.l(tr.outputs[0], dt.inputs[0])
        dt.inputs[1].default_value = Vector((-.62, .78, 0)).normalized()
        r = g.math('MULTIPLY', g.smooth(lw.outputs['Facing'], .60, .72), g.smooth(dt.outputs['Value'], .35, .6))
        c = g.mix(g.math('MULTIPLY', r, rim_amt), c, rim)
    if gloss:
        dt = g.n('ShaderNodeVectorMath', operation='DOT_PRODUCT')
        g.l(tr.outputs[0], dt.inputs[0])
        # the camera-space vector transform points +Z away from the viewer
        dt.inputs[1].default_value = Vector((-.42, .48, -.77)).normalized()
        dv = g.math('ABSOLUTE', dt.outputs['Value'])
        c = g.mix(g.math('MULTIPLY', g.smooth(dv, gloss_size, gloss_size + .012), gloss), c, '#fffdf2')
    if glow:
        lw = g.n('ShaderNodeLayerWeight')
        lw.inputs[0].default_value = .4
        c = g.mix(g.math('MULTIPLY', g.math('SUBTRACT', 1, lw.outputs['Facing']), glow_amt), c, glow)
    em = g.n('ShaderNodeEmission')
    g.l(c, em.inputs[0])
    out = g.n('ShaderNodeOutputMaterial')
    if alpha is not None:
        tp = g.n('ShaderNodeBsdfTransparent')
        mx = g.n('ShaderNodeMixShader')
        mx.inputs[0].default_value = alpha
        g.l(tp.outputs[0], mx.inputs[1])
        g.l(em.outputs[0], mx.inputs[2])
        g.l(mx.outputs[0], out.inputs[0])
        m.surface_render_method = 'BLENDED'
    else:
        g.l(em.outputs[0], out.inputs[0])
    MATS[k] = m
    return m


def flat(col, strength=1.0):
    k = ('flat', col, strength)
    if k in MATS:
        return MATS[k]
    m = bpy.data.materials.new('flat')
    g = N(m)
    em = g.n('ShaderNodeEmission')
    em.inputs[0].default_value = rgb(col) + [1]
    em.inputs[1].default_value = strength
    out = g.n('ShaderNodeOutputMaterial')
    g.l(em.outputs[0], out.inputs[0])
    MATS[k] = m
    return m


def ink(col=INK):
    m = flat(col)
    if 'ink' not in m:
        m = m.copy()
        m['ink'] = 1
        MATS[('flat', col, 1.0)] = m
        m.use_backface_culling = True
    return m


# ---------------------------------------------------------------- meshes

def add(name, verts, faces, mat=None, smooth=True, tint=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(int(i) for i in f) for f in faces])
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if tint is not None:
        a = me.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT')
        t = np.ones((len(verts), 4), np.float32)
        t[:, :3] = tint
        a.data.foreach_set('color', t.ravel())
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if mat:
        me.materials.append(mat)
    COUNT[0] += 1
    o.pass_index = COUNT[0] % 997
    return o


def catmull(pts, n=12, closed=False):
    p = np.array(pts, float)
    m = len(p)
    out = []
    for i in range(m if closed else m - 1):
        if closed:
            a, b, c, d = p[(i - 1) % m], p[i], p[(i + 1) % m], p[(i + 2) % m]
        else:
            b, c = p[i], p[i + 1]
            a = p[i - 1] if i else 2 * b - c
            d = p[i + 2] if i + 2 < m else 2 * c - b
        for j in range(n):
            t = j / n
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed:
        out.append(p[-1])
    return np.array(out)


def tube_mesh(path, radius, seg=12, closed=False, bump=None, cap=.5):
    """Tube along a dense path. radius: number or per-point array. bump(i, ang) scales it."""
    P = np.array(path, float)
    n = len(P)
    R = np.broadcast_to(np.array(radius, float), (n,)) if np.ndim(radius) == 0 else np.interp(
        np.linspace(0, 1, n), np.linspace(0, 1, len(radius)), radius)
    if closed:
        T = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    else:
        T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    up = np.array([0, -1, 0.]) if abs(T[0][1]) < .9 else np.array([1, 0, 0.])
    U = np.zeros_like(P)
    u = up - T[0] * up.dot(T[0])
    u /= np.linalg.norm(u)
    for i in range(n):
        u = u - T[i] * u.dot(T[i])
        u /= np.linalg.norm(u) + 1e-9
        U[i] = u
    if closed:  # spread the frame mismatch so that the seam closes
        e = U[0] - T[-1] * U[0].dot(T[-1])
        e /= np.linalg.norm(e)
        ang = math.atan2(np.dot(np.cross(U[-1], e), T[-1]), np.dot(U[-1], e))
        for i in range(n):
            a = ang * i / (n - 1)
            U[i] = U[i] * math.cos(a) + np.cross(T[i], U[i]) * math.sin(a)
    V = np.cross(T, U)
    vs, fs = [], []
    for i in range(n):
        for j in range(seg):
            a = 2 * math.pi * j / seg
            r = R[i] * (bump(i / (n - 1), a) if bump else 1)
            vs.append(P[i] + (U[i] * math.cos(a) + V[i] * math.sin(a)) * r)
    for i in range(n if closed else n - 1):
        k = (i + 1) % n
        for j in range(seg):
            l = (j + 1) % seg
            fs.append((i * seg + j, i * seg + l, k * seg + l, k * seg + j))
    if not closed:
        vs += [P[0] - T[0] * R[0] * cap, P[-1] + T[-1] * R[-1] * cap]
        a, b = len(vs) - 2, len(vs) - 1
        for j in range(seg):
            l = (j + 1) % seg
            fs.append((a, l, j))
            fs.append((b, (n - 1) * seg + j, (n - 1) * seg + l))
    return vs, fs


def tube(path, radius, mat, seg=12, closed=False, bump=None, name='tube', cap=.5):
    v, f = tube_mesh(path, radius, seg, closed, bump, cap)
    return add(name, v, f, mat)


def revolve(profile, mat, seg=48, bump=None, name='rev'):
    """Turn a list of (radius, z) round the Z axis. bump(ang, k) scales the radius."""
    vs, fs = [], []
    n = len(profile)
    for i, (r, z) in enumerate(profile):
        for j in range(seg):
            a = 2 * math.pi * j / seg
            q = r * (bump(a, i / (n - 1)) if bump else 1)
            vs.append((q * math.cos(a), q * math.sin(a), z))
    for i in range(n - 1):
        for j in range(seg):
            l = (j + 1) % seg
            fs.append((i * seg + j, i * seg + l, (i + 1) * seg + l, (i + 1) * seg + j))
    return add(name, vs, fs, mat)


def ball(r=1, loc=(0, 0, 0), scale=(1, 1, 1), mat=None, seg=48, noise=0.0, nscale=1.5, seed=0, name='ball'):
    vs, fs = [], []
    ring = seg // 2
    from mathutils import noise as mn
    for i in range(ring + 1):
        th = math.pi * i / ring
        for j in range(seg):
            a = 2 * math.pi * j / seg
            v = Vector((math.sin(th) * math.cos(a), math.sin(th) * math.sin(a), math.cos(th)))
            k = r
            if noise:
                k *= 1 + noise * mn.noise(v * nscale + Vector((seed * 7.3, seed * 3.1, seed)))
            vs.append((v.x * k * scale[0], v.y * k * scale[1], v.z * k * scale[2]))
    for i in range(ring):
        for j in range(seg):
            l = (j + 1) % seg
            fs.append((i * seg + j, (i + 1) * seg + j, (i + 1) * seg + l, i * seg + l))
    o = add(name, vs, fs, mat)
    weld(o)
    o.location = loc
    return o


def weld(o, d=1e-4):
    import bmesh
    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=d)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(o.data)
    b.free()
    o.data.update()


def _resample(pts, step):
    P = np.array(pts, float)
    P = P[np.linalg.norm(P - np.roll(P, 1, 0), axis=1) > 1e-6]
    out = []
    for a, b in zip(P, np.roll(P, -1, 0)):
        n = max(1, int(math.ceil(np.linalg.norm(b - a) / step)))
        out += [a + (b - a) * i / n for i in range(n)]
    return np.array(out)


def slab(pts, depth, mat, bevel=.06, y=0, name='slab', dome=0.0, res=34, reach=.22, holes=()):
    """Closed 2D outline in XZ, given thickness along Y and a rounded edge.

    dome > 0 pillows the front so that light rolls over it. The surface is a
    height over the outline (a function of the distance to the edge), so deep
    notches and sharp points cannot tear it the way an offset curve does.
    """
    from mathutils.geometry import delaunay_2d_cdt
    size = float(np.ptp(np.array(pts, float), axis=0).max())
    step = size / res
    loops = []
    for k, lp in enumerate((pts, *holes)):
        l = _resample(lp, step * .7)
        x, z = l.T
        if ((x * np.roll(z, -1) - np.roll(x, -1) * z).sum() < 0) != (k > 0):
            l = l[::-1]
        loops.append(l)
    P = np.concatenate(loops)
    Q = np.concatenate([np.roll(l, -1, 0) for l in loops])
    prev = np.concatenate([np.roll(l, 1, 0) for l in loops])
    links, at = [], 0
    for l in loops:
        links += [(at + i, at + (i + 1) % len(l)) for i in range(len(l))]
        at += len(l)
    D = Q - P
    L = (D ** 2).sum(1) + 1e-12

    def dist(w):
        v = w - P
        t = np.clip((v * D).sum(1) / L, 0, 1)
        return np.sqrt(((v - D * t[:, None]) ** 2).sum(1)).min()

    def inside(w):
        c = (P[:, 1] > w[1]) != (Q[:, 1] > w[1])
        xs = P[:, 0] + (w[1] - P[:, 1]) / np.where(c, D[:, 1], 1) * D[:, 0]
        return (c & (w[0] < xs)).sum() % 2 == 1
    T = Q - prev
    T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    nrm = np.stack([-T[:, 1], T[:, 0]], 1)
    pool, ds = [], []
    for d in (.06, .2, .42, .7, 1.0):
        for p, n in zip(P, nrm):
            w = p + n * d * bevel
            e = dist(w)
            if e > d * bevel * .96 and inside(w):
                pool.append(w)
                ds.append(e)
    lo, hi = P.min(0), P.max(0)
    k = 0
    for gz in np.arange(lo[1], hi[1], step * .87):
        k += 1
        for gx in np.arange(lo[0] + (step / 2 if k % 2 else 0), hi[0], step):
            w = np.array([gx, gz])
            if inside(w):
                e = dist(w)
                if e > bevel * 1.2:
                    pool.append(w)
                    ds.append(e)
    n = len(P)
    co = [Vector(p) for p in P] + [Vector(p) for p in pool]
    r = delaunay_2d_cdt(co, links, [], 0, 1e-6)
    V, orig = r[0], r[3]
    F = [f for f in r[2] if inside(np.mean([V[i] for i in f], axis=0))]
    dd = [0.0] * n + ds
    front, back, vs = [], [], []
    for i, v in enumerate(V):
        d = dd[orig[i][0]] if orig[i] else dist(np.array(v))
        t = min(d / bevel, 1)
        h = depth / 2 * math.sqrt(1 - (1 - t) ** 2)
        g = min(d / (size * reach), 1)
        f = h + dome * math.sqrt(1 - (1 - g) ** 2)
        front.append(len(vs))
        vs.append((v[0], y - f, v[1]))
        if d < 1e-5:
            back.append(front[-1])
        else:
            back.append(len(vs))
            vs.append((v[0], y + h, v[1]))
    fs = [[front[i] for i in f] for f in F] + [[back[i] for i in reversed(f)] for f in F]
    o = add(name, vs, fs, mat)
    weld(o, 1e-6)
    return o


def sharp(o, deg):
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects:
        x.select_set(False)
    o.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(deg))
    o.select_set(False)


def to_mesh(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    n = bpy.data.objects.new(o.name, me)
    n.matrix_world = o.matrix_world
    for c in o.users_collection:
        c.objects.link(n)
    bpy.data.objects.remove(o)
    return n


def leaf(length=1, width=.4, mat=None, bend=.25, fold=.18, tip=1.0, n=14, name='leaf', wav=0.0):
    """Leaf growing along +Z from the origin, facing the camera."""
    vs, fs = [], []
    m = 7
    for i in range(n + 1):
        t = i / n
        w = width * .5 * (math.sin(math.pi * t ** (.72 * tip)) ** .85 + .015)
        for j in range(m):
            u = j / (m - 1) * 2 - 1
            y = -bend * length * math.sin(t * math.pi * .55) ** 2 + fold * abs(u) * w * 2
            y += wav * math.sin(t * 14) * abs(u) * w
            vs.append((u * w, y, t * length))
    for i in range(n):
        for j in range(m - 1):
            a = i * m + j
            fs.append((a, a + 1, a + m + 1, a + m))
    return add(name, vs, fs, mat)


def place(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    o.location = loc
    o.rotation_euler = [math.radians(r) for r in rot]
    o.scale = (scale,) * 3 if np.ndim(scale) == 0 else scale
    return o


def outline(objs, t=.035, col=INK):
    """Inverted hull. It must not cast shadows or it would black out its own object."""
    bpy.context.view_layer.update()
    if not isinstance(objs, (list, tuple)):
        objs = [objs]
    out = []
    for o in objs:
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        me.transform(o.matrix_world)
        import bmesh
        b = bmesh.new()
        b.from_mesh(me)
        bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4)
        if o.matrix_world.determinant() < 0:
            bmesh.ops.reverse_faces(b, faces=b.faces)
        # open sheets (leaves) need a hull on both sides
        if any(e.is_boundary for e in b.edges):
            b.normal_update()
            g = bmesh.ops.duplicate(b, geom=b.verts[:] + b.edges[:] + b.faces[:])['geom']
            bmesh.ops.reverse_faces(b, faces=[f for f in g if isinstance(f, bmesh.types.BMFace)])
            b.normal_update()
            push = {}
            for e in b.edges:
                if e.is_boundary and e.link_faces:
                    f = e.link_faces[0]
                    d = (e.verts[1].co - e.verts[0].co).cross(f.normal)
                    mid = (e.verts[0].co + e.verts[1].co) / 2
                    if d.dot(mid - f.calc_center_median()) < 0:
                        d = -d
                    d.normalize()
                    for v in e.verts:
                        push[v] = push.get(v, Vector()) + d
            for v in b.verts:
                v.co += v.normal * t * .5
                if v in push:
                    v.co += push[v].normalized() * t
        else:
            b.normal_update()
            for v in b.verts:
                v.co += v.normal * t
        bmesh.ops.reverse_faces(b, faces=b.faces)
        b.to_mesh(me)
        b.free()
        me.materials.clear()
        me.materials.append(ink(col))
        h = bpy.data.objects.new('ink', me)
        bpy.context.scene.collection.objects.link(h)
        h.visible_shadow = False
        out.append(h)
    return out


def meshes():
    return [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.name.startswith('ink')]


def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    e = bpy.data.objects.new('grp', None)
    bpy.context.scene.collection.objects.link(e)
    for o in objs:
        if o.parent is None:
            o.parent = e
    place(e, loc, rot, scale)
    bpy.context.view_layer.update()
    return e


def strip(root):
    """Everything under a group."""
    return [o for o in root.children_recursive if o.type == 'MESH']


def eyes(loc, size, col='#ffd36b', core='#fff6c8', edge='#ff9d1f', sly=.35, gap=.62, slit=True, back=None, mat_ink='#1a0f08'):
    """A pair of glowing, slanted eyes looking out of the dark. Size is one eye's half width."""
    x0, y0, z0 = loc
    for s in (-1, 1):
        up = .55
        pts = [(-1, -.05), (-.55, -.62), (.15, -.72), (.80, -.35), (1.0, .28), (.55, .34 + sly * .55), (-.15, .22), (-.65, .10 - sly * .25)]
        pts = [(s * x, z) for x, z in catmull(pts, 7, True)]
        for k, (sc, c) in enumerate(((1.10, edge), (.94, col), (.62, core))):
            q = [(x0 + s * size * (1 + gap * .5) + x * size * sc, z0 + (z + .1) * size * sc - .1 * size) for x, z in pts]
            slab(q, .02, flat(c), .008, y=y0 - k * .04, res=22, name='eye')
        if slit:
            sl = [(.13 * math.sin(math.pi * t) ** .8 * d, -.62 + .92 * (t if d > 0 else 1 - t)) for d in (1, -1) for t in np.linspace(0, 1, 12)[:-1]]
            slab([(x0 + s * size * (1 + gap * .5) - s * .02 * size + x * size, z0 + z * size) for x, z in sl], .02, flat(mat_ink), .005,
                 y=y0 - .16, res=18, name='eye')
        ball(size * .13, (x0 + s * size * (1 + gap * .5) - size * .30, y0 - .2, z0 + size * .02), (1, .3, 1), flat('#ffffff'), 10, name='eye')


def glyph(ch, font, size=1, offset=0.0, res=8):
    """Outline loops of one letter: (outer, [holes], advance)."""
    c = bpy.data.curves.new('g', 'FONT')
    c.body = ch
    c.font = bpy.data.fonts.load(font, check_existing=True)
    c.size = size
    c.offset = offset
    c.fill_mode = 'NONE'
    c.resolution_u = res
    o = bpy.data.objects.new('g', c)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    nxt = {}
    for e in me.edges:
        a, b = e.vertices
        nxt.setdefault(a, []).append(b)
        nxt.setdefault(b, []).append(a)
    seen, loops = set(), []
    for v in nxt:
        if v in seen:
            continue
        lp, p, cur = [], None, v
        while cur not in seen:
            seen.add(cur)
            lp.append(tuple(me.vertices[cur].co[:2]))
            n = [q for q in nxt[cur] if q != p and q not in seen]
            p = cur
            if not n:
                break
            cur = n[0]
        loops.append(lp)
    bpy.data.objects.remove(o)
    area = lambda l: abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(l, l[1:] + l[:1]))) / 2
    loops.sort(key=area, reverse=True)
    return loops[0], [l for l in loops[1:] if area(l) > 1e-3]
