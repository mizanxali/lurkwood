"""Renders every sound, sets its level and writes assets/sounds/*.m4a.

    ./run.sh            everything
    ./run.sh hit fox    only names that start with one of these
"""
import json
import pathlib
import subprocess
import sys
import tempfile
import wave

import numpy as np

import effects
import music
import voices
from synth import SR, band, fade, lufs, punch, squeeze

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'assets' / 'sounds'
LOOPS = ROOT / 'src' / 'sound' / 'loops.json'

CEILING = 10 ** (-2.0 / 20)      # AAC overshoots a little; the limit is -1 dBFS
FULL_BLOW = -13.0                # loudest 150 ms of a plain hit, LUFS
MUSIC = -21.0                    # whole theme, 8 dB under
STING = -14.0
VOICE = -15.0


def level(x, target, measure):
    """Gain to the target, with a soft knee; repeat as the knee takes some back."""
    x = np.stack([band(c, 38) for c in x])
    gain = 1.0
    for _ in range(6):
        gain *= 10 ** ((target - measure(squeeze(x * gain, CEILING))) / 20)
        gain = min(gain, 6 * CEILING / np.abs(x).max())
    return squeeze(x * gain, CEILING)


def trim(x):
    """Cuts the silent end, then lets the last of it fade."""
    loud = np.abs(x).max(axis=0)
    last = np.nonzero(loud > loud.max() * 10 ** (-52 / 20))[0][-1]
    x = x[:, :min(x.shape[1], last + SR // 50)]
    return np.stack([fade(c, 0.0008, 0.04) for c in x])


def save(name, x, rate):
    x = np.clip(x, -1, 1)
    pcm = np.round(x.T * 32767 + np.random.default_rng(0).triangular(-1, 0, 1, x.T.shape)).astype('<i2')
    with tempfile.TemporaryDirectory() as tmp:
        wav = pathlib.Path(tmp) / 'x.wav'
        with wave.open(str(wav), 'wb') as f:
            f.setnchannels(2)
            f.setsampwidth(2)
            f.setframerate(SR)
            f.writeframes(pcm.tobytes())
        subprocess.run(['afconvert', '-f', 'm4af', '-d', f'aac@{SR}', '-b', str(rate), '-q', '127', '-s', '2',
                        str(wav), str(OUT / f'{name}.m4a')], check=True)
    print(f'{name:18s} {x.shape[1] / SR:6.2f} s')


def main(only):
    OUT.mkdir(parents=True, exist_ok=True)
    LOOPS.parent.mkdir(parents=True, exist_ok=True)

    def wanted(name):
        return not only or any(name.startswith(o) for o in only)

    loops = json.loads(LOOPS.read_text()) if LOOPS.exists() else {}
    for name in ('forest', 'battle'):
        if wanted(name):
            loop, x = getattr(music, name)()
            x = level(x, MUSIC, lufs)
            save(name, np.stack([fade(c, 0.002, 0.6) for c in x]), 128000)
            loops[name] = round(loop, 6)
    LOOPS.write_text(json.dumps(loops, indent=2) + '\n')
    for name in ('victory', 'loss'):
        if wanted(name):
            save(name, trim(level(getattr(music, name)(), STING, punch)), 112000)
    for name, under in effects.LEVELS.items():
        if wanted(name):
            x = level(effects.make(name), FULL_BLOW + under, punch)
            # Two silent milliseconds, so a hard knock does not start mid-step.
            save(name, trim(np.pad(x, ((0, 0), (SR // 500, 0)))), 96000)
    for species in voices.VOICES:
        for form in (1, 2, 3):
            name = f'voice_{species}_{form}'
            if wanted(name) or wanted(species):
                save(name, trim(level(voices.make(species, form), VOICE, punch)), 80000)


if __name__ == '__main__':
    main(sys.argv[1:])
