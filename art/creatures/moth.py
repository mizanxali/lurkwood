"""Zizzle, Joltmoth, Stormwing: a moth that mistook a storm for a lamp, and liked it."""
import numpy as np
from lib import *  # noqa: F401,F403
import paint

FUR, PLUM, DARK, CREAM = '#a583f2', '#6b49bd', '#3a2574', '#fff3c4'
VOLT, SPARK, LILAC = '#ffe14d', '#fffbd8', '#cdb6ff'


def build(form):
    return {1: zizzle, 2: joltmoth, 3: stormwing}[form]()


def night():
    THEME.update(shade=(.52, .46, .70), deep=(.28, .24, .46), rim='#fff0b8', keep=.30)


def coat(z0, z1, low=.78, top=1.08):
    def f(V, N, C):
        t = np.clip((V[:, 2:3] - z0) / (z1 - z0), 0, 1)
        C = C * (low + (top - low) * t)
        return C + (lin('#e4d2ff') - C) * (.20 * np.clip(N[:, 2:3], 0, 1) * t)
    return f


class Head:
    """A round fuzzy head, mostly eyes. Designed around (0, 0, 1)."""

    def __init__(self, at, s=1.):
        self.at, self.s = vec(at), s

    def p(self, x, y, z):
        return self.at + self.s * (vec((x, y, z)) - [0, 0, 1.])

    def build(self, v):
        p, s = self.p, self.s
        v.add(Ball(p(.02, 0, 1.0), vec((.47, .52, .45)) * s), 'head', .12, FUR)
        v.add(Ball(p(.36, 0, .84), vec((.20, .24, .16)) * s), 'head', .16, FUR)
        for q, d, L in (((.02, -.42, .86), (-.35, -1, -.40), .38), ((-.02, -.44, 1.02), (-.45, -1, .02), .36), ((.06, -.38, .72), (-.2, -.9, -.8), .34)):
            tongue(v, p(*q), d, L * s, .105 * s, 'head', k=.06, col=FUR, both=True)
        for q, d, L in (((-.04, 0, 1.40), (.25, 0, 1), .26), ((-.10, -.12, 1.38), (-.25, -.35, 1), .24), ((-.10, .12, 1.38), (-.25, .35, 1), .24), ((-.24, 0, 1.30), (-.8, 0, .8), .26)):
            tongue(v, p(*q), d, L * s, .09 * s, 'head', (-.2, 0, 0), k=.09, col=FUR)

    def mask(self):
        p, s = self.p, self.s
        v = Volume().add(Ball(p(.46, 0, .82), vec((.24, .27, .16)) * s), 'head')
        return v.add(Ball(p(.40, -.25, .92), vec((.20, .24, .22)) * s), 'head', .10, both=True)

    def cheeks(self):
        return Volume().add(Ball(self.p(.40, -.36, .80), vec((.10, .08, .055)) * self.s), 'head', both=True)

    def face(self, cr, v, **kw):
        p, s = self.p, self.s
        kw = {'iris': '#ffe23f', 'deep': '#24104a', 'lidcol': '#7c58cf', 'lid': .26, 'slope': .24, 'flick': False, 'look': (.10, -.02), 'shape': (.94, 1.06),
              'iris_r': .80, **kw}
        for near, y in ((True, 1), (False, -1)):
            im = {st: paint.eye(near, st, **kw) for st in ('open', 'half', 'shut', 'hurt', 'fierce')}
            cr.decal('eye.' + 'RL'[not near], v, 'head', p(.46, -.218 * y, 1.03), (.96, -.27 * y, .08), .198 * s, im)
        im = {'smirk': paint.mouth('smirk', fangs=1, thick=.08), 'open': paint.mouth('open', fangs=1), 'hurt': paint.mouth('hurt')}
        cr.decal('mouth', v, 'head', p(.56, 0, .795), (1, -.12, -.08), .125 * s, im, extent=(1.5, 1.))


def star(cr, name, bone, at, r, facing):
    """A four-pointed spark."""
    f = vec(facing) / np.linalg.norm(facing)
    a = np.cross((0, 0, 1.), f)
    a /= np.linalg.norm(a)
    b = np.cross(f, a)
    v = Volume().add(Ball(at, r * .34), bone, .03)
    for d, L in ((b, 1.), (-b, 1.), (a, .80), (-a, .80)):
        v.add(Limb(vec(at), vec(at) + d * r * L, r * .22, r * .02), bone, r * .16)
    return cr.skin(name, v, h=max(.010, r * .07), mat=glow('spark', ('#ffb52e', '#ffe14d', '#fff6b8', '#ffffff'), (.15, .45, .75)), line=.8,
                   heat=lambda V: .75 - np.linalg.norm(V - at, axis=1) / r * .8)


def antenna(cr, H, name, pts, r=.034, comb=0., spark=.13):
    """A bolt with a spark on the end, and small teeth down both sides if `comb`."""
    look = EYE_FLAT(cr)
    for s, m in (('R', 1), ('L', -1)):
        M = np.array([1, m, 1])
        P = [H.p(*p) * M for p in pts]
        b = 'ant.' + s
        v = Volume()
        for j in range(len(P) - 1):
            t = j / (len(P) - 1)
            v.add(Limb(P[j], P[j + 1], r * (1.25 - .55 * t), r * (1.25 - .55 * (t + 1 / (len(P) - 1)))), b, .008, VOLT)
            if comb:
                d = (P[j + 1] - P[j])
                L = np.linalg.norm(d)
                d /= L
                side = np.cross(d, look)
                side /= np.linalg.norm(side)
                for q in np.linspace(.18, .86, max(2, int(L / .115))):
                    at = P[j] + d * L * q
                    k = comb * (1 - .55 * (t + q / len(P))) * (1 if t > .05 or q > .4 else .5)
                    for sd in (1, -1):
                        v.add(Limb(at, at + (side * sd + d * .75) * k, r * .60, r * .22), b, .012, VOLT)
        z0, z1 = P[0][2], P[-1][2]
        cr.skin(name + s, v, h=.012, tint=lambda V, N, C: lin('#f0a51e') + (lin('#fff07a') - lin('#f0a51e')) * np.clip((V[:, 2:3] - z0) / (z1 - z0) * 1.4, 0, 1), line=.65 if comb else .8)
        cr.bone('spark' + s, b, P[-1])
        star(cr, 'spark' + s, 'spark' + s, P[-1], spark, look)


def fuzz(v, c, R, n, L, r, bone, col, tilt=-.6, wide=1.08, seed=1, k=.05, twist=0.):
    rng = np.random.default_rng(seed)
    for i in range(n):
        a = TAU * (i + twist) / n
        d = vec((np.cos(a), np.sin(a) * wide, 0))
        tongue(v, vec(c) + d * R, d + [0, 0, tilt], L * rng.uniform(.85, 1.15), r, bone, (0, 0, -.12), k=k, col=col)


def abdomen(v, pts, r, bones):
    for j in range(len(pts) - 1):
        v.add(Limb(pts[j], pts[j + 1], r[j], r[j + 1]), bones[j], .10, PLUM)


def limbs(cr, arms, feet, s=1.):
    v = Volume()
    for k, (a, b, c) in enumerate(arms):
        v.add(Limb(a, b, .062 * s, .05 * s), f'arm{k}.R' if k else 'arm.R', .05, DARK, both=True)
        v.add(Limb(b, c, .05 * s, .045 * s), f'arm{k}.R' if k else 'arm.R', .03, DARK, both=True)
    for (x, y, top) in feet:
        v.add(Limb((x - .04, -y * .85, top), (x, -y, .12), .085 * s, .07 * s), 'foot.R', .06, DARK, both=True)
        v.add(Ball((x + .06, -y, .075 * s), (.14 * s, .095 * s, .075 * s)), 'foot.R', .04, DARK, both=True)
    cr.skin('limbs', v, h=.015, tint=lambda V, N, C: C * (1.25 + .5 * np.clip(N[:, 2:3], 0, 1)), line=.9)


# ---------------------------------------------------------------- painted wings

def shape(*pts, n=14):
    return curve(*pts, pts[0], n=n)


def rootward(c, o):
    return np.hypot(c.X - o[0], c.Y - o[1])


def spot(c, x, y, r, turn=0, rings=((1., '#2a1710'), (.86, '#ffe14d'), (.60, '#6b49bd'), (.42, '#fffbd8'))):
    for k, col in rings:
        c.fill(c.oval(x, y, r * k, r * k * 1.12, turn), col)


def veins(c, o, ends, f, col, w=.012):
    for (x, y) in ends:
        mid = ((o[0] + x) / 2 + (y - o[1]) * .06, (o[1] + y) / 2 - (x - o[0]) * .06)
        c.fill(np.minimum(c.stroke(curve(o, mid, (x, y)), np.linspace(w * 1.7, w * .5, 49)), f - .03), col, .75)


def lit(c, f, amount=.22):
    """One hard tone of light on the upper edge and one of shade below, like the bodies."""
    gy, gx = np.gradient(f, c.u)
    g = np.hypot(gx, gy) + 1e-6
    side = (-gx * -.6 + -gy * .8) / g
    c.fill(np.minimum(np.minimum(f - .035, .085 - f), (side - .35) * .1), '#ffffff', amount)
    c.fill(np.minimum(np.minimum(f - .035, .11 - f), (-side - .45) * .1), '#2a1650', amount * 1.3)


def round_wing(ex, ey, pts, o, spots, scallop=(.02, 9), edge=VOLT, base=(PLUM, FUR, LILAC), px=560, ends=(), band=(.10, .165)):
    c = paint.Canvas(ex, ey, px)
    f = c.poly(shape(*pts))
    ang = np.arctan2(c.Y - o[1], c.X - o[0])
    d = rootward(c, o)
    f2 = f + scallop[0] * np.cos(ang * scallop[1] * 2)
    c.fill(f, INK)
    t = np.clip(d / d[f > 0].max(), 0, 1)
    g = paint.mix(base[0], base[1], smooth(0, .55, t))
    g = paint.mix(g, base[2], smooth(.55, 1., t) * .7)
    c.fill(f - .032, g)
    c.fill(np.minimum(f - .032, band[0] - f2), paint.mix(DARK, PLUM, smooth(.2, 1, t)))
    c.fill(np.minimum(np.minimum(f - .032, f2 - band[0]), band[1] - f2), edge)
    veins(c, o, ends, f, DARK)
    for s in spots:
        spot(c, *s)
    lit(c, f)
    return c


def zizzle():
    cr = Creature('moth', 1, height=286, turn=52)
    night()
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.05, 0, .3))
    cr.bone('head', 'body', (.02, 0, .82))
    cr.pair('foot', 'root', (.06, -.17, .1))
    cr.pair('arm', 'body', (.24, -.22, .66))
    cr.bone('tail0', 'body', (-.22, 0, .48))
    H = Head((.08, 0, 1.16), 1.06)
    cr.pair('ant', 'head', H.p(.10, -.16, 1.40))

    v = Volume()
    v.add(Ball((-.04, 0, .52), (.34, .34, .34)), 'body', .1, FUR)
    abdomen(v, [(-.14, 0, .46), (-.42, -.02, .36), (-.66, -.04, .40)], [.28, .24, .07], ['body', 'tail0'])
    H.build(v)
    fuzz(v, (.0, 0, .80), .24, 11, .36, .125, 'body', CREAM, tilt=-.75)
    limbs(cr, [((.22, -.22, .60), (.40, -.30, .50), (.52, -.24, .56))], [(.06, .17, .30)], 1.05)
    fluff = strokes(v, [[(x, -2, z), (x - .03, -2, z - .08), (x - .02, -2, z - .16)] for x, z in ((-.10, .52), (-.20, .46), (0, .44))], .015, way=(0, 1, 0))
    rings = lambda V, N: np.where(V[:, 0] < -.24, .032 - np.abs(((-.24 - V[:, 0]) % .16) - .08), -1)
    cr.skin('body', v, h=.018, tint=coat(.1, 1.6), layers=[(rings, VOLT), (H.mask(), '#d9c8ff'), (H.cheeks(), '#ffd84a', .03), (fluff, PLUM)])
    H.face(cr, v)
    antenna(cr, H, 'ant', [(.10, -.16, 1.40), (.16, -.30, 1.62), (.06, -.27, 1.70), (.14, -.46, 1.98)], r=.038, spark=.16)

    look, across = EYE_FLAT(cr), rot(0, 0, cr.turn) @ vec((1, 0, 0))
    fore = round_wing(.46, .46, [(-.40, -.20), (-.28, .14), (.06, .40), (.34, .36), (.40, .08), (.24, -.22), (-.10, -.34)], (-.40, -.22),
                      [(.13, .10, .125)], ends=[(.32, .30), (.34, .05), (.10, .36)], scallop=(.012, 6), band=(.075, .125))
    hind = round_wing(.34, .34, [(-.28, .22), (.05, .26), (.26, .08), (.20, -.18), (-.02, -.28), (-.22, -.08)], (-.28, .22),
                      [(.06, -.03, .085)], ends=[(.20, -.12), (.0, -.22)], scallop=(.010, 5), band=(.06, .10))
    for s, m, o in (('N', -1, vec((-.16, -.16, .80))), ('F', 1, vec((-.20, .16, .84)))):
        for nm, cv, cen, dep in (('hind', hind, (.38, -.18), -.30), ('fore', fore, (.52, .24), -.22)):
            b = cr.bone(f'{nm}{s}', 'body', o - look * .2)
            card(cr, nm + s, b, o + look * dep, across * m, UP, cv, cen, bow=.12)

    sparks = floaters(cr, 'bit', [(.10, -.95, .75), (-.35, -.95, 1.35), (.65, .55, 1.55)], lambda k, at, b: star(cr, b + 's', b, at, .075, look), rise=.35)
    cr.pose = also(also(stand, flutter(look, 24)), sparks)
    cr.head = ((.04, 0, 1.38), .94)
    return cr


def flutter(look, amp, beats=2, drop=0.):
    """Wings open and shut around the back, twice a loop; sparks crackle."""
    def f(clip, i, p):
        if clip == 'idle':
            a = amp * (wave(p, 0, beats) * .5 - .5)
            h = amp * (wave(p, -.10, beats) * .5 - .5)
            tilt, z = 2.5 * wave(p, -.05, beats), .012 * wave(p, .25, beats)
        else:
            w = winding(clip, i)
            a = h = -amp * (1.6 * max(w, 0) + 1.9 * max(-w, 0) * (amp < 22))
            tilt, z = -10 * w, 0
        q = {}
        for s, m in (('N', -1), ('F', 1)):
            q['fore' + s] = {'axis': (UP, m * a), 'loc': (0, 0, z)}
            q['hind' + s] = {'axis': (UP, m * h), 'loc': (0, 0, z)}
        for s, k in (('R', 1), ('L', -1)):
            q['ant.' + s] = {'rot': (2.5 * k * wave(p, -.1), 3 * wave(p, -.15), 0)} if clip == 'idle' else {'rot': (0, -16 * winding(clip, i), 0)}
            q['spark' + s] = {'scale': 1 + .30 * wave(p, .5 * (s == 'L'), 3) if clip == 'idle' else 1.5 if i in (2, 3, 4) else .8}
        q['tail0'] = {'rot': (0, 4 * wave(p, -.2), 0)} if clip == 'idle' else {'rot': (0, 12 * winding(clip, i), 0)}
        for k in ('arm.R', 'arm.L', 'arm1.R', 'arm1.L'):
            q[k] = {'rot': (0, 4 * wave(p, -.2), 0)} if clip == 'idle' else {'rot': (0, 26 * winding(clip, i), 0)}
        return q
    return f


def joltmoth():
    cr = Creature('moth', 2, height=334, turn=51)
    night()
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.05, 0, .55))
    cr.bone('head', 'body', (.06, 0, 1.24))
    cr.pair('foot', 'root', (.06, -.17, .1))
    cr.pair('arm', 'body', (.24, -.24, 1.02))
    cr.pair('arm1', 'body', (.20, -.24, .82))
    cr.bone('tail0', 'body', (-.20, 0, .66))
    cr.bone('tail1', 'tail0', (-.46, 0, .46))
    H = Head((.14, 0, 1.54), .96)
    cr.pair('ant', 'head', H.p(.10, -.16, 1.40))

    v = Volume()
    v.add(Limb((-.08, 0, .68), (.04, 0, 1.06), .30, .31), 'body', .1, FUR)
    abdomen(v, [(-.10, 0, .66), (-.40, -.04, .46), (-.68, -.12, .38), (-.94, -.20, .52)], [.28, .27, .20, .05], ['body', 'tail0', 'tail1'])
    H.build(v)
    fuzz(v, (.02, 0, 1.22), .24, 12, .44, .13, 'body', CREAM, tilt=-.60)
    fuzz(v, (.02, 0, 1.06), .24, 11, .38, .12, 'body', CREAM, tilt=-1.0, seed=2, twist=.5)
    limbs(cr, [((.22, -.24, .98), (.44, -.36, .88), (.58, -.28, .98)), ((.18, -.22, .80), (.36, -.32, .68), (.50, -.26, .72))], [(.06, .18, .50)], 1.08)
    rings = lambda V, N: np.where((V[:, 0] < -.26) & (V[:, 2] < .80), .038 - np.abs(((-.26 - V[:, 0]) % .18) - .09), -1)
    zig = strokes(v, [[H.p(.10, y - .05, 3.), H.p(.18, y + .03, 3.), H.p(.14, y - .03, 3.), H.p(.26, y + .03, 3.)] for y in (0,)], .03, way=(0, 0, -1))
    cr.skin('body', v, h=.018, tint=coat(.2, 2.0), layers=[(rings, VOLT), (H.mask(), '#d9c8ff'), (H.cheeks(), '#ffd84a', .03), (zig, VOLT)])
    H.face(cr, v, lid=.34, slope=.34)
    antenna(cr, H, 'ant', [(.10, -.16, 1.38), (.14, -.32, 1.62), (.02, -.32, 1.72), (.04, -.54, 1.98), (-.08, -.54, 2.06), (-.06, -.74, 2.28)], r=.034, comb=.16, spark=.17)

    look, across = EYE_FLAT(cr), rot(0, 0, cr.turn) @ vec((1, 0, 0))
    glowspot = ((1., '#2a1710'), (.88, '#ff9d1f'), (.74, '#ffe14d'), (.48, '#fffbd8'))
    fore = round_wing(.78, .72, [(-.70, -.42), (-.56, .06), (-.10, .50), (.34, .64), (.66, .54), (.62, .22), (.44, -.10), (.06, -.44), (-.36, -.56)], (-.70, -.44),
                      [(.22, .22, .185), (.44, .44, .066, 0, glowspot), (.45, .02, .058, 0, glowspot), (-.20, -.02, .10, 0, glowspot)],
                      ends=[(.60, .50), (.60, .20), (.38, -.12), (.06, .52), (.0, -.42)], scallop=(.018, 8), band=(.10, .165), px=760)
    hind = round_wing(.56, .60, [(-.48, .42), (.06, .48), (.42, .26), (.46, -.10), (.22, -.34), (.12, -.56), (-.06, -.36), (-.34, -.10)], (-.48, .42),
                      [(.12, .06, .15), (.24, -.20, .052, 0, glowspot), (.36, .14, .05, 0, glowspot)], ends=[(.40, .20), (.34, -.16), (.10, -.46), (-.14, -.24)],
                      scallop=(.016, 7), band=(.085, .145), px=620)
    for s, m, o in (('N', -1, vec((-.16, -.16, 1.10))), ('F', 1, vec((-.20, .16, 1.14)))):
        for nm, cv, cen, dep in (('hind', hind, (.62, -.34), -.32), ('fore', fore, (.84, .44), -.22)):
            b = cr.bone(f'{nm}{s}', 'body', o - look * .2)
            card(cr, nm + s, b, o + look * dep, across * m, UP, cv, cen, bow=.10)
    sparks = floaters(cr, 'bit', [(.35, -1.0, .62), (-.75, -1.0, .95), (.85, .45, 1.05)], lambda k, at, b: star(cr, b + 's', b, at, .085, look), rise=.4)
    cr.pose = also(also(stand, flutter(look, 20)), sparks)
    cr.head = (tuple(H.p(-.04, 0, 1.24)), .98)
    return cr


def bolt_wing(ex, ey, pts, o, bolts, px=820, ends=(), spots=()):
    """Hard-edged wing cut like lightning, brightest along its leading edge."""
    c = paint.Canvas(ex, ey, px)
    f = c.poly(pts)
    d = rootward(c, o)
    t = np.clip(d / d[f > 0].max(), 0, 1)
    c.fill(f, INK)
    g = paint.mix(DARK, PLUM, smooth(0, .45, t))
    g = paint.mix(g, FUR, smooth(.40, .85, t))
    g = paint.mix(g, LILAC, smooth(.85, 1., t))
    c.fill(f - .032, g)
    c.fill(np.minimum(f - .032, .095 - f), paint.mix('#ff9d1f', VOLT, smooth(.1, .6, t)))
    c.fill(np.minimum(f - .032, .062 - f), paint.mix(VOLT, SPARK, smooth(.3, 1., t)))
    veins(c, o, ends, f - .07, DARK, .013)
    for b, w in bolts:
        q = np.asarray(b, float)
        wd = np.linspace(w, w * .25, len(q))
        c.fill(np.minimum(c.stroke(q, wd + .028), f - .10), DARK)
        c.fill(np.minimum(c.stroke(q, wd), f - .12), VOLT)
        c.fill(np.minimum(c.stroke(q, wd * .42), f - .12), SPARK)
    for s in spots:
        spot(c, *s)
    lit(c, f, .18)
    return c


def stormwing():
    cr = Creature('moth', 3, height=368, turn=50)
    night()
    cr.bone('root', None, (0, 0, 0))
    cr.bone('body', 'root', (-.05, 0, .7))
    cr.bone('head', 'body', (.10, 0, 1.56))
    cr.pair('foot', 'root', (.08, -.2, .1))
    cr.pair('arm', 'body', (.26, -.28, 1.32))
    cr.pair('arm1', 'body', (.22, -.26, 1.06))
    cr.bone('tail0', 'body', (-.22, 0, .82))
    cr.bone('tail1', 'tail0', (-.50, -.05, .56))
    cr.bone('tail2', 'tail1', (-.80, -.16, .44))
    H = Head((.20, 0, 1.86), .90)
    cr.pair('ant', 'head', H.p(.10, -.16, 1.40))

    v = Volume()
    v.add(Limb((-.10, 0, .86), (.06, 0, 1.36), .31, .36), 'body', .1, FUR)
    abdomen(v, [(-.12, 0, .84), (-.44, -.04, .60), (-.78, -.14, .42), (-1.10, -.28, .46), (-1.30, -.38, .74)], [.29, .29, .23, .14, .03], ['body', 'tail0', 'tail1', 'tail2'])
    H.build(v)
    # a storm-grey mane in three tiers
    fuzz(v, (.06, 0, 1.56), .24, 12, .52, .135, 'body', CREAM, tilt=-.35)
    fuzz(v, (.05, 0, 1.40), .27, 12, .50, .135, 'body', CREAM, tilt=-.75, seed=2, twist=.5)
    fuzz(v, (.04, 0, 1.22), .26, 11, .44, .125, 'body', CREAM, tilt=-1.2, seed=3)
    tongue(v, H.p(-.06, 0, 1.38), (-.6, 0, 1), .44, .10, 'head', (-.5, 0, .1), k=.09, col=PLUM)
    tongue(v, H.p(-.10, -.12, 1.36), (-.8, -.3, .8), .40, .09, 'head', (-.4, 0, .1), k=.08, col=PLUM, both=True)
    limbs(cr, [((.26, -.28, 1.24), (.52, -.44, 1.14), (.68, -.34, 1.30)), ((.20, -.26, 1.00), (.42, -.38, .86), (.58, -.32, .92))], [(.08, .21, .66)], 1.2)
    rings = lambda V, N: np.where((V[:, 0] < -.28) & (V[:, 2] < 1.0), .042 - np.abs(((-.28 - V[:, 0]) % .20) - .10), -1)
    zig = strokes(v, [[H.p(.06, -.06, 3.), H.p(.16, .05, 3.), H.p(.13, -.04, 3.), H.p(.27, .05, 3.)]], .036, way=(0, 0, -1))
    cr.skin('body', v, h=.019, tint=coat(.2, 2.3), layers=[(rings, VOLT), (H.mask(), '#d9c8ff'), (H.cheeks(), '#ffd84a', .03), (zig, VOLT)])
    H.face(cr, v, lid=.38, slope=.42)
    antenna(cr, H, 'ant', [(.10, -.16, 1.38), (.16, -.34, 1.66), (.02, -.32, 1.74), (.04, -.56, 2.06), (-.12, -.54, 2.12), (-.12, -.80, 2.42)], r=.040, comb=.19, spark=.20)
    star(cr, 'tailspark', 'tail2', vec((-1.30, -.38, .78)), .17, EYE_FLAT(cr))

    look, across = EYE_FLAT(cr), rot(0, 0, cr.turn) @ vec((1, 0, 0))
    fore = bolt_wing(.86, .92, [(-.78, -.62), (-.66, -.12), (-.34, .10), (-.40, .30), (.02, .46), (-.02, .62), (.78, .86), (.52, .50), (.68, .46), (.40, .14), (.58, .08), (.26, -.22),
                                (.42, -.30), (.02, -.54), (-.34, -.66)], (-.78, -.62),
                     [([(-.52, -.34), (-.22, -.02), (-.24, -.12), (.10, .20), (.06, .10), (.34, .44), (.32, .34), (.56, .68)], .046)],
                     ends=[(.44, .30), (.36, .0), (.20, -.32)], spots=[(.13, -.13, .10)])
    hind = bolt_wing(.66, .80, [(-.58, .62), (-.06, .66), (.34, .50), (.24, .34), (.54, .20), (.34, .08), (.52, -.10), (.24, -.14), (.36, -.34), (.12, -.32), (.16, -.74), (-.10, -.34), (-.20, -.06), (-.42, .20)],
                     (-.58, .62), [([(-.34, .40), (-.08, .22), (-.14, .22), (.08, .0), (.02, .0), (.12, -.34)], .036)], ends=[(.26, .40), (.34, .14)], spots=[(.17, .22, .075)], px=700)
    for s, m, o in (('N', -1, vec((-.18, -.18, 1.38))), ('F', 1, vec((-.22, .18, 1.42)))):
        for nm, cv, cen, dep in (('hind', hind, (.66, -.52), -.36), ('fore', fore, (.92, .54), -.24)):
            b = cr.bone(f'{nm}{s}', 'body', o - look * .2)
            card(cr, nm + s, b, o + look * dep, across * m * .92, UP * .96, cv, cen, bow=.07)
    sparks = floaters(cr, 'bit', [(.45, -1.05, .70), (-.55, -1.15, 1.15), (.95, .55, .85), (.05, -1.0, .45)], lambda k, at, b: star(cr, b + 's', b, at, .095, look), rise=.45)
    cr.pose = also(also(lambda *a: stand(*a, sway=.7), flutter(look, 16, beats=1)), sparks)
    cr.head = (tuple(H.p(-.06, 0, 1.20)), 1.06)
    return cr
