"""Builds creatures.

  Blender -b --factory-startup --python art/creatures/build.py -- <id> <form> <out dir> [frames|all|look]
"""
import importlib
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


def main(cid, form, out, what='all'):
    import lib
    t = time.time()
    cr = importlib.import_module(cid).build(int(form)).finish()
    os.makedirs(out, exist_ok=True)
    print(f'built {cid}-{form} in {time.time() - t:.1f}s ppu={cr.ppu:.1f}')
    todo = range(len(lib.CLIPS)) if what == 'all' else [0, 13, 15, 20] if what == 'look' else [int(x) for x in what.split(',')]
    for k in todo:
        cr.render(*lib.CLIPS[k], os.path.join(out, f'{cid}-{form}-{k:02d}.png'))
    if what in ('all', 'look'):
        cr.render_portrait(os.path.join(out, f'{cid}-{form}-face.png'))
    print(f'rendered in {time.time() - t:.1f}s')
    return cr


if __name__ == '__main__' and '--' in sys.argv:
    main(*sys.argv[sys.argv.index('--') + 1:])
