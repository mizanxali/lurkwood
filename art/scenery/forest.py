"""The four forest layers of the main screen, 1600 x 2000.

    run.sh forest.py [sky far mid near]
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import post
from post import hexc, ss, fbm, grid, add_light, tint, over, blur

OUT = os.path.join(ROOT, 'assets', 'scenes')
WPX, HPX, U = 1600, 2000, 16.0
Zof = lambda py: 10 - py / 100


def stage(**kw):
    reset(WPX, HPX, U, 0, samples=24, **kw)


def grad(h, stops):
    """Vertical colour gradient through (y, hex) stops."""
    y = np.arange(h, dtype=np.float32)
    ys = [s[0] for s in stops]
    c = np.stack([hexc(s[1]) for s in stops])
    return np.stack([np.interp(y, ys, c[:, i]) for i in range(3)], -1)[:, None]


def shafts(h, w, seed, slope=.55, waves=(2, 3, 5, 7, 11), lo=.35, hi=1.4):
    """Slanted light, falling from the upper left, repeating every tile."""
    r = np.random.default_rng(seed)
    x, y = grid(h, w)
    p = (x - slope * y) / w * 2 * np.pi
    s = sum(np.sin(p * k + r.uniform(0, 6.28)) / k ** .35 for k in waves)
    return ss(s, lo, hi + .8)


def dots(a, n, seed, col, y0, y1, s0=2, s1=5, amt=1.0):
    """Fireflies, wrapped at the sides."""
    h, w = a.shape[:2]
    r = np.random.default_rng(seed)
    x, y = grid(h, w)
    m = np.zeros((h, w), np.float32)
    for _ in range(n):
        fx, fy, s = r.uniform(0, w), r.uniform(y0, y1), r.uniform(s0, s1)
        k = int(s * 14)
        ys = slice(max(0, int(fy) - k), min(h, int(fy) + k))
        dx = (x[ys] - fx + w / 2) % w - w / 2
        d2 = dx ** 2 + (y[ys] - fy) ** 2
        m[ys] = np.maximum(m[ys], (np.exp(-d2 / s ** 2) + .30 * np.exp(-d2 / (s * 4.5) ** 2)) * r.uniform(.6, 1))
    m = np.clip(m, 0, 1) * amt
    return over(tint(m, col), a)


def sky():
    h, w = HPX, WPX
    x, y = grid(h, w)
    a = np.ones((h, w, 4), np.float32)
    a[..., :3] = grad(h, [(0, '#16243f'), (240, '#25405f'), (460, '#46668a'), (640, '#8a7f95'), (780, '#d99a86'), (900, '#ffbe78'), (1010, '#ffd692'),
                          (1120, '#d9bf88'), (1400, '#6f9080'), (2000, '#35605a')])
    # painted clouds, lit from below by the last of the sun
    n = fbm(h, w, 190, 11, 5, aspect=2.6)
    n2 = fbm(h, w, 90, 12, 4, aspect=2.4)
    c = ss(n + (n2 - .5) * .35, .50, .66) * ss(y, 60, 300) * (1 - ss(y, 860, 1000))
    up = np.roll(c, -26, 0)
    edge = np.clip(c - up, 0, 1)
    a = over(tint(c * .55, '#5d6488'), a)
    a = add_light(a, edge * .95, '#ffc98a')
    a = add_light(a, c * ss(y, 380, 860) * .40, '#ff9f6a')
    # a low moon in the haze
    mx, my = 1130, 560
    dx = (x - mx + w / 2) % w - w / 2
    d = np.hypot(dx, y - my)
    a = add_light(a, np.exp(-(d / 330) ** 2) * .55, '#ffe2a8')
    a = add_light(a, np.exp(-(d / 150) ** 2) * .55, '#fff0c4')
    disc = 1 - ss(d, 84, 88)
    spots = fbm(h, w, 60, 21, 3)
    a = over(tint(disc, '#fff4d2'), a)
    a = over(tint(disc * ss(spots, .52, .62) * .45, '#f0d79c'), a)
    cut = c * (1 - ss(y, 540, 600) * 0)
    a = over(tint(cut * ss(np.abs(y - my - 46), 40, 0) * .75, '#8f9a92'), a)
    # the last, palest row of trees belongs to the haze
    b = tree_row(5, 26, 1015, .16, seed=3)
    for (tone, m) in b:
        a = over(tint(m * .46 * ss(y, 480, 860), tone), a)
    a = post.strokes(a, ((44, 15), (24, 9), (12, 5)), seed=1, jitter=.028, opacity=.75, keep=disc * .6)
    # stars
    r = np.random.default_rng(4)
    for _ in range(90):
        sx, sy, s = r.uniform(0, w), r.uniform(0, 430) , r.uniform(1.2, 2.8)
        ys = slice(max(0, int(sy) - 12), int(sy) + 12)
        dx = (x[ys] - sx + w / 2) % w - w / 2
        m = np.exp(-(dx ** 2 + (y[ys] - sy) ** 2) / s ** 2) * (1 - c[ys]) * (1 - sy / 520)
        a[ys] = add_light(a[ys], m, '#fff3d0')
    a = post.glow(a, .86, (20, 60), .18)
    a[..., 3] = 1
    post.save_webp(a, os.path.join(OUT, 'forest-sky.webp'), 93, opaque=True, limit=690000)
    return a


def tree_row(rows, n, base, rad, seed):
    """Far trunks as plain painted columns, straight in the picture plane."""
    h, w = HPX, WPX
    x, y = grid(h, w)
    out = []
    r = np.random.default_rng(seed)
    for k in range(2):
        m = np.zeros((h, w), np.float32)
        for i in range(n // 2):
            cx = (i + r.uniform(.1, .9)) * w / (n // 2)
            rr = r.uniform(.6, 1.5) * rad * 100 * (1 + .4 * k)
            sway = r.uniform(-30, 30) * ((y - base) / 1000) + 10 * np.sin(y / r.uniform(90, 170) + r.uniform(0, 6))
            dx = np.abs((x - cx - sway + w / 2) % w - w / 2)
            q = rr * (1 + 1.6 * np.exp((y - base) / 60).clip(0, 1))
            m = np.maximum(m, (1 - ss(dx, q - 1.5, q + 1.5)) * (y < base + 10 + 14 * k))
        out.append((['#c9a584', '#8f9488'][k], m))
    return out


def lighted(a, lights, reach, amt):
    h, w = a.shape[:2]
    x, y = grid(h, w)
    for lx, lz, s, c in lights:
        d = np.hypot((x - lx * 100) % w - w / 2, (y - h / 2 + lz * 100) * 1.1)
        a = add_light(a, np.exp(-(d / (s * reach)) ** 2) * amt, c)
    return a


def sharp_near(lights, k=95, h=HPX, w=WPX):
    """Mask that protects the toadstools from the brushes."""
    x, y = grid(h, w)
    m = np.zeros((h, w), np.float32)
    for lx, lz, s, c in lights:
        d = np.hypot((x - lx * 100) % w - w / 2, y - h / 2 + (lz - s * .15) * 100)
        m = np.maximum(m, 1 - ss(d, s * k * .75, s * k))
    return m


def mottle(a, line, seed, amt=.13):
    """Broken gouache patches on the ground, wider than tall, softer far away."""
    h, w = a.shape[:2]
    x, y = grid(h, w)
    g = ss(y, line, line + 60)
    n = fbm(h, w, 34, seed, 3, aspect=3.4)
    n2 = fbm(h, w, 90, seed + 1, 4, aspect=3.0)
    lo, hi = 1 - ss(n, .36, .42), ss(n * .6 + n2 * .4, .55, .60)
    k = 1 - lo * amt + hi * amt * 1.1
    c = a.copy()
    c[..., :3] = np.clip(a[..., :3] * (1 + (k - 1) * g)[..., None], 0, a[..., 3:])
    # warm light patches, cool dark ones
    c[..., 0] += hi * g * amt * .16 * a[..., 3]
    c[..., 2] += lo * g * amt * .12 * a[..., 3]
    c[..., :3] = np.clip(c[..., :3], 0, c[..., 3:])
    return c


def far():
    stage(ambient=.26)
    r = random.Random(21)
    b = Batch()
    mist = '#8fae94'
    top = lambda x, f=wave(8, ks=(1, 2, 3), amp=.17): Zof(985) + f(x)
    bk = lambda k, z: paint(*k, streak=mixhex(k[0], '#17342a', .3), streak_amt=.5, streak_scale=2.2, streak_stretch=(1.4, 1, .16), bscale=1.3,
                            rim='#ffe2a0', rim_amt=1, grad=(z + 2.4, z - .1, mist, .60))
    # back row: thin and pale, behind the rise of the ground
    m = bk(('#4d7f7f', '#6b9a8c', '#b3b892'), Zof(990))
    lv = ('#3f7675', '#55917f', '#85b387', '#d3d797')
    for i, x in enumerate((-7.5, -6.2, -4.1, -3.55, -1.4, .55, 1.15, 3.3, 5.0, 5.7)):
        z, h = top(x) - .1, r.uniform(6.0, 7.6)
        trunk(x, z, 32 + i * .3, h, r.uniform(.15, .27), m, r, r.uniform(-.06, .06), roots=2, flare=1.8, crook=1.0)
        xt = at(z + h)
        for s in (-1, 1):
            zz = z + h * r.uniform(.6, .8)
            ex, ez = at(zz) + s * r.uniform(.6, 1.1), zz + r.uniform(.4, .8)
            branch([(at(zz), 32 + i * .3, zz), (at(zz) + s * .4, 32, zz + .2), (ex, 32, ez)], .09, .03, m, r)
            crown(b, (ex, ez), (r.uniform(.5, .8), r.uniform(.3, .45)), lv, r, 31 + i * .1, .14, 4, .9)
        crown(b, (xt, z + h), (r.uniform(.9, 1.3), r.uniform(.6, .9)), lv, r, 31 + i * .1, .15, 6, .9)
    # bushes break the skyline
    for i in range(15):
        x = -8 + (i + r.random()) * 16 / 15
        s = r.uniform(.25, .60)
        crown(b, (x, top(x) + s * .25), (s * 1.5, s), ('#3b7068', '#4f8a70', '#83b27a', '#d6dc93'), r, 28 - i * .05, .12, 4, .9)
    # front row: fewer, gnarled, rooted on this side of the rise
    m = bk(('#254f52', '#476f61', '#a08a5c'), Zof(1030))
    lv2 = ('#1f4f50', '#2f6b5c', '#5a9a66', '#c3cf78')
    gl2 = ('#2f6156', '#467c66', '#7ba56e', '#cfc97e')
    feet = [(-5.2, Zof(1026), .36), (-.55, Zof(1022), .30), (2.25, Zof(1030), .46), (6.75, Zof(1025), .40)]
    for i, (x, z, rr) in enumerate(feet):
        ln, h, y = (.05, -.05, .03, -.04)[i], 10.5, 16 - i * .5
        skirt(b, x, z, y - 1.2, rr, gl2, r, .17, 26, .04)
        trunk(x, z, y, h, rr, m, r, ln, roots=6, flare=2.1, rootlen=2.4, crook=1.1)
        for s, f in ((-1, .42), (1, .52), (-1, .68), (1, .74)):
            zz = z + h * f * r.uniform(.94, 1.06)
            ex, ez = at(zz) + s * r.uniform(.9, 1.5), zz + r.uniform(.4, .9)
            branch([(at(zz), y, zz), (at(zz) + s * .5, y - .1, zz + .12), (ex, y - .1, ez)], rr * .42, .05, m, r)
            crown(b, (ex, ez + .1), (r.uniform(.6, .95), r.uniform(.34, .52)), lv2, r, y - 1.2, .19, 5, .9)
    # a roof of leaves closes the top, with gaps for the sky
    lv3 = ('#143c40', '#1f544e', '#3b7a58', '#93b765')
    f = wave(5, ks=(1, 2, 3, 5), amp=.55)
    for i in range(16):
        x = -8 + (i + .5) * 1.0
        crown(b, (x, 9.9 + f(x)), (1.0, .8), lv3, r, 8 - i * .02, .24, 5, .9)
        if i % 3 == 0:
            vine(b, x + r.uniform(-.4, .4), 9.5 + f(x), 9.5 + f(x) - r.uniform(1.2, 2.6), 7, r, '#1f544e', lv3, .15, .12)
    n1, n2 = wave(31, ks=(2, 3, 5, 8), amp=1), wave(32, ks=(3, 4, 7, 11), amp=1)

    def col(x, z, d):
        t = min(d / 2.6, 1)
        band = .22 * n1(x + z * 1.7) + .16 * n2(x - z * 3.1)
        c = ramp(('#b2bf86', '#86ab7c', '#5a8f70', '#3a6f5f', '#28534c', '#1e423e'), .02 + t * .90 + band * .20)
        pool = math.exp(-((z - Zof(1070)) / .42) ** 2) * (.5 + .5 * math.sin(2 * math.pi * 2 * x / 16 + 1.0)) * .30
        c = c * (1 - pool) + lin('#e2d284') * pool
        q = contact(x, z, feet) * .55
        return c * (1 - q) + lin('#1f4a4a') * q
    ground(top, -10.5, 26, col)
    gl = ('#467c66', '#649a70', '#9dbb74', '#e8dd92')
    for i in range(260):
        x = r.uniform(-8, 8)
        tuft(b, x, top(x) - .05, 25.5, r.uniform(.12, .28), 5, gl, r, w=.04)
    for i in range(110):  # sparse, low contrast, off the standing line
        x, z = r.uniform(-8, 8), Zof(r.choice((1012, 1022, 1130, 1160))) + r.uniform(-.1, .1)
        tuft(b, x, z, 12 + z * .1, r.uniform(.12, .24), 5, ('#36695c', '#4b8267', '#73a06a', '#b9c47a'), r, w=.04)
    lights = []
    for x, s, k in ((-4.45, .34, 0), (-4.12, .22, 0), (3.15, .30, 1), (3.45, .20, 1), (6.0, .32, 0), (5.72, .20, 0), (-1.25, .22, 2)):
        lights.append(mushroom(x, Zof(1036), 9.5, s, r, k))
    b.done()
    tile()
    a = post.load(render('forest-far'))
    h, w = a.shape[:2]
    x, y = grid(h, w)
    a = mottle(a, 1010, 61, .10)
    a = post.strokes(a, ((30, 10), (15, 5.5), (8, 3)), seed=3, jitter=.03, opacity=.85, keep=np.maximum(.35, sharp_near(lights)), angle=.05)
    n = fbm(h, w, 260, 6, 5, aspect=3)
    m = np.exp(-((y - 965) / 110) ** 2) * (.25 + .75 * ss(n, .35, .7)) * .50
    a = over(tint(m, '#f2cf9a'), a)
    a = lighted(a, lights, 150, .40)
    s = shafts(h, w, 9, .75, (3, 5, 8, 13), .5, 1.0) * ss(y, 60, 380) * (1 - ss(y, 780, 1120))
    a = over(tint(s * .24, '#ffdf9c'), a)
    a = post.glow(a, .84, (10, 34), .18)
    post.save_webp(a, os.path.join(OUT, 'forest-far.webp'), 80, alpha_q=85, limit=690000)
    return a


def mid():
    stage(ambient=.16, sun=(50, 36))
    r = random.Random(77)
    b = Batch()
    bark = paint('#172629', '#463f36', '#9a6b3c', streak='#101c1d', streak_amt=.7, streak_scale=1.6, streak_stretch=(1.6, 1, .16), bscale=1.1, brush=.22,
                 rim='#ffcf86', rim_amt=1, grad=(Zof(800), Zof(1290), '#28504a', .45), t1=.34, t2=.74, moss=('#1f4a36', '#5f8f3c', 1.5, .60))
    lv = ('#0c2529', '#173f38', '#28603c', '#5f9440', '#c2cc68')
    # the clearing's edge: mid ground starts near 1225, creatures stand on 1350 and 1650
    top = lambda x, f=wave(41, ks=(1, 2, 3), amp=.16): Zof(1225) + f(x)
    lights = []
    feet = [(x, top(x) - .20, rad) for x, rad in ((-6.55, .60), (-2.2, .36), (4.35, .74))]
    gl2 = ('#17403a', '#28594a', '#4f8446', '#b9b65c')
    for i, (x, z, rad) in enumerate(feet):
        lean, ck, y = (.05, -.055, -.03)[i], (1.1, 1.5, .9)[i], 6 - i * .3
        skirt(b, x, z, y - 2.0, rad, gl2, r, .26, 44)
        trunk(x, z, y, 13.6, rad, bark, r, lean, roots=8, flare=2.1, rootlen=2.7, crook=ck)
        path = list(PATH)
        X = lambda q: float(np.interp(q, [p[2] for p in path], [p[0] for p in path]))
        for k, (hh, s) in enumerate(((4.9, 1), (6.1, -1), (7.4, 1), (8.4, -1))):
            zz = z + hh + r.uniform(-.3, .3)
            xx = X(zz)
            ex, ez = xx + s * r.uniform(1.4, 2.3), zz + r.uniform(.5, 1.1)
            branch([(xx, y, zz - .1), (xx + s * .6, y - .2, zz + .02), (xx + s * 1.1, y - .2, zz + .5), (ex, y - .2, ez)], rad * .46, .06, bark, r)
            branch([(xx + s * .8, y - .2, zz + .2), (xx + s * 1.3, y - .2, zz + .1), (xx + s * 1.8, y - .2, zz - .25)], rad * .16, .03, bark, r)
            crown(b, (ex, ez + .1), (r.uniform(.95, 1.3), r.uniform(.5, .75)), lv, r, y - 1.4, .25, 6, .95)
            crown(b, (xx + s * 1.8, zz - .2), (.55, .28), lv, r, y - 1.6, .21, 3, .95)
        if i == 2:
            hollow(X(z + 3.0) + .02, z + 3.0, y - rad * 1.12, .24, .36, r)
        # ivy winding up the trunk
        D = [(X(z + q) + rad * .95 * math.sin(q * 1.5 + i * 2), y - rad * 1.25, z + q) for q in np.linspace(.2, 6.5, 60)]
        for j, p in enumerate(D):
            if math.cos((p[2] - z) * 1.5 + i * 2) > -.35:
                b.leaf((p[0], p[1] - .02, p[2]), r.uniform(-120, 120), .20, .15, ramp(lv, r.uniform(.35, .85)))
    # leafy roof
    f = wave(15, amp=.45)
    for i in range(12):
        x = -8 + (i + .5) * 16 / 12
        crown(b, (x, 10.15 + f(x)), (1.35, .95), lv, r, 3 - i * .02, .34, 5, .9)
    for i in range(10):
        x = -8 + (i + r.random()) * 1.6
        z0 = 9.6 + f(x)
        vine(b, x, z0, z0 - r.uniform(1.0, 3.4), 2.4, r, '#173f38', lv, .22, .18)
    n1, n2, n3 = wave(51, ks=(2, 3, 5), amp=1), wave(52, ks=(3, 5, 8, 13), amp=1), wave(53, ks=(1, 2), amp=1)

    def col(x, z, d):
        t = min(max(((10 - z) * 100 - 1220) / 780, 0), 1)
        band = .20 * n1(x + z * 2.2) + .14 * n2(x - z * 3.7)
        c = ramp(('#6d9450', '#4b8049', '#336646', '#254f40', '#193b36', '#0f2828'), .02 + t ** .95 * .98 + band * .17)
        # dusk light pooling where creatures stand
        for zc, ww, ph, am in ((Zof(1345), .36, .4, .46), (Zof(1640), .48, 2.3, .40)):
            q = math.exp(-((z - zc) / ww) ** 2) * (.5 + .5 * math.sin(2 * math.pi * 2 * x / 16 + ph)) * am * (.85 + .15 * n3(x))
            q = min(max(q, 0), .6)
            c = c * (1 - q) + lin('#c4b45a') * q
        pz = Zof(1500) + .26 * math.sin(2 * math.pi * x / 16 + .6)
        q = math.exp(-(abs(z - pz) / (.17 + .03 * n1(x))) ** 3) * .30
        c = c * (1 - q) + lin('#8a7650') * q
        q = contact(x, z, feet) * .62
        return c * (1 - q) + lin('#0f2a2c') * q
    ground(top, -10.5, 16, col, nz=170)
    gl = ('#1f4a3a', '#336646', '#6d9a48', '#dcd06c')
    for i in range(360):
        x = r.uniform(-8, 8)
        tuft(b, x, top(x) - .08, 15.6, r.uniform(.18, .46), 6, gl, r, w=.055)
    # tufts between the standing lines, taller low down where nobody stands
    for i in range(230):
        x = r.uniform(-8, 8)
        band = r.choice((1252, 1262, 1425, 1555, 1750, 1800, 1850, 1900, 1950))
        z = Zof(band) + r.uniform(-.16, .16)
        t = min(max((band - 1220) / 780, 0), 1)
        g = ('#1f4a3a', '#336646', '#5a8a48', '#a9b45a') if t < .5 else ('#0f2828', '#193b36', '#2a5a44', '#5f8f4a')
        tuft(b, x, z, 1.5 + z * .1, r.uniform(.18, .30) * (1 + max(0, t - .6) * 2.2), 7, g, r, w=.06)
    fl = ('#123834', '#28603c', '#558f42', '#c8cc66')
    for x, s, n in ((-7.75, 1.0, 7), (-5.3, .85, 6), (-3.25, .66, 6), (-1.2, .6, 6), (2.9, .95, 7), (5.75, 1.05, 7), (.75, .5, 5)):
        fern(b, x, top(x) - .22, 2.4, s, n, fl, r)
    for x, s in ((-4.75, .34), (2.35, .36), (6.35, .27), (-.75, .22)):
        rock(x, top(x) - .22, 2.2, s, ('#1b3437', '#46625a', '#a39a72'), r)
    for x, dz, s, k in ((-7.40, -.36, .74, 0), (-6.90, -.46, .46, 0), (-5.00, -.40, .40, 0), (3.30, -.38, .70, 1), (2.90, -.46, .42, 1), (5.25, -.42, .80, 0),
                        (5.72, -.48, .48, 0), (-2.85, -.36, .44, 2), (-1.62, -.38, .56, 2)):
        lights.append(mushroom(x, top(x) + dz, 1.6, s, r, k))
    for i in range(70):
        x = r.uniform(-8, 8)
        z = top(x) - r.uniform(.05, .3) if i % 2 else Zof(r.uniform(1780, 1960))
        c = lin(r.choice(('#ffe9b8', '#ffc98a', '#cdbcf5')))
        for k in range(5):
            b.leaf((x, 1 + z * .1, z), k * 72 + 10, .075, .065, c)
    b.done()
    tile()
    a = post.load(render('forest-mid'))
    h, w = a.shape[:2]
    x, y = grid(h, w)
    a = mottle(a, 1240, 63, .14)
    a = post.strokes(a, ((34, 11), (17, 6), (9, 3.2)), seed=5, jitter=.03, opacity=.85, keep=np.maximum(.45, sharp_near(lights)), angle=.05)
    a = lighted(a, lights, 150, .36)
    n = fbm(h, w, 240, 16, 5, aspect=3)
    m = np.exp(-((y - 1235) / 70) ** 2) * ss(n, .38, .70) * .34
    a = over(tint(m, '#e6cf9c'), a)
    s = shafts(h, w, 14, .75, (2, 3, 5, 8), .45, .8) * ss(y, 0, 350) * (1 - ss(y, 1000, 1600))
    a = over(tint(s * .26, '#ffd98f'), a)
    a = dots(a, 40, 8, '#ffe58a', 500, 1700, 2, 4.2)
    a = post.glow(a, .82, (10, 34), .20)
    post.save_webp(a, os.path.join(OUT, 'forest-mid.webp'), 80, alpha_q=85, limit=690000)
    return a


def near():
    stage(ambient=.12, sun=(60, 45))
    r = random.Random(9)
    b = Batch()
    lv = ('#040d0c', '#081917', '#0e2822', '#173c2e', '#3f7a4a')
    bark = paint('#050d0c', '#0d1f1b', '#1f3a2e', streak='#030807', streak_amt=.7, streak_scale=1.2, streak_stretch=(1.4, 1, .15), rim='#c98f4e', rim_amt=.55)
    for s in (-1, 1):
        # leaning trunk, half out of the picture
        x = s * 8.05
        trunk(x, -9.6, 6, 21, .62, bark, r, -s * -.012, roots=3, flare=1.9)
        for z0, l in ((6.2, 1.9), (2.4, 1.2), (8.6, 3.0)):
            branch([(x, 5.8, z0), (x - s * l * .5, 5.6, z0 + .15), (x - s * l, 5.4, z0 - .25)], .20, .04, bark, r)
            crown(b, (x - s * l * .85, z0 - .1), (.95, .55), lv, r, 4.8, .42, 4, .8)
        for z, w_ in ((9.6, 2.6), (8.2, 1.3), (5.8, .9), (-3.4, .75), (-5.6, 1.15), (-7.6, 1.9)):
            crown(b, (s * (8.2 - w_ * .25), z), (w_, .95), lv, r, 4, .44, 5, .8)
        for k in range(4):
            vine(b, s * (6.0 + k * .5), 9.4, 9.4 - r.uniform(1.6, 4.6), 3.6, r, '#081917', lv, .30, .2)
        for x_, z, L_, n in ((7.5, -9.2, 3.0, 8), (5.9, -9.9, 2.4, 8), (4.2, -10.1, 1.7, 7), (7.9, -6.8, 2.0, 6)):
            fern(b, s * x_, z, 2.5, L_, n, lv, r)
    for i in range(24):
        x = -8 + (i + .5) * 16 / 24 + r.uniform(-.2, .2)
        k = (abs(x) / 8) ** 2
        fern(b, x, -10.25, 2.2, .75 + 1.0 * k, 5, lv, r)
    for i in range(120):
        x = r.uniform(-8, 8)
        k = (abs(x) / 8) ** 2
        tuft(b, x, -10.1, 1.8, .55 + .9 * k, 6, ('#040d0c', '#081917', '#12302a', '#2f6e3b'), r, w=.10)
    b.done()
    a = post.load(render('forest-near'))
    h, w = a.shape[:2]
    x, y = grid(h, w)
    a = post.strokes(a, ((36, 11), (18, 6)), seed=7, jitter=.05, opacity=.85, wrap=False, keep=np.full((h, w), .55, np.float32))
    # close to the lens: a little out of focus
    a = blur(a, 2.2, False)
    a[..., :3] = np.minimum(a[..., :3] * 1.0, a[..., 3:])
    post.save_webp(a, os.path.join(OUT, 'forest-near.webp'), 80, alpha_q=80, limit=690000)
    return a


ALL = {'sky': sky, 'far': far, 'mid': mid, 'near': near}
if __name__ == '__main__':
    names = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n in names or ALL:
        a = ALL[n]()
        np.save(os.path.join(TMP, f'forest-{n}.npy'), a.astype(np.float16))
    st = None
    for n in ('sky', 'far', 'mid', 'near'):
        p = os.path.join(TMP, f'forest-{n}.npy')
        if os.path.exists(p):
            q = np.load(p).astype(np.float32)
            st = q if st is None else over(q, st)
    post.save_png(st, os.path.join(TMP, 'forest-stack.png'), opaque=True)
