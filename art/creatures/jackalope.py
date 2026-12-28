"""Twigbit, Bramblehare, Thornlope: a hare that is far too proud of its antlers."""
import numpy as np
from lib import *  # noqa: F401,F403
import paint

FUR, SHADE, CREAM = '#dba765', '#b57a3f', '#fff1cf'
BARK, BARKLIGHT, MOSS, LEAF, LIME, PINK = '#7a5233', '#a87a4c', '#4f8f3e', '#6fbf4a', '#c9e265', '#f0a08e'


def build(form):
    return {1: twigbit, 2: bramblehare, 3: thornlope}[form]()


def coat(z0, z1, low=.80, top=1.08):
    def f(V, N, C):
        t = np.clip((V[:, 2:3] - z0) / (z1 - z0), 0, 1)
        C = C * (low + (top - low) * t)
        return C + (lin('#ffe0a0') - C) * (.18 * np.clip(N[:, 2:3], 0, 1) * t)
    return f


class Head:
    """Egg-shaped, round cheeks, a small high nose. Designed around (.14, 0, 1.24)."""

    def __init__(self, at, s=1., long=0.):
        self.at, self.s, self.long = vec(at), s, long

    def p(self, x, y, z):
        return self.at + self.s * (vec((x, y, z)) - [.14, 0, 1.24])

    def build(self, v):
        p, s, g = self.p, self.s, self.long
        v.add(Ball(p(.12, 0, 1.30), vec((.47, .50, .46)) * s), 'head', .12, FUR)
        v.add(Ball(p(.24, -.24, 1.08), vec((.30, .27, .25)) * s), 'head', .16, FUR, both=True)
        v.add(Limb(p(.36, 0, 1.18), p(.56 + g, 0, 1.12 - g * .3), .24 * s, .15 * s), 'head', .16, FUR)
        v.add(Ball(p(.60 + g, -.085, 1.06 - g * .3), vec((.13, .12, .10)) * s), 'head', .06, CREAM, both=True)
        v.add(Ball(p(.56 + g, 0, .96 - g * .3), vec((.13, .12, .08)) * s), 'head', .08, CREAM)
        # cheek tufts
        v.add(Limb(p(.14, -.40, 1.06), p(-.02, -.66, .90), .16 * s, .02 * s), 'head', .12, FUR, both=True)
        v.add(Limb(p(.10, -.42, 1.18), p(-.08, -.68, 1.10), .14 * s, .02 * s), 'head', .10, FUR, both=True)
        # a tuft between the ears
        tongue(v, p(.16, .02, 1.70), (.3, .1, 1), .24 * s, .08 * s, 'head', (-.5, 0, 0), k=.08, col=FUR)

    def pale(self):
        p, s, g = self.p, self.s, self.long
        v = Volume().add(Ball(p(.58 + g, 0, 1.0 - g * .3), vec((.34, .27, .20)) * s), 'head')
        v.add(Ball(p(.36, -.34, .98), vec((.20, .22, .17)) * s), 'head', .14, both=True)
        return v

    def cheeks(self):
        return Volume().add(Ball(self.p(.44, -.375, 1.10), vec((.10, .08, .055)) * self.s), 'head', both=True)

    def face(self, cr, v, **kw):
        p, s, g = self.p, self.s, self.long
        kw = {'iris': '#8fcf3f', 'deep': '#1d2410', 'lidcol': '#b57a3f', 'lid': .36, 'slope': .16, 'flick': False, 'look': (.10, .0),
              'shape': (.90, 1.04), 'curve_lid': .14, **kw}
        for near, y in ((True, 1), (False, -1)):
            im = {st: paint.eye(near, st, **kw) for st in ('open', 'half', 'shut', 'hurt', 'fierce')}
            cr.decal('eye.' + 'RL'[not near], v, 'head', p(.50, -.265 * y, 1.34), (.90, -.42 * y, .14), .205 * s, im)
        nose = Volume().add(Ball(p(.735 + g, 0, 1.165 - g * .3), vec((.055, .075, .05)) * s), 'head')
        cr.skin('nose', nose, h=.012, gloss=.9, line=.7, tint=lambda V, N, C: lin('#c2566a') * np.ones_like(C))
        ims = {'smirk': bucktooth(), 'open': paint.mouth('open', fangs=0, w=.85), 'hurt': paint.mouth('hurt')}
        cr.decal('mouth', v, 'head', p(.68 + g, 0, .985 - g * .3), (1, -.12, -.10), .13 * s, ims, extent=(1.5, 1.))


def bucktooth():
    """A sideways smirk over two front teeth."""
    c = paint.Canvas(1.5, 1.)
    for x in (-.17, .15):
        t = c.oval(x, -.30, .17, .30, p=4)
        c.fill(t + .06, INK)
        c.fill(t, '#fffaf0')
    pts = curve((-1.05, .34), (-.7, .0), (-.3, -.10), (0, .10), (.3, -.10), (.62, -.04), (.8, .10))
    c.fill(c.stroke(pts, np.interp(np.linspace(0, 1, len(pts)), [0, .2, .5, 1], [.04, .08, .08, .03])), INK)
    return c.rgba()


def ear(v, inner, pts, r, bones, face=(1, -.35, .1), s=1.):
    """A long ear along pts, one bone per stretch, open towards `face`."""
    pts = [vec(p) for p in pts]
    f = vec(face) / np.linalg.norm(face)
    for j in range(len(pts) - 1):
        lim = .9 * np.linalg.norm(pts[j + 1] - pts[j])
        a, b = r[j], max(r[j + 1], r[j] - lim)
        v.add(Limb(pts[j], pts[j + 1], a, b, flat=(f, .42)), bones[j], .06, FUR)
        o = f * .12 * s
        if j or len(pts) < 3:
            inner.add(Limb(pts[j] + o, pts[j + 1] + o - (pts[j + 1] - pts[j]) * (.14 if j == len(pts) - 2 else 0), a * .58, max(b * .55, .01), flat=(f, .9)), bones[j], .03)


def bough(cr, name, bone, limbs, knots=(), both=False, h=.014, line=.85):
    """Bark: limbs of (start, end, radius, radius), painted with grain."""
    v = Volume()
    for a, b, ra, rb in limbs:
        v.add(Limb(a, b, ra, max(rb, .012)), bone, .035, BARK, both=both)
    for at, r in knots:
        v.add(Ball(at, r), bone, .03, BARK, both=both)
    grain = strokes(v, [[vec(a) + (vec(b) - vec(a)) * t0 + [.0, -.5, 0], vec(a) + (vec(b) - vec(a)) * t1 + [.0, -.5, 0]]
                        for a, b, ra, rb in limbs if ra > .035 for t0, t1 in ((.1, .45), (.5, .92))], .010, way=(0, 1, 0))

    def tint(V, N, C):
        z = (V[:, 2:3] - V[:, 2].min()) / (np.ptp(V[:, 2]) + 1e-6)
        return C + (lin(BARKLIGHT) - C) * z
    return cr.skin(name, v, h=h, tint=tint, line=line, layers=[(grain, '#4a2f1c')])


def twigbit():
    cr = Creature('jackalope', 1, height=292, turn=46)
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.05, 0, .3))
    cr.bone('head', 'body', (.02, 0, .86))
    cr.pair('foot', 'root', (0, -.3, .1))
    cr.pair('arm', 'body', (.20, -.24, .70))
    cr.bone('tail0', 'body', (-.42, 0, .36))
    H = Head((.12, 0, 1.24))
    near = [H.p(.02, -.20, 1.64), H.p(-.04, -.36, 2.02), H.p(-.16, -.66, 2.16), H.p(-.16, -.92, 1.86)]
    far = [H.p(.02, .20, 1.64), H.p(-.06, .32, 2.04), H.p(-.16, .42, 2.50)]
    cr.bone('earA', 'head', near[0])
    cr.bone('earA2', 'earA', near[1])
    cr.bone('earB', 'head', far[0])
    cr.bone('twig', 'head', H.p(.26, 0, 1.68))

    v, inner = Volume(), Volume()
    v.add(Ball((-.08, 0, .46), (.38, .37, .40)), 'body', .1, FUR)
    v.add(Ball((.02, 0, .70), (.30, .31, .30)), 'body', .18, FUR)
    H.build(v)
    ear(v, inner, near, [.13, .185, .17, .03], ['earA', 'earA2', 'earA2'], face=(1, -.25, .35))
    ear(v, inner, far, [.13, .185, .03], ['earB', 'earB'], face=(1, -.2, .1))
    v.add(Ball((-.12, -.26, .32), (.29, .18, .27)), 'body', .10, FUR, both=True)
    v.add(Limb((-.10, -.34, .10), (.36, -.38, .095), .105, .12), 'foot.R', .06, FUR, both=True)
    v.add(Limb((.18, -.24, .70), (.40, -.22, .50), .105, .09), 'arm.R', .10, FUR, both=True)
    v.add(Ball((.44, -.21, .47), (.10, .09, .085)), 'arm.R', .05, CREAM, both=True)
    v.add(Ball((-.52, 0, .38), (.19, .20, .19)), 'tail0', .05, CREAM)
    for a in range(6):
        d = rot(60 * a, 0, 0) @ vec((0, 0, 1)) + [-.7, 0, 0]
        v.add(Limb((-.54, 0, .38), vec((-.54, 0, .38)) + d * .20, .11, .02), 'tail0', .06, CREAM)

    bib = Volume().add(Ball((.24, 0, .54), (.27, .24, .32)), 'body')
    soles = Volume().add(Ball((.50, -.38, .07), (.16, .17, .15)), 'foot.R', both=True)
    tk = strokes(v, [[(1, y + d, .15), (1, y + d, .05)] for y in (-.38, .38) for d in (-.045, .045)], .014, way=(-1, 0, 0))
    fur = strokes(v, [[(-.24, -2, .74), (-.32, -2, .66), (-.36, -2, .56)], [(-.12, -2, .70), (-.20, -2, .62), (-.24, -2, .52)],
                      [(-.14, -2, .40), (-.22, -2, .34), (-.26, -2, .26)]], .018, way=(0, 1, 0))
    cr.skin('body', v, h=.018, tint=coat(.1, 1.7), layers=[
        (inner, PINK), (H.pale(), CREAM), (bib, CREAM), (soles, CREAM), (H.cheeks(), '#ffb59a', .03), (fur, SHADE), (tk, INK)])
    H.face(cr, v, lid=.42, slope=.08)

    # the twig. There is only one. It would like you to notice it.
    b = H.p(.24, 0, 1.68)
    q = lambda x, y, z: b + [x, y, z]
    bough(cr, 'twig', 'twig', [(q(0, 0, -.06), q(.03, -.01, .20), .062, .050), (q(.03, -.01, .20), q(-.02, -.02, .42), .050, .040),
                               (q(-.02, -.02, .42), q(.06, -.03, .66), .040, .022), (q(.03, -.01, .24), q(.22, -.06, .40), .036, .022),
                               (q(-.02, -.02, .44), q(-.16, -.05, .56), .030, .016)], knots=[(q(.03, -.02, .21), .058)], h=.012)
    leaf(cr, 'leafA', 'twig', q(.06, -.03, .64), (.35, -.25, .85), .40, .125, up=(.5, -.8, -.1), bend=(.25, -.1, -.25))
    leaf(cr, 'leafB', 'twig', q(.21, -.06, .39), (.9, -.35, .3), .24, .08, up=(.1, -.6, .8), bend=(0, 0, -.3))

    def proud(clip, i, p):
        if clip == 'idle':
            return {'head': {'rot': (2.2 * wave(p, .1), -3 + 2.4 * wave(p, -.1), 2.5 * wave(p, .3))},
                    'earA': {'rot': (2.5 * wave(p, -.1), 0, 0)}, 'earA2': {'rot': (7 * wave(p, -.22), 4 * wave(p, -.2), 0)},
                    'earB': {'rot': (-2.5 * wave(p, -.15) + 7 * max(0, wave(p, .3)) ** 8, 0, 0)},
                    'twig': {'rot': (0, 3.5 * wave(p, -.2), 0)}, 'tail0': {'rot': (6 * wave(p, 0, 2), 0, 0)}}
        w = winding(clip, i)
        return {'earA': {'rot': (0, -14 * abs(w), 0)}, 'earA2': {'rot': (-24 * w, -20 * abs(w), 0)}, 'earB': {'rot': (0, -34 * abs(w), 0)},
                'twig': {'rot': (0, -14 * w, 0)}}
    cr.pose = also(stand, proud)
    cr.head = ((.06, .0, 1.56), .98)
    return cr


def hare_leg(v, x, y, top, bone, col=FUR, r=.12, paw=.15):
    v.add(Limb((x - .04, -y * .85, top), (x, -y, .16), r * 1.2, r * .78), bone, .12, col, both=True)
    v.add(Ball((x + .07, -y, paw * .58), (paw * 1.15, paw * .8, paw * .58)), bone, .06, CREAM, both=True)


def bramblehare():
    cr = Creature('jackalope', 2, height=344, turn=48)
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.2, 0, .6))
    cr.bone('head', 'body', (.36, 0, 1.06))
    cr.pair('front', 'root', (.34, -.2, .1))
    cr.pair('hind', 'root', (-.60, -.3, .1))
    cr.bone('tail0', 'body', (-1.0, 0, .84))
    H = Head((.56, 0, 1.44), .94, long=.05)
    ears = [H.p(-.02, -.22, 1.62), H.p(-.30, -.40, 1.94), H.p(-.72, -.60, 2.22)]
    cr.pair('ear', 'head', ears[0])
    cr.pair('antler', 'head', H.p(.18, -.16, 1.70))
    cr.bone('ruff', 'body', (.36, 0, 1.0))

    v, inner = Volume(), Volume()
    v.add(Ball((-.56, 0, .74), (.46, .36, .42)), 'body', .1, FUR)
    v.add(Limb((-.40, 0, .80), (.18, 0, .74), .34, .30), 'body', .2, FUR)
    v.add(Limb((.22, 0, .84), (.44, 0, 1.18), .27, .24), 'body', .15, FUR)
    H.build(v)
    ear(v, inner, ears, [.12, .185, .02], ['ear.R', 'ear.R'], face=(.75, -.55, .55))
    m = np.array([1, -1, 1])
    ear(v, inner, [e * m for e in ears], [.12, .185, .02], ['ear.L', 'ear.L'], face=(.75, -.10, .65))
    hare_leg(v, .34, .19, .62, 'front.R', r=.115)
    # big springs for hind legs
    v.add(Ball((-.60, -.27, .60), (.35, .19, .38)), 'body', .12, FUR, both=True)
    v.add(Limb((-.70, -.32, .40), (-.88, -.34, .20), .15, .10), 'hind.R', .10, FUR, both=True)
    v.add(Limb((-.88, -.34, .12), (-.38, -.36, .10), .10, .12), 'hind.R', .06, FUR, both=True)
    for d, L in (((-1, 0, .75), .34), ((-1, -.3, .35), .28), ((-1, .3, .4), .28), ((-.7, 0, 1.2), .28)):
        tongue(v, (-.98, 0, .84), d, L, .13, 'tail0', k=.08, col=CREAM)

    bib = Volume().add(Ball((.50, 0, .74), (.26, .22, .34)), 'body')
    belly = Volume().add(Ball((-.15, 0, .38), (.60, .24, .22)), 'body')
    soles = Volume().add(Ball((-.24, -.36, .08), (.16, .17, .15)), 'hind.R', both=True)
    tk = strokes(v, [[(x, y + d, .15), (x, y + d, .05)] for x, y in ((2, -.19), (2, .19)) for d in (-.04, .04)], .013, way=(-1, 0, 0))
    fur = strokes(v, [[(-.40, -2, 1.02), (-.56, -2, 1.0), (-.70, -2, .92)], [(-.24, -2, .92), (-.38, -2, .92), (-.50, -2, .86)],
                      [(-.52, -2, .76), (-.68, -2, .72), (-.80, -2, .62)], [(-.46, -2, .62), (-.60, -2, .56), (-.70, -2, .48)],
                      [(-.62, -2, 1.10), (-.76, -2, 1.05), (-.88, -2, .96)]], .020, way=(0, 1, 0))
    tips = lambda V, N: np.where((V[:, 0] < .3) & (V[:, 2] > 1.6), H.p(-.46, 0, 0)[0] - V[:, 0] + .03 * np.sin(V[:, 2] * 40), -1)
    cr.skin('body', v, h=.02, tint=coat(.15, 2.0), layers=[
        (inner, PINK), (H.pale(), CREAM), (bib, CREAM), (belly, CREAM), (soles, CREAM), (tips, MOSS), (fur, SHADE), (tk, INK)])
    H.face(cr, v, lid=.40, slope=.30)

    # a collar of bramble: leaves outside, thorns poking through
    c = vec((.34, 0, 1.02))
    ax = vec((.42, 0, .60)) / np.linalg.norm((.42, 0, .60))
    u, w = np.cross(ax, (0, 1, 0)), vec((0, 1, 0))
    for ring, (cnt, L, W, back, r0) in enumerate(((13, .44, .13, -.10, .24), (12, .36, .115, .04, .23))):
        for k in range(cnt):
            a = TAU * (k + ring * .5) / cnt
            d = u * np.cos(a) + w * np.sin(a) * 1.05
            leaf(cr, f'ruff{ring}-{k}', 'ruff', c + d * r0 + ax * back, d - ax * (.42 - .30 * ring), L, W, up=ax, bend=-ax * .30 + vec((0, 0, -.12)),
                 cols=(('#2f6e3b', '#4f9a42', '#8fcf4f'), ('#3f8f3f', '#6fbf4a', '#c9e265'))[ring])
    for k in range(12):
        a = TAU * (k + .25) / 12
        d = u * np.cos(a) + w * np.sin(a)
        cr.tube(f'thorn{k}', [c + d * .36 + ax * .04, c + d * .50 + ax * .06, c + d * .64 + ax * .15], lambda t: .046 * (1 - t) + .004, 'ruff',
                ('#6b3f2a', '#b5764a', '#ffe3b0'), seg=10, n=12, line=.75)

    antlers(cr, H, 1.)
    cr.pose = also(lambda *a: trot(*a, amp=1.4), hop)
    cr.head = (tuple(H.p(.04, 0, 1.54)), .98)
    return cr


def antlers(cr, H, size, bloom=False):
    """A mirrored pair, forked, with leaves (and later flowers) at the ends."""
    b = H.p(.16, -.17, 1.66)
    q = lambda x, y, z: b + vec((x, y, z)) * size
    limbs = [(q(0, .02, -.06), q(-.03, -.10, .24), .066, .054), (q(-.03, -.10, .24), q(-.12, -.26, .50), .054, .042), (q(-.12, -.26, .50), q(-.10, -.38, .82), .042, .018),
             (q(-.02, -.08, .20), q(.20, -.16, .40), .040, .030), (q(.20, -.16, .40), q(.26, -.20, .58), .030, .014), (q(-.12, -.26, .50), q(-.34, -.36, .66), .034, .014)]
    if bloom:
        limbs += [(q(-.11, -.33, .68), q(.08, -.42, .84), .030, .013), (q(-.10, -.38, .80), q(-.20, -.44, 1.04), .024, .012)]
    limbs = [(a, c, ra * size ** .5, rb * size ** .5) for a, c, ra, rb in limbs]
    bough(cr, 'antler', 'antler.R', limbs, knots=[(q(-.03, -.10, .24), .060)], both=True)
    L = .30 if not bloom else .27
    spots = [(q(-.10, -.38, .80), (.05, -.25, 1), L), (q(.26, -.20, .56), (.55, -.2, .8), L * .9), (q(-.34, -.36, .65), (-.8, -.3, .6), L * .9),
             (q(-.08, -.20, .42), (-.7, -.3, .35), L * .7), (q(.12, -.13, .33), (.7, -.4, -.1), L * .6)]
    if bloom:
        spots += [(q(-.20, -.44, 1.02), (-.3, -.1, 1), L), (q(.08, -.42, .83), (.6, -.3, .7), L * .9)]
    for k, (at, d, ln) in enumerate(spots):
        leaf(cr, f'aleaf{k}', 'antler.R', at, d, ln * size, ln * size * .32, up=(.55, -.8, .15), bend=(0, 0, -.15), both=True)


def hop(clip, i, p):
    if clip == 'idle':
        return {'ear.R': {'rot': (3 * wave(p, -.2), 3 * wave(p, -.1), 0)}, 'ear.L': {'rot': (-3 * wave(p, -.2), 3 * wave(p, -.15), 0)},
                'antler.R': {'rot': (0, 1.2 * wave(p, -.2), 0)}, 'antler.L': {'rot': (0, 1.2 * wave(p, -.2), 0)},
                'ruff': {'scale': 1 + .022 * wave(p, -.1), 'rot': (0, 1.5 * wave(p, -.2), 0)}, 'mane': {'rot': (1.5 * wave(p, -.2), 1.5 * wave(p, -.1), 0)}}
    w = winding(clip, i)
    q = {'ear.R': {'rot': (0, -12 * w, 0)}, 'ear.L': {'rot': (0, -12 * w, 0)}, 'ruff': {'scale': 1 + .10 * abs(w)}, 'mane': {'rot': (0, 8 * w, 0)}}
    if clip == 'attack':
        q['head'] = {'rot': (0, 14 * max(w, 0) - 26 * min(w, 0) * .9, -10 * abs(w))}      # antlers first
    return q


def thornlope():
    cr = Creature('jackalope', 3, height=392, turn=48)
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.2, 0, 1.0))
    cr.bone('neck', 'body', (.34, 0, 1.28))
    cr.bone('head', 'neck', (.50, 0, 1.84))
    cr.pair('front', 'root', (.32, -.2, .1))
    cr.pair('hind', 'root', (-.66, -.24, .1))
    cr.bone('tail0', 'body', (-.86, 0, 1.18))
    cr.bone('mane', 'neck', (.30, 0, 1.5))
    H = Head((.66, 0, 2.12), .86, long=.12)
    ears = [H.p(-.04, -.26, 1.56), H.p(-.32, -.54, 1.76), H.p(-.66, -.90, 1.84)]
    cr.pair('ear', 'head', ears[0])
    cr.pair('antler', 'head', H.p(.18, -.16, 1.70))

    v, inner = Volume(), Volume()
    v.add(Ball((-.50, 0, 1.06), (.42, .32, .34)), 'body', .1, FUR)
    v.add(Limb((-.40, 0, 1.08), (.16, 0, 1.10), .30, .36), 'body', .2, FUR)
    v.add(Limb((.24, 0, 1.24), (.50, 0, 1.86), .32, .23), 'neck', .18, FUR)
    H.build(v)
    ear(v, inner, ears, [.11, .165, .02], ['ear.R', 'ear.R'], face=(.7, -.55, .7))
    m = np.array([1, -1, 1])
    ear(v, inner, [e * m for e in ears], [.11, .165, .02], ['ear.L', 'ear.L'], face=(.8, -.1, .6))
    # long front legs, hare-jointed hind legs
    v.add(Limb((.24, -.19, 1.0), (.30, -.21, .56), .19, .12), 'front.R', .14, FUR, both=True)
    v.add(Limb((.30, -.21, .56), (.30, -.21, .18), .11, .095), 'front.R', .06, FUR, both=True)
    v.add(Ball((.36, -.21, .10), (.18, .13, .10)), 'front.R', .05, BARK, both=True)
    v.add(Ball((-.56, -.23, .94), (.33, .18, .38)), 'body', .12, FUR, both=True)
    v.add(Limb((-.56, -.25, .78), (-.86, -.27, .50), .19, .11), 'hind.R', .12, FUR, both=True)
    v.add(Limb((-.86, -.27, .50), (-.72, -.27, .16), .105, .095), 'hind.R', .06, FUR, both=True)
    v.add(Ball((-.64, -.27, .10), (.19, .135, .10)), 'hind.R', .05, BARK, both=True)
    for d, L in (((-1, 0, .75), .36), ((-1, -.3, .35), .30), ((-1, .3, .4), .30), ((-.7, 0, 1.2), .30)):
        tongue(v, (-.84, 0, 1.18), d, L, .13, 'tail0', k=.08, col=CREAM)

    hooves = lambda V, N: .23 + .03 * np.sin(V[:, 1] * 40 + V[:, 0] * 30) - V[:, 2]
    moss = lambda V, N: np.where(V[:, 2] < .9, .40 + .07 * np.sin(V[:, 1] * 22 + V[:, 0] * 17) - V[:, 2], -1)
    belly = Volume().add(Ball((-.12, 0, .74), (.60, .24, .20)), 'body')
    fur = strokes(v, [[(-.30, -2, 1.26), (-.46, -2, 1.26), (-.60, -2, 1.20)], [(-.12, -2, 1.14), (-.28, -2, 1.14), (-.42, -2, 1.08)],
                      [(-.46, -2, 1.10), (-.62, -2, 1.06), (-.74, -2, .96)], [(-.42, -2, .92), (-.56, -2, .86), (-.68, -2, .76)]], .020, way=(0, 1, 0))
    tips = lambda V, N: np.where((V[:, 0] < .4) & (V[:, 2] > 2.0) & (np.abs(V[:, 1]) > .3), np.abs(V[:, 1]) - .60 + .03 * np.sin(V[:, 0] * 40), -1)
    cr.skin('body', v, h=.02, tint=coat(.3, 2.6), layers=[
        (inner, PINK), (H.pale(), CREAM), (belly, CREAM), (tips, MOSS), (moss, '#6fae4a'), (hooves, '#5b3a22'), (fur, SHADE)])
    H.face(cr, v, lid=.42, slope=.26)

    # the mane: hanging moss from the crown to the shoulders and down the chest
    g = Volume()
    rng = np.random.default_rng(3)
    for t in np.linspace(0, 1, 6):
        c = vec((.46, 0, 1.90)) * (1 - t) + vec((.02, 0, 1.26)) * t
        g.add(Ball(c + [-.05, 0, -.02], (.22 + .09 * t, .26 + .13 * t, .22)), 'mane', .12)
    for row, t in enumerate(np.linspace(0, 1, 7)):
        c = vec((.44, 0, 2.02)) * (1 - t) + vec((-.06, 0, 1.36)) * t
        for k, y in enumerate(np.linspace(-1, 1, 7) + (.16 if row % 2 else 0)):
            y = min(y, 1.)
            at = c + [-.10 * (1 - abs(y)) + .12 * abs(y), y * (.23 + .14 * t), -.16 * abs(y) ** 1.5]
            out = vec((-.80 + .35 * abs(y), y * .8, .15 - .75 * abs(y)))
            tongue(g, at, out, (.34 + .12 * t) * rng.uniform(.85, 1.2), .105, 'mane', (-.12, 0, -.55), k=.03, fat=.3)
    for y, x, z, L in ((-.12, .56, 1.62, .50), (.12, .56, 1.62, .50), (-.26, .46, 1.52, .56), (0, .60, 1.46, .66), (.26, .46, 1.52, .56), (-.38, .30, 1.34, .52), (.38, .30, 1.34, .52),
                       (-.16, .52, 1.32, .52), (.16, .52, 1.32, .52)):
        g.add(Ball((x - .12, y * .7, z), .17), 'mane', .12)
        tongue(g, (x - .02, y, z), (.25, y * .5, -1), L, .115, 'mane', (-.18, 0, 0), k=.03, fat=.3)

    def green(V, N, C):
        t = np.clip((V[:, 2:3] - .9) / 1.2, 0, 1)
        n = np.sin(V[:, :1] * 13 + V[:, 1:2] * 9) * .5 + .5
        return lin('#3f7f3a') + (lin('#93c94f') - lin('#3f7f3a')) * np.clip(t * .8 + n * .3, 0, 1)
    cr.skin('mane', g, h=.019, tint=green)
    for k, (at, d, s) in enumerate((((.16, -2, 1.66), (.1, -1, .3), .13), ((-.02, -2, 1.36), (-.2, -1, .3), .15), ((.36, -2, 1.34), (.4, -1, .1), .12))):
        P = onto(g, np.asarray([at], F), (0, 1, 0))[0]
        flower(cr, f'mflower{k}', 'mane', P, d, s, petal=('#ffb7cf', '#fff3d6', '#ff9fbf')[k])

    antlers(cr, H, 1.12, bloom=True)
    b = H.p(.16, -.17, 1.66)
    for k, (at, s, c) in enumerate((((-.10, -.40, .92), .17, '#ff9fbf'), ((.24, -.24, .60), .14, '#ffb7cf'), ((-.36, -.40, .72), .15, '#ffb7cf'), ((-.05, -.20, .34), .12, '#fff3d6'),
                                    ((.10, -.48, .96), .12, '#fff3d6'))):
        for m, sd in ((1, 'R'), (-1, 'L')):
            q = (b + vec(at) * 1.12) * [1, m, 1]
            flower(cr, f'aflower{k}{sd}', f'antler.{sd}', q, (.6, -.8, .15), s, petal=c)
    cr.pose = also(lambda *a: trot(*a, amp=1.2), lambda c, i, p: {**hop(c, i, p), 'neck': {
        'rot': (0, 1.2 * wave(p, -.05), 0) if c == 'idle' else (0, -8 * winding(c, i), 0)}})
    cr.head = (tuple(H.p(.0, 0, 1.62)), 1.08)
    return cr
