"""Measures the finished files, since nobody was there to listen.

    ./run.sh check              the numbers; exits 1 when one is out of bounds
    ./run.sh check --pictures   also draws spectrograms into ~/.cache/lurkwood-sound

It reads the encoded files back, so what it measures is what the phone plays.
"""
import json
import pathlib
import subprocess
import sys
import tempfile
import wave

import numpy as np

import effects
from render import FULL_BLOW, LOOPS, MUSIC, OUT, STING, VOICE
from synth import SR, band, lufs, punch

PICTURES = pathlib.Path.home() / '.cache' / 'lurkwood-sound'


def read(path):
    with tempfile.TemporaryDirectory() as tmp:
        wav = pathlib.Path(tmp) / 'x.wav'
        subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI24', str(path), str(wav)], check=True)
        with wave.open(str(wav)) as f:
            raw = np.frombuffer(f.readframes(f.getnframes()), np.uint8).reshape(-1, 3).astype(np.int32)
            n = f.getnchannels()
            # The encoder lowers the rate by itself when bits are short.
            assert f.getframerate() == SR, f'{path.name} is at {f.getframerate()} Hz'
    v = (raw[:, 0] << 8 | raw[:, 1] << 16 | raw[:, 2] << 24) >> 8
    return (v / 2 ** 23).reshape(-1, n).T


def db(v):
    return 20 * np.log10(max(v, 1e-9))


def target(name):
    if name in ('forest', 'battle'):
        return MUSIC
    if name in ('victory', 'loss'):
        return STING
    return VOICE if name.startswith('voice_') else FULL_BLOW + effects.LEVELS[name]


def seam(x, loop):
    """Lays the start of the next pass over the tail, as the game does.

    Returns how much the sound jumps at the seam against a normal moment: the
    largest treble step near it over the 99.9th percentile of all of them, and
    the level half a second before and after.
    """
    at = int(loop * SR)
    y = np.concatenate([x[:, :at], x[:, at:] + x[:, :x.shape[1] - at]], axis=1)
    step = np.abs(np.diff(band(y.mean(0), 2000)))
    near = step[at - 220:at + 220].max() / np.percentile(step, 99.9)
    half = SR // 2
    rms = [db(np.sqrt((y[:, a:a + half] ** 2).mean())) for a in (at - half, at)]
    return near, rms


def main(args):
    bad, sounds, size = [], {}, 0
    loops = json.loads(LOOPS.read_text())
    print(f'{"name":18s} {"sec":>6s} {"kB":>5s} {"peak":>6s} {"loud":>6s} {"aim":>6s} {"phone":>6s} {"dc":>7s} {"start":>6s} {"end":>6s} {"rise":>5s}')
    for path in sorted(OUT.glob('*.m4a')):
        name, x = path.stem, read(path)
        sounds[name] = x
        size += path.stat().st_size
        music = name in loops
        loud = (lufs if music else punch)(x)
        phone = np.stack([band(c, 350, None, 4) for c in x])
        phone = (lufs if music else punch)(phone)
        peak, dc = db(np.abs(x).max()), db(np.abs(x.mean(axis=1)).max())
        start, end = db(np.abs(x[:, :2]).max()), db(np.abs(x[:, -2:]).max())
        env = np.abs(x).max(axis=0)
        rise = np.argmax(env > env.max() * 0.1) / SR * 1000
        print(f'{name:18s} {x.shape[1] / SR:6.2f} {path.stat().st_size / 1000:5.0f} {peak:6.1f} {loud:6.1f} {target(name):6.1f} '
              f'{phone:6.1f} {dc:7.1f} {start:6.1f} {end:6.1f} {rise:5.0f}')
        for wrong, why in ((peak > -1, 'peak'), (abs(loud - target(name)) > 1.5, 'loudness'), (dc > -60, 'dc'),
                           (start > -45, 'starts on a step'), (end > -50, 'ends on a step'),
                           (loud - phone > 7, 'lost on a phone speaker')):
            if wrong:
                bad.append(f'{name}: {why}')
    for name, loop in loops.items():
        near, (before, after) = seam(sounds[name], loop)
        print(f'{name} loop at {loop} s: step {near:.2f}x normal, {before:.1f} dB before, {after:.1f} dB after')
        if near > 1.5 or before < -50:
            bad.append(f'{name}: loop point')
    print(f'{len(sounds)} files, {size / 1e6:.2f} MB')
    if size > 4e6:
        bad.append('over 4 MB')
    if '--pictures' in args:
        pictures(sounds, loops)
    print('\n'.join(bad) if bad else 'all within bounds')
    return 1 if bad else 0


def pictures(sounds, loops):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from scipy.signal import spectrogram

    def draw(ax, x, name, top=9000, n=1024):
        f, t, s = spectrogram(x.mean(0), SR, nperseg=n, noverlap=n * 3 // 4)
        s = 10 * np.log10(s + 1e-12)
        ax.pcolormesh(t, f, s, vmin=s.max() - 75, vmax=s.max(), cmap='magma', rasterized=True)
        ax.set_yscale('symlog', linthresh=500)
        ax.set_ylim(60, top)
        ax.set_title(name, fontsize=9)
        ax.tick_params(labelsize=6)

    def sheet(names, file, cols):
        rows = -(-len(names) // cols)
        fig, axes = plt.subplots(rows, cols, figsize=(cols * 2.7, rows * 2.1), squeeze=False)
        for ax in axes.flat[len(names):]:
            ax.axis('off')
        for ax, name in zip(axes.flat, names):
            draw(ax, sounds[name], name)
        fig.tight_layout()
        fig.savefig(PICTURES / file, dpi=80)
        plt.close(fig)

    rest = [n for n in sounds if n not in loops]
    sheet([n for n in rest if not n.startswith('voice_')], 'effects.png', 6)
    sheet([n for n in rest if n.startswith('voice_')], 'voices.png', 6)
    fig, axes = plt.subplots(2 * len(loops), 1, figsize=(16, 14))
    for i, (name, loop) in enumerate(loops.items()):
        draw(axes[2 * i], sounds[name], name, 9000, 4096)
        axes[2 * i].axvline(loop, color='c', lw=1)
        m = sounds[name].mean(0)
        axes[2 * i + 1].plot(np.arange(0, len(m), 40) / SR, m[::40], lw=0.3)
        axes[2 * i + 1].set_xlim(0, len(m) / SR)
        axes[2 * i + 1].axvline(loop, color='c', lw=1)
    fig.tight_layout()
    fig.savefig(PICTURES / 'music.png', dpi=75)
    print(f'pictures in {PICTURES}')


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
