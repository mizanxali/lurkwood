"""Puts real sprites into the scenes at phone framing, to judge readability. Writes only to the temp folder."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, post
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/assets/'
def spr(n, s, flip=False):
    a = post.load(R + f'sprites/{n}.webp')[:448, :448]
    a = post.resize(a, int(448 * s), int(448 * s))
    return a[:, ::-1] if flip else a
def put(bg, a, x, y, s, shade=.45):
    h = a.shape[0]; feet = int(416 * s)
    X, Y = post.grid(*bg.shape[:2])
    m = np.exp(-(((X - x) / (h * .26)) ** 2 + ((Y - y) / (h * .055)) ** 2) ** 1.5) * shade
    bg = post.over(post.tint(m, '#0f1f1a'), bg)
    y0, x0 = y - feet, x - h // 2
    ys, xs = slice(max(0, y0), min(bg.shape[0], y0 + h)), slice(max(0, x0), min(bg.shape[1], x0 + h))
    bg[ys, xs] = post.over(a[ys.start - y0:ys.stop - y0, xs.start - x0:xs.stop - x0], bg[ys, xs])
    return bg
L = {n: post.load(R + f'scenes/forest-{n}.webp') for n in ('sky', 'far', 'mid', 'near')}
f = L['sky'].copy()
f = post.over(L['far'], f)
f = put(f, spr('axolotl-1', .42), 980, 1050, .42)
f = post.over(L['mid'], f)
f = put(f, spr('fox-2', .62, True), 1020, 1350, .62)
f = put(f, spr('axolotl-2', .85), 640, 1650, .85)
W = 924
f = f[:, 338:338 + W]
n = L['near']
# left half pinned to the left edge, right half to the right edge
g = np.zeros((2000, W, 4), np.float32)
g[:, :800] = n[:, :800]
r = np.zeros_like(g); r[:, W - 800:] = n[:, 800:]
f = post.over(post.over(r, g), f)
b = post.load(R + 'scenes/battle.webp')
b = put(b, spr('fox-3', .9), 351, 1000, .9)
b = put(b, spr('axolotl-2', .9, True), 949, 1000, .9)
bub = post.resize(post.load(R + 'items/bubble.webp'), 400, 400)
b[640:1040, 749:1149] = post.over(bub, b[640:1040, 749:1149])
post.save_png(np.concatenate([post.resize(f, 647, 1400), post.resize(b, 1138, 1400)], 1), '/tmp/lurkwood-art/mock.png', opaque=True)
