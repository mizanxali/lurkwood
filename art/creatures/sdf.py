"""Smooth-blended volumes, and the mesh around them.

A body is a list of soft primitives (balls, tapered limbs) joined with a smooth
minimum, so necks, cheeks and limbs melt into each other instead of looking
like stuck-on spheres. The same distances give the skin weights, the painted
colour regions and the contact shadows.
"""
import numpy as np

F = np.float32


def vec(v):
    return np.asarray(v, dtype=np.float64)


def rot(rx=0, ry=0, rz=0):
    """Rotation matrix from degrees, applied x, then y, then z."""
    rx, ry, rz = np.radians([rx, ry, rz])
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Z @ Y @ X


class Ball:
    """Ellipsoid."""

    def __init__(self, c, r, turn=(0, 0, 0)):
        self.c = vec(c)
        self.r = vec([r] * 3 if np.isscalar(r) else r)
        self.m = rot(*turn)

    def bounds(self):
        e = np.sqrt(((self.m * self.r) ** 2).sum(1))
        return self.c - e, self.c + e

    def d(self, P):
        q = (P - self.c.astype(F)) @ self.m.astype(F)
        r = self.r.astype(F)
        k0 = np.sqrt(((q / r) ** 2).sum(-1))
        k1 = np.sqrt(((q / (r * r)) ** 2).sum(-1)) + 1e-6
        return np.where(k0 < 1e-4, -r.min(), k0 * (k0 - 1) / k1)

    def flip(self):
        b = Ball(self.c * [1, -1, 1], self.r)
        S = np.diag([1, -1, 1])
        b.m = S @ self.m @ S
        return b


class Limb:
    """Tapered capsule from a to b. `flat=(axis, s)` squeezes it along an axis."""

    def __init__(self, a, b, ra, rb, flat=None):
        self.a, self.b, self.ra, self.rb, self.flat = vec(a), vec(b), ra, rb, flat
        self.S = np.eye(3)
        self.k = 1.0
        if flat:
            n = vec(flat[0]) / np.linalg.norm(flat[0])
            self.S = np.eye(3) + (1 / flat[1] - 1) * np.outer(n, n)
            self.k = flat[1]

    def bounds(self):
        r = max(self.ra, self.rb)
        return np.minimum(self.a, self.b) - r, np.maximum(self.a, self.b) + r

    def d(self, P):
        S = self.S.astype(F)
        p = (P - self.a.astype(F)) @ S
        ba = ((self.b - self.a) @ self.S).astype(F)
        l2 = float(ba @ ba)
        rr = self.ra - self.rb
        a2 = max(l2 - rr * rr, 1e-6)
        il2 = 1 / l2
        y = p @ ba
        z = y - l2
        x2 = ((p * l2 - y[..., None] * ba) ** 2).sum(-1)
        y2 = y * y * l2
        z2 = z * z * l2
        k = np.sign(rr) * rr * rr * x2
        out = (np.sqrt(x2 * a2 * il2) + y * rr) * il2 - self.ra
        out = np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - self.rb, out)
        out = np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - self.ra, out)
        return out * self.k

    def flip(self):
        s = vec([1, -1, 1])
        return Limb(self.a * s, self.b * s, self.ra, self.rb,
                    (vec(self.flat[0]) * s, self.flat[1]) if self.flat else None)


class Chunk:
    """Convex rock: planes around a centre, with softened edges."""

    def __init__(self, c, r, seed=0, n=11, bevel=.04, turn=(0, 0, 0), normals=None):
        self.c = vec(c)
        self.r = vec([r] * 3 if np.isscalar(r) else r)
        rng = np.random.default_rng(seed)
        if normals is None:
            i = np.arange(n) + .5
            ph, th = np.arccos(1 - 2 * i / n), np.pi * (1 + 5 ** .5) * i
            normals = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1)
            normals = normals + rng.normal(0, .22, normals.shape)
            normals /= np.linalg.norm(normals, axis=1)[:, None]
            self.o = rng.uniform(.8, 1.0, n)
        else:
            normals = vec(normals)
            normals = normals / np.linalg.norm(normals, axis=1)[:, None]
            self.o = np.ones(len(normals))
        self.n, self.bevel, self.m = normals, bevel, rot(*turn)

    def bounds(self):
        e = np.full(3, self.r.max() * 1.7)
        return self.c - e, self.c + e

    def d(self, P):
        q = ((P - self.c.astype(F)) @ self.m.astype(F)) / self.r.astype(F)
        s = float(self.r.min())
        D = np.stack([(q @ n.astype(F) - o) * s for n, o in zip(self.n, self.o)])
        mx = D.max(0)
        return mx + self.bevel * np.log(np.exp((D - mx) / self.bevel).sum(0))

    def flip(self):
        c = Chunk(self.c * [1, -1, 1], self.r, bevel=self.bevel, normals=self.n * [1, -1, 1])
        S = np.diag([1, -1, 1])
        c.m, c.o = S @ self.m @ S, self.o
        return c


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25


def surface_nets(D, origin, h):
    """Quads around the zero surface of a grid that is positive on its border."""
    S = D < 0
    nx, ny, nz = D.shape
    stride = np.array([ny * nz, nz, 1])
    pos = np.zeros((D.size, 3), F)
    cnt = np.zeros(D.size, np.int32)
    quads = []
    flat = D.ravel()
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3
        lo = [slice(None)] * 3
        hi = [slice(None)] * 3
        lo[a], hi[a] = slice(0, -1), slice(1, None)
        ix = np.stack(np.nonzero(S[tuple(lo)] != S[tuple(hi)]), 1)
        fid = ix @ stride
        d0, d1 = flat[fid], flat[fid + stride[a]]
        p = ix.astype(F)
        p[:, a] += d0 / (d0 - d1)
        cells = [fid - stride[b] - stride[c], fid - stride[c], fid, fid - stride[b]]
        for cid in cells:
            cnt += np.bincount(cid, minlength=D.size).astype(np.int32)
            for ax in range(3):
                pos[:, ax] += np.bincount(cid, weights=p[:, ax], minlength=D.size).astype(F)
        q = np.stack(cells, 1)
        out = d0 < 0
        q[~out] = q[~out][:, ::-1]
        quads.append(q)
    used = np.nonzero(cnt)[0]
    remap = np.zeros(D.size, np.int64)
    remap[used] = np.arange(len(used))
    V = pos[used] / cnt[used, None] * h + np.asarray(origin, F)
    return V, remap[np.concatenate(quads)]


class Volume:
    """Parts joined smoothly. Each part has a bone, a colour and a blend size."""

    def __init__(self):
        self.parts = []

    def add(self, shape, bone, k=.1, col=None, cut=False, both=False):
        """`both` adds the far-side twin; a bone ending in .R becomes .L."""
        self.parts.append((shape, bone, k, col, cut))
        if both:
            self.parts.append((shape.flip(), bone[:-2] + '.L' if bone.endswith('.R') else bone, k, col, cut))
        return self

    def d(self, P):
        P = np.asarray(P, F)
        out = None
        for shape, _, k, _, cut in self.parts:
            d = shape.d(P)
            if out is None:
                out = d
            elif cut:
                out = -smin(-out, d, k)
            else:
                out = smin(out, d, k)
        return out

    def grad(self, P, e=.004):
        g = np.stack([self.d(P + np.eye(3, dtype=F)[i] * e) - self.d(P - np.eye(3, dtype=F)[i] * e)
                      for i in range(3)], -1) / (2 * e)
        return g

    def normal(self, P):
        g = self.grad(P)
        return g / (np.linalg.norm(g, axis=-1, keepdims=True) + 1e-9)

    def mesh(self, h=.02):
        lo = np.min([p[0].bounds()[0] for p in self.parts if not p[4]], 0) - .3
        hi = np.max([p[0].bounds()[1] for p in self.parts if not p[4]], 0) + .3
        n = np.ceil((hi - lo) / h).astype(int) + 1
        D = np.full(n, 9., F)
        for shape, _, k, _, cut in self.parts:
            pad = k + 5 * h
            a, b = shape.bounds()
            i0 = np.clip(np.floor((a - pad - lo) / h).astype(int), 0, n - 1)
            i1 = np.clip(np.ceil((b + pad - lo) / h).astype(int) + 1, 1, n)
            sl = tuple(slice(x, y) for x, y in zip(i0, i1))
            ax = [(np.arange(x, y) * h + l).astype(F) for x, y, l in zip(i0, i1, lo)]
            G = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
            d = shape.d(G).astype(F)
            D[sl] = -smin(-D[sl], d, k) if cut else smin(D[sl], d, k)
        V, Q = surface_nets(D, lo, h)
        for _ in range(3):
            g = self.grad(V)
            step = (self.d(V) / ((g * g).sum(-1) + 1e-3))[:, None] * g
            V = V - np.clip(step, -h, h)
        return V.astype(F), Q

    def shares(self, P, tau=.05):
        """How much each part owns each point: the source of skin weights."""
        D = np.stack([np.full(len(P), 9., F) if cut else shape.d(np.asarray(P, F))
                      for shape, _, _, _, cut in self.parts], 1)
        D = D - D.min(1, keepdims=True)
        w = np.exp(-D / tau)
        return w / w.sum(1, keepdims=True)

    def occlusion(self, V, N):
        occ = np.zeros(len(V), F)
        for i, w in ((1, .5), (2, .3), (3, .25), (5, .2), (8, .12)):
            h = .055 * i
            occ += w * np.clip(h - self.d(V + N * h), 0, h) / h
        return np.clip(occ, 0, 1)

    def march(self, P, dirn, steps=60, far=1.6):
        """Walk from P along dirn to the surface. Returns points and a hit mask."""
        P = np.asarray(P, F).copy()
        dirn = np.asarray(dirn, F)
        t = np.zeros(len(P), F)
        d = self.d(P)
        for _ in range(steps):
            d = self.d(P + t[:, None] * dirn)
            t += np.where(t < far, d * .8, 0)
        return P + t[:, None] * dirn, np.abs(d) < .01
