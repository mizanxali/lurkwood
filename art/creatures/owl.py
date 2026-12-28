"""Hootle, Gustrel, Tempestrix: an owl that is certain you are wrong."""
import numpy as np
from lib import *  # noqa: F401,F403
import paint

BLUE, SLATE, NIGHT, PALE, SNOW = '#8db4d8', '#5f86b4', '#3d5a8a', '#cfe4f2', '#f6fcff'
GOLD, AMBER = '#ffc04a', '#e8892a'


def build(form):
    return {1: hootle, 2: gustrel, 3: tempestrix}[form]()


def sky():
    THEME.update(shade=(.50, .56, .74), deep=(.26, .32, .52), rim='#fff8e6', keep=.25)


def coat(z0, z1, low=.80, top=1.06):
    def f(V, N, C):
        t = np.clip((V[:, 2:3] - z0) / (z1 - z0), 0, 1)
        C = C * (low + (top - low) * t)
        return C + (lin('#e6f6ff') - C) * (.22 * np.clip(N[:, 2:3], 0, 1) * t)
    return f


class Face:
    """Two pale discs, a hooked beak, eyes that have already judged you. Designed around (0, 0, 1)."""

    def __init__(self, at, s=1.):
        self.at, self.s = vec(at), s

    def p(self, x, y, z):
        return self.at + self.s * (vec((x, y, z)) - [0, 0, 1.])

    def discs(self):
        p, s = self.p, self.s
        v = Volume().add(Ball(p(.52, -.27, .98), vec((.40, .295, .31)) * s), 'head', both=True)
        v.add(Ball(p(.60, 0, .80), vec((.30, .16, .20)) * s), 'head', .10)
        return v

    def rims(self):
        p, s = self.p, self.s
        return Volume().add(Ball(p(.52, -.28, .98), vec((.44, .345, .365)) * s), 'head', both=True)

    def build(self, cr, v, eye=.255, beak=1., wide=1., **kw):
        p, s = self.p, self.s
        kw = {'iris': '#ffc93f', 'deep': '#2a1a10', 'lidcol': '#6d92bd', 'lid': .28, 'slope': .26, 'flick': False, 'look': (.08, -.02),
              'iris_r': .80, 'curve_lid': .10, 'white': '#fffdf0', **kw}
        for near, y in ((True, 1), (False, -1)):
            im = {st: paint.eye(near, st, **kw) for st in ('open', 'half', 'shut', 'hurt', 'fierce')}
            cr.decal('eye.' + 'RL'[not near], v, 'head', p(.60, -.262 * wide * y, 1.0), (.93, -.36 * y, .06), eye * s, im)
        b = Volume()
        k = s * beak
        o = p(.56, 0, .86)
        b.add(Limb(o, o + vec((.20, 0, -.03)) * k, .105 * k, .072 * k), 'head', .03, GOLD)
        b.add(Limb(o + vec((.20, 0, -.03)) * k, o + vec((.25, 0, -.20)) * k, .070 * k, .012 * k), 'head', .04, GOLD)
        o2 = o + vec((.04, 0, -.10)) * k
        cr.bone('jaw', 'head', o)
        cr.skin('beak', b, h=.012, gloss=.8, tint=lambda V, N, C: lin(AMBER) + (lin('#ffd76a') - lin(AMBER)) * np.clip((V[:, 2:3] - (o[2] - .2 * k)) / (.28 * k), 0, 1))
        j = Volume().add(Limb(o2, o2 + vec((.17, 0, -.03)) * k, .06 * k, .02 * k), 'jaw', .03, AMBER)
        cr.skin('jaw', j, h=.012, line=.8)


def wattle(p):
    return p


def talons(v, x, y, bone, s=1., col=AMBER):
    """Three toes forward, one back."""
    for a in (-32, 0, 32):
        d = rot(0, 0, a - 6) @ vec((1, 0, 0))
        v.add(Limb((x, -y, .085 * s), vec((x, -y, .06 * s)) + d * .20 * s, .07 * s, .055 * s), bone, .03, col, both=True)
    v.add(Limb((x, -y, .085 * s), (x - .13 * s, -y, .05 * s), .06 * s, .045 * s), bone, .03, col, both=True)


def nails(cr, x, y, bone, s=1.):
    for k, a in enumerate((-32, 0, 32)):
        d = rot(0, 0, a - 6) @ vec((1, 0, 0))
        q = vec((x, -y, .06 * s)) + d * .22 * s
        cr.tube(f'nail{k}', [q, q + d * .08 * s + [0, 0, .01], q + d * .14 * s + [0, 0, -.045 * s]], lambda t: .04 * s * (1 - t ** 2) + .004, bone, ('#5b4a55', '#33293a'), seg=10, n=10, both=True, line=.7, gloss=.6)


def fluff(v, spots, bone, r=.10, k=.09, col=BLUE, both=False):
    for at, d, L in spots:
        tongue(v, at, d, L, r, bone, k=k, col=col, both=both)


def chevrons(v, rows, w=.020):
    """Little breast feathers, painted."""
    out = []
    for z, ys in rows:
        for y in ys:
            out.append([(3, y - .05, z + .05), (3, y, z), (3, y + .05, z + .05)])
    return strokes(v, out, w, way=(-1, 0, 0))


def hootle():
    cr = Creature('owl', 1, height=282, turn=44)
    sky()
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (0, 0, .2))
    cr.bone('head', 'body', (0, 0, .75))
    cr.pair('foot', 'root', (.10, -.24, .1))
    cr.pair('arm', 'body', (-.04, -.62, .92))
    cr.bone('curl', 'head', (.10, 0, 1.45))
    cr.pair('tuft', 'head', (.10, -.34, 1.36))
    H = Face((.02, 0, .98), 1.06)

    v = Volume()
    v.add(Ball((-.02, 0, .62), (.57, .62, .42)), 'body', .1, BLUE)
    v.add(Ball((.02, 0, .93), (.62, .68, .59)), 'head', .2, BLUE)
    # fluff that will not lie flat
    ring = []
    for k in range(16):
        a = TAU * k / 16
        ring.append(((.54 * np.cos(a) - .02, .58 * np.sin(a), .46), (np.cos(a), np.sin(a), -.95), .36 if k % 2 else .30))
    fluff(v, ring, 'body', .115, .07)
    fluff(v, [((-.06, -.58, .74), (-.35, -1, -.55), .28), ((-.10, -.60, 1.02), (-.4, -1, -.15), .27), ((-.10, -.52, 1.22), (-.45, -1, .25), .24)], 'body', .13, .10, both=True)
    fluff(v, [((-.56, 0, .95), (-1, 0, -.2), .27), ((-.52, 0, 1.18), (-1, 0, .3), .24), ((-.5, -.25, .80), (-1, -.3, -.4), .26), ((-.5, .25, .80), (-1, .3, -.4), .26)], 'body', .13, .10)
    tongue(v, (.12, -.34, 1.36), (.05, -.55, 1), .40, .13, 'tuft.R', (-.18, 0, 0), k=.10, col=SLATE, both=True)
    talons(v, .16, .25, 'foot.R', 1.05, AMBER)
    tongue(v, (-.46, 0, .46), (-1, 0, -.12), .40, .15, 'body', k=.10, col=SLATE)

    belly = Volume().add(Ball((.40, 0, .50), (.44, .46, .42)), 'body')
    cap = lambda V, N: np.where(V[:, 2] > 1.0, (V[:, 2] - 1.36) + .10 * np.cos(V[:, 1] * 9) - .12 * (V[:, 0] > .3) * 0, -1)
    chev = chevrons(v, [(.66, (-.20, 0, .20)), (.52, (-.30, -.10, .10, .30)), (.38, (-.20, 0, .20))])
    cr.skin('body', v, h=.019, tint=coat(.2, 1.5), layers=[
        (cap, SLATE), (belly, SNOW), (H.rims(), SLATE), (H.discs(), SNOW), (chev, '#9fc0de')])
    H.build(cr, v, eye=.236, beak=.86, wide=1.10, lid=.26, slope=.20)

    # wings far too small for the job
    for s, m in (('R', 1), ('L', -1)):
        M = np.array([1, m, 1])
        for k, (d, L) in enumerate((((-1, -.80, -.10), .52), ((-.86, -.80, -.52), .58), ((-.50, -.72, -.95), .56))):
            feather(cr, f'wing{k}{s}', 'arm.' + s, vec((.12, -.62 - .02 * k, .94)) * M, vec(d) * M, L, .15, vec((-.2, -1, .3)) * M, (NIGHT, SLATE, SLATE), SNOW, .74)
        for k, (d, L) in enumerate((((-1, -.80, -.22), .32), ((-.62, -.76, -.80), .34))):
            feather(cr, f'wcov{k}{s}', 'arm.' + s, vec((.15, -.68, .96)) * M, vec(d) * M, L, .13, vec((-.2, -1, .3)) * M, (SLATE, BLUE, BLUE), PALE, .70)

    # one curl, as if a small wind lives up there
    pts = [(.06, 0, 1.40), (.0, 0, 1.58), (.0, 0, 1.76), (.10, 0, 1.91), (.25, 0, 1.92), (.33, 0, 1.81), (.27, 0, 1.71), (.19, 0, 1.75)]
    cr.tube('curl', pts, lambda t: .062 * (1 - t) ** .7 + .014, 'curl', (SLATE, BLUE, SNOW), seg=14, n=44)

    def fuss(clip, i, p):
        if clip == 'idle':
            f = wave(p, 0, 2)
            return {'arm.R': {'rot': (-9 - 9 * f, 0, 0)}, 'arm.L': {'rot': (9 + 9 * f, 0, 0)}, 'curl': {'rot': (0, 6 * wave(p, -.2), 0)},
                    'tuft.R': {'rot': (3 * wave(p, -.15), 0, 0)}, 'tuft.L': {'rot': (-3 * wave(p, -.15), 0, 0)},
                    'head': {'rot': (3.4 * wave(p, .05), 1.6 * wave(p, -.15), 5 * wave(p, .3))}}
        w = winding(clip, i)
        up = 62 * max(w, 0) - 25 * min(w, 0)
        return {'arm.R': {'rot': (-up, 30 * w, 0)}, 'arm.L': {'rot': (up, 30 * w, 0)}, 'curl': {'rot': (0, 26 * w, 0)}, 'jaw': {'rot': (0, 26 if clip == 'attack' and 2 <= i <= 5 else 0, 0)},
                'tuft.R': {'rot': (0, -22 * abs(w), 0)}, 'tuft.L': {'rot': (0, -22 * abs(w), 0)}}
    cr.pose = also(stand, fuss)
    cr.head = ((.02, 0, 1.10), .90)
    return cr


def gustrel():
    cr = Creature('owl', 2, height=338, turn=46)
    sky()
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.05, 0, .5))
    cr.bone('head', 'body', (.14, 0, 1.36))
    cr.pair('foot', 'root', (.08, -.22, .1))
    cr.pair('arm', 'body', (.02, -.46, 1.22))
    cr.bone('tail0', 'body', (-.48, 0, .60))
    cr.pair('tuft', 'head', (.36, -.20, 1.88))
    H = Face((.26, 0, 1.60), .94)

    v = Volume()
    v.add(Limb((-.24, 0, .74), (.06, 0, 1.14), .40, .42), 'body', .1, BLUE)
    v.add(Ball((.10, 0, .92), (.38, .42, .42)), 'body', .2, BLUE)
    v.add(Ball((.22, 0, 1.62), (.50, .54, .46)), 'head', .16, BLUE)
    # brows that sweep right off the back of the head
    v.add(Limb(H.p(.52, -.10, 1.22), H.p(.24, -.38, 1.44), .08, .13), 'head', .06, NIGHT, both=True)
    tongue(v, H.p(.26, -.36, 1.42), (-1, -.55, .72), .78, .13, 'tuft.R', (0, 0, .22), k=.06, col=NIGHT, both=True)
    fluff(v, [(H.p(-.30, 0, 1.36), (-1, 0, .35), .52), (H.p(-.34, -.18, 1.18), (-1, -.15, .05), .46), (H.p(-.34, .18, 1.18), (-1, .15, .05), .46), (H.p(-.30, 0, .98), (-1, 0, -.25), .42)], 'head', .13, .10, SLATE)
    fluff(v, [(H.p(.08, -.46, .90), (-.8, -.55, -.35), .34), (H.p(.10, -.42, .74), (-.7, -.5, -.7), .32)], 'head', .12, .08, PALE, both=True)
    fluff(v, [((.34, y, 1.06), (.15, y * .5, -1), .34) for y in (-.22, 0, .22)] + [((.40, y, .86), (.0, y * .4, -1), .30) for y in (-.12, .12)], 'body', .13, .07, SNOW)
    # feathered trousers
    v.add(Limb((.0, -.22, .62), (.10, -.24, .26), .21, .10), 'body', .12, PALE, both=True)
    fluff(v, [((-.02, -.26, .44), (-.5, -.2, -1), .24)], 'body', .10, .08, PALE, both=True)
    v.add(Limb((.11, -.24, .30), (.12, -.24, .10), .055, .05), 'foot.R', .04, AMBER, both=True)
    talons(v, .14, .24, 'foot.R', 1.15)

    belly = Volume().add(Ball((.42, 0, .84), (.34, .36, .46)), 'body')
    chev = chevrons(v, [(1.02, (-.16, 0, .16)), (.88, (-.22, -.08, .08, .22)), (.74, (-.14, 0, .14))])
    cr.skin('body', v, h=.019, tint=coat(.3, 2.0), layers=[(belly, SNOW), (H.rims(), SLATE), (H.discs(), SNOW), (chev, '#9fc0de')])
    H.build(cr, v, eye=.235, lid=.36, slope=.50, lidcol='#3d5a8a', beak=1.12)
    nails(cr, .14, .24, 'foot.R', 1.15)

    # folded wing: three tiers of feathers, all blown backwards
    up = vec((-.10, -1, .22))
    for s, m in (('R', 1), ('L', -1)):
        M = np.array([1, m, 1])
        b = 'arm.' + s
        for k in range(6):
            t = k / 5
            at = vec((-.12 - .10 * t, -.48, 1.16 - .34 * t))
            d = vec((-1, -.14, -.30 - .50 * t))
            feather(cr, f'prim{k}{s}', b, at * M, d * M, 1.24 - .40 * t, .125, up * M, (NIGHT, SLATE, SLATE), SNOW, .80, bend=vec((0, -.05, .26 - .10 * t)) * M)
        for k in range(5):
            t = k / 4
            at = vec((.04 - .05 * t, -.53, 1.20 - .34 * t))
            feather(cr, f'sec{k}{s}', b, at * M, vec((-1, -.10, -.36 - .50 * t)) * M, .74 - .18 * t, .125, up * M, (SLATE, BLUE, BLUE), PALE, .76, bend=vec((0, -.05, .20)) * M)
        for k in range(4):
            t = k / 3
            at = vec((.18 - .06 * t, -.55, 1.24 - .30 * t))
            feather(cr, f'cov{k}{s}', b, at * M, vec((-1, -.10, -.42 - .50 * t)) * M, .46 - .10 * t, .125, up * M, (BLUE, PALE, PALE), SNOW, .70, bend=vec((0, -.03, .16)) * M)
        sh = Volume().add(Ball(vec((.10, -.50, 1.16)) * M, (.20, .13, .19)), b, .05, BLUE)
        cr.skin('shoulder' + s, sh, h=.015, tint=coat(.8, 1.4), line=.8)
    for k in range(5):
        y = (k - 2) * .13
        feather(cr, f'tail{k}', 'tail0', (-.46, y * .5, .62), (-1, y * 1.2, -.24), .92 - .10 * abs(k - 2), .13, (0, -.35 * (1 if y < 0 else .6), 1), (NIGHT, SLATE, SLATE), SNOW, .80, bend=(0, 0, .16))

    def windy(clip, i, p):
        if clip == 'idle':
            return {'arm.R': {'rot': (1.5 * wave(p, -.1), 2.6 * wave(p, -.1), 0)}, 'arm.L': {'rot': (-1.5 * wave(p, -.1), 2.6 * wave(p, -.15), 0)},
                    'tuft.R': {'rot': (2 * wave(p, -.2), 3.5 * wave(p, -.15), 0)}, 'tuft.L': {'rot': (-2 * wave(p, -.2), 3.5 * wave(p, -.2), 0)},
                    'tail0': {'rot': (0, 4 * wave(p, -.2), 0)}, 'head': {'rot': (2.4 * wave(p, .05), 2 * wave(p, -.15), 4 * wave(p, .3))}}
        w = winding(clip, i)
        u = 18 * max(w, 0) - 64 * min(w, 0)
        return {'arm.R': {'rot': (-u, 8 * w, 0)}, 'arm.L': {'rot': (u, 8 * w, 0)}, 'tail0': {'rot': (0, 14 * w, 0)},
                'jaw': {'rot': (0, 26 if clip == 'attack' and 2 <= i <= 5 else 0, 0)}}
    cr.pose = also(stand, windy)
    cr.head = (tuple(H.p(-.06, 0, 1.06)), .98)
    return cr


def tempestrix():
    cr = Creature('owl', 3, height=380, turn=42)
    sky()
    look = rot(0, 0, 42) @ EYE
    across = rot(0, 0, 42) @ vec((1, 0, 0))
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.05, 0, .6))
    cr.bone('head', 'body', (.10, 0, 1.66))
    cr.bone('ruff', 'body', (.05, 0, 1.5))
    cr.pair('foot', 'root', (.08, -.26, .1))
    cr.bone('tail0', 'body', (-.5, 0, .7))
    cr.pair('tuft', 'head', (.36, -.20, 2.2))
    H = Face((.20, 0, 1.96), .92)

    v = Volume()
    v.add(Ball((-.10, 0, .98), (.48, .50, .54)), 'body', .1, SLATE)
    v.add(Ball((.04, 0, 1.30), (.46, .52, .44)), 'body', .22, SLATE)
    v.add(Ball((.16, 0, 1.98), (.50, .54, .46)), 'head', .14, SLATE)
    v.add(Limb(H.p(.54, -.09, 1.20), H.p(.24, -.38, 1.46), .085, .14), 'head', .06, NIGHT, both=True)
    tongue(v, H.p(.26, -.36, 1.44), (-.55, -.62, 1), .86, .14, 'tuft.R', (-.32, 0, -.05), k=.06, col=NIGHT, both=True)
    tongue(v, H.p(.16, -.30, 1.44), (-.85, -.42, .85), .60, .12, 'tuft.R', (-.25, 0, -.05), k=.06, col=NIGHT, both=True)
    tongue(v, H.p(.30, 0, 1.42), (-.5, 0, 1), .44, .11, 'head', (-.5, 0, 0), k=.08, col=NIGHT)
    fluff(v, [(H.p(.08, -.46, .90), (-.6, -.7, -.35), .32), (H.p(.10, -.42, .74), (-.5, -.6, -.7), .30)], 'head', .12, .08, PALE, both=True)
    fluff(v, [((.34, y, 1.16), (.12, y * .5, -1), .36) for y in (-.26, 0, .26)] + [((.36, y, .92), (-.05, y * .4, -1), .34) for y in (-.14, .14)] + [((.26, 0, .72), (-.1, 0, -1), .34)], 'body', .14, .07, SNOW)
    v.add(Limb((-.04, -.25, .70), (.08, -.28, .32), .25, .12), 'body', .12, PALE, both=True)
    fluff(v, [((-.06, -.32, .50), (-.5, -.3, -1), .28), ((.06, -.36, .44), (.1, -.3, -1), .22)], 'body', .11, .08, PALE, both=True)
    v.add(Limb((.09, -.28, .36), (.12, -.28, .10), .07, .06), 'foot.R', .04, AMBER, both=True)
    talons(v, .14, .28, 'foot.R', 1.4)
    belly = Volume().add(Ball((.36, 0, .92), (.36, .40, .54)), 'body')
    chev = chevrons(v, [(1.04, (-.18, 0, .18)), (.90, (-.26, -.09, .09, .26)), (.76, (-.18, 0, .18))], .022)
    cr.skin('body', v, h=.02, tint=coat(.3, 2.4), layers=[(belly, SNOW), (H.rims(), NIGHT), (H.discs(), SNOW), (chev, '#9fc0de')])
    H.build(cr, v, eye=.235, lid=.38, slope=.48, lidcol='#3d5a8a', beak=1.25)
    nails(cr, .14, .28, 'foot.R', 1.4)

    # a collar of cloud
    c = Volume()
    rng = np.random.default_rng(5)
    for ring, (z, R, r, n) in enumerate(((1.62, .40, .19, 10), (1.44, .52, .20, 11))):
        for k in range(n):
            a = TAU * (k + ring * .5) / n
            c.add(Ball((.08 + R * np.cos(a) * .95, R * np.sin(a) * 1.08, z + .05 * np.cos(a * 3)), r * rng.uniform(.85, 1.2)), 'ruff', .035, SNOW)
    for at, r in (((-.62, -.30, 1.52), .15), ((-.78, -.36, 1.42), .10), ((.48, -.48, 1.28), .13)):
        c.add(Ball(at, r), 'ruff', .05, SNOW)
    puffs = strokes(c, [spiral((-.12, -3, 1.46), .13, 1.2, start=1.), spiral(( .26, -3, 1.44), .12, 1.2, start=2.4), spiral((.06, -3, 1.62), .08, 1.1, start=0.)], .016, way=(0, 1, 0))
    cr.skin('ruff', c, h=.019, tint=lambda V, N, C: C * (.90 + .10 * np.clip((V[:, 2:3] - 1.2) / .5, 0, 1)), layers=[(puffs, '#b5cfe6')])

    # the wings: drawn flat, as seen, so every feather reads
    for s, m, o in (('N', -1, vec((-.12, -.44, 1.42))), ('F', 1, vec((-.22, .42, 1.42)))):
        P = lambda a, b, d=0.: o + (across * a * m + UP * b) * .84 + look * d
        a0, a1 = cr.bone(f'wing{s}0', 'body', o), None
        a1 = cr.bone(f'wing{s}1', a0, P(.52, .44))
        back = -.10 if s == 'F' else 0
        arm = [P(0, 0), P(.52, .44), P(.92, .80)]
        D = lambda deg: (across * m * np.sin(np.radians(deg)) + UP * np.cos(np.radians(deg)))
        # primaries fan from the wrist, secondaries hang from the arm
        for k in range(7):
            t = k / 6
            deg = 14 + 104 * t
            at = P(.92 - .16 * t, .80 - .14 * t, back - .02 * t)
            feather(cr, f'prim{s}{k}', a1, at, D(deg), (1.02 - .24 * t) * .84, .118, look, (NIGHT, SLATE, SLATE), SNOW, .78, bend=D(deg + 90) * .16)
        for k in range(6):
            t = k / 5
            at = P(.74 - .64 * t, .62 - .54 * t, back - .04)
            feather(cr, f'sec{s}{k}', a1 if k < 3 else a0, at, D(124 + 34 * t), .64 - .12 * t, .118, look, (NIGHT, SLATE, SLATE), SNOW, .76, bend=D(214) * .10)
        for k in range(8):
            t = k / 7
            at = P(.98 - .84 * t, .86 - .74 * t, back + .05)
            feather(cr, f'mid{s}{k}', a1 if k < 4 else a0, at, D(34 + 112 * t), .47 - .08 * t, .108, look, (SLATE, BLUE, BLUE), PALE, .72, bend=D(130 + 90 * t) * .10)
        for k in range(8):
            t = k / 7
            at = P(.97 - .86 * t, .85 - .78 * t, back + .15)
            feather(cr, f'cov{s}{k}', a1 if k < 4 else a0, at, D(30 + 110 * t), .29, .100, look, (BLUE, PALE, PALE), SNOW, .66, bend=D(130 + 90 * t) * .06)
        bar = Volume()
        for a, b, ra, rb, bn in ((P(-.10, -.10, back + .04), P(.52, .47, back + .04), .13, .095, a0), (P(.52, .47, back + .04), P(.96, .90, back + .04), .095, .06, a1)):
            bar.add(Limb(a, b, ra, rb), bn, .06, BLUE)
        cr.skin('bar' + s, bar, h=.017, tint=coat(1.2, 2.6), line=.85)
    for k in range(5):
        y = (k - 2) * .15
        feather(cr, f'tail{k}', 'tail0', (-.46, y * .5, .74), (-1, y * 1.3, -.55), .90 - .10 * abs(k - 2), .15, (-.4, -.35 * (1 if y < 0 else .6), 1), (NIGHT, SLATE, SLATE), SNOW, .80, bend=(0, 0, .12))

    def storm(clip, i, p):
        if clip == 'idle':
            f, g = wave(p), wave(p, -.14)
            wn, wf, e = 4 * f, -4 * f, 4 * g
        else:
            w = winding(clip, i)
            u = (22 if clip == 'hurt' else 15) * max(w, 0) - 26 * min(w, 0)
            wn, wf, e = u, -u, u * .35
        q = {'wingN0': {'axis': (look, -wn)}, 'wingN1': {'axis': (look, -e)}, 'wingF0': {'axis': (look, -wf)}, 'wingF1': {'axis': (look, e)}}
        if clip == 'idle':
            q.update({'ruff': {'scale': 1 + .025 * wave(p, -.2), 'rot': (0, 0, 2 * wave(p, .1))}, 'tail0': {'rot': (0, 3 * wave(p, -.2), 0)},
                      'tuft.R': {'rot': (2 * wave(p, -.2), 2.5 * wave(p, -.15), 0)}, 'tuft.L': {'rot': (-2 * wave(p, -.2), 2.5 * wave(p, -.2), 0)},
                      'head': {'rot': (2 * wave(p, .05), 2 * wave(p, -.15), 4 * wave(p, .3))}})
        else:
            q['jaw'] = {'rot': (0, 26 if clip == 'attack' and 2 <= i <= 5 else 0, 0)}
        return q
    cr.pose = also(lambda *a: stand(*a, sway=.6), storm)
    cr.head = (tuple(H.p(-.04, 0, 1.06)), 1.0)
    return cr
