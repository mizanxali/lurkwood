"""Turns raw renders into the game's sheets, portraits and check reports.

Runs outside Blender: needs numpy, scipy and pillow, and cwebp on the path.

  python art/creatures/sheet.py look  <raw dir> <id> <form> <png>   quick preview
  python art/creatures/sheet.py sheet <raw dir> <id> <form>         final files
  python art/creatures/sheet.py check [<id> <form>]                 verify against ART.md
  python art/creatures/sheet.py faces  <png>                        all portraits together
  python art/creatures/sheet.py lineup <png>                        all forms together
"""
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, label

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))
FRAME, GROUND, MARGIN, SS = 448, 416, 64, 2
COLS, ROWS, USED = 6, 4, 22
INK = np.array([0x2a, 0x17, 0x10]) / 255
IDS = ['fox', 'axolotl', 'jackalope', 'mole', 'owl', 'moth']
OUTER = 3.6                                   # extra outline, in render pixels


def load(path, outer=OUTER):
    """Adds the heavy outer outline. Returns premultiplied float RGBA."""
    a = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255
    rgb, al = a[..., :3], a[..., 3]
    d = distance_transform_edt(al < .5) - .5
    ring = np.clip(outer + .5 - d, 0, 1)
    ring = np.maximum(ring, al)
    out = rgb * al[..., None] + INK * (ring * (1 - al))[..., None]
    return np.dstack([out, al + ring * (1 - al)])


def shrink(p, size):
    im = [Image.fromarray(np.ascontiguousarray(p[..., k], np.float32)).resize(size, Image.LANCZOS) for k in range(4)]
    return np.clip(np.dstack([np.asarray(x) for x in im]), 0, 1)


def straight(p):
    a = p[..., 3:4]
    rgb = np.where(a > 1e-3, p[..., :3] / np.maximum(a, 1e-3), INK)
    out = np.dstack([np.clip(rgb, 0, 1), a])
    out[..., 3][out[..., 3] < .012] = 0
    return Image.fromarray((out * 255 + .5).astype(np.uint8))


def box(p, th=.5):
    ys, xs = np.nonzero(p[..., 3] > th)
    return xs.min(), xs.max() + 1, ys.min(), ys.max() + 1


def frames(raw, cid, form, ks):
    """Every frame moved by the same amount, so frame 0 stands on the ground line."""
    fr = {k: load(f'{raw}/{cid}-{form}-{k:02d}.png') for k in ks}
    b = [box(fr[k]) for k in ks if k < 12]
    dx = round(fr[ks[0]].shape[1] / 2 - (min(x[0] for x in b) + max(x[1] for x in b)) / 2)
    dy = round((GROUND + MARGIN) * SS - b[0][3])
    m = MARGIN * SS
    out = {}
    for k, p in fr.items():
        p = np.roll(p, (dy, dx), (0, 1))
        out[k] = shrink(p[m:-m, m:-m], (FRAME, FRAME))
    return out


def bg(size, cell=None):
    im = Image.new('RGBA', size, '#4f8a55')
    return im


def look(raw, cid, form, path):
    ks = sorted(int(f.split('-')[2][:2]) for f in os.listdir(raw)
                if f.startswith(f'{cid}-{form}-') and f[-6:-4].isdigit())
    fr = frames(raw, cid, form, ks)
    face = f'{raw}/{cid}-{form}-face.png'
    n = len(ks) + os.path.exists(face)
    cols = min(n, 6)
    im = bg((FRAME * cols, FRAME * -(-n // cols)))
    for j, k in enumerate(ks):
        t = straight(fr[k])
        im.alpha_composite(t, (j % cols * FRAME, j // cols * FRAME))
        im.paste('#c98f4e', (j % cols * FRAME, j // cols * FRAME + GROUND, (j % cols + 1) * FRAME, j // cols * FRAME + GROUND + 1))
    if n > len(ks):
        im.alpha_composite(portrait(face), ((n - 1) % cols * FRAME + 96, (n - 1) // cols * FRAME + 96))
    im.convert('RGB').save(path)


def zoom(raw, cid, form, k, path):
    p = load(f'{raw}/{cid}-{form}-{int(k):02d}.png')
    im = bg(p.shape[1::-1])
    im.alpha_composite(straight(p))
    x0, x1, y0, y1 = box(p)
    im.crop((x0 - 20, y0 - 20, x1 + 20, y1 + 20)).convert('RGB').save(path)


def portrait(face):
    return straight(shrink(load(face, 5.), (256, 256)))


def webp(im, path, q):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.png') as t:
        im.save(t.name)
        subprocess.run(['cwebp', '-quiet', '-q', str(q), '-alpha_q', '100', '-m', '6', '-sharp_yuv', t.name, '-o', path], check=True)


def sheet(raw, cid, form):
    fr = frames(raw, cid, form, list(range(USED)))
    im = Image.new('RGBA', (FRAME * COLS, FRAME * ROWS), (0, 0, 0, 0))
    for k, p in fr.items():
        im.paste(straight(p), (k % COLS * FRAME, k // COLS * FRAME))
    dst = f'{ROOT}/assets/sprites/{cid}-{form}.webp'
    for q in (92, 88, 82, 75):
        webp(im, dst, q)
        if os.path.getsize(dst) < 850_000:
            break
    webp(portrait(f'{raw}/{cid}-{form}-face.png'), f'{ROOT}/assets/portraits/{cid}-{form}.webp', 92)
    return check(cid, form)


def check(cid, form):
    path = f'{ROOT}/assets/sprites/{cid}-{form}.webp'
    im = Image.open(path)
    a = np.asarray(im.convert('RGBA')).astype(np.float32) / 255
    bad = []
    if im.size != (2688, 1792) or im.mode != 'RGBA':
        bad.append(f'size {im.size} mode {im.mode}')
    kb = os.path.getsize(path) / 1000
    if kb >= 900:
        bad.append(f'{kb:.0f} KB')
    f = [a[k // COLS * FRAME:(k // COLS + 1) * FRAME, k % COLS * FRAME:(k % COLS + 1) * FRAME] for k in range(24)]
    for k in range(USED):
        al = f[k][..., 3]
        if max(al[0].max(), al[-1].max(), al[:, 0].max(), al[:, -1].max()) > .02:
            bad.append(f'frame {k} touches the edge')
        if al.max() < .9:
            bad.append(f'frame {k} is empty')
    for k in (22, 23):
        if f[k][..., 3].max() > 0:
            bad.append(f'frame {k} should be empty')
    feet = [box(f[k])[3] for k in range(USED)]
    for k in list(range(12)) + [20, 21]:
        if abs(feet[k] - GROUND) > 1:
            bad.append(f'frame {k} stands on {feet[k]}')
    if max(feet) > GROUND + 1:
        bad.append(f'below the ground: {max(feet)}')
    x0, x1 = min(box(f[k])[0] for k in range(12)), max(box(f[k])[1] for k in range(12))
    if abs((x0 + x1) / 2 - FRAME / 2) > 2:
        bad.append(f'off centre by {(x0 + x1) / 2 - FRAME / 2}')
    pre = [np.dstack([x[..., :3] * x[..., 3:], x[..., 3:]]) for x in f]
    step = [np.abs(pre[(k + 1) % 12] - pre[k]).mean() for k in range(12)]
    if step[11] > 1.6 * np.median(step):
        bad.append(f'loop jumps: {step[11]:.4f} against {np.median(step):.4f}')
    p = Image.open(f'{ROOT}/assets/portraits/{cid}-{form}.webp')
    if p.size != (256, 256) or p.mode != 'RGBA':
        bad.append(f'portrait {p.size} {p.mode}')
    b = box(f[0])
    print(f'{cid}-{form}: {kb:.0f} KB, {b[1] - b[0]}x{b[3] - b[2]} px, feet {min(feet)}-{max(feet)}, '
          f'loop {step[11] / np.median(step):.2f}  ' + ('OK' if not bad else 'BAD ' + '; '.join(bad)))
    return not bad


def cell(cid, form, k=0):
    im = Image.open(f'{ROOT}/assets/sprites/{cid}-{form}.webp').convert('RGBA')
    return im.crop((k % COLS * FRAME, k // COLS * FRAME, (k % COLS + 1) * FRAME, (k // COLS + 1) * FRAME))


def contact(cid, form, path):
    im = Image.open(f'{ROOT}/assets/sprites/{cid}-{form}.webp').convert('RGBA')
    b = bg(im.size)
    b.alpha_composite(im)
    b.convert('RGB').resize((1680, 1120), Image.LANCZOS).save(path)


def faces(path):
    im = bg((256 * 6, 256 * 3))
    for c, cid in enumerate(IDS):
        for r in range(3):
            im.alpha_composite(Image.open(f'{ROOT}/assets/portraits/{cid}-{r + 1}.webp').convert('RGBA'), (c * 256, r * 256))
    im.convert('RGB').save(path)


def lineup(path):
    im = bg((FRAME * 6, FRAME * 3))
    px = np.linspace(0, 1, im.size[1])[:, None, None]
    g = (np.array([0x23, 0x51, 0x3d]) * (1 - px) + np.array([0x79, 0xb3, 0x56]) * px) * np.ones((1, im.size[0], 1))
    im = Image.fromarray(np.dstack([g, np.full(g.shape[:2], 255)]).astype(np.uint8))
    for c, cid in enumerate(IDS):
        for r in range(3):
            if os.path.exists(f'{ROOT}/assets/sprites/{cid}-{r + 1}.webp'):
                im.alpha_composite(cell(cid, r + 1), (c * FRAME, r * FRAME))
    im.convert('RGB').resize((FRAME * 4, FRAME * 2), Image.LANCZOS).save(path)


if __name__ == '__main__':
    cmd, *a = sys.argv[1:]
    if cmd == 'look':
        look(*a)
    elif cmd == 'zoom':
        zoom(*a)
    elif cmd == 'sheet':
        sheet(*a)
    elif cmd == 'contact':
        contact(*a)
    elif cmd == 'check':
        todo = [tuple(a)] if a else [(c, f) for c in IDS for f in (1, 2, 3)]
        sys.exit(not all([check(*x) for x in todo]))
    elif cmd == 'faces':
        faces(*a)
    elif cmd == 'lineup':
        lineup(*a)
