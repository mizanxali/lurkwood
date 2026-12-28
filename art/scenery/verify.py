"""Checks every delivered file against the spec and draws docs/art/scenery.png.

    <blender python> verify.py      (needs numpy, ImageMagick and cwebp)
"""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, post
from stretch import nine

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
A = os.path.join(ROOT, 'assets')
bad = []


def check(ok, what):
    if not ok:
        bad.append(what)
        print('FAIL', what)


def get(rel, w, h, opaque, kb):
    p = os.path.join(A, rel)
    if not os.path.exists(p):
        check(False, f'{rel} is missing')
        return np.zeros((h, w, 4), np.float32)
    a = post.load(p)
    n = os.path.getsize(p) / 1024
    check(a.shape[:2] == (h, w), f'{rel} is {a.shape[1]}x{a.shape[0]}, wanted {w}x{h}')
    check((a[..., 3].min() == 1) if opaque else (a[..., 3].min() == 0), f'{rel} has the wrong transparency')
    if kb:
        check(n <= kb, f'{rel} is {n:.0f} KB, over {kb}')
    print(f'{rel:34} {a.shape[1]}x{a.shape[0]}  {n:6.1f} KB  alpha {a[..., 3].min():.2f}..{a[..., 3].max():.2f}')
    return a


scenes = {n: get(f'scenes/forest-{n}.webp', 1600, 2000, n == 'sky', 700) for n in ('sky', 'far', 'mid', 'near')}
scenes['battle'] = get('scenes/battle.webp', 1300, 1600, True, 700)
scenes['den'] = get('scenes/den.webp', 1300, 2000, True, 700)
for n in ('sky', 'far', 'mid'):
    a = scenes[n]
    step = lambda c: float(np.abs(a[:, c % 1600] - a[:, (c - 1) % 1600]).mean())
    seam, close = step(0), max(step(c) for c in (-3, -2, -1, 1, 2, 3))
    # compression adds a small step at every 16 px block, so compare with those too
    block = float(np.percentile([step(c) for c in range(16, 1600, 16)], 99))
    print(f'  tile {n}: across the seam {seam:.4f}, columns beside it {close:.4f}, worst block edge {block:.4f}')
    check(seam <= max(close, block) * 1.6 + .001, f'forest-{n} does not tile')
c = scenes['near'][300:1700, 500:1100, 3]
check(c.max() == 0, 'forest-near covers the middle')
b = scenes['battle'][..., :3].mean(-1)
print('  battle detail: top fifth %.3f, stage %.3f, below 1150 %.3f' % tuple(float(np.abs(np.diff(b[s], axis=1)).mean() * 100) for s in (slice(0, 320), slice(400, 1100), slice(1150, 1600))))

src = open(os.path.join(ROOT, 'src/core/relics.ts')).read()
relics = re.findall(r"\bid: '([\w-]+)'", src)
elements = re.search(r'ELEMENTS[^=]*= \[(.*?)\]', open(os.path.join(ROOT, 'src/core/elements.ts')).read(), re.S).group(1)
elements = re.findall(r"'(\w+)'", elements)
names = ['snare', 'snare-shut', 'egg', 'egg-cracked', 'berry', 'bubble', 'heat', *relics, *('element-' + e for e in elements)]
items = []
for n in names:
    a = get(f'items/{n}.webp', 256, 256, False, 60)
    ys, xs = np.where(a[..., 3] > .02)
    m = (xs.min(), 255 - xs.max(), ys.min(), 255 - ys.max())
    check(min(m) in (7, 8, 9), f'{n} margin is {min(m)}')
    check(abs(m[0] - m[1]) <= 2 and abs(m[2] - m[3]) <= 2, f'{n} is off centre {m}')
    items.append(a)

ui = {'panel': get('ui/panel.webp', 384, 384, False, 60), 'button': get('ui/button.webp', 384, 144, False, 60),
      'button-gold': get('ui/button-gold.webp', 384, 144, False, 60), 'logo': get('ui/logo.webp', 1000, 420, False, 200),
      'icon': get('ui/icon.png', 1024, 1024, True, None)}
for n, k in (('panel', 96), ('button', 56), ('button-gold', 56)):
    a = ui[n]
    H, W = a.shape[:2]
    dx = float(np.abs(a[:, k:W - k] - a[:, k:k + 1]).max())
    dy = float(np.abs(a[k:H - k] - a[k:k + 1]).max())
    print(f'  nine-slice {n}: largest change along the stretch {dx:.3f} across, {dy:.3f} down')
    check(max(dx, dy) < .10, f'{n} is not constant between its corners')
for n in ('panel', 'button', 'button-gold', 'logo'):
    a = ui[n][..., 3]
    e = max(a[0].max(), a[-1].max(), a[:, 0].max(), a[:, -1].max())
    check(e < .02, f'{n} touches the edge of its image ({e:.2f})')

# ---------------------------------------------------------------- contact sheet
def label_free_row(imgs, h, pad=16):
    r = [post.resize(i, round(i.shape[1] * h / i.shape[0]), h) for i in imgs]
    w = sum(i.shape[1] for i in r) + pad * (len(r) - 1)
    o = np.zeros((h, w, 4), np.float32)
    x = 0
    for i in r:
        o[:, x:x + i.shape[1]] = i
        x += i.shape[1] + pad
    return o


st = scenes['sky']
for n in ('far', 'mid', 'near'):
    st = post.over(scenes[n], st)
twice = scenes['sky']
for n in ('far', 'mid'):
    twice = post.over(scenes[n], twice)
rows = [label_free_row([scenes[n] for n in ('sky', 'far', 'mid', 'near')], 560),
        label_free_row([st, np.concatenate([twice, twice], 1)], 660),
        label_free_row([scenes['battle'], scenes['den'], ui['icon']], 700)]
grid = np.zeros((2 * 200 + 16, 11 * 200, 4), np.float32)
for i, a in enumerate(items):
    y, x = i // 11 * 208, i % 11 * 200
    grid[y:y + 192, x + 4:x + 196] = post.resize(a, 192, 192)
rows.append(grid)
small = np.zeros((40, len(items) * 34, 4), np.float32)
for i, a in enumerate(items):
    small[10:30, i * 34 + 7:i * 34 + 27] = post.resize(a, 20, 20)
rows.append(small)
rows.append(label_free_row([ui['logo'], ui['panel'], nine(ui['panel'], 96, 620, 384)], 360))
rows.append(label_free_row([ui['button'], ui['button-gold'], nine(ui['button'], 56, 640, 144), nine(ui['button-gold'], 56, 240, 144)], 130))
W = max(r.shape[1] for r in rows) + 60
H = sum(r.shape[0] + 30 for r in rows) + 30
o = np.ones((H, W, 4), np.float32)
o[..., :3] = post.hexc('#23513d')
y = 30
for r in rows:
    x = (W - r.shape[1]) // 2
    o[y:y + r.shape[0], x:x + r.shape[1]] = post.over(r, o[y:y + r.shape[0], x:x + r.shape[1]])
    y += r.shape[0] + 30
os.makedirs(os.path.join(ROOT, 'docs/art'), exist_ok=True)
post.save_png(o, os.path.join(ROOT, 'docs/art/scenery.png'), opaque=True)
print('contact sheet', o.shape[1], 'x', o.shape[0])
print('ALL GOOD' if not bad else f'{len(bad)} PROBLEMS')
sys.exit(bool(bad))
