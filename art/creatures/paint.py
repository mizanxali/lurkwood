"""Eyes and mouths, painted flat and then laid over the head like a decal.

Canvas units are arbitrary: x to the right and y up, as the viewer sees it.
"""
import numpy as np


def rgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def mix(a, b, t):
    a, b = (rgb(x) if isinstance(x, str) else np.asarray(x) for x in (a, b))
    t = np.asarray(t)
    return a + (b - a) * (t[..., None] if t.ndim else t)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Canvas:
    def __init__(self, ex=1.4, ey=1.4, px=360):
        self.ex, self.ey = ex, ey
        w, h = int(px * ex / max(ex, ey)), int(px * ey / max(ex, ey))
        self.u = 2 * ex / w
        x = (np.arange(w) + .5) / w * 2 * ex - ex
        y = (np.arange(h) + .5) / h * 2 * ey - ey
        self.X, self.Y = np.meshgrid(x, y)
        self.c = np.zeros((h, w, 3))
        self.a = np.zeros((h, w))

    def fill(self, field, col, alpha=1., soft=1.):
        """`field` is positive inside, in canvas units."""
        s = self.u * soft
        m = np.clip(field / s + .5, 0, 1) * alpha
        col = rgb(col) if isinstance(col, str) else np.asarray(col)
        out = m + self.a * (1 - m)
        self.c = np.where(out[..., None] > 1e-6,
                          (col * m[..., None] + self.c * (self.a * (1 - m))[..., None]) / np.maximum(out, 1e-6)[..., None],
                          col * np.ones_like(self.c))
        self.a = out
        return self

    def oval(self, cx, cy, rx, ry, turn=0, p=2.):
        t = np.radians(turn)
        x, y = self.X - cx, self.Y - cy
        x, y = x * np.cos(t) + y * np.sin(t), -x * np.sin(t) + y * np.cos(t)
        k = (np.abs(x / rx) ** p + np.abs(y / ry) ** p) ** (1 / p)
        g = np.sqrt((x / rx ** 2) ** 2 + (y / ry ** 2) ** 2) / np.maximum(np.sqrt((x / rx) ** 2 + (y / ry) ** 2), 1e-6)
        return (1 - k) / np.maximum(g, 1e-6)

    def stroke(self, pts, w):
        """Line through pts; w is one width or one per point."""
        pts = np.asarray(pts, float)
        w = np.full(len(pts), w) if np.isscalar(w) else np.asarray(w, float)
        best = np.full(self.X.shape, -9.)
        for (x0, y0), (x1, y1), w0, w1 in zip(pts[:-1], pts[1:], w[:-1], w[1:]):
            dx, dy = x1 - x0, y1 - y0
            t = np.clip(((self.X - x0) * dx + (self.Y - y0) * dy) / (dx * dx + dy * dy + 1e-12), 0, 1)
            d = np.hypot(self.X - x0 - t * dx, self.Y - y0 - t * dy)
            best = np.maximum(best, w0 + (w1 - w0) * t - d)
        return best

    def poly(self, pts):
        """Signed distance to a closed outline, positive inside."""
        pts = np.asarray(pts, float)
        best = np.full(self.X.shape, 9.)
        inside = np.zeros(self.X.shape, bool)
        for (x0, y0), (x1, y1) in zip(pts, np.roll(pts, -1, 0)):
            dx, dy = x1 - x0, y1 - y0
            t = np.clip(((self.X - x0) * dx + (self.Y - y0) * dy) / (dx * dx + dy * dy + 1e-12), 0, 1)
            best = np.minimum(best, np.hypot(self.X - x0 - t * dx, self.Y - y0 - t * dy))
            hit = ((y0 > self.Y) != (y1 > self.Y))
            with np.errstate(divide='ignore', invalid='ignore'):
                inside ^= hit & (self.X < dx * (self.Y - y0) / (dy if dy else 1e-9) + x0)
        return np.where(inside, best, -best)

    def rgba(self):
        return np.dstack([np.clip(self.c, 0, 1), self.a]).astype(np.float32)


def curve(*pts, n=24):
    """Smooth line through control points (Catmull-Rom)."""
    p = np.asarray(pts, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        a, b, c, d = p[i - 1:i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out + [p[-2:-1]])


INK = '#2a1710'


def eye(near, state='open', lid=.35, slope=.35, iris='#ff9d1f', deep='#2b120c', lidcol='#c9501f',
        white='#fff6e2', shape=(1., 1.), pupil='round', look=(.12, -.02), iris_r=.72, flick=True, low=0.,
        ink=INK, curve_lid=.18):
    """One eye. `lid` is how far the upper lid drops, `slope` how angry it is.

    near: the eye closest to the viewer, which sits on the left of the screen.
    state: open, half, shut (calm), hurt (squeezed) or fierce.
    """
    c = Canvas(1.5, 1.5)
    s = 1 if near else -1            # +s points at the nose
    a, b = shape
    if state == 'hurt':
        pts = np.array([[-.75 * s, .5], [.55 * s, .02], [-.7 * s, -.45]])
        c.fill(c.stroke(pts, [.10, .17, .10]), ink)
        return c.rgba()
    if state == 'shut':
        pts = curve((-a * .95, -.1), (-a * .4, -.42), (a * .4, -.42), (a * .95, -.1))
        c.fill(c.stroke(pts, np.interp(np.linspace(0, 1, len(pts)), [0, .5, 1], [.07, .15, .07])), ink)
        return c.rgba()
    if state == 'fierce':
        lid, slope = lid + .12, slope + .18
    if state == 'half':
        lid, slope = 1.05, .05
    whole = c.oval(0, 0, a, b, p=2.25)
    top = b * (1 - lid) - c.X * s * slope - curve_lid * (c.X / a) ** 2 * b
    below = top - c.Y
    bottom = c.Y + b * (1 - low) - 0 * c.X
    white_f = np.minimum(np.minimum(whole, below * .9), bottom)
    c.fill(whole + .05, ink)
    c.fill(whole - .02, mix(rgb(lidcol), rgb(lidcol) * .8, smooth(b, -b * .2, c.Y)))
    c.fill(white_f - .02, mix(rgb(white) * [.72, .74, .78], white, smooth(.02, .3, below)))
    ix, iy = look[0] * 1., look[1]
    ir = iris_r
    ball = c.oval(ix, iy, ir * a * .98, ir * b * 1.04)
    inside = np.minimum(ball, white_f - .02)
    t = np.clip((c.Y - iy) / (ir * b), -1, 1)
    c.fill(inside, deep)
    inner = c.oval(ix, iy, ir * a * .98 - .09, ir * b * 1.04 - .09)
    c.fill(np.minimum(inner, white_f - .02), mix(iris, rgb(deep) * 1.15, smooth(-.62, .25, t)))
    glow = c.oval(ix, iy - ir * b * .52, ir * a * .55, ir * b * .3)
    c.fill(np.minimum(np.minimum(glow, inner), white_f - .02), mix(iris, '#ffffff', .45), .75, 26)
    if pupil == 'slit':
        pup = c.oval(ix, iy + .02, ir * a * .23, ir * b * .74)
    elif pupil == 'dot':
        pup = c.oval(ix, iy + .02, ir * a * .3, ir * b * .3)
    else:
        pup = c.oval(ix, iy + .06, ir * a * .46, ir * b * .5)
    c.fill(np.minimum(pup, white_f - .02), rgb(deep) * .55)
    # lid shadow on the eyeball, then highlights on top of everything
    c.fill(np.minimum(white_f - .02, .2 - below), rgb(deep) * .6, .38, 14)
    hy = min(iy + ir * b * .42, b * (1 - lid) - .26)
    c.fill(c.oval(ix - ir * a * .36, hy, .25 * a, .27 * b, 20), '#ffffff')
    c.fill(c.oval(ix + ir * a * .42, iy - ir * b * .42, .11 * a, .13 * b), '#ffffff')
    # upper lid line, heavy towards the outer corner
    xs = np.linspace(-a * 1.02, a * 1.02, 60)
    ys = b * (1 - lid) - xs * s * slope - curve_lid * (xs / a) ** 2 * b
    lim = b * np.clip(1 - np.abs(xs / (a * 1.03)) ** 2.25, 0, 1) ** (1 / 2.25)
    ys = np.clip(ys, -lim, lim)
    w = np.interp(-xs * s, [-a, 0, a], [.075, .115, .15])
    c.fill(c.stroke(np.stack([xs, ys], 1), w), ink)
    if flick:
        k = int(np.argmin(np.abs(xs + s * a * .97)))
        x0, y0 = xs[k], ys[k]
        c.fill(c.stroke(curve((x0, y0), (x0 - s * .10, y0 + .03), (x0 - s * .22, y0 + .13)),
                        np.linspace(.15, .03, 49)), ink)
    return c.rgba()


def mouth(kind='smirk', fangs=1, ink=INK, inside='#6e1f22', tongue='#e8697a', w=1., flip=1, thick=.07):
    """`smirk` a sly line, `smile` a wide even one, `open` a shout, `hurt` a wobble.

    x runs from the far cheek (right of screen) to the near cheek (left).
    """
    c = Canvas(1.5, 1.)
    tooth = '#fffaf0'
    if kind == 'smirk':
        pts = curve((-w, .26), (-w * .62, -.08), (-w * .2, -.16), (0, .02), (w * .2, -.14), (w * .55, -.08), (w * .8, .1))
        wd = np.interp(np.linspace(0, 1, len(pts)), [0, .15, .5, 1], [.03, thick, thick, .035])
        if fangs:
            x = -w * .5
            tri = curve((x - .13, -.08), (x - .02, -.42), (x + .13, -.12), n=8)
            c.fill(c.poly(tri) + .045, ink)
            c.fill(c.poly(tri), tooth)
        c.fill(c.stroke(pts, wd), ink)
        c.fill(c.stroke(curve((-w - .1, .2), (-w, .27), (-w + .05, .38)), .05), ink)
    elif kind == 'underbite':
        pts = curve((-w, -.06), (-w * .5, .06), (0, .10), (w * .5, .06), (w, -.06))
        wd = np.interp(np.linspace(0, 1, len(pts)), [0, .12, .88, 1], [.03, thick, thick, .03])
        for x, h in ((-w * .60, .50), (-w * .12, .24), (w * .22, .24), (w * .60, .50)):
            y = .05 - .1 * (x / w) ** 2
            r = .15 if h > .3 else .11
            tri = curve((x - r, y - .05), (x + .01, y + h), (x + r, y - .05), n=8)
            c.fill(c.poly(tri) + .05, ink)
            c.fill(c.poly(tri), tooth)
        c.fill(c.stroke(pts, wd), ink)
        for x in (-w, w):
            c.fill(c.stroke(curve((x, -.05), (x + .06 * np.sign(x), -.14), (x + .05 * np.sign(x), -.26)), .04), ink)
    elif kind == 'smile':
        pts = curve((-w, .2), (-w * .6, -.1), (0, -.22), (w * .6, -.1), (w, .2))
        wd = np.interp(np.linspace(0, 1, len(pts)), [0, .2, .8, 1], [.03, thick, thick, .03])
        c.fill(c.stroke(pts, wd), ink)
        for x in (-w, w):
            c.fill(c.stroke(curve((x - .1, .17), (x, .22), (x + .1, .3)) if x > 0 else
                            curve((x + .1, .17), (x, .22), (x - .1, .3)), .045), ink)
    elif kind == 'grin':
        top = curve((-w, .46), (-w * .5, .27), (0, .22), (w * .5, .27), (w, .46))
        bot = curve((w, .46), (w * .93, .12), (w * .62, -.32), (0, -.52), (-w * .62, -.32), (-w * .93, .12), (-w, .46))
        f = c.poly(np.vstack([top, bot]))
        c.fill(f + .06, ink)
        c.fill(f, mix(inside, rgb(inside) * .55, smooth(-.5, .3, c.Y)))
        c.fill(np.minimum(f, c.oval(.02, -.50, w * .60, .34)), tongue)
        c.fill(np.minimum(f, c.oval(.02, -.40, w * .05, .22)), rgb(tongue) * .8, .7)
        if fangs:
            for x in np.linspace(-.72, .72, fangs * 2):
                y = .22 + .2 * x * x
                tri = np.minimum(c.poly([(x * w - .13, y + .3), (x * w + .13, y + .3), (x * w, y - .24)]), f)
                c.fill(np.minimum(tri + .04, f), ink)
                c.fill(tri, tooth)
    elif kind == 'open':
        top = curve((-w, .5), (-w * .45, .36), (0, .46), (w * .45, .36), (w, .5))
        bot = curve((w, .5), (w * .72, -.35), (0, -.82), (-w * .72, -.35), (-w, .5))
        f = c.poly(np.vstack([top, bot]))
        c.fill(f + .06, ink)
        c.fill(f, mix(inside, rgb(inside) * .55, smooth(-.6, .4, c.Y)))
        c.fill(np.minimum(f, c.oval(.02, -.72, w * .62, .42)), tongue)
        c.fill(np.minimum(f, c.oval(.02, -.62, w * .06, .3)), rgb(tongue) * .8, .7)
        for x in ((-w * .58, w * .58) if fangs else ()):
            tri = np.minimum(c.poly([(x - .19, .7), (x + .19, .7), (x + .02, -.06)]), f)
            c.fill(np.minimum(tri + .045, f), ink)
            c.fill(tri, tooth)
    elif kind == 'hurt':
        pts = curve((-w * .7, -.1), (-w * .35, .1), (0, -.1), (w * .35, .1), (w * .7, -.1))
        c.fill(c.stroke(pts, thick * 1.1), ink)
    return c.rgba()
