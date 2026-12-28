"""Paint-over and file helpers. Plain numpy, works in and out of Blender.

Images are float RGBA, premultiplied, in display space, y down.
"""
import os, subprocess
import numpy as np


def load(path):
    w, h = map(int, subprocess.check_output(['magick', 'identify', '-format', '%w %h', path]).split())
    raw = subprocess.check_output(['magick', path, '-depth', '8', 'rgba:-'])
    a = np.frombuffer(raw, np.uint8).reshape(h, w, 4).astype(np.float32) / 255
    a[..., :3] *= a[..., 3:]
    return a


def to8(a, dither=True):
    a = np.clip(a, 0, 1)
    al = a[..., 3:]
    c = np.where(al > 1e-4, a[..., :3] / np.maximum(al, 1e-4), 0)
    # invisible pixels take a neighbour's colour, so scaling cannot fringe
    x = np.concatenate([c, al], -1) * 255
    if dither:
        x[..., :3] += np.random.default_rng(1).random(x.shape[:2] + (1,)) - .5
    return np.clip(np.round(x), 0, 255).astype(np.uint8)


def save_png(a, path, opaque=False):
    x = to8(a)
    h, w = x.shape[:2]
    out = ['-alpha', 'off'] if opaque else []
    subprocess.run(['magick', '-size', f'{w}x{h}', '-depth', '8', 'rgba:-', *out, path], input=x.tobytes(), check=True)


def save_webp(a, path, q=86, opaque=False, alpha_q=100, limit=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    t = path + '.tmp.png'
    save_png(a, t, opaque)
    while True:
        subprocess.run(['cwebp', '-quiet', '-q', str(q), '-m', '6', '-sharp_yuv', '-alpha_q', str(alpha_q),
                        *(['-noalpha'] if opaque else []), t, '-o', path], check=True)
        if not limit or os.path.getsize(path) <= limit or q <= 50:
            break
        q -= 4
    os.remove(t)
    print(os.path.basename(path), a.shape[1], 'x', a.shape[0], os.path.getsize(path) // 1024, 'KB q', q)


def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)


def blur(a, s, wrap=True):
    """Gaussian blur. Wraps left to right (keeps tiles seamless), pads top and bottom."""
    if s <= 0:
        return a
    one = a.ndim == 2
    if one:
        a = a[..., None]
    h, w = a.shape[:2]
    p = int(3 * s) + 1
    px = 0 if wrap else p
    b = np.pad(a, ((p, p), (px, px), (0, 0)), mode='edge')
    H, W = b.shape[:2]
    k = np.exp(-2 * (np.pi * s) ** 2 * (np.fft.fftfreq(H)[:, None] ** 2 + np.fft.rfftfreq(W)[None] ** 2))
    o = np.fft.irfft2(np.fft.rfft2(b, axes=(0, 1)) * k[..., None], s=(H, W), axes=(0, 1))
    o = o[p:p + h, px:px + w].astype(np.float32)
    return o[..., 0] if one else o


def over(top, bot):
    return top + bot * (1 - top[..., 3:])


def tint(mask, col):
    """A flat colour with `mask` as alpha."""
    c = hexc(col) if isinstance(col, str) else np.asarray(col, np.float32)
    return np.concatenate([mask[..., None] * c, mask[..., None]], -1).astype(np.float32)


def add_light(a, mask, col, keep_alpha=True):
    """Screen a coloured light onto what is there."""
    c = hexc(col) if isinstance(col, str) else col
    o = a.copy()
    al = a[..., 3:]
    l = mask[..., None] * c
    o[..., :3] = a[..., :3] + l * (al - a[..., :3]).clip(0)
    return o


def grid(h, w):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return x, y


def fbm(h, w, cell, seed=0, octaves=4, periodic=True, aspect=1.0, rough=.5):
    """Smooth noise in 0..1 that repeats left to right."""
    r = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0
    for o in range(octaves):
        nx = max(1, round(w / (cell * aspect))) * 2 ** o
        ny = max(1, int(np.ceil(h / cell))) * 2 ** o
        g = r.random((ny + 3, nx + (0 if periodic else 2))).astype(np.float32)
        x = np.arange(w) / w * nx
        y = np.arange(h) / h * ny
        xi, yi = x.astype(int), y.astype(int)
        fx, fy = x - xi, y - yi
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        m = g.shape[1]
        A = g[yi][:, xi % m] * (1 - fx) + g[yi][:, (xi + 1) % m] * fx
        B = g[yi + 1][:, xi % m] * (1 - fx) + g[yi + 1][:, (xi + 1) % m] * fx
        out += amp * (A * (1 - fy[:, None]) + B * fy[:, None])
        tot += amp
        amp *= rough
    return out / tot


def ss(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def kuwahara(a, r=6, sharp=8, sectors=8):
    """Smooth generalised Kuwahara: flattens texture into dabs and keeps edges."""
    h, w = a.shape[:2]
    p = 2 * r + 2
    b = np.pad(a, ((p, p), (0, 0), (0, 0)), mode='edge')
    H, W = b.shape[:2]
    yy, xx = np.mgrid[-2 * r:2 * r + 1, -2 * r:2 * r + 1]
    ang, rad = np.arctan2(yy, xx), np.hypot(xx, yy)
    F = np.fft.rfft2(b, axes=(0, 1))
    lum = b[..., :3].sum(-1) / 3 + b[..., 3] * .5
    F2 = np.fft.rfft2(np.stack([lum, lum ** 2], -1), axes=(0, 1))
    num = 0
    den = 0
    for k in range(sectors):
        d = np.angle(np.exp(1j * (ang - 2 * np.pi * k / sectors)))
        ker = np.exp(-(d / (np.pi / sectors)) ** 2 * 1.2) * np.exp(-(rad / r) ** 2 * .8)
        ker[rad < .5] = 1 / sectors
        ker /= ker.sum()
        K = np.zeros((H, W))
        K[(yy % H).ravel(), (xx % W).ravel()] = ker.ravel()
        K = np.fft.rfft2(K)[..., None].conj()
        m = np.fft.irfft2(F * K, s=(H, W), axes=(0, 1))
        s = np.fft.irfft2(F2 * K, s=(H, W), axes=(0, 1))
        var = np.clip(s[..., 1] - s[..., 0] ** 2, 0, None)
        q = 1 / (1 + (var * 255 * sharp) ** 2 * 4)[..., None] + 1e-6
        num = num + m * q
        den = den + q
    return (num / den)[p:p + h].astype(np.float32)


def _brush(L, W, ang, r):
    """One bristle stroke as an alpha stamp."""
    n = int(np.ceil(np.hypot(L, W))) + 2
    y, x = np.mgrid[-n:n + 1, -n:n + 1].astype(np.float32)
    u = x * np.cos(ang) + y * np.sin(ang)
    v = -x * np.sin(ang) + y * np.cos(ang)
    v = v + (u / L) ** 2 * W * r.uniform(-.7, .7)
    br = np.interp(v, np.linspace(-W, W, 9), r.uniform(.45, 1, 9))
    e = 1 - ss(np.abs(v) / W + .25 * np.abs(u / L) ** 3, .65, 1)
    f = 1 - ss(np.abs(u) / L, .55 + .3 * br, 1.0)
    return e * f * (.55 + .45 * br)


def strokes(a, sizes=((26, 9), (14, 5), (8, 3)), density=1.0, seed=0, jitter=.03, keep=None, wrap=True, opacity=.85,
            angle=None):
    """Repaint the picture with brush strokes that follow its shapes.

    Coarse strokes go everywhere, finer ones only where the picture is not yet
    matched. Alpha is painted too, so silhouettes get a hand-made edge.
    `keep` (0..1) marks areas where the original should win.
    """
    h, w = a.shape[:2]
    r = np.random.default_rng(seed)
    canvas = blur(a, sizes[0][1] * .8, wrap)
    lum = blur(a[..., :3].sum(-1) / 3 + a[..., 3] * .4, 3, wrap)
    gx = np.roll(lum, -1, 1) - np.roll(lum, 1, 1)
    gy = np.roll(lum, -1, 0) - np.roll(lum, 1, 0)
    # smooth structure tensor gives a stable stroke direction
    J = [blur(q, 6, wrap) for q in (gx * gx, gx * gy, gy * gy)]
    theta = .5 * np.arctan2(2 * J[1], J[0] - J[2]) + np.pi / 2
    coh = np.sqrt((J[0] - J[2]) ** 2 + 4 * J[1] ** 2) / (J[0] + J[2] + 1e-7)
    base = angle if angle is not None else -.5
    coh = coh * ss(blur(np.sqrt(gx * gx + gy * gy), 6, wrap), .004, .012)
    spread = 2.4 if angle is None else .7
    nz = fbm(h, w, 160, seed + 5, 2)
    for li, (L, W) in enumerate(sizes):
        ref = blur(a, W * .45, wrap)
        diff = np.abs(canvas - ref).sum(-1)
        step = W * 1.25 / np.sqrt(density)
        n = int(h * w / step ** 2)
        ys, xs = r.integers(0, h, n), r.integers(0, w, n)
        if li:
            pick = diff[ys, xs] > .035 + .02 * r.random(n)
            ys, xs = ys[pick], xs[pick]
        st = [[_brush(L, W, k * np.pi / 24, r) for _ in range(3)] for k in range(24)]
        for y, x in zip(ys, xs):
            c = ref[y, x]
            if c[3] < .02 and canvas[y, x, 3] < .02:
                continue
            t = theta[y, x] if coh[y, x] > .25 else base + (nz[y, x] - .5) * spread + r.normal(0, .12)
            s = st[int(round((t % np.pi) / np.pi * 24)) % 24][r.integers(3)]
            m = s.shape[0] // 2
            y0, y1 = max(0, y - m), min(h, y + m + 1)
            sy = s[y0 - y + m:y1 - y + m]
            c = c.copy()
            c[:3] = np.clip(c[:3] * (1 + r.normal(0, jitter)) + r.normal(0, jitter * .35, 3) * c[3], 0, c[3])
            if wrap:
                ix = np.arange(x - m, x + m + 1) % w
                al = (sy * opacity)[..., None]
                canvas[y0:y1, ix] = canvas[y0:y1, ix] * (1 - al) + c * al
            else:
                x0, x1 = max(0, x - m), min(w, x + m + 1)
                al = (sy[:, x0 - x + m:x1 - x + m] * opacity)[..., None]
                canvas[y0:y1, x0:x1] = canvas[y0:y1, x0:x1] * (1 - al) + c * al
    if keep is not None:
        canvas = canvas * (1 - keep[..., None]) + a * keep[..., None]
    return canvas


def glow(a, thresh=.75, s=(8, 24, 60), amt=.5, wrap=True):
    """Bloom from bright, warm-or-saturated pixels."""
    l = a[..., :3].max(-1)
    m = ss(l, thresh, 1)[..., None] * a[..., :3]
    b = sum(blur(m, q, wrap) for q in s) / len(s) * amt * 2
    o = a.copy()
    o[..., :3] = a[..., :3] + b * (np.maximum(a[..., 3:], 0) - a[..., :3]).clip(0)
    return o


def dilate_alpha(al, r):
    """Soft-edged growth of an alpha mask by r pixels."""
    n = int(np.ceil(r)) + 1
    out = al.copy()
    for dy in range(-n, n + 1):
        for dx in range(-n, n + 1):
            d = np.hypot(dx, dy)
            if d > r + 1:
                continue
            k = min(1, r + 1 - d)
            out = np.maximum(out, np.roll(al, (dy, dx), (0, 1)) * k)
    return out


def halve(a):
    h, w = a.shape[0] // 2 * 2, a.shape[1] // 2 * 2
    a = a[:h, :w]
    return (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4


def _lanczos(n, m):
    """Weights taking n samples to m samples."""
    k = max(n / m, 1)
    c = (np.arange(m) + .5) * n / m - .5
    d = (np.arange(n)[None] - c[:, None]) / k
    W = np.sinc(d) * np.sinc(d / 3) * (np.abs(d) < 3)
    return (W / W.sum(1, keepdims=True)).astype(np.float32)


def resize(a, w, h):
    """Lanczos resize of a premultiplied image."""
    H, W = a.shape[:2]
    o = np.einsum('ij,jkc->ikc', _lanczos(H, h), a, optimize=True)
    o = np.clip(np.einsum('ij,kjc->kic', _lanczos(W, w), o, optimize=True), 0, 1)
    o[..., :3] = np.minimum(o[..., :3], o[..., 3:])
    return o


def fit(a, size=256, margin=8, halo=None):
    """Crop to what is visible, scale to fit inside the margin, centre."""
    m = a[..., 3] > .03
    ys, xs = np.where(m.any(1))[0], np.where(m.any(0))[0]
    c = a[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]
    k = (size - 2 * margin) / max(c.shape[:2])
    w, h = max(1, round(c.shape[1] * k)), max(1, round(c.shape[0] * k))
    c = resize(c, w, h)
    o = np.zeros((size, size, 4), np.float32)
    y, x = (size - h) // 2, (size - w) // 2
    o[y:y + h, x:x + w] = c
    return o


def sheet(imgs, cols, bg='#3f6a52', pad=12, cell=None):
    """Contact sheet for looking at things."""
    ch = cell or max(i.shape[0] for i in imgs)
    cw = cell or max(i.shape[1] for i in imgs)
    rows = -(-len(imgs) // cols)
    H, W = rows * (ch + pad) + pad, cols * (cw + pad) + pad
    o = np.ones((H, W, 4), np.float32)
    o[..., :3] = hexc(bg)
    for k, i in enumerate(imgs):
        y, x = pad + (k // cols) * (ch + pad), pad + (k % cols) * (cw + pad)
        y += (ch - i.shape[0]) // 2
        x += (cw - i.shape[1]) // 2
        o[y:y + i.shape[0], x:x + i.shape[1]] = over(i, o[y:y + i.shape[0], x:x + i.shape[1]])
    return o
