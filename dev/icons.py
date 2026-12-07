"""Draws the game icons (a bear and a bull on a floating island) as PNG files, with no libraries.

Usage: python dev/icons.py   (writes icons/*.png next to index.html)
Shapes are signed-distance functions, so edges come out smooth at any size.
"""
import math, os, struct, zlib

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons')


def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


# ---------- shapes: each returns the signed distance (negative inside), in icon units 0..1 ----------
def circle(cx, cy, r):
    return lambda x, y: math.hypot(x - cx, y - cy) - r, (cx - r, cy - r, cx + r, cy + r)


def ellipse(cx, cy, rx, ry):
    def f(x, y):
        px, py = (x - cx) / rx, (y - cy) / ry
        k0 = math.hypot(px, py)
        k1 = math.hypot(px / rx, py / ry)
        return k0 * (k0 - 1) / k1 if k1 > 1e-9 else -min(rx, ry)
    return f, (cx - rx, cy - ry, cx + rx, cy + ry)


def rrect(cx, cy, hw, hh, r):
    def f(x, y):
        qx, qy = abs(x - cx) - hw + r, abs(y - cy) - hh + r
        return math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - r
    return f, (cx - hw, cy - hh, cx + hw, cy + hh)


def seg(ax, ay, bx, by, ra, rb):
    """A capsule from a to b whose radius goes from ra to rb."""
    def f(x, y):
        dx, dy = bx - ax, by - ay
        t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
        return math.hypot(x - ax - dx * t, y - ay - dy * t) - (ra + (rb - ra) * t)
    m = max(ra, rb)
    return f, (min(ax, bx) - m, min(ay, by) - m, max(ax, bx) + m, max(ay, by) + m)


def horn(p0, p1, p2, r0, r1, n=14):
    """A tapered curve (quadratic Bezier) made of short capsules."""
    pts = []
    for i in range(n + 1):
        t = i / n
        pts.append(((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
                    (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1], r0 + (r1 - r0) * t))
    parts = [seg(a[0], a[1], b[0], b[1], a[2], b[2]) for a, b in zip(pts, pts[1:])]
    box = (min(p[1][0] for p in parts), min(p[1][1] for p in parts), max(p[1][2] for p in parts), max(p[1][3] for p in parts))
    return (lambda x, y: min(p[0](x, y) for p in parts)), box


def ring(cx, cy, r, w):
    return lambda x, y: abs(math.hypot(x - cx, y - cy) - r) - w / 2, (cx - r - w, cy - r - w, cx + r + w, cy + r + w)


def scene():
    """Back to front: (shape, colour, opacity)."""
    S = []
    add = lambda sh, col, a=1.0: S.append((sh, hexc(col), a))
    # clouds
    for c in [(.17, .2, .06), (.24, .17, .075), (.31, .205, .055), (.8, .14, .045), (.86, .155, .055), (.915, .17, .04)]:
        add(circle(*c), '#ffffff', .92)
    # floating island: grass on top, earth that narrows downward
    add(rrect(.5, .935, .2, .035, .02), '#7a4f2c')
    add(rrect(.5, .885, .31, .04, .025), '#9a6438')
    add(rrect(.5, .835, .4, .035, .03), '#3f9e3a')
    add(rrect(.5, .81, .4, .03, .03), '#5fd24a')
    # bear (left)
    add(circle(.185, .4, .075), '#6e4224'); add(circle(.185, .4, .04), '#c98d5e')
    add(circle(.47, .395, .075), '#6e4224'); add(circle(.47, .395, .04), '#c98d5e')
    add(circle(.33, .56, .19), '#8a5530')
    add(ellipse(.33, .645, .1, .072), '#e9bf8a')
    add(ellipse(.33, .607, .046, .031), '#2a1a12')
    add(seg(.33, .63, .33, .662, .009, .009), '#2a1a12')
    for ex in (.255, .405):
        add(circle(ex, .52, .026), '#1b120d'); add(circle(ex + .008, .511, .009), '#ffffff')
    # bull (right): horns behind the head
    add(horn((.6, .46), (.52, .38), (.555, .275), .036, .011), '#f3e6c8')
    add(horn((.76, .46), (.84, .38), (.805, .275), .036, .011), '#f3e6c8')
    add(ellipse(.525, .5, .05, .028), '#3a2a26'); add(ellipse(.835, .5, .05, .028), '#3a2a26')
    add(ellipse(.68, .565, .165, .195), '#3f2c27')
    add(ellipse(.68, .668, .118, .082), '#d9a08a')
    add(ellipse(.64, .668, .019, .015), '#4a2018'); add(ellipse(.72, .668, .019, .015), '#4a2018')
    add(ring(.68, .738, .032, .014), '#ffc83d')
    for ex, d in ((.615, 1), (.745, -1)):
        add(circle(ex, .53, .031), '#ffffff'); add(circle(ex + .006 * d, .535, .017), '#1b120d')
        add(seg(ex - .035 * d, .477, ex + .03 * d, .497, .011, .011), '#1d1512')
    return S


def render(size, rounded, k=1.0):
    """k < 1 shrinks the drawing toward the centre (for maskable icons that get cropped to a circle)."""
    S = scene()
    px = [0.0] * (size * size * 4)
    top, bot = hexc('#47a6f4'), hexc('#c9edff')
    for j in range(size):
        t = j / (size - 1)
        col = tuple(top[i] + (bot[i] - top[i]) * t for i in range(3))
        for i in range(size):
            o = (j * size + i) * 4
            px[o:o + 4] = [col[0], col[1], col[2], 1.0]
    inv = 1 / size

    def to_icon(v):  # pixel centre -> drawing units
        return (v * inv - .5) / k + .5

    for (f, box), col, op in S:
        x0, y0, x1, y1 = box
        i0 = max(0, int(((x0 - .5) * k + .5) * size) - 2); i1 = min(size, int(((x1 - .5) * k + .5) * size) + 3)
        j0 = max(0, int(((y0 - .5) * k + .5) * size) - 2); j1 = min(size, int(((y1 - .5) * k + .5) * size) + 3)
        for j in range(j0, j1):
            y = to_icon(j + .5)
            for i in range(i0, i1):
                d = f(to_icon(i + .5), y) * k * size  # distance in pixels
                a = max(0.0, min(1.0, .5 - d)) * op
                if a <= 0:
                    continue
                o = (j * size + i) * 4
                for c in range(3):
                    px[o + c] = px[o + c] * (1 - a) + col[c] * a
    if rounded:  # a soft rounded square, transparent outside
        f = rrect(.5, .5, .5, .5, .2)[0]
        for j in range(size):
            for i in range(size):
                a = max(0.0, min(1.0, .5 - f((i + .5) * inv, (j + .5) * inv) * size))
                px[(j * size + i) * 4 + 3] = a
    return bytes(max(0, min(255, int(round(v * 255)))) for v in px)


def png(path, size, rgba):
    raw = b''.join(b'\x00' + rgba[y * size * 4:(y + 1) * size * 4] for y in range(size))
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as fh:
        fh.write(data)
    print('wrote', os.path.relpath(path), len(data), 'bytes')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    png(os.path.join(OUT, 'icon-512.png'), 512, render(512, True))
    png(os.path.join(OUT, 'icon-192.png'), 192, render(192, True))
    png(os.path.join(OUT, 'icon-maskable-512.png'), 512, render(512, False, .8))
    png(os.path.join(OUT, 'apple-touch-icon.png'), 180, render(180, False, .9))
