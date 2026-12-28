"""The two themes and the two stings, written out note by note.

A theme renders as one loop plus the tail that rings past its end. The game
starts a second player exactly `loop` seconds after the first, so the tail of
one pass sounds under the start of the next, as it would in a room.
"""
import numpy as np

from synth import Band, Mix, band, hz, midi, room

TAIL = 2.8


def tune(text):
    """'A4:1 -:.5' to [('A4', 1.0), (None, 0.5)]."""
    out = []
    for word in text.replace('|', ' ').split():
        p, b = word.split(':')
        out.append((None if p == '-' else p, float(b)))
    return out


def beats(notes):
    return sum(b for _, b in notes)


def forest():
    """Dusk waltz in D dorian. 32 bars of three at 84."""
    b = Band(11)
    beat = 60 / 84
    bar = 3 * beat
    loop = 32 * bar
    m = Mix(loop + TAIL)

    # Bass note, then the harp's six eighths, bar by bar.
    harp = {
        'Dm':  ('D2', 'D3 A3 D4 F4 D4 A3'), 'Dm9': ('D2', 'D3 A3 E4 F4 E4 A3'),
        'C':   ('C2', 'C3 G3 C4 E4 C4 G3'), 'C/E': ('E2', 'E3 G3 C4 E4 C4 G3'),
        'G/B': ('B1', 'B2 G3 B3 D4 B3 G3'), 'Bb':  ('A#1', 'A#2 F3 A3 D4 A3 F3'),
        'F':   ('F2', 'F3 A3 C4 F4 C4 A3'), 'F/A': ('A1', 'A2 F3 C4 F4 C4 F3'),
        'Gm7': ('G2', 'G2 F3 A#3 D4 A#3 F3'), 'Csus': ('C2', 'C3 G3 D4 F4 E4 G3'),
        'A7s': ('A1', 'A2 E3 G3 D4 G3 E3'), 'A7':  ('A1', 'A2 E3 G3 C#4 G3 E3'),
        'Dm.': ('D2', 'D3 A3 E4 A4 E4 A3'),
    }
    bars = ('Dm9 C G/B Dm Bb F/A Gm7 A7s '
            'Dm9 C G/B Dm Bb C Dm Dm. '
            'F C/E Gm7 Bb F/A Bb C Csus '
            'Dm G/B Bb F/A Gm7 A7 Dm A7s').split()
    # How full each four-bar group is played.
    swell = [0.62, 0.72, 0.80, 0.78, 0.70, 0.86, 0.95, 0.76]

    for i, name in enumerate(bars):
        t0 = i * bar
        level = swell[i // 4]
        root, notes = harp[name]
        notes = notes.split()
        for j, p in enumerate(notes):
            vel = level * (0.92 if j == 0 else 0.66 if j % 2 else 0.76) * b.rng.uniform(0.9, 1.08)
            late = b.rng.normal(0.004, 0.006) + (0.012 if j == 0 else 0)
            if i == 31:
                late += 0.012 * j             # slows down very slightly
            m.add(b.pluck(p, vel, ring=2.0, dark=1.15), t0 + j * beat / 2 + late,
                  0.52, -0.32 + 0.07 * j, 0.34)
        m.add(b.bass(root, 0.75 * level + 0.15, beat * 2.2), t0 + b.rng.normal(0.004, 0.004), 0.44, 0.05, 0.12)

        # Marimba answers on two and three from the ninth bar.
        if 8 <= i < 31:
            top = sorted({midi(p) for p in notes[1:4]})
            for k, at in enumerate((1, 2)):
                for p in top[-2:]:
                    m.add(b.marimba(p + (0 if i < 16 else 12), level * (0.52 - 0.1 * k), soft=1.7),
                          t0 + at * beat + b.rng.normal(0.006, 0.006), 0.40, 0.34, 0.30)

        # Seeds and a far-off stick, only while the middle is open.
        if 12 <= i < 30:
            for at, v in ((0.5, 0.18), (1, 0.32), (1.5, 0.16), (2, 0.30), (2.5, 0.2)):
                m.add(b.shaker(v * level), t0 + at * beat + b.rng.normal(0.003, 0.005), 0.42, 0.45, 0.25)
        if 8 <= i < 30 and i % 2:
            m.add(b.block(620, 0.35 * level), t0 + 2.5 * beat + 0.006, 0.55, -0.5, 0.6)

        # Strings far back.
        chord = [midi(p) for p in notes[1:4]]
        m.add(b.pad(chord, bar * 0.96, level), t0, 0.26, 0.0, 0.5)

    lead = [
        # A: the wanderer's tune.
        (0, 0.74, tune('A4:1 D5:1 E5:.5 F5:.5 | E5:1.5 D5:.5 C5:1 | D5:1 B4:1 G4:.5 A4:.5 | A4:2.4 -:.6')),
        (4, 0.78, tune('D5:1 F5:1 E5:.5 D5:.5 | C5:1.5 A4:.5 F4:1 | G4:1 A#4:1 D5:1 | D5:1 E5:1.5 -:.5')),
        (8, 0.80, tune('A4:1 D5:1 E5:.5 F5:.5 | G5:1.5 E5:.5 C5:1 | D5:1 B4:.5 D5:.5 G5:1 | F5:1 E5:.5 D5:.5 A4:.7 -:.3')),
        (12, 0.78, tune('A#4:1 D5:1 F5:1 | E5:1.5 D5:.5 C5:.5 E5:.5 | D5:2.5 -:.5')),
        # B: the kalimba leads, the flute answers from the fifth bar.
        (20, 0.82, tune('C5:1 F5:1 A5:1 | G5:1 F5:.5 D5:.5 A#4:1 | C5:1 D5:1 E5:1 | G5:1.7 -:.3 E5:1')),
        # A again, from above, and home.
        (24, 0.88, tune('A5:1.5 F5:.5 D5:1 | G5:1 D5:.5 B4:.5 D5:1 | F5:1 D5:1 A#4:1 | C5:1.5 D5:.5 A4:.7 -:.3')),
        (28, 0.76, tune('A#4:1 A4:.5 G4:.5 D5:1 | C#5:1 E5:1 G5:.5 E5:.5 | D5:2.7 -:.3')),
    ]
    for at, vel, notes in lead:
        assert abs(beats(notes) % 3) < 1e-6 or abs(beats(notes) % 3 - 3) < 1e-6, (at, beats(notes))
        m.add(b.flute(notes, beat, vel), at * bar + 0.01, 0.25, 0.08, 0.5)

    kal = [
        (15, tune('-:1 A4:.5 D5:.5 E5:.5 A5:.5')),
        (16, tune('C5:1 A4:.5 C5:.5 F5:1 | E5:1.5 C5:.5 G4:1 | A#4:1 G4:.5 A#4:.5 D5:1 | D5:1.5 C5:.5 A#4:1')),
        (23, tune('-:2 C5:.5 D5:.5')),
        (27, tune('-:2 E5:.5 F5:.5')),
        (30, tune('-:1.5 A5:.5 E5:.5 D5:.5')),
    ]
    for at, notes in kal:
        t = at * bar
        for p, n in notes:
            if p:
                x = b.rng.normal(0.004, 0.006)
                m.add(b.kalimba(p, 0.72, 1.5), t + x, 0.27, -0.2, 0.45)
                m.add(b.pluck(midi(p) - 12, 0.5, ring=1.6), t + x + 0.012, 0.22, -0.1, 0.4)
            t += n * beat
    return loop, m.render(room(2.1, 5, 3600, 0.02))


def battle():
    """A chase in A minor. 32 bars of four at 148."""
    b = Band(23)
    beat = 60 / 148
    bar = 4 * beat
    loop = 32 * bar
    m = Mix(loop + TAIL)
    chords = {
        'Am': ('A2', 'E4 A4 C5'), 'F': ('F2', 'F4 A4 C5'), 'E7': ('E2', 'E4 G#4 D5'),
        'E': ('E2', 'E4 G#4 B4'), 'Dm': ('D2', 'F4 A4 D5'), 'G': ('G2', 'D4 G4 B4'),
        'C': ('C2', 'E4 G4 C5'),
    }
    bars = ('Am Am F E7 Am Am Dm E7 '
            'Am G F E Am G F/E Am '
            'Dm G C F Dm G E E7 '
            'Am Am F E7 Am G F/E E7').split()

    for i, name in enumerate(bars):
        t0 = i * bar
        part = i // 8
        halves = name.split('/') if '/' in name else [name, name]
        stop = i == 31
        # Bass: root, octave and fifth hopping in eighths.
        for j in range(8):
            root = midi(chords[halves[j // 4]][0])
            step = (0, None, 12, 0, 7, None, 12, 7)[j] if part != 2 else (0, 0, 12, 0, 7, 0, 12, 7)[j]
            if step is None or (stop and j > 3):
                continue
            v = 0.95 if j in (0, 4) else 0.72
            m.add(b.bass(root + step, v * b.rng.uniform(0.93, 1.05), beat * 0.42),
                  t0 + j * beat / 2 + b.rng.normal(0.002, 0.003), 0.40, 0.0, 0.08)
        # Short plucked chords off the beat.
        for j in (1, 3, 5, 7):
            if stop and j > 3:
                continue
            notes = chords[halves[j // 4]][1].split()
            for k, p in enumerate(notes):
                m.add(b.pluck(p, (0.62 if j != 7 else 0.72) * b.rng.uniform(0.9, 1.08), ring=0.9, damp=0.11),
                      t0 + j * beat / 2 + 0.006 * k + b.rng.normal(0.002, 0.003), 0.27, -0.42 + 0.1 * k, 0.22)
        # Marimba motor in sixteenths, resting on the stronger lead notes.
        if part in (1, 2, 3) and not stop:
            for j in range(16):
                notes = [midi(p) for p in chords[halves[j // 8]][1].split()]
                p = notes[(0, 1, 2, 1, 0, 2, 1, 2, 0, 1, 2, 1, 2, 1, 0, 1)[j]]
                v = (0.62 if j % 4 == 0 else 0.34 if j % 2 else 0.44) * (0.8 if part == 1 else 1)
                m.add(b.marimba(p, v * b.rng.uniform(0.88, 1.1), soft=1.2),
                      t0 + j * beat / 4 + b.rng.normal(0.002, 0.003), 0.26, 0.42, 0.18)
        # Drums: low skin on one and the push, high skin on two and four.
        lows = {0: 0.95, 3: 0.6, 4: 0.75} if part != 2 else {0: 0.95, 3: 0.6, 4: 0.8, 6: 0.55}
        for j, v in lows.items():
            if not stop:
                m.add(b.drum(86, v, 0.34, 0.45), t0 + j * beat / 2 + b.rng.normal(0.001, 0.002), 0.85, -0.05, 0.12)
        for j in (2, 6):
            if not stop:
                m.add(b.drum(205, 0.7 * b.rng.uniform(0.92, 1.05), 0.17, 0.55, 1.3),
                      t0 + j * beat / 2 + b.rng.normal(0.003, 0.002), 0.78, 0.12, 0.25)
        for j in range(8):
            if not stop:
                m.add(b.shaker((0.34 if j % 2 else 0.5) * b.rng.uniform(0.85, 1.1), 0.06),
                      t0 + j * beat / 2 + b.rng.normal(0.002, 0.003), 0.30, 0.5, 0.12)
        if part != 0 or i % 2:
            for j, f in ((3, 960), (6, 960), (7, 1240)):
                if not stop:
                    m.add(b.block(f, 0.42), t0 + j * beat / 2 + b.rng.normal(0.002, 0.002), 0.55, -0.55, 0.3)
        # Fills close every eighth bar; the last one is wood and skins alone.
        if i % 8 == 7:
            fill = [(8, 260), (9, 260), (10, 205), (11, 205), (12, 160), (13, 160), (14, 120), (15, 120)]
            if stop:
                fill = [(0, 120), (4, 160), (6, 160), (7, 205)] + [(j, f) for j, f in fill if j != 9]
            for j, f in fill:
                m.add(b.drum(f, 0.5 + 0.025 * j, 0.2, 0.4, 1.35), t0 + j * beat / 4 + b.rng.normal(0.001, 0.002),
                      0.62, (f - 190) / 200, 0.22)
        if part in (2, 3) and not stop:
            for h in range(2):
                m.add(b.pad([midi(p) for p in chords[halves[h]][1].split()], bar * 0.46, 0.8),
                      t0 + h * bar / 2, 0.24, 0.0, 0.35)

    riff = [
        (0, 'A4:.5 E5:.5 -:.5 E5:.5 D5:.5 C5:.5 B4:.5 C5:.5 | A4:1 -:.5 G#4:.5 A4:1 -:1'),
        (2, 'F4:.5 C5:.5 -:.5 C5:.5 B4:.5 A4:.5 G#4:.5 A4:.5 | B4:1 -:.5 D5:.5 C5:.5 B4:.5 G#4:1'),
        (4, 'A4:.5 E5:.5 -:.5 E5:.5 D5:.5 C5:.5 B4:.5 C5:.5 | A5:1 -:.5 G5:.5 E5:1 -:1'),
        (6, 'F5:.5 E5:.5 D5:.5 F5:.5 E5:.5 D5:.5 C5:.5 D5:.5 | B4:.5 C5:.5 D5:.5 E5:.5 G#5:1 E5:1'),
    ]
    again = [(at + 24, t) for at, t in riff[:2]] + [
        (28, 'A5:.5 E5:.5 -:.5 E5:.5 D5:.5 C5:.5 B4:.5 C5:.5 | D5:.5 G5:.5 -:.5 G5:.5 F5:.5 D5:.5 B4:1'),
        (30, 'A4:.5 C5:.5 F5:1 E5:.5 D5:.5 B4:.5 G#4:.5 | E5:1 -:3'),
    ]
    for at, text in riff + again:
        notes = tune(text)
        assert beats(notes) == 8, (at, beats(notes))
        t = at * bar
        for p, n in notes:
            if p:
                x = b.rng.normal(0.002, 0.003)
                v = 0.92 if n >= 1 else 0.78
                m.add(b.pluck(p, v, ring=1.3, dark=0.85, damp=0.3), t + x, 0.44, -0.12, 0.2)
                m.add(b.marimba(p, v), t + x + 0.004, 0.40, 0.1, 0.2)
                if at >= 24:
                    m.add(b.kalimba(midi(p) + 12, 0.5, 0.6), t + x, 0.20, 0.25, 0.3)
            t += n * beat
    pipe = [
        (8, 0.80, False, 'E5:1.5 D5:.5 C5:.5 D5:.5 E5:1 | D5:1.5 C5:.5 B4:.5 C5:.5 D5:1 | '
                         'C5:1.5 B4:.5 A4:.5 B4:.5 C5:1 | B4:1 G#4:1 E4:1 -:1'),
        (12, 0.84, False, 'E5:1.5 F5:.5 E5:.5 D5:.5 C5:1 | D5:1 G5:1 F5:.5 D5:.5 B4:1 | '
                          'A4:.5 C5:.5 F5:1 E5:.5 D5:.5 B4:.5 G#4:.5 | A4:1 -:1 E5:.5 A5:.5 -:1'),
        (16, 0.86, True, 'F5:2 A5:1 F5:1 | G5:2 D5:1 B4:1 | E5:2 G5:1 E5:1 | F5:2 C5:1 A4:.7 -:.3'),
        (20, 0.92, True, 'D5:1 E5:1 F5:1 A5:1 | G5:1.5 F5:.5 D5:1 B4:1 | E5:2 F5:1 E5:1 | G#5:2 B5:1.6 -:.4'),
        (24, 0.55, True, 'E5:4 | C5:3 -:1 | A4:4 | G#4:3 -:1'),
        (28, 0.70, True, 'C5:4 | B4:2 D5:2 | F5:2 D5:2 | E5:1 -:3'),
    ]
    for at, vel, legato, text in pipe:
        notes = tune(text)
        assert abs(beats(notes) - 16) < 1e-6, (at, beats(notes))
        m.add(b.flute(notes, beat, vel, vibrato=0.8, legato=legato, reedy=0.45), at * bar + 0.004, 0.27, 0.06, 0.3)
    return loop, m.render(room(1.1, 9, 4200, 0.01))


def victory():
    """Up the hill and a chord in the sun: D major, 3 s."""
    b = Band(31)
    m = Mix(3.4)
    s = 0.105
    for i, p in enumerate('A4 D5 F#5 A5'.split()):
        m.add(b.marimba(p, 0.85), i * s, 0.45, -0.2 + 0.1 * i)
        m.add(b.pluck(p, 0.8), i * s + 0.004, 0.40, 0.1)
    m.add(b.flute(tune('B5:1.5 G5:.5 A5:1 D6:4'), 0.21, 0.8, reedy=0.2), 4 * s, 0.34, 0.05, 0.35)
    for t, bass, chord in ((4 * s, 'G2', 'G4 B4 D5'), (4 * s + 0.42, 'A2', 'G4 A4 C#5'), (4 * s + 0.63, 'D2', 'F#4 A4 D5 F#5')):
        last = bass == 'D2'
        m.add(b.bass(bass, 0.95, 0.9 if last else 0.3), t, 0.55)
        m.add(b.drum(95, 0.9, 0.4), t, 0.55)
        for k, p in enumerate(chord.split()):
            m.add(b.pluck(p, 0.85, ring=2.4 if last else 1.2), t + 0.014 * k, 0.36, -0.3 + 0.2 * k, 0.35)
            m.add(b.marimba(p, 0.6), t + 0.014 * k, 0.24, 0.3)
    t = 4 * s + 0.63
    for i, p in enumerate('D6 F#6 A6 D7'.split()):
        m.add(b.kalimba(p, 0.5 - 0.06 * i, 0.9), t + 0.16 + i * 0.085, 0.26, 0.4 - 0.2 * i, 0.5)
    for v, at in ((0.5, t - 0.105), (0.8, t)):
        m.add(b.shaker(v, 0.2), at, 0.4, 0.3)
    return m.render(room(1.4, 3))


def loss():
    """The same hill, going down: D minor, with a sigh at the end."""
    b = Band(37)
    m = Mix(3.6)
    s = 0.27
    for i, (p, low) in enumerate((('A4', 'F4'), ('G4', 'D4'), ('F4', 'C4'))):
        m.add(b.marimba(p, 0.75, 1.3), i * s, 0.45, -0.1)
        m.add(b.pluck(p, 0.7), i * s + 0.006, 0.36, 0.1)
        m.add(b.pluck(low, 0.5), i * s + 0.012, 0.30, -0.3)
    t = 3 * s + 0.05
    m.add(b.flute(tune('A5:1 G5:1 F5:1 E5:1 D5:4'), 0.265, 0.62, vibrato=1.3), 0.0, 0.32, 0.05, 0.4)
    for k, p in enumerate('D3 A3 E4 F4'.split()):
        m.add(b.pluck(p, 0.7, ring=2.6), t + 0.035 * k, 0.40, -0.3 + 0.2 * k, 0.4)
    m.add(b.bass('A#1', 0.7, 0.25), t - 0.27, 0.45)
    m.add(b.bass('D2', 0.85, 1.2), t, 0.5)
    m.add(b.drum(75, 0.7, 0.5, 0.1), t, 0.5)
    m.add(b.kalimba('A5', 0.4, 1.2), t + 0.55, 0.22, 0.3, 0.6)
    return m.render(room(1.7, 4, 3200))
