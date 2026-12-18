#!/usr/bin/env python3
"""Draws vox's block textures, media/block/*.png, 32x32 pixel art of our own.

The blocks were first drawn with textures borrowed from Minecraft, which a public repo can't hold,
so they were left out of git and the clone had none (Ken, 29 November 2026: "make our own").
These keep the same file names, so js/dataBlocks.js needs no change. They were 16x16 until Ken
asked for 32x32 (30 November 2026); shapes are laid out on a 16-step grid scaled by S, so a block's
indent (js/dataBlocks.js, in 16ths) still crops the same part of its texture, while the noise,
bricks, cobbles and cracks are drawn at the full 32 for the detail.

Each texture is drawn with its height (a fifth channel, 0 deep .. 1 proud: mortar low, bricks
high, cracks deep, cobbles domed), since the drawing knows where its edges are (Ken, 30 November
2026: heights from our own generator, not guessed from brightness). From the height comes a normal
map, <name>_n.png, which the renderer (js/render.js) shades by the real lights so walls and floors
feel uneven: RGB is the surface's normal as (n+1)/2, x toward the image's right, y toward its top,
z out of the surface (OpenGL's convention). Stone walls and floors are rough (Ken, 30 November
2026: "a bit more rough with normals"): each stone's face is lumpy (rough()), its edges chipped.

Deterministic (fixed seeds): running it again gives the same files.
    python3 tools/makeTextures.py          # writes media/block/*.png, *_n.png and the atlases
Needs only numpy (Termux: pkg install python-numpy).
"""
import json
import os
import struct
import sys
import zlib

import numpy as np

N = 32          # pixels a side
S = N // 16     # the scale from the 16-step grid shapes are laid out on
H = 4           # the height channel of a texture array (RGBA is 0..3)
DEPTH = 4.5     # how steeply height turns the normal: a brick's edge leans about 50 degrees
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'media', 'block')


def write_png(path, rgba):
    """rgba: uint8 array (h, w, 4)."""
    h, w, _ = rgba.shape
    raw = b''.join(b'\x00' + rgba[y].tobytes() for y in range(h))

    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


def rng(name):
    return np.random.default_rng(zlib.crc32(name.encode()))


def img(rgb, alpha=255, height=0.5):
    a = np.zeros((N, N, 5), np.float64)
    a[..., :3] = rgb
    a[..., 3] = alpha
    a[..., H] = height
    return a


def noise(r, amount):
    return r.uniform(-amount, amount, (N, N, 1))


def smooth_noise(r, period):
    """Tileable value noise, -1..1, with features about `period` pixels across."""
    n = max(1, N // period)
    g = r.uniform(-1, 1, (n, n))
    t = (np.arange(N) / period) % n
    i0 = np.floor(t).astype(int)
    f = t - i0
    f = f * f * (3 - 2 * f)                                 # smoothstep between grid points
    i1 = (i0 + 1) % n
    fy, fx = f[:, None], f[None, :]
    top = g[i0][:, i0] * (1 - fx) + g[i0][:, i1] * fx
    bot = g[i1][:, i0] * (1 - fx) + g[i1][:, i1] * fx
    return top * (1 - fy) + bot * fy


def rough(a, r, amount=1.0, mask=None):
    """Roughens a stone face: lumps at three sizes in its height, a little in its colour, and
    small pits. `mask` limits it to some pixels (a brick's faces, not its mortar)."""
    h = 0.14 * smooth_noise(r, 8 * S) + 0.10 * smooth_noise(r, 4 * S) + 0.07 * smooth_noise(r, 2 * S)
    h += r.uniform(-0.035, 0.035, (N, N))                   # grain
    pits = r.random((N, N)) < 0.03
    h[pits] -= 0.12
    h *= amount
    tint = 1 + 0.6 * h                                      # the lumps catch light in the colour too
    if mask is None:
        mask = np.ones((N, N), bool)
    a[mask, H] += h[mask]
    a[mask, :3] *= tint[mask][:, None]
    return a


def finish(a):
    return np.clip(np.rint(a[..., :4]), 0, 255).astype(np.uint8)


def normals(a):
    """The normal map of a texture's height channel: Sobel slopes, wrapped so the tile repeats."""
    h = a[..., H]
    sh = lambda dy, dx: np.roll(np.roll(h, dy, axis=0), dx, axis=1)
    # Sobel: the slope toward +x (the image's right) and toward +row (down the image), per pixel.
    # np.roll(h, -1) brings the next pixel here, so sh(0, -1) is the right neighbour, sh(-1, 0) the
    # one below.
    gx = (sh(-1, -1) + 2 * sh(0, -1) + sh(1, -1) - sh(-1, 1) - 2 * sh(0, 1) - sh(1, 1)) / 8
    gr = (sh(-1, -1) + 2 * sh(-1, 0) + sh(-1, 1) - sh(1, -1) - 2 * sh(1, 0) - sh(1, 1)) / 8
    # The normal leans down the slope: (-dh/dx, -dh/dup, 1), and up is -row.
    n = np.stack([-DEPTH * gx, DEPTH * gr, np.ones_like(h)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    out = np.zeros((N, N, 4))
    out[..., :3] = (n * 0.5 + 0.5) * 255
    out[..., 3] = 255
    return np.clip(np.rint(out), 0, 255).astype(np.uint8)


def speckle(r, base, amount, dark=0.0, dark_by=0.6):
    a = img(base)
    a[..., :3] += noise(r, amount)
    a[..., H] += noise(r, 0.04)[..., 0]
    if dark:
        m = r.random((N, N)) < dark
        a[m, :3] *= dark_by
        a[m, H] -= 0.08                                     # dark specks are pits
    return a


def bricks(r, brick, mortar, rows, width, jitter=10, chips=True):
    """Running-bond bricks: `rows` courses, bricks `width` pixels wide, S pixels of mortar. Each
    brick's face is its own: a tone, a tilt, and with `chips`, corners and edges knocked off."""
    a = img(mortar, height=0.12)
    a[..., :3] += noise(r, 6)
    h = N // rows
    m = S                                                   # mortar
    face = np.zeros((N, N), bool)
    for row in range(rows):
        off = (width // 2) * (row % 2)
        for x0 in range(-width, N + width, width):
            tone = np.array(brick) + r.uniform(-jitter, jitter)
            tilt_y, tilt_x = r.uniform(-0.06, 0.06, 2)
            ys = np.arange(row * h, row * h + h - m)
            xs = np.array([x for x in range(x0 + off, x0 + off + width - m) if 0 <= x < N])
            if not len(xs):
                continue
            yy, xx = np.meshgrid(ys, xs, indexing='ij')
            a[yy, xx, :3] = tone + r.uniform(-6, 6, yy.shape + (1,))
            a[yy, xx, H] = 0.7 + tilt_y * (yy - ys.mean()) / h + tilt_x * (xx - xs.mean()) / width
            face[yy, xx] = True
            if chips:
                # knocked-off corners and bites out of the edges: down to the mortar's depth
                for _ in range(int(r.integers(1, 4))):
                    cy = int(r.choice([ys[0], ys[-1]]))
                    cx = int(r.integers(xs[0], xs[-1] + 1))
                    for dy in range(-S, S + 1):
                        for dx in range(-S, S + 1):
                            y, x = cy + dy, cx + dx
                            if 0 <= y < N and 0 <= x < N and face[y, x] and dy * dy + dx * dx <= S * S + r.uniform(0, 2):
                                a[y, x, H] = 0.35
                                a[y, x, :3] *= 0.8
    return a, face


def planks(r, base, seam, rows=4):
    a = img(base)
    h = N // rows
    for row in range(rows):
        tone = np.array(base) + r.uniform(-8, 8)
        a[row * h:(row + 1) * h, :, :3] = tone
        a[row * h:(row + 1) * h, :, H] = 0.6
        a[row * h + h - S:row * h + h, :, :3] = seam        # seam under each plank
        a[row * h + h - S:row * h + h, :, H] = 0.25
        cut = int(r.integers(2 * S, N - 2 * S))             # one butt joint per plank
        a[row * h:row * h + h - S, cut, :3] = seam
        a[row * h:row * h + h - S, cut, H] = 0.25
        for y in range(row * h, row * h + h - S):           # grain
            g = r.uniform(-7, 7, (N, 1))
            a[y, :, :3] += g
            a[y, :, H] += g[:, 0] / 300
    return a


def stone(r):
    a = speckle(r, (125, 125, 125), 10, dark=0.12, dark_by=0.8)
    for _ in range(3 * S):                                  # soft streaks
        y, x = r.integers(0, N, 2)
        a[y, x:x + 4 * S, :3] *= 0.85
        a[y, x:x + 4 * S, H] -= 0.06
    return rough(a, r)


def ore(r, fleck):
    a = stone(r)
    for _ in range(5):
        y, x = r.integers(S, N - 2 * S, 2)
        a[y:y + 2 * S, x:x + 2 * S, :3] = fleck
        a[y:y + 2 * S, x:x + 2 * S, H] = 0.8                # flecks stand proud
        a[y:y + S, x:x + S, :3] = np.minimum(np.array(fleck) * 1.25, 255)
    return a


def cracks(a, r, n=3):
    for _ in range(n):
        y, x = r.integers(0, N, 2)
        for _ in range(7 * S):
            a[y % N, x % N, :3] *= 0.45
            a[y % N, x % N, H] = 0.02                       # a crack is the deepest thing there is
            x += int(r.integers(-1, 2))
            y += 1
    return a


def moss(a, r):
    yy, xx = np.mgrid[0:N, 0:N]
    for _ in range(4):
        cy, cx = r.integers(0, N, 2)
        dy = np.minimum(abs(yy - cy), N - abs(yy - cy))
        dx = np.minimum(abs(xx - cx), N - abs(xx - cx))
        m = dy ** 2 + dx ** 2 < r.uniform(4, 9, (N, N)) * S * S
        k = m.sum()
        a[m, 0] = 70 + r.uniform(-15, 15, k)
        a[m, 1] = 110 + r.uniform(-15, 15, k)
        a[m, 2] = 50
        a[m, H] = np.maximum(a[m, H], 0.62) + r.uniform(0, 0.08, k)   # a cushion over the stone
    return a


def bevel(a, light=1.25, dark=0.7):
    a[:S, :, :3] *= light
    a[:, :S, :3] *= light
    a[N - S:, :, :3] *= dark
    a[:, N - S:, :3] *= dark
    a[list(range(S)) + list(range(N - S, N)), :, H] -= 0.2  # a pillow: its edges fall away
    a[:, list(range(S)) + list(range(N - S, N)), H] -= 0.2
    return a


def skull(a, r, cy, cx, R, tone, jaw=True, wrap=False):
    """Draws a skull seen from the front onto `a`: (cy, cx) the middle of its eye sockets, a pixel's
    centre (x.5, so it has a middle column of pixels, for its nose and middle tooth), and R pixels
    its cranium's half width (Ken, 2 Dec 2026: "more skull like? not a smiley face?"). A round
    face with dots for eyes and a bar for a mouth read as a smiley; a skull reads by its holes and
    its shape: a domed cranium, two big sockets set high and close, a nasal cavity narrow at its
    top and wide at its foot, cheekbones with hollows under them, a straight row of teeth on an
    upper jaw narrower than the cranium, and a narrow jaw under that (or none: an ossuary's skulls
    often have lost theirs). Bone is shaded softly, lit from above and rounding off at its rim;
    the holes are deep in the height, so the normal map shows them as hollows. `wrap` measures
    across the tile's edges, for a skull a tiling texture's edge cuts. Returns its mask."""
    if (2 * cy) % 2 != 1 or (2 * cx) % 2 != 1:
        raise ValueError(f'skull: its middle ({cy}, {cx}) must be a pixel\'s centre (x.5)')
    yy, xx = np.mgrid[0:N, 0:N] + 0.5                       # pixel centres
    dy, dx = yy - cy, xx - cx                               # whole pixels from its middle
    if wrap:
        dy, dx = (dy + N / 2) % N - N / 2, (dx + N / 2) % N - N / 2
    u, v = dx / R, dy / R                                   # v: 0 at the sockets, -1.1 the crown
    au = np.abs(u)
    # Down the face under the sockets, by whole pixels (it's small): the nose (three rows, four
    # on a big skull), a row of upper jaw, two of teeth; then, with a jaw, a dark row where the
    # teeth meet, a row of lower teeth, and two of jaw.
    big = R >= 7
    nose0 = int(np.floor(0.33 * R)) + 1
    nose = [0, 1, 1, 2] if big else [0, 1, 1]               # its half width, row by row
    teeth = nose0 + len(nose) + 1
    face_end = teeth + 2                                    # rows from the middle, as dy
    bite, lower, chin = face_end, face_end + 1, face_end + 2
    jaw_end = chin + 2
    # its outline: the cranium, squarish so its crown is flat, not a nub; under it the face, out
    # to the cheekbones, then in to the teeth; then the jaw, narrower still, its corners cut
    ce = au ** 2.3 + np.abs((v + 0.25) / 0.82) ** 2.3       # < 1 in the cranium (v -1.07 .. 0.57)
    half = np.clip(0.92 - 1.3 * np.clip(v - 0.4, 0, None), 0.55, None)
    m = (ce < 1) | ((v >= -0.25) & (dy < face_end) & (au < half))
    if jaw:
        m |= (dy >= face_end) & (dy < jaw_end) & (au < np.where(dy < jaw_end - 1, 0.5, 0.36))
    # bone: rounding off over its last two pixels to its rim, lit from above, the cranium domed
    def erode(b):
        return b & np.roll(b, 1, 0) & np.roll(b, -1, 0) & np.roll(b, 1, 1) & np.roll(b, -1, 1)
    e1 = erode(m)
    e2 = erode(e1)
    shade = np.where(e2, 1.0, np.where(e1, 0.9, 0.76)) * (1.08 - 0.09 * (v + 1.1))
    dome = np.sqrt(np.clip(1 - ce, 0, 1))
    a[m, :3] = np.array(tone) * shade[m, None] + r.uniform(-4, 4, (m.sum(), 1))
    a[m, H] = (0.5 + 0.08 * e1 + 0.08 * e2 + 0.12 * dome)[m]
    if jaw:                                                 # the jaw sits back, in the teeth's shadow
        j = m & (dy >= chin)
        a[j, :3] *= 0.84
        a[j, H] -= 0.06
    # cheekbones, proud and lit; the hollows under them, in shadow
    for s in (-1, 1):
        c = m & (np.hypot((u - s * 0.64) / 0.24, (v - 0.44) / 0.17) < 1)
        a[c, :3] *= 1.1
        a[c, H] += 0.08
        c = m & (np.hypot((u - s * 0.6) / 0.2, (v - 0.74) / 0.15) < 1)
        a[c, :3] *= 0.78
        a[c, H] -= 0.1
    # the sockets: big, rounded squares, set high and close (a pixel of bone between), black at
    # the back; the brow over each catches the light, the inside of its lower rim a little too
    for s in (-1, 1):
        e = (np.abs(u - s * 0.43) / 0.35) ** 2.4 + (np.abs(v) / 0.33) ** 2.4
        brow = m & (e >= 1) & (e < 1.9) & (v < -0.24)
        a[brow, :3] *= 1.08
        a[brow, H] += 0.05
        o = m & (e < 1)
        low = np.clip((v[o] - 0.08) / 0.25, 0, 1)
        a[o, :3] = (14 + 30 * e[o] + 22 * low * e[o])[:, None] * np.array((1.0, 0.86, 0.74))
        a[o, H] = 0.06 + 0.3 * e[o]
    # the nasal cavity: an inverted heart, a pixel at its top, widening down, and at its foot two
    # lobes parted by a nub of bone in the middle
    for row, w in enumerate(nose):
        o = m & (dy == nose0 + row) & (np.abs(dx) <= w)
        if row == len(nose) - 1:
            o &= dx != 0
        a[o, :3] = (22, 18, 15) if row else (40, 33, 28)
        a[o, H] = 0.1
    # the teeth: straight rows, a tooth a pixel wide on the middle and every other pixel, the
    # pixels between them dark (no curve, no smile); with a jaw, a dark row where upper and lower
    # meet
    tw = int(round(0.48 * R))                               # the teeth reach this far each side
    rows = [(teeth, face_end, tw)] + ([(lower, chin, tw - 1)] if jaw else [])
    for t0, t1, w in rows:
        o = m & (dy >= t0) & (dy < t1) & (np.abs(dx) <= w)
        a[o, :3] = np.array(tone) * 1.05 + r.uniform(-5, 5, (o.sum(), 1))
        a[o, H] = 0.68
        gap = o & (dx % 2 == 1)
        a[gap, :3] = np.array(tone) * 0.4
        a[gap, H] = 0.38
    if jaw:
        o = m & (dy == bite) & (np.abs(dx) <= tw)
        a[o, :3] = (40, 34, 30)
        a[o, H] = 0.2
    return m


def cells(r, base, edge, n=9, roughness=1.0):
    """Cobblestone: nearest-point cells with dark edges, each stone domed and lumpy."""
    pts = r.uniform(0, N, (n, 2))
    yy, xx = np.mgrid[0:N, 0:N]
    # distances on a torus, so the tile repeats without seams
    d = np.stack([np.hypot(np.minimum(abs(yy - py), N - abs(yy - py)),
                           np.minimum(abs(xx - px), N - abs(xx - px))) for py, px in pts])
    owner = np.argmin(d, axis=0)
    d = np.sort(d, axis=0)
    a = img(base)
    tones = r.uniform(-18, 18, n)
    a[..., :3] += tones[owner][..., None]
    joint = (d[1] - d[0]) < 1.1 * S
    a[joint, :3] = edge
    a[..., :3] += noise(r, 5)
    # each stone domed: highest at its middle, falling to the joints
    a[..., H] = 0.25 + 0.5 * np.clip((d[1] - d[0]) / (3.0 * S), 0, 1) + tones[owner] / 400
    a[joint, H] = 0.1
    if roughness:
        rough(a, r, roughness, ~joint)
    return a


def make():
    T = {}
    r = rng('stone');            T['stone'] = stone(r)
    r = rng('cobblestone');      T['cobblestone'] = cells(r, (120, 120, 120), (60, 60, 60))

    def stone_bricks(r, brick, mortar, rows=2, width=8 * S, jitter=10, amount=1.0):
        a, face = bricks(r, brick, mortar, rows, width, jitter)
        return rough(a, r, amount, face)

    r = rng('stone_bricks');     T['stone_bricks'] = stone_bricks(r, (128, 128, 128), (80, 80, 80))
    r = rng('mossy');            T['mossy_stone_bricks'] = moss(stone_bricks(r, (125, 128, 122), (80, 82, 78)), r)
    r = rng('cracked');          T['cracked_stone_bricks'] = cracks(stone_bricks(r, (126, 126, 126), (80, 80, 80)), r)
    r = rng('bricks');           T['bricks'] = stone_bricks(r, (150, 75, 60), (170, 160, 150), 4, 8 * S, 14, 0.5)
    # c16: rusticated stone, one stone a course and two a block, deep sunk joints, rough faces (js/classical.js)
    r = rng('rusticated');       T['rusticated'] = stone_bricks(r, (138, 134, 126), (52, 50, 48), 2, 16 * S, 8, 1.8)
    r = rng('dirt');             T['dirt'] = rough(speckle(r, (122, 86, 58), 14, dark=0.15, dark_by=0.7), r, 0.6)
    r = rng('sand');             T['sand'] = speckle(r, (219, 207, 160), 10, dark=0.08, dark_by=0.88)
    r = rng('gravel');           T['gravel'] = cells(r, (130, 124, 122), (90, 86, 84), n=14 * S * S)
    r = rng('bedrock');          T['bedrock'] = rough(speckle(r, (85, 85, 85), 45, dark=0.3, dark_by=0.4), r, 1.5)
    r = rng('oak_planks');       T['oak_planks'] = planks(r, (162, 130, 78), (110, 86, 50))
    r = rng('jungle_planks');    T['jungle_planks'] = planks(r, (160, 115, 80), (105, 72, 48))
    r = rng('lava');             T['lava'] = speckle(r, (220, 90, 20), 30)
    r = rng('obsidian');         T['obsidian'] = speckle(r, (24, 18, 36), 8, dark=0.0)
    r = rng('concrete');         T['light_gray_concrete'] = speckle(r, (140, 140, 134), 3)
    r = rng('andesite');         T['polished_andesite'] = bevel(speckle(r, (132, 134, 134), 5))
    # a fire gout's plate (js/traps.js; Ken, 2 Dec 2026: "give the flame trap its own texture so
    # that the player has a chance of knowing it's there. it is stylized with a normal map circle in
    # the middle implying there's a kind of flame nozzle"): a smooth stone slab a shade warmer than
    # andesite, its edges bevelled, and in its middle a nozzle: a raised ring, its inside sloping
    # down into a dark recessed vent, faint soot round it. Noticeable to one who looks, not glaring.
    r = rng('gout_plate')
    a = bevel(speckle(r, (128, 124, 118), 4), 1.15, 0.75)
    a[..., H] += 0.03 * smooth_noise(r, 8 * S)
    yy, xx = np.mgrid[0:N, 0:N] + 0.5
    d = np.hypot(yy - N / 2, xx - N / 2) / S                # from the middle, in 16ths of the tile
    ring = np.clip(1 - np.abs(d - 4.2) / 1.1, 0, 1)         # the rim, radius 4.2, a dome in section
    a[..., H] += 0.22 * np.sqrt(ring)
    a[..., :3] *= (1 + 0.10 * ring)[..., None]              # its crown catches a little light
    cup = d < 3.4                                           # inside the rim: falls to the vent
    a[cup, H] -= 0.30 * np.clip(1 - (d[cup] - 1.6) / 1.8, 0, 1)
    vent = d < 1.8
    a[vent, :3] = np.array((22, 18, 16)) + r.uniform(-3, 3, (vent.sum(), 1))
    a[vent, H] = 0.05
    soot = np.clip(1 - (d - 3.0) / 4.0, 0, 1) * (d >= 1.8)  # scorched round the rim, fading out
    a[..., :3] *= (1 - 0.22 * soot ** 1.5)[..., None]
    T['gout_plate'] = a
    # a wall spear's button (js/traps.js; Ken, 2 Dec 2026: "on the floor is a hexagonal button
    # filling 70% of its block"): andesite, and in it a raised hexagon 70% of the tile across its
    # corners, bevelled, a shade darker and smoother, in a dark groove.
    r = rng('spear_button')
    a = bevel(speckle(r, (132, 134, 134), 5))
    yy, xx = np.mgrid[0:N, 0:N] + 0.5
    px, py = np.abs(xx - N / 2) / (N / 2), np.abs(yy - N / 2) / (N / 2)
    R_ = 0.70                                               # across its corners, of the tile
    hexd = np.maximum(px * np.sqrt(3) / 2 + py / 2, py) / (R_ * np.sqrt(3) / 2)   # 1 at its edge (pointy left and right)
    inside = hexd < 1
    groove = (hexd >= 1) & (hexd < 1 + 1.5 / 16 / R_)
    a[inside, :3] = a[inside, :3] * 0.9 + np.array((10, 9, 6))
    a[inside, H] += 0.25 * np.clip((1 - hexd[inside]) * 6, 0, 1)   # its bevelled rim, then flat
    a[groove, :3] *= 0.45
    a[groove, H] -= 0.15
    T['spear_button'] = a
    # a wall spear's wall (Ken, 2 Dec 2026: "the wall gets an additional normal map with holes for
    # each spear"): andesite, bevelled, with seven round holes, dark and deep, where the spears come
    # out (js/flame.js, SpearHoles: the same places, across and up the face).
    r = rng('spear_wall')
    a = bevel(speckle(r, (128, 130, 130), 6))
    yy, xx = np.mgrid[0:N, 0:N] + 0.5
    for u, v in [(0.33, 0.25), (0.67, 0.25), (0.2, 0.5), (0.5, 0.5), (0.8, 0.5), (0.33, 0.75), (0.67, 0.75)]:
        d = np.hypot(xx - u * N, yy - (1 - v) * N) / S      # image rows run down; v runs up
        rim = np.clip(1 - np.abs(d - 1.6) / 0.8, 0, 1)
        a[..., H] += 0.08 * rim
        hole = d < 1.3
        a[hole, :3] = np.array((14, 12, 12))
        a[hole, H] = 0.0
    T['spear_wall'] = a
    r = rng('iron');             T['iron_ore'] = ore(r, (216, 175, 147))
    r = rng('gold');             T['gold_ore'] = ore(r, (250, 210, 50))
    # The mines' rock (Ken, 9 Dec 2026: "a mine would dig through all kinds of rock"; js/organizeMine.js):
    # each level's own band, so a level is told by its walls.
    r = rng('slate')                                        # dark, thin-bedded, splitting in layers
    a = speckle(r, (78, 84, 96), 6, dark=0.1, dark_by=0.75)
    for y in range(0, N, 4 * S // 2):
        a[y, :, :3] *= 0.72
        a[y, :, H] -= 0.1
    T['slate'] = rough(a, r, 0.8)
    r = rng('sandstone')                                    # warm, soft, in bands
    a = speckle(r, (196, 160, 112), 9, dark=0.06, dark_by=0.85)
    a[..., :3] += (smooth_noise(r, 8)[..., None] * 10)
    for y in range(0, N, 5 * S):
        a[y:y + S, :, :3] *= 0.88
    T['sandstone'] = rough(a, r, 0.6)
    # The caves' formations (js/formations.js; Ken, 13 Dec 2026): flowstone, cream calcite in soft ripples running down,
    # wet and glossy-looking; cave bacon, thin sheets banded cream, orange and rust as the water's iron came and went;
    # rimstone, the buff rims of the floor's little pools.
    r = rng('flowstone')
    a = speckle(r, (214, 196, 160), 6, dark=0.04, dark_by=0.9)
    ripple = smooth_noise(r, 3 * S)[0:1, :] * 0.6 + smooth_noise(r, 6 * S)[0:1, :] * 0.4   # the same down every row: runs down
    a[..., :3] *= (1 + 0.16 * ripple)[..., None]
    a[..., H] += 0.18 * ripple
    for y in range(0, N, 3 * S):                                                          # faint growth lines across
        a[y, :, :3] *= 0.93
    T['flowstone'] = rough(a, r, 0.25)
    r = rng('cave_bacon')
    a = img((222, 200, 160))
    bands = [(232, 214, 176), (214, 148, 84), (168, 92, 52), (226, 190, 140), (190, 112, 60), (236, 222, 190)]
    y = 0
    k = 0
    while y < N:
        h = int(r.integers(2, 5)) * S // 2 + 1
        a[y:y + h, :, :3] = bands[k % len(bands)]
        y += h
        k += 1
    a[..., :3] *= (1 + 0.06 * smooth_noise(r, 4 * S))[..., None]
    T['cave_bacon'] = rough(a, r, 0.15)
    r = rng('rimstone')
    a = speckle(r, (200, 178, 136), 8, dark=0.06, dark_by=0.85)
    a[..., :3] *= (1 + 0.1 * smooth_noise(r, 2 * S))[..., None]
    T['rimstone'] = rough(a, r, 0.5)
    r = rng('quartz')                                       # a gold vein's milky quartz
    T['quartz'] = bevel(cells(r, (226, 222, 214), (186, 182, 176), n=6, roughness=0.5), 1.15, 0.85)
    r = rng('coal');             T['coal_ore'] = ore(r, (28, 26, 26))
    r = rng('copper');           T['copper_ore'] = ore(r, (70, 160, 120))
    # Salt (Ken, 10 Dec 2026): rock salt in a salt mine's walls, by its colour, and a rarer fine salt
    # pure enough to be salt as it comes out.
    # rock salt: crystalline, not cobbled: pale beds with darker partings between, and square glints
    # where a crystal's face catches the light (salt breaks in cubes)
    for name, base in [('rock_salt', (222, 218, 208)), ('rock_salt_pink', (230, 186, 176)), ('rock_salt_grey', (176, 176, 172))]:
        r = rng(name)
        a = speckle(r, base, 5)
        a[..., :3] += (smooth_noise(r, 10)[..., None] * 12)
        y = 0
        while y < N:                                        # beds a few pixels thick, a thin darker parting under each
            y += int(r.integers(3 * S, 6 * S))
            if y < N:
                a[y, :, :3] *= 0.8
                a[y, :, H] -= 0.08
        for _ in range(9):                                  # cube faces, lit on their upper left
            cy, cx = r.integers(0, N - 3 * S, 2)
            w = int(r.integers(S, 3 * S))
            a[cy:cy + w, cx:cx + w, :3] = np.minimum(a[cy:cy + w, cx:cx + w, :3] * 1.12, 255)
            a[cy, cx:cx + w, :3] = np.minimum(a[cy, cx:cx + w, :3] * 1.2, 255)
            a[cy:cy + w, cx, :3] = np.minimum(a[cy:cy + w, cx, :3] * 1.2, 255)
            a[cy:cy + w, cx:cx + w, H] += 0.1
        T[name] = rough(a, r, 0.3)
    r = rng('fine_salt')
    a = speckle(r, (240, 240, 244), 6)
    m = r.random((N, N)) < 0.06
    a[m, :3] = 255
    a[m, H] += 0.15
    T['fine_salt'] = bevel(a, 1.2, 0.8)
    r = rng('diamond');          T['diamond_block'] = bevel(speckle(r, (95, 220, 215), 10), 1.3, 0.6)

    # oak log: bark side, rings on top
    r = rng('oak_log')
    a = img((105, 80, 50))
    for x in range(0, N, S):
        t = r.uniform(-14, 14)
        a[:, x:x + S, :3] += t
        a[:, x:x + S, H] += t / 40                          # ridges of bark
    a[..., :3] += noise(r, 6)
    T['oak_log'] = a
    r = rng('oak_log_top')
    yy, xx = np.mgrid[0:N, 0:N]
    c = (N - 1) / 2
    ring = np.hypot(yy - c, xx - c) / S
    a = img((175, 140, 85))
    a[(ring.astype(int) % 3) == 0, :3] = (140, 108, 62)
    a[(ring.astype(int) % 3) == 0, H] = 0.4
    a[ring > 6.6, :3] = (100, 76, 48)
    a[..., :3] += noise(r, 5)
    T['oak_log_top'] = a

    # a mine's door timbers (js/dataBlocks.js, MINE_TIMBER and MINE_LINTEL; Ken, 2 Dec 2026: "in
    # mines, gray white tan timbers go inset to left and right of door ... visually they can be
    # seen through", then m6: "make one timber that looks a mix of slimy, white and old, and
    # patches of bark", and 3 Dec 2026: "the timber should be a single solid piece of wood, a tree
    # trunk, roundish, filling 70% of its block left to right"): one old trunk, grey-brown and
    # grained, with splits, bleached white patches, patches of bark left on (dark, fissured,
    # standing proud), and greenish slime over all in damp patches. Its sides are the wood whole,
    # opaque; the trunk's boxes (js/dataBlocks.js, MineTrunk) crop them.
    r = rng('mine_timber')
    yy, xx = np.mgrid[0:N, 0:N]

    def ramp(n, lo, hi):                                          # a patch's soft edge, 0..1
        return np.clip((n - lo) / (hi - lo), 0, 1)[..., None]
    wood = np.zeros((N, N, 3)) + (132, 112, 86)                   # old timber, grey-brown
    wood += r.uniform(-10, 10, (1, N, 1))                         # grain along its length
    wood += noise(r, 6)
    hgt = 0.5 + 0.05 * smooth_noise(r, 2 * S)
    for _ in range(6):                                            # splits along the grain
        sx, sy, length = int(r.integers(0, N)), int(r.integers(0, N)), int(r.integers(3 * S, 8 * S))
        rows = np.arange(sy, sy + length) % N
        wood[rows, sx] *= 0.55
        hgt[rows, sx] -= 0.15
    white = ramp(smooth_noise(r, 6 * S), 0.1, 0.4)                # bleached, sun-dried before it came down
    wood = wood * (1 - white) + (np.array((216, 210, 194)) + noise(r, 6)) * white
    bark_n = smooth_noise(r, 5 * S)
    bark = bark_n > 0.3                                           # bark peels off: a hard edge
    fissure = ((xx // S + (2 * smooth_noise(r, 3 * S)).astype(int)) % 3 == 0)
    wood[bark] = np.array((72, 52, 36)) + r.uniform(-8, 8, (int(bark.sum()), 1))
    wood[bark & fissure] = (40, 29, 21)
    hgt[bark] += 0.18                                             # it stands proud of the wood
    hgt[bark & fissure] -= 0.14
    slime = 0.85 * ramp(smooth_noise(r, 4 * S), 0.15, 0.5)        # damp green slime, over anything
    wood = wood * (1 - slime) + (np.array((72, 104, 50)) + noise(r, 12)) * slime
    hgt += 0.06 * slime[..., 0]

    a = img((0, 0, 0))
    a[..., :3] = wood
    a[..., H] = hgt
    T['mine_timber'] = a                                          # its grain up the texture
    # the lintel (Ken, m7: "yes timber lintel"): the same trunk lying down, its grain across
    T['mine_timber_beam'] = np.rot90(a).copy()
    # its end, seen from above or below (or the lintel's from the side): grey end grain with
    # rings and a pith, a couple of checks split out from the middle, out to 0.25 of the block
    # from its middle; from there out a rim of bark (where the face has bark) or weathered wood,
    # standing proud, so the trunk's outer boxes, whose tops hold only rim, show only rim; slime
    # over all where the face has it
    d = np.hypot(yy - (N - 1) / 2, xx - (N - 1) / 2) / N         # from its middle, in blocks
    ang = np.arctan2(yy - (N - 1) / 2, xx - (N - 1) / 2)
    grain = np.zeros((N, N, 3)) + (150, 140, 124) + noise(r, 5)
    ghgt = np.zeros((N, N)) + 0.6
    rings = (d * 16 / 1.5).astype(int) % 2 == 1
    grain[rings] *= 0.8
    ghgt[rings] -= 0.06
    for th in r.uniform(-np.pi, np.pi, 2):                        # checks: splits out from the pith
        check = (np.abs(np.angle(np.exp(1j * (ang - th)))) < 0.09) & (d > 0.04) & (d < 0.22)
        grain[check] = (70, 62, 52)
        ghgt[check] -= 0.2
    grain[d < 0.03] = (96, 80, 60)                                # the pith
    rim = d >= 0.25
    grain[rim] = wood[rim] * 0.85
    grain[rim & (bark_n > -0.1)] = np.array((60, 44, 30)) + noise(r, 6)[rim & (bark_n > -0.1)]
    ghgt[rim] = 0.72
    grain = grain * (1 - slime) + np.array((72, 104, 50)) * slime
    a_top = img((0, 0, 0))
    a_top[..., :3] = grain
    a_top[..., H] = ghgt
    T['mine_timber_top'] = a_top

    # lectern top: planks in a dark frame
    r = rng('lectern')
    a = planks(r, (170, 135, 85), (115, 88, 52))
    edge = list(range(S)) + list(range(N - S, N))
    a[edge, :, :3] = (90, 65, 40)
    a[:, edge, :3] = (90, 65, 40)
    a[edge, :, H] = 0.75
    a[:, edge, H] = 0.75
    T['lectern_top'] = a

    # bookshelf: plank shelves above and below a row of spines
    r = rng('bookshelf')
    a = planks(r, (162, 130, 78), (110, 86, 50))
    for band in ((2 * S, 7 * S), (9 * S, 14 * S)):
        x = S
        while x < N - S:
            w = int(r.integers(1, 3)) * S
            col = r.choice([(140, 40, 40), (50, 70, 140), (50, 110, 60), (150, 120, 60), (90, 50, 110)])
            top = band[0] + int(r.integers(0, 2 * S))
            a[top:band[1], x:x + w, :3] = col
            a[top:band[1], x:x + w, H] = 0.4 + r.uniform(0, 0.15)
            a[top:top + S, x:x + w, :3] = np.array(col) * 1.3
            a[top:band[1], x + w - 1, :3] *= 0.7            # a shadow between spines
            x += w
    T['bookshelf'] = a

    # book spines: a bookcase's row of books (js/dataBlocks.js, caseBooks), cropped to its box: spines
    # of every colour and width, top to bottom, each with a lighter band near its head and its foot
    r = rng('book_spines')
    a = img((60, 40, 30))
    x = 0
    while x < N:
        w = int(r.integers(2, 4)) * S // 2 + S
        col = np.array(r.choice([(140, 40, 40), (50, 70, 140), (50, 110, 60), (150, 120, 60), (90, 50, 110), (120, 80, 50)])) * r.uniform(0.8, 1.1)
        a[:, x:x + w, :3] = col
        a[:, x:x + w, H] = 0.55
        for b in (2 * S, N - 3 * S):
            a[b:b + S, x:x + w, :3] = np.minimum(255, col * 1.5)
        a[:, min(N - 1, x + w - 1), :3] *= 0.6               # a shadow between spines
        a[:, min(N - 1, x + w - 1), H] = 0.35
        x += w
    T['book_spines'] = a

    # sponge: yellow with holes
    r = rng('sponge')
    a = speckle(r, (200, 190, 70), 10)
    for _ in range(12 * S * S):
        y, x = r.integers(0, N, 2)
        a[y, x, :3] = (140, 120, 40)
        a[y, x, H] = 0.15
    T['sponge'] = a

    # TNT side: red with a pale band
    r = rng('tnt')
    a = speckle(r, (180, 40, 30), 10)
    a[6 * S:10 * S, :, :3] = (225, 220, 205)
    a[6 * S:10 * S, :, H] = 0.6
    for x in range(3, 13, 3):
        a[7 * S:9 * S, x * S:(x + 1) * S, :3] = (40, 40, 40)
    for x in range(0, N, 4 * S):
        a[:, x:x + S, :3] *= 0.75
    T['tnt_side'] = a

    # glass: clear pane, white frame, a glint
    a = img((220, 235, 240), 0)
    a[edge, :, 3] = 255
    a[:, edge, 3] = 255
    for i in range(3 * S, 7 * S):
        a[i, i + 3 * S, 3] = 200
    T['glass'] = a

    # water: translucent blue
    r = rng('water')
    a = speckle(r, (45, 85, 200), 10)
    a[..., 3] = 230                                         # across it or from afar (cistern_water, below)
    T['waterBoldBlue'] = a

    # torch: a stick with a flame, on transparent; the block is drawn indented to the middle
    a = img((0, 0, 0), 0)
    a[4 * S:N, 7 * S:9 * S, :3] = (110, 80, 45)
    a[4 * S:N, 7 * S:9 * S, 3] = 255
    a[1 * S:5 * S, 6 * S:10 * S, :3] = (255, 170, 40)
    a[1 * S:5 * S, 6 * S:10 * S, 3] = 255
    a[2 * S:4 * S, 7 * S:9 * S, :3] = (255, 240, 150)
    T['torch'] = a

    # cracked cobblestone: a dilapidated floor
    r = rng('cracked_cobblestone')
    T['cracked_cobblestone'] = cracks(cells(r, (116, 116, 114), (58, 58, 56), roughness=1.3), r, n=4)

    # chest: dark planks, iron bands, a lid seam and a latch; the side shows rows 2..16 of 16
    r = rng('chest')
    a = planks(r, (120, 82, 46), (78, 52, 28), rows=4)
    a[:, S:2 * S, :3] = (70, 70, 74)
    a[:, 14 * S:15 * S, :3] = (70, 70, 74)
    a[:, S:2 * S, H] = 0.8                                  # iron bands stand on the wood
    a[:, 14 * S:15 * S, H] = 0.8
    a[7 * S:8 * S, :, :3] = (40, 28, 18)
    a[7 * S:8 * S, :, H] = 0.1                              # the lid's seam
    a[6 * S:10 * S, 7 * S:9 * S, :3] = (200, 170, 70)
    a[6 * S:10 * S, 7 * S:9 * S, H] = 0.9
    a[8 * S:9 * S, 7 * S:9 * S, :3] = (60, 50, 30)
    T['chest_side'] = a
    r = rng('chest_top')
    a = planks(r, (128, 88, 50), (82, 55, 30), rows=4)
    a[:, 2 * S:3 * S, :3] = (70, 70, 74)
    a[:, 13 * S:14 * S, :3] = (70, 70, 74)
    a[:, 2 * S:3 * S, H] = 0.8
    a[:, 13 * S:14 * S, H] = 0.8
    T['chest_top'] = a

    # plinth top: polished stone with a gold key lying on it
    r = rng('plinth')
    a = bevel(speckle(r, (132, 134, 134), 5))
    gold = (235, 195, 60)
    a[7 * S:9 * S, 4 * S:11 * S, :3] = gold        # the shaft
    a[5 * S:11 * S, 10 * S:13 * S, :3] = gold      # the bow
    a[7 * S:9 * S, 11 * S:12 * S, :3] = (90, 90, 90)   # its hole
    a[9 * S:11 * S, 5 * S:6 * S, :3] = gold        # the bit
    a[9 * S:11 * S, 7 * S:8 * S, :3] = gold
    a[(a[..., 0] > 200) & (a[..., 2] < 120), H] = 0.8      # the key lies on the stone
    T['plinth_top'] = a

    # bones: a heap of long bones and ribs on dust, lying every way and wrapping at the edges, so
    # a niche's blocks run together as one heap; bones_skull is the same with the skull on it.
    # The side shows rows 13..16 of 16: dust with the ends of bones in it.
    bone = (214, 206, 182)

    def heap(name):
        r = rng(name)
        a = speckle(r, (70, 64, 56), 10, dark=0.2, dark_by=0.6)
        a[..., H] = 0.3
        for _ in range(4):                                  # long bones, any angle, knobbed ends
            y, x = r.uniform(0, N, 2)
            ang = r.uniform(0, np.pi)
            n = int(r.integers(5, 9)) * S
            dy, dx = np.sin(ang), np.cos(ang)
            for t in range(n):
                for w in range(S):                          # S pixels thick
                    py, px = int(y + dy * t - dx * w) % N, int(x + dx * t + dy * w) % N
                    a[py, px, :3] = np.array(bone) - r.uniform(0, 25)
                    a[py, px, H] = 0.7
            for t in (0, n - 1):                            # the knuckles
                py, px = int(y + dy * t) % N, int(x + dx * t) % N
                for oy in range(-S, S + 1):
                    for ox in range(-S, S + 1):
                        if abs(oy) + abs(ox) <= S:
                            a[(py + oy) % N, (px + ox) % N, :3] = bone
                            a[(py + oy) % N, (px + ox) % N, H] = 0.65
        y, x = r.integers(0, N, 2)                          # ribs: short curved strokes side by side
        for k in range(3):
            for t in range(3 * S):
                py, px = (y + t) % N, (x + 2 * S * k + (S if S <= t < 3 * S else 0)) % N
                a[py, px, :3] = np.array(bone) * 0.9
                a[py, px, H] = 0.6
        return a

    T['bones_top'] = heap('bones')
    a = heap('bones')
    skull(a, rng('bones_skull'), 14.5, 16.5, 4 * S, bone)  # with its jaw, mid tile
    T['bones_skull'] = a

    r = rng('bones_side')
    a = speckle(r, (70, 64, 56), 10, dark=0.2, dark_by=0.6)
    a[..., H] = 0.4
    for x in r.integers(0, N - S, 5):                       # ends of bones in the dust
        y = int(r.integers(13 * S, 15 * S))
        a[y:y + 2 * S, x:x + S, :3] = bone
        a[y:y + 2 * S, x:x + S, H] = 0.7
    T['bones_side'] = a

    # shroud: grey linen bound in bands; the side shows rows 10..16 of 16
    r = rng('shroud')
    a = speckle(r, (176, 168, 146), 9)
    a[..., H] = 0.6
    for x in range(S, N, 4 * S):
        a[:, x:x + S, :3] *= 0.6
        a[:, x:x + S, H] = 0.3                              # the folds
    for y in range(2 * S, N, 5 * S):
        a[y:y + S, :, :3] *= 0.75
        a[y:y + S, :, H] = 0.35                             # the bindings pull it in
    T['shroud'] = a

    # rubble: broken stone, big pieces; the side shows rows 8..16 of 16
    r = rng('rubble')
    T['rubble'] = cells(r, (118, 114, 110), (52, 50, 48), n=6, roughness=1.5)

    # ---- the themes (js/carve.js, CarvePalettes) and the props (Ken, 30 Nov 2026: variety) ----

    # polished stone: a shrine's or tomb's floor, smooth, faintly veined, in large bevelled slabs
    r = rng('polished_stone')
    a = speckle(r, (150, 148, 142), 4)
    for _ in range(3):
        y, x = r.integers(0, N, 2)
        for t in range(9 * S):
            a[(y + t // 2) % N, (x + t) % N, :3] *= 0.86
    for y in (0, 8 * S):
        a[y:y + S, :, :3] *= 0.7
        a[y:y + S, :, H] = 0.2
    a[:, :S, :3] *= 0.7
    a[:, :S, H] = 0.2
    T['polished_stone'] = rough(a, r, 0.3)

    # a wall of skulls set in mortar, for an ossuary
    r = rng('skull_wall')
    a = img((70, 64, 56), height=0.2)
    a[..., :3] += noise(r, 6)
    rough(a, r, 0.8)
    for cy, cxs in ((7.5, (8.5, 24.5)), (23.5, (0.5, 16.5))):  # staggered rows, wrapping at the edges
        for cx in cxs:
            tone = np.array((206, 198, 174)) - r.uniform(0, 20)
            skull(a, r, cy, cx, 3.2 * S, tone, jaw=False, wrap=True)
    T['skull_wall'] = a

    # an ossuary's wall as in the catacombs of Paris (js/carve.js, bonework): long bones stacked
    # with their ends out, round knuckles packed in staggered rows with dark between, some ends a
    # pair of small knobs (a femur's far end); and a band of skulls through the bones, two to a
    # block, bones above and below. Both tile across, so a band runs unbroken along the wall.
    def bone_ends(name):
        r = rng(name)
        a = img((44, 38, 32), height=0.1)
        a[..., :3] += noise(r, 6)
        yy, xx = np.mgrid[0:N, 0:N]
        step = N / 5
        for row in range(5):
            for col in range(5):
                cy = (row + 0.5) * step + r.uniform(-0.4, 0.4) * S
                cx = (col + 0.5 + (0.5 if row % 2 else 0)) * step + r.uniform(-0.4, 0.4) * S
                tone = np.array((206, 196, 170)) - r.uniform(0, 34)
                knobs = [(cy, cx, 1.45 * S)]
                if r.random() < 0.3:
                    knobs = [(cy, cx - 0.8 * S, 0.95 * S), (cy, cx + 0.8 * S, 0.95 * S)]
                for ky, kx, rad in knobs:
                    dy = (yy - ky + N / 2) % N - N / 2             # wrapped, so the tile repeats
                    dx = (xx - kx + N / 2) % N - N / 2
                    d = np.hypot(dy, dx) / rad
                    m = d < 1
                    a[m, :3] = tone * (1.05 - 0.3 * d[m, None])      # rounder, darker at the rim
                    a[m, H] = 0.5 + 0.35 * np.sqrt(1 - d[m] ** 2)
        return a

    T['bone_wall'] = bone_ends('bone_wall')
    a = bone_ends('skull_band')
    r = rng('skull_band_skulls')
    yy = np.mgrid[0:N, 0:N][0]
    band = (yy >= 4 * S) & (yy < 12 * S)
    a[band, :3] = (40, 35, 30)
    a[band, H] = 0.1
    for cx in (4, 12):                                      # the same skulls as the wall's
        tone = np.array((210, 202, 178)) - r.uniform(0, 20)
        skull(a, r, 15.5, cx * S + 0.5, 3.2 * S, tone, jaw=False, wrap=True)
    T['skull_band'] = a

    # a sewer's brick, dark with grime; slimy where green runs down it
    r = rng('grimy_bricks')
    a = stone_bricks(r, (105, 78, 62), (62, 58, 50), 4, 8 * S, 10, 0.8)
    a[..., :3] *= np.linspace(0.85, 1.0, N)[:, None, None]
    a[r.random((N, N)) < 0.15, :3] *= 0.65
    T['grimy_bricks'] = a
    r = rng('slimy_bricks')
    a = stone_bricks(r, (100, 80, 62), (60, 62, 48), 4, 8 * S, 10, 0.8)
    for x in r.integers(0, N - S, 5):
        length = int(r.integers(5 * S, N))
        a[:length, x:x + S, 0] = 70 + r.uniform(-10, 10)
        a[:length, x:x + S, 1] = 110 + r.uniform(-10, 10)
        a[:length, x:x + S, 2] = 45
        a[:length, x:x + S, H] = 0.75 + r.uniform(0, 0.05, (length, S))   # slime stands on the brick
        if x + S < N:
            a[:length // 2, x + S, :3] = (80, 118, 52)
    T['slimy_bricks'] = a

    # a cistern's pale dressed stone, big blocks; green with algae near the water
    r = rng('cistern_stone')
    T['cistern_stone'] = stone_bricks(r, (170, 166, 150), (120, 118, 106), 2, N, 8, 0.7)
    r = rng('algae_stone')
    a = stone_bricks(r, (160, 160, 142), (112, 116, 100), 2, N, 8, 0.7)
    m = r.random((N, N)) < np.linspace(0.05, 0.7, N)[:, None]
    a[m, :3] = np.array((70, 120, 80)) + r.uniform(-12, 12, (m.sum(), 1))
    a[m, H] += 0.05
    T['algae_stone'] = a

    # a cave's rough rock: lumpy, cracked; mossy where damp
    r = rng('rough_stone')
    a = cells(r, (108, 104, 98), (78, 74, 70), n=7, roughness=1.8)
    a[..., :3] += noise(r, 9)
    T['rough_stone'] = cracks(a, r, n=2)
    r = rng('mossy_rock')
    T['mossy_rock'] = moss(cells(r, (104, 102, 94), (74, 72, 66), n=7, roughness=1.8), r)
    # rock one can climb (a chasm's sides; Ken, 1 Dec 2026: "smoother but with clear, deep
    # handholds. maybe three such per block"): smooth brown rock, faintly mottled, with three
    # handholds staggered up the tile. Each is a group of knobs (Ken, 2 Dec 2026: "remake the
    # handhold normal map as a group of knobs instead of an indentation"): three rounded bumps
    # standing proud of the rock for fingers and toes to grip, every one well inside the tile
    # (never cut by an edge). A knob is lit on top and darker beneath (light falls from above),
    # and casts a soft shadow on the rock just under it.
    r = rng('climbing_stone')
    a = img((112, 98, 82), height=0.55)
    a[..., :3] += 9 * smooth_noise(r, 10 * S)[..., None] + noise(r, 3)
    a[..., H] += 0.04 * smooth_noise(r, 8 * S)
    yy, xx = np.mgrid[0:N, 0:N] + 0.5
    knobs = []
    for cy, cx in ((0.26, 0.34), (0.50, 0.66), (0.74, 0.36)):
        cy, cx = cy * N + r.uniform(-0.5, 0.5) * S, cx * N + r.uniform(-0.5, 0.5) * S
        # two side by side for the fingers, a smaller one under them; (dy, dx, radius) in S
        for dy, dx, rad in ((-0.5, -1.6, 1.3), (-0.7, 1.5, 1.2), (1.2, 0.1, 1.0)):
            ky = cy + (dy + r.uniform(-0.2, 0.2)) * S
            kx = cx + (dx + r.uniform(-0.2, 0.2)) * S
            rad *= S
            if min(ky - rad, kx - rad, N - ky - rad, N - kx - rad) < 2:
                raise ValueError(f'climbing_stone: a knob at ({ky:.1f}, {kx:.1f}), radius {rad:.1f}, '
                                 'comes within 2 px of the tile\'s edge; move its group inward')
            knobs.append((ky, kx, rad))
    for ky, kx, rad in knobs:                               # shadows first, so knobs sit on them
        d = np.hypot((yy - ky - 0.8 * rad) / 1.1, xx - kx) / (1.15 * rad)
        a[..., :3] *= (1 - 0.32 * np.clip(1 - d, 0, 1) ** 0.7)[..., None]
    for ky, kx, rad in knobs:
        dy, dx = (yy - ky) / rad, (xx - kx) / rad
        d = np.hypot(dy, dx)
        m = d < 1
        z = np.sqrt(1 - d[m] ** 2)                          # the dome: 1 at its crown, 0 at its foot
        lit = 0.95 + 0.38 * -dy[m] + 0.12 * z               # its top faces the light, its bottom away
        a[m, :3] = np.array((128, 112, 94)) * lit[:, None] + r.uniform(-3, 3, (m.sum(), 1))
        a[m, H] = np.maximum(a[m, H], 0.55 + 0.42 * z)
    T['climbing_stone'] = a
    # calcite (a rimstone river's dams; Ken, 1 Dec 2026, of O9 Well): cream flowstone in soft
    # rippled bands across the tile, wet-glossy ridges, faint darker drip streaks down it
    r = rng('calcite')
    a = img((222, 208, 180), height=0.5)
    yy, xx = np.mgrid[0:N, 0:N] + 0.5
    band = np.sin(2 * np.pi * (3 * yy / N + 0.12 * np.sin(2 * np.pi * xx / N) + 0.15 * smooth_noise(r, 6 * S)))  # three bands, tiling
    a[..., :3] += (14 * band)[..., None] + noise(r, 3)
    a[..., H] += 0.12 * band
    streak = smooth_noise(r, 3 * S)
    a[..., :3] -= (10 * np.clip(streak - 0.3, 0, 1))[..., None] * np.array((0.6, 0.8, 1.0))
    T['calcite'] = a
    # the same with glowing moss (Ken, 30 Nov 2026: "centered in its tile, and maybe more spidery,
    # never cut off at an edge"): a small tuft in the middle with thin tendrils creeping out from it,
    # forking, all well inside the tile; whitish green, and its alpha below 255 says it glows
    # (js/dataBlocks.js, glowMask; js/render.js): 128 fully, the fringe beside it half
    r = rng('climbing_moss')
    a = T['climbing_stone'].copy()
    grow = np.zeros((N, N), bool)
    c = N / 2 - 0.5
    reach = N / 2 - 3                                       # never within 3 px of an edge
    yy, xx = np.mgrid[0:N, 0:N]
    grow |= (yy - c) ** 2 + (xx - c) ** 2 < (1.3 * S) ** 2  # the tuft
    tips = [(c, c, r.uniform(0, 2 * np.pi), 1.0) for _ in range(7)]
    while tips:
        y, x, ang, life = tips.pop()
        while life > 0:
            ang += r.uniform(-0.6, 0.6)
            y, x = y + np.sin(ang), x + np.cos(ang)
            if (y - c) ** 2 + (x - c) ** 2 > reach * reach:
                break
            grow[int(round(y)), int(round(x))] = True
            life -= r.uniform(0.03, 0.07)
            if r.uniform() < 0.08:                          # a fork
                tips.append((y, x, ang + r.choice((-1, 1)) * r.uniform(0.5, 1.0), life * 0.6))
    fringe = np.zeros_like(grow)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):     # beside it, not diagonally: thin
        fringe |= np.roll(np.roll(grow, dy, 0), dx, 1)
    fringe &= ~grow
    k = grow.sum()
    a[grow, 0] = 190 + r.uniform(-20, 20, k)
    a[grow, 1] = 245 + r.uniform(-10, 10, k)
    a[grow, 2] = 200 + r.uniform(-20, 20, k)
    a[grow, 3] = 128
    a[grow, H] = np.maximum(a[grow, H], 0.6) + r.uniform(0, 0.1, k)
    a[fringe, :3] = a[fringe, :3] * 0.6 + np.array((150, 210, 160)) * 0.4
    a[fringe, 3] = np.minimum(a[fringe, 3], 192)
    T['climbing_moss'] = a

    # a vine (js/dataBlocks.js, VINE_*; Ken, 2 Dec 2026: "ladders, and vines, that can be climbed"):
    # leafy strands hanging the tile's height, wavering, each a dark stem with leaves along it, and
    # clear between them (alpha 0: the renderer drops it, so the wall shows through). Each strand
    # meets itself across the tile's top and bottom edges, so a column of vines reads as one.
    r = rng('vine')
    a = img((40, 90, 34), alpha=0, height=0.5)
    yy, xx = np.mgrid[0:N, 0:N] + 0.5
    leaf = np.zeros((N, N), bool)
    stem = np.zeros((N, N), bool)
    for x0 in (3.5 * S, 8 * S, 12.5 * S):
        x0 += r.uniform(-0.6, 0.6) * S
        phase, amp = r.uniform(0, 2 * np.pi), r.uniform(0.6, 1.2) * S
        xs = x0 + amp * np.sin(2 * np.pi * np.arange(N) / N + phase)       # wraps top to bottom
        for y in range(N):
            stem[y, int(xs[y]) % N] = True
        for _ in range(7):                                                  # leaves, alternating sides
            ly = r.uniform(0, N)
            side = r.choice((-1, 1))
            cx, cy = xs[int(ly)] + side * 1.6 * S, ly
            rx, ry = r.uniform(1.0, 1.5) * S, r.uniform(0.6, 0.9) * S
            dy = (yy - cy + N / 2) % N - N / 2                              # wrapped, so a leaf crosses the edge whole
            leaf |= ((xx - cx) / rx) ** 2 + (dy / ry) ** 2 < 1
    k = leaf.sum()
    a[leaf, 0] = 52 + r.uniform(-12, 12, k)
    a[leaf, 1] = 120 + r.uniform(-25, 25, k)
    a[leaf, 2] = 40 + r.uniform(-10, 10, k)
    a[leaf, 3] = 255
    a[leaf, H] = 0.6
    a[stem, :3] = (58, 72, 30)
    a[stem, 3] = 255
    a[stem, H] = 0.75
    T['vine'] = a

    # a locked door (js/carve.js, lockDoors): upright dark planks with two iron bands, studded;
    # its middle block bears a brass plate with a huge keyhole, to be seen across a room (Ken,
    # 30 Nov 2026: "a door with a huge obvious keyhole")
    r = rng('locked_door')
    a = planks(r, (96, 64, 38), (54, 36, 20), rows=4).transpose(1, 0, 2).copy()
    for y in (3 * S, 12 * S):
        a[y:y + S, :, :3] = (62, 62, 66)
        a[y:y + S, :, H] = 0.85
        for x in range(S, N, 4 * S):                        # the bands' studs
            a[y:y + S, x:x + S, :3] = (120, 120, 126)
            a[y:y + S, x:x + S, H] = 1.0
    T['locked_door'] = a
    a = a.copy()
    yy, xx = np.mgrid[0:N, 0:N]
    kplate = (abs(yy - 8 * S + 0.5) < 6 * S) & (abs(xx - 8 * S + 0.5) < 4.5 * S)
    a[kplate, :3] = (200, 160, 60)
    a[kplate, H] = 0.9
    krim = kplate & ~((abs(yy - 8 * S + 0.5) < 5.5 * S) & (abs(xx - 8 * S + 0.5) < 4 * S))
    a[krim, :3] = (140, 105, 35)
    khole = ((yy - 6 * S) ** 2 + (xx - 8 * S + 0.5) ** 2 < (2 * S) ** 2) | \
        ((yy >= 6 * S) & (yy < 12 * S) & (abs(xx - 8 * S + 0.5) < S + (yy - 6 * S) * 0.25))
    a[khole, :3] = (12, 9, 6)
    a[khole, H] = 0.0
    T['locked_door_keyhole'] = a

    # a barred door (js/carve.js, barDoor): the locked door's planks and bands, no keyhole; its
    # middle block bears a heavy wooden bar across it in two iron brackets (Ken, 30 Nov 2026: "Skyrim
    # style", one taps the bar to lift it)
    a = T['locked_door'].copy()
    T['barred_door'] = a
    a = a.copy()
    yy, xx = np.mgrid[0:N, 0:N]
    bar = abs(yy - 8 * S + 0.5) < 2.5 * S
    a[bar, :3] = (124, 84, 44)
    a[bar, H] = 1.0
    a[bar & (abs(yy - 8 * S + 0.5) > 1.8 * S), :3] = (84, 56, 28)     # its edges, in shadow
    for cx in (3 * S, 13 * S):                                        # the brackets
        br = (abs(xx - cx + 0.5) < 1.2 * S) & (abs(yy - 8 * S + 0.5) < 3.5 * S)
        a[br, :3] = (70, 70, 76)
        a[br, H] = 1.0
    T['barred_door_bar'] = a

    # a plain door (js/dataBlocks.js, PLAIN_DOOR; Ken, 3 Dec 2026, h11): no lock, a tap opens it. To
    # read as unlocked beside the locked door's dark iron-banded planks, warm light oak, upright, held
    # by two wooden battens, no iron but its handle; its lower block bears that, an iron ring under
    # a thumb latch's plate, at hand height (the block's top third), and no keyhole anywhere
    r = rng('plain_door')
    a = planks(r, (164, 118, 70), (104, 72, 40), rows=4).transpose(1, 0, 2).copy()
    for y in (2 * S, 12 * S):
        a[y:y + 2 * S, :, :3] = (140, 98, 56)                   # a batten across the planks
        a[y:y + 2 * S, :, H] = 0.85
        a[y + 2 * S - 1:y + 2 * S, :, :3] = (96, 64, 34)        # its lower edge, in shadow
    T['plain_door'] = a
    a = a.copy()
    yy, xx = np.mgrid[0:N, 0:N]
    cx = 12 * S - 0.5                                           # toward one side, as a door's handle is
    plate = (abs(xx - cx) < 1.5 * S) & (yy >= 1 * S) & (yy < 5 * S)
    a[plate, :3] = (70, 70, 76)
    a[plate, H] = 0.9
    ring = abs(np.hypot(yy - 6 * S + 0.5, xx - cx) - 2 * S) < 0.6 * S
    a[ring & (yy >= 4 * S), :3] = (52, 52, 58)
    a[ring & (yy >= 4 * S), H] = 1.0
    T['plain_door_latch'] = a

    # a runner: deep red with a gold border down both edges (it runs along x or y, so all four)
    r = rng('runner')
    a = speckle(r, (130, 28, 34), 6)
    a[..., H] = 0.6
    for e in (S, N - 2 * S):
        a[e:e + S, :, :3] = (200, 160, 60)
        a[:, e:e + S, :3] = (200, 160, 60)
    a[edge, :, :3] = (80, 18, 24)
    a[:, edge, :3] = (80, 18, 24)
    T['runner'] = a

    # a weapon rack: two posts and a crossbar holding swords and a spear, clear between
    r = rng('weapon_rack')
    a = img((0, 0, 0), 0)
    wood = (120, 86, 50)
    for x in (1, 14):
        a[:, x * S:(x + 1) * S, :3] = wood
        a[:, x * S:(x + 1) * S, 3] = 255
    for y in (2, 12):
        a[y * S:(y + 1) * S, S:15 * S, :3] = wood
        a[y * S:(y + 1) * S, S:15 * S, 3] = 255
    # Empty (Ken, 7 Dec 2026: racks "all over the place"; one holds a weapon, drawn standing in it:
    # js/play.js, racksOf): pegs on the upper rail, a slotted lower rail, nothing hung.
    for x in (4, 7, 10):
        a[3 * S:5 * S, x * S:(x + 1) * S, :3] = (96, 68, 38)    # pegs under the upper rail
        a[3 * S:5 * S, x * S:(x + 1) * S, 3] = 255
        a[12 * S:13 * S, x * S:(x + 1) * S, :3] = (70, 50, 28)  # the lower rail's slots
    a[..., :3] += noise(r, 4)
    a[..., H] = 0.6
    T['weapon_rack'] = a

    # a cot: a blanket on a plank frame
    r = rng('cot_top')
    a = speckle(r, (110, 70, 50), 8)
    a[:, :, H] = 0.6
    a[2 * S:5 * S, 2 * S:14 * S, :3] = (200, 194, 176)      # the pillow
    a[2 * S:5 * S, 2 * S:14 * S, H] = 0.75
    for y in range(6 * S, N, 3 * S):
        a[y:y + S, :, :3] *= 0.8
        a[y:y + S, :, H] = 0.5
    T['cot_top'] = a
    r = rng('cot_side')
    a = img((0, 0, 0), 0)
    a[9 * S:13 * S, :, :3] = (110, 70, 50)                  # blanket over the side
    a[13 * S:N, :, :3] = (120, 90, 55)                      # the frame
    a[9 * S:N, :, 3] = 255
    a[..., :3] += noise(r, 5)
    T['cot_side'] = a

    # a table's side: its top's edge and four legs, clear between
    a = img((0, 0, 0), 0)
    a[2 * S:5 * S, :, :3] = (130, 100, 60)
    a[2 * S:5 * S, :, 3] = 255
    for x in (1, 13):
        a[5 * S:N, x * S:(x + 2) * S, :3] = (110, 82, 48)
        a[5 * S:N, x * S:(x + 2) * S, 3] = 255
    T['table_side'] = a

    # a barrel: staves bound by iron hoops; its lid
    r = rng('barrel_side')
    a = img((128, 92, 54), height=0.6)
    for x in range(0, N, 3 * S):
        a[:, x:x + S, :3] = (88, 62, 36)
        a[:, x:x + S, H] = 0.4
    for y in (3, 12):
        a[y * S:(y + 2) * S, :, :3] = (70, 70, 72)
        a[y * S:(y + 2) * S, :, H] = 0.8
    a[..., :3] += noise(r, 6)
    T['barrel_side'] = a
    r = rng('barrel_top')
    a = img((140, 104, 62), height=0.55)
    ring = np.hypot(yy - c, xx - c) / S
    a[ring > 6.2, :3] = (70, 70, 72)
    a[ring > 6.2, H] = 0.8
    a[:, 7 * S:8 * S, :3] *= 0.75
    a[..., :3] += noise(r, 5)
    T['barrel_top'] = a

    # a crate: planks in a frame, braced corner to corner
    r = rng('crate')
    a = planks(r, (160, 124, 76), (110, 84, 50), rows=4)
    frame = list(range(2 * S)) + list(range(N - 2 * S, N))
    a[frame, :, :3] = (120, 90, 54)
    a[:, frame, :3] = (120, 90, 54)
    a[frame, :, H] = 0.8
    a[:, frame, H] = 0.8
    for t in range(2 * S, N - 2 * S):
        a[t, t:t + S, :3] = (120, 90, 54)
        a[t, t:t + S, H] = 0.8
    T['crate'] = a

    # sacks: lumpy burlap, tied at the top
    r = rng('sacks')
    a = speckle(r, (170, 146, 104), 10, dark=0.1, dark_by=0.8)
    for y in range(0, N, 2):
        a[y, :, :3] *= 0.92
    a[..., H] = 0.4 + 0.3 * np.cos((xx - 8 * S) / (5.0 * S))
    a[3 * S:4 * S, 6 * S:10 * S, :3] = (90, 70, 44)
    T['sacks'] = a

    # an urn: glazed clay with a band
    r = rng('urn')
    a = speckle(r, (150, 82, 52), 6)
    a[5 * S:7 * S, :, :3] = (40, 30, 26)
    a[S:2 * S, :, :3] *= 0.7
    a[..., H] = 0.6
    a[..., :3] *= np.linspace(1.15, 0.8, N)[None, :, None]  # lit from one side, so it reads as round
    T['urn'] = a

    # the obelisk (js/decor.js, js/dataBlocks.js; Ken, 2 Dec 2026, after his picture): mottled
    # grey-blue stone, faint bands across it as in a pedestal's stone, and veins wandering down it,
    # pale ones and dark, a little sunk. One texture, cropped to each of its parts.
    r = rng('obelisk')
    a = img((122, 133, 142), height=0.55)
    mottle = 0.6 * smooth_noise(r, 8 * S) + 0.4 * smooth_noise(r, 4 * S)
    a[..., :3] *= (1 + 0.2 * mottle)[..., None]
    a[..., :3] += noise(r, 5)
    a[..., :3] *= (1 + 0.04 * np.sin(np.arange(N) * 2 * np.pi / (5 * S)))[:, None, None]
    for k in range(4):
        x = int(r.integers(0, N))
        pale = k % 2 == 0
        for y in range(N):
            a[y, x % N, :3] = a[y, x % N, :3] * 0.72 + (np.array((196, 204, 210)) if pale else np.array((78, 86, 96))) * 0.28
            a[y, x % N, H] -= 0.04
            x += int(r.integers(-1, 2))
    T['obelisk'] = rough(a, r, 0.35)

    # The classical dress (js/classical.js; Ken, 6 Dec 2026), each in the obelisk's stone. Rows run
    # from the top of a face (row 0, z 16/16) down; a part's face is cropped from its place in them.
    stone_ = T['obelisk']

    # c5: fluted stone: grooves down it 4 pixels apart, each sunk and shadowed, a fillet between
    a = stone_.copy()
    x = np.arange(N) % (2 * S)
    groove = (x == 0) | (x == 2 * S - 1)
    a[:, groove, :3] *= 0.74
    a[:, groove, H] -= 0.16
    a[:, x == 1, :3] *= 1.08
    T['fluted'] = a

    # c9: the Doric frieze, in its bottom 6/16 (rows 20 to 31): a triglyph in each block's middle
    # (x 5 to 11 in 16ths), its two grooves and the half grooves at its edges; between, the metopes'
    # relief, a rosette on the blocks' seam (so on each metope, which spans it)
    r = rng('frieze_doric')
    a = stone_.copy()
    top = N - 6 * S
    for gx in (5 * S, 7 * S + 1, 9 * S + 1, 11 * S - 1):
        a[top:, gx:gx + 2 if gx in (7 * S + 1, 9 * S + 1) else gx + 1, :3] *= 0.6
        a[top:, gx:gx + 2 if gx in (7 * S + 1, 9 * S + 1) else gx + 1, H] -= 0.2
    fy, fx = np.mgrid[0:N, 0:N]
    for cx in (0, N):
        d = np.hypot(fx - cx + 0.5, fy - (N - 3 * S))
        petal = (d < 2.6 * S) & (fy >= top)
        a[petal, :3] = a[petal, :3] * 0.8 + np.array((205, 210, 214)) * 0.2
        a[petal, H] += 0.15 * (1 - d[petal] / (2.6 * S))
        ring = petal & (d > 2.0 * S)
        a[ring, :3] *= 0.8
    a[top, :, :3] *= 0.7                                    # the taenia's shadow over it
    T['frieze_doric'] = a

    # c16: the meander, a running Greek key sunk dark in the band at the bottom 5/16 (rows 22 to 31),
    # its period 8 cells of 2 pixels, so two a block; a sunk line above and below it
    a = stone_.copy()
    key = ['XXXXXX..', 'X....X..', 'X.XX.X..', 'X..X.X..', 'XXXX.XXX']
    top = N - 5 * S
    for row, line in enumerate(key):
        for col in range(N // S):
            if line[col % 8] == 'X':
                y0, x0 = top + row * S, col * S
                a[y0:y0 + S, x0:x0 + S, :3] *= 0.55
                a[y0:y0 + S, x0:x0 + S, H] -= 0.15
    a[top - 1, :, :3] *= 0.7
    T['meander'] = a

    # c16: egg-and-dart: eggs 3 pixels wide outlined dark, a dart between each, every 4 pixels across
    a = stone_.copy()
    x = np.arange(N) % 4
    a[:, x == 0, :3] *= 0.6
    a[:, x == 0, H] -= 0.15
    a[:, (x == 1) | (x == 3), :3] *= 0.85
    a[:, x == 2, :3] *= 1.12
    a[:, x == 2, H] += 0.1
    a[np.arange(N) % 4 == 3, :, :3] *= 0.8
    T['egg_dart'] = a

    # c15: a stele's face: paler stone, lines of letters cut into it, a margin all round
    r = rng('stele')
    a = stone_.copy()
    a[..., :3] = a[..., :3] * 0.8 + np.array((200, 198, 190)) * 0.2
    for y0 in range(3 * S, N - 2 * S, 4):
        x0 = 2 * S
        while x0 < N - 2 * S - 2:
            w = int(r.integers(1, 3))
            glyph = r.random((3, w)) < 0.6
            for gy in range(3):
                for gx in range(w):
                    if glyph[gy, gx]:
                        a[y0 + gy, x0 + gx, :3] *= 0.5
                        a[y0 + gy, x0 + gx, H] -= 0.12
            x0 += w + 1 + (2 if r.random() < 0.2 else 0)
    T['stele'] = a

    # c16: a mosaic floor: tesserae 2 pixels square in their grout; a border of ochre and red round
    # each block, a rosette of blue and white on cream in its middle, so a floor of them repeats
    r = rng('mosaic')
    a = img((222, 208, 176), height=0.55)
    n = N // S
    for ty in range(n):
        for tx in range(n):
            edge = min(tx, ty, n - 1 - tx, n - 1 - ty)
            d = np.hypot(tx - n / 2 + 0.5, ty - n / 2 + 0.5)
            if edge == 0:
                tone = (150, 60, 40)
            elif edge == 1:
                tone = (196, 150, 70)
            elif d < 2.2:
                tone = (240, 236, 224)
            elif d < 4.2 and (int(np.degrees(np.arctan2(ty - n / 2 + 0.5, tx - n / 2 + 0.5)) + 360) // 45) % 2 == 0:
                tone = (60, 90, 150)
            elif d < 4.8:
                tone = (40, 50, 80)
            else:
                tone = (222, 208, 176)
            jitter = r.uniform(-10, 10, 3)
            a[ty * S:ty * S + S, tx * S:tx * S + S, :3] = np.array(tone) + jitter
            a[ty * S:ty * S + S, tx * S:tx * S + S, H] = 0.55 + r.uniform(-0.03, 0.03)
    grout = (np.arange(N) % S == 0)
    a[grout, :, :3] *= 0.75
    a[:, grout, :3] *= 0.75
    a[grout, :, H] -= 0.06
    a[:, grout, H] -= 0.06
    T['mosaic'] = a


    # an altar: stone with a cloth over its top and down its front
    r = rng('altar_top')
    a = bevel(speckle(r, (140, 138, 132), 5))
    a[3 * S:13 * S, :, :3] = (150, 30, 40)
    a[3 * S:13 * S, :, H] = 0.65
    a[3 * S:4 * S, :, :3] = (200, 160, 60)
    a[12 * S:13 * S, :, :3] = (200, 160, 60)
    T['altar_top'] = a
    r = rng('altar_side')
    a = bevel(speckle(r, (132, 130, 124), 5))
    a[0:7 * S, 3 * S:13 * S, :3] = (150, 30, 40)
    a[0:7 * S, 3 * S:13 * S, H] = 0.65
    a[6 * S:7 * S, 3 * S:13 * S, :3] = (200, 160, 60)
    T['altar_side'] = a

    # a nest: straw, rags and bones in a heap
    r = rng('nest')
    a = img((120, 98, 60), height=0.5)
    for _ in range(40 * S * S):
        y, x = r.integers(0, N, 2)
        ang = r.uniform(0, np.pi)
        for t in range(4 * S):
            py, px = int(y + np.sin(ang) * t) % N, int(x + np.cos(ang) * t) % N
            a[py, px, :3] = (170 + r.uniform(-30, 20), 140 + r.uniform(-30, 20), 70)
            a[py, px, H] = 0.6 + r.uniform(0, 0.2)
    T['nest'] = a

    # iron plate and a valve wheel on transparent
    r = rng('iron_plate')
    a = bevel(speckle(r, (92, 94, 98), 6, dark=0.1, dark_by=0.7))
    for y, x in ((3, 3), (3, 12), (12, 3), (12, 12)):
        a[y * S:(y + 1) * S, x * S:(x + 1) * S, :3] = (150, 150, 156)
        a[y * S:(y + 1) * S, x * S:(x + 1) * S, H] = 0.9    # rivets
    T['iron_plate'] = a
    a = img((0, 0, 0), 0)
    d = np.hypot(yy - c, xx - c) / S
    rim = (d > 5.2) & (d < 7.0)
    a[rim, :3] = (150, 50, 40)
    a[rim, 3] = 255
    spokes = ((abs(yy - c) < S) | (abs(xx - c) < S)) & (d < 6)
    a[spokes, :3] = (130, 44, 36)
    a[spokes, 3] = 255
    a[6 * S:10 * S, 6 * S:10 * S, :3] = (80, 80, 84)
    a[6 * S:10 * S, 6 * S:10 * S, 3] = 255
    a[..., H] = 0.7
    T['wheel'] = a

    # (the glowing mushrooms, the lanterns, the green lamp and candle, the spent torch and a cold brazier's
    # ash were drawn here till the oil lights, 6 Dec 2026: js/oilLights.js, and their textures below)

    # water: a sewer's murky brown-green, a cistern's dark clear teal, with soft ripples. Its alpha
    # is how thick it looks across it or from afar; looking straight down into it from close by,
    # the game keeps only a quarter of that (js/render.js, Renderer.water), as Canopy's sea does.
    def water(name, base, alpha):
        r = rng(name)
        a = speckle(r, base, 6)
        ripple = smooth_noise(r, 4 * S)
        a[..., :3] *= (1 + 0.18 * ripple)[..., None]
        a[..., H] = 0.5 + 0.1 * ripple
        a[..., 3] = alpha
        return a

    T['sewer_water'] = water('sewer_water', (70, 82, 44), 250)
    # the oils (js/dataBlocks.js, NAPHTHA and PITCH; Ken, 6 Dec 2026): naphtha motor-oil amber, half
    # see-through, swirled; pitch black, a faint brown in its swirls, opaque. Both very glossy (the
    # renderer's sheen: js/render.js, gloss), so their own colour stays dark.
    a = water('naphtha', (150, 86, 18), 210)
    a[..., :3] += 24 * np.clip(smooth_noise(rng('naphtha_swirl'), 2 * S), 0, 1)[..., None]
    T['naphtha'] = a
    a = water('pitch', (13, 10, 8), 255)
    a[..., :3] += 10 * np.clip(smooth_noise(rng('pitch_swirl'), 4 * S), 0, 1)[..., None] * np.array((1.0, 0.7, 0.4))
    T['pitch'] = a
    # what freezes in the cold (js/dataBlocks.js, ICE, FROZEN_PITCH, FROZEN_NAPHTHA, ICICLE; Ken, 13 Dec 2026:
    # "obviously [water] freezes over", "on upper levels, giant icicles and frozen drips are decor"; pitch sets
    # solid where water does, naphtha only on the mountain tops): ice pale blue-white, clouded, fine white
    # cracks through it; pitch gone dull, crazed with pale cracks; naphtha set waxy, a cloudy amber-white;
    # an icicle's ice clearer and bluer, streaked down its length.
    def frozen(name, base, cloudy, crack):
        r = rng(name)
        a = speckle(r, base, 4)
        cloud = smooth_noise(r, 4 * S)
        a[..., :3] += (cloudy * cloud)[..., None]
        a[..., H] = 0.62 + 0.06 * cloud
        for _ in range(4):
            y, x = r.integers(0, N, 2)
            for _ in range(6 * S):
                a[y % N, x % N, :3] = a[y % N, x % N, :3] * (1 - crack[1]) + np.array(crack[0]) * crack[1]
                a[y % N, x % N, H] = 0.5
                x += int(r.integers(-1, 2))
                y += int(r.integers(0, 2))
        return a
    T['ice'] = frozen('ice', (168, 202, 226), 26, ((240, 250, 255), 0.7))
    T['frozen_pitch'] = frozen('frozen_pitch', (22, 19, 17), 8, ((92, 86, 80), 0.6))
    T['frozen_naphtha'] = frozen('frozen_naphtha', (214, 190, 140), 18, ((246, 236, 210), 0.6))
    a = frozen('icicle', (150, 196, 230), 20, ((236, 248, 255), 0.5))
    yy, xx = np.mgrid[0:N, 0:N]
    a[..., :3] += (10 * np.sin(2 * np.pi * xx / (4 * S)))[..., None]   # streaks down it, as it grew
    T['icicle'] = a
    # the thin sheet of water over a rimstone dam's top (js/river.js): pale, bright, mostly clear
    a = water('water_sheet', (150, 196, 206), 120)
    a[..., :3] += 30 * np.clip(smooth_noise(rng('water_sheet_glint'), 2 * S), 0, 1)[..., None]
    T['water_sheet'] = a
    # the river's end's teleporter (js/river.js): a violet shimmer, brighter swirls through it,
    # half see-through
    r = rng('teleporter')
    a = img((120, 70, 200), height=0.5)
    yy, xx = np.mgrid[0:N, 0:N] + 0.5
    swirl = np.sin(2 * np.pi * (2 * xx / N + 3 * yy / N + 0.4 * smooth_noise(r, 8 * S)))
    a[..., :3] += (50 * np.clip(swirl, 0, 1))[..., None] * np.array((1.0, 0.8, 1.2))
    a[..., 3] = 150 + 60 * np.clip(swirl, 0, 1)
    T['teleporter'] = a
    # the blue teleporter, a town's gate to a dungeon (js/town.js, gates): the same shimmer in blue
    r = rng('teleporter_blue')
    a = img((50, 110, 225), height=0.5)
    swirl = np.sin(2 * np.pi * (2 * xx / N + 3 * yy / N + 0.4 * smooth_noise(r, 8 * S)))
    a[..., :3] += (50 * np.clip(swirl, 0, 1))[..., None] * np.array((0.7, 1.0, 1.2))
    a[..., 3] = 150 + 60 * np.clip(swirl, 0, 1)
    T['teleporter_blue'] = a
    T['cistern_water'] = water('cistern_water', (22, 78, 92), 240)

    # ---- the town's pieces (js/dataPieces.js; Ken, 5 Dec 2026), each cropped to its parts ----
    # forged iron: dark and blued, mottled by the hammer, its dents sunk, worn bright in specks
    r = rng('forged_iron')
    a = img((70, 74, 82), height=0.55)
    a[..., :3] *= (1 + 0.12 * smooth_noise(r, 4 * S) + 0.06 * smooth_noise(r, 2 * S))[..., None]
    a[..., :3] += noise(r, 4)
    yy, xx = np.mgrid[0:N, 0:N] + 0.5
    for _ in range(14):                                     # hammer marks: shallow round dents
        cy, cx, rad = r.uniform(0, N), r.uniform(0, N), r.uniform(1.5, 3.0) * S / 2
        dy = np.minimum(abs(yy - cy), N - abs(yy - cy))
        dx = np.minimum(abs(xx - cx), N - abs(xx - cx))
        d = np.hypot(dy, dx) / rad
        dent = np.clip(1 - d * d, 0, 1)
        a[..., H] -= 0.10 * dent
        a[..., :3] *= (1 - 0.08 * dent)[..., None]
    bright = r.random((N, N)) < 0.04
    a[bright, :3] = a[bright, :3] * 0.4 + np.array((150, 156, 166)) * 0.6
    T['forged_iron'] = a

    # linen: off-white cloth, a fine weave in its height and a faint one in its colour
    r = rng('linen')
    a = img((222, 212, 188), height=0.5)
    weave = ((yy.astype(int) + xx.astype(int)) % 2) * 2 - 1
    a[..., :3] += (4 * weave)[..., None] + noise(r, 5)
    a[..., :3] *= (1 + 0.05 * smooth_noise(r, 8 * S))[..., None]
    a[..., H] += 0.04 * weave
    T['linen'] = a

    # bone (Ken, 7 Dec 2026: the bone piles "three actual cube based bone models", and a skull): old
    # ivory, a faint grain along it and pits; and a socket's dark, the skull's eyes and nose and mouth
    r = rng('bone')
    a = img((214, 204, 176), height=0.4)
    a[..., :3] *= (1 + 0.07 * smooth_noise(r, 6 * S))[..., None]
    a[..., :3] += noise(r, 6)
    pits = r.random((N, N)) < 0.03
    a[pits, :3] *= 0.72
    a[pits, H] -= 0.2
    T['bone'] = a
    r = rng('socket')
    a = img((24, 20, 18), height=0.2)
    a[..., :3] += noise(r, 4)
    T['socket'] = a

    # a wool blanket: madder red, felted, a pair of cream stripes across it
    r = rng('blanket')
    a = speckle(r, (128, 52, 40), 8)
    a[..., :3] *= (1 + 0.08 * smooth_noise(r, 4 * S))[..., None]
    for y0 in (3 * S, 5 * S, 11 * S, 13 * S):
        a[y0:y0 + S, :, :3] = a[y0:y0 + S, :, :3] * 0.3 + np.array((214, 196, 160)) * 0.7
    a[..., H] = 0.5 + 0.05 * smooth_noise(r, 2 * S)
    T['blanket'] = a

    # a painting on the easel (js/dataPieces.js, easel): its canvas shows x 5..26 and rows 7..30 of
    # this (the part's crop), a dark stalk frame round a cavern town under its magic sun: a dome of
    # rock, hanging stone, roofs, and glowing mushrooms in the foreground. Outside it, bare canvas.
    r = rng('painting')
    a = img((214, 202, 176), height=0.45)
    x0, x1, y0, y1 = 5, 27, 7, 31                           # the canvas's crop, columns and rows
    inner = (slice(y0 + 1, y1 - 1), slice(x0 + 1, x1 - 1))
    sky = np.linspace(0, 1, y1 - y0 - 2)[:, None]
    a[inner[0], inner[1], :3] = np.array((24, 30, 46)) * (1 - sky[..., None]) + np.array((58, 66, 70)) * sky[..., None]
    sx, sy = 16, 12                                         # the magic sun, its glow round it
    d = np.hypot(xx - sx, yy - sy)
    glow = np.clip(1 - d / 7, 0, 1) ** 2
    region = np.zeros((N, N), bool)
    region[inner] = True
    a[region, :3] += (glow[region, None] * np.array((150, 120, 60)))
    a[(d < 2.2) & region, :3] = (250, 232, 170)
    a[(np.abs(xx - sx) < 0.6) & (yy < sy - 2) & region, :3] = (40, 40, 44)   # its chain to the ceiling
    for x, h in ((7, 3), (9, 2), (12, 4), (20, 3), (23, 2), (25, 3)):     # stone hanging from the dome
        a[y0 + 1:y0 + 1 + h, x, :3] = (20, 22, 30)
    for xa, xb, top in ((7, 11, 22), (12, 15, 20), (18, 22, 21), (22, 26, 23)):   # roofs and walls
        a[top:top + 2, xa:xb, :3] = (96, 52, 40)
        a[top + 2:y1 - 3, xa + 1:xb - 1, :3] = (70, 64, 60)
        a[top + 3, xa + 2, :3] = (230, 180, 90)            # a lit window
    a[y1 - 3:y1 - 1, x0 + 1:x1 - 1, :3] = (40, 44, 34)    # the ground
    for x, y in ((8, 27), (11, 28), (15, 27), (19, 28), (24, 27)):   # glowing mushrooms
        a[y, x, :3] = (120, 230, 170)
        a[y + 1, x, :3] = (190, 200, 180)
    a[inner[0], inner[1], :3] += noise(r, 4)[inner[0], inner[1]]
    a[inner[0], inner[1], H] = 0.55 + 0.05 * smooth_noise(r, 2 * S)[inner]   # brush strokes, a little proud
    for rr in (y0, y1 - 1):
        a[rr, x0:x1, :3] = (70, 48, 30)
        a[rr, x0:x1, H] = 0.8
    for cc in (x0, x1 - 1):
        a[y0:y1, cc, :3] = (70, 48, 30)
        a[y0:y1, cc, H] = 0.8
    T['painting'] = a

    # embers: a bed of coals, white-yellow at its hottest, orange, red, with black cooled lumps and
    # grey ash between. Where it's hot its alpha is low (100..128), which a block with glowMask draws
    # fully bright (js/render.js); the cooled coal and ash are opaque, lit as usual.
    r = rng('embers')
    a = img((40, 30, 26), height=0.5)
    heat = 0.5 + 0.5 * (0.6 * smooth_noise(r, 4 * S) + 0.4 * smooth_noise(r, 2 * S))
    lumps = r.random((N, N))
    hot = np.clip((heat - 0.35) / 0.65, 0, 1)
    colour = np.where(hot[..., None] > 0.75, np.array((255, 236, 150)),
             np.where(hot[..., None] > 0.45, np.array((250, 150, 40)),
             np.where(hot[..., None] > 0.2, np.array((190, 60, 20)), np.array((34, 26, 24)))))
    a[..., :3] = colour + noise(r, 10)
    cold = (lumps < 0.18) & (hot < 0.6)
    a[cold, :3] = (28, 24, 22)
    ash = (lumps > 0.93)
    a[ash, :3] = (120, 112, 104)
    a[..., 3] = np.where((hot > 0.2) & ~cold & ~ash, 100 + 28 * (1 - hot), 255)
    a[..., H] = 0.45 + 0.25 * (lumps < 0.5) + 0.1 * smooth_noise(r, 2 * S)
    T['embers'] = a

    # clay: a bloomery's daub, orange-brown, smoothed by hand in streaks, cracked as it dried, and
    # blackened toward its top (a bloomery burns hottest there)
    r = rng('clay')
    a = img((150, 92, 58), height=0.5)
    a[..., :3] *= (1 + 0.1 * smooth_noise(r, 8 * S) + 0.06 * smooth_noise(r, 2 * S))[..., None]
    a[..., :3] += noise(r, 5)
    yy, xx = np.mgrid[0:N, 0:N] + 0.5
    a[..., H] += 0.05 * np.sin(2 * np.pi * (xx + 0.6 * yy) / (5 * S))   # hand-smoothed streaks
    a = cracks(a, r, 4)
    a[..., :3] *= np.linspace(0.75, 1.05, N)[:, None, None]             # sooty toward the top
    T['clay'] = a

    # goat's wool, raw and spun: cream-grey fluff, lumpy in its height, darker in its hollows
    r = rng('wool')
    a = img((200, 190, 170), height=0.5)
    fluff = 0.6 * smooth_noise(r, 2 * S) + 0.4 * smooth_noise(r, S)
    a[..., :3] *= (1 + 0.12 * fluff)[..., None]
    a[..., :3] += noise(r, 6)
    a[..., H] += 0.18 * fluff
    T['wool'] = a

    # a stage's curtain: deep red velvet hanging in folds, light on each fold's ridge, dark in its trough
    r = rng('curtain')
    a = img((128, 20, 30), height=0.5)
    fold = np.sin(2 * np.pi * xx / (4 * S) + 0.6 * smooth_noise(r, 8 * S))
    a[..., :3] *= (1 + 0.28 * fold)[..., None]
    a[..., :3] += noise(r, 4)
    a[..., H] += 0.2 * fold
    T['curtain'] = a

    # a wagon's canvas cover: weathered tan, a coarse weave, a patch stitched on, stains
    r = rng('canvas')
    a = speckle(r, (176, 160, 128), 7)
    weave = ((yy.astype(int) // 1 + xx.astype(int)) % 2) * 2 - 1
    a[..., :3] += (3 * weave)[..., None]
    a[..., :3] *= (1 - 0.1 * np.clip(smooth_noise(r, 8 * S), 0, 1))[..., None]   # stains
    a[9 * S:13 * S, 3 * S:8 * S, :3] = a[9 * S:13 * S, 3 * S:8 * S, :3] * 0.8 + np.array((40, 36, 20))  # a patch
    for x in range(3 * S, 8 * S, 2):
        a[9 * S, x, :3] *= 0.6
        a[13 * S - 1, x, :3] *= 0.6
    a[..., H] = 0.5 + 0.03 * weave
    T['canvas'] = a

    # ---- the oil lights (js/oilLights.js; Ken, 6 Dec 2026: "for light it is the oil that is found everywhere") ----
    # brass: a font's cup, a gas lamp's plate: warm and worn bright, tarnished brown in its hollows,
    # here and there the green of verdigris
    r = rng('brass')
    a = img((178, 134, 62), height=0.55)
    t = smooth_noise(r, 4 * S)
    a[..., :3] *= (1 + 0.16 * t + 0.06 * smooth_noise(r, 2 * S))[..., None]
    a[..., :3] += noise(r, 5)
    a[..., H] += 0.06 * t
    tarnish = smooth_noise(r, 8 * S) < -0.35
    a[tarnish, :3] = a[tarnish, :3] * 0.7 + np.array((60, 40, 20)) * 0.3
    green = (smooth_noise(r, 2 * S) > 0.62) & (t < 0)
    a[green, :3] = (86, 146, 112)
    a[green, H] += 0.04
    bright = r.random((N, N)) < 0.05
    a[bright, :3] = a[bright, :3] * 0.4 + np.array((250, 220, 150)) * 0.6
    T['brass'] = a

    # beeswax: honey-cream, the bees' (Ken: dark adapted, blue striped bees), its drips running down
    # in streaks a little proud
    r = rng('wax')
    a = img((230, 206, 146), height=0.5)
    drip = smooth_noise(r, S)
    streak = np.repeat(r.uniform(-1, 1, (1, N)), N, axis=0) * np.linspace(1, 0.3, N)[:, None]
    a[..., :3] *= (1 + 0.06 * streak + 0.03 * drip)[..., None]
    a[..., :3] += noise(r, 3)
    a[..., H] += 0.06 * np.clip(streak, 0, 1)
    T['wax'] = a

    # honeycomb: the wild bees' comb (Ken, 7 Dec 2026: "make the bees"), hexagonal cells of beeswax
    # in rows, their walls proud and pale, most capped (honey-cream, a little domed), some open
    # (deep amber honey, low, catching a glint); it tiles: the hexes repeat every N pixels
    r = rng('honeycomb')
    a = img((214, 168, 74), height=0.5)
    yy, xx = np.mgrid[0:N, 0:N] + 0.5
    cw = ch = N / 8                            # 8 cells across, 8 rows, every other row offset: it tiles
    best = np.full((N, N), 1e9); second = np.full((N, N), 1e9); cid = np.zeros((N, N), int)
    for row in range(8):
        for col in range(8):
            cx, cy = (col + 0.5 * (row % 2)) * cw, (row + 0.5) * ch
            for ox in (-N, 0, N):
                for oy in (-N, 0, N):
                    d = np.hypot(xx - (cx + ox), (yy - (cy + oy)) * 1.15)
                    closer = d < best
                    second = np.where(closer, best, np.minimum(second, d))
                    cid = np.where(closer, row * 8 + col + 1, cid)
                    best = np.where(closer, d, best)
    wall = (second - best) < 0.9
    capped = (np.vectorize(lambda c: (c * 2654435761) % 100)(cid) < 70)
    a[..., :3] = np.where(capped[..., None], np.array((226, 190, 112)), np.array((150, 84, 14)))
    a[..., :3] *= (1 - 0.18 * np.clip(best / (cw * 0.6), 0, 1))[..., None] * np.where(capped, 1.0, 0.0)[..., None] + np.where(capped, 0.0, 1.0)[..., None]
    a[wall, :3] = (238, 214, 150)
    a[..., H] = np.where(wall, 0.85, np.where(capped, 0.55 + 0.15 * (1 - np.clip(best / (cw * 0.6), 0, 1)), 0.2))
    glint = (~capped) & (~wall) & (best < 0.6)
    a[glint, :3] = (255, 214, 120)
    a[..., :3] += noise(r, 3)
    T['honeycomb'] = a

    # an emptied comb (Ken, 7 Dec 2026: taken, "the comb changes visuals but doesn't vanish"): the same
    # hexes, every cap torn off and the honey gone, each cell an empty dark hollow in pale wax walls,
    # some walls broken
    r = rng('honeycomb_empty')
    hollow = np.clip(1 - best / (cw * 0.6), 0, 1)
    a = img((150, 116, 60), height=0.5)
    a[..., :3] = np.array((96, 70, 34)) * (1 - 0.5 * hollow[..., None]) + np.array((40, 28, 14)) * 0.5 * hollow[..., None]
    broken = r.random((N, N)) < 0.18
    walls = wall & ~broken
    a[walls, :3] = (212, 186, 128)
    a[..., H] = np.where(walls, 0.8, 0.2 - 0.15 * hollow)
    a[..., :3] += noise(r, 4)
    T['honeycomb_empty'] = a

    # oil: dark amber-black, swirled, a dull sheen in streaks (its gloss is Phase 1's: design.md)
    r = rng('oil')
    a = img((34, 22, 10), height=0.5)
    sw = smooth_noise(r, 4 * S) + 0.5 * smooth_noise(r, 2 * S)
    a[..., :3] += (np.clip(sw, 0, 1)[..., None] * np.array((60, 40, 18)))
    a[..., :3] += noise(r, 2)
    T['oil'] = a

    # a vent's crack: near black, rough, a faint warm rim
    r = rng('vent_crack')
    a = img((16, 12, 10), height=0.3)
    a[..., :3] += noise(r, 4) + (np.clip(smooth_noise(r, S), 0.4, 1) - 0.4)[..., None] * np.array((80, 40, 10))
    a[..., H] += 0.08 * smooth_noise(r, S)
    T['vent_crack'] = a

    # scorch: soot round a vent, on a font's dried cup: brown-black, blotchy
    r = rng('scorch')
    a = img((40, 33, 28), height=0.5)
    a[..., :3] *= (1 + 0.3 * smooth_noise(r, 2 * S) + 0.15 * smooth_noise(r, S))[..., None]
    a[..., :3] += noise(r, 4)
    T['scorch'] = a

    # a glowing mushroom's cap: bioluminescent teal, its gills and spots glowing (alpha 90..128,
    # drawn fully bright by glowMask), its skin between dark and lit as usual
    r = rng('glowcap')
    a = img((40, 110, 130), height=0.55)
    glow = smooth_noise(r, 2 * S) + 0.6 * smooth_noise(r, S) > -0.2
    a[glow, :3] = (90, 222, 232)
    spots = r.random((N, N)) < 0.08
    a[spots, :3] = (190, 252, 250)
    a[..., 3] = np.where(glow | spots, 96 + 30 * r.random((N, N)), 255)
    a[..., :3] += noise(r, 4)
    T['glowcap'] = a

    # a mushroom's stem: pale cream, fibrous along its length
    r = rng('mushroom_stem')
    a = img((204, 204, 186), height=0.5)
    fibre = np.repeat(r.uniform(-1, 1, (1, N)), N, axis=0)
    a[..., :3] *= (1 + 0.06 * fibre)[..., None]
    a[..., :3] += noise(r, 4)
    a[..., H] += 0.04 * fibre
    T['mushroom_stem'] = a

    # a lantern's panes: lit from within, warm amber brightest at the middle, a little smoke at the
    # top; all glowing (alpha 100..128, glowMask), so the flame behind the glass is seen as its light
    def lantern_glass(name, warm, core):
        r = rng(name)
        a = img(warm, height=0.5)
        yy, xx = np.mgrid[0:N, 0:N] + 0.5
        mid = np.clip(1 - np.hypot((xx - N / 2) / (N / 2), (yy - N * 0.55) / (N / 2)), 0, 1)
        a[..., :3] = np.array(warm) * (1 - mid[..., None]) + np.array(core) * mid[..., None]
        a[..., :3] *= np.linspace(0.75, 1.0, N)[:, None, None]       # smoked toward the top
        a[..., :3] += noise(r, 6)
        a[..., 3] = 100 + 28 * (1 - mid)
        return a
    T['lantern_glass'] = lantern_glass('lantern_glass', (230, 140, 50), (255, 232, 160))
    T['lantern_glass_green'] = lantern_glass('lantern_glass_green', (50, 170, 90), (190, 255, 200))

    return T


# ---- the atlases the game loads: every texture in one, compressed (Ken, 30 November 2026) ----
#
# The game loads two atlases, not 136 PNGs: colour in BC3 (DXT5: a BC1 colour block and a BC4 alpha
# block per 4x4 pixels, 1 byte a pixel) and normals in BC5 (RGTC2: x and y, each a BC4 block; the
# shader rebuilds z), with atlas.json saying where each texture is. Each tile is a whole number of
# 4x4 blocks, so no block straddles two textures and nothing bleeds. BC rather than ASTC: there is no
# ASTC encoder in Termux, and BC's encoders are short enough to write here; WebGL exposes both on the
# phone's Adreno (WEBGL_compressed_texture_s3tc, EXT_texture_compression_rgtc) and on desktops.

TILES_ACROSS = 16


def blocks_of(a):
    """(h, w, c) -> (h/4 * w/4, 16, c): the 4x4 blocks in row order, each's pixels in row order."""
    h, w, c = a.shape
    return a.reshape(h // 4, 4, w // 4, 4, c).transpose(0, 2, 1, 3, 4).reshape(-1, 16, c)


def bc4(v):
    """BC4 blocks of v (n, 16) in 0..255: two 8-bit ends, a 3-bit index a pixel, 8 bytes each."""
    v = v.astype(np.float64)
    hi, lo = v.max(axis=1), v.min(axis=1)
    a0, a1 = np.rint(hi).astype(np.int64), np.rint(lo).astype(np.int64)
    flat = a0 == a1
    a0[flat & (a0 < 255)] += 1                              # a0 > a1 picks the 8-level mode
    a1[flat & (a0 == a1)] -= 1
    span = (a0 - a1).astype(np.float64)
    t = np.rint((a0[:, None] - v) / span[:, None] * 7).clip(0, 7).astype(np.int64)   # 0 at a0, 7 at a1
    code = np.where(t == 0, 0, np.where(t == 7, 1, t + 1))
    bits = np.zeros(len(v), np.uint64)
    for i in range(16):
        bits |= code[:, i].astype(np.uint64) << np.uint64(3 * i)
    out = np.zeros((len(v), 8), np.uint8)
    out[:, 0], out[:, 1] = a0, a1
    for k in range(6):
        out[:, 2 + k] = (bits >> np.uint64(8 * k)) & np.uint64(255)
    return out


def rgb565(c):
    c = np.rint(np.clip(c, 0, 255)).astype(np.int64)
    q = ((c[..., 0] * 31 + 127) // 255 << 11) | ((c[..., 1] * 63 + 127) // 255 << 5) | ((c[..., 2] * 31 + 127) // 255)
    r5, g6, b5 = q >> 11 & 31, q >> 5 & 63, q & 31
    back = np.stack([(r5 << 3) | (r5 >> 2), (g6 << 2) | (g6 >> 4), (b5 << 3) | (b5 >> 2)], axis=-1)
    return q, back.astype(np.float64)


def bc1(p, w):
    """BC1 colour blocks (always four colours, as in BC3) of p (n, 16, 3), fitting the pixels whose
    weight w (n, 16) is above 0 (a clear pixel's colour is never seen). 8 bytes each."""
    n = len(p)
    p = p.astype(np.float64)
    ws = np.maximum(w.sum(axis=1, keepdims=True), 1e-9)
    mean = (p * w[..., None]).sum(axis=1) / ws
    d = (p - mean[:, None]) * np.sqrt(w)[..., None]
    cov = np.einsum('nki,nkj->nij', d, d)
    axis = np.linalg.eigh(cov)[1][:, :, -1]                 # the principal axis of each block's colours
    proj = np.einsum('nki,ni->nk', p - mean[:, None], axis)
    big = np.where(w > 0, proj, -np.inf).max(axis=1)
    small = np.where(w > 0, proj, np.inf).min(axis=1)
    big[~np.isfinite(big)] = 0
    small[~np.isfinite(small)] = 0
    e0 = mean + axis * big[:, None]
    e1 = mean + axis * small[:, None]
    tl = np.array([1, 0, 2 / 3, 1 / 3])                     # code -> its share of e0
    for it in range(3):
        q0, c0 = rgb565(e0)
        q1, c1 = rgb565(e1)
        pal = tl[None, :, None] * c0[:, None] + (1 - tl[None, :, None]) * c1[:, None]   # (n, 4, 3)
        err = ((p[:, :, None, :] - pal[:, None, :, :]) ** 2).sum(-1)                     # (n, 16, 4)
        code = err.argmin(axis=2)
        if it == 2:
            break
        # least squares: the ends that best fit the pixels at their chosen codes
        s = tl[code] * (w > 0)
        u = (1 - tl[code]) * (w > 0)
        A = np.stack([np.stack([(s * s).sum(1), (s * u).sum(1)], -1),
                      np.stack([(s * u).sum(1), (u * u).sum(1)], -1)], -2)
        b = np.stack([(s[..., None] * p).sum(1), (u[..., None] * p).sum(1)], -2)
        ok = np.abs(np.linalg.det(A)) > 1e-6
        sol = np.linalg.solve(A[ok], b[ok])
        e0[ok], e1[ok] = sol[:, 0], sol[:, 1]
    bits = np.zeros(n, np.uint64)
    for i in range(16):
        bits |= code[:, i].astype(np.uint64) << np.uint64(2 * i)
    out = np.zeros((n, 8), np.uint8)
    out[:, 0], out[:, 1] = q0 & 255, q0 >> 8
    out[:, 2], out[:, 3] = q1 & 255, q1 >> 8
    for k in range(4):
        out[:, 4 + k] = (bits >> np.uint64(8 * k)) & np.uint64(255)
    return out


def bc3(rgba):
    b = blocks_of(rgba.astype(np.float64))
    return np.concatenate([bc4(b[..., 3]), bc1(b[..., :3], (b[..., 3] > 0).astype(np.float64))], axis=1).tobytes()


def bc5(rgba):
    b = blocks_of(rgba.astype(np.float64))
    return np.concatenate([bc4(b[..., 0]), bc4(b[..., 1])], axis=1).tobytes()


def pot(v):
    return 1 << (v - 1).bit_length()


def write_atlases(T):
    names = sorted(T)
    w = TILES_ACROSS * N
    h = pot(-(-len(names) // TILES_ACROSS) * N)
    colour = np.zeros((h, w, 4), np.uint8)
    normal = np.zeros((h, w, 4), np.uint8)
    normal[..., :3] = (128, 128, 255)                       # unused space is flat
    tiles = {}
    for k, name in enumerate(names):
        y, x = (k // TILES_ACROSS) * N, (k % TILES_ACROSS) * N
        colour[y:y + N, x:x + N] = finish(T[name])
        normal[y:y + N, x:x + N] = normals(T[name])
        tiles['block/' + name + '.png'] = [x, y, N, N]       # by the stem js/dataBlocks.js names it
    with open(os.path.join(OUT, 'atlas_colour.bc3'), 'wb') as f:
        f.write(bc3(colour))
    with open(os.path.join(OUT, 'atlas_normal.bc5'), 'wb') as f:
        f.write(bc5(normal))
    with open(os.path.join(OUT, 'atlas.json'), 'w') as f:
        json.dump({'width': w, 'height': h, 'colour': 'atlas_colour.bc3', 'normal': 'atlas_normal.bc5',
                   'tiles': tiles}, f, indent=0)
    return colour, normal, w, h


def main():
    os.makedirs(OUT, exist_ok=True)
    T = make()
    for name, a in sorted(T.items()):
        if a.shape[:2] != (N, N):
            raise SystemExit(f'makeTextures: {name} is {a.shape[1]}x{a.shape[0]}, not {N}x{N}')
        write_png(os.path.join(OUT, name + '.png'), finish(a))
        write_png(os.path.join(OUT, name + '_n.png'), normals(a))
    colour, normal, w, h = write_atlases(T)
    print(f'wrote {len(T)} textures, {N}x{N}, each with its normal map (_n), and their atlases ({w}x{h}: '
          f'colour BC3, normals BC5, atlas.json), to {os.path.normpath(OUT)}')


if __name__ == '__main__':
    sys.exit(main())
