"""A short voice for each family, once per form: the same throat, grown up.

A form is not the same file slowed down. The pitch falls a lot, the throat
grows a little, the call takes longer and gets rougher, as in real animals.
"""
import numpy as np
from scipy.signal import iirpeak, lfilter

from synth import SR, Band, Mix, band, curve, fade, room, secs, tone

WOOD = room(0.4, 8, 4000, 0.004)
PITCH = (1.0, 0.76, 0.56)
THROAT = (1.0, 0.86, 0.72)
LENGTH = (1.0, 1.15, 1.35)
ROUGH = (0.0, 0.35, 0.7)


def throat(b, f0, formants, open_, growl, breath=0.05):
    """A buzzing voice through a moving-size mouth: (hertz, width, gain) each."""
    n = len(f0)
    t = np.arange(n) / SR
    f = f0 * (1 + 0.006 * np.sin(2 * np.pi * 31 * t))
    f = f * (1 + 0.05 * growl * np.sin(2 * np.pi * 38 * t))
    top = int(min(26, 7000 / f0.max()))
    src = tone(f, [1 / k ** 1.25 for k in range(1, top + 1)])
    src *= 1 - 0.55 * growl * (0.5 + 0.5 * np.sin(2 * np.pi * 38 * t + 1))
    src += breath * 6 * band(b.noise(n / SR + 0.01)[:n], 500, 5000)
    out = 0.22 * src
    for fq, q, g in formants:
        bb, aa = iirpeak(fq, q, fs=SR)
        out = out + g * lfilter(bb, aa, src)
    return out * open_


def shape(points, d):
    """An envelope drawn in fractions of the call."""
    return curve([(a * d, v) for a, v in points], d)


def pitch(points, d, scale):
    return curve([(a * d, v * scale) for a, v in points], d, True)


def fox(b, k):
    """Yip, and a little growled tail: 'yip-arr'."""
    d, p, q = 0.36 * LENGTH[k], PITCH[k], THROAT[k]
    f = pitch([(0, 420), (0.12, 860), (0.3, 700), (0.42, 430), (0.6, 520), (1, 330)], d, p)
    e = shape([(0, 0), (0.06, 1), (0.28, 0.8), (0.4, 0.12), (0.52, 0.7), (0.8, 0.4), (1, 0)], d)
    return throat(b, f, [(950 * q, 4, 1), (2100 * q, 6, 0.6), (3300 * q, 7, 0.3)], e, ROUGH[k] + 0.15)


def axolotl(b, k):
    """A wet, smiling 'bloo-wip'."""
    d, p, q = 0.4 * LENGTH[k], PITCH[k], THROAT[k]
    f = pitch([(0, 330), (0.25, 270), (0.5, 360), (0.62, 300), (0.85, 760), (1, 880)], d, p)
    e = shape([(0, 0), (0.08, 0.9), (0.42, 0.7), (0.55, 0.15), (0.7, 1), (0.9, 0.7), (1, 0)], d)
    x = throat(b, f, [(520 * q, 5, 1.2), (1250 * q, 7, 0.4)], e, ROUGH[k] * 0.4, 0.02) * 0.7
    x = band(x, None, 2600, 1)
    m = np.zeros(int((d + 0.12) * SR))
    m[:len(x)] = x
    for i in range(3 + k):
        fq = b.rng.uniform(420, 700) * p
        g = b.blip(fq, fq * 1.8, 0.05 * LENGTH[k], 0.28)
        at = int((0.1 + 0.26 * i / (1 + 0.3 * k)) * d * SR)
        m[at:at + len(g)] += g[:len(m) - at]
    return m


def jackalope(b, k):
    """A quick purring chitter that ends on a question."""
    d, p, q = 0.38 * LENGTH[k], PITCH[k], THROAT[k]
    f = pitch([(0, 560), (0.55, 620), (0.7, 560), (1, 980)], d, p)
    t = secs(d)
    trill = 0.5 + 0.5 * np.sin(2 * np.pi * (27 - 5 * k) * t - 1.5)
    trill = np.where(t < 0.62 * d, 0.12 + 0.88 * trill ** 1.5, 1.0)
    trill = np.convolve(np.pad(trill, 150, 'edge'), np.hanning(301) / np.hanning(301).sum(), 'valid')[:len(t)]
    e = shape([(0, 0), (0.08, 0.8), (0.55, 0.8), (0.66, 0.35), (0.78, 1), (1, 0)], d) * trill
    return throat(b, f, [(1250 * q, 4, 1), (2600 * q, 7, 0.5)], e, ROUGH[k] * 0.6, 0.06)


def mole(b, k):
    """A stubborn snort: 'hrumph'."""
    d, p, q = 0.4 * LENGTH[k], PITCH[k], THROAT[k]
    f = pitch([(0, 230), (0.2, 285), (0.45, 235), (0.6, 250), (1, 165)], d, p)
    e = shape([(0, 0), (0.1, 0.9), (0.35, 0.6), (0.45, 0.25), (0.6, 1), (0.85, 0.5), (1, 0)], d)
    x = throat(b, f, [(560 * q, 3, 1.2), (1150 * q, 5, 0.7), (2300 * q, 6, 0.25)], e, ROUGH[k] + 0.3, 0.05)
    puff = band(b.noise(d)[:len(x)], 450 * q, 2200 * q) * shape([(0, 0.7), (0.12, 0.5), (0.3, 0.05), (0.5, 0.02), (0.6, 0.5), (0.8, 0.1), (1, 0)], d)
    return x + 0.35 * puff


def owl(b, k):
    """Two hoots, the second one judging you."""
    d, p = 0.44 * LENGTH[k], PITCH[k]
    f = pitch([(0, 500), (0.12, 560), (0.3, 520), (0.42, 500), (0.55, 660), (0.8, 620), (1, 480)], d, p)
    e = shape([(0, 0), (0.08, 0.8), (0.26, 0.6), (0.36, 0.03), (0.44, 0.03), (0.54, 1), (0.8, 0.7), (1, 0)], d)
    f *= 1 + (0.012 + 0.012 * ROUGH[k]) * np.sin(2 * np.pi * 21 * secs(d))
    x = tone(f, (1, 0.34, 0.16, 0.05 + 0.08 * ROUGH[k])) * e
    air = band(b.noise(d)[:len(x)], 500 * p, 1800) * e
    return x + 0.16 * air


def moth(b, k):
    """A fuzzy electric 'zz-zip'."""
    d, p, q = 0.38 * LENGTH[k], PITCH[k], THROAT[k]
    f = pitch([(0, 390), (0.45, 440), (0.55, 520), (0.75, 1040), (1, 780)], d, p)
    t = secs(d)
    wing = 0.55 + 0.45 * np.sin(2 * np.pi * (58 - 12 * k) * t)
    e = shape([(0, 0), (0.08, 0.7), (0.45, 0.6), (0.52, 0.25), (0.65, 1), (0.85, 0.6), (1, 0)], d)
    x = throat(b, f, [(1500 * q, 3, 0.8), (3000 * q, 5, 0.5)], e * np.where(t < 0.55 * d, wing, 0.75 + 0.25 * wing), ROUGH[k] * 0.5, 0.03)
    return x + 0.2 * fade(tone(f * 2.01, (1, 0.2)) * e)


VOICES = {'fox': fox, 'axolotl': axolotl, 'jackalope': jackalope, 'mole': mole, 'owl': owl, 'moth': moth}


def make(species, form):
    x = VOICES[species](Band(100 + form), form - 1)
    x = band(fade(x, 0.006, 0.02), 110)
    m = Mix(len(x) / SR + 0.16)
    m.add(x / np.abs(x).max(), 0, 0.8, 0, 0.18)
    return m.render(WOOD)
