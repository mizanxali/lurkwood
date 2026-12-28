"""The battle arena, 1300 x 1600. Feet stand at y = 1000, x = 351 and 949.

    run.sh battle.py
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forest import *

BW, BH = 1300, 1600
X = lambda px: (px - BW / 2) / 100
Z = lambda py: (BH / 2 - py) / 100


def battle():
    reset(BW, BH, 13.0, 0, samples=32, ambient=.18, sun=(50, 38))
    r = random.Random(12)
    b = Batch()
    lights = []
    top = lambda x: Z(872) + .10 * math.sin(x * .9 + 1) - .035 * (x / 6.5) ** 2 + .05 * math.sin(x * 2.3)
    # hazy trees behind
    def bk(k, z): return paint(*k, streak=mixhex(k[0], '#17342a', .3), streak_amt=.5, streak_scale=2.2, streak_stretch=(1.4, 1, .16), bscale=1.3,
                               rim='#ffe2a0', rim_amt=1, grad=(z + 2.6, z - .1, '#c9b48a', .55))
    m = bk(('#46706f', '#64907f', '#b9b58a'), Z(880))
    lv = ('#33605f', '#47806a', '#7fae7a', '#d6d38f')
    for i, x in enumerate((-5.9, -4.6, -3.3, -1.9, 1.75, 3.0, 4.4, 5.6)):
        z = top(x) - .05
        h = r.uniform(6.0, 7.4)
        trunk(x, z, 32 + i * .3, h, r.uniform(.15, .26), m, r, -.03 * (1 if x > 0 else -1), roots=2, flare=1.8, crook=.8)
        for s in (-1, 1):
            zz = z + h * r.uniform(.62, .8)
            crown(b, (at(zz) + s * r.uniform(.5, .9), zz + .4), (r.uniform(.6, .9), r.uniform(.35, .5)), lv, r, 31 + i * .1, .15, 4, .9)
        crown(b, (at(z + h), z + h), (1.3, .8), lv, r, 31 + i * .1, .17, 6, .9)
    for i in range(16):
        x = -7 + i * .93 + r.uniform(-.2, .2)
        s = r.uniform(.22, .42) * (1 + .5 * abs(x) / 6)
        crown(b, (x, top(x) + s * .2), (s * 1.5, s), ('#2f5f58', '#43795f', '#7aa568', '#d9cf84'), r, 28 - i * .05, .13, 4, .9)
    # ground: a trodden ring of short grass, two pools of light, quiet dark below
    n1, n2 = wave(71, ks=(2, 3, 5), amp=1), wave(72, ks=(3, 5, 8, 13), amp=1)
    feet = [(-5.55, Z(955), .62), (5.65, Z(950), .66)]

    def col(x, z, d):
        py = BH / 2 - z * 100
        t = min(max((py - 870) / 730, 0), 1)
        band = .16 * n1(x + z * 2) + .12 * n2(x - z * 3.5)
        c = ramp(('#8fa85c', '#6d9450', '#467a4a', '#2c5c42', '#1b3f38', '#132f2e', '#102829'), min(t * 1.75, 1) * .98 + band * .14 * (1 - t))
        for px in (351, 949):
            q = math.exp(-(((x - X(px)) / 2.0) ** 2 + ((z - Z(1003)) / .52) ** 2) ** 1.4) * .72
            c = c * (1 - q) + lin('#c9c069') * q
        q = math.exp(-(((x) / 5.0) ** 2 + ((z - Z(1000)) / .85) ** 2) ** 2) * .22
        c = c * (1 - q) + lin('#a58a55') * q
        q = contact(x, z, feet, 100) * .6
        return c * (1 - q) + lin('#0f2a2c') * q
    ground(top, Z(1640), 26, col, nz=170)
    gl = ('#2c5c42', '#467a4a', '#83a052', '#e4d274')
    for i in range(260):
        x = r.uniform(-8, 8)
        tuft(b, x, top(x) - .05, 25.5, r.uniform(.14, .34), 6, gl, r, w=.05)
    # framing trees
    bark = paint('#172629', '#463f36', '#9a6b3c', streak='#101c1d', streak_amt=.7, streak_scale=1.6, streak_stretch=(1.6, 1, .16), bscale=1.1, brush=.22,
                 rim='#ffcf86', rim_amt=1, grad=(Z(560), Z(1010), '#28504a', .40), t1=.34, t2=.74, moss=('#1f4a36', '#5f8f3c', 1.5, .60))
    lv2 = ('#0c2529', '#173f38', '#28603c', '#5f9440', '#c2cc68')
    for i, (x, z, rad) in enumerate(feet):
        s = 1 if i == 0 else -1
        y = 10 - i
        skirt(b, x, z, y - 2.0, rad, ('#17403a', '#28594a', '#4f8446', '#b9b65c'), r, .26, 44)
        trunk(x - s * .15, z, y, 11, rad, bark, r, -s * .045, roots=8, flare=2.0, rootlen=2.4, crook=.8)
        path = list(PATH)
        XX = lambda q: float(np.interp(q, [p[2] for p in path], [p[0] for p in path]))
        for hh, l in ((4.3, 1.7), (6.0, 2.6)):
            zz = z + hh
            xx = XX(zz)
            branch([(xx, y, zz - .1), (xx + s * l * .3, y - .2, zz + .05), (xx + s * l * .6, y - .2, zz + .5), (xx + s * l, y - .2, zz + .7)], rad * .42, .06, bark, r)
            crown(b, (xx + s * l * .9, zz + .8), (1.15, .6), lv2, r, y - 1.4, .25, 6, .95)
        if i == 1:
            hollow(XX(z + 2.6) - .05, z + 2.6, y - rad * 1.12, .22, .33, r)
        for j, q in enumerate(np.linspace(.3, 6, 46)):
            if math.cos(q * 1.5 + i * 2) > -.3:
                b.leaf((XX(z + q) + rad * .9 * math.sin(q * 1.5 + i * 2), y - rad * 1.25, z + q), r.uniform(-120, 120), .2, .15, ramp(lv2, r.uniform(.35, .85)))
    # leaves close the top: dark and even, a panel sits here
    lvt = ('#0b2024', '#12322f', '#1d4a38', '#2f6a40')
    for i in range(11):
        x = -6.6 + i * 1.32
        crown(b, (x, 7.75 - .25 * math.cos(x * .5) + .10 * (x / 6.5) ** 2), (1.35, 1.0), lvt, r, 3 - i * .02, .34, 5, .9)
    for x in (-3.6, -2.7, 2.4, 3.7):
        vine(b, x, 7.0, 7.0 - r.uniform(1.2, 2.2), 2.4, r, '#173f38', lv2, .2, .15)
    # old stones and toadstools mark the ring, never between the fighters' feet
    for x, py, s in ((-4.05, 905, .30), (-3.55, 898, .19), (3.95, 903, .32), (4.45, 912, .20), (.35, 892, .17), (-.25, 890, .12)):
        rock(x, Z(py), 9 if abs(x) > 1 else 20, s, ('#1b3437', '#54685f', '#b5a67a'), r)
    for x, py, s, k in ((-4.55, 935, .50, 0), (-4.2, 945, .32, 0), (4.60, 935, .52, 1), (4.95, 950, .34, 1), (-.02, 886, .22, 2), (-1.55, 890, .20, 0), (1.5, 888, .2, 0)):
        lights.append(mushroom(x, Z(py), 6 if abs(x) > 2 else 19, s, r, k))
    fl = ('#123834', '#28603c', '#558f42', '#c8cc66')
    for x, py, s in ((-5.9, 1010, .95), (-4.75, 975, .62), (6.0, 1010, .95), (4.85, 975, .6)):
        fern(b, x, Z(py), 5.5, s, 7, fl, r)
    for i in range(46):
        x = r.uniform(-6.5, 6.5)
        py = r.choice((925, 1075, 1090))
        if min(abs(x - X(351)), abs(x - X(949))) < 1.25:
            continue
        tuft(b, x, Z(py + r.uniform(-12, 12)), 4, r.uniform(.14, .24), 6, ('#28594a', '#3f7248', '#6d934c', '#bfb95e'), r, w=.05)
    b.done()
    a = post.load(render('battle'))
    h, w = a.shape[:2]
    x, y = grid(h, w)
    # sky behind
    g = np.ones((h, w, 4), np.float32)
    g[..., :3] = grad(h, [(0, '#1c2f4a'), (260, '#4a628a'), (430, '#8a7f95'), (580, '#cf8f86'), (740, '#eda673'), (880, '#f7c583'), (1600, '#35605a')])
    n = fbm(h, w, 150, 5, 5, aspect=2.8, periodic=False)
    g = over(tint(ss(n, .52, .66) * .45 * (1 - ss(y, 640, 820)), '#c98f94'), g)
    g = add_light(g, np.exp(-(((x - 640) / 420) ** 2 + ((y - 760) / 260) ** 2)) * .34, '#ffe2a0')
    # two more rows of trunks lost in the haze
    rr = np.random.default_rng(6)
    for k, (tone, nn, am, wd) in enumerate((('#b98f86', 15, .55, 15), ('#7f8f8c', 9, .62, 24))):
        m = np.zeros((h, w), np.float32)
        for i in range(nn):
            cx, q, sw = (i + rr.uniform(.1, .9)) * w / nn, wd * rr.uniform(.6, 1.4), rr.uniform(-40, 40)
            dx = np.abs(x - cx - sw * (y - 880) / 700 - 9 * np.sin(y / rr.uniform(80, 150) + i))
            qq = q * (1 + 1.4 * np.exp(np.clip((y - 880) / 70, -20, 0)))
            m = np.maximum(m, 1 - ss(dx, qq - 1.5, qq + 1.5))
            # a few boughs each
            for f in (430, 540, 610):
                by = f + rr.uniform(-50, 50)
                sd = rr.choice((-1, 1))
                u = (x - cx - sw * (by - 880) / 700) * sd
                m = np.maximum(m, (1 - ss(np.abs(y - by + u * .55), q * .22, q * .22 + 2)) * (u > 0) * (u < q * 5))
        c = fbm(h, w, 90, 40 + k, 4, aspect=1.6, periodic=False)
        m = np.maximum(m, ss(c + (300 - y) / 420, .50, .54))
        g = over(tint(m * am * (y < 890), tone), g)
    a = mottle(a, 890, 81, .12)
    a = over(a, g)
    a = post.strokes(a, ((34, 11), (17, 6), (9, 3.2)), seed=15, jitter=.028, opacity=.85, wrap=False, keep=np.maximum(.42, sharp_near(lights, 95, h, w)), angle=.05)
    # haze between the backdrop and the ring
    m = np.exp(-((y - 868) / 70) ** 2) * (.35 + .65 * ss(fbm(h, w, 230, 8, 4, aspect=3, periodic=False), .35, .7)) * .46
    a = over(tint(m * np.exp(-((x - 650) / 520) ** 4), '#f6d79c'), a)
    a = lighted(a, lights, 150, .38)
    # two shafts fall on the two spots
    for px in (351, 949):
        for off, ww, am in ((0, 150, .20), (30, 70, .12), (-190, 40, .12)):
            c0 = px + off + (1000 - y) * -.42
            hw = ww * (.62 + .38 * y / 1000)
            q = (1 - ss(np.abs(x - c0), hw * .45, hw)) * ss(y, 120, 420) * (1 - ss(y, 850, 1040))
            a = add_light(a, q * am, '#ffe2a0')
    a = dots(a, 30, 5, '#ffe58a', 380, 1080, 2, 4)
    a = post.glow(a, .84, (10, 34), .20, wrap=False)
    # calm where the panels go
    q = 1 - ss(y, 150, 380)
    a = a * (1 - .65 * q[..., None]) + blur(a, 9, False) * .65 * q[..., None]
    a[..., :3] = a[..., :3] * (1 - q[..., None] * .45) + hexc('#0f2326') * q[..., None] * .30
    a[..., 3] = 1
    post.save_webp(a, os.path.join(OUT, 'battle.webp'), 92, opaque=True, limit=690000)
    return a


battle()
