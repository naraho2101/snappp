"""Make wilting and withered versions of the five garden flowers.

Colour: petals fade toward brown, stems and leaves toward olive.
Shape: only the main stem and the flower head move. The top part of the stem curves over and the
head turns with it as one rigid piece; leaves and side buds stay exactly where they were drawn.
Output keeps the original height with the stem base at the bottom centre, so the garden can draw
it at the same size and anchor point as the healthy flower.
"""
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

SRC = sys.argv[1]  # assets/garden
SS = 3  # supersampling for smooth edges

STAGES = {
    #           head turn (deg), petal: hue mix, sat, val   green: hue mix, sat, val
    'wilting': (40, (0.35, 0.80, 0.93), (0.30, 0.85, 0.95), 0),
    'withered': (75, (0.80, 0.62, 0.66), (0.70, 0.62, 0.80), 0),  # last number: fallen petals on the ground
}
BROWN, OLIVE = 14, 32  # target hues on PIL's 0-255 scale
BEND_FROM = 0.35  # the stem starts curving at this fraction of the way up to the head


def is_green(hsv):
    return (hsv[..., 0] >= 35) & (hsv[..., 0] <= 110) & (hsv[..., 1] > 60)


def recolour(rgba, petal, green):
    img = Image.fromarray(rgba, 'RGBA')
    hsv = np.asarray(img.convert('RGB').convert('HSV')).astype(np.float32)
    g = is_green(hsv)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    for mask, (mix, sm, vm), tgt in ((~g, petal, BROWN), (g, green, OLIVE)):
        d = ((tgt - h[mask] + 128) % 256) - 128  # shortest way round the colour wheel
        h[mask] = (h[mask] + d * mix) % 256
        s[mask] *= sm
        v[mask] *= vm
    rgb = np.asarray(Image.fromarray(np.clip(hsv, 0, 255).astype(np.uint8), 'HSV').convert('RGB'))
    return np.dstack([rgb, rgba[..., 3]])


def analyse(rgba):
    """Find the flower head, the stem centreline and which pixels should move."""
    alpha = rgba[..., 3] > 20
    H, W = alpha.shape
    hsv = np.asarray(Image.fromarray(rgba, 'RGBA').convert('RGB').convert('HSV')).astype(np.float32)
    ys, xs = np.nonzero(alpha)
    by, top = ys.max(), ys.min()
    # Head: the biggest non-green blob in the upper part.
    cand = alpha & ~is_green(hsv)
    cand[int(top + (by - top) * 0.75):] = False
    lab, n = ndimage.label(cand)
    sizes = ndimage.sum(cand, lab, range(1, n + 1))
    head = lab == (np.argmax(sizes) + 1)
    py = np.nonzero(head)[0].max()  # bottom of the head = pivot row
    # Everything above the pivot that touches the head (e.g. the lily's green trumpet) moves with it.
    above = alpha.copy()
    above[py + 1:] = False
    lab2, _ = ndimage.label(above | head)
    ids = np.unique(lab2[head])
    top_part = np.isin(lab2, ids[ids > 0])
    # Stem centreline from the base up to the pivot: follow the opaque run nearest the last centre.
    cx = {}
    x = xs[ys >= by - 3].mean()
    widths = []
    for y in range(by, py - 1, -1):
        row = np.nonzero(alpha[y])[0]
        if len(row) == 0:
            cx[y] = x
            continue
        runs = np.split(row, np.nonzero(np.diff(row) > 1)[0] + 1)
        r = min(runs, key=lambda r: min(abs(r[0] - x), abs(r[-1] - x), 0 if r[0] <= x <= r[-1] else 1e9))
        widths.append(len(r))
        x = r.mean() if len(r) < 3 * (np.median(widths) if widths else len(r)) else x
        cx[y] = x
    half = np.median(widths) * 0.75 + 1.5
    stem = np.zeros_like(alpha)
    yy, xx = np.mgrid[0:H, 0:W]
    for y in range(py, by + 1):
        stem[y] = alpha[y] & (np.abs(xx[y] - cx[y]) <= half)
    move = top_part | stem
    move = ndimage.binary_dilation(move, iterations=1) & alpha
    return dict(by=by, py=py, cx=cx, move=move, head=head, base_x=cx[by])


def droop(rgba, info, deg):
    """Bend the whole drawing: nothing moves below BEND_FROM, the stem curves above it,
    and from the bottom of the head up everything turns as one rigid piece."""
    by, py = info['by'], info['py']
    bx = info['base_x']
    hp = by - py
    h0 = hp * BEND_FROM
    hx = np.nonzero(info['head'])[1]
    sign = 1 if hx.mean() >= bx else -1
    yy, xx = np.nonzero(rgba[..., 3] > 0)
    k = np.clip(by - yy, 0, None).astype(int)
    kmax = k.max() + 1
    theta = np.radians(deg) * sign
    while True:
        hs = np.arange(kmax, dtype=np.float64)
        t = np.clip((hs - h0) / max(1, hp - h0), 0, 1)
        phi = theta * t * t * (3 - 2 * t)
        ax = bx + np.concatenate([[0], np.cumsum(np.sin(phi[:-1]))])
        ay = by - np.concatenate([[0], np.cumsum(np.cos(phi[:-1]))])
        u = xx - bx
        ox = ax[k] + u * np.cos(phi[k])
        oy = ay[k] + u * np.sin(phi[k])
        if oy.max() <= by + 2 or abs(theta) < np.radians(10):
            break
        theta -= np.radians(5) * sign  # keep the head off the ground
    return yy, xx, ox, oy


def splat(rgba, yy, xx, ox, oy, H, W):
    acc = np.zeros((H, W, 4), np.float64)
    wsum = np.zeros((H, W), np.float64)
    col = rgba[yy, xx].astype(np.float64)
    x0, y0 = np.floor(ox).astype(int), np.floor(oy).astype(int)
    fx, fy = ox - x0, oy - y0
    for dx, dy, wt in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
        X, Y = x0 + dx, y0 + dy
        ok = (X >= 0) & (X < W) & (Y >= 0) & (Y < H)
        np.add.at(acc, (Y[ok], X[ok]), col[ok] * wt[ok, None])
        np.add.at(wsum, (Y[ok], X[ok]), wt[ok])
    out = np.zeros((H, W, 4), np.float64)
    m = wsum > 0
    out[m, :3] = acc[m, :3] / wsum[m][:, None]
    out[m, 3] = acc[m, 3] / wsum[m] * np.minimum(1, wsum[m] / 0.35)
    # Fill pinholes left where the bend stretches the drawing.
    holes = ~m & ndimage.binary_closing(m, iterations=2)
    if holes.any():
        for c in range(4):
            blur = ndimage.uniform_filter(out[..., c] * m, 5)
            cnt = ndimage.uniform_filter(m.astype(np.float64), 5)
            out[holes, c] = blur[holes] / np.maximum(cnt[holes], 1e-6)
    return np.clip(out, 0, 255).astype(np.uint8)


def fallen_petals(out, colour, count, under_x, seed):
    """Small petal ovals lying on the ground under the drooping head."""
    if not count:
        return out
    rng = np.random.default_rng(seed)
    W, H = out.size
    for i in range(count):
        pw, ph = int(rng.integers(26, 34)), int(rng.integers(14, 18))
        layer = Image.new('RGBA', (pw * 4, ph * 4), (0, 0, 0, 0))  # drawn large, then shrunk for soft edges
        shade = tuple(int(c * (0.9 + 0.15 * rng.random())) for c in colour)
        ImageDraw.Draw(layer).ellipse((0, 0, pw * 4 - 1, ph * 4 - 1), fill=shade + (235,))
        layer = layer.rotate(float(rng.uniform(-35, 35)), expand=True, resample=Image.BICUBIC)
        layer = layer.resize((layer.width // 4, layer.height // 4), Image.LANCZOS)
        cx = under_x + (i - (count - 1) / 2) * 34 + rng.uniform(-6, 6)
        cx = min(max(cx, layer.width / 2), W - layer.width / 2)
        cy = H - layer.height / 2 - rng.uniform(0, 4)
        out.alpha_composite(layer, (int(cx - layer.width / 2), int(cy - layer.height / 2)))
    return out


def make(base_img, deg, petal, green, petals=0, seed=0):
    w0, h0 = base_img.size
    big = np.asarray(base_img.resize((w0 * SS, h0 * SS), Image.LANCZOS))
    big = recolour(big, petal, green)
    info = analyse(big)
    yy, xx, ox, oy = droop(big, info, deg)
    H, W = big.shape[:2]
    bx = info['base_x']
    reach = max(np.abs(ox - bx).max(), bx, W - bx) + 4 * SS
    CW = int(np.ceil(reach)) * 2
    shift = CW / 2 - bx
    out = Image.fromarray(splat(big, yy, xx, ox + shift, oy, H, CW), 'RGBA')
    colour = tuple(int(c) for c in np.median(big[info['head'] & (big[..., 3] > 200)][:, :3], axis=0))
    under_x = (ox[info['head'][yy, xx]].mean() + shift) / SS  # where the head hangs, on the output canvas
    return fallen_petals(out.resize((CW // SS, h0), Image.LANCZOS), colour, petals, under_x, seed)


for n in range(1, 6):
    base = Image.open(f'{SRC}/flower-{n}.png').convert('RGBA')
    for stage, (deg, petal, green, petals) in STAGES.items():
        out = make(base, deg, petal, green, petals, seed=n)
        out.save(f'{SRC}/flower-{n}-{stage}.png', optimize=True)
        print(n, stage, out.size)
