"""Cindling, Smolderfox, Pyrevulp: a thieving fox whose tail is a banked fire."""
import numpy as np
from lib import *  # noqa: F401,F403
import paint

ORANGE, DEEP, CREAM, SOOT, RED = '#ff7a2f', '#d94a1c', '#ffe7bd', '#5a2418', '#b8321a'


def build(form):
    return {1: cindling}[form]()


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


def trot(clip, i, p):
    q = {}
    if clip == 'idle':
        b = wave(p)
        q['body'] = {'loc': (0, 0, .018 * b), 'scale': (1 - .008 * b, 1 - .008 * b, 1 + .02 * b)}
        q['head'] = {'rot': (1.5 * wave(p, .1), 2.2 * wave(p, -.12), 1.5 * wave(p, .3)), 'loc': (0, 0, .012 * wave(p, -.1))}
        tw = 9 * max(0, wave(p, -.35, 1)) ** 6
        q['ear.R'] = {'rot': (-2 * wave(p, -.2) - tw, 0, 0)}
        q['ear.L'] = {'rot': (2 * wave(p, -.2), 0, 0)}
        for k in range(5):
            q[f'tail{k}'] = {'rot': (3 * wave(p, -.09 * k), 2.4 * wave(p, .25 - .11 * k), 0)}
    elif clip == 'attack':
        L = lunge(i)
        w = L['wind']
        q['screen'] = (L['x'], L['y'])
        q['root'] = {'scale': root_scale(L['stretch'], 1 / L['stretch']), 'rot': (0, L['pitch'], 0)}
        q['body'] = {'rot': (0, 4 * w, 0), 'loc': (-.05 * max(w, 0), 0, -.12 * max(w, 0))}
        q['head'] = {'rot': (0, 10 * w if w < 0 else 12 * w, -10 * abs(w)), 'loc': (-.05 * w, 0, -.06 * max(w, 0))}
        for s in 'RL':
            q['ear.' + s] = {'rot': (0, -26 * abs(w), 0)}
            q['front.' + s] = {'loc': (-.22 * min(w, 0) + .04 * w, 0, -.08 * min(w, 0)), 'rot': (0, 30 * min(w, 0), 0)}
            q['hind.' + s] = {'loc': (.16 * min(w, 0), 0, 0), 'rot': (0, -26 * min(w, 0), 0)}
        for k in range(5):
            q[f'tail{k}'] = {'rot': (0, (9 if k else 0) * w, 0)}
    else:
        s = HIT['squash'][i]
        q['screen'] = (HIT['x'][i], 0)
        q['root'] = {'scale': (1.04, 1.12 - .06 * i, s)}
        q['head'] = {'rot': (0, HIT['pitch'][i], 6), 'loc': (-.05, 0, -.04)}
        for x in 'RL':
            q['ear.' + x] = {'rot': (0, -30 + 12 * i, 0)}
        for k in range(5):
            q[f'tail{k}'] = {'rot': (0, 7 - 3 * i, 0)}
    return q
