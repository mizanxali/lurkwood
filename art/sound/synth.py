"""The instruments and the room. Everything is made from sines and noise.

Every instrument returns a mono float array that starts at its attack. `Mix`
places them in time and space and adds the reverb.
"""
import re

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100
STEPS = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi(name):
    """'F#4' to 66. Numbers pass through."""
    if not isinstance(name, str):
        return name
    letter, sharp, octave = re.fullmatch(r'([A-G])([#b]?)(-?\d)', name).groups()
    return STEPS[letter] + {'#': 1, 'b': -1, '': 0}[sharp] + 12 * (int(octave) + 1)


def hz(note):
    return 440.0 * 2 ** ((midi(note) - 69) / 12)


def secs(t):
    return np.arange(int(t * SR)) / SR


def fade(x, a=0.002, r=0.01):
    """Raised-cosine ends, so nothing starts or stops on a step."""
    x = x.copy()
    na, nr = max(2, int(a * SR)), max(2, int(r * SR))
    na, nr = min(na, len(x) // 2), min(nr, len(x) // 2)
    x[:na] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(na) / na)
    x[-nr:] *= 0.5 + 0.5 * np.cos(np.pi * (np.arange(nr) + 1) / nr)
    return x


def band(x, lo=None, hi=None, order=2):
    if lo and hi:
        return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)
    if lo:
        return sosfilt(butter(order, lo, 'high', fs=SR, output='sos'), x)
    return sosfilt(butter(order, hi, 'low', fs=SR, output='sos'), x)


def smooth(x, t):
    """Gaussian-ish smoothing over about `t` seconds, no overshoot."""
    n = max(3, int(t * SR) | 1)
    w = np.hanning(n + 2)[1:-1]
    pad = np.concatenate([np.full(n // 2, x[0]), x, np.full(n // 2, x[-1])])
    return fftconvolve(pad, w / w.sum(), 'valid')


def curve(points, dur, geometric=False):
    """Line through (time, value) points; geometric suits pitch."""
    t = secs(dur)
    ts, vs = zip(*points)
    if geometric:
        return np.exp(np.interp(t, ts, np.log(vs)))
    return np.interp(t, ts, vs)


def tone(freq, harmonics=(1.0,), phase=0.0):
    """Sines that follow a pitch curve."""
    ph = 2 * np.pi * np.cumsum(freq) / SR + phase
    return sum(a * np.sin(ph * (i + 1)) for i, a in enumerate(harmonics))


class Band:
    """The players. One generator per piece keeps renders repeatable."""

    def __init__(self, seed):
        self.rng = np.random.default_rng(seed)

    def noise(self, t):
        return self.rng.standard_normal(int(t * SR))

    # strings ---------------------------------------------------------------

    def pluck(self, note, vel=0.8, ring=2.2, dark=1.0, damp=None, pos=0.22):
        """A small harp or lute. `damp` stops the string after that long."""
        f = hz(note) * 2 ** (self.rng.normal(0, 1.5) / 1200)
        t60 = ring * (220 / f) ** 0.45
        t = secs(min(t60 * 1.1, 4.0))
        out = np.zeros_like(t)
        bright = 2600 * (0.45 + 0.75 * vel) / dark
        for n in range(1, int(min(36, 14000 / f)) + 1):
            fn = n * f * np.sqrt(1 + 0.00009 * n * n)
            amp = abs(np.sin(np.pi * n * pos)) / n ** 0.9 * np.exp(-fn / bright)
            if amp < 1e-4:
                continue
            rate = 6.9 / t60 * (1 + 0.16 * n + 0.006 * n * n)
            env = np.exp(-rate * t)
            # Two strings a hair apart: the slow beat is what makes it warm.
            cents = 1.6 * self.rng.uniform(0.6, 1.4)
            p = self.rng.uniform(0, 0.6)
            out += amp * env * (
                0.6 * np.sin(2 * np.pi * fn * t + p)
                + 0.4 * np.sin(2 * np.pi * fn * 2 ** (cents / 1200) * t + p))
        nail = band(self.noise(0.02), 900, 3800) * np.exp(-secs(0.02) * 260)
        out[:len(nail)] += 0.10 * vel * nail
        # The wooden box: a little more around its two resonances.
        out += 0.35 * band(out, 170, 260, 1) + 0.25 * band(out, 380, 560, 1)
        if damp:
            out *= np.exp(-np.maximum(0, t - damp) * 28)
        return fade(out * vel, 0.0015, 0.03)

    def bass(self, note, vel=0.8, dur=0.5):
        """Plucked double bass, thumb side. Harmonics keep it audible on a phone."""
        f = hz(note)
        t = secs(dur + 0.5)
        out = np.zeros_like(t)
        for n, a in enumerate([0.8, 0.9, 0.7, 0.46, 0.26, 0.12], 1):
            out += a * np.exp(-t * (2.6 + 1.5 * n)) * np.sin(2 * np.pi * f * n * t * (1 + 0.0001 * n))
        thumb = band(self.noise(0.03), 200, 1200) * np.exp(-secs(0.03) * 170)
        out[:len(thumb)] += 0.16 * thumb
        out *= np.exp(-np.maximum(0, t - dur) * 16)
        return fade(out * vel * 0.8, 0.003, 0.05)

    # bars ------------------------------------------------------------------

    def marimba(self, note, vel=0.8, soft=1.0):
        """Rosewood bar with a yarn mallet: modes near 1, 4 and 10."""
        f = hz(note)
        t60 = 0.95 * (262 / f) ** 0.6
        t = secs(min(1.6, t60 * 1.2))
        out = np.zeros_like(t)
        for ratio, a, k in ((1, 1, 1), (3.98, 0.20 * vel / soft, 3.6), (9.7, 0.05 * vel / soft, 9)):
            if f * ratio < 14000:
                out += a * np.exp(-6.9 / t60 * k * t) * np.sin(2 * np.pi * f * ratio * t)
        mallet = band(self.noise(0.018), 300, 1700) * np.exp(-secs(0.018) * 300)
        out[:len(mallet)] += 0.22 * vel / soft * mallet
        return fade(out * vel, 0.002, 0.03)

    def kalimba(self, note, vel=0.7, ring=1.1):
        """Thumb piano: the small bright things, still made of wood and tin."""
        f = hz(note)
        t = secs(ring * 1.2)
        out = np.zeros_like(t)
        for ratio, a, k in ((1, 1, 1), (2.0, 0.13, 1.6), (5.6, 0.10 * vel, 5), (2 ** (3 / 1200), 0.35, 1.1)):
            if f * ratio < 14000:
                out += a * np.exp(-6.9 / ring * k * t) * np.sin(2 * np.pi * f * ratio * t)
        tick = band(self.noise(0.008), 1500, 5000) * np.exp(-secs(0.008) * 500)
        out[:len(tick)] += 0.10 * vel * tick
        return fade(out * vel * 0.75, 0.0015, 0.04)

    # breath ----------------------------------------------------------------

    def flute(self, notes, beat, vel=0.7, vibrato=1.0, legato=True, breath=1.0, reedy=0.0):
        """A whole phrase in one breath: [(note or None, beats), ...]."""
        total = sum(b for _, b in notes) * beat
        n = int((total + 0.35) * SR)
        f0, amp, vib = np.zeros(n), np.zeros(n), np.zeros(n)
        last = next(hz(p) for p, _ in notes if p is not None)
        pos = 0.0
        for i, (p, b) in enumerate(notes):
            a, z = int(pos * SR), int((pos + b * beat) * SR)
            pos += b * beat
            if p is None:
                f0[a:z] = last
                continue
            last = hz(p)
            f0[a:z] = last
            length = z - a
            follows = i + 1 < len(notes) and notes[i + 1][0] is not None
            sound = length if (legato and follows) else int(length * (0.9 if legato else 0.62))
            u = np.arange(sound) / SR
            dyn = vel * self.rng.uniform(0.92, 1.05) * (0.88 + 0.12 * np.sin(np.pi * np.arange(sound) / sound))
            dyn *= 1 - 0.45 * np.exp(-u / 0.035)          # the tongue
            amp[a:a + sound] = dyn
            vib[a:a + sound] = np.clip((u - 0.16) / 0.35, 0, 1)
        f0[f0 == 0] = last
        f0 = np.exp(smooth(np.log(f0), 0.045 if legato else 0.02))
        amp = smooth(amp, 0.05 if legato else 0.028)
        vib = smooth(vib, 0.08) * vibrato
        t = np.arange(n) / SR
        wob = np.sin(2 * np.pi * (5.0 * t + 0.15 * np.sin(2 * np.pi * 0.37 * t)))
        drift = smooth(self.rng.standard_normal(n), 0.25)
        drift *= 2.0 / (np.abs(drift).max() + 1e-9)
        f = f0 * 2 ** ((10 * vib * wob + 2.0 * drift) / 1200)
        amp *= 1 + 0.09 * vib * wob
        ph = 2 * np.pi * np.cumsum(f) / SR
        loud = amp / max(vel, 1e-3)
        out = amp * np.sin(ph)
        for k, a in ((2, 0.26 + 0.2 * reedy), (3, 0.13 + 0.25 * reedy), (4, 0.04 + 0.1 * reedy), (5, 0.02 + 0.08 * reedy)):
            out += amp * a * loud * np.sin(k * ph + 0.3 * k)
        air = self.noise(n / SR + 0.01)[:n]
        out += 0.055 * breath * amp * band(air, 900, 5200, 1)
        return fade(out * 0.7, 0.01, 0.08)

    def pad(self, notes, dur, vel=0.5):
        """Bowed strings far back between the trees."""
        t = secs(dur + 0.9)
        out = np.zeros_like(t)
        for note in notes:
            for cents in (-7, 0, 6):
                f = hz(note) * 2 ** ((cents + self.rng.normal(0, 1)) / 1200)
                ph = 2 * np.pi * f * t + 0.02 * np.sin(2 * np.pi * 4.6 * t + self.rng.uniform(0, 6)) * 3
                p0 = self.rng.uniform(0, 6)
                for k in range(1, 7):
                    if f * k < 4000:
                        out += np.sin(k * (ph + p0)) / k ** 1.7
        env = np.minimum(1, t / 0.55) ** 1.3 * np.exp(-np.maximum(0, t - dur) * 5)
        return fade(band(out, 140, 1900, 1) * env * vel / (3 * len(notes)), 0.05, 0.1)

    # wood and skin -----------------------------------------------------------

    def block(self, f=900, vel=0.7, t60=0.07):
        """Hollow wood: woodblocks, sticks, shells."""
        t = secs(t60 * 2 + 0.02)
        out = np.zeros_like(t)
        for ratio, a, k in ((1, 1, 1), (1.52, 0.35, 1.5), (2.71, 0.28, 2.2), (4.2, 0.1, 3)):
            out += a * np.exp(-6.9 / t60 * k * t) * np.sin(2 * np.pi * f * ratio * t + ratio)
        tap = band(self.noise(0.006), 800, 5000) * np.exp(-secs(0.006) * 600)
        out[:len(tap)] += 0.25 * tap
        return fade(out * vel * 0.8, 0.001, 0.01)

    def drum(self, f=95, vel=0.8, t60=0.4, slap=0.2, drop=1.7):
        """Hand drum. The pitch falls a little as the skin settles."""
        t = secs(t60 * 1.3)
        fc = f * (1 + (drop - 1) * np.exp(-t * 38))
        out = np.exp(-6.9 / t60 * t) * tone(fc, (1, 0.35, 0.12))
        out += 0.3 * np.exp(-6.9 / t60 * 2.4 * t) * tone(fc * 1.59)
        s = band(self.noise(0.05), 350, 2600) * np.exp(-secs(0.05) * 90)
        out[:len(s)] += slap * s[:len(out)]
        return fade(out * vel, 0.0015, 0.04)

    def shaker(self, vel=0.5, t60=0.09):
        """Seeds in a gourd."""
        t = secs(t60 * 1.6)
        env = np.minimum(1, t / 0.012) * np.exp(-6.9 / t60 * np.maximum(0, t - 0.012))
        return fade(band(self.noise(len(t) / SR + 0.01)[:len(t)], 3200, 7800, 1) * env * vel * 1.1, 0.003, 0.01)

    # weather ----------------------------------------------------------------

    def swish(self, dur, points, width=0.5, peak=0.4, vel=0.7):
        """Moving air: noise whose centre follows (time, hertz) points."""
        n = int(dur * SR)
        x = self.noise(dur + 0.05)[:n]
        fc = curve([(a * dur, b) for a, b in points], dur, True)[:n]
        t = np.arange(n) / SR
        # State variable filter; one pass per sample is fine at these lengths.
        lo = bp = 0.0
        out = np.empty(n)
        g = np.tan(np.pi * np.minimum(fc, 15000) / SR)
        k = width * 1.6
        for i in range(n):
            v3 = x[i] - lo
            v1 = (bp + g[i] * v3) / (1 + g[i] * (g[i] + k))
            v2 = lo + g[i] * v1
            bp, lo = 2 * v1 - bp, 2 * v2 - lo
            out[i] = v1 * k
        u = t / dur
        env = np.where(u < peak, np.sin(0.5 * np.pi * u / peak) ** 2, np.cos(0.5 * np.pi * (u - peak) / (1 - peak)) ** 2)
        return fade(out * env * vel * 1.2 / np.sqrt(width), 0.004, 0.02)

    def blip(self, f0, f1, dur=0.07, vel=0.6):
        """One bubble: a sine that rises as the bubble shrinks."""
        t = secs(dur)
        f = f0 * (f1 / f0) ** ((t / dur) ** 1.4)
        env = np.minimum(1, t / 0.006) * np.exp(-t * 4.2 / dur)
        return fade(tone(f, (1, 0.12)) * env * vel, 0.003, 0.012)

    def crackle(self, dur, rate, vel=0.5, lo=700, hi=4200, falling=True):
        """Embers, twigs or gravel: many tiny filtered clicks."""
        n = int(dur * SR)
        out = np.zeros(n + SR // 10)
        for _ in range(self.rng.poisson(rate * dur)):
            u = self.rng.uniform() ** (1.6 if falling else 1.0)
            at = int(u * (n - 1))
            f = np.exp(self.rng.uniform(np.log(lo), np.log(hi)))
            t = secs(0.03)
            g = np.exp(-t * self.rng.uniform(160, 420)) * np.sin(2 * np.pi * f * t)
            out[at:at + len(g)] += g * self.rng.uniform(0.2, 1) * (1 - 0.6 * u)
        return fade(out * vel, 0.001, 0.03)


def room(t60, seed, tone_hz=4200, predelay=0.012):
    """A stereo impulse response: early bounces, then a darkening noise tail."""
    rng = np.random.default_rng(seed)
    n = int(t60 * 1.15 * SR)
    t = np.arange(n) / SR
    out = []
    for side in range(2):
        x = rng.standard_normal(n)
        lows = band(x, 180, 900, 1) * np.exp(-6.9 / t60 * t)
        mids = band(x, 900, tone_hz, 1) * np.exp(-6.9 / (t60 * 0.7) * t)
        tail = (lows + 0.8 * mids) * np.minimum(1, t / 0.03)
        tail /= np.sqrt((tail ** 2).sum())
        for _ in range(7):
            at = int(rng.uniform(0.004, 0.05) * SR)
            tail[at] += rng.choice([-1, 1]) * rng.uniform(0.06, 0.16)
        out.append(np.concatenate([np.zeros(int(predelay * SR)), tail]))
    return np.stack(out)


class Mix:
    def __init__(self, dur):
        self.n = int(dur * SR)
        self.dry = np.zeros((2, self.n))
        self.wet = np.zeros((2, self.n))

    def add(self, x, at=0.0, gain=1.0, pan=0.0, send=0.25):
        i = max(0, int(round(at * SR)))
        x = x[:max(0, self.n - i)] * gain
        a = (pan + 1) * np.pi / 4
        lr = np.stack([np.cos(a) * x, np.sin(a) * x]) * np.sqrt(2)
        self.dry[:, i:i + len(x)] += lr
        self.wet[:, i:i + len(x)] += lr * send
        return self

    def render(self, ir):
        wet = np.stack([fftconvolve(self.wet[c], ir[c])[:self.n] for c in (0, 1)])
        return self.dry + wet


# levels ---------------------------------------------------------------------

def k_weight(x):
    """The two filters of ITU-R BS.1770, for 44.1 kHz."""
    shelf = [1.5308412300503478, -2.6509799951547297, 1.1690790799215869,
             1.0, -1.6636551132560204, 0.7125954280732254]
    high = [1.0, -2.0, 1.0, 1.0, -1.9891696736297957, 0.9891990357870394]
    return sosfilt(np.array([shelf, high]), x)


def powers(x, win, hop):
    y = k_weight(np.atleast_2d(x)) ** 2
    c = np.concatenate([np.zeros((y.shape[0], 1)), np.cumsum(y, axis=1)], axis=1)
    n, h = int(win * SR), int(hop * SR)
    if y.shape[1] <= n:
        return np.array([c[:, -1].sum() / n])
    s = np.arange(0, y.shape[1] - n, h)
    return ((c[:, s + n] - c[:, s]) / n).sum(axis=0)


def lufs(x):
    """Gated programme loudness, for music."""
    p = powers(x, 0.4, 0.1)
    p = p[p > 10 ** ((-70 + 0.691) / 10)]
    p = p[p > p.mean() * 0.1]
    return -0.691 + 10 * np.log10(p.mean())


def punch(x):
    """Loudest 150 ms, for effects: how loud a short sound seems."""
    # A mono file plays from both sides, so it counts twice.
    twice = 3.01 if np.atleast_2d(x).shape[0] == 1 else 0
    return -0.691 + 10 * np.log10(powers(x, 0.15, 0.01).max()) + twice


def squeeze(x, ceiling):
    """Soft knee over the last few dB, so one stray peak cannot set the level."""
    knee = ceiling * 0.7
    a = np.abs(x)
    over = a > knee
    y = x.copy()
    y[over] = np.sign(x[over]) * (knee + (ceiling - knee) * np.tanh((a[over] - knee) / (ceiling - knee)))
    return y
