"""Creature toolkit: skeleton, skinning, toon materials, outline, camera, frames.

Creatures are built facing +X with the ground at z=0 and their right side at -Y,
which is the side nearest the camera. `turn` then swings the face towards us.
"""
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import paint  # noqa: E402
from paint import INK, curve, mix, rgb, smooth  # noqa: E402,F401
from sdf import Ball, Chunk, Limb, Volume, rot, vec  # noqa: E402,F401

F = np.float32
FRAME, GROUND, MARGIN, SS = 448, 416, 64, 2
TILT = 8.0                                   # camera looks down by this much
IDLE, ATTACK, HURT = 12, 8, 2
EYE = np.array([0, -math.cos(math.radians(TILT)), math.sin(math.radians(TILT))])
UP = np.array([0, math.sin(math.radians(TILT)), math.cos(math.radians(TILT))])
LIGHT = np.array([-.56, -.50, .66])
RIM = np.array([.80, .10, .58])
CLIPS = [('idle', i) for i in range(IDLE)] + [('attack', i) for i in range(ATTACK)] + [('hurt', i) for i in range(HURT)]
TAU = 2 * math.pi


def about(axis, deg):
    """Rotation by deg around any axis."""
    x, y, z = vec(axis) / np.linalg.norm(axis)
    a = math.radians(deg)
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K


def lin(c):
    c = rgb(c) if isinstance(c, str) else np.asarray(c, float)
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


# ---------------------------------------------------------------- materials

class Nodes:
    def __init__(self, name):
        old = bpy.data.materials.get(name)
        if old:
            bpy.data.materials.remove(old)
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.t = self.mat.node_tree
        self.t.nodes.clear()

    def new(self, kind, **kw):
        n = self.t.nodes.new(kind)
        for k, v in kw.items():
            setattr(n, k, v)
        return n

    def put(self, sock, v):
        if hasattr(v, 'is_output'):
            self.t.links.new(v, sock)
        elif hasattr(sock.default_value, '__len__') and np.isscalar(v):
            sock.default_value = [v] * len(sock.default_value)
        else:
            v = v if np.isscalar(v) else [float(x) for x in v]
            if not np.isscalar(v) and len(v) < len(sock.default_value):
                v.append(1.)
            sock.default_value = v

    def m(self, op, *a, clamp=False):
        n = self.new('ShaderNodeMath', operation=op, use_clamp=clamp)
        for s, v in zip(n.inputs, a):
            self.put(s, v)
        return n.outputs[0]

    def v(self, op, *a):
        n = self.new('ShaderNodeVectorMath', operation=op)
        for s, v in zip(n.inputs, a):
            self.put(s, v)
        return n.outputs['Value'] if op in ('DOT_PRODUCT', 'LENGTH') else n.outputs[0]

    def mix(self, a, b, f):
        return self.v('MULTIPLY_ADD', self.v('SUBTRACT', b, a), f, a)

    def step(self, x, edge, soft):
        n = self.new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        for s, v in zip(n.inputs[:3], (x, edge - soft, edge + soft)):
            self.put(s, v)
        return n.outputs[0]

    def attr(self, name):
        n = self.new('ShaderNodeAttribute', attribute_name=name)
        return n.outputs['Vector'], n.outputs['Alpha']

    def done(self, col, alpha=None):
        e = self.new('ShaderNodeEmission')
        self.put(e.inputs[0], col)
        out = self.new('ShaderNodeOutputMaterial')
        surf = e.outputs[0]
        if alpha is not None:
            tr = self.new('ShaderNodeBsdfTransparent')
            mx = self.new('ShaderNodeMixShader')
            self.put(mx.inputs[0], alpha)
            self.t.links.new(tr.outputs[0], mx.inputs[1])
            self.t.links.new(surf, mx.inputs[2])
            surf = mx.outputs[0]
        self.t.links.new(surf, out.inputs[0])
        return self.mat


# Shadow and rim tints. Warm coats keep the default; a creature may set its own.
WARM = {'shade': (.60, .49, .53), 'deep': (.34, .26, .33), 'rim': '#ffcf8a', 'keep': .55}
THEME = dict(WARM)


TOONS = {}


def toon(name, softs=(), rim=1., gloss=0.):
    """Three painted tones, contact shadow, a warm rim. One mask per layer."""
    key = (tuple(softs), rim, gloss, str(THEME))
    if key not in TOONS:
        TOONS[key] = _toon(name, softs, rim, gloss)
    return TOONS[key]


def _toon(name, softs, rim, gloss):
    n = Nodes(name)
    N = n.new('ShaderNodeNewGeometry').outputs['Normal']
    base, ao = n.attr('Col')
    for i, s in enumerate(softs):
        c, f = n.attr(f'L{i}')
        base = n.mix(base, c, n.step(f, 0, s))
    rest, _ = n.attr('rest')
    nz = n.new('ShaderNodeTexNoise')
    n.put(nz.inputs['Vector'], rest)
    n.put(nz.inputs['Scale'], 3.2)
    n.put(nz.inputs['Detail'], 1.5)
    wob = n.m('SUBTRACT', nz.outputs[0], .5)
    half = n.m('MULTIPLY_ADD', n.v('DOT_PRODUCT', N, LIGHT), .5, .5)
    t = n.m('ADD', n.m('MULTIPLY_ADD', ao, -.52, half), n.m('MULTIPLY', wob, .045))
    # a slow painted gradient sits under the hard tones
    grad = n.m('MULTIPLY_ADD', t, .34, .80)
    col = n.v('SCALE', base)
    n.put(col.node.inputs['Scale'], grad)
    shade = n.v('MULTIPLY_ADD', n.v('MULTIPLY', col, THEME['shade']), .94, lin('#17342a') * .22)
    deep = n.v('MULTIPLY_ADD', n.v('MULTIPLY', col, THEME['deep']), .94, lin('#17342a') * .22)
    light = n.v('MULTIPLY_ADD', col, (1.16, 1.12, 1.02), lin('#ffd9a0') * .055)
    out = n.mix(deep, shade, n.step(t, .20, .018))
    out = n.mix(out, col, n.step(t, .43, .016))
    out = n.mix(out, light, n.step(t, .80, .016))
    face = n.v('DOT_PRODUCT', N, EYE)
    edge = n.m('SUBTRACT', 1., face)
    back = n.v('DOT_PRODUCT', N, RIM)
    r = n.m('MULTIPLY', n.step(edge, .60, .03), n.step(back, .52, .05))
    r = n.m('MULTIPLY', r, n.m('SUBTRACT', 1., n.step(ao, .35, .1)))
    out = n.mix(out, n.v('MULTIPLY_ADD', base, THEME['keep'], lin(THEME['rim']) * (1.1 - THEME['keep'])), n.m('MULTIPLY', r, .85 * rim))
    if gloss:
        h = (LIGHT + EYE) / np.linalg.norm(LIGHT + EYE)
        out = n.mix(out, (1, 1, 1), n.m('MULTIPLY', n.step(n.v('DOT_PRODUCT', N, h), .984, .004), gloss))
    n.mat.use_backface_culling = False
    return n.done(out)


def glow(name, cols=('#c8351a', '#ff7a2f', '#ffb545', '#ffe9a0'), cuts=(.38, .62, .86)):
    """Fire and light: hot in the middle and at the root, cooler at the tips."""
    key = ('glow', cols, cuts)
    if key in TOONS:
        return TOONS[key]
    n = Nodes(name)
    N = n.new('ShaderNodeNewGeometry').outputs['Normal']
    _, heat = n.attr('Col')
    s = n.m('MULTIPLY_ADD', n.v('DOT_PRODUCT', N, EYE), .5, heat)
    out = lin(cols[0])
    for c, k in zip(cols[1:], cuts):
        out = n.mix(out, lin(c), n.step(s, k, .02))
    TOONS[key] = n.done(out)
    return TOONS[key]


def ink_material():
    m = bpy.data.materials.get('ink')
    if not m:
        n = Nodes('ink')
        m = n.done(lin(INK))
        m.use_backface_culling = True
    return m


def decal_material(name):
    n = Nodes(name)
    tex = n.new('ShaderNodeTexImage', interpolation='Cubic', extension='CLIP')
    m = n.done(tex.outputs[0], tex.outputs[1])
    m.surface_render_method = 'BLENDED'
    return m, tex


def image(name, px):
    old = bpy.data.images.get(name)
    if old:
        bpy.data.images.remove(old)
    h, w = px.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=True)
    im.alpha_mode = 'CHANNEL_PACKED'
    im.pixels.foreach_set(px.astype(F).ravel())
    im.update()
    im.pack()
    return im


# ---------------------------------------------------------------- creature

class Item:
    def __init__(self, ob, V, W, deform=None):
        self.ob, self.V, self.W, self.deform = ob, V, W, deform
        self.images = None


class Creature:
    def __init__(self, id, form, height, turn=38, line=2.3):
        THEME.update(WARM)
        TOONS.clear()
        self.id, self.form, self.height, self.turn, self.line = id, form, height, turn, line
        self.bones, self.items = {}, []
        self.pose = lambda clip, i, p: {}
        self.states = lambda clip, i: default_states(clip, i)
        self.head = ((.3, 0, 1.2), .8)       # portrait centre and half size
        self.ppu = None
        self.nudge, self.lift = {}, {}
        self.shift = (0., 0.)
        self.occluders = Volume()
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o)
        for me in list(bpy.data.meshes):
            bpy.data.meshes.remove(me)

    # -- skeleton
    def bone(self, name, parent, at):
        self.bones[name] = (parent, vec(at), len(self.bones))
        return name

    def pair(self, name, parent, at):
        p = parent if parent in self.bones else None
        for s, y in (('.R', 1), ('.L', -1)):
            self.bone(name + s, p or (parent + s if parent else None), vec(at) * [1, y, 1])

    def chain(self, name, parent, pts):
        out = []
        for i, p in enumerate(pts):
            parent = self.bone(f'{name}{i}', parent, p)
            out.append(parent)
        return out

    def matrices(self, clip, i):
        n = {'idle': IDLE, 'attack': ATTACK, 'hurt': HURT}[clip]
        pose = self.pose(clip, i, i / n)
        M = np.zeros((len(self.bones), 4, 4))
        for name, (parent, at, k) in self.bones.items():
            q = pose.get(name, {})
            A = np.eye(4)
            R = rot(*q.get('rot', (0, 0, 0)))
            if 'axis' in q:
                R = about(*q['axis']) @ R
            R = R @ np.diag(np.ones(3) * np.asarray(q.get('scale', 1.)))
            A[:3, :3] = R
            A[:3, 3] = at + vec(q.get('loc', (0, 0, 0))) - R @ at
            M[k] = M[self.bones[parent][2]] @ A if parent else A
        T = np.eye(4)
        T[:3, :3] = rot(0, 0, -self.turn)
        dx = pose.get('screen', (0, 0))
        if self.ppu:
            T[0, 3] += self.nudge.get((clip, i), 0) / self.ppu
            T[2, 3] += (dx[1] + self.lift.get((clip, i), 0)) / self.ppu
        return T @ M

    # -- pieces
    def _object(self, name, V, faces, C, ao, layers, mat, line, uv=None, flat=False):
        me = bpy.data.meshes.new(name)
        me.from_pydata([], [], [])
        me.clear_geometry()
        faces = np.asarray(faces)
        nf, k = faces.shape
        if flat:
            me.from_pydata(V.tolist(), [], [list(dict.fromkeys(f)) for f in faces.tolist()])
            nf = 0
        if nf:
            me.vertices.add(len(V))
            me.vertices.foreach_set('co', V.astype(F).ravel())
            me.loops.add(nf * k)
            me.loops.foreach_set('vertex_index', faces.astype(np.int32).ravel())
            me.polygons.add(nf)
            me.polygons.foreach_set('loop_start', np.arange(0, nf * k, k, dtype=np.int32))
        me.update(calc_edges=True)
        me.validate()
        me.shade_flat() if flat else me.shade_smooth()
        if C is not None:
            a = me.attributes.new('Col', 'FLOAT_COLOR', 'POINT')
            a.data.foreach_set('color', np.column_stack([C, ao]).astype(F).ravel())
            r = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
            r.data.foreach_set('vector', V.astype(F).ravel())
        for i, (c, f) in enumerate(layers):
            a = me.attributes.new(f'L{i}', 'FLOAT_COLOR', 'POINT')
            a.data.foreach_set('color', np.column_stack([c, f]).astype(F).ravel())
        if uv is not None:
            u = me.uv_layers.new(name='uv')
            idx = np.zeros(len(me.loops), np.int32)
            me.loops.foreach_get('vertex_index', idx)
            u.data.foreach_set('uv', uv[idx].astype(F).ravel())
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        me.materials.append(mat)
        if line:
            me.materials.append(ink_material())
            s = ob.modifiers.new('line', 'SOLIDIFY')
            s.offset, s.use_flip_normals, s.material_offset, s.use_rim = 1, True, 1, False
            s.thickness = line
            ob['line'] = line
        return ob

    def weights(self, names, shares):
        W = np.zeros((shares.shape[0], len(self.bones)), F)
        for j, b in enumerate(names):
            W[:, self.bones[b][2]] += shares[:, j]
        return W

    def _layers(self, layers, V, N):
        out, softs = [], []
        for L in layers:
            field, col = L[0], L[1]
            f = -field.d(V) if hasattr(field, 'd') else field(V, N)
            c = col(V, N) if callable(col) else lin(col) * np.ones((len(V), 1))
            out.append((c, f))
            softs.append(L[2] if len(L) > 2 else .009)
        return out, softs

    def skin(self, name, vol, h=.02, tint=None, layers=(), line=1., mat=None, heat=None, deform=None,
             tau=.05, gloss=0., rim=1., ao_from=None, occlude=True):
        """A blended volume as one skinned surface."""
        V, Q = vol.mesh(h)
        N = vol.normal(V)
        sh = vol.shares(V, tau)
        W = self.weights([p[1] for p in vol.parts], sh)
        cols = np.stack([lin(p[3] or '#ffffff') for p in vol.parts])
        C = vol.shares(V, .035) @ cols
        if tint:
            C = tint(V, N, C)
        ao = vol.occlusion(V, N) * .8
        for o in (ao_from or []):
            ao = np.maximum(ao, o.occlusion(V, N) * .8)
        L, softs = self._layers(layers, V, N)
        if heat is not None:
            ao = heat(V)
            mat = mat or glow(name)
        mat = mat or toon(f'{name}-toon', softs, rim, gloss)
        ob = self._object(name, V, Q, C, ao, L, mat, line)
        it = Item(ob, V, W, deform)
        self.items.append(it)
        return it

    def tube(self, name, pts, radius, bone, col='#ffffff', flat=1., up=(0, 0, 1), seg=18, n=40, line=1.,
             heat=None, mat=None, deform=None, layers=(), tint=None, both=False, ao_from=None, gloss=0., rim=1.,
             smooth_path=True, tau=.12, ridge=0.):
        """A shape swept along a line: antlers, claws, feathers, leaves, gills.

        radius: function of t (0 to 1) or a list of values spread along it.
        flat: thickness across `up` as a share of the width. bone: one name, or a
        list spread along the length. ridge: a raised middle, for feathers.
        """
        if both:
            a = self.tube(name + '.R', pts, radius, bone, col, flat, up, seg, n, line, heat, mat, deform, layers, tint,
                          False, ao_from, gloss, rim, smooth_path, tau, ridge)
            far = [b[:-2] + '.L' if b.endswith('.R') else b for b in ([bone] if isinstance(bone, str) else bone)]
            s = np.array([1, -1, 1])
            dfm = (lambda V, p: deform(V * s, p) * s) if deform else None
            tnt = (lambda V, N, C, t: tint(V * s, N * s, C, t)) if tint else None
            lay = [(_mirror(L[0]), _mirror(L[1]) if callable(L[1]) else L[1], *L[2:]) for L in layers]
            b = self.tube(name + '.L', np.asarray(pts, float) * s, radius, far, col, flat, vec(up) * s, seg, n, line,
                          heat, mat, dfm, lay, tnt, False, ao_from, gloss, rim, smooth_path, tau, ridge)
            return a, b
        path = curve(*pts, n=24) if smooth_path and len(pts) > 2 else np.asarray(pts, float)
        ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
        t = np.linspace(0, 1, n)
        P = np.stack([np.interp(t * ln[-1], ln, path[:, i]) for i in range(3)], 1)
        T = np.gradient(P, axis=0)
        T /= np.linalg.norm(T, axis=1)[:, None]
        r = np.array([radius(x) for x in t]) if callable(radius) else \
            np.interp(t, np.linspace(0, 1, len(radius)), radius)
        r = np.maximum(r, 1e-4)
        U = vec(up) - T * (T @ vec(up))[:, None]
        U /= np.linalg.norm(U, axis=1)[:, None]
        S = np.cross(U, T)
        an = np.arange(seg) / seg * TAU
        ca, sa = np.cos(an), np.sin(an)
        fl = np.array([flat(x) for x in t]) if callable(flat) else np.full(n, flat)
        # flat pieces get a lens section, so their edge stays crisp
        lens = np.where(fl < .6, 1, 0)[:, None]
        th = sa * (1 - lens * .35 * np.abs(ca)) + ridge * np.sign(sa) * np.clip(1 - np.abs(ca) * 4, 0, 1)
        V = P[:, None] + S[:, None] * (ca[None] * r[:, None])[..., None] + U[:, None] * (th * (r * fl)[:, None])[..., None]
        V = np.vstack([V.reshape(-1, 3), P[:1], P[-1:]])
        tt = np.r_[np.repeat(t, seg), 0, 1]
        i, j = np.meshgrid(np.arange(n - 1), np.arange(seg), indexing='ij')
        a, b = i * seg + j, i * seg + (j + 1) % seg
        Q = np.stack([a, b, b + seg, a + seg], -1).reshape(-1, 4)
        caps = []
        for j in range(0, seg, 2):
            caps.append([n * seg, (j + 2) % seg, j + 1, j])
            e = (n - 1) * seg
            caps.append([n * seg + 1, e + j, e + j + 1, e + (j + 2) % seg])
        Q = np.vstack([Q, caps])
        me = bpy.data.meshes.new('tmp')
        me.from_pydata(V.tolist(), [], Q.tolist())
        N = np.zeros(len(V) * 3, F)
        me.vertices.foreach_get('normal', N)
        N = N.reshape(-1, 3)
        bpy.data.meshes.remove(me)
        if (N[:-2] * (V[:-2] - np.repeat(P, seg, 0))).sum() < 0:
            Q, N = Q[:, ::-1], -N
        names = [bone] if isinstance(bone, str) else list(bone)
        if len(names) == 1:
            sh = np.ones((len(V), 1))
        else:
            c = np.linspace(0, 1, len(names))
            sh = np.exp(-((tt[:, None] - c) / (.6 / len(names))) ** 2)
            sh /= sh.sum(1, keepdims=True)
        stops = [col] if isinstance(col, str) else col
        C = np.stack([np.interp(tt, np.linspace(0, 1, len(stops)), [lin(c)[k] for c in stops]) for k in range(3)], 1)
        if tint:
            C = tint(V, N, C, tt)
        ao = np.zeros(len(V))
        for o in (ao_from or []):
            ao = np.maximum(ao, np.where(o.d(V) > -.01, o.occlusion(V, N) * .8, .8))
        if heat is not None:
            ao = np.array([heat(x) for x in tt])
            mat = mat or glow(name)
        L, softs = self._layers([(lambda V, N, f=x[0]: f(V, N, tt), *x[1:]) for x in layers], V, N)
        mat = mat or toon(f'{name}-toon', softs, rim, gloss)
        ob = self._object(name, V, Q, C, ao, L, mat, line)
        it = Item(ob, V, self.weights(names, sh), deform)
        self.items.append(it)
        return it

    def decal(self, name, vol, bone, at, normal, size, images, up=(0, 0, 1), extent=(1.5, 1.5), lift=.012, n=36, kind=None):
        """Painted card laid over the surface of `vol`. size is per canvas unit."""
        nrm = vec(normal) / np.linalg.norm(normal)
        right = np.cross(vec(up), nrm)
        right /= np.linalg.norm(right)
        upv = np.cross(nrm, right)
        sx, sy = (size, size) if np.isscalar(size) else size
        g = np.linspace(-1, 1, n)
        X, Y = np.meshgrid(g, g)
        uv = np.stack([X.ravel(), Y.ravel()], 1) * .5 + .5
        P = vec(at) + X.ravel()[:, None] * extent[0] * sx * right + Y.ravel()[:, None] * extent[1] * sy * upv + nrm * .5
        H, ok = vol.march(P, -nrm)
        H = H + nrm * lift
        i, j = np.meshgrid(np.arange(n - 1), np.arange(n - 1), indexing='ij')
        a = i * n + j
        Q = np.stack([a, a + 1, a + n + 1, a + n], -1).reshape(-1, 4)
        dep = (H - vec(at)) @ nrm
        good = ok[Q].all(1) & (np.ptp(dep[Q], axis=1) < .3)
        mat, tex = decal_material(name)
        ob = self._object(name, H, Q[good], None, None, [], mat, 0, uv)
        # follow the skin underneath, not just one bone, or the eyes sink in when the head tilts
        it = Item(ob, H, self.weights([q[1] for q in vol.parts], vol.shares(H)))
        it.images = {k: image(f'{name}-{k}', v) for k, v in images.items()}
        it.tex, it.kind = tex, kind or name.split('.')[0]
        self.items.append(it)
        return it

    # -- frames
    def vertices(self, it, clip, i, M):
        n = {'idle': IDLE, 'attack': ATTACK, 'hurt': HURT}[clip]
        V = it.deform(it.V.astype(np.float64), i / n) if it.deform else it.V
        out = np.zeros((len(V), 3))
        for k in np.nonzero(it.W.max(0) > 1e-4)[0]:
            out += it.W[:, k:k + 1] * (V @ M[k, :3, :3].T + M[k, :3, 3])
        return out

    def extent(self, clip, i):
        M = self.matrices(clip, i)
        P = np.concatenate([self.vertices(it, clip, i, M) for it in self.items])
        x, y = P[:, 0], P @ UP
        return x.min(), x.max(), y.min(), y.max()

    def finish(self):
        """Scale so the resting height is `height` pixels, then set line widths."""
        x0, x1, y0, y1 = self.extent('idle', 0)
        self.ppu = self.height / (y1 - y0)
        self.shift = (-(x0 + x1) / 2, -y0)
        for it in self.items:
            if 'line' in it.ob:
                it.ob.modifiers['line'].thickness = it.ob['line'] * self.line / self.ppu
        b = [self.extent('idle', i) for i in range(0, IDLE, 2)]
        self.shift = (-(min(x[0] for x in b) + max(x[1] for x in b)) / 2, -y0)
        self.fit()
        stage(self)
        self.apply('idle', 0)
        return self

    def fit(self, edge=11):
        """Hold every attack and hurt frame inside the sheet cell, lunging as far as there is room."""
        room = FRAME / 2 - edge
        got = []
        for clip, i in CLIPS:
            self.nudge[clip, i] = 0.
            self.lift[clip, i] = 0.
            x0, x1, y0, y1 = self.extent(clip, i)
            gap = -(y0 + self.shift[1]) * self.ppu
            self.lift[clip, i] = gap if clip == 'hurt' else max(0, gap)
            x0, x1, y1 = [(x + self.shift[0]) * self.ppu for x in (x0, x1)] + [(y1 + self.shift[1]) * self.ppu]
            want = self.pose(clip, i, i / 8).get('screen', (0, 0))[0]
            lo, hi = -room - x0, room - x1
            self.nudge[clip, i] = (lo + hi) / 2 if lo > hi else min(max(want, lo), hi)
            if clip == 'idle':
                self.nudge[clip, i] = 0.
            else:
                got.append(round(self.nudge[clip, i]))
            if x1 - x0 > 2 * room or y1 > GROUND - edge or clip == 'idle' and (x0 < -room or x1 > room):
                print(f'TOO BIG {clip} {i}: {x0:.0f} to {x1:.0f}, top {y1:.0f}')
        print('lunge', got)

    def apply(self, clip, i):
        M = self.matrices(clip, i)
        st = self.states(clip, i)
        for it in self.items:
            V = self.vertices(it, clip, i, M)
            me = it.ob.data
            me.vertices.foreach_set('co', V.astype(F).ravel())
            me.update()
            if it.images:
                want = st.get(it.kind, 'open')
                it.tex.image = it.images.get(want) or next(iter(it.images.values()))
            # a loose bit that has shrunk away would leave a dot of outline behind
            k = int(it.W[0].argmax())
            it.ob.hide_render = it.ob.hide_viewport = bool(abs(np.linalg.det(M[k, :3, :3])) < .04)

    def camera(self, cx, cy, half, res):
        """Look at screen point (cx, cy), in units, `half` units each way."""
        sc = bpy.context.scene
        cam = sc.camera
        cam.data.ortho_scale = 2 * half
        cam.location = np.array([cx, 0, 0]) + UP * cy + EYE * 20
        sc.render.resolution_x = sc.render.resolution_y = res

    def frame_camera(self):
        size = FRAME + 2 * MARGIN
        self.camera(-self.shift[0], -self.shift[1] + (GROUND - FRAME / 2) / self.ppu, size / 2 / self.ppu, size * SS)

    def render(self, clip, i, path):
        self.apply(clip, i)
        self.frame_camera()
        bpy.context.scene.render.filepath = path
        bpy.ops.render.render(write_still=True)

    def render_portrait(self, path, clip='idle', i=0):
        self.apply(clip, i)
        c, half = self.head
        p = rot(0, 0, -self.turn) @ vec(c)
        self.camera(p[0], p @ UP, half, 512)
        k = 512 / (2 * half) / (self.ppu * SS)
        for it in self.items:
            if 'line' in it.ob:
                it.ob.modifiers['line'].thickness = it.ob['line'] * self.line / self.ppu * min(1, 1 / k * 1.15)
        bpy.context.scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        for it in self.items:
            if 'line' in it.ob:
                it.ob.modifiers['line'].thickness = it.ob['line'] * self.line / self.ppu


def tongue(vol, at, way, length, r, bone, bend=(0, 0, 0), k=.1, col=None, both=False, n=4, fat=.35):
    """A curved, pointed lick of fur or flame. It is widest `fat` of the way up."""
    at, way, bend = vec(at), vec(way) / np.linalg.norm(way), vec(bend)
    t = np.linspace(0, 1, n + 1)
    P = [at + way * length * x + bend * length * x * x for x in t]
    R = [r * (.75 + .25 * x / fat) if x < fat else r * (1 - ((x - fat) / (1 - fat)) ** 1.25) + .012 for x in t]
    for a, b, ra, rb in zip(P[:-1], P[1:], R[:-1], R[1:]):
        if abs(ra - rb) > .92 * np.linalg.norm(b - a):
            rb = ra - np.sign(ra - rb) * .92 * np.linalg.norm(b - a)
        vol.add(Limb(a, b, ra, max(rb, .012)), bone, k, col, both=both)
        k = min(k, .06)
    return P[-1]


def along(V, pts):
    """How far each point sits along a line, 0 to 1."""
    pts = np.asarray(pts, float)
    ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    best, out = np.full(len(V), 1e9), np.zeros(len(V))
    for i, (a, b) in enumerate(zip(pts[:-1], pts[1:])):
        ab = b - a
        t = np.clip(((V - a) @ ab) / (ab @ ab), 0, 1)
        d = np.linalg.norm(V - a - t[:, None] * ab, axis=1)
        m = d < best
        best[m], out[m] = d[m], (ln[i] + t[m] * (ln[i + 1] - ln[i])) / ln[-1]
    return out


def onto(vol, P, way=None):
    """Moves points onto the surface: straight along `way`, or to the nearest spot."""
    if way is not None:
        w = vec(way) / np.linalg.norm(way)
        return vol.march(P, w, far=4.)[0]
    for _ in range(4):
        g = vol.grad(P)
        P = P - (vol.d(P) / ((g * g).sum(-1) + 1e-3))[:, None] * g
    return P


def dots(vol, spots, r, way=(0, 1, 0)):
    """Round spots. Each is (point, size) or (point, size, direction to look for the surface)."""
    v = Volume()
    for at, k, *w in spots:
        v.add(Ball(onto(vol, np.asarray([at], F), w[0] if w else way)[0], r * k), 'head')
    return v


def spiral(c, r, turns=1.6, n=16, flip=1, start=0.):
    """A whirl in the side view, around (x, z)."""
    t = np.linspace(.12, 1, n)
    a = start + flip * TAU * turns * t
    return [(c[0] + r * u * np.cos(w), c[1], c[2] + r * u * np.sin(w)) for u, w in zip(t, a)]


def strokes(vol, lines, w=.018, both=False, way=None):
    """Brush marks: lines pulled onto the surface of `vol`, pointed at both ends."""
    out = Volume()
    for pts in lines:
        P = curve(*pts, n=6) if len(pts) > 2 else np.linspace(pts[0], pts[1], 7)
        P = onto(vol, P, way)
        r = w * np.sin(np.linspace(.12, .96, len(P)) * np.pi) + .002
        for a, b, ra, rb in zip(P[:-1], P[1:], r[:-1], r[1:]):
            if np.linalg.norm(b - a) > abs(ra - rb) + 1e-4:
                out.add(Limb(a, b, ra, rb), 'head', .004, both=both)
    return out


def _mirror(f):
    s = np.array([1, -1, 1])
    return lambda V, N, *a: f(V * s, N * s, *a)


def stage(cr):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.clip_end = 100
    ob = bpy.data.objects.new('cam', cam)
    sc.collection.objects.link(ob)
    ob.rotation_euler = (math.radians(90 - TILT), 0, 0)
    sc.camera = ob
    r = sc.render
    r.film_transparent = True
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGBA'
    r.resolution_percentage = 100
    r.dither_intensity = 0
    r.filter_size = 1.1
    sc.eevee.taa_render_samples = 12
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    cr.frame_camera()


# ---------------------------------------------------------------- motion

def wave(p, phase=0., k=1):
    """Loops exactly over the clip."""
    return math.sin(TAU * (k * p + phase))


def default_states(clip, i):
    if clip == 'hurt':
        return {'eye': 'hurt', 'mouth': 'hurt'}
    if clip == 'attack':
        return {'eye': 'fierce' if i < 7 else 'open', 'mouth': 'open' if 2 <= i <= 5 else 'smirk'}
    return {'eye': 'open', 'mouth': 'smirk'}


# lunge: pixels right, pixels up, stretch along the body, pitch (nose down is +)
LUNGE = {
    'x': [-12, -24, 26, 78, 84, 50, 18, 3],
    'y': [0, 0, 16, 9, 0, 8, 3, 0],
    'stretch': [.98, .96, 1.08, 1.09, .97, 1.0, 1.01, 1.0],
    'up': [.94, .86, .95, .93, .97, 1.0, .99, 1.0],
    'pitch': [-3, -8, -10, 6, 10, 3, 0, 0],
    'wind': [.6, 1, -.5, -1, -.9, -.4, -.1, 0],
}
HIT = {'x': [-16, -8], 'squash': [.80, .90], 'pitch': [-9, -5]}


def lunge(i, reach=1., hop=1.):
    return {k: (v[i] * reach if k == 'x' else v[i] * hop if k == 'y' else v[i]) for k, v in LUNGE.items()}


def root_scale(along, up):
    side = 1 / math.sqrt(max(along * up, .2))
    return (along, side, up)


def tongues(rng, base, up, n, length, width, spread, lean=(0, 0, 0)):
    """Paths for a clump of flame or fur."""
    out = []
    base, up, lean = vec(base), vec(up) / np.linalg.norm(up), vec(lean)
    for k in range(n):
        a = TAU * k / max(n, 1) + rng.uniform(-.3, .3)
        side = np.cross(up, [math.cos(a), math.sin(a), .1])
        L = length * rng.uniform(.7, 1.05)
        p0 = base + side * width * .4
        p1 = p0 + up * L * .5 + side * spread * L * .6
        p2 = p0 + up * L + side * spread * L * .35 + lean * L
        out.append((p0, p1, p2))
    return out


def flicker(root, amp=.08, tall=1., k=1, axis=(1, 0, 0)):
    """Flame sway: still at the root, wilder towards the tip, and loops."""
    root, axis = vec(root), vec(axis)
    other = np.array([-axis[1], axis[0], 0]) if abs(axis[2]) < .9 else np.array([0, 1, 0])

    def f(V, p):
        h = np.clip((V[:, 2] - root[2]) / tall, 0, 1.6)
        ph = TAU * (k * p - h * .9)
        s = amp * h ** 1.4
        V = V + (np.sin(ph) * s)[:, None] * axis + (np.cos(ph * 1. + 1) * s * .5)[:, None] * other
        V[:, 2] += np.sin(ph + V[:, 0] * 5) * s * .5
        return V
    return f


def trot(clip, i, p, amp=1., tails=('tail', 'tailA', 'tailB', 'tailC')):
    """Four legs. Bones a creature does not have are simply ignored."""
    q = {'mane': {}}
    if clip == 'idle':
        b = wave(p)
        q['body'] = {'loc': (0, 0, .018 * b), 'scale': (1 - .008 * b, 1 - .008 * b, 1 + .02 * b)}
        q['head'] = {'rot': (1.5 * wave(p, .1), 2.2 * wave(p, -.12), 1.5 * wave(p, .3)), 'loc': (0, 0, .012 * wave(p, -.1))}
        tw = 9 * max(0, wave(p, -.35, 1)) ** 6
        q['ear.R'] = {'rot': (-2 * wave(p, -.2) - tw, 0, 0)}
        q['ear.L'] = {'rot': (2 * wave(p, -.2), 0, 0)}
        for j, k in ((j, k) for j in range(len(tails)) for k in range(5)):
            q[f'{tails[j]}{k}'] = {'rot': (3 * amp * wave(p, -.09 * k - .13 * j), 2.4 * amp * wave(p, .25 - .11 * k - .13 * j), 0)}
    elif clip == 'attack':
        L = lunge(i)
        w = L['wind']
        q['screen'] = (L['x'], L['y'])
        q['root'] = {'scale': root_scale(L['stretch'], L['up']), 'rot': (0, L['pitch'], 0)}
        q['body'] = {'rot': (0, 4 * w, 0), 'loc': (-.05 * max(w, 0), 0, -.12 * max(w, 0))}
        q['head'] = {'rot': (0, 10 * w if w < 0 else 12 * w, -10 * abs(w)), 'loc': (-.05 * w, 0, -.06 * max(w, 0))}
        for s in 'RL':
            q['ear.' + s] = {'rot': (0, -26 * abs(w), 0)}
            q['front.' + s] = {'loc': (-.22 * min(w, 0) + .04 * w, 0, -.08 * min(w, 0)), 'rot': (0, 30 * min(w, 0), 0)}
            q['hind.' + s] = {'loc': (.16 * min(w, 0), 0, 0), 'rot': (0, -26 * min(w, 0), 0)}
        for j, k in ((j, k) for j in range(len(tails)) for k in range(5)):
            q[f'{tails[j]}{k}'] = {'rot': (0, (9 if k else 0) * w * amp, 0)}
    else:
        s = HIT['squash'][i]
        q['screen'] = (HIT['x'][i], 0)
        q['root'] = {'scale': (1.04, 1.12 - .06 * i, s)}
        q['head'] = {'rot': (0, HIT['pitch'][i], 6), 'loc': (-.05, 0, -.04)}
        for x in 'RL':
            q['ear.' + x] = {'rot': (0, -30 + 12 * i, 0)}
        for j, k in ((j, k) for j in range(len(tails)) for k in range(5)):
            q[f'{tails[j]}{k}'] = {'rot': (0, 7 - 3 * i, 0)}
    return q


def stand(clip, i, p, amp=1., tails=('tail',), sway=1.):
    """Two legs, or a body that sits on its feet."""
    q = {}
    if clip == 'idle':
        b = wave(p)
        q['body'] = {'loc': (0, 0, .02 * b), 'scale': (1 + .012 * b, 1 + .012 * b, 1 - .004 * b), 'rot': (1.6 * sway * wave(p, .2), 0, 0)}
        q['belly'] = {'scale': 1 + .02 * wave(p, -.15)}
        q['head'] = {'rot': (1.8 * sway * wave(p, .05), 2 * wave(p, -.15), 2 * wave(p, .3)), 'loc': (0, 0, .014 * wave(p, -.12))}
        q['arm.R'] = {'rot': (3 * wave(p, -.2), 3 * wave(p, -.1), 0)}
        q['arm.L'] = {'rot': (-3 * wave(p, -.2), 3 * wave(p, -.1), 0)}
        for j, k in ((j, k) for j in range(len(tails)) for k in range(6)):
            q[f'{tails[j]}{k}'] = {'rot': (2.4 * amp * wave(p, -.09 * k), 2 * amp * wave(p, .25 - .11 * k), 3 * amp * wave(p, .1 - .1 * k))}
    elif clip == 'attack':
        L = lunge(i)
        w = L['wind']
        q['screen'] = (L['x'], L['y'])
        q['root'] = {'scale': root_scale(L['stretch'], L['up']), 'rot': (0, L['pitch'] * .8, 0)}
        q['body'] = {'rot': (0, -9 * w, 6 * w), 'loc': (-.06 * w, 0, -.06 * max(w, 0))}
        q['head'] = {'rot': (0, -6 * w, -6 * abs(w)), 'loc': (-.04 * w, 0, -.05 * max(w, 0))}
        for s, k in (('R', 1), ('L', -1)):
            q['arm.' + s] = {'rot': (0, 50 * w if w > 0 else 55 * w, -12 * w * k)}
        q['foot.R'] = {'loc': (-.16 * min(w, 0), 0, 0)}
        q['foot.L'] = {'loc': (.12 * min(w, 0), 0, 0)}
        for j, k in ((j, k) for j in range(len(tails)) for k in range(6)):
            q[f'{tails[j]}{k}'] = {'rot': (0, (7 if k else 0) * w * amp, 0)}
    else:
        q['screen'] = (HIT['x'][i], 0)
        q['root'] = {'scale': (1.04, 1.12 - .06 * i, HIT['squash'][i])}
        q['body'] = {'rot': (0, -5 + 2 * i, 0)}
        q['head'] = {'rot': (0, HIT['pitch'][i], 6), 'loc': (-.05, 0, -.05)}
        for s, k in (('R', 1), ('L', -1)):
            q['arm.' + s] = {'rot': (30 * k, -40 + 14 * i, 0)}
        for j, k in ((j, k) for j in range(len(tails)) for k in range(6)):
            q[f'{tails[j]}{k}'] = {'rot': (0, 6 - 3 * i, 0)}
    return q


def also(base, extra):
    """Adds a creature's own movement on top of a shared one."""
    def f(clip, i, p):
        q = base(clip, i, p)
        for k, v in extra(clip, i, p).items():
            q[k] = {**q.get(k, {}), **v}
        return q
    return f


def winding(clip, i):
    """1 while drawing back, -1 at full reach, 0 at rest. Hurt counts as drawn back."""
    return LUNGE['wind'][i] if clip == 'attack' else .8 - .3 * i if clip == 'hurt' else 0.


def floaters(cr, name, spots, make, rise=.5, turn=0.):
    """Small loose bits that rise, fade in and out by size, and loop over the idle."""
    names = []
    for k, at in enumerate(spots):
        b = cr.bone(f'{name}{k}', 'root', at)
        make(k, vec(at), b)
        names.append((b, k / len(spots)))

    def f(clip, i, p):
        q = {}
        for b, ph in names:
            t = (p + ph) % 1
            q[b] = {'loc': (0, 0, rise * (t - .5)), 'scale': max(math.sin(math.pi * t), .001) ** .7, 'rot': (0, 0, turn * t)}
        return q
    return f


# ---------------------------------------------------------------- foliage and other trimmings

def leaf(cr, name, bone, at, way, length, width, up=(0, 0, 1), cols=('#3f8f3f', '#6fbf4a', '#c9e265'), bend=(0, 0, 0), line=.8,
         both=False, thick=.16, vein='#2f6e3b', shape=.42, deform=None):
    """One leaf: pointed at the tip, narrow at the stalk, with a painted midrib."""
    at, way, bend = vec(at), vec(way) / np.linalg.norm(way), vec(bend)
    pts = [at + way * length * t + bend * length * t * t for t in np.linspace(0, 1, 5)]
    path = np.asarray(pts)

    def r(t):
        a = np.sin(np.pi * t ** (np.log(.5) / np.log(shape)))
        return width * max(a, 0) ** .85 * (1 - .25 * t) + .006

    def mid(V, N, t):
        i = np.clip(t * 4, 0, 3.999)
        k = i.astype(int)
        c = path[k] + (path[k + 1] - path[k]) * (i - k)[:, None]
        d = np.linalg.norm(V - c, axis=1)
        return np.where(t < .86, .012 * (1 - t * .6) + thick * width * .5 - d, -1)
    return cr.tube(name, pts, r, bone, cols, flat=thick, up=up, seg=20, n=26, line=line, both=both, layers=[(mid, vein)] if vein else (), deform=deform)


def feather(cr, name, bone, at, way, length, width, up, cols, tip='#f6fcff', band=.78, bend=(0, 0, 0), line=.75, thick=.12, shaft='#33507e'):
    """A broad quill with a round end, a pale tip and a painted shaft."""
    at, way, bend = vec(at), vec(way) / np.linalg.norm(way), vec(bend)
    path = np.asarray([at + way * length * t + bend * length * t * t for t in np.linspace(0, 1, 6)])

    def r(t):
        return width * (.45 + .55 * min(t / .55, 1) ** .8) * max(1 - max((t - .62) / .38, 0) ** 2.3, 0) ** .75 + .006

    def shaft_line(V, N, t):
        i = np.clip(t * 5, 0, 4.999)
        k = i.astype(int)
        d = np.linalg.norm(V - path[k] - (path[k + 1] - path[k]) * (i - k)[:, None], axis=1)
        return np.where(t < .93, .009 + thick * width * .5 - d, -1)

    def end(V, N, t):
        i = np.clip(t * 5, 0, 4.999)
        k = i.astype(int)
        d = np.linalg.norm(V - path[k] - (path[k + 1] - path[k]) * (i - k)[:, None], axis=1)
        return (t - band) * length + d * .45
    return cr.tube(name, path, r, bone, cols, flat=thick, up=up, seg=16, n=26, line=line, layers=[(end, tip), (shaft_line, shaft)])


def flower(cr, name, bone, at, face, size, petal='#ffb7cf', heart='#ffd36b', n=5, edge='#fff0f4', line=.7):
    at, w = vec(at), vec(face) / np.linalg.norm(face)
    a = np.cross(w, (0, 0, 1.) if abs(w[2]) < .9 else (1., 0, 0))
    a /= np.linalg.norm(a)
    b = np.cross(w, a)
    v = Volume()
    for k in range(n):
        d = a * np.cos(TAU * k / n) + b * np.sin(TAU * k / n)
        v.add(Limb(at + d * size * .25, at + d * size * .72 + w * size * .12, size * .22, size * .32, flat=(w, .45)), bone, .012, petal)
    v.add(Ball(at + w * size * .16, size * .24), bone, .01, heart)

    def tint(V, N, C):
        e = np.linalg.norm(V - at, axis=1)[:, None] / size
        return np.where(e < .36, C, C + (lin(edge) - C) * np.clip((e - .5) / .45, 0, 1))
    return cr.skin(name, v, h=max(size * .07, .009), tint=tint, line=line)


def rock(cr, name, bone, at, r, seed, col='#b8aa95', turn=(0, 0, 0), n=11, bevel=.011, line=.85, moss=None, both=False):
    """A chipped stone with flat, softly bevelled faces. `moss` greens its top."""
    r = vec([r] * 3 if np.isscalar(r) else r)
    c = Chunk(at, r, seed=seed, n=n, bevel=bevel * float(r.min()) / .2, turn=turn)
    v = Volume().add(c, bone, .05, col)
    rng = np.random.default_rng(seed + 99)
    f = rng.uniform(.90, 1.08)

    def tint(V, N, C):
        t = np.clip((V[:, 2:3] - at[2]) / r[2] * .5 + .5, 0, 1)
        return C * f * (.82 + .30 * t)
    lay = [(lambda V, N: (N[:, 2] - .62) * .12 + .02 * np.sin(V[:, 0] * 31 + V[:, 1] * 27), moss)] if moss else ()
    out = cr.skin(name + ('.R' if both else ''), v, h=max(.010, min(.016, float(r.min()) * .08)), tint=tint, line=line, layers=lay)
    if both:
        w = Volume()
        w.add(c.flip(), bone[:-2] + '.L' if bone.endswith('.R') else bone, .05, col)
        cr.skin(name + '.L', w, h=max(.010, min(.016, float(r.min()) * .08)), tint=tint, line=line, layers=lay)
    return out


def aim(way):
    """Rotation taking z to `way`."""
    z = vec(way) / np.linalg.norm(way)
    x = np.cross((0, 1, 0), z)
    x /= np.linalg.norm(x)
    return np.stack([x, np.cross(z, x), z], 1)


def crystal(cr, name, bone, at, way, length, r, cols=('#1b8a86', '#4fd6c0', '#d8fff0'), spin=0., line=.85, seed=0):
    """Six flat sides and an off-centre point. `at` is where it leaves the ground it grows from."""
    M = aim(way)
    rng = np.random.default_rng(seed + int(length * 1000))
    a = np.arange(6) * TAU / 6 + spin
    wob = rng.uniform(.88, 1.12, 6)
    ring = np.stack([np.cos(a) * wob, np.sin(a) * wob, 0 * a], 1)
    hs = np.r_[-.18, 0, .2, .4, .62]
    V = []
    for h, k in zip(hs, (.80, .86, .94, 1., 1.)):
        q = ring * r * k
        q[:, 2] = h * length + (rng.uniform(-.07, .07, 6) * length if h == .62 else 0)
        V.append(q)
    tip = np.array([[r * .12, -r * .10, length], [0, 0, -.18 * length]])
    V = np.vstack(V + [tip]) @ M.T + vec(at)
    n = len(hs)
    F4 = [[i * 6 + j, i * 6 + (j + 1) % 6, i * 6 + 6 + (j + 1) % 6, i * 6 + 6 + j] for i in range(n - 1) for j in range(6)]
    F3 = [[(n - 1) * 6 + j, (n - 1) * 6 + (j + 1) % 6, n * 6] for j in range(6)] + [[(j + 1) % 6, j, n * 6 + 1] for j in range(6)]
    t = np.clip(((V - vec(at)) @ M[:, 2]) / length, 0, 1)[:, None]
    C = lin(cols[0]) + (lin(cols[1]) - lin(cols[0])) * np.clip(t * 1.8, 0, 1)
    C = C + (lin(cols[2]) - C) * np.clip(t * 1.5 - .6, 0, 1)
    ob = cr._object(name, V, np.array([f + [f[2]] if len(f) == 3 else f for f in F4 + F3]), C, np.zeros(len(V)), [],
                    toon(f'{name}-toon', rim=.3), line, flat=True)
    it = Item(ob, V, cr.weights([bone], np.ones((len(V), 1))))
    cr.items.append(it)
    return it


def card(cr, name, bone, at, across, up, canvas, centre=(0, 0), n=14, bow=0.):
    """A painted sheet in the plane of `across` and `up`, such as a moth's wing. Its ink is in the painting."""
    g = np.linspace(-1, 1, n)
    X, Y = np.meshgrid(g, g)
    X, Y = X.ravel(), Y.ravel()
    x, y = X * canvas.ex + centre[0], Y * canvas.ey + centre[1]
    nrm = np.cross(across, up)
    V = vec(at) + x[:, None] * vec(across) + y[:, None] * vec(up) - (bow * x * x)[:, None] * np.sign(nrm @ EYE_FLAT(cr)) * nrm
    i, j = np.meshgrid(np.arange(n - 1), np.arange(n - 1), indexing='ij')
    a = i * n + j
    Q = np.stack([a, a + 1, a + n + 1, a + n], -1).reshape(-1, 4)
    mat, tex = decal_material(name)
    mat.surface_render_method = 'DITHERED'
    ob = cr._object(name, V, Q, None, None, [], mat, 0, np.stack([X, Y], 1) * .5 + .5)
    it = Item(ob, V, cr.weights([bone], np.ones((len(V), 1))))
    it.images, it.tex, it.kind = {'open': image(name + '-img', canvas.rgba())}, tex, 'card'
    cr.items.append(it)
    return it


def EYE_FLAT(cr):
    """The direction of the camera in the creature's own space."""
    return rot(0, 0, cr.turn) @ EYE
