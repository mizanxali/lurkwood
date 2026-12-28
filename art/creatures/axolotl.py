"""Plipple, Gillgulp, Maelotl: a water thief with a smile it never means."""
import numpy as np
from lib import *  # noqa: F401,F403
import paint

TEAL, DEEP, PALE, NAVY = '#3fb7d9', '#2583b8', '#c9f6f2', '#1f5f9e'
CORAL, ROSE, PLUM = '#ff7f8a', '#ffb3b0', '#c94a6a'


def build(form):
    return {1: plipple, 2: gillgulp, 3: maelotl}[form]()


def wet(z0, z1, low=.78, top=1.06):
    def f(V, N, C):
        t = np.clip((V[:, 2:3] - z0) / (z1 - z0), 0, 1)
        C = C * (low + (top - low) * t)
        return C + (lin('#a4ecf2') - C) * (.20 * np.clip(N[:, 2:3], 0, 1) * t)
    return f


class Head:
    """Wide and flat, eyes far apart. Designed around (.36, 0, .92)."""

    def __init__(self, at, s=1., wide=1., jaw=0.):
        self.at, self.s, self.wide, self.jaw = vec(at), s, wide, jaw

    def p(self, x, y, z):
        return self.at + self.s * ((vec((x, y, z)) - [.36, 0, .92]) * [1, self.wide, 1])

    def build(self, v, col=TEAL):
        p, s, w, j = self.p, self.s, self.wide, self.jaw
        v.add(Ball(p(.34, 0, .96), vec((.52, .72 * w, .46)) * s), 'head', .12, col)
        v.add(Ball(p(.52, 0, .80 - j * .5), vec((.44, .60 * w, .30 + j)) * s), 'head', .16, col)
        v.add(Ball(p(.62, -.42, 1.10), vec((.24, .25, .24)) * s), 'head', .16, col, both=True)

    def pale(self):
        p, s, w, j = self.p, self.s, self.wide, self.jaw
        return Volume().add(Ball(p(.62, 0, .60 - j), vec((.62, .66 * w, .27 + j * .9)) * s), 'head')

    def cheeks(self):
        return Volume().add(Ball(self.p(.76, -.545, .84), vec((.12, .10, .062)) * self.s), 'head', both=True)

    def face(self, cr, v, mouth=.36, **kw):
        p, s = self.p, self.s
        kw = {'iris': '#5fd3e6', 'deep': '#10213f', 'lidcol': '#2b8fbd', 'lid': .40, 'slope': .10, 'flick': False,
              'curve_lid': .10, 'look': (.10, -.06), 'iris_r': .74, 'white': '#fbfff4', **kw}
        for near, y in ((True, 1), (False, -1)):
            im = {st: paint.eye(near, st, **kw) for st in ('open', 'half', 'shut', 'hurt', 'fierce')}
            cr.decal('eye.' + 'RL'[not near], v, 'head', p(.80, -.44 * y, 1.12), (.88, -.46 * y, .12), .215 * s, im)
        ims = {'smirk': paint.mouth('smile', w=.92, thick=.07), 'open': paint.mouth('grin', fangs=0, w=1.12),
               'hurt': paint.mouth('hurt', w=1.1)}
        cr.decal('mouth', v, 'head', p(.94, 0, .755), (1, -.08, -.02), mouth * s, ims, extent=(1.5, 1.), n=44)


def gill(cr, bone, at, way, length, r=.055, barbs=6, reach=.23, bend=(0, 0, 0), cols=(PLUM, CORAL, ROSE), both=True):
    """One feathery stalk: a stem with soft barbs down both edges."""
    at, way, bend = vec(at), vec(way) / np.linalg.norm(way), vec(bend)
    P = lambda t: at + way * length * t + bend * length * t * t
    v = Volume()
    for a, b in zip(np.linspace(0, .85, 5), np.linspace(.2, 1, 5)):
        v.add(Limb(P(a), P(b), r * (1 - .55 * a), r * (1 - .55 * b)), bone, .03)
    side = np.cross(way, EYE_LOCAL)
    side /= np.linalg.norm(side)
    for k in range(barbs):
        t = .20 + .74 * k / (barbs - 1)
        d = P(t + .05) - P(t - .05)
        d /= np.linalg.norm(d)
        L = reach * (1.05 - .45 * t) * (.75 if k == 0 else 1)
        for s in (1, -1):
            v.add(Limb(P(t), P(t) + (side * s * .80 + d * .70) * L, r * .62, r * .20), bone, .02)
    d = P(1.) - P(.9)
    v.add(Limb(P(.96), P(1.) + d / np.linalg.norm(d) * reach * .8, r * .7, r * .12), bone, .03)

    def tint(V, N, C):
        t = np.clip(((V - at) @ way) / length, 0, 1)[:, None]
        e = np.clip(np.abs((V - at) @ side) / reach, 0, 1)[:, None]
        C = lin(cols[0]) + (lin(cols[1]) - lin(cols[0])) * np.clip(t * 2.2, 0, 1)
        return C + (lin(cols[2]) - C) * np.clip(e * .9 + t * .25 - .2, 0, 1)
    cr.skin('gill-' + bone, v, h=.014, tint=tint, line=.75)
    if both:
        f = Volume()
        f.parts = [(s.flip(), b[:-2] + '.L', k, c, x) for s, b, k, c, x in v.parts]
        m = np.array([1, -1, 1])
        cr.skin('gill-' + bone[:-2] + '.L', f, h=.014, tint=lambda V, N, C: tint(V * m, N * m, C), line=.75)


EYE_LOCAL = rot(0, 0, 50) @ EYE


def gills_sway(names, amp=5.):
    def f(clip, i, p):
        q = {}
        w = winding(clip, i)
        for k, b in enumerate(names):
            a = amp * wave(p, -.13 * k) if clip == 'idle' else -20 * w
            q[b + '.R'] = {'rot': (a, a * .6, 0)}
            q[b + '.L'] = {'rot': (-a, a * .6, 0)}
        return q
    return f


def blade(cr, name, pts, bones, up, low, n=6, r=.10, sweep=.9, tip=.4):
    """A tail fin: overlapping rays above and below the tail, so its edge is scalloped."""
    pts = np.asarray(pts, float)
    path = curve(*pts, n=12)
    v, lines = Volume(), []
    m = len(path) - 1
    for k in range(n + 1):
        t = .06 + .94 * k / n
        i = min(int(t * m), m - 1)
        at = path[i] + (path[i + 1] - path[i]) * (t * m - i)
        d = path[min(i + 2, m)] - path[max(i - 1, 0)]
        d /= np.linalg.norm(d)
        flat = -(EYE_LOCAL - d * (EYE_LOCAL @ d))      # always broadside to the camera
        flat /= np.linalg.norm(flat)
        u = np.cross(flat, d)
        b = bones[min(int(t * len(bones)), len(bones) - 1)]
        for s, L in ((1, up), (-1, low)):
            ln = L * np.sin(np.pi * (.16 + .70 * t)) ** .8
            if k == n:
                ln, w = tip, d
            else:
                w = d * sweep + u * s
                w /= np.linalg.norm(w)
            if ln < .06:
                continue
            v.add(Limb(at - d * .05, at + w * ln, r, .016, flat=(flat, .24)), b, .075)
            lines.append([at + w * ln * .30, at + w * ln * .88])
    for i in range(0, m - 2, 3):
        v.add(Limb(path[i], path[i + 3], .09, .09, flat=((0, 1, 0), .5)), bones[min(int(i / m * len(bones)), len(bones) - 1)], .1)
    ink = lambda V, N: .011 - np.min([_seg(V, a, c) for a, c in lines], 0)

    def tint(V, N, C):
        e = np.min([np.linalg.norm(V - q, axis=1) for q in path[::3]], 0)[:, None]
        return lin('#62c9dc') + (lin('#dcfff6') - lin('#62c9dc')) * np.clip((e - .08) / .30, 0, 1)
    return cr.skin(name, v, h=.017, tint=tint, layers=[(ink, '#4fb9d4')])


def _seg(V, a, c, q=None):
    """Distance to a segment, ignoring depth across the fin."""
    if q is None:
        ac = (c - a) / np.linalg.norm(c - a)
        q = EYE_LOCAL - ac * (EYE_LOCAL @ ac)
        q /= np.linalg.norm(q)
    W = V - a
    W = W - (W @ q)[:, None] * q
    ac = (c - a) - ((c - a) @ q) * q
    t = np.clip(W @ ac / (ac @ ac), 0, 1)
    return np.linalg.norm(W - t[:, None] * ac, axis=1)


def water():
    THEME.update(shade=(.44, .60, .74), deep=(.20, .32, .50), rim='#e6fff6', keep=.45)


def plipple():
    cr = Creature('axolotl', 1, height=262, turn=50)
    water()
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.1, 0, .45))
    cr.bone('head', 'body', (.10, 0, .74))
    cr.pair('front', 'root', (.10, -.36, .1))
    cr.pair('hind', 'root', (-.52, -.34, .1))
    tail = [(-.72, 0, .46), (-1.06, -.12, .52), (-1.36, -.26, .70), (-1.54, -.36, .98)]
    cr.chain('tail', 'body', tail)
    H = Head((.34, 0, .98))
    G = [((-.02, -.60, 1.18), (-.25, -.62, .95), .62, (-.15, -.1, -.10)), ((-.06, -.66, 1.00), (-.40, -1, .32), .60, (-.1, 0, .05)),
         ((-.06, -.60, .80), (-.40, -.9, -.18), .46, (-.1, 0, .22))]
    for k, g in enumerate(G):
        cr.pair(f'gill{k}', 'head', g[0])

    v = Volume()
    v.add(Ball((-.30, 0, .50), (.52, .44, .40)), 'body', .1, TEAL)
    v.add(Ball((.08, 0, .60), (.36, .42, .40)), 'body', .2, TEAL)
    H.build(v)
    for x, b in ((.14, 'front.R'), (-.50, 'hind.R')):
        v.add(Limb((x, -.30, .36), (x + .03, -.38, .14), .14, .12), b, .12, TEAL, both=True)
        for a in (-38, 0, 38):
            d = rot(0, 0, a - 18) @ vec((1, 0, 0))
            v.add(Limb(vec((x + .04, -.39, .085)), vec((x + .05, -.39, .065)) + d * .15, .085, .058), b, .04, TEAL, both=True)
    for j, (a, b) in enumerate(((.26, .20), (.20, .14), (.14, .05))):
        v.add(Limb(tail[j], tail[j + 1], a, b), f'tail{j}', .14, TEAL)
    blade(cr, 'tailfin', tail, ['tail0', 'tail1', 'tail2'], .50, .34, n=6, r=.11, tip=.42)
    # one curl of wet hair, because it thinks highly of itself
    tongue(v, H.p(.34, 0, 1.36), (.35, 0, 1), .56, .085, 'head', (-1.05, 0, -.25), k=.10, col=TEAL)

    belly = Volume().add(Ball((-.10, 0, .22), (.72, .34, .30)), 'body')
    dn = (0, 0, -1)
    spots = dots(v, [((.06, -.34, 2), 1., dn), ((.30, -.20, 2), .62, dn), ((-.10, -.10, 2), .7, dn), ((-.30, -1, .72), 1.), ((-.52, -1, .60), .66),
                     ((-.16, -1, .52), .55), ((.12, .34, 2), .8, dn), ((-.42, -1, .42), .5)], .085)
    cr.skin('body', v, h=.019, tint=wet(.1, 1.3), gloss=.55, layers=[
        (H.pale(), PALE, .02), (belly, PALE, .02), (spots, DEEP), (H.cheeks(), ROSE, .03)])
    for k, g in enumerate(G):
        gill(cr, f'gill{k}.R', g[0], g[1], g[2], bend=g[3])
    H.face(cr, v)
    cr.pose = also(lambda *a: trot(*a, amp=1.3), gills_sway([f'gill{k}' for k in range(3)]))
    cr.head = ((.26, 0, 1.06), .96)
    return cr


def gillgulp():
    cr = Creature('axolotl', 2, height=330, turn=46)
    water()
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (0, 0, .35))
    cr.bone('belly', 'body', (.05, 0, .72))
    cr.bone('head', 'body', (.05, 0, 1.30))
    cr.pair('foot', 'root', (.12, -.42, .1))
    cr.pair('arm', 'body', (.10, -.60, 1.10))
    tail = [(-.50, 0, .40), (-.92, -.18, .34), (-1.28, -.40, .52), (-1.50, -.54, .92)]
    cr.chain('tail', 'body', tail)
    H = Head((.24, 0, 1.62), 1.04, wide=1.06, jaw=.10)
    G = [((-.02, -.68, 1.92), (-.25, -.62, .95), .72, (-.15, -.1, -.10)), ((-.06, -.74, 1.72), (-.40, -1, .34), .72, (-.1, 0, .10)),
         ((-.06, -.68, 1.50), (-.40, -.9, -.20), .54, (-.1, 0, .25))]
    for k, g in enumerate(G):
        cr.pair(f'gill{k}', 'head', g[0])
    cr.bone('crest', 'head', (.05, 0, 2.0))

    v = Volume()
    v.add(Ball((.04, 0, .74), (.64, .68, .62)), 'belly', .1, TEAL)
    v.add(Ball((-.06, 0, 1.12), (.46, .54, .46)), 'body', .25, TEAL)
    H.build(v)
    v.add(Ball((.02, -.40, .30), (.32, .24, .24)), 'body', .12, TEAL, both=True)
    for a in (-40, 0, 40):
        d = rot(0, 0, a - 22) @ vec((1, 0, 0))
        v.add(Limb(vec((.16, -.46, .10)), vec((.18, -.46, .07)) + d * .24, .12, .07), 'foot.R', .05, TEAL, both=True)
    v.add(Limb((.10, -.56, 1.08), (.36, -.72, .84), .15, .115), 'arm.R', .12, TEAL, both=True)
    v.add(Limb((.36, -.72, .84), (.60, -.56, .82), .115, .095), 'arm.R', .06, TEAL, both=True)
    for a in (-34, 0, 34):
        d = rot(0, a * .9, 38) @ vec((1, 0, 0))
        v.add(Limb((.60, -.56, .82), vec((.60, -.56, .82)) + d * .15, .075, .05), 'arm.R', .04, TEAL, both=True)
    for j, (a, b) in enumerate(((.30, .24), (.24, .16), (.16, .06))):
        v.add(Limb(tail[j], tail[j + 1], a, b), f'tail{j}', .16, TEAL)
    blade(cr, 'tailfin', tail, ['tail0', 'tail1', 'tail2'], .58, .36, n=6, r=.12, tip=.46)

    gut = Volume().add(Ball((.42, 0, .66), (.50, .56, .54)), 'belly')
    ripple = strokes(v, [[(2, -.40, z + .07), (2, -.22, z), (2, 0, z - .03), (2, .22, z), (2, .40, z + .07)] for z in (.44, .62, .80)], .022, way=(-1, 0, 0))
    dn = (0, 0, -1)
    spots = dots(v, [((-.12, -2, 1.18), .9), ((-.26, -2, 1.0), .6), ((-.34, -2, .76), 1.1), ((-.14, -2, .62), .6), ((.0, -.40, 3), 1.0, dn), ((.26, -.24, 3), .6, dn),
                     ((.02, .42, 3), .9, dn), ((-.40, -2, .50), .7)], .095)
    cr.skin('body', v, h=.021, tint=wet(.1, 2.1), gloss=.55, layers=[
        (H.pale(), PALE, .02), (gut, PALE, .02), (spots, DEEP), (ripple, '#8fdde8'), (H.cheeks(), ROSE, .03)])

    # a sail from brow to nape
    c = Volume()
    root = vec((.10, 0, 1.96))
    rays = ((34, .50), (12, .72), (-10, .86), (-32, .88), (-54, .78), (-76, .60))
    webs = []
    for k, (a, L) in enumerate(rays):
        d = rot(0, a, 0) @ vec((0, 0, 1))
        at = root + [-.07 * k, 0, -.015 * k]
        c.add(Limb(at, at + d * L, .15, .014, flat=((0, 1, 0), .22)), 'crest', .06)
        webs.append((at + d * L * .30, at + d * L * .90))
    crest = lambda V, N, C: lin(PLUM) + (lin(CORAL) - lin(PLUM)) * np.clip((np.linalg.norm(V - (root + [-.2, 0, -.1]), axis=1)[:, None] - .15) / .5, 0, 1)
    webs = (lambda W: lambda V, N: .014 - np.min([_seg(V, a, c, vec((0, 1, 0))) for a, c in W], 0))(webs)
    cr.skin('crest', c, h=.017, tint=crest, layers=[(webs, PLUM)])
    for k, g in enumerate(G):
        gill(cr, f'gill{k}.R', g[0], g[1], g[2], r=.06, barbs=8, reach=.26, bend=g[3])
    H.face(cr, v, mouth=.46, lid=.44)
    cr.pose = also(also(stand, gills_sway([f'gill{k}' for k in range(3)])),
                   lambda c, i, p: {'crest': {'rot': (0, 4 * wave(p, -.2) if c == 'idle' else 16 * winding(c, i), 0)}})
    cr.head = ((.16, 0, 1.82), 1.0)
    return cr


def maelotl():
    cr = Creature('axolotl', 3, height=384, turn=46)
    water()
    cr.bone('root', None, (0, 0, 0))
    cr.bone('hips', 'root', (-.7, 0, .4))
    cr.bone('body', 'root', (-.05, 0, .5))
    cr.bone('chest', 'body', (.12, 0, 1.0))
    cr.bone('head', 'chest', (.10, 0, 1.86))
    cr.pair('front', 'chest', (.22, -.34, 1.10))
    cr.pair('hind', 'root', (-.52, -.40, .1))
    tail = [(-.92, -.02, .44), (-1.36, -.26, .34), (-1.72, -.58, .48), (-1.84, -.78, .92), (-1.66, -.84, 1.38)]
    cr.chain('tail', 'hips', tail)
    H = Head((.36, 0, 2.18), .94, wide=.98)

    v = Volume()
    spine = [(-.90, 0, .46), (-.46, .04, .46), (-.04, .02, .62), (.16, 0, 1.02), (.10, 0, 1.46), (.08, 0, 1.90)]
    rad = [.32, .40, .44, .42, .34, .30]
    for j, b in enumerate(('hips', 'hips', 'body', 'chest', 'chest')):
        v.add(Limb(spine[j], spine[j + 1], rad[j], rad[j + 1]), b, .16, TEAL)
    H.build(v)
    v.add(Ball((-.56, -.30, .34), (.30, .20, .28)), 'hips', .12, TEAL, both=True)
    for a in (-40, 0, 40):
        d = rot(0, 0, a - 20) @ vec((1, 0, 0))
        v.add(Limb((-.44, -.42, .10), vec((-.42, -.42, .07)) + d * .24, .12, .06), 'hind.R', .05, TEAL, both=True)
    v.add(Limb((.22, -.32, 1.12), (.42, -.56, .88), .15, .11), 'front.R', .12, TEAL, both=True)
    v.add(Limb((.42, -.56, .88), (.66, -.50, .96), .11, .09), 'front.R', .06, TEAL, both=True)
    for a in (-34, 0, 34):
        d = rot(0, a - 25, 10) @ vec((1, 0, 0))
        v.add(Limb((.66, -.50, .96), vec((.66, -.50, .96)) + d * .17, .075, .04), 'front.R', .04, TEAL, both=True)
    tr = [.32, .27, .21, .15, .05]
    for j in range(4):
        v.add(Limb(tail[j], tail[j + 1], tr[j], tr[j + 1]), f'tail{j}', .16, TEAL)
    blade(cr, 'tailfin', tail[1:], ['tail1', 'tail2', 'tail3'], .52, .46, n=7, r=.12, tip=.56)
    # a ragged fin down the whole back
    back = Volume()
    for (x, y, z, dx, dz, r, b) in ((-.10, 0, 1.84, -.44, .20, .15, 'chest'), (-.08, 0, 1.64, -.52, .14, .15, 'chest'), (-.12, 0, 1.42, -.54, .12, .15, 'chest'),
                                    (-.14, 0, 1.20, -.54, .18, .15, 'chest'), (-.24, 0, .98, -.50, .28, .15, 'body'), (-.46, 0, .82, -.40, .36, .15, 'hips'),
                                    (-.72, -.02, .74, -.34, .34, .14, 'hips'), (-.96, -.05, .68, -.30, .28, .12, 'tail0'), (-1.18, -.14, .60, -.28, .22, .10, 'tail0')):
        back.add(Limb((x, y, z), (x + dx, y - .02, z + dz), r, .014, flat=((0, 1, 0), .24)), b, .06)
    cr.skin('backfin', back, h=.017, tint=lambda V, N, C: lin('#8fe6ea') * np.ones_like(C))

    front = Volume()
    for a, b, ra, rb in (((.44, 0, 1.86), (.46, 0, 1.40), .24, .27), ((.46, 0, 1.40), (.50, 0, .90), .27, .30), ((.50, 0, .90), (.22, 0, .34), .30, .26), ((.2, 0, .24), (-.7, 0, .16), .22, .2)):
        front.add(Limb(a, b, ra, rb), 'chest', .1)
    whirl = strokes(v, [spiral((-.12, -3, .74), .33, 1.7, start=2.), spiral((-.70, -3, .60), .22, 1.5, start=.4),
                        spiral((-.02, -3, 1.42), .17, 1.5, start=1.2), [(-1.00, -3, .56), (-1.14, -3, .44), (-1.28, -3, .40), (-1.42, -3, .46)],
                        [(-.38, -3, .44), (-.28, -3, .32), (-.10, -3, .27), (.06, -3, .33)],
                        spiral(tuple(H.p(.04, -3., 1.06)), .16, 1.5, start=1.)], .030, way=(0, 1, 0))
    ribs = strokes(v, [[(2, -.22, z + .04), (2, 0, z - .01), (2, .22, z + .04)] for z in (.72, .92, 1.12, 1.32, 1.52)], .020, way=(-1, 0, 0))
    deepback = lambda V, N: np.where(V[:, 2] < 2., (-.02 - .5 * N[:, 2] * 0 - N[:, 0] * .10 + (N[:, 2] - .72) * .1), (N[:, 2] - .86) * .12 - np.maximum(V[:, 0] - .42, 0) * .2)
    cr.skin('body', v, h=.021, tint=wet(.1, 2.4), gloss=.55, layers=[
        (deepback, DEEP, .02), (H.pale(), PALE, .02), (front, PALE, .02), (ribs, '#8fdde8'), (whirl, '#e8fffb'), (H.cheeks(), ROSE, .03)])

    # the crown: gills all the way over the top of the head
    n = 5
    names = []
    for k in range(n):
        a = np.radians(8 + 118 * k / (n - 1))
        out = vec((-.42, -np.sin(a), np.cos(a)))
        at = H.p(-.02, -.62 * np.sin(a), .98 + .40 * np.cos(a))
        cr.pair(f'gill{k}', 'head', at)
        L = [.86, .84, .80, .72, .54][k]
        gill(cr, f'gill{k}.R', at, out, L, r=.056, barbs=8, reach=.25, bend=(-.14, 0, .10 if k < 3 else .28), cols=(NAVY, CORAL, ROSE))
        names.append(f'gill{k}')
    H.face(cr, v, mouth=.38, lid=.46, slope=.20)

    # rain that falls upwards
    def drop(k, at, b):
        d = Volume()
        d.add(Ball(at, .062), b, .05)
        d.add(Limb(at, at + [0, 0, -.16], .05, .008), b, .04)
        cr.skin(f'drop{k}', d, h=.012, gloss=.9, line=.8, tint=lambda V, N, C: lin('#7fdcf0') * np.ones_like(C))
    rain = floaters(cr, 'drop', [(.95, -.75, .62), (-.95, -.9, 1.45), (.95, .55, 1.25), (-.75, -1.0, 1.0), (-1.05, .3, 1.9)], drop, rise=.7)
    cr.pose = also(also(also(lambda *a: trot(*a, amp=1.), gills_sway(names, 4.)), rain), slither)
    cr.head = ((.20, 0, 2.34), 1.05)
    return cr


def slither(clip, i, p):
    if clip == 'idle':
        return {'body': {'loc': (0, .02 * wave(p), .012 * wave(p)), 'rot': (0, 1.2 * wave(p, .1), 2 * wave(p, .2))},
                'chest': {'rot': (1.6 * wave(p), 2 * wave(p, -.1), 0)}, 'front.R': {'rot': (0, 5 * wave(p, -.2), 0)}, 'front.L': {'rot': (0, 5 * wave(p, -.3), 0)}}
    w = winding(clip, i)
    return {'body': {'rot': (0, -4 * w, 0)}, 'chest': {'rot': (0, -14 * w, 0), 'loc': (-.05 * w, 0, 0)}, 'head': {'rot': (0, 8 * w, -8 * abs(w))},
            'front.R': {'rot': (0, 40 * w, 0), 'loc': (0, 0, 0)}, 'front.L': {'rot': (0, 40 * w, 0), 'loc': (0, 0, 0)}, 'hind.R': {'loc': (0, 0, 0), 'rot': (0, 0, 0)},
            'hind.L': {'loc': (0, 0, 0), 'rot': (0, 0, 0)}}
