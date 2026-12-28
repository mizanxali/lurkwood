"""Pebblit, Cragmole, Terramaw: a mole that wears what it digs up."""
import numpy as np
from lib import *  # noqa: F401,F403
import paint

FUR, DARK, TAN, SKIN, CLAW = '#8d6049', '#5e3b30', '#ecd0a0', '#f2a08f', '#f6e8cc'
STONE, SLATE, SAND = '#b9ab97', '#94897c', '#cfb48a'
MOSSY = '#7fae4c'


def build(form):
    return {1: pebblit, 2: cragmole, 3: terramaw}[form]()


def coat(z0, z1, low=.78, top=1.10):
    def f(V, N, C):
        t = np.clip((V[:, 2:3] - z0) / (z1 - z0), 0, 1)
        C = C * (low + (top - low) * t)
        return C + (lin('#d79a68') - C) * (.22 * np.clip(N[:, 2:3], 0, 1) * t)
    return f


class Head:
    """Barrel head with a long pink-tipped snout. Designed around (.10, 0, 1.04)."""

    def __init__(self, at, s=1., snout=0., jaw=0.):
        self.at, self.s, self.snout, self.jaw = vec(at), s, snout, jaw

    def p(self, x, y, z):
        return self.at + self.s * (vec((x, y, z)) - [.10, 0, 1.04])

    def build(self, v, bone='head'):
        p, s, n, j = self.p, self.s, self.snout, self.jaw
        v.add(Ball(p(.08, 0, 1.06), vec((.46, .50, .43)) * s), bone, .16, FUR)
        v.add(Limb(p(.32, 0, 1.00), p(.68 + n, 0, 1.04), .27 * s, .155 * s), bone, .18, FUR)
        v.add(Ball(p(.46 + n * .4, 0, .82 - j), vec((.25 + n * .3, .24 + j * .4, .12 + j * .4)) * s), bone, .12, TAN)
        v.add(Limb(p(.16, -.36, .92), p(-.02, -.62, .82), .18 * s, .02 * s), bone, .14, FUR, both=True)
        v.add(Limb(p(.18, -.34, .82), p(.04, -.54, .66), .15 * s, .02 * s), bone, .10, FUR, both=True)

    def pale(self):
        p, s, n, j = self.p, self.s, self.snout, self.jaw
        v = Volume().add(Ball(p(.62 + n, 0, .86 - j * .8), vec((.40 + n * .4, .32 + j * .5, .17 + j * .8)) * s), 'head')
        v.add(Ball(p(.36, -.30, .86), vec((.18, .20, .12)) * s), 'head', .12, both=True)
        return v

    def patch(self):
        """Darker fur around the eyes, a burglar's mask."""
        p, s = self.p, self.s
        return Volume().add(Ball(p(.50, -.31, 1.20), vec((.26, .25, .21)) * s), 'head', both=True)

    def face(self, cr, v, mouth='smirk', **kw):
        p, s, n, j = self.p, self.s, self.snout, self.jaw
        kw = {'iris': '#ffb545', 'deep': '#2a130c', 'lidcol': '#6b4436', 'lid': .34, 'slope': .24, 'flick': False, 'look': (.12, -.02),
              'shape': (.98, .98), **kw}
        for near, y in ((True, 1), (False, -1)):
            im = {st: paint.eye(near, st, **kw) for st in ('open', 'half', 'shut', 'hurt', 'fierce')}
            cr.decal('eye.' + 'RL'[not near], v, 'head', p(.50, -.255 * y, 1.21), (.94, -.33 * y, .16), .190 * s, im)
        nose = Volume().add(Ball(p(.83 + n, 0, 1.075), vec((.125, .145, .115)) * s), 'head')
        nose.add(Ball(p(.90 + n, -.06, 1.06), vec((.06, .05, .05)) * s), 'head', .03, both=True)
        nostril = Volume().add(Ball(p(.965 + n, -.065, 1.055), vec((.03, .028, .022)) * s), 'head', both=True)
        cr.skin('nose', nose, h=.013, gloss=.9, line=.85, tint=lambda V, N, C: lin('#f08c86') * np.ones_like(C), layers=[(nostril, '#8a3a40')])
        im = {'smirk': paint.mouth('smirk', fangs=1) if mouth == 'smirk' else paint.mouth('underbite', w=1.05, thick=.075),
              'open': paint.mouth('grin', fangs=3 if mouth == 'maw' else 2, w=1.1), 'hurt': paint.mouth('hurt')}
        cr.decal('mouth', v, 'head', p(.72 + n * .8, 0, .845 - j * .7), (1, -.16, -.12), (.17 + j * .95) * s, im, extent=(1.5, 1.))


def claws(cr, name, bone, at, way, n, length, r, spread, down=(0, 0, -.25), across=(0, 1, 0), cols=('#d9c19a', '#fffaf0'), both=True):
    """A row of digging claws, fanned out."""
    at, way, across = vec(at), vec(way) / np.linalg.norm(way), vec(across)
    for k in range(n):
        f = (k - (n - 1) / 2) / max((n - 1) / 2, 1)
        a = at + across * f * spread
        d = way + across * f * .38
        L = length * (1 - .16 * f * f)
        cr.tube(f'{name}{k}', [a, a + d * L * .55, a + d * L + vec(down) * L], lambda t: r * (1 - t ** 2.2) + .006, bone, cols, seg=12, n=14, both=both, line=.8,
                flat=.75, up=(0, 0, 1))


def pebblit():
    cr = Creature('mole', 1, height=262, turn=52)
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.05, 0, .3))
    cr.bone('head', 'body', (.02, 0, .86))
    cr.pair('foot', 'root', (.16, -.3, .1))
    cr.pair('arm', 'body', (.12, -.44, .74))
    H = Head((.12, 0, 1.10))

    v = Volume()
    v.add(Ball((-.06, 0, .58), (.50, .51, .52)), 'body', .1, FUR)
    v.add(Ball((-.02, 0, .86), (.44, .47, .40)), 'body', .25, FUR)
    H.build(v)
    v.add(Limb((.10, -.42, .74), (.36, -.56, .52), .15, .12), 'arm.R', .10, FUR, both=True)
    v.add(Ball((.46, -.54, .48), (.165, .145, .115)), 'arm.R', .05, SKIN, both=True)
    v.add(Ball((.20, -.28, .09), (.24, .15, .09)), 'foot.R', .06, SKIN, both=True)
    for y in (-.36, -.28, -.20):
        v.add(Ball((.41, y, .075), (.07, .042, .055)), 'foot.R', .025, SKIN, both=True)
    v.add(Limb((-.46, 0, .24), (-.74, -.10, .20), .09, .045), 'body', .06, SKIN)
    # cowlick
    tongue(v, H.p(.20, .02, 1.44), (.3, 0, 1), .34, .052, 'head', (-.7, 0, 0), k=.10, col=FUR)
    tongue(v, H.p(.12, -.06, 1.44), (-.2, -.2, 1), .30, .045, 'head', (-.6, -.1, 0), k=.08, col=FUR)

    bib = Volume().add(Ball((.36, 0, .48), (.28, .33, .36)), 'body')
    fur = strokes(v, [[(x, -2, z), (x - .05, -2, z - .07), (x - .07, -2, z - .15)] for x, z in ((-.10, .60), (.0, .50), (-.12, .42), (.02, .34), (-.22, .32))], .017, way=(0, 1, 0))
    cr.skin('body', v, h=.019, tint=coat(.1, 1.5), layers=[
        (H.patch(), DARK), (H.pale(), TAN), (bib, TAN), (fur, DARK)])
    H.face(cr, v)
    claws(cr, 'claw', 'arm.R', (.56, -.54, .46), (1, .10, -.15), 4, .17, .040, .10)

    # a back full of pebbles, sorted by nobody
    k = 0
    for el, azs, r in ((-22, (-60, -20, 20, 58), .17), (4, (-80, -40, 0, 40, 78), .20), (32, (-66, -22, 24, 66), .205), (60, (-58, 0, 60), .19), (84, (30,), .17)):
        for az in azs:
            a, e = np.radians(az), np.radians(el)
            g = vec((-np.cos(a) * np.cos(e), -np.sin(a) * np.cos(e), np.sin(e)))
            P = v.march(np.asarray([vec((-.06, 0, .76)) + g * 1.4], F), -g, far=3.)[0][0]
            j = r * (.90 + .22 * ((k * 7) % 5) / 4)
            rock(cr, f'peb{k}', 'body' if el < 50 else 'head', P + g * .01, (j, j * 1.05, j * .92), 20 + k, (STONE, SAND, SLATE)[(k * 2 + k // 5) % 3],
                 moss=MOSSY if k in (8, 14, 16) else None, n=15, bevel=.022)
            k += 1

    # its favourite shiny one
    cr.bone('gem', 'arm.R', (.62, -.42, .60))
    crystal(cr, 'gem', 'gem', (.62, -.44, .54), (.25, .1, 1), .34, .105)

    def shuffle(clip, i, p):
        if clip == 'idle':
            return {'arm.R': {'rot': (0, -4 + 5 * wave(p, -.1), 0)}, 'gem': {'rot': (0, 8 * wave(p, .1), 25 * wave(p, .2))}, 'head': {'rot': (2 * wave(p, .1), 2.4 * wave(p, -.1), 3 * wave(p, .25))}}
        return {}
    cr.pose = also(stand, shuffle)
    cr.head = ((.08, 0, 1.10), .86)
    return cr


def cragmole():
    cr = Creature('mole', 2, height=278, turn=52)
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.2, 0, .6))
    cr.bone('head', 'body', (.36, 0, .96))
    cr.pair('front', 'root', (.36, -.5, .2))
    cr.pair('hind', 'root', (-.62, -.36, .1))
    H = Head((.52, 0, 1.06), .98, snout=.06)

    v = Volume()
    v.add(Ball((-.50, 0, .66), (.52, .50, .46)), 'body', .1, FUR)
    v.add(Ball((.06, 0, .80), (.50, .54, .48)), 'body', .25, FUR)
    H.build(v)
    v.add(Ball((.16, -.42, .74), (.28, .24, .30)), 'body', .14, FUR, both=True)
    v.add(Limb((.18, -.50, .66), (.40, -.60, .24), .22, .17), 'front.R', .14, FUR, both=True)
    v.add(Ball((.50, -.60, .17), (.23, .22, .15)), 'front.R', .06, SKIN, both=True)
    v.add(Ball((-.58, -.36, .36), (.28, .18, .28)), 'body', .12, FUR, both=True)
    v.add(Ball((-.46, -.40, .10), (.24, .16, .10)), 'hind.R', .10, SKIN, both=True)
    for y in (-.48, -.40, -.32):
        v.add(Ball((-.25, y, .08), (.08, .045, .06)), 'hind.R', .025, SKIN, both=True)
    v.add(Limb((-.94, 0, .50), (-1.30, -.14, .40), .12, .05), 'body', .08, SKIN)
    belly = Volume().add(Ball((-.05, 0, .30), (.70, .36, .22)), 'body').add(Ball((.40, 0, .60), (.26, .34, .32)), 'body', .1)
    fur = strokes(v, [[(x, -2, z), (x - .07, -2, z - .06), (x - .11, -2, z - .15)] for x, z in ((-.30, .56), (-.16, .46), (-.44, .44), (-.04, .60), (-.66, .52), (-.52, .30))], .020, way=(0, 1, 0))
    cr.skin('body', v, h=.02, tint=coat(.1, 1.5), layers=[
        (H.patch(), DARK), (H.pale(), TAN), (belly, TAN), (fur, DARK)])
    H.face(cr, v, lid=.40, slope=.40)
    claws(cr, 'claw', 'front.R', (.64, -.60, .17), (1, 0, -.05), 4, .33, .066, .16, down=(0, 0, -.22), cols=('#a08a74', '#f6e8cc'))

    # plates down the back like roof tiles, the last row standing up
    rows = [(.30, 1.24, .30, .13, -8, 1.0), (.02, 1.32, .36, .15, -4, 1.12), (-.30, 1.28, .38, .16, 10, 1.15), (-.62, 1.14, .36, .15, 26, 1.05), (-.90, .90, .30, .13, 48, .9)]
    for k, (x, z, rx, rz, tilt, w) in enumerate(rows):
        rock(cr, f'mid{k}', 'body' if k else 'body', (x, 0, z), (rx * .78, .26 * w, rz * 1.35), 40 + k, (STONE, SAND)[k % 2], turn=(0, -tilt - 14, 0), n=13, moss=MOSSY if k in (1, 3) else None)
        rock(cr, f'side{k}', 'body', (x - .06, -.36 * w, z - .16), (rx * .70, .22, rz * 1.35), 60 + k, (SLATE, STONE)[k % 2], turn=(34, -tilt - 10, 0), n=13, both=True)
        if 0 < k < 4:
            rock(cr, f'low{k}', 'body', (x - .08, -.54 * w, z - .42), (rx * .56, .15, rz * 1.35), 80 + k, (SAND, SLATE)[k % 2], turn=(66, -tilt, 0), n=13, both=True)
    # a stone brow, which is most of its expression
    rock(cr, 'brow', 'head', H.p(.22, 0, 1.49), (.27, .36, .13), 7, STONE, turn=(0, 16, 0), n=15, moss=MOSSY)
    rock(cr, 'brow2', 'head', H.p(-.10, 0, 1.50), (.24, .33, .15), 9, SLATE, turn=(0, -10, 0), n=14)
    rock(cr, 'knuckle', 'front.R', (.36, -.68, .40), (.17, .14, .16), 15, SLATE, both=True)
    cr.pose = also(lambda *a: trot(*a, amp=1.), heavy)
    cr.head = (tuple(H.p(.10, 0, 1.10)), .92)
    return cr


def heavy(clip, i, p):
    if clip == 'idle':
        return {'head': {'rot': (1.2 * wave(p, .1), 2.6 * wave(p, -.12), 2 * wave(p, .3))}, 'crystals': {'rot': (0, .8 * wave(p, -.2), 0)}}
    w = winding(clip, i)
    return {'front.R': {'loc': (-.30 * min(w, 0) - .10 * max(w, 0), 0, -.34 * min(w, 0) * (i == 2) + .10 * max(w, 0) * (clip == 'attack')), 'rot': (0, 26 * min(w, 0) * (i == 2) - 14 * max(w, 0), 0)},
            'front.L': {'loc': (-.10 * min(w, 0), 0, 0), 'rot': (0, 0, 0)}}


def terramaw():
    cr = Creature('mole', 3, height=380, turn=50)
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.4, 0, .8))
    cr.bone('head', 'body', (.44, 0, 1.36))
    cr.pair('front', 'root', (.40, -.9, .3))
    cr.pair('hind', 'root', (-.66, -.42, .1))
    cr.bone('crystals', 'body', (-.2, 0, 1.6))
    H = Head((.70, 0, 1.36), 1.02, snout=.02, jaw=.12)

    v = Volume()
    v.add(Ball((-.54, 0, .84), (.50, .52, .48)), 'body', .1, FUR)
    v.add(Ball((.02, 0, 1.30), (.66, .74, .62)), 'body', .3, FUR)
    H.build(v)
    # arms like tree trunks, resting on their knuckles
    v.add(Ball((.10, -.66, 1.36), (.36, .32, .38)), 'body', .16, FUR, both=True)
    v.add(Limb((.14, -.78, 1.22), (.34, -.96, .74), .29, .23), 'front.R', .16, FUR, both=True)
    v.add(Limb((.34, -.96, .74), (.50, -.92, .32), .23, .25), 'front.R', .08, FUR, both=True)
    v.add(Ball((.58, -.92, .22), (.29, .28, .21)), 'front.R', .06, SKIN, both=True)
    v.add(Ball((-.62, -.40, .52), (.34, .24, .38)), 'body', .14, FUR, both=True)
    v.add(Ball((-.50, -.46, .12), (.30, .20, .12)), 'hind.R', .12, SKIN, both=True)
    for y in (-.57, -.46, -.35):
        v.add(Ball((-.24, y, .095), (.09, .055, .07)), 'hind.R', .03, SKIN, both=True)
    v.add(Limb((-.96, 0, .56), (-1.30, -.16, .42), .14, .06), 'body', .10, SKIN)
    # shaggy elbows and chest
    for at, d, L in (((.26, -1.10, .92), (-.5, -.5, -.8), .30), ((.18, -1.08, 1.06), (-.6, -.5, -.6), .32), ((.36, -1.12, .76), (-.3, -.5, -.9), .24)):
        tongue(v, at, d, L, .11, 'front.R', k=.08, col=FUR, both=True)

    chest = Volume().add(Ball((.48, 0, .92), (.36, .42, .40)), 'body').add(Ball((-.10, 0, .60), (.60, .42, .24)), 'body', .1)
    fur = strokes(v, [[(x, -3, z), (x - .08, -3, z - .08), (x - .12, -3, z - .19)] for x, z in
                      ((-.36, 1.04), (-.20, .92), (-.52, .92), (-.70, .94), (-.42, .74), (-.62, .68), (.10, 1.56), (.24, 1.46), (.14, 1.34), (.30, 1.24), (.30, 1.0), (.42, .84))], .024, way=(0, 1, 0))
    cr.skin('body', v, h=.023, tint=coat(.1, 1.9), layers=[
        (H.patch(), DARK), (H.pale(), TAN), (chest, TAN), (fur, DARK)])
    H.face(cr, v, mouth='maw', lid=.44, slope=.42)
    claws(cr, 'claw', 'front.R', (.76, -.92, .22), (1, .02, -.06), 4, .46, .092, .20, down=(0, 0, -.22), cols=('#7d7266', '#efe2c8'))
    rock(cr, 'gaunt', 'front.R', (.38, -1.10, .56), (.21, .15, .26), 15, STONE, both=True, turn=(0, -16, 0))
    rock(cr, 'gaunt2', 'front.R', (.62, -1.06, .38), (.18, .14, .15), 18, SLATE, both=True)
    rock(cr, 'should', 'body', (.06, -.86, 1.62), (.30, .22, .24), 23, STONE, both=True, turn=(34, 0, 0), moss=MOSSY)
    rock(cr, 'brow', 'head', H.p(.24, 0, 1.49), (.28, .38, .13), 7, SLATE, turn=(0, 14, 0), n=15)

    # the mountain on its back: stones at the roots, then crystals
    for k, (at, r) in enumerate((((.20, 0, 1.84), .26), ((-.14, -.34, 1.84), .28), ((-.14, .34, 1.84), .28), ((-.46, 0, 1.66), .32), ((-.52, -.38, 1.44), .28), ((-.52, .38, 1.44), .28),
                                 ((-.80, -.14, 1.26), .27), ((-.84, -.30, .98), .21), ((-.40, -.62, 1.22), .20))):
        rock(cr, f'root{k}', 'body', at, (r, r * 1.05, r * .85), 30 + k, (SLATE, STONE, SAND)[k % 3], n=13, moss=MOSSY if k in (1, 4, 6) else None)
    for k, (at, d, L, r, sp) in enumerate((((-.10, 0, 1.92), (-.10, 0, 1), 1.02, .185, 0), ((-.30, -.24, 1.86), (-.45, -.35, 1), .86, .155, .4), ((-.22, .28, 1.86), (-.15, .45, 1), .82, .15, .2),
                                           ((-.56, -.06, 1.66), (-.85, -.05, 1), .84, .16, .6), ((.18, -.16, 1.94), (.30, -.25, 1), .56, .115, .1), ((-.66, -.36, 1.44), (-1, -.40, .75), .62, .13, .3),
                                           ((-.92, -.06, 1.26), (-1, 0, .50), .54, .12, .5), ((-.10, -.46, 1.92), (-.10, -.70, 1), .50, .10, .2), ((-.90, -.32, 1.02), (-1, -.35, .15), .38, .09, .2))):
        crystal(cr, f'cry{k}', 'crystals', at, d, L, r, spin=sp)
    cr.pose = also(lambda *a: trot(*a, amp=1.), heavy)
    cr.head = (tuple(H.p(.06, 0, 1.14)), 1.12)
    return cr
