"""Item art: snares, eggs, berry, bubble, heat, relics, element badges.

    blender --background --factory-startup --python items.py -- [name ...]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import post

OUT = os.path.join(ROOT, 'assets', 'items')
R = random.Random(7)


def start(width=2.7, tilt=10, **kw):
    reset(1024, 1024, width, tilt, **kw)


def star(n, r0, r1, phase=90):
    return [((r0 if i % 2 == 0 else r1) * math.cos(math.radians(phase + i * 180 / n)),
             (r0 if i % 2 == 0 else r1) * math.sin(math.radians(phase + i * 180 / n))) for i in range(2 * n)]


# ---------------------------------------------------------------- materials

def m_vine(): return paint('#2b4a2a', '#5b8a3a', '#a9c455', streak='#2b4a2a', streak_amt=.35, bscale=3)
def m_vine2(): return paint('#4a3018', '#8a5a33', '#c98f4e', streak='#4a3018', streak_amt=.45, bscale=3)
def m_leaf(): return paint('#2f6e3b', '#6fbf4a', '#c9e265', bscale=3)
def m_wood(): return paint('#4a2d1c', '#8a5a33', '#c98f4e', streak='#5b3a22', streak_amt=.6, bscale=2.5)
def m_gold(): return paint('#a5591a', '#f0a432', '#ffe08a', gloss=.9, gloss_size=.95)
def m_rope(): return paint('#6b4a2c', '#b98d55', '#ecd09a', bscale=4)


def vein_leaf(L, W, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), bend=.25, vein='#2f6e3b'):
    a = leaf(L, W, mat or m_leaf(), bend=bend)
    path = [(0, -bend * L * math.sin(t * math.pi * .55) ** 2 - .012, t * L) for t in np.linspace(0, .86, 12)]
    b = tube(path, [.022 * L + .008, .006], flat(vein), 6)
    return [a, b], group([a, b], loc, rot)


# ---------------------------------------------------------------- items

def snare():
    """A noose lying open, its tail rising out of the slip knot."""
    start(3.1, 0)
    objs = []
    n = 260
    th = math.radians(52)
    ring = []
    for k, m in enumerate((m_vine(), m_vine2(), m_vine())):
        pts = []
        for i in range(n):
            a = 2 * math.pi * i / n
            ph = 8 * a + k * 2 * math.pi / 3
            r = .98 + .075 * math.cos(ph)
            x, d, z = r * math.cos(a), r * math.sin(a), .075 * math.sin(ph)
            pts.append((x, d * math.cos(th) - z * math.sin(th), d * math.sin(th) + z * math.cos(th) - .45))
        ring.append(tube(pts, .080, m, 12, closed=True))
    objs += ring
    # tail: two plies that wind up from the knot
    P = catmull([(.66, -.75, -.92), (1.05, -.7, -.62), (1.22, -.6, -.12), (1.16, -.5, .40), (.86, -.5, .74), (.62, -.5, 1.02), (.84, -.5, 1.28), (1.12, -.5, 1.14)], 22)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    U = np.cross(T, (0, 1, 0))
    V = np.cross(T, U)
    for k, m in enumerate((m_vine2(), m_vine())):
        ph = np.linspace(0, 2 * math.pi * 6, len(P)) + k * math.pi
        w = np.linspace(.062, .03, len(P))[:, None]
        objs.append(tube(P + w * (U * np.cos(ph)[:, None] + V * np.sin(ph)[:, None]), [.085, .08, .07, .035], m, 12))
    # slip knot
    for i, q in enumerate((-.17, 0, .17)):
        kn = [(.21 * math.cos(a), .24 * math.sin(a), 0) for a in np.linspace(0, 2 * math.pi, 40, endpoint=False)]
        o = tube(kn, .092, (m_vine2(), m_vine(), m_vine2())[i], 10, closed=True)
        d = Vector((math.cos(math.radians(28)), 0, math.sin(math.radians(28))))
        place(o, Vector((.56, -.72, -1.04)) + d * q)
        o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        objs.append(o)
    # thorns and leaves
    for i, a in enumerate((100, 140, 178, 215, 250, 30, 65)):
        t = math.radians(a)
        q = lambda r: Vector((r * math.cos(t), r * math.sin(t) * math.cos(th) - .1, r * math.sin(t) * math.sin(th) - .45))
        objs.append(tube([q(.92), q(.76), q(.60)], [.085, .05, .008], paint('#8a6a45', '#efe0bb', '#ffffff'), 8))
    for loc, rot, L in (((-.84, -.62, -.78), (0, -112, 0), .52), ((-.66, -.66, -.98), (0, -150, 0), .42), ((-.60, -.3, .22), (0, -34, 0), .46),
                        ((1.20, -.65, .22), (0, 50, 0), .40), ((.74, -.6, .84), (0, -68, 0), .48)):
        o, _ = vein_leaf(L, L * .58, loc=loc, rot=rot)
        objs += o
    outline([o for o in objs if o.data.materials[0].name.startswith('paint')], .032)
    return dict(ink=11)


def snare_shut():
    start(2.5, 8)
    objs = [ball(.80, mat=paint('#e06a08', '#ff930f', '#ffb52a', glow='#ffe24a', glow_amt=.35, rim_amt=0))]
    rng = random.Random(3)
    mats = [m_vine(), m_vine2(), m_vine()]
    axes = [(12, 0), (78, 25), (-48, -20), (40, 70), (-70, 60), (100, -60), (-15, 85)]
    for i, (ry, rx) in enumerate(axes):
        for k in range(2):
            pts = []
            for j in range(90):
                a = 2 * math.pi * j / 90
                ph = 7 * a + k * math.pi
                r = .88 + .05 * math.cos(ph)
                pts.append((r * math.cos(a), .07 * math.sin(ph), r * math.sin(a)))
            o = tube(pts, .068, mats[(i + k) % 3], 10, closed=True)
            o.rotation_euler = Euler([math.radians(q) for q in (rx, ry * .3, ry)], 'XYZ')
            objs.append(o)
    # knot on top with two leaves
    objs.append(ball(.17, (0, -.05, .98), (1.25, 1, .85), m_vine2(), 24))
    for s in (-1, 1):
        L = [(0, -.1, .98), (s * .20, -.16, 1.16), (s * .42, -.12, 1.13), (s * .36, -.1, .95), (s * .08, -.12, .95)]
        objs.append(tube(catmull(L, 8), .055, m_vine(), 10))
        o, _ = vein_leaf(.46, .26, loc=(s * .12, -.2, .98), rot=(0, s * 112, 0))
        objs += o
    outline([o for o in objs[1:] if o.data.materials[0].name.startswith('paint')], .026)
    return dict(ink=11, bloom=.12)


def egg_profile(n=40):
    pr = []
    for i in range(n + 1):
        t = math.pi * i / n
        z = -math.cos(t)
        r = math.sin(t) * (.80 - .15 * z - .03 * z * z)
        pr.append((max(r, 1e-4), z * 1.08))
    return pr


def m_egg(): return paint('#5fa394', '#cfe3b4', '#fbf3d0', spots=('#2f8577', 2.1, .33), rim='#fff0b0', rim_amt=.8,
                          gloss=.9, gloss_size=.972, glow='#ffe58a', glow_amt=.22, bscale=1.5)


def egg():
    start(2.6, 8)
    objs = [revolve(egg_profile(), m_egg())]
    place(objs[0], (0, 0, 0), (0, 7, 0))
    outline([o for o in objs if o.data.materials[0].name.startswith('paint')], .032)
    return dict(ink=11, halo=('#ffe28a', 46, .75))


def egg_cracked():
    start(3.1, 4)
    pr = egg_profile(64)
    seg = 96
    rng = random.Random(11)
    zig = []
    for j in range(seg):
        zig.append(.22 + (.20 if (j // 5) % 2 else -.20) * (1 - abs((j % 5) / 2.5 - 1)) + rng.uniform(-.015, .015))
    objs = []

    def half(top):
        vs, fs = [], []
        n = 40
        P = np.array(pr)
        for i in range(n + 1):
            for j in range(seg):
                a = 2 * math.pi * j / seg
                z = zig[j] + (1.08 - zig[j]) * i / n if top else -1.08 + (zig[j] + 1.08) * i / n
                r = np.interp(z, P[:, 1], P[:, 0])
                vs.append((r * math.cos(a), r * math.sin(a), z))
        for i in range(n):
            for j in range(seg):
                l = (j + 1) % seg
                fs.append((i * seg + j, i * seg + l, (i + 1) * seg + l, (i + 1) * seg + j))
        o = add('half', vs, fs, m_egg())
        md = o.modifiers.new('s', 'SOLIDIFY')
        md.thickness = .06
        return to_mesh(o)
    bot, top = half(False), half(True)
    place(bot, (0, 0, .0))
    place(top, (.12, 0, .34), (0, 15, 0))
    ball(.74, (.04, 0, .30), (1, 1, .85), paint('#ff9d1f', '#ffae24', '#ffc02e', glow='#ffe24a', glow_amt=.5, rim_amt=0))
    objs = [bot, top]
    # shards jumping off
    for x, z, r, s in ((-.86, .62, 20, .13), (.95, .42, -30, .11), (-.98, .22, 50, .08)):
        objs.append(place(slab([(-1, -.7), (.9, -.5), (.1, 1)], .4, m_egg(), .1), (x, -.3, z), (0, r, 0), s))
    # thin cracks running down the shell
    for j0, dz in ((72, -.62), (80, -.40), (62, -.44)):
        P = np.array(pr)
        pts = []
        z, a = zig[j0], 2 * math.pi * j0 / seg
        for i in range(6):
            r = np.interp(z, P[:, 1], P[:, 0]) + .004
            pts.append((r * math.cos(a), r * math.sin(a), z))
            z += dz / 5
            a += .09 * (1 if i % 2 else -1)
        tube(pts, [.028, .006], flat(INK), 6)
    outline([o for o in objs if o.data.materials[0].name.startswith('paint')], .032)
    return dict(ink=11, halo=('#ffd25a', 50, .95), bloom=.10)


def berry():
    start(2.5, 10)
    m = paint('#5a1450', '#c22a6c', '#ff6f8f', rim='#ffc0a8', rim_amt=.8, gloss=1, gloss_size=.955, bscale=1.2, brush=.08)
    objs = [ball(.86, (0, 0, -.18), (1.05, 1, .97), m, 64)]
    # leafy crown
    for i in range(6):
        a = -100 + i * 40
        o, g = vein_leaf(.62, .30, loc=(0, -.12, .58), rot=(18, a, 0), bend=.45)
        objs += o
    objs.append(tube(catmull([(0, -.1, .55), (.02, -.1, .82), (.14, -.12, 1.02), (.30, -.12, 1.10)], 8),
                     [.075, .06, .06, .085], m_vine2(), 10))
    o, g = vein_leaf(.72, .40, loc=(.12, -.05, .86), rot=(0, 68, 0), bend=.2)
    objs += o
    # seed dimples
    for x, z in ((-.38, -.42), (.02, -.62), (.36, -.30), (-.02, -.18), (.42, -.70), (-.62, -.08)):
        y = -math.sqrt(max(.01, .86 ** 2 - (x / 1.05) ** 2 - ((z + .18) / .97) ** 2)) - .0
        ball(.040, (x, y, z), (1, .5, 1.5), flat('#ffc27a'), 12)
    outline([o for o in objs if o.data.materials[0].name.startswith('paint')], .034)
    return dict(ink=12)


def heat():
    start(2.5, 0)
    def fl(s, dx=0, dz=0):
        p = [(0, -1.0), (.46, -.90), (.76, -.52), (.72, -.04), (.62, .30), (.66, .62), (.38, .42), (.22, .70),
             (-.02, 1.18), (-.16, .74), (-.36, .46), (-.52, .22), (-.74, .44), (-.78, -.08), (-.74, -.56), (-.44, -.90)]
        return [(x * s + dx, z * s + dz) for x, z in catmull(p, 8, True)]
    a = slab(fl(1), .3, paint('#c2331a', '#f4511f', '#ff7a2f', rim_amt=.9, bscale=1.4), .12, dome=.20)
    slab(fl(.72, 0, -.24), .1, flat('#ffa02c'), .04, y=-.42)
    slab(fl(.50, 0, -.44), .1, flat('#ffe07a'), .04, y=-.55)
    # two sly eyes: someone is wanted
    for s in (-1, 1):
        e = [(-.24, .07), (-.16, -.14), (.02, -.20), (.15, -.12), (.15, -.02), (-.04, .01)]
        e = [(x * s + s * .27, z - .36) for x, z in catmull(e, 6, True)]
        slab([(s * .54 - x, z) for x, z in e], .06, flat(INK), .02, y=-.72)
        ball(.042, (s * .25 - .02, -.80, -.44), (1, .3, 1), flat('#fff6d8'), 12)
    outline([a], .038)
    return dict(ink=12, bloom=.12)


def acorn_helm():
    start(2.6, 12)
    cap = paint('#5b3a22', '#a5703c', '#dba65c', bscale=2)
    pr = [(1e-4, .78)] + [(math.sin(t) * 1.0, .02 + .76 * math.cos(t)) for t in np.linspace(.06, 1.62, 26)] + [(.90, -.08), (.7, -.06)]
    objs = [revolve(pr, cap, 64)]
    # overlapping scales
    sc = [paint('#6b4526', '#b27a42', '#e6b56c', bscale=3), paint('#5b3a22', '#9a6636', '#d09a52', bscale=3)]
    for row in range(6):
        th = 1.42 - row * .235
        n = max(5, int(20 * math.sin(th)))
        for j in range(n):
            a = 2 * math.pi * (j + .5 * (row % 2)) / n
            if math.sin(a) > .35:
                continue
            p = Vector((math.sin(th) * 1.0 * math.cos(a), math.sin(th) * 1.0 * math.sin(a), .02 + .76 * math.cos(th)))
            nrm = Vector((p.x, p.y, (p.z - .02) / .58)).normalized()
            o = ball(.17, p, (1, .38, 1.05), sc[(j + row) % 2], 16)
            o.rotation_euler = nrm.to_track_quat('-Y', 'Z').to_euler()
            objs.append(o)
    scales = objs[1:]
    # iron-and-gold brow band, nose guard, cheek flaps
    band = [(1.03 * math.cos(a), 1.03 * math.sin(a), -.10) for a in np.linspace(0, 2 * math.pi, 80, endpoint=False)]
    b = tube(band, .115, m_gold(), 12, closed=True)
    nose = slab(catmull([(-.12, .10), (.12, .10), (.13, -.35), (.0, -.62), (-.13, -.35)], 6, True), .14, m_gold(), .05, y=-1.12)
    flaps = []
    for s in (-1, 1):
        pts = [(s * .50, -.05), (s * 1.02, -.05), (s * 1.02, -.50), (s * .84, -.80), (s * .58, -.62)]
        flaps.append(slab(catmull(pts, 6, True), .2, m_wood(), .06, y=-.35))
        flaps.append(ball(.07, (s * .79, -.52, -.42), (1, .5, 1), m_gold(), 16))
    stem = tube(catmull([(0, 0, .72), (.02, 0, .95), (.12, 0, 1.12), (.26, 0, 1.16)], 8), [.12, .09, .08, .11], m_vine2(), 12)
    o, _ = vein_leaf(.55, .30, loc=(.05, -.12, .82), rot=(0, 78, 0))
    rest = [b, nose, stem] + flaps + o
    outline(scales, .024)
    outline([objs[0]] + [x for x in rest if x.data.materials[0].name.startswith('paint')], .032)
    return dict(ink=12)


def moon_shard():
    start(2.6, 0)
    m = paint('#5b3fa8', '#a99af0', '#efeaff', rim='#fff3c0', rim_amt=.8, bscale=1.2, brush=.10, t1=.35, t2=.60, w=.02)
    out = [(1.0 * math.cos(a), 1.0 * math.sin(a)) for a in np.linspace(math.radians(62), math.radians(322), 22)]
    inn = [(.36 + .80 * math.cos(a), .10 + .78 * math.sin(a)) for a in np.linspace(math.radians(296), math.radians(84), 14)]
    # faceted crescent: a ridge line stands forward of both edges
    n = 9
    A = [Vector((1.02 * math.cos(a), 0, 1.02 * math.sin(a))) for a in np.linspace(math.radians(70), math.radians(310), n)]
    B = [Vector((.36 + .74 * math.cos(a), 0, .03 + .80 * math.sin(a))) for a in np.linspace(math.radians(84), math.radians(290), n)]
    rng = random.Random(4)
    vs, fs = [], []
    for i in range(n):
        t = i / (n - 1)
        th = math.sin(math.pi * t) ** .6
        if i in (0, n - 1):
            A[i] = B[i] = A[i].lerp(B[i], .5) + (A[i] - A[1 if i == 0 else -2]).normalized() * .16
        c = A[i].lerp(B[i], .5 + (.13 if i % 2 else -.10))
        ja = A[i] * (1 + (0 if i in (0, n - 1) else rng.uniform(-.03, .05)))
        vs += [ja, c + Vector((0, -.34 * th - .02, 0)), B[i], c + Vector((0, .3 * th + .02, 0))]
    for i in range(n - 1):
        a, b = i * 4, i * 4 + 4
        for k in range(4):
            q = [a + k, b + k, b + (k + 1) % 4, a + (k + 1) % 4]
            fs += [(q[0], q[1], q[2]), (q[0], q[2], q[3])] if i % 2 else [(q[0], q[1], q[3]), (q[1], q[2], q[3])]
    o = add('moon', vs, fs, m, smooth=False)
    weld(o)
    objs = [o]
    m2 = paint('#7a5fd0', '#cdbfff', '#ffffff', brush=.05, t1=.35, t2=.6, w=.02)
    for x, z, s, r in ((.42, .30, .20, 14), (.72, -.18, .13, -10)):
        g = [(0, 1.5), (.62, .35), (.5, -.9), (0, -1.5), (-.55, -.8), (-.6, .4)]
        v = [(p[0], 0, p[1]) for p in g] + [(.1, -.5, .2), (0, .5, 0)]
        f = [(i, (i + 1) % 6, 6) for i in range(6)] + [((i + 1) % 6, i, 7) for i in range(6)]
        c = add('chip', v, f, m2, smooth=False)
        weld(c)
        objs.append(place(c, (x, -.1, z), (0, r, 0), s))
    outline(objs, .036)
    return dict(ink=12, halo=('#b9a4ff', 40, .65), bloom=.25)


def river_bell():
    start(2.6, 10)
    m = paint('#1f5f9e', '#3fa9cf', '#a4ecf2', gloss=.9, gloss_size=.955, rim='#eafff6', rim_amt=.7, bscale=1.6)
    pr = [(1e-4, .72), (.20, .72), (.38, .64), (.48, .46), (.52, .20), (.56, -.10), (.66, -.40), (.86, -.62), (.90, -.70),
          (.84, -.74), (.70, -.66)]
    p = catmull(pr, 6)
    objs = [revolve([(max(a, 1e-4), b) for a, b in p], m, 64)]
    # raised wave band
    for z0, r0, am in ((-.40, .665, .07), (-.40, .665, -.07)):
        w = []
        for i in range(160):
            a = 2 * math.pi * i / 160
            z = z0 + am * math.sin(8 * a)
            r = np.interp(z, [-.62, -.40, -.10], [.86, .66, .56]) + .015
            w.append((r * math.cos(a), r * math.sin(a), z))
        objs.append(tube(w, .032, m_gold(), 8, closed=True))
    rim = [(.88 * math.cos(a), .88 * math.sin(a), -.70) for a in np.linspace(0, 2 * math.pi, 80, endpoint=False)]
    objs.append(tube(rim, .07, m_gold(), 12, closed=True))
    top = [(.52 * math.cos(a), .52 * math.sin(a), .22) for a in np.linspace(0, 2 * math.pi, 60, endpoint=False)]
    objs.append(tube(top, .04, m_gold(), 10, closed=True))
    clap = ball(.21, (0, -.3, -.86), (1, 1, 1), paint('#1f5f9e', '#6fd3e6', '#eaffff', gloss=1, gloss_size=.93), 24)
    objs.append(clap)
    ring = [(.20 * math.cos(a), 0, .90 + .20 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 40, endpoint=False)]
    objs.append(tube(ring, .06, m_gold(), 10, closed=True))
    # drops thrown off as it rings
    for x, z, s, r in ((-1.02, -.18, .17, 35), (1.04, -.12, .15, -35), (1.06, .30, .10, -50), (-1.0, .24, .10, 50)):
        d = [(0, 1.3), (.35, .5), (.66, -.1), (.55, -.7), (0, -.95), (-.55, -.7), (-.66, -.1), (-.35, .5)]
        objs.append(place(slab(catmull(d, 5, True), .4, paint('#1f5f9e', '#6fd3e6', '#d8fbff', gloss=.9), .15, dome=.3), (x, -.2, z), (0, r, 0), s))
    outline(objs, .032)
    return dict(ink=12)


def wolf_tooth():
    start(2.6, 5)
    m = paint('#a98a63', '#efe0bb', '#fffaea', rim_amt=.4, bscale=1.6, streak='#cdb285', streak_amt=.5, streak_scale=4)
    path = catmull([(-.10, 0, .52), (.12, 0, .22), (.20, 0, -.16), (.08, 0, -.58), (-.24, 0, -1.02)], 14)
    objs = [tube(path, [.36, .40, .38, .30, .20, .10, .015], m, 28)]
    # gold cap with a zigzag lip, on a cord with beads
    cap = [(-.24, 0, .78), (-.12, 0, .55), (0.02, 0, .34)]
    objs.append(tube(catmull(cap, 8), [.26, .40, .435, .44], m_gold(), 28))
    c = catmull(cap, 8)[-1]
    objs.append(tube([(c[0] + .43 * math.cos(a) * .86, .43 * math.sin(a), c[2] + .43 * math.cos(a) * .50) for a in
                      np.linspace(0, 2 * math.pi, 50, endpoint=False)], .06, m_gold(), 10, closed=True))
    objs.append(ball(.10, (-.12, -.43, .56), (1, .6, 1), paint('#7a1a12', '#d8402a', '#ff8a5a', gloss=1), 20))
    ring = [(-.30 + .15 * math.cos(a), 0, .92 + .15 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 36, endpoint=False)]
    objs.append(tube(ring, .05, m_gold(), 10, closed=True))
    cord = paint('#3a1c14', '#7a3a26', '#b5603c', bscale=5)
    objs.append(tube(catmull([(-1.15, -.05, .55), (-.90, -.05, .86), (-.55, -.05, 1.02), (-.30, -.08, 1.02), (.10, -.05, 1.10),
                              (.58, -.05, .98), (.92, -.05, .66), (1.02, -.05, .28)], 10), .055, cord, 10))
    for x, z, k in ((-.72, .97, 0), (.40, 1.06, 1), (.66, .93, 0)):
        objs.append(ball(.13, (x, -.05, z), (1, 1, 1), (m_wood(), paint('#1f5f9e', '#3fb7d9', '#a4ecf2', gloss=1))[k], 20))
    objs.append(ball(.10, (1.02, -.05, .24), (1, 1, 1.2), m_wood(), 16))
    objs.append(ball(.10, (-1.16, -.05, .50), (1, 1, 1.2), m_wood(), 16))
    outline(objs, .034)
    return dict(ink=12)


def feather_charm():
    start(2.9, 0)
    objs = []

    def quill(L, W, mats, line, loc, rot, notch):
        """Vane outline with splits, a pale shaft and a few drawn barbs."""
        parts = []
        wid = lambda t, side: W * (math.sin(math.pi * (t * .80 + .12)) ** .8) * (1 if side < 0 else .82)
        for side in (-1, 1):
            pts = [(0, .0)]
            for i in range(13):
                t = i / 12
                w = wid(t, side)
                z = L * (.05 + .90 * t)
                if i in notch:
                    pts += [(side * w * 1.02, z - .01 * L), (side * w * .42, z - .05 * L), (side * w * .96, z + .055 * L)]
                else:
                    pts.append((side * w, z))
            pts += [(side * W * .10, L * 1.0), (0, L * 1.05)]
            parts.append(slab(pts, .08, mats[0 if side < 0 else 1], .03, dome=.06, res=26))
        parts.append(tube([(0, -.13, -.16 * L), (0, -.15, .3 * L), (0, -.13, .94 * L)], [.05, .042, .012],
                          paint('#c9a877', '#f1e3c0', '#ffffff'), 8))
        lines = []
        for i in range(5):
            t = .20 + i * .145
            for side in (-1, 1):
                w = wid(t + .06, side) * .72
                lines.append(tube([(side * .03, -.115, t * L), (side * w * .6, -.125, (t + .055) * L), (side * w, -.11, (t + .13) * L)],
                                  [.014, .012, .004], flat(line), 5))
        group(parts + lines, loc, rot)
        return parts[:2]
    objs += quill(1.22, .36, (paint('#a5591a', '#ff9d1f', '#ffd36b'), paint('#8a3f12', '#e07f1a', '#ffb545')), '#a5591a', (.12, .16, .28), (0, 134, 0), (5,))
    objs += quill(1.22, .36, (paint('#1f6b73', '#3fb7b0', '#a9f0dd'), paint('#17505e', '#2f9a9a', '#6fd0c4')), '#1f6b73', (-.12, .16, .28), (0, 226, 0), (5,))
    objs += quill(1.55, .43, (paint('#6f8fb5', '#c4dded', '#ffffff', bscale=2), paint('#4d6d9c', '#93b4d2', '#d5e8f4', bscale=2)), '#6f8fb5',
                  (0, -.06, .26), (0, 180, 0), (4, 8))
    wrap = m_rope()
    for i in range(4):
        z = .22 + i * .10
        objs.append(tube([(.15 * math.cos(a), .17 * math.sin(a) - .06, z) for a in np.linspace(0, 2 * math.pi, 28, endpoint=False)],
                         .066, wrap, 8, closed=True))
    objs.append(ball(.19, (0, -.04, .72), (1.1, 1, .95), paint('#8a3f12', '#ff9d1f', '#ffe08a', gloss=1), 28))
    objs.append(tube([(.20 * math.sin(a), -.02, 1.04 - .22 * math.cos(a)) for a in np.linspace(.0, 2 * math.pi, 40, endpoint=False)], .052, wrap, 10, closed=True))
    outline(objs, .032)
    return dict(ink=12)


def bark_shield():
    start(3.0, 0)
    rng = random.Random(2)
    pts = catmull([(-.80, .84), (-.30, .92), (0, 1.02), (.34, .92), (.80, .86), (.86, .30), (.72, -.34), (.40, -.80), (0, -1.08),
                   (-.42, -.78), (-.74, -.30), (-.88, .28)], 8, True)
    pts = [(x * (1 + rng.uniform(-.014, .014)), z * (1 + rng.uniform(-.014, .014))) for x, z in pts]
    bark = paint('#3a2418', '#6d4a35', '#a5784e', streak='#2f1c12', streak_amt=.8, streak_scale=3.2, streak_stretch=(2.2, 1, .30), bscale=3)
    objs = [slab(pts, .3, bark, .10, dome=.12)]
    inn = [(x * .76, z * .76) for x, z in pts]
    wood = paint('#a5703c', '#dba65c', '#f6d79a', bscale=1.6)
    objs.append(slab(inn, .1, wood, .04, y=-.33, dome=.06))
    # growth rings
    for k, s in enumerate((.60, .44, .28, .13)):
        rr = [(x * s + .01 * math.sin(i * .3), -.455 - .012 * k, z * s) for i, (x, z) in enumerate(pts)]
        tube(rr, .021, flat('#8a5a33'), 6, closed=True)
    ball(.05, (0, -.5, 0), (1, .5, 1), flat('#6d4a35'), 16)
    # gold studs
    for x, z in ((-.68, .70), (.68, .72), (0, -.92)):
        objs.append(ball(.095, (x, -.34, z), (1, .7, 1), m_gold(), 20))
    # a sprout and moss: still growing
    objs.append(tube(catmull([(.30, -.36, .62), (.36, -.44, .84), (.30, -.44, 1.06)], 8), [.05, .035], m_leaf(), 8))
    for L, r, z in ((.50, 58, .98), (.44, -46, 1.02)):
        o, _ = vein_leaf(L, L * .55, loc=(.31, -.46, z), rot=(0, r, 0))
        objs += o
    moss = paint('#2f6e3b', '#6fbf4a', '#c9e265', bscale=5, brush=.25)
    for x, z, s in ((-.78, -.12, .15), (-.68, -.30, .18), (-.52, -.52, .16), (-.36, -.70, .12), (.76, .08, .12), (.70, -.10, .10)):
        objs.append(ball(s, (x, -.25, z), (1, .8, 1), moss, 20, .35, 3, seed=int(s * 100)))
    outline([o for o in objs if o.data.materials[0].name.startswith('paint')], .034)
    return dict(ink=12)


def amber_eye():
    start(2.9, 0)
    objs = []
    # almond lids of carved wood holding an amber iris
    al = lambda s, h=1: [(1.12 * s * math.cos(a), .78 * h * s * math.sin(a) * abs(math.sin(a)) ** .25) for a in np.linspace(0, 2 * math.pi, 72, endpoint=False)]
    objs.append(slab(al(1), .3, m_wood(), .10, dome=.10))
    gold = slab(al(.80, 1.0), .1, m_gold(), .05, y=-.26)
    objs.append(gold)
    amber = paint('#8a3206', '#e8790f', '#ffbf3a', rim='#fff0b0', rim_amt=.9, bscale=1.3, brush=.10, glow='#ffc94a', glow_amt=.28)
    iris = ball(.50, (0, -.24, 0), (1, .62, 1), amber, 64)
    objs.append(iris)
    slit = [(.115 * math.sin(math.pi * t) ** .8 * s, -.40 + .80 * (t if s > 0 else 1 - t)) for s in (1, -1) for t in np.linspace(0, 1, 16)[:-1]]
    slab(slit, .04, flat('#2a0f06'), .015, y=-.60)
    ball(.105, (-.20, -.60, .22), (1, .4, 1.15), flat('#fffdf2'), 20)
    ball(.050, (.18, -.60, -.20), (1, .4, 1), flat('#fff0c0'), 14)
    # thorny lashes and a leaf at the corner
    for a, L in ((50, .30), (75, .36), (105, .36), (130, .30)):
        t = math.radians(a)
        p = Vector((1.10 * math.cos(t), -.05, .76 * math.sin(t)))
        objs.append(tube([p, p + Vector((math.cos(t) * .5, 0, 1)).normalized() * L], [.10, .05, .01], m_wood(), 10))
    for x, r in ((-1.02, -112), (1.02, 112)):
        o, _ = vein_leaf(.34, .22, loc=(x, -.2, -.10), rot=(0, r + (20 if x > 0 else -20), 0))
        objs += o
    outline([o for o in objs if o.data.materials[0].name.startswith('paint')], .034)
    return dict(ink=12, bloom=.15)


def thief_knot():
    start(2.6, 0)
    m1 = paint('#33205c', '#6b48b0', '#b18cff', bscale=4, brush=.12, streak='#33205c', streak_amt=.4, streak_scale=5, streak_stretch=(1, 1, 1))
    # a trefoil, thick enough to read as rope
    P = []
    for t in np.linspace(0, 2 * math.pi, 240, endpoint=False):
        x = math.sin(t) + 2 * math.sin(2 * t)
        z = math.cos(t) - 2 * math.cos(2 * t)
        y = -math.sin(3 * t)
        P.append((x * .33, y * .20, z * .33 + .10))
    P = np.array(P)
    objs = []
    # two-ply twist gives the rope look without textures
    T = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    yax = np.array([0, 1, 0.])
    U = np.cross(T, yax)
    U /= np.linalg.norm(U, axis=1, keepdims=True)
    V = np.cross(T, U)
    m2 = paint('#5b3fa8', '#9a78e6', '#d9c8ff', bscale=4)
    for k, m in enumerate((m1, m2)):
        ph = np.linspace(0, 2 * math.pi * 17, 240, endpoint=False) + k * math.pi
        Q = P + .075 * (U * np.cos(ph)[:, None] + V * np.sin(ph)[:, None])
        objs.append(tube(Q, .115, m, 12, closed=True))
    # loose ends dangling with gold tips
    for s in (-1, 1):
        e = catmull([(s * .10, .05, -.45), (s * .22, .0, -.72), (s * .34, 0, -.90), (s * .30, 0, -1.06)], 8)
        objs.append(tube(e, [.10, .09, .09], m1, 12))
        objs.append(tube([(s * .30, 0, -1.02), (s * .28, 0, -1.24)], [.12, .13, .05], m_gold(), 12))
    outline(objs, .030)
    return dict(ink=12)


# ---------------------------------------------------------------- badges

BADGE = {
    'fire': ('#8f2412', '#e8501f', '#ff8a3a', '#ffd97a'),
    'water': ('#174a80', '#2590bf', '#55c8e4', '#dffaff'),
    'nature': ('#1f5530', '#46a03e', '#86cf52', '#eefbb0'),
    'earth': ('#4d3325', '#94694a', '#c39a68', '#fbe6bb'),
    'wind': ('#4a6a94', '#7fa6cb', '#b4d3e8', '#ffffff'),
    'lightning': ('#3c2880', '#6f4fc4', '#a27ff0', '#fff06a'),
}


def symbol(e):
    if e == 'fire':
        p = [(0, -.66), (.36, -.56), (.52, -.24), (.46, .06), (.30, .26), (.24, .10), (.12, .42), (-.06, .74), (-.12, .40),
             (-.34, .12), (-.50, -.20), (-.38, -.54)]
        q = [(.01, -.52), (.18, -.44), (.20, -.24), (.02, .06), (-.17, -.24), (-.16, -.44)]
        return [catmull(p, 8, True)], [catmull(q, 6, True)]
    if e == 'water':
        p = [(0, .76), (.16, .40), (.40, .06), (.50, -.26), (.34, -.58), (0, -.70), (-.34, -.58), (-.50, -.26), (-.40, .06), (-.16, .40)]
        q = [(-.30, -.20), (-.24, -.42), (-.04, -.54), (-.10, -.40), (-.17, -.24)]
        return [catmull(p, 8, True)], [catmull(q, 5, True)]
    if e == 'nature':
        p = [(-.52, -.50), (-.50, .02), (-.22, .42), (.22, .58), (.60, .60), (.60, .20), (.42, -.22), (.02, -.50)]
        q = [(-.66, -.70), (-.56, -.72), (-.10, -.14), (.36, .36), (.32, .38), (-.18, -.08)]
        return [catmull(p, 8, True)], [q]
    if e == 'earth':
        return [[(-.74, -.48), (-.70, -.58), (.70, -.58), (.74, -.48), (.44, .10), (.30, .16), (.14, -.08), (-.10, .58), (-.24, .60)]], \
            [[(-.20, .30), (-.34, -.06), (-.20, -.02), (-.12, -.14), (-.02, .0)][::1]]
    if e == 'lightning':
        return [[(.14, .80), (-.46, -.08), (-.06, -.08), (-.18, -.80), (.48, .18), (.08, .18), (.36, .80)]], []
    return None, None


def element(e):
    d, m_, l, sym = BADGE[e]
    start(2.3, 0)
    disc = [(math.cos(a), math.sin(a)) for a in np.linspace(0, 2 * math.pi, 72, endpoint=False)]
    base = slab(disc, .3, paint(d, m_, l, rim='#fff3cf', rim_amt=.9, bscale=1.2, brush=.10, t1=.42, t2=.80), .16, dome=.16)
    ring = tube([(x * .90, -.18, z * .90) for x, z in disc], .055, paint(mixhex(d, INK, .15), mixhex(d, m_, .4), l, brush=.05), 10, closed=True)
    objs = [base, ring]
    ms = paint(mixhex(sym, m_, .30), sym, '#ffffff', brush=.06, t1=.30, t2=.93, rim_amt=0)
    y = -.52
    sy = []
    if e == 'wind':
        def curl(x0, z0, x1, r, sgn, w):
            pts = [(x, y, z0) for x in np.linspace(x0, x1, 14)]
            for a in np.linspace(0, 1.35 * math.pi, 30)[1:]:
                rr = r * (1 - .28 * a / math.pi / 1.35)
                pts.append((x1 + rr * math.sin(a), y, z0 + sgn * (r - rr * math.cos(a))))
            return tube(pts, [w * .45, w * .85, w, w, w, w * .9, w * .6], ms, 14)
        sy = [curl(-.66, .10, .20, .245, 1, .098), curl(-.50, -.16, .34, .205, -1, .098), curl(-.70, -.40, -.16, .13, -1, .082)]
    else:
        a, b = symbol(e)
        sy = [slab(s, .14, ms, .035, y=y) for s in a]
        for h in b:
            slab(h, .02, flat(mixhex(m_, d, .35) if e != 'fire' else '#e8501f'), .008, y=y - .10)
    outline(objs, .05)
    outline(sy, .058, mixhex(d, INK, .5))
    return dict(ink=20, margin=8)


ITEMS = {'snare': snare, 'snare-shut': snare_shut, 'egg': egg, 'egg-cracked': egg_cracked, 'berry': berry, 'heat': heat,
         'acorn-helm': acorn_helm, 'moon-shard': moon_shard, 'river-bell': river_bell, 'wolf-tooth': wolf_tooth,
         'feather-charm': feather_charm, 'bark-shield': bark_shield, 'amber-eye': amber_eye, 'thief-knot': thief_knot}
for _e in BADGE:
    ITEMS['element-' + _e] = (lambda e=_e: element(e))


def bubble():
    """Built straight from the maths of a sphere: a soap film is all rim and highlight."""
    n = 1024
    x, y = post.grid(n, n)
    u, v = (x - n / 2 + .5) / (n * .465), (y - n / 2 + .5) / (n * .465)
    r = np.hypot(u, v)
    ang = np.arctan2(v, u)
    aa = 1 / (n * .465)
    inside = 1 - post.ss(r, 1 - 2 * aa, 1 + aa)
    # painted film: thin in the middle, dense at the rim, colour drifting round it
    f = post.fbm(n, n, 300, 3, 3, periodic=False)
    hue = np.sin(ang * 1.5 + f * 5 + r * 2) * .5 + .5
    col = (1 - hue)[..., None] * post.hexc('#7fe3ea') + hue[..., None] * post.hexc('#c9b6ff')
    warm = post.ss(-(u * .62 + v * .78), .35, .95)[..., None]
    col = col * (1 - warm * .75) + post.hexc('#fff0b0') * warm * .75
    al = .10 + .20 * post.ss(r, .35, .85) + .42 * post.ss(r + (f - .5) * .08, .80, .97)
    a = post.tint(np.ones((n, n), np.float32), '#ffffff')
    a[..., :3] = col
    a = a * (al * inside)[..., None]
    # inner line drawing: outer ink ring, two brush highlights, a bounce, rune sparks
    ring = np.exp(-((r - .975) / .017) ** 2)
    a = post.over(post.tint(ring * .95, '#e9fffb'), a)
    def arc(rad, wid, a0, a1, col, al):
        nonlocal a
        d = np.angle(np.exp(1j * (ang - math.radians((a0 + a1) / 2))))
        h = math.radians(abs(a1 - a0) / 2)
        t = np.clip(np.abs(d) / h, 0, 1)
        w = wid * np.sqrt(np.clip(1 - t ** 2.4, 0, 1))
        m = 1 - post.ss(np.abs(r - rad), w - .012, w + .006)
        a = post.over(post.tint(m * (t < 1) * al, col), a)
    arc(.80, .075, -152, -108, '#ffffff', .95)
    arc(.80, .060, -100, -90, '#ffffff', .9)
    arc(.86, .040, 22, 66, '#ffe9a8', .75)
    arc(.70, .018, 30, 58, '#ffffff', .5)
    for px, py, s in ((.34, -.48, .13), (-.46, .36, .10), (.50, .06, .075), (.02, .62, .07)):
        d = (np.abs(u - px) ** .55 + np.abs(v - py) ** .55)
        a = post.over(post.tint((1 - post.ss(d, s ** .55 * .92, s ** .55 * 1.05)) * .85, '#fff6cf'), a)
    ink = np.exp(-((r - 1.012) / .010) ** 2)
    a = post.over(a, post.tint(ink * .8, '#2f6f86'))
    return a


def finish(name, p, opt):
    a = post.load(p)
    e = a[..., 3]
    assert max(e[0].max(), e[-1].max(), e[:, 0].max(), e[:, -1].max()) == 0, f'{name} is clipped by the camera'
    if opt.get('bloom'):
        a = post.glow(a, .80, (10, 30), opt['bloom'], wrap=False)
    k = opt.get('ink', 12)
    pad = 60
    a = np.pad(a, ((pad, pad), (pad, pad), (0, 0)))
    al = post.dilate_alpha(post.halve(np.repeat(a[..., 3:], 1, -1))[..., 0], k / 2)
    al = np.kron(al, np.ones((2, 2), np.float32))
    al = post.blur(al, 1.5, False)
    a = post.over(a, post.tint(np.clip(al, 0, 1), INK))
    if opt.get('halo'):
        c, s, amt = opt['halo']
        h = np.clip(post.blur(al, s * .45, False) * 1.5, 0, 1) * amt
        # fade to nothing at the canvas edge so that no square shows
        a = post.over(a, post.tint(h, c))
        m = a[..., 3] > .10
    f = post.fit(a, 256, 8)
    # a touch of local contrast survives small sizes
    b = post.blur(f, 1.2, False)
    f[..., :3] = np.clip(f[..., :3] + (f[..., :3] - b[..., :3]) * .35, 0, f[..., 3:])
    return f


def main():
    names = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    names = names or [*ITEMS, 'bubble']
    done = []
    for n in names:
        if n == 'bubble':
            f = post.fit(bubble(), 256, 8)
        else:
            opt = ITEMS[n]()
            f = finish(n, render('item-' + n), opt)
        post.save_webp(f, os.path.join(OUT, n + '.webp'), 90, limit=58000)
        done.append(f)
    post.save_png(post.sheet(done, min(5, len(done))), os.path.join(TMP, 'items-sheet.png'))


main()
