"""Panel, buttons, logo and app icon.

    run.sh ui.py [panel button button-gold logo icon]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import post

OUT = os.path.join(ROOT, 'assets', 'ui')
FONT = '/System/Library/Fonts/Supplemental/Luminari.ttf'


def rrect(w, h, r, n=10, cx=0, cz=0):
    out = []
    for sx, sz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for a in np.linspace(math.radians(a0), math.radians(a0 + 90), n):
            out.append((cx + sx * (w / 2 - r) + r * math.cos(a), cz + sz * (h / 2 - r) + r * math.sin(a)))
    return out


def vleaf(L, W, loc, rot, mat=None, bend=.15):
    m = mat or paint('#2f6e3b', '#6fbf4a', '#c9e265', bscale=3)
    a = leaf(L, W, m, bend=bend)
    v = tube([(0, -bend * L * math.sin(t * math.pi * .55) ** 2 - .012, t * L) for t in np.linspace(0, .86, 10)],
             [.022 * L + .006, .004], flat('#2f6e3b'), 6)
    group([a, v], loc, rot)
    return a


WOOD = lambda: paint('#4a2d1c', '#8a5a33', '#c98f4e', streak='#5b3a22', streak_amt=.7, streak_scale=5, bscale=2.5, streak_stretch=(.12, 1, 1))
WOODV = lambda: paint('#4a2d1c', '#8a5a33', '#c98f4e', streak='#5b3a22', streak_amt=.7, streak_scale=5, bscale=2.5, streak_stretch=(1, 1, .12))
GOLD = lambda: paint('#a5591a', '#f0a432', '#ffe08a', gloss=.9, gloss_size=.95)


def nine(a, cx, cy, fade=14):
    """Make everything between the corners exactly constant along the stretch
    direction, so that no stretch can smear or show a seam."""
    H, W = a.shape[:2]
    a = a.copy()
    for ax, n, c in ((1, W, cx), (0, H, cy)):
        b = np.moveaxis(a, ax, 0)
        prof = b[c:n - c].mean(0)
        b[c:n - c] = prof
        for i in range(fade):
            t = post.ss(np.float32(i + 1), 0, fade + 1)
            k = c - fade + i
            b[k] = b[k] * (1 - t) + prof * t
            b[n - 1 - k] = b[n - 1 - k] * (1 - t) + prof * t
    return a


def inked(p, w, h, r):
    """Load a 4x render, add the outer outline, scale to size with a safe edge."""
    a = post.load(p)
    a = post.halve(a)
    al = post.dilate_alpha(a[..., 3], r)
    a = post.over(a, post.tint(post.blur(al, .8, False), INK))
    return post.resize(a, w, h)


def panel():
    reset(1536, 1536, 3.84, 0)
    S = 3.84 - .15
    objs = []
    parch = flat('#f4e6c1')
    slab(rrect(S - .5, S - .5, .2), .04, parch, .01, y=.10, res=30)
    # frame: a dark moulding, a rounded main rail, a pale inner lip
    fr = slab(rrect(S, S, .34), .34, WOOD(), .12, holes=[rrect(S - .72, S - .72, .16)], res=56)
    lip = slab(rrect(S - .60, S - .60, .20), .2, paint('#5b3a22', '#a8743f', '#e2b26c', bscale=2), .05, y=-.06,
               holes=[rrect(S - .80, S - .80, .13)], res=56)
    objs += [fr, lip]
    # carved groove round the rail
    g = [(x, -.185, z) for x, z in rrect(S - .26, S - .26, .24, 12)]
    P = np.array(g)
    tube(P, .016, flat('#4a2d1c'), 6, closed=True)
    # corners: carved bosses held by vines, all inside 96 px
    c = S / 2 - .30
    for sx, sz in ((-1, 1), (1, 1), (-1, -1), (1, -1)):
        boss = revolve([(1e-4, .20), (.10, .19), (.18, .13), (.21, .05), (.29, .03), (.31, -.04), (.30, -.1)],
                       paint('#5b3a22', '#a8743f', '#e2b26c', bscale=3), 40)
        boss.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
        place(boss, (sx * c, -.2, sz * c))
        gem = ball(.12, (sx * c, -.40, sz * c), (1, .6, 1), paint('#a5591a', '#ff9d1f', '#ffd36b', gloss=1, gloss_size=.93), 28)
        objs += [boss, gem]
        for r, L in (((0, 90 if sx < 0 else -90, 0), .40), ((0, 180 if sz > 0 else 0, 0), .40)):
            for q, k in ((-16, 1), (18, .72)):
                objs.append(vleaf(L * k, L * .46 * k, (sx * (c - .16 * (abs(r[1]) == 90)) , -.30, sz * (c - .16 * (abs(r[1]) != 90))), (0, r[1] + q, 0)))
    outline(objs, .022)
    a = inked(render('panel'), 384, 384, 5)
    # ageing where the parchment meets the frame
    x, y = post.grid(384, 384)
    d = np.minimum(np.minimum(x, 383 - x), np.minimum(y, 383 - y))
    lum = a[..., :3].mean(-1)
    paper = post.ss(a[..., 0], .80, .86) * post.ss(d, 36, 42)
    sh = (1 - post.ss(d, 36, 74)) * .42 + (1 - post.ss(np.minimum(x, y), 38, 52)) * .30
    a[..., :3] *= 1 - (paper * sh)[..., None] * (1 - post.hexc('#b98a4a'))
    a = nine(a, 96, 96)
    post.save_webp(a, os.path.join(OUT, 'panel.webp'), 92)
    return a


def button_base(gold):
    reset(1536, 576, 3.84, 0)
    W, H = 3.84 - .15, 1.44 - .15
    objs = []
    if gold:
        lo = paint('#7a3d10', '#a5591a', '#c9761f', bscale=2)
        top = paint('#e08a1c', '#ffb52e', '#ffd36b', bscale=1.2, brush=.10, rim='#fff6c8', rim_amt=.9, t1=.28, t2=.93)
        line = '#fff0b0'
        dk = '#b8691a'
    else:
        lo = paint('#33201a', '#5b3a22', '#6d4a2c', bscale=2)
        # no grain: it averages to another tone between the corners and shows as a box
        top = paint('#5b3a22', '#96623a', '#c98f4e', bscale=2, brush=.03, t2=.95, rim_amt=.7)
        line = '#dba65c'
        dk = '#4a2d1c'
    # the lower slab shows as a lip, so the button looks pressable
    objs.append(slab(rrect(W, H - .10, .42, cz=-.05), .2, lo, .08, y=.12, res=64))
    objs.append(slab(rrect(W, H - .16, .42, cz=.08), .3, top, .12, y=-.1, res=64, dome=.03, reach=.08))
    for off, c, w in ((0, dk, .020), (-.022, line, .010)):
        tube([(x, -.30 - (.01 if w < .015 else 0), z + off) for x, z in rrect(W - .30, H - .46, .28, 12, 0, .08)], w, flat(c), 6, closed=True)
    # pegs and a leaf in the corners, inside 56 px
    for sx in (-1, 1):
        for sz in (-1, 1):
            objs.append(ball(.065, (sx * (W / 2 - .30), -.32, .08 + sz * (H / 2 - .315)), (1, .7, 1),
                             GOLD() if not gold else paint('#8a3f12', '#d97a1a', '#fff0b0', gloss=1), 18))
    if not gold:
        objs.append(vleaf(.34, .20, (-W / 2 + .13, -.4, H / 2 - .30), (0, 52, 0)))
        objs.append(vleaf(.26, .16, (-W / 2 + .13, -.42, H / 2 - .28), (0, 112, 0)))
    outline(objs, .022)
    n = 'button-gold' if gold else 'button'
    a = nine(inked(render(n), 384, 144, 5), 56, 56, 8)
    post.save_webp(a, os.path.join(OUT, n + '.webp'), 92)
    return a


def logo():
    W, H = 2000, 840
    reset(W, H, 10.0, 0, center=(0, -.45), samples=48)
    rng = random.Random(8)
    face = paint('#7a4a26', '#cb8f4f', '#f2c885', streak='#a06a3a', streak_amt=.6, streak_scale=2.6, streak_stretch=(1.6, 1, .16),
                 bscale=1.6, brush=.12, rim='#fff0c0', rim_amt=.9, t2=.80, w=.05)
    objs = []
    word = 'LURKWOOD'
    tilt = [-7, 4, -4, 6, -3, 0, 5, -6]
    size = [1.16, .98, 1.02, 1.04, 1.02, 1.16, 1.0, 1.14]
    x = 0
    laid = []
    for i, ch in enumerate(word):
        o, holes = glyph(ch, FONT, 2.3, .092 if ch != 'O' else .080)
        o = np.array(o)
        lo, hi = o.min(0), o.max(0)
        k = np.array([.80 if ch != 'O' else .92, 1.52]) * size[i]
        cz = 0 if ch not in 'RK' else 0
        f = lambda l: (np.array(l) - [lo[0], cz]) * k
        w = (hi[0] - lo[0]) * k[0]
        laid.append((f(o), [f(h) for h in holes], x, w))
        x += w + (.02 if ch not in 'KR' else -.24)
        if ch == 'L':
            x -= .12
    tot = x
    s = 8.75 / tot
    eye_at = None
    box = []
    for i, (o, holes, px, w) in enumerate(laid):
        c = np.array([w / 2, 1.12])
        t = math.radians(tilt[i])
        M = np.array([[math.cos(t), math.sin(t)], [-math.sin(t), math.cos(t)]])
        u = (px + w / 2) / tot * 2 - 1
        dz = -.42 * u * u + .16 + (.10 if i % 2 else -.04)
        pos = np.array([(px + w / 2 - tot / 2) * s, dz])
        tr = lambda l: ((np.array(l) - c) @ M.T) * s + pos
        front = i % 2 * .16
        b = slab(tr(o), .5, face, .13, y=-front, holes=[tr(h) for h in holes], res=40, dome=.07, reach=.10)
        objs.append(b)
        q = tr(o)
        box.append((q[:, 0].min(), q[:, 0].max(), q[:, 1].min(), q[:, 1].max()))
        if word[i] == 'O' and eye_at is None:
            eye_at = (tr(holes[0]).mean(0), np.ptp(tr(holes[0]), axis=0), tr(holes[0]), front)
    # the hollow O with someone in it
    c, sz, hole, fr = eye_at
    slab((hole - c) * 1.12 + c, .05, flat('#120a08'), .01, y=.12)
    slab((hole - c) * .80 + c - [0, .05], .05, flat('#24130c'), .01, y=.08)
    eyes((c[0], -.02, c[1] + .05), sz[0] * .215, sly=.40, gap=.22)
    letters = list(objs)
    # crooked branch behind the word, holding it up
    br = paint('#3a2a20', '#5d4a38', '#86705a', streak='#2f2018', streak_amt=.7, streak_scale=3, streak_stretch=(.15, 1, 1), bscale=3)
    wood = []
    base = [(bx[0] + bx[1]) / 2 for bx in box]
    low = np.mean([bx[2] for bx in box]) + .16
    B = lambda x: low - .012 * x * x + .05 * math.sin(x * 1.7)
    wood.append(tube(catmull([(x, .5, B(x)) for x in np.linspace(-4.72, 4.72, 9)], 12), [.05, .15, .17, .18, .17, .14, .04], br, 14,
                     bump=lambda t, a: 1 + .12 * math.sin(3 * a + t * 30)))
    for x0, dx, dz in ((-3.3, -.75, -.36), (2.5, .9, -.42), (-.8, -.7, -.36)):
        p = [(x0, .5, B(x0)), (x0 + dx * .5, .45, B(x0) + dz * .7), (x0 + dx, .4, B(x0) + dz)]
        wood.append(tube(catmull(p, 8), [.10, .06, .015], br, 10))
    objs += wood
    # leaves in clusters, vines over the letters
    lm = [paint('#2f6e3b', '#6fbf4a', '#c9e265', bscale=3), paint('#23513d', '#4f9a46', '#9fd055', bscale=3), paint('#8a3f12', '#f08a24', '#ffc95a', bscale=3)]
    def cluster(x, z, y, n, spread, L, start_=0):
        for i in range(n):
            a = start_ + spread * (i / max(1, n - 1) - .5)
            l = L * rng.uniform(.8, 1.15)
            objs.append(vleaf(l, l * .56, (x, y - .02 * i, z), (0, a, 0), lm[2 if rng.random() < .14 else i % 2], bend=.22))
    # every cluster grows out of a letter's shoulder or off the branch
    L_, O_, D_ = box[0], box[5], box[7]
    cluster(L_[0] + .20, L_[3] - .10, -.5, 5, 190, .56, -35)
    cluster(D_[1] - .10, D_[3] - .22, -.5, 4, 150, .48, 62)
    cluster(O_[0] + .30, O_[3] - .16, -.55, 3, 120, .44, -40)
    cluster(-4.35, B(-4.35) - .05, -.1, 4, 150, .44, -115)
    cluster(4.38, B(4.38) - .05, -.1, 4, 150, .44, 115)
    cluster(-1.5, B(-1.5) - .30, -.1, 3, 120, .40, -140)
    vine = paint('#2b4a2a', '#4f8a3a', '#a9c455', bscale=4)
    # one vine winds down the outside of the D, clear of the letter shapes
    x0, z0 = D_[1], D_[3]
    p = [(x0 - .3, -.5, z0 - .15), (x0 + .06, -.55, z0 - .5), (x0 - .06, -.6, z0 - .95), (x0 + .14, -.55, z0 - 1.35), (x0 + .02, -.5, z0 - 1.75)]
    objs.append(tube(catmull(p, 10), [.055, .05, .045, .02], vine, 10))
    for q in p[1:4]:
        objs.append(vleaf(.28, .17, (q[0], -.62, q[2]), (0, 70, 0), lm[0]))
    # mushrooms on the branch
    for mx, mz, s_ in ((box[0][1] + .02, B(-3.2) + .06, .95), (box[6][1] + .02, B(3) + .06, .95)):
        objs.append(tube([(mx, .1, mz - .05), (mx + .02, .1, mz + .22 * s_)], [.07 * s_, .055 * s_], paint('#b9a27a', '#efe0bb', '#fffaea'), 10))
        cap = revolve([(1e-4, .20), (.12, .18), (.22, .09), (.26, -.02), (.18, -.03), (1e-4, .0)], paint('#1f7f86', '#4fd0c4', '#c4fff0', glow='#eafff6', glow_amt=.3, bscale=3), 28)
        objs.append(place(cap, (mx + .02, .1, mz + .22 * s_), (0, 6, 0), s_))
    outline(letters, .05)
    outline([o for o in objs if o not in letters], .03)
    a = post.load(render('logo'))
    assert max(a[:, 0, 3].max(), a[:, -1, 3].max(), a[0, :, 3].max(), a[-1, :, 3].max()) == 0, 'logo is clipped'
    a = post.glow(a, .90, (8, 26), .10, wrap=False)
    # the light of the eyes spills on the inside of the O
    al = post.dilate_alpha(post.halve(a)[..., 3], 5)
    al = post.blur(np.kron(al, np.ones((2, 2), np.float32)), 1.2, False)
    x, y = post.grid(H, W)
    ex, ey = W / 2 + c[0] * 200, H / 2 - (c[1] + .45) * 200
    g = np.exp(-(((x - ex) / 95) ** 2 + ((y - ey) / 95) ** 2))
    a = post.over(a, post.tint(np.clip(al, 0, 1), INK))
    a = post.add_light(a, g * .22, '#ff9d1f')
    a = post.resize(a, 1000, 420)
    post.save_webp(a, os.path.join(OUT, 'logo.webp'), 92)
    return a


def icon():
    reset(1024, 1024, 10.24, 0, transparent=False, samples=48, sun=(30, 48))
    rng = random.Random(5)
    bark = paint('#10231f', '#2c3a2c', '#5a5334', streak='#0b1714', streak_amt=.8, streak_scale=1.0, streak_stretch=(1.5, 1, .14), bscale=.6, brush=.2,
                 rim='#c98f4e', rim_amt=.35)
    ball(1, (0, 9, 0), (9, 2, 9), bark, 64)
    # vertical bark ridges flowing round the hollow
    for i in range(34):
        x0 = -6.2 + i * .375 + rng.uniform(-.1, .1)
        pts = []
        for z in np.linspace(-6, 6, 16):
            d = math.exp(-(z / 3.4) ** 2)
            sgn = 1 if x0 > 0 else -1
            x = x0 + sgn * d * 2.9 * math.exp(-abs(x0) / 2.7) * 1.15 + .12 * math.sin(z * 1.3 + i)
            pts.append((x, 5.4 + rng.uniform(-.3, .3), z))
        tube(catmull(pts, 4), [rng.uniform(.24, .40) for _ in range(8)], bark, 12, bump=lambda t, a: 1 + .16 * math.sin(4 * a + t * 40))
    # the hollow: rings of dark, darker inside
    hol = lambda s, dz=0: [(x * s, z * s + dz) for x, z in catmull([(0, 3.05), (1.7, 2.6), (2.95, 1.2), (3.15, -.6), (2.3, -2.3), (0, -2.95), (-2.3, -2.4), (-3.2, -.7), (-2.9, 1.3), (-1.6, 2.7)], 10, True)]
    for k, (s, c) in enumerate(((1.0, '#1b2a20'), (.93, '#101c18'), (.84, '#0a1311'), (.70, '#060c0b'))):
        slab(hol(s, -.05 * k), .05, flat(c), .01, y=4.6 - k * .1)
    # knotted lip round it
    lipm = paint('#33251a', '#7a5230', '#d09a56', streak='#2a1a10', streak_amt=.7, streak_scale=2, streak_stretch=(1, 1, 1), bscale=.9, brush=.2, rim='#ffe2a0', rim_amt=.9)
    objs = []
    for k in range(3):
        ph = k * 2.1
        P = np.array(hol(1.03, 0))
        n = len(P)
        a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        r = 1 + (.05 * np.sin(5 * a + ph))
        path = np.stack([P[:, 0] * r, 4.0 + .28 * np.cos(5 * a + ph), P[:, 1] * r], 1)
        objs.append(tube(path, .34, lipm, 14, closed=True, bump=lambda t, a: 1 + .1 * math.sin(3 * a + t * 50)))
    # who lives here
    eyes((0, 3.4, -.05), 1.10, sly=.36, gap=.42, col='#ffc02e', core='#ffe98a', edge='#ff8a14')
    # framing leaves, dark in front, lit at the upper left
    greens = [paint('#12302a', '#23513d', '#3f7a4a', bscale=.8), paint('#17342a', '#2f6e3b', '#6fbf4a', bscale=.8), paint('#23513d', '#4f9a46', '#c8dd7a', bscale=.8, rim_amt=.9)]
    for i in range(74):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(4.75, 6.4)
        x, z = r * math.cos(a) * 1.02, r * math.sin(a) * 1.02
        L = rng.uniform(1.4, 2.3)
        inward = math.degrees(math.atan2(-x, -z)) + rng.uniform(-60, 60)
        lit = (-x + z) / 9 + rng.uniform(-.3, .3)
        m = greens[2 if lit > .55 else 1 if lit > -.1 else 0]
        objs.append(vleaf(L, L * .5, (x, 1.5 - rng.random(), z), (0, inward, 0), m, .2))
    # glowing mushrooms at the foot of the hollow
    for mx, mz, s_, r in ((-2.35, -3.55, 1.9, -10), (-1.45, -3.85, 1.3, 8), (2.35, -3.75, 1.6, 10)):
        objs.append(tube([(mx, .4, mz - .3 * s_), (mx, .4, mz + .22 * s_)], [.09 * s_, .07 * s_], paint('#8fb09a', '#dff0d0', '#ffffff'), 12))
        cap = revolve([(1e-4, .26), (.14, .24), (.27, .13), (.33, -.03), (.22, -.05), (1e-4, -.0)], paint('#1f7f86', '#4fd0c4', '#c4fff0', glow='#eafff6', glow_amt=.35, bscale=1), 32)
        objs.append(place(cap, (mx, .4, mz + .22 * s_), (0, r, 0), s_))
    outline(objs, .055)
    a = post.load(render('icon'))
    a[..., 3] = 1
    pupil = post.blur((a[..., :3].max(-1) < .16).astype(np.float32), 1, False)
    x, y = post.grid(1024, 1024)
    raw = a.copy()
    # light from the eyes, mist below, shaft from the upper left, dark corners
    for sx in (-1, 1):
        a = post.add_light(a, np.exp(-(((x - 512 - sx * 125) / 210) ** 2 + ((y - 515) / 170) ** 2)) * .34, '#ff8a14')
    box = 1 - post.ss(np.hypot((np.abs(x - 512) - 130) / 19, (y - 535) / 56), .92, 1.05)
    k = (pupil * box)[..., None]
    a = a * (1 - k) + raw * k
    a = post.strokes(a, ((22, 8), (12, 4)), seed=2, jitter=.03, wrap=False, opacity=.7,
                     keep=np.exp(-(((x - 512) / 265) ** 4 + ((y - 515) / 120) ** 4)))
    sh = post.ss(np.sin((x * .8 + y * .55) / 95) + np.sin((x * .8 + y * .55) / 41) * .5, .2, 1.3) * post.ss(1000 - x * .7 - y, 0, 900)
    a = post.add_light(a, sh * .17, '#ffd98a')
    m = post.fbm(1024, 1024, 300, 4, 4, periodic=False)
    a = post.add_light(a, post.ss(y, 700, 1024) * m * .35, '#5fb8a0')
    v = post.ss(np.hypot((x - 512) / 512, (y - 512) / 512), .75, 1.4)
    a[..., :3] *= 1 - v[..., None] * .6 * (1 - post.hexc('#0f1f1a'))
    r = np.random.default_rng(3)
    for _ in range(16):
        fx, fy, s = r.uniform(80, 944), r.uniform(120, 960), r.uniform(3, 7)
        d = np.hypot(x - fx, y - fy)
        a = post.add_light(a, np.exp(-(d / s) ** 2) + .35 * np.exp(-(d / (s * 4)) ** 2), '#ffe58a')
    a = post.glow(a, .82, (14, 44), .28, wrap=False)
    a[..., 3] = 1
    post.save_png(a, os.path.join(OUT, 'icon.png'), opaque=True)
    return a


ALL = {'panel': panel, 'button': lambda: button_base(False), 'button-gold': lambda: button_base(True), 'logo': logo, 'icon': icon}
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    names = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    res = [ALL[n]() for n in names or ALL]
    post.save_png(post.sheet(res, 2), os.path.join(TMP, 'ui-sheet.png'))
