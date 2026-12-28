"""Cindling, Smolderfox, Pyrevulp: a thieving fox whose tail is a banked fire."""
import numpy as np
from lib import *  # noqa: F401,F403
import paint

ORANGE, DEEP, CREAM, SOOT, RED = '#ff7a2f', '#d94a1c', '#ffe7bd', '#5a2418', '#b8321a'


def build(form):
    return {1: cindling, 2: smolderfox, 3: pyrevulp}[form]()


def coat(z0, z1, top=1.08, low=.80):
    """Slow painted fade from a deeper belly to a brighter back."""
    def f(V, N, C):
        t = np.clip((V[:, 2:3] - z0) / (z1 - z0), 0, 1)
        warm = lin('#ffb545')
        C = C * (low + (top - low) * t)
        return C + (warm - C) * (.16 * np.clip(N[:, 2:3], 0, 1) * t)
    return f


def face(cr, vol, eye_at, eye_n, eye_size, mouth_at, mouth_size, **kw):
    kw = {'iris': '#ffab2e', 'deep': '#3a130a', 'lidcol': '#d4551f', 'lid': .30, 'flick': False, 'slope': .30, **kw}
    for near, s in ((True, 1), (False, -1)):
        im = {st: paint.eye(near, st, **kw) for st in ('open', 'half', 'shut', 'hurt', 'fierce')}
        side = np.array([1, s, 1])
        cr.decal('eye.' + 'RL'[not near], vol, 'head', eye_at * side, eye_n * side, eye_size, im)
    ims = {k: paint.mouth(k) for k in ('smirk', 'open', 'hurt')}
    cr.decal('mouth', vol, 'head', mouth_at, (1, -.12, -.12), mouth_size, ims, extent=(1.5, 1.))


def cindling():
    cr = Creature('fox', 1, height=290, turn=50)
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.15, 0, .5))
    cr.bone('head', 'body', (.22, 0, .82))
    cr.pair('ear', 'head', (.18, -.40, 1.66))
    cr.pair('front', 'root', (.20, -.2, .1))
    cr.pair('hind', 'root', (-.46, -.22, .1))
    tail = [(-.60, -.02, .50), (-1.02, -.16, .52), (-1.40, -.36, .86), (-1.55, -.50, 1.32), (-1.42, -.50, 1.72)]
    cr.chain('tail', 'body', tail)

    v = Volume()
    v.add(Ball((-.40, 0, .56), (.36, .33, .33)), 'body', .1, ORANGE)
    v.add(Ball((.02, 0, .58), (.34, .31, .34)), 'body', .25, ORANGE)
    v.add(Limb((.10, 0, .66), (.24, 0, .95), .27, .30), 'body', .15, ORANGE)
    # head: a wide wedge, broad cheeks that end in points, a short snout
    v.add(Ball((.30, 0, 1.28), (.53, .69, .53)), 'head', .12, ORANGE)
    v.add(Limb((.32, -.42, 1.12), (.20, -.90, 1.00), .24, .03), 'head', .12, ORANGE, both=True)
    v.add(Limb((.34, -.38, 1.00), (.24, -.76, .76), .20, .025), 'head', .10, ORANGE, both=True)
    v.add(Limb((.62, 0, 1.10), (.93, 0, 1.06), .25, .125), 'head', .20, ORANGE)
    v.add(Ball((.72, 0, .97), (.22, .19, .11)), 'head', .10, CREAM)
    # ears: big leaves, thin, tilted out
    lean = ((1, -.30, .1), .40)
    v.add(Limb((.20, -.40, 1.66), (.15, -.56, 1.98), .19, .215, flat=lean), 'ear.R', .07, ORANGE, both=True)
    v.add(Limb((.15, -.56, 1.98), (.08, -.76, 2.40), .215, .03, flat=lean), 'ear.R', .05, ORANGE, both=True)
    # forelock, like a lick of flame
    v.add(Limb((.40, 0, 1.70), (.30, -.05, 1.98), .13, .02), 'head', .14, ORANGE)
    v.add(Limb((.34, .10, 1.70), (.12, .14, 1.92), .11, .02), 'head', .10, ORANGE)
    # chest ruff
    v.add(Limb((.30, 0, .84), (.46, -.02, .50), .20, .03), 'body', .16, ORANGE)
    v.add(Limb((.26, -.14, .82), (.36, -.24, .54), .14, .02), 'body', .12, ORANGE, both=True)
    # legs
    v.add(Limb((.16, -.17, .48), (.20, -.20, .14), .15, .115), 'front.R', .12, ORANGE, both=True)
    v.add(Ball((.26, -.20, .095), (.175, .135, .095)), 'front.R', .06, SOOT, both=True)
    v.add(Ball((-.44, -.20, .42), (.22, .15, .24)), 'body', .12, ORANGE, both=True)
    v.add(Limb((-.48, -.22, .34), (-.46, -.22, .14), .14, .115), 'hind.R', .12, ORANGE, both=True)
    v.add(Ball((-.40, -.22, .095), (.18, .135, .095)), 'hind.R', .06, SOOT, both=True)
    # tail: thin root, fat brush, pointed tip
    r = [.12, .21, .32, .35, .22]
    for j in range(4):
        v.add(Limb(tail[j], tail[j + 1], r[j], r[j + 1]), f'tail{j}', .12, ORANGE)
    v.add(Limb(tail[4], (-1.16, -.46, 2.06), .22, .02), 'tail4', .14, SOOT)
    v.add(Limb((-1.54, -.48, 1.24), (-1.96, -.66, 1.70), .22, .015), 'tail3', .10, ORANGE)
    v.add(Limb((-1.44, -.38, .88), (-1.94, -.58, 1.16), .22, .015), 'tail2', .10, ORANGE)
    v.add(Limb((-1.08, -.20, .58), (-1.56, -.36, .66), .18, .015), 'tail1', .10, ORANGE)
    v.add(Limb((-1.36, -.42, 1.40), (-1.02, -.40, 1.62), .20, .015), 'tail3', .10, ORANGE)

    muzzle = Volume().add(Ball((.80, 0, .90), (.42, .34, .25)), 'head')
    for s in (1, -1):
        muzzle.add(Limb((.40, -.52 * s, .96), (.24, -.86 * s, .92), .17, .06), 'head', .15)
        muzzle.add(Limb((.70, -.16 * s, .92), (.36, -.56 * s, .90), .16, .16), 'head', .15)
    inner = Volume()
    inner.add(Limb((.32, -.49, 1.83), (.29, -.59, 1.99), .10, .14, flat=((1, -.30, .1), .8)), 'ear.R', .03, both=True)
    inner.add(Limb((.29, -.59, 1.98), (.22, -.75, 2.29), .145, .015, flat=((1, -.30, .1), .8)), 'ear.R', .03, both=True)
    tips = Volume().add(Ball((.06, -.82, 2.50), (.40, .36, .30)), 'ear.R', both=True)
    socks = lambda V, N: np.where(V[:, 0] > -.75, .25 + .03 * np.sin(V[:, 0] * 30 + V[:, 1] * 18) - V[:, 2], -1)
    char = Volume().add(Ball((-1.27, -.48, 2.04), (.48, .5, .40)), 'tail4')
    bib = Volume().add(Ball((.48, 0, .58), (.30, .27, .36)), 'body')

    def ember(V, N):
        # the burnt tip glows from inside, in bands that follow its shape
        q = V - [-1.16, -.46, 2.06]
        return .17 - np.linalg.norm(q, axis=1) + .025 * np.sin(q[:, 1] * 40 + q[:, 0] * 25)

    fur = strokes(v, [
        [(-1.30, -.75, 1.05), (-1.42, -.8, 1.16), (-1.50, -.8, 1.32)], [(-1.16, -.7, 1.2), (-1.28, -.8, 1.34), (-1.34, -.8, 1.52)],
        [(-1.08, -.6, .72), (-1.24, -.6, .78), (-1.36, -.7, .90)], [(-1.55, -.8, 1.40), (-1.60, -.8, 1.52), (-1.62, -.8, 1.66)],
        [(-1.20, -.6, .92), (-1.34, -.7, 1.00), (-1.44, -.8, 1.10)], [(-.86, -.4, .56), (-1.0, -.4, .58), (-1.14, -.5, .64)],
        [(-.30, -.4, .74), (-.42, -.4, .72), (-.54, -.4, .64)], [(-.20, -.4, .62), (-.32, -.4, .58), (-.44, -.4, .50)],
        [(.42, -.1, 1.80), (.52, -.08, 1.74), (.62, -.06, 1.64)], [(.42, .1, 1.80), (.52, .08, 1.74), (.62, .06, 1.64)],
        [(.46, 0, 1.84), (.57, 0, 1.76), (.68, 0, 1.62)]], .020)
    toes = strokes(v, [[(x + .19, y + d, .13), (x + .23, y + d, .03)] for x, y in ((.26, -.2), (-.40, -.22), (.26, .2), (-.40, .22))
                       for d in (-.045, .045)], .016)
    cr.skin('fox', v, h=.019, tint=coat(.2, 1.7), layers=[
        (muzzle, CREAM), (inner, '#7a2c22'), (bib, CREAM), (socks, SOOT), (tips, SOOT), (char, SOOT), (ember, '#ffb545'), (fur, DEEP), (toes, INK)])

    nose = Volume().add(Ball((1.055, 0, 1.12), (.075, .095, .065)), 'head')
    cr.skin('nose', nose, h=.012, tint=lambda V, N, C: lin('#38191a') * np.ones_like(C), gloss=.9, line=.7)

    face(cr, v, np.array([.76, -.285, 1.33]), np.array([.93, -.36, .10]), .235,
         (1.0, 0, .955), .15)

    # the smoulder: small tongues of flame licking off the tail tip
    f = Volume()
    f.add(Limb((-1.22, -.48, 2.02), (-1.15, -.46, 2.22), .13, .10), 'tail4', .1)
    f.add(Limb((-1.15, -.46, 2.20), (-1.21, -.48, 2.62), .115, .01), 'tail4', .12)
    f.add(Limb((-1.12, -.44, 2.10), (-.94, -.40, 2.40), .09, .01), 'tail4', .08)
    f.add(Limb((-1.25, -.48, 2.10), (-1.45, -.54, 2.38), .08, .01), 'tail4', .08)
    cr.skin('flame', f, h=.014, heat=lambda V: .50 - .52 * np.clip((V[:, 2] - 2.04) / .52, 0, 1),
            deform=flicker((-1.2, -.46, 2.02), .07, .5))

    cr.pose = trot
    cr.head = ((.34, .02, 1.50), 1.0)
    return cr


class Head:
    """The Cindling head, moved and scaled, with a longer snout and ears for the grown forms."""

    def __init__(self, at, s=1., snout=0., ear=1., cheek=1.):
        self.at, self.s, self.snout, self.ear, self.cheek = vec(at), s, snout, ear, cheek

    def p(self, x, y, z):
        return self.at + self.s * (vec((x, y, z)) - [.30, 0, 1.28])

    def ears(self):
        """Root, middle and tip of the near ear."""
        a = vec((.20, -.40, 1.66))
        m, t = a + (vec((.15, -.56, 1.98)) - a) * self.ear, a + (vec((.08, -.76, 2.40)) - a) * self.ear
        return self.p(*a), self.p(*m), self.p(*t)

    def build(self, v):
        p, s, n, c = self.p, self.s, self.snout, self.cheek
        v.add(Ball(p(.30, 0, 1.28), vec((.53, .67, .52)) * s), 'head', .12, ORANGE)
        for a, b, ra, rb, k in (((.32, -.42, 1.12), (.20 - .10 * (c - 1), -.50 - .40 * c, 1.02), .24, .03, .12),
                                ((.34, -.38, 1.00), (.24 - .10 * (c - 1), -.38 - .38 * c, .78), .20, .025, .10)):
            v.add(Limb(p(*a), p(*b), ra * s, rb * s), 'head', k * s, ORANGE, both=True)
        v.add(Limb(p(.62, 0, 1.10), p(.93 + n, 0, 1.06), .25 * s, .125 * s), 'head', .20 * s, ORANGE)
        v.add(Ball(p(.72 + n * .6, 0, .97), vec((.22 + n * .5, .19, .11)) * s), 'head', .10 * s, CREAM)
        a, m, t = self.ears()
        lean = ((1, -.30, .1), .40)
        v.add(Limb(a, m, .19 * s, .215 * s, flat=lean), 'ear.R', .07 * s, ORANGE, both=True)
        v.add(Limb(m, t, .215 * s, .025 * s, flat=lean), 'ear.R', .05 * s, ORANGE, both=True)

    def masks(self):
        p, s, n = self.p, self.s, self.snout
        muzzle = Volume().add(Ball(p(.80 + n * .7, 0, .90), vec((.42 + n * .6, .34, .25)) * s), 'head')
        for y in (1, -1):
            muzzle.add(Limb(p(.40, -.52 * y, .96), p(.24, -.90 * y, .92), .17 * s, .09 * s), 'head', .15 * s)
            muzzle.add(Limb(p(.70, -.16 * y, .92), p(.36, -.56 * y, .90), .16 * s, .16 * s), 'head', .15 * s)
        a, m, t = self.ears()
        f = vec((.14, -.03, .01)) * s
        inner = Volume()
        inner.add(Limb(a + (m - a) * .5 + f, m + f, .10 * s, .14 * s, flat=((1, -.30, .1), .8)), 'ear.R', .03, both=True)
        inner.add(Limb(m + f, m + (t - m) * .78 + f, .14 * s, .015 * s, flat=((1, -.30, .1), .8)), 'ear.R', .03, both=True)
        return muzzle, inner

    def face(self, cr, v, **kw):
        p, s, n = self.p, self.s, self.snout
        nose = Volume().add(Ball(p(1.055 + n, 0, 1.12), vec((.075, .095, .065)) * s), 'head')
        cr.skin('nose', nose, h=.012, tint=lambda V, N, C: lin('#38191a') * np.ones_like(C), gloss=.9, line=.7)
        face(cr, v, p(.76, -.285, 1.33), np.array([.93, -.36, .10]), .235 * s, p(1.0 + n, 0, .955), .15 * s, **kw)


def legs(v, x, y, top, bone, thick, paw, col=ORANGE, bend=0., foot=SOOT):
    """Near and far leg. top is where it leaves the body."""
    mid = (x + bend, -y, top * .5)
    v.add(Limb((x - bend * .4, -y * .85, top), mid, thick * 1.25, thick), bone, .13, col, both=True)
    v.add(Limb(mid, (x, -y, .16), thick, thick * .85), bone, .08, col, both=True)
    v.add(Ball((x + paw * .4, -y, paw * .56), (paw, paw * .78, paw * .56)), bone, .06, foot, both=True)


def toes(v, spots, paw):
    return strokes(v, [[(x + paw * 1.12, y + d, paw * .8), (x + paw * 1.35, y + d, .03)] for x, y in spots
                       for d in (-paw * .27, paw * .27)], .017)


def flame_tail(cr, name, pts, r, seed, licks=5, size=1., root=0.):
    """A whole tail of fire, on its own chain of bones."""
    rng = np.random.default_rng(seed)
    pts = [vec(p) for p in pts]
    f = Volume()
    m = len(pts) - 1
    for j in range(m):
        ra, rb = r * [.55, .98, .92, .52][j], r * [.98, .92, .52, .02][j]
        f.add(Limb(pts[j], pts[j + 1], ra, max(rb, .012)), f'{name}{j}', .06)
    for k in range(licks):
        t = .14 + .60 * k / max(licks - 1, 1)
        j = min(int(t * m), m - 1)
        at = pts[j] + (pts[j + 1] - pts[j]) * (t * m - j)
        d = pts[j + 1] - pts[j]
        d /= np.linalg.norm(d)
        side = np.cross(d, EYE_LOCAL) * (1 if k % 2 else -1)
        tongue(f, at + side * r * .50 * (1 - t * .5), side * .62 + d, r * rng.uniform(2.3, 3.0) * size * (1 - .3 * t), r * .36, f'{name}{j}',
               bend=d * .45 - side * .30, k=.07, fat=.2)
    axis = np.cross(pts[-1] - pts[0], EYE_LOCAL)
    axis /= np.linalg.norm(axis)
    tall = np.linalg.norm(pts[-1] - pts[0])

    def sway(V, p):
        t = along(V, pts)
        ph = TAU * (p - t * 1.1)
        s = .075 * tall * t ** 1.3
        far = np.linalg.norm(V - np.stack([np.interp(t, np.linspace(0, 1, len(pts)), [q[i] for q in pts]) for i in range(3)], 1), axis=1)
        return V + ((np.sin(ph) * s) + np.sin(ph * 1. + far * 9) * far * .10)[:, None] * axis
    cr.skin(name + '-fire', f, h=.02, heat=lambda V: .50 + root - .66 * along(V, pts) ** 1.2, deform=sway)
    return f


EYE_LOCAL = rot(0, 0, 50) @ EYE


def smolderfox():
    cr = Creature('fox', 2, height=335, turn=50)
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.2, 0, .75))
    cr.bone('head', 'body', (.36, 0, 1.12))
    H = Head((.60, 0, 1.56), .93, snout=.13, ear=1.28, cheek=1.35)
    cr.pair('ear', 'head', H.ears()[0])
    cr.pair('front', 'root', (.28, -.2, .1))
    cr.pair('hind', 'root', (-.80, -.22, .1))
    tail = [(-.98, -.02, .86), (-1.42, -.20, .92), (-1.80, -.42, 1.24), (-1.88, -.52, 1.76), (-1.66, -.50, 2.36)]
    cr.chain('tail', 'body', tail)

    v = Volume()
    v.add(Ball((-.66, 0, .80), (.40, .31, .30)), 'body', .1, ORANGE)
    v.add(Limb((-.55, 0, .80), (.10, 0, .84), .27, .32), 'body', .2, ORANGE)
    v.add(Limb((.14, 0, .92), (.44, 0, 1.28), .30, .26), 'body', .18, ORANGE)
    H.build(v)
    # swept-back forelock and a ragged ruff
    tongue(v, H.p(.42, 0, 1.70), (-.35, -.1, 1), .46, .13, 'head', (-.45, 0, 0), k=.12, col=ORANGE)
    tongue(v, H.p(.30, .10, 1.70), (-.7, .1, .8), .42, .11, 'head', (-.35, 0, 0), k=.10, col=ORANGE)
    tongue(v, (.42, 0, 1.02), (.45, 0, -1), .50, .17, 'body', (-.1, 0, 0), k=.14, col=ORANGE)
    tongue(v, (.34, -.18, 1.02), (.25, -.35, -1), .46, .14, 'body', k=.12, col=ORANGE, both=True)
    tongue(v, (.02, -.14, 1.06), (-.8, -.25, .35), .42, .13, 'body', (0, 0, -.2), k=.12, col=ORANGE, both=True)
    legs(v, .26, .19, .68, 'front.R', .125, .165)
    v.add(Ball((-.74, -.19, .66), (.24, .15, .28)), 'body', .12, ORANGE, both=True)
    legs(v, -.82, .21, .56, 'hind.R', .115, .165, bend=-.07)
    for j, (ra, rb) in enumerate(((.13, .20), (.20, .27))):
        v.add(Limb(tail[j], tail[j + 1], ra, rb), f'tail{j}', .12, ORANGE)
    tongue(v, tail[2], (-.2, -.1, 1), .26, .20, 'tail2', k=.12, col=SOOT)
    tongue(v, (-1.55, -.28, 1.02), (-1, -.3, .35), .55, .17, 'tail1', (0, 0, .3), k=.1, col=SOOT)

    muzzle, inner = H.masks()
    a, m, t = H.ears()
    singe = lambda V, N: np.where(np.abs(V[:, 1]) > .3, V[:, 2] - (t[2] - .40 * (t[2] - a[2])) - .045 * np.abs(((V[:, 1] * 9) % 1) - .5) * 4, -1)
    hot = lambda V, N: .028 - np.abs(singe(V, N) + .012)
    socks = lambda V, N: np.where(np.abs(V[:, 0] + .3) < 1.0, .42 + .06 * np.abs(((V[:, 0] * 7 + V[:, 1] * 3) % 1) - .5) * 4 - V[:, 2], -1)
    cuff = lambda V, N: np.where(np.abs(V[:, 0] + .3) < 1.0, .024 - np.abs(socks(V, N) + .01), -1)
    bib = Volume().add(Ball((.62, 0, .82), (.36, .27, .46)), 'body')
    burnt = lambda V, N: np.where(V[:, 0] < -1.0, along(V, tail) - .33 + .035 * np.sin(V[:, 2] * 26 + V[:, 1] * 15), -1)
    glowline = lambda V, N: np.where(V[:, 0] < -1.0, .018 - np.abs(burnt(V, N) + .012), -1)
    fur = strokes(v, [
        [(-.10, -.4, 1.02), (-.26, -.4, .98), (-.40, -.4, .88)], [(-.30, -.4, .92), (-.44, -.4, .88), (-.58, -.4, .78)],
        [(-.56, -.4, .96), (-.72, -.4, .92), (-.86, -.4, .82)], [(.02, -.4, .80), (-.12, -.4, .74), (-.24, -.4, .66)],
        *[[H.p(.42, y, 1.80), H.p(.54, y * .8, 1.72), H.p(.66, y * .6, 1.58)] for y in (-.12, 0, .12)],
        *[[H.p(.42, -.6 * y, 1.20), H.p(.30, -.72 * y, 1.16), H.p(.18, -.80 * y, 1.10)] for y in (1, -1)]], .021)
    tk = toes(v, [(x, y * k) for x, y in ((.26, .19), (-.82, .21)) for k in (1, -1)], .165)
    cr.skin('fox', v, h=.02, tint=coat(.3, 2.0), layers=[
        (muzzle, CREAM), (inner, '#7a2c22'), (bib, CREAM), (fur, DEEP), (lambda V, N: np.maximum(np.maximum(socks(V, N), singe(V, N)), burnt(V, N)), SOOT),
        (lambda V, N: np.maximum(np.maximum(cuff(V, N), hot(V, N)), glowline(V, N)), '#ffb545'), (tk, INK)])
    H.face(cr, v, lid=.38, slope=.36)
    flame_tail(cr, 'tail', [(-1.62, -.30, 1.02), (-1.86, -.45, 1.34), (-1.94, -.54, 1.76), (-1.80, -.54, 2.22), (-1.44, -.48, 2.84)], .31, 4, licks=7)
    cr.pose = lambda *a: trot(*a, amp=.7)
    cr.head = (tuple(H.p(.32, .02, 1.50)), .98)
    return cr


def pyrevulp():
    cr = Creature('fox', 3, height=378, turn=48)
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.2, 0, 1.05))
    cr.bone('head', 'body', (.42, 0, 1.72))
    H = Head((.72, 0, 2.16), .98, snout=.20, ear=1.22, cheek=1.25)
    cr.pair('ear', 'head', H.ears()[0])
    cr.pair('front', 'root', (.36, -.24, .1))
    cr.pair('hind', 'root', (-.80, -.26, .1))
    cr.bone('mane', 'body', (.36, 0, 1.6))

    v = Volume()
    v.add(Ball((-.62, 0, 1.06), (.44, .34, .36)), 'body', .1, ORANGE)
    v.add(Limb((-.5, 0, 1.08), (.14, 0, 1.20), .32, .42), 'body', .2, ORANGE)
    v.add(Limb((.20, 0, 1.34), (.54, 0, 1.88), .40, .28), 'body', .2, ORANGE)
    H.build(v)
    tongue(v, (.52, 0, 1.44), (.35, 0, -1), .62, .21, 'body', (-.15, 0, 0), k=.16, col=ORANGE)
    tongue(v, (.44, -.22, 1.40), (.2, -.3, -1), .56, .17, 'body', k=.14, col=ORANGE, both=True)
    legs(v, .34, .25, 1.0, 'front.R', .15, .20)
    v.add(Ball((-.72, -.23, .92), (.30, .18, .38)), 'body', .12, ORANGE, both=True)
    legs(v, -.84, .25, .80, 'hind.R', .135, .20, bend=-.10)

    muzzle, inner = H.masks()
    a, m, t = H.ears()
    ears = lambda V, N: np.where((np.abs(V[:, 1]) > .3) & (V[:, 2] > 2.3), V[:, 2] - (t[2] - .42 * (t[2] - a[2])) + .03 * np.sin(V[:, 1] * 40), -1)
    licks = lambda V: .13 * np.abs(((np.arctan2(V[:, 1] - np.sign(V[:, 1]) * .25, V[:, 0] - np.where(V[:, 0] > -.2, .34, -.84)) / TAU * 5) % 1) - .5) * 2
    socks = lambda V, N: .50 + licks(V) * 1.6 - V[:, 2]
    cuff = lambda V, N: np.minimum(.62 + licks(V) * 1.7 - V[:, 2], 1)
    bib = Volume().add(Ball((.78, 0, 1.22), (.42, .32, .66)), 'body')
    fur = strokes(v, [
        [(-.10, -.5, 1.34), (-.28, -.5, 1.30), (-.44, -.5, 1.18)], [(-.30, -.5, 1.20), (-.46, -.5, 1.14), (-.60, -.5, 1.02)],
        [(-.60, -.5, 1.26), (-.78, -.5, 1.20), (-.92, -.5, 1.06)], [(.06, -.5, 1.12), (-.10, -.5, 1.06), (-.24, -.5, .94)],
        [(-.70, -.5, 1.04), (-.84, -.5, .96), (-.92, -.5, .84)],
        *[[H.p(.42, -.62 * y, 1.20), H.p(.30, -.74 * y, 1.16), H.p(.18, -.84 * y, 1.10)] for y in (1, -1)]], .024)
    # a flame mark on the brow
    brow = Volume()
    for q in (((.80, 0, 1.52), (.62, 0, 1.80), .09, .015), ((.77, -.09, 1.58), (.62, -.22, 1.79), .055, .012), ((.77, .09, 1.58), (.62, .22, 1.79), .055, .012)):
        brow.add(Limb(H.p(*q[0]), H.p(*q[1]), q[2], q[3]), 'head', .04)
    tk = toes(v, [(x, y * k) for x, y in ((.34, .25), (-.84, .25)) for k in (1, -1)], .20)
    cr.skin('fox', v, h=.021, tint=coat(.4, 2.5), layers=[
        (muzzle, CREAM), (inner, '#7a2c22'), (bib, CREAM), (fur, DEEP), (cuff, '#ffb545'),
        (lambda V, N: np.maximum(socks(V, N), ears(V, N)), SOOT), (lambda V, N: np.maximum(-brow.d(V), -9), '#ffd36b'), (tk, INK)])
    H.face(cr, v, lid=.40, slope=.34)

    # the mane: a collar of fire behind the face, longest at the crown and nape
    f = Volume()
    c = vec((.40, 0, 1.92))
    rng = np.random.default_rng(7)
    f.add(Ball(c + [-.14, 0, -.06], (.36, .60, .66)), 'mane', .1)
    for k, ang in enumerate(np.linspace(-148, 148, 13)):
        w = np.radians(ang)
        out = vec((0, np.sin(w), np.cos(w)))
        L = (.98 - .30 * abs(ang) / 148) * rng.uniform(.86, 1.08)
        tongue(f, c + [-.16, 0, -.04] + out * [1, .42, .48], out + [-.55, 0, .12], L, .20, 'mane', bend=(-.42, 0, .30), k=.10)
    for y, z in ((-.16, 1.62), (.16, 1.62), (0, 1.80), (0, 1.48)):
        tongue(f, (.02, y, z), (-1, y, .12), .80, .22, 'mane', (0, 0, .34), k=.12)

    def sway(V, p):
        q = V - c
        d = np.clip(np.linalg.norm(q * [1, 1, 1], axis=1) - .55, 0, 1)
        an = np.arctan2(q[:, 1], q[:, 2])
        ph = TAU * p - d * 6
        s = .10 * d
        return V + np.stack([np.sin(ph + an * 2) * s, np.cos(ph + an * 3) * s, np.sin(ph + an) * s], 1)
    cr.skin('mane-fire', f, h=.021, heat=lambda V: .46 - .72 * np.clip((np.linalg.norm(V - c, axis=1) - .55) / .75, 0, 1), deform=sway)

    fans = {'tailA': [(-.94, -.04, 1.16), (-1.30, -.40, 1.06), (-1.68, -.74, 1.26), (-1.92, -.92, 1.66), (-1.94, -.98, 2.20)],
            'tailB': [(-.94, 0, 1.22), (-1.32, -.20, 1.42), (-1.58, -.40, 1.86), (-1.64, -.50, 2.34), (-1.46, -.50, 2.90)],
            'tailC': [(-.94, .06, 1.22), (-1.30, .14, 1.56), (-1.40, .20, 2.08), (-1.24, .22, 2.58), (-.92, .20, 3.02)]}
    for k, (name, pts) in enumerate(fans.items()):
        cr.chain(name, 'body', pts)
        flame_tail(cr, name, pts, .26, 11 + k, licks=6, root=.02)
    cr.pose = lambda *a: trot(*a, amp=.45)
    cr.head = (tuple(H.p(.30, .02, 1.46)), 1.05)
    return cr


def trot(clip, i, p, amp=1., tails=('tail', 'tailA', 'tailB', 'tailC')):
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
