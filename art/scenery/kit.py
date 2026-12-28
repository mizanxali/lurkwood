"""Forest parts for the scenes. World units are 100 px; the view is W units wide.

Every part draws from a random generator that is passed in, and the ground lines
are sums of whole waves over the tile width, so a scene built here and then
copied one width to each side is seamless.
"""
import math, os, random, sys
import numpy as np
from lib import *

L = np.array([-.52, -.45, .73])


def lin(h):
    return np.array(rgb(h), float) if isinstance(h, str) else np.asarray(h, float)


def ramp(cols, t):
    """Pick from a list of colours, softly stepped like gouache."""
    t = min(max(t, 0), .9999) * (len(cols) - 1)
    i = int(t)
    f = t - i
    f = min(max((f - .30) / .40, 0), 1)
    return lin(cols[i]) * (1 - f) + lin(cols[i + 1]) * f


def vc_mat():
    k = 'vc'
    if k in MATS:
        return MATS[k]
    m = bpy.data.materials.new('vc')
    g = N(m)
    a = g.n('ShaderNodeVertexColor', layer_name='tint')
    e = g.n('ShaderNodeEmission')
    g.l(a.outputs[0], e.inputs[0])
    g.l(e.outputs[0], g.n('ShaderNodeOutputMaterial').inputs[0])
    MATS[k] = m
    return m


class Batch:
    """Many small painted shapes in one mesh, coloured per corner."""

    def __init__(self):
        self.v, self.f, self.c = [], [], []

    def poly(self, pts, cols):
        n = len(self.v)
        self.v += [tuple(p) for p in pts]
        if np.ndim(cols[0]) == 0:
            cols = [cols] * len(pts)
        self.c += [tuple(c) for c in cols]
        self.f.append(tuple(range(n, n + len(pts))))

    def leaf(self, p, ang, l, w, col, y=None):
        """Two-tone leaf from its stalk at p, pointing along ang (degrees, 0 is up)."""
        a = math.radians(ang)
        u = np.array([math.sin(a), math.cos(a)])
        n = np.array([u[1], -u[0]])
        x, yy, z = p
        q = lambda s, t: (x + u[0] * s * l + n[0] * t * w, yy, z + u[1] * s * l + n[1] * t * w)
        lit = -n[0] * .5 + n[1] * .5 > 0
        a_, b_ = (col * 1.10, col * .80) if lit else (col * .80, col * 1.10)
        self.poly([q(0, 0), q(.3, .46), q(.62, .40), q(1, 0)], a_)
        self.poly([q(0, 0), q(1, 0), q(.62, -.40), q(.3, -.46)], b_)

    def blade(self, p, h, w, lean, c0, c1, curve=1.0):
        x, y, z = p
        L_, R_ = [], []
        n = 5
        for i in range(n + 1):
            t = i / n
            cx = x + lean * h * t ** (1 + curve)
            cz = z + h * t * (1 - .22 * abs(lean) * t)
            ww = w * (1 - t) ** .7 * .5
            L_.append((cx - ww, y, cz))
            R_.append((cx + ww, y, cz))
        for i in range(n):
            a, b = c0 + (c1 - c0) * (i / n), c0 + (c1 - c0) * ((i + 1) / n)
            self.poly([L_[i], R_[i], R_[i + 1], L_[i + 1]], [a, a, b, b])

    def done(self, name='batch'):
        if not self.v:
            return None
        o = add(name, self.v, self.f, vc_mat(), smooth=False, tint=np.array(self.c))
        o.visible_shadow = False
        return o


def wave(seed, W=16.0, ks=(1, 2, 3, 5), amp=1.0, fall=.75):
    r = random.Random(seed)
    parts = [(k, amp / k ** fall * r.uniform(.6, 1), r.uniform(0, 2 * math.pi)) for k in ks]
    return lambda x: sum(a * math.sin(2 * math.pi * k * x / W + p) for k, a, p in parts)


def leafcloud(b, c, rad, n, size, cols, r, y=0, up=.0, droop=.35, light=(-.55, .75), bias=0.0):
    """A clump of leaves over an ellipsoid. Tone comes from the ellipsoid, not from
    each leaf, so the mass reads as one painted shape."""
    pts = []
    for _ in range(n):
        a = r.uniform(0, 2 * math.pi)
        q = math.sqrt(r.random()) * 1.04
        u, v = q * math.cos(a), q * math.sin(a)
        pts.append((q, u, v))
    pts.sort(key=lambda t: -t[0] + r.uniform(-.25, .25))
    for i, (q, u, v) in enumerate(pts):
        tone = .48 + .42 * (u * light[0] + v * light[1]) + .10 * (1 - q) + r.gauss(0, .085) + bias
        ang = math.degrees(math.atan2(u, v + up)) * (1 - droop) + 180 * droop * (1 if u >= 0 else -1) + r.uniform(-45, 45)
        s = size * r.uniform(.7, 1.25)
        b.leaf((c[0] + u * rad[0], y - .0015 * i, c[1] + v * rad[1]), ang, s, s * .62, ramp(cols, tone))


def backing(c, rad, col, y, r, k=1.0):
    o = ball(1, (c[0], y, c[1]), (rad[0] * .93 * k, .02, rad[1] * .93 * k), flat(col), 40, .22, 2.2, seed=r.randrange(99))
    o.visible_shadow = False
    return o


def crown(b, c, rad, cols, r, y, size, blobs=7, dens=1.0, back=None, fit=.55):
    """A tree crown or bush from several leaf clouds, back to front, dark to light."""
    k = []
    for i in range(blobs):
        a = 2 * math.pi * i / blobs + r.uniform(-.4, .4)
        q = r.uniform(.45, .75)
        k.append((c[0] + rad[0] * q * math.cos(a), c[1] + rad[1] * q * math.sin(a)))
    k.append((c[0], c[1]))
    k.sort(key=lambda p: -p[1])
    for i, (x, z) in enumerate(k):
        rr = (rad[0] * fit * r.uniform(.8, 1.1), rad[1] * fit * r.uniform(.8, 1.1))
        yy = y - i * .06
        backing((x, z), rr, back or cols[0], yy + .03, r)
        n = int(dens * 3.0 * rr[0] * rr[1] * math.pi / (size * size * .62))
        h = ((z - c[1]) / rad[1] - (x - c[0]) / rad[0] * .5)
        leafcloud(b, (x, z), rr, n, size, cols, r, yy, bias=.13 * h - .02)


def tuft(b, x, z, y, h, n, cols, r, spread=.8, w=.055):
    for i in range(n):
        t = (i + .5) / n * 2 - 1 + r.uniform(-.2, .2)
        lit = .55 - t * .22 + r.uniform(-.2, .2)
        hh = h * r.uniform(.6, 1.1) * (1 - .35 * abs(t))
        b.blade((x + t * h * .22, y - .001 * i, z), hh, w * r.uniform(.8, 1.3), t * spread + r.uniform(-.15, .15),
                lin(cols[0]), ramp(cols, lit + .25))


def fern(b, x, z, y, L_, n, cols, r, a0=-75, a1=75):
    """Arching fronds with paired leaflets."""
    for i in range(n):
        a = a0 + (a1 - a0) * (i + .5) / n + r.uniform(-8, 8)
        l = L_ * r.uniform(.75, 1.1)
        px, pz, ang = x, z, a * .55
        m = 13
        tone = .55 - a / 300 + r.uniform(-.12, .12)
        for k in range(m):
            t = k / m
            ang += (a * .11 + (3.0 if a > 0 else -3.0)) * (1.1 if k > 2 else .4)
            st = l / m
            nx, nz = px + st * math.sin(math.radians(ang)), pz + st * math.cos(math.radians(ang))
            c = ramp(cols, tone + .25 * t)
            b.poly([(px - .012, y - i * .01, pz), (px + .012, y - i * .01, pz), (nx + .01, y - i * .01, nz), (nx - .01, y - i * .01, nz)], lin(cols[0]))
            s = l * .26 * math.sin(math.pi * min(1, .16 + t * .86)) ** .8
            for sd in (-1, 1):
                b.leaf((nx, y - i * .01 - .002, nz), ang + sd * 62, s, s * .42, c * (1.08 if sd < 0 else .86))
            px, pz = nx, nz


def mushroom(x, z, y, s, r, kind=0, lean=None):
    """Glowing toadstool. Returns its light: (x, z, radius, colour)."""
    lean = r.uniform(-10, 10) if lean is None else lean
    caps = [('#17606e', '#35b7b4', '#a6f5e2', '#e8fff6'), ('#8a3412', '#f08a24', '#ffd36b', '#fff3b8'), ('#4a2f86', '#8c6be0', '#d3bcff', '#f6eeff')][kind]
    a = math.radians(lean)
    top = (x + .62 * s * math.sin(a), z + .62 * s * math.cos(a))
    tube(catmull([(x, y, z - .08 * s), (x + .1 * s * math.sin(a), y, z + .25 * s), (top[0], y, top[1])], 6), [.13 * s, .085 * s, .075 * s],
         paint('#6f8f86', '#c9dcc0', '#fbfbe4', bscale=4), 12)
    under = revolve([(1e-4, -.02), (.40, -.05), (.44, -.03)], flat(caps[2]), 28)
    place(under, (top[0], y, top[1]), (0, lean, 0), s)
    c = revolve([(1e-4, .40), (.16, .385), (.32, .28), (.43, .10), (.46, -.03), (.40, -.06)], paint(caps[0], caps[1], caps[2], glow=caps[3], glow_amt=.25, bscale=2.5), 32)
    place(c, (top[0], y, top[1]), (0, lean, 0), s)
    for px, pz, q in ((-.18, .22, .055), (.10, .28, .045), (.24, .10, .05), (-.02, .10, .035), (-.32, .05, .035)):
        yy = -math.sqrt(max(.001, .2 - px * px - pz * pz * .8))
        o = ball(q, (0, 0, 0), (1, .5, .9), flat(caps[3]), 12)
        v = Matrix.Rotation(a, 4, 'Y') @ Vector((px, yy, pz))
        o.location = (top[0] + v.x * s, y + v.y * s - .02, top[1] + v.z * s)
        o.scale = (s, s, s)
    return (top[0], top[1], s, caps[2])


def rock(x, z, y, s, cols, r, moss=None, flat_=.7):
    o = ball(1, (x, y, z), (s, s * .7, s * flat_), paint(*cols, bscale=1.1, brush=.2, rim_amt=.6), 36, .55, 1.3, seed=r.randrange(999))
    if moss:
        m = ball(1, (x - s * .08, y - s * .06, z + s * flat_ * .22), (s * .86, s * .7, s * flat_ * .80), paint(*moss, bscale=4, brush=.3), 36, .5, 1.6, seed=r.randrange(999))
    return o


PATH = []


def at(z):
    """Where the last trunk is at height z."""
    return float(np.interp(z, [p[2] for p in PATH], [p[0] for p in PATH]))


def trunk(x, z, y, h, rad, mat, r, lean=0.0, roots=5, flare=2.1, knots=0, twist=.5, rootmat=None, rootlen=2.2, seg=26, crook=.5):
    """Old tree: swollen foot, ridged bark, roots that run out over the ground."""
    n = 40
    sw = [r.uniform(-.35, .35) for _ in range(4)]
    path = []
    for i in range(n):
        t = i / (n - 1)
        zz = h * t
        # the foot stands upright, the bends begin above it
        up = min(zz / (rad * 3.2), 1) ** 2
        path.append((x + lean * zz + up * rad * crook * (math.sin(zz * .62 + sw[1] * 9) - math.sin(sw[1] * 9) + .45 * math.sin(zz * 1.35 + sw[3] * 9)
                                                   - .45 * math.sin(sw[3] * 9)), y, z - .10 * rad + zz))
    R = [rad * (1 + (flare - 1) * math.exp(-t * h / (rad * 1.5))) * (1 - .22 * t) for t in np.linspace(0, 1, n)]
    p1, p2, p3 = (r.uniform(0, 6.28) for _ in range(3))
    f = lambda t, a: 1 + .085 * math.sin(5 * a + p1 + twist * t * 9) + .05 * math.sin(9 * a + p2 - twist * t * 7) + .035 * math.sin(t * 60 + 3 * a + p3)
    objs = [tube(path, R, mat, seg, bump=f, cap=.02)]
    PATH[:] = path
    for i in range(roots):
        s = -1 if i % 2 else 1
        k = (i // 2 + 1) / (roots / 2 + .5)
        l = rad * rootlen * r.uniform(.8, 1.2) * (.55 + .6 * k)
        x0 = x + s * rad * r.uniform(.45, .95)
        dz = -rad * r.uniform(.20, .55) * (1.2 - k * .6)
        yy = y - rad * (1.35 - k * .7)
        pts = [(x0 - s * rad * .25, yy + rad * .3, z + rad * 1.15), (x0 + s * rad * .22, yy, z + rad * .36), (x0 + s * l * .45, yy, z + dz * .3 + rad * .10),
               (x0 + s * l * .75, yy, z + dz * .7 + rad * r.uniform(0, .12)), (x0 + s * l, yy, z + dz - rad * .1)]
        q = r.uniform(0, 6)
        objs.append(tube(catmull(pts, 9), [rad * .48, rad * .46, rad * .33, rad * .22, rad * .05], rootmat or mat, 14,
                         bump=lambda t, a, q=q: 1 + .12 * math.sin(4 * a + t * 14 + q)))
    return objs


def branch(pts, r0, r1, mat, r):
    q = r.uniform(0, 6)
    return tube(catmull(pts, 10), [r0, (r0 + r1) * .55, r1], mat, 12, bump=lambda t, a: 1 + .10 * math.sin(3 * a + t * 18 + q))


def vine(b, x, z0, z1, y, r, col, cols, size=.2, sway=.25, dens=1.0):
    n = max(3, int((z0 - z1) / .5))
    q = r.uniform(0, 6)
    P = [(x + sway * math.sin(q + i * .9) * i / n, y, z0 + (z1 - z0) * i / n) for i in range(n + 1)]
    D = catmull(P, 6)
    tube(D, [.035, .028, .012], flat(col), 6)
    for i, p in enumerate(D):
        if r.random() < .55 * dens:
            b.leaf((p[0], y - .02, p[2]), 180 + (70 if i % 2 else -70) + r.uniform(-25, 25), size * r.uniform(.7, 1.2), size * .6, ramp(cols, r.uniform(.2, .8)))


def ground(top, bottom, y, colour, W=16.0, nx=320, nz=130, x0=None):
    """Painted ground: a sheet from the line top(x) down to z=bottom, colour(x, z, depth)."""
    x0 = -W / 2 if x0 is None else x0
    vs, cs, fs = [], [], []
    for i in range(nx + 1):
        x = x0 + W * i / nx
        t = top(x)
        for j in range(nz + 1):
            z = t + (bottom - t) * (j / nz) ** 1.15
            vs.append((x, y, z))
            cs.append(colour(x, z, t - z))
    for i in range(nx):
        for j in range(nz):
            a = i * (nz + 1) + j
            fs.append((a, a + nz + 1, a + nz + 2, a + 1))
    o = add('ground', vs, fs, vc_mat(), smooth=False, tint=np.array(cs))
    o.visible_shadow = False
    return o


def tile(W=16.0):
    """Copy everything one width to each side."""
    bpy.context.view_layer.update()
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH':
            for s in (-1, 1):
                c = o.copy()
                c.matrix_world = Matrix.Translation((s * W, 0, 0)) @ o.matrix_world
                c.visible_shadow = o.visible_shadow
                bpy.context.scene.collection.objects.link(c)


def hollow(x, z, y, w, h, r, look=True, lipmat=None):
    """A knot hole in a trunk, with somebody looking out."""
    e = [(x + w * math.cos(a) * (1 + .10 * math.sin(3 * a)), z + h * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 40, endpoint=False)]
    slab(e, .06, flat('#0a1210'), .02, y=y, res=20)
    tube([(p, y - .03, q) for p, q in e], w * .20, lipmat or paint('#2a2418', '#6d4f30', '#c08a4a', bscale=2), 10, closed=True, bump=lambda t, a: 1 + .2 * math.sin(t * 40))
    if look:
        eyes((x, y - .12, z), w * .30, sly=.4, gap=.35)


def skirt(b, x, z, y, rad, cols, r, h=.22, n=34, w=.055):
    """Grass that hides where a trunk meets the ground: a shallow arc in front of the foot."""
    for i in range(n):
        t = (i + .5) / n * 2 - 1
        zz = z - rad * .42 * math.sqrt(1 - t * t) + r.uniform(-.05, .03) * rad
        tuft(b, x + t * rad * 2.5, zz, y - (1 - t * t), h * r.uniform(.7, 1.25), 6, cols, r, w=w)


def contact(x, z, spots, W=16.0):
    """How much a point on the ground lies in the shadow at the foot of a tree."""
    q = 0
    for sx, sz, rad in spots:
        dx = (x - sx - rad * .9 + W / 2) % W - W / 2
        q = max(q, math.exp(-((dx / (rad * 3.6)) ** 2 + ((z - sz + rad * .35) / (rad * .62)) ** 2) ** 1.5))
    return q
