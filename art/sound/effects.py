"""One function per effect. The game's names are the function names.

Pitched effects stay on notes shared by both themes (D, F, G, A, C and the
major third for good news), so they sit on the music instead of against it.
"""
from zlib import crc32

import numpy as np

from synth import Band, Mix, band, curve, fade, hz, midi, room, secs, tone

SMALL = room(0.55, 1, 4500, 0.006)
HALL = room(1.3, 2, 4200, 0.012)


def thump(b, vel=0.9, f=110, t60=0.22):
    """The body of every blow, with enough middle for a phone speaker."""
    return b.drum(f, vel, t60, 0.5, 2.3)


# menus -----------------------------------------------------------------------

def press(b):
    m = Mix(0.16)
    m.add(b.block(620, 0.8, 0.055)).add(b.marimba('A4', 0.35, 1.5), 0.002, 0.5)
    return m.render(SMALL)


def card(b):
    m = Mix(0.6)
    m.add(b.swish(0.2, [(0, 900), (0.6, 3200), (1, 2400)], 0.9, 0.35, 0.5), 0, 0.7)
    m.add(b.pluck('D5', 0.6, 1.0), 0.07, 0.6).add(b.pluck('A5', 0.65, 1.0), 0.135, 0.6)
    return m.render(SMALL)


def denied(b):
    m = Mix(0.45)
    for t, p, v in ((0, 'F4', 0.7), (0.115, 'D4', 0.8)):
        m.add(b.marimba(p, v, 1.3), t, 0.8).add(b.marimba(midi(p) + 1, v * 0.5, 1.5), t, 0.5)
        m.add(b.block(330, 0.6, 0.06), t, 0.7)
    return m.render(SMALL)


def coins(b):
    m = Mix(0.75)
    for i, p in enumerate('A5 D6 F#6 A6'.split()):
        t = i * 0.062 + b.rng.uniform(0, 0.008)
        m.add(b.kalimba(p, 0.75, 0.7), t, 0.6, 0.0)
        m.add(b.block(1500 + 260 * i, 0.4, 0.04), t, 0.5)
        m.add(b.blip(500 + 90 * i, 900 + 160 * i, 0.05, 0.35), t + 0.01, 0.5)
    return m.render(SMALL)


# blows -----------------------------------------------------------------------
# The screen shows the blow the moment one of these starts, so the impact is in
# the first few milliseconds and the element follows it. `cast` is the wind-up.

def cast(b):
    m = Mix(0.6)
    m.add(b.swish(0.46, [(0, 420), (0.7, 1700), (1, 2300)], 0.45, 0.72, 0.8), 0, 0.8)
    m.add(b.pluck('D4', 0.5, 0.8), 0.0, 0.4).add(b.pluck('A4', 0.5, 0.8), 0.07, 0.4)
    return m.render(SMALL)


def hit(b):
    m = Mix(0.42)
    m.add(thump(b, 1.0, 150), 0, 0.6)
    m.add(band(b.noise(0.07), 450, 2600) * np.exp(-secs(0.07) * 60), 0, 0.6)
    m.add(b.block(480, 0.9, 0.11), 0.003, 1.1)
    return m.render(SMALL)


def hit_fire(b):
    m = Mix(0.85)
    m.add(b.swish(0.55, [(0, 500), (0.12, 1600), (1, 380)], 1.3, 0.12, 0.9), 0, 0.9)
    m.add(thump(b, 0.9, 95, 0.3), 0.004, 0.8)
    m.add(b.crackle(0.55, 80, 0.7), 0.03, 0.8)
    m.add(b.marimba('A3', 0.6, 0.8), 0.004, 0.4)
    return m.render(SMALL)


def hit_water(b):
    m = Mix(0.8)
    m.add(b.swish(0.38, [(0, 2600), (0.3, 1100), (1, 600)], 1.0, 0.12, 0.8), 0, 0.75)
    m.add(b.blip(170, 420, 0.13, 0.95), 0.01, 0.9)
    for i in range(7):
        f = b.rng.uniform(420, 1000)
        m.add(b.blip(f, f * b.rng.uniform(1.5, 2.1), b.rng.uniform(0.04, 0.08), b.rng.uniform(0.3, 0.6)),
              0.09 + i * 0.05 + b.rng.uniform(0, 0.02), 0.7, b.rng.uniform(-0.5, 0.5))
    return m.render(SMALL)


def hit_nature(b):
    m = Mix(0.7)
    m.add(b.swish(0.2, [(0, 4200), (1, 1100)], 0.5, 0.08, 0.7), 0, 0.6)
    for i, f in enumerate((760, 1020, 640)):
        m.add(b.block(f, 0.85 - 0.15 * i, 0.06), 0.004 + i * 0.045, 0.75, (-0.3, 0.3, 0)[i])
    m.add(thump(b, 0.7, 140, 0.16), 0.003, 0.7)
    m.add(b.pluck('D4', 0.8, 0.8, 0.8, 0.12), 0.005, 0.5)
    m.add(band(b.crackle(0.4, 160, 0.6, 1800, 6000), 1200, 6500), 0.03, 0.6)
    return m.render(SMALL)


def hit_earth(b):
    m = Mix(1.0)
    m.add(b.drum(70, 1.0, 0.5, 0.5, 2.2), 0, 1.0)
    m.add(b.block(210, 0.95, 0.14), 0.004, 0.9).add(b.block(430, 0.9, 0.12), 0.004, 0.9)
    m.add(band(b.crackle(0.6, 60, 1.0, 250, 1100), 180, 2200), 0.03, 1.0)
    for i in range(6):
        t = 0.09 + 0.5 * (i / 6) ** 1.2 + b.rng.uniform(0, 0.03)
        m.add(b.block(b.rng.uniform(260, 560), 0.75 - 0.09 * i, 0.07), t, 0.7, b.rng.uniform(-0.6, 0.6))
    return m.render(SMALL)


def hit_wind(b):
    m = Mix(0.9)
    m.add(b.swish(0.62, [(0, 900), (0.2, 1900), (0.5, 1200), (1, 600)], 0.16, 0.14, 0.8), 0, 0.6, -0.3)
    m.add(b.swish(0.55, [(0, 500), (0.2, 1000), (1, 400)], 0.9, 0.12, 0.9), 0, 0.8, 0.3)
    m.add(b.flute([('A5', 0.12), ('D6', 0.2)], 1.0, 0.35, 0, breath=4), 0.08, 0.35)
    m.add(thump(b, 0.75, 130, 0.18), 0.003, 0.8)
    return m.render(HALL * 0.7)


def hit_lightning(b):
    m = Mix(0.75)
    d = 0.3
    f = curve([(0, 1500), (0.05, 700), (0.12, 980), (0.2, 420), (d, 240)], d, True)
    buzz = tone(f * (1 + 0.35 * np.sin(2 * np.pi * 95 * secs(d))), (1, 0.5, 0.35, 0.2, 0.12))
    gate = (np.sin(2 * np.pi * 47 * secs(d) + 2 * np.sin(2 * np.pi * 9 * secs(d))) > -0.35).astype(float)
    gate = np.convolve(gate, np.hanning(130) / np.hanning(130).sum(), 'same')
    m.add(fade(band(buzz, 250, 4200, 1) * gate * np.exp(-secs(d) * 8), 0.002, 0.03), 0, 0.55)
    m.add(b.crackle(0.35, 130, 0.9, 1200, 5200), 0, 0.8)
    m.add(band(b.noise(0.09), 700, 4800, 1) * np.exp(-secs(0.09) * 48), 0, 0.42)
    m.add(b.drum(88, 0.9, 0.34, 0.3, 2.4), 0.035, 0.85)
    m.add(b.kalimba('A6', 0.5, 0.5), 0.05, 0.3)
    return m.render(SMALL)


def crit(b):
    m = Mix(1.0)
    t = 0.003
    for i, p in enumerate('D5 F#5 A5 D6'.split()):
        m.add(b.pluck(p, 0.6 + 0.1 * i, 0.8), t + 0.03 + i * 0.03, 0.5)
    m.add(b.drum(92, 1.0, 0.42, 0.7, 2.6), t, 1.0)
    m.add(b.block(560, 1.0, 0.12), t, 0.9).add(b.block(1130, 0.7, 0.1), t + 0.004, 0.7)
    for p, v in (('D5', 0.8), ('A5', 0.7), ('F#6', 0.55)):
        m.add(b.kalimba(p, v, 1.1), t + 0.004, 0.55)
    m.add(b.shaker(0.9, 0.3), t, 0.6)
    return m.render(HALL)


def miss(b):
    m = Mix(0.45)
    m.add(b.swish(0.26, [(0, 700), (0.5, 2600), (1, 1500)], 0.35, 0.5, 0.8), 0, 0.8)
    f = curve([(0, 900), (0.2, 520)], 0.2, True)
    m.add(fade(tone(f, (1, 0.2)) * np.sin(np.pi * secs(0.2) / 0.2) ** 2 * 0.3), 0.12, 0.6)
    return m.render(SMALL)


# conditions --------------------------------------------------------------------

def heal(b):
    m = Mix(1.5)
    for i, p in enumerate('D4 A4 D5 E5 F#5 A5'.split()):
        m.add(b.pluck(p, 0.6 + 0.04 * i, 1.6), i * 0.07, 0.5, -0.4 + 0.15 * i, 0.4)
    m.add(b.flute([('A4', 0.25), ('D5', 0.55)], 1.0, 0.5), 0.12, 0.35, 0, 0.5)
    for i, p in enumerate('A6 D7'.split()):
        m.add(b.kalimba(p, 0.4, 0.8), 0.5 + 0.09 * i, 0.3, 0.3, 0.5)
    return m.render(HALL)


def stat_up(b):
    m = Mix(0.75)
    for i, p in enumerate('A4 D5 A5'.split()):
        m.add(b.marimba(p, 0.8), i * 0.07, 0.8).add(b.pluck(midi(p) + 12, 0.4, 0.6), i * 0.07, 0.4)
    m.add(b.swish(0.3, [(0, 700), (1, 3400)], 0.4, 0.7, 0.4), 0, 0.5)
    return m.render(SMALL)


def stat_down(b):
    m = Mix(0.8)
    for i, p in enumerate('A4 F4 C4'.split()):
        m.add(b.marimba(p, 0.8, 1.2), i * 0.085, 0.85)
    d = 0.36
    f = curve([(0, 440), (d, 215)], d, True)
    m.add(fade(tone(f, (1, 0.3, 0.12)) * np.exp(-secs(d) * 5) * 0.4, 0.02, 0.05), 0.08, 0.6)
    return m.render(SMALL)


def burn(b):
    m = Mix(0.6)
    m.add(b.crackle(0.42, 95, 1.0, 900, 4200), 0, 0.9)
    m.add(b.swish(0.4, [(0, 2600), (0.3, 1400), (1, 700)], 1.2, 0.2, 0.55), 0, 0.6)
    m.add(b.drum(150, 0.5, 0.14, 0.2, 1.6), 0.02, 0.6)
    return m.render(SMALL)


def stun(b):
    m = Mix(1.1)
    d = 0.5
    t = secs(d)
    f = 300 * 2 ** ((5 * np.exp(-t * 7) * np.sin(2 * np.pi * 13 * t) + 3 * np.exp(-t * 9)) / 12)
    m.add(fade(tone(f, (1, 0.45, 0.25, 0.1)) * np.exp(-t * 7) * 0.7, 0.002, 0.05), 0, 0.8)
    m.add(b.block(420, 0.7, 0.07), 0, 0.7)
    for i in range(6):
        m.add(b.kalimba(('F6', 'C#6')[i % 2], 0.55 - 0.05 * i, 0.45), 0.13 + i * 0.105, 0.4,
              0.6 * np.sin(i * 1.6), 0.35)
    return m.render(HALL)


def faint(b):
    m = Mix(1.15)
    d = 0.62
    t = secs(d)
    f = curve([(0, 700), (0.1, 740), (0.35, 430), (d, 165)], d, True)
    f *= 1 + 0.018 * np.sin(2 * np.pi * 9 * t) * np.minimum(1, t / 0.2)
    m.add(fade(tone(f, (1, 0.28, 0.12, 0.04)) * np.interp(t, [0, 0.05, 0.4, d], [0, 0.75, 0.6, 0.1]), 0.01, 0.05), 0, 0.6)
    m.add(b.drum(85, 0.9, 0.32, 0.4, 1.9), 0.6, 0.9).add(b.block(230, 0.6, 0.1), 0.604, 0.6)
    m.add(b.shaker(0.6, 0.2), 0.62, 0.6)
    return m.render(SMALL)


def swap(b):
    m = Mix(0.7)
    m.add(b.swish(0.34, [(0, 500), (0.5, 2200), (1, 800)], 0.6, 0.5, 0.8), 0, 0.8)
    m.add(b.marimba('D4', 0.7), 0.05, 0.7).add(b.marimba('A4', 0.8), 0.2, 0.8)
    m.add(b.pluck('D5', 0.5, 0.8), 0.204, 0.5)
    return m.render(SMALL)


# the snare ----------------------------------------------------------------------

def snare_throw(b):
    m = Mix(0.75)
    t = 0.0
    for i in range(5):                                     # the loop whirls, faster each turn
        d = 0.125 - 0.014 * i
        m.add(b.swish(d, [(0, 500 + 130 * i), (0.5, 1300 + 260 * i), (1, 600 + 130 * i)], 0.55, 0.5, 0.45 + 0.09 * i), t, 0.8,
              0.5 * (-1) ** i)
        t += d * 0.86
    m.add(b.pluck('A3', 0.95, 0.9, 0.7, 0.22), t, 0.8).add(b.swish(0.18, [(0, 2600), (1, 900)], 0.5, 0.2, 0.6), t, 0.7)
    return m.render(SMALL)


def snare_shake(b):
    m = Mix(0.5)
    for i, (t, f) in enumerate(((0, 520), (0.055, 680), (0.12, 500), (0.17, 650), (0.235, 470))):
        m.add(b.block(f, (0.85, 0.6, 0.8, 0.5, 0.65)[i], 0.06), t + b.rng.uniform(0, 0.006), 0.8, 0.3 * (-1) ** i)
    d = 0.24                                               # rope under strain
    f = 190 + 40 * np.sin(2 * np.pi * 4 * secs(d))
    creak = band(tone(f, (1, 0.8, 0.7, 0.5, 0.4, 0.3)), 400, 1500) * np.sin(np.pi * secs(d) / d)
    m.add(fade(creak * 0.18), 0.02, 0.6)
    return m.render(SMALL)


def snare_catch(b):
    m = Mix(1.45)
    m.add(b.block(390, 1.0, 0.1), 0, 0.9).add(b.block(980, 0.7, 0.05), 0.022, 0.8).add(thump(b, 0.8, 120, 0.18), 0, 0.7)
    for i, p in enumerate('D5 F#5 A5 D6'.split()):
        t = 0.13 + 0.075 * i
        m.add(b.pluck(p, 0.8, 1.6), t, 0.55, -0.3 + 0.2 * i, 0.35).add(b.marimba(p, 0.7), t, 0.5)
    for i, p in enumerate('F#6 A6 D7'.split()):
        m.add(b.kalimba(p, 0.45, 0.9), 0.44 + 0.07 * i, 0.35, 0.3 - 0.3 * i, 0.5)
    return m.render(HALL)


def snare_break(b):
    m = Mix(0.8)
    d = 0.34
    t = secs(d)
    f = curve([(0, 330), (0.05, 250), (d, 120)], d, True) * (1 + 0.03 * np.sin(2 * np.pi * 24 * t) * np.exp(-t * 6))
    m.add(fade(tone(f, (1, 0.7, 0.5, 0.35, 0.2, 0.12)) * np.exp(-t * 9) * 0.6, 0.001, 0.04), 0, 0.9)
    for i, fq in enumerate((900, 1350, 700, 1100)):
        m.add(b.block(fq, 0.9 - 0.15 * i, 0.05), 0.004 + 0.036 * i, 0.75, 0.4 * (-1) ** i)
    m.add(b.crackle(0.3, 90, 0.7, 700, 3600), 0.01, 0.8)
    m.add(b.swish(0.26, [(0, 900), (1, 2800)], 0.5, 0.5, 0.5), 0.14, 0.6)
    return m.render(SMALL)


# growing -------------------------------------------------------------------------

def egg_wobble(b):
    m = Mix(0.5)
    for t, f, v in ((0, 560, 0.9), (0.13, 470, 0.7), (0.235, 540, 0.45)):
        m.add(b.block(f, v, 0.11), t, 0.8, -0.2 if t else 0.2).add(b.blip(f * 0.45, f * 0.55, 0.08, 0.6 * v), t, 0.8)
    return m.render(SMALL)


def egg_hatch(b):
    m = Mix(2.0)
    t, gap = 0.0, 0.17
    for i in range(6):
        m.add(b.block(620 + 110 * i, 0.55 + 0.07 * i, 0.05), t, 0.8, 0.3 * (-1) ** i)
        m.add(b.crackle(0.07, 170, 0.6, 1400, 5200), t, 0.8)
        t += gap
        gap *= 0.76
    m.add(b.blip(260, 900, 0.12, 0.9), t, 0.9).add(thump(b, 0.8, 130, 0.2), t, 0.8)
    m.add(b.crackle(0.25, 110, 0.7, 1200, 5000), t, 0.7)
    for i, p in enumerate('A4 D5 F#5 A5 D6 F#6'.split()):
        m.add(b.kalimba(p, 0.7, 1.1), t + 0.12 + i * 0.065, 0.5, -0.4 + 0.16 * i, 0.4)
        m.add(b.pluck(p, 0.6, 1.4), t + 0.124 + i * 0.065, 0.4, 0, 0.3)
    return m.render(HALL)


def level_up(b):
    m = Mix(1.7)
    s = 0.095
    for i, (p, n) in enumerate((('D5', 0), ('D5', 1), ('F#5', 2), ('A5', 3.5))):
        m.add(b.marimba(p, 0.85), n * s, 0.7).add(b.pluck(p, 0.8, 1.4), n * s + 0.003, 0.5)
        m.add(b.pluck(midi(p) - 12, 0.6, 1.0), n * s, 0.35)
    m.add(b.flute([('A5', 0.3), ('D6', 0.55)], 1.0, 0.6, reedy=0.2), 3.5 * s, 0.34, 0, 0.4)
    m.add(b.drum(110, 0.8, 0.3), 3.5 * s, 0.6).add(b.shaker(0.7, 0.25), 3.5 * s, 0.6)
    for i, p in enumerate('F#6 A6 D7'.split()):
        m.add(b.kalimba(p, 0.42, 0.8), 0.52 + 0.07 * i, 0.35, 0.3, 0.5)
    return m.render(HALL)


def evolve(b):
    m = Mix(3.6)
    ladder = 'D4 A4 E5 A4 E4 B4 F#5 B4 F#4 C#5 G#5 C#5 A4 E5 A5 C#6'.split()
    t, gap = 0.0, 0.135
    for i, p in enumerate(ladder):
        v = 0.35 + 0.035 * i
        m.add(b.pluck(p, v, 1.4), t, 0.5, 0.5 * np.sin(i), 0.4).add(b.kalimba(midi(p) + 12, v * 0.7, 0.8), t + 0.01, 0.35, -0.4 * np.sin(i), 0.5)
        t += gap
        gap *= 0.955
    m.add(b.pad(['D4', 'A4', 'E5'], t, 0.9), 0, 0.5, 0, 0.5)
    m.add(b.swish(t, [(0, 400), (1, 3600)], 0.5, 0.92, 0.5), 0, 0.5)
    for i in range(6):
        m.add(b.drum(100, 0.35 + 0.08 * i, 0.14, 0.3), t - 0.09 * (6 - i), 0.45)
    m.add(b.drum(82, 1.0, 0.5, 0.5, 2.0), t, 0.8).add(b.bass('D2', 0.9, 1.0), t, 0.6)
    for i, p in enumerate('D4 A4 D5 F#5 A5'.split()):
        m.add(b.pluck(p, 0.85, 2.2), t + 0.012 * i, 0.42, -0.4 + 0.2 * i, 0.4).add(b.marimba(p, 0.6), t + 0.012 * i, 0.28)
    m.add(b.flute([('F#5', 0.22), ('A5', 0.22), ('D6', 0.8)], 1.0, 0.65), t + 0.05, 0.34, 0, 0.45)
    for i, p in enumerate('D7 A6 F#6 D6'.split()):
        m.add(b.kalimba(p, 0.42, 1.0), t + 0.3 + i * 0.09, 0.3, -0.4 + 0.25 * i, 0.5)
    return m.render(HALL)


# other people -----------------------------------------------------------------------

def raid_alert(b):
    """Someone is at the den: a knock on the log and a cheeky pipe, twice."""
    m = Mix(2.0)
    s = 0.088
    for r in range(2):
        t0 = r * 8 * s
        for i, v in ((0, 0.9), (1, 0.6), (2, 0.95), (4, 0.9), (5, 0.6), (6, 0.95)):
            m.add(b.block((430, 430, 560)[i % 4 if i % 4 < 3 else 0], v, 0.1), t0 + i * s, 0.75, 0.2 * (-1) ** i)
            m.add(b.drum(170, v * 0.7, 0.14, 0.4, 1.4), t0 + i * s, 0.6)
        up = ('A5', 'A5', 'D6') if r == 0 else ('A5', 'D6', 'F6')
        m.add(b.flute([(up[0], 1), (up[1], 1), (up[2], 2), (up[0], 1), (up[1], 1), (up[2], 2)], s, 0.75, 0, False, reedy=0.6), t0, 0.5, 0, 0.2)
        for i in (2, 6):
            m.add(b.pluck('D4', 0.8, 0.7, 0.8, 0.15), t0 + i * s, 0.4).add(b.pluck('F4', 0.8, 0.7, 0.8, 0.15), t0 + i * s, 0.4)
    m.add(b.marimba('D5', 0.8), 16 * s, 0.6).add(b.marimba('A5', 0.7), 16 * s, 0.5).add(b.drum(100, 0.9, 0.3), 16 * s, 0.7)
    return m.render(SMALL)


def bubble(b):
    m = Mix(0.95)
    for i in range(5):
        f = 300 * 1.28 ** i
        m.add(b.blip(f, f * 1.7, 0.075, 0.5 + 0.06 * i), i * 0.055, 0.7, 0.3 * (-1) ** i)
    d = 0.5
    t = secs(d)
    f = curve([(0, 330), (0.22, 700), (d, 660)], d, True) * (1 + 0.012 * np.sin(2 * np.pi * 7 * t))
    m.add(fade(tone(f, (1, 0.1, 0.06)) * np.interp(t, [0, 0.1, 0.25, d], [0, 0.5, 0.45, 0]), 0.02, 0.05), 0.2, 0.6, 0, 0.5)
    m.add(b.kalimba('A6', 0.45, 0.7), 0.44, 0.4, 0, 0.5)
    return m.render(HALL)


def arrive(b):
    """Leaves part, and something looks at you."""
    m = Mix(1.2)
    for i in range(3):
        m.add(band(b.crackle(0.15, 220, 0.8, 1600, 5600, False), 1000, 6000), i * 0.115, 0.7, -0.5 + 0.4 * i)
        m.add(b.swish(0.15, [(0, 1500), (0.5, 3200), (1, 1800)], 1.0, 0.4, 0.4), i * 0.115, 0.7, -0.5 + 0.4 * i)
    m.add(b.flute([('D5', 0.12), ('F5', 0.12), ('A5', 0.28)], 1.0, 0.65, 0.6), 0.34, 0.5, 0.1, 0.4)
    m.add(b.marimba('D5', 0.5), 0.34, 0.5).add(b.marimba('A5', 0.5), 0.58, 0.5)
    return m.render(HALL)


def met(b):
    """A lantern and a wave: two warm chords."""
    m = Mix(1.4)
    for t, notes in ((0, 'F4 A4 C5'), (0.17, 'A4 C5 F5')):
        for k, p in enumerate(notes.split()):
            m.add(b.pluck(p, 0.75, 1.7), t + 0.012 * k, 0.45, -0.2 + 0.2 * k, 0.35).add(b.marimba(p, 0.55), t + 0.012 * k, 0.4)
    m.add(b.kalimba('C6', 0.5, 0.9), 0.36, 0.4, 0.2, 0.5).add(b.kalimba('F6', 0.5, 0.9), 0.45, 0.4, -0.2, 0.5)
    return m.render(HALL)


# Where each sits against a full blow, in dB. Things you hear all day are softer.
LEVELS = {
    'press': -8, 'card': -5, 'denied': -4, 'coins': -3, 'cast': -5, 'hit': 0, 'hit_fire': 0, 'hit_water': 0,
    'hit_nature': 0, 'hit_earth': 0, 'hit_wind': 0, 'hit_lightning': 0, 'crit': 1.5, 'miss': -4,
    'heal': -2, 'stat_up': -2, 'stat_down': -2, 'burn': -4, 'stun': -2, 'faint': -1, 'swap': -3,
    'snare_throw': -1, 'snare_shake': -2, 'snare_catch': 0, 'snare_break': 0, 'egg_wobble': -3,
    'egg_hatch': 0, 'level_up': 0, 'evolve': 0, 'raid_alert': 1.5, 'bubble': -3, 'arrive': -3, 'met': -2,
}


def make(name):
    # Seeded by name, so adding a sound never changes the others.
    return globals()[name](Band(crc32(name.encode())))
