"""The den: inside a hollow tree, 1300 x 2000. Dim and quiet in the middle.

    run.sh den.py
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forest import *

DW, DH = 1300, 2000
X = lambda px: (px - DW / 2) / 100
Z = lambda py: (DH / 2 - py) / 100


def den():
    reset(DW, DH, 13.0, 0, transparent=False, samples=32, ambient=.20, sun=(35, 40))
    r = random.Random(31)
    b = Batch()
    wall = paint('#1e1614', '#3a281e', '#5d3f28', streak='#140e0d', streak_amt=.75, streak_scale=1.5, streak_stretch=(1.6, 1, .13), bscale=.9, brush=.22,
                 rim='#a86f38', rim_amt=.45)
    lit = paint('#2c1e18', '#5a3c26', '#8f6236', streak='#1e1412', streak_amt=.7, streak_scale=1.6, streak_stretch=(1.6, 1, .13), bscale=1, brush=.22,
                rim='#e0a45a', rim_amt=.8)
    slab([(-7, -11), (7, -11), (7, 11), (-7, 11)], .1, flat('#1c1412'), .01, y=30, res=8)
    # the wall: grain that swells outward like the inside of a barrel, gathered at the top
    for i in range(38):
        u = (i + .5) / 38 * 2 - 1
        pts = []
        for z in np.linspace(-7.2, 10.8, 16):
            k = 1 - .30 * ss(np.float32(z), 4.5, 11.5) - .08 * ss(np.float32(-z), 4, 8)
            pts.append((u * 7.0 * k + .10 * math.sin(z * .9 + i * 1.7), 26 - 9 * u * u, z))
        q = r.uniform(0, 6)
        tube(catmull(pts, 4), [r.uniform(.20, .32) for _ in range(9)], wall, 12, bump=lambda t, a, q=q: 1 + .16 * math.sin(4 * a + t * 30 + q))
    # great ribs left and right, meeting overhead
    for s in (-1, 1):
        for off, rad, y in ((0, .62, 9), (.9, .40, 11)):
            p = [(s * (6.5 - off * .3), y, -10.6), (s * (6.25 - off), y, -5), (s * (6.35 - off), y, 0), (s * (6.0 - off), y, 4.6), (s * (4.3 - off), y, 7.9), (s * (1.5 - off * .4), y, 9.9)]
            q = r.uniform(0, 6)
            o = tube(catmull(p, 14), [rad * 1.5, rad, rad * .9, rad, rad * 1.1, rad * .9], lit, 22, bump=lambda t, a, q=q: 1 + .09 * math.sin(5 * a + t * 9 + q) + .05 * math.sin(9 * a - t * 14))
            o.visible_shadow = False
    # round window, with dusk outside
    wx, wz, wr = 2.55, 6.35, 1.25
    for k, (sc, c) in enumerate(((1.0, '#3f5a80'), (.99, '#46668a'))):
        slab([(wx + wr * sc * math.cos(a), wz + wr * sc * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 48, endpoint=False)], .05, flat(c), .01, y=15.5 - k * .1)
    for k, (f, c) in enumerate(((.42, '#6d739a'), (.16, '#a98aa0'), (-.12, '#d99a86'), (-.40, '#ffc07a'))):
        slab([(wx + wr * .99 * math.cos(a), wz + wr * .99 * min(math.sin(a), f)) for a in np.linspace(0, 2 * math.pi, 60, endpoint=False)], .03, flat(c), .01, y=15.35 - k * .04)
    slab([(wx + wr * math.cos(a), wz + wr * min(math.sin(a), -.58 + .10 * math.sin(a * 9))) for a in np.linspace(0, 2 * math.pi, 60, endpoint=False)], .05, flat('#3f5f66'), .01, y=15.15)
    ball(.36, (wx - .38, 15, wz + .42), (1, .1, 1), flat('#fff0c4'), 30)
    lvd = ('#16323a', '#1f4a48', '#2f6652', '#5f8f56')
    crown(b, (wx + .45, wz - .72), (.42, .26), lvd, r, 15.0, .15, 4, .9)
    crown(b, (wx - .50, wz - .85), (.34, .20), lvd, r, 14.9, .14, 4, .9)
    for k in range(3):
        a = np.linspace(0, 2 * math.pi, 90, endpoint=False)
        rr = wr * 1.06 + .07 * np.sin(5 * a + k * 2.1)
        tube(np.stack([wx + rr * np.cos(a), 14.2 + .12 * np.cos(5 * a + k * 2.1), wz + rr * np.sin(a)], 1), .15, lit, 12, closed=True)
    bar = [(wx - wr, 14.6, wz + .02), (wx, 14.5, wz + .08), (wx + wr, 14.6, wz - .02)]
    tube(catmull(bar, 8), .055, lit, 8)
    tube(catmull([(wx + .05, 14.6, wz - wr), (wx - .02, 14.5, wz), (wx + .04, 14.6, wz + wr)], 8), .055, lit, 8)
    # shelves grown out of the wall, kept to the sides and the top
    lights = []
    def shelf(x0, x1, z, y=8):
        tube(catmull([(x0, y, z - .04), ((x0 + x1) / 2, y - .1, z + .03), (x1, y, z - .02)], 10), [.16, .15, .13], lit, 14, bump=lambda t, a: 1 + .1 * math.sin(3 * a + t * 20))
        for x in (x0 + (x1 - x0) * .2, x0 + (x1 - x0) * .8):
            tube(catmull([(x, y + .3, z - .55), (x + .02, y, z - .25), (x, y - .1, z - .05)], 6), [.05, .08, .07], lit, 8)
    glass = lambda c0, c1: paint(mixhex(c0, '#1c1412', .3), c0, c1, gloss=.9, gloss_size=.94, bscale=2, rim='#fff0c0')
    def jar(x, z, s, c0, c1, y=7.4, light=True):
        o = revolve([(1e-4, 0), (.24, .0), (.30, .06), (.31, .40), (.26, .52), (.19, .56), (.19, .62)], glass(c0, c1), 28)
        place(o, (x, y, z), scale=s)
        c = revolve([(.22, .60), (.23, .70), (.17, .76), (1e-4, .76)], paint('#4a2d1c', '#8a5a33', '#c98f4e'), 24)
        place(c, (x, y, z), scale=s)
        outline([o, c], .03, '#140d0b')
        if light:
            lights.append((x, z + .3 * s, s * .62, c1))
    def book(x, z, h, w, c, tilt=0, y=7.4):
        o = slab([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], .3, paint(mixhex(c, '#1c1412', .5), c, mixhex(c, '#e2c98f', .35), bscale=2), .03, res=16)
        t = slab([(-w / 2 - .005, h * .7), (w / 2 + .005, h * .7), (w / 2 + .005, h * .8), (-w / 2 - .005, h * .8)], .32, flat('#c98f4e'), .01, y=-.02, res=10)
        for q in (o, t):
            place(q, (x, y, z), (0, tilt, 0))
        outline([o], .025, '#140d0b')
    shelf(-5.7, -2.6, 5.9)
    jar(-5.05, 6.04, 1.0, '#b8691a', '#ffd36b')
    for k, (h, w, c, t) in enumerate(((.85, .20, '#6b3a34', 0), (.70, .17, '#3f5f52', 0), (.92, .22, '#4a4570', 0), (.74, .18, '#8a5a33', 14))):
        book(-4.35 + k * .235, 6.05, h, w, c, t)
    jar(-3.10, 6.04, .72, '#2a7f86', '#a6f5e2')
    shelf(-5.9, -3.9, 3.35)
    lights.append(mushroom(-5.25, 3.52, 7.3, .62, r, 0, -5))
    lights.append(mushroom(-4.80, 3.52, 7.2, .42, r, 0, 7))
    ball(.17, (-4.25, 7.2, 3.62), (1, 1, 1.15), paint('#5b3a22', '#a5703c', '#dba65c', gloss=.8), 20)
    shelf(4.1, 5.9, 2.9)
    jar(5.25, 3.04, .9, '#6b48b0', '#d3bcff')
    ball(.2, (4.55, 7.2, 3.24), (1, 1, 1.2), paint('#4f7f74', '#a5b894', '#e0d6ae', spots=('#2f6a5f', 9, .3)), 24)
    # the lamp: a lantern of twigs on a root from the ceiling
    lx, lz = -.75, 6.95
    tube(catmull([(lx + .3, 7, 10.4), (lx - .1, 7, 9.2), (lx + .06, 7, 8.4), (lx, 7, lz + .78)], 10), [.12, .07, .06, .05], lit, 10)
    ball(.40, (lx, 7.1, lz), (1, 1, 1.18), flat('#ffc24a'), 32)
    ball(.25, (lx, 6.6, lz - .04), (1, .3, 1.2), flat('#fff0b0'), 24)
    for k in range(7):
        a = math.pi * k / 6
        p = [(lx + .56 * math.sin(t) * math.cos(a), 6.9 - .5 * math.sin(t) * math.sin(a), lz + .70 * math.cos(t)) for t in np.linspace(.12, math.pi - .12, 14)]
        tube(p, .040, paint('#2a1a10', '#5b3a22', '#c98f4e'), 8)
    for zz, rr in ((.62, .22), (-.62, .22), (0, .57)):
        tube([(lx + rr * math.cos(a), 6.9 + rr * .8 * math.sin(a), lz + zz) for a in np.linspace(0, 2 * math.pi, 40, endpoint=False)], .05, paint('#2a1a10', '#5b3a22', '#c98f4e'), 8, closed=True)
    # herbs and leaves drying overhead
    lh = ('#1f3a2a', '#355a35', '#5f7f42', '#a9a45a')
    for x, z, l in ((-2.15, 8.6, 1.0), (-2.6, 8.4, .8), (.55, 8.9, 1.0), (1.0, 8.75, .8)):
        tube([(x, 8, z + 1.2), (x, 8, z)], .02, flat('#6d4f30'), 6)
        for k in range(12):
            b.leaf((x + r.uniform(-.05, .05), 7.9 - k * .01, z - r.uniform(0, .25) * l), 180 + r.uniform(-34, 34), l * r.uniform(.5, .8), .16, ramp(lh, r.random()))
    # floor
    fl = lambda x: Z(1560) - .12 * (x / 6.5) ** 2 * 3 + .05 * math.sin(x * 1.3)

    def col(x, z, d):
        t = min(d / 4.4, 1)
        c = ramp(('#5a3f28', '#4a3324', '#38271e', '#261b17', '#191312'), t * .98 + .05 * math.sin(x * 1.1 + z * 9 + math.sin(x * 2.7)))
        # planks of old growth rings
        ring = math.sin(math.hypot(x * .62, (z - Z(1700)) * 2.6) * 7.0 + .6 * math.sin(x * 1.3))
        c = c * (1 - .16 * max(0, ring) ** 3)
        q = math.exp(-((x / 3.6) ** 2 + ((z - Z(1700)) / .9) ** 2)) * .28
        return c * (1 - q) + lin('#a87038') * q
    ground(fl, -10.4, 7, col, nz=150)
    # a woven rug and a nest to sleep in
    for k, (rx, c) in enumerate(((3.0, '#5a2f2c'), (2.65, '#8a5a33'), (2.35, '#3f4a44'), (1.75, '#6b3a34'), (1.45, '#94703f'), (.75, '#4a4038'))):
        slab([(rx * math.cos(a) * (1 + .008 * math.sin(a * 40)), Z(1735) + rx * .26 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 90, endpoint=False)], .02, flat(mixhex(c, '#1c1412', .22)), .005, y=6.6 - k * .05, res=40)
    straw = [paint('#4a3018', '#8f6a34', '#d0a456', bscale=3), paint('#3a2414', '#755228', '#b58a45', bscale=3)]
    nx, nz = -4.35, Z(1640)
    ball(1, (nx, 6, nz), (1.5, .8, .42), flat('#5a3f22'), 40)
    for k in range(64):
        a = r.uniform(0, 2 * math.pi)
        R_ = r.uniform(.92, 1.12)
        sp = r.uniform(.4, .8)
        p = [(nx + 1.55 * R_ * math.cos(a + d), 5.2 + 1.2 * math.sin(a + d), nz + .10 + .42 * R_ * math.sin(a + d) + r.uniform(-.12, .16)) for d in (-sp, -sp / 2, 0, sp / 2, sp)]
        tube(catmull(p, 5), [.03, .06, .03], straw[k % 2], 7)
    for k in range(46):
        b.leaf((nx + r.uniform(-1.15, 1.15), 5.0 - k * .004, nz + r.uniform(-.12, .26)), r.uniform(-100, 100), .42, .24, ramp(('#3a3f22', '#5f6a30', '#9a8f42', '#c98f3e'), r.random()))
    # stool toadstools and roots at the right, a dark frill along the bottom
    for x, py, s, k in ((4.55, 1655, 1.35, 1), (5.65, 1625, .85, 1), (3.55, 1640, .55, 1)):
        lights.append((*mushroom(x, Z(py), 5, s, r, k, 3)[:2], s * .55, '#ffb545'))
    for s in (-1, 1):
        for k, (y0, ex, ey, q) in enumerate(((1500, 3.7, 1905, .50), (1690, 2.2, 1985, .42))):
            p = [(s * 6.9, 4.6, Z(y0)), (s * 6.0, 4.3, Z(y0 + (ey - y0) * .50)), (s * (ex + .9), 4.2, Z(y0 + (ey - y0) * .86)), (s * ex, 4.4, Z(ey))]
            o = tube(catmull(p, 10), [q * 1.3, q, q * .6, .05], lit, 16, bump=lambda t, a: 1 + .12 * math.sin(4 * a + t * 9))
            o.visible_shadow = False
    b.done()
    a = post.load(render('den'))
    a[..., 3] = 1
    h, w = a.shape[:2]
    x, y = grid(h, w)
    keep = np.full((h, w), .45, np.float32)
    a = post.strokes(a, ((34, 11), (17, 6), (9, 3.2)), seed=25, jitter=.03, opacity=.85, wrap=False, keep=keep)
    # one warm lamp, one cool window; everything else falls away
    lx_, ly_ = 650 + lx * 100, 1000 - lz * 100
    d = np.hypot((x - lx_) / 1.0, (y - ly_) / 1.15)
    warm = np.exp(-(d / 620) ** 1.6)
    dim = .62 + .82 * warm + .16 * np.exp(-(((x - 650) / 520) ** 2 + ((y - 1720) / 220) ** 2))
    for px, pz, s_, _ in lights:  # things that glow are not in the dark
        dim = np.maximum(dim, 1.15 * np.exp(-((np.hypot(x - 650 - px * 100, y - 1000 + pz * 100 - 20) / (s_ * 95 + 30)) ** 4)))
    tintc = hexc('#8f8fa8') * (1 - warm[..., None]) + hexc('#ffe0b0') * warm[..., None]
    a[..., :3] = np.clip(a[..., :3] * dim[..., None] * (.35 + .72 * tintc), 0, 1)
    a = add_light(a, np.exp(-(d / 210) ** 2) * .42, '#ffb545')
    a = add_light(a, np.exp(-(d / 80) ** 2) * .50, '#ffe28a')
    a = lighted(a, lights, 150, .34)
    wx_, wy_ = 650 + wx * 100, 1000 - wz * 100
    inwin = 1 - ss(np.hypot(x - wx_, y - wy_), wr * 88, wr * 96)
    raw = post.load(os.path.join(TMP, 'den.png'))
    a[..., :3] = a[..., :3] * (1 - .6 * inwin[..., None]) + raw[..., :3] * .6 * inwin[..., None]
    # moonlight slants in from the window, down to the left
    for off, ww, am in ((0, 70, .15), (62, 22, .10), (-66, 26, .10)):
        c0 = wx_ + off - (y - wy_) * .42
        q = (1 - ss(np.abs(x - c0), ww * .5, ww)) * ss(y, wy_ + 40, wy_ + 170) * (1 - ss(y, 1000, 1700))
        a = add_light(a, q * am, '#b9cdf2')
    a = dots(a, 26, 9, '#ffd98a', 250, 1650, 1.5, 3.2, .7)
    a = post.glow(a, .80, (12, 44), .30, wrap=False)
    v = ss(np.hypot((x - 650) / 760, (y - 900) / 1250), .62, 1.15)
    a[..., :3] *= (1 - v * .55)[..., None]
    a[..., 3] = 1
    post.save_webp(a, os.path.join(OUT, 'den.webp'), 92, opaque=True, limit=690000)
    return a


den()
