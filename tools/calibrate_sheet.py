"""
Hexthread sprite-sheet calibrator.

Turns a raw generated sprite sheet (poses on a transparent background, roughly in a grid)
into a sheet ZIM's Sprite can play cleanly:

  1. equal cells       - every pose cut out and placed in identical cells, same grid order
  2. feet on one line  - every pose sits 8px above the bottom of its cell
  3. no sideways drift - every frame aligned to frame 1 on the head area
  4. even lighting     - each frame's colour nudged to the sheet's typical lighting
  5. de-boiling        - small flickers between frames steadied, real motion left alone
  6. loop report       - says whether the sheet needs rewind (play 1 -> N -> 1)

Usage:
  python tools/calibrate_sheet.py RAW.png OUT.png --grid 4
  python tools/calibrate_sheet.py RAW.png OUT.png --grid 4 --preview preview.gif
  python tools/calibrate_sheet.py RAW.png OUT.png --grid 3 --no-deboil --match IDLE_SHEET.png      (attack sheets)

Needs: pip install pillow numpy
"""
import argparse
import numpy as np
from PIL import Image


# ---------- 1-3: cut, equalise, align ----------

def bands(profile, n):
    """Find n runs of non-empty rows/columns (the gaps between poses)."""
    on = profile > 0
    runs, start = [], None
    for i, v in enumerate(on):
        if v and start is None:
            start = i
        if not v and start is not None:
            runs.append([start, i])
            start = None
    if start is not None:
        runs.append([start, len(on)])
    while len(runs) > n:                       # merge the smallest gaps
        gaps = [runs[i + 1][0] - runs[i][1] for i in range(len(runs) - 1)]
        k = int(np.argmin(gaps))
        runs[k] = [runs[k][0], runs[k + 1][1]]
        del runs[k + 1]
    if len(runs) < n:                          # poses touching: split evenly
        L = len(profile)
        runs = [[round(i * L / n), round((i + 1) * L / n)] for i in range(n)]
    return runs


SHIFT = 80      # how far a pose may slide sideways to line up with frame 1


def cut_and_align(im, n):
    alpha = (np.array(im)[..., 3] > 20).astype(np.int32)
    cols = bands(alpha.sum(0), n)
    rows = bands(alpha.sum(1), n)
    crops = []
    for (y0, y1) in rows:
        for (x0, x1) in cols:
            ys, xs = np.where(alpha[y0:y1, x0:x1])
            crops.append(im.crop((x0 + xs.min(), y0 + ys.min(), x0 + xs.max() + 1, y0 + ys.max() + 1)))
    W = max(c.width for c in crops) + 16 + 2 * SHIFT                   # room to slide poses sideways without cutting them
    H = max(c.height for c in crops) + 16
    cells = []
    for c in crops:
        cell = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        cell.paste(c, ((W - c.width) // 2, H - 8 - c.height), c)     # feet 8px above the bottom
        cells.append(cell)
    am = lambda img: np.array(img)[..., 3].astype(np.float32) / 255
    ref = am(cells[0])
    y0, y1 = int(H * .15), int(H * .5)                                 # head area
    out = [cells[0]]
    for c in cells[1:]:
        m = am(c)
        best = (1e18, 0)
        for dx in range(-SHIFT, SHIFT + 1):
            d = np.abs(np.roll(m, dx, axis=1)[y0:y1] - ref[y0:y1]).sum()
            if d < best[0]:
                best = (d, dx)
        g = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        g.paste(c, (best[1], 0), c)
        out.append(g)
    # trim the spare room again, the same amount on both sides so frame 1 stays centred
    boxes = [f.getbbox() for f in out]
    spare = max(0, min(min(b[0] for b in boxes), W - max(b[2] for b in boxes)) - 8)
    out = [f.crop((spare, 0, W - spare, H)) for f in out]
    return [np.array(f).astype(np.float32) for f in out], W - 2 * spare, H


# ---------- 4: even lighting ----------

def even_lighting(frames):
    means = [f[..., :3][f[..., 3] > 200].mean(0) for f in frames]
    target = np.median(np.array(means), axis=0)
    out = []
    for f, mean in zip(frames, means):
        g = f.copy()
        g[..., :3] = np.clip(g[..., :3] * (target / mean), 0, 255)
        out.append(g)
    return out


def match_colour(frames, idle_path):
    """Give an attack sheet the same overall colour as the idle sheet, so the swap doesn't flash."""
    idle = np.array(Image.open(idle_path).convert("RGBA")).astype(np.float32)

    def bright_colour(pixels):                  # average of the brightest third: skin, fur, white cloth
        light = pixels.max(axis=1)
        return pixels[light >= np.percentile(light, 67)].mean(axis=0)

    solid = np.concatenate([f[..., :3][f[..., 3] > 200] for f in frames])
    change = bright_colour(idle[..., :3][idle[..., 3] > 200]) / bright_colour(solid)
    for f in frames:
        f[..., :3] = np.clip(f[..., :3] * change, 0, 255)
    return frames


# ---------- 5: de-boiling ----------

def deboil(frames, T=38, passes=2):
    f = frames
    for _ in range(passes):
        n, new = len(f), []
        for i in range(n):
            stack = np.stack([f[max(i - 1, 0)], f[i], f[min(i + 1, n - 1)]])
            med = np.median(stack, axis=0)
            spread = np.abs(stack[..., :3] - med[None, ..., :3]).max(axis=(0, 3))
            calm = (spread < T) & (stack[..., 3].min(0) > 200)      # solid and only flickering
            out = f[i].copy()
            out[calm] = med[calm]
            new.append(out)
        f = new
    return f


# ---------- 6: loop report ----------

def loop_report(frames):
    a = [f[..., 3] / 255 for f in frames]
    d = lambda p, q: float(np.abs(p - q).mean() * 255)
    steps = [d(a[i], a[i + 1]) for i in range(len(a) - 1)]
    seam = d(a[-1], a[0])
    median = float(np.median(steps))
    return steps, seam, median, seam > 1.4 * median


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("raw")
    ap.add_argument("out")
    ap.add_argument("--grid", type=int, default=4, help="poses per row/column (4 = 16 frames)")
    ap.add_argument("--no-deboil", action="store_true", help="for attack sheets: poses change too much to blend")
    ap.add_argument("--match", help="for attack sheets: idle sheet whose colours to match")
    ap.add_argument("--preview", help="optional GIF preview path")
    a = ap.parse_args()

    im = Image.open(a.raw).convert("RGBA")
    frames, W, H = cut_and_align(im, a.grid)
    frames = even_lighting(frames)
    if not a.no_deboil:
        frames = deboil(frames)
    if a.match:
        frames = match_colour(frames, a.match)

    n = a.grid
    sheet = np.zeros((H * n, W * n, 4), np.float32)
    for k, f in enumerate(frames):
        sheet[(k // n) * H:(k // n) * H + H, (k % n) * W:(k % n) * W + W] = f
    Image.fromarray(np.clip(sheet, 0, 255).astype(np.uint8)).save(a.out, optimize=True)

    steps, seam, median, rewind = loop_report(frames)
    print(f"cell {W} x {H}, {n} x {n} grid")
    print(f"typical step {median:.1f}, biggest {max(steps):.1f}, last->first {seam:.1f}")
    print(f"SHEETS row: {{cols:{n}, rows:{n}, time:1.3, rewind:{'true' if rewind else 'false'}}}")

    if a.preview:
        order = list(range(len(frames))) + (list(range(len(frames) - 2, 0, -1)) if rewind else [])
        gif = []
        for k in order:
            g = Image.new("RGBA", (W, H), (34, 39, 58, 255))
            g.alpha_composite(Image.fromarray(np.clip(frames[k], 0, 255).astype(np.uint8)))
            gif.append(g.convert("RGB"))
        gif[0].save(a.preview, save_all=True, append_images=gif[1:], duration=80, loop=0)


if __name__ == "__main__":
    main()
