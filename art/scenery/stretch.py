"""Shows the nine-slice pieces stretched, the way the app will."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, post
def nine(a, c, w, h):
    H, W = a.shape[:2]
    def ax(n, m): return np.concatenate([np.arange(c), c + (np.arange(m - 2*c) * (n - 2*c) // (m - 2*c)), np.arange(n - c, n)])
    return a[ax(H, h)][:, ax(W, w)]
if __name__ == '__main__':
    U = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'assets', 'ui')
    p, b, g = (post.load(f'{U}/{n}.webp') for n in ('panel', 'button', 'button-gold'))
    im = [nine(p, 96, 760, 520), p, nine(b, 56, 700, 144), nine(g, 56, 300, 112 + 40), nine(p, 96, 300, 700)]
    post.save_png(post.sheet(im, 2), '/tmp/lurkwood-art/stretch.png')
