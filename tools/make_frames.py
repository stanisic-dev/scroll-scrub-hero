#!/usr/bin/env python3
"""Generate the demo frame sequence. Everything is drawn from code, so the frames are free to reuse.

A ring of particles and a wireframe globe turn and tilt while the camera moves in and the sky goes from
dusk to night. Usage: python3 tools/make_frames.py docs/frames   (needs Pillow and NumPy)
"""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1] if len(sys.argv) > 1 else 'docs/frames'
SETS = [('d', 1280, 720, 72), ('m', 720, 1080, 36)]
SS = 2  # supersampling
rng = np.random.default_rng(7)

# particles: a tilted ring plus a loose halo
N = 1400
a = rng.uniform(0, 2 * math.pi, N)
r = 1.55 + rng.normal(0, 0.07, N)
ring = np.stack([np.cos(a) * r, rng.normal(0, 0.03, N), np.sin(a) * r], 1)
M = 500
u, v = rng.uniform(-1, 1, M), rng.uniform(0, 2 * math.pi, M)
halo = np.stack([np.sqrt(1 - u * u) * np.cos(v), u, np.sqrt(1 - u * u) * np.sin(v)], 1) * rng.uniform(2.0, 3.2, (M, 1))
PTS = np.concatenate([ring, halo])
HOT = np.array([255, 150, 80]); COOL = np.array([120, 200, 255])

def lerp(x, y, t): return x + (y - x) * t

def rot(p, ay, ax):
    cy, sy, cx, sx = math.cos(ay), math.sin(ay), math.cos(ax), math.sin(ax)
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    x, z = x * cy + z * sy, -x * sy + z * cy
    y, z = y * cx - z * sx, y * sx + z * cx
    return np.stack([x, y, z], 1)

def frame(w, h, t):
    W, H = w * SS, h * SS
    top = lerp(np.array([58, 30, 70]), np.array([6, 8, 20]), t)
    bot = lerp(np.array([255, 120, 70]), np.array([20, 40, 90]), t)
    g = np.linspace(0, 1, H)[:, None, None] ** 1.4
    sky = (top + (bot - top) * g).astype(np.uint8)
    img = Image.fromarray(np.repeat(sky, W, 1), 'RGB')
    d = ImageDraw.Draw(img, 'RGBA')
    cx, cy = W / 2, H * (0.52 - 0.04 * t)
    cam = lerp(6.2, 3.6, t)
    scale = min(W, H) * 0.95
    # globe wireframe
    for k in range(-5, 6):
        lat = k / 6 * math.pi / 2
        ts = np.linspace(0, 2 * math.pi, 90)
        p = np.stack([np.cos(ts) * math.cos(lat), np.full_like(ts, math.sin(lat)), np.sin(ts) * math.cos(lat)], 1)
        draw_line(d, rot(p, t * 2.4, 0.35 + 0.25 * t), cx, cy, cam, scale, (255, 255, 255, 40))
    for k in range(12):
        lon = k / 12 * math.pi
        ts = np.linspace(-math.pi / 2, math.pi / 2, 60)
        p = np.stack([np.cos(ts) * math.cos(lon), np.sin(ts), np.cos(ts) * math.sin(lon)], 1)
        draw_line(d, rot(p, t * 2.4, 0.35 + 0.25 * t), cx, cy, cam, scale, (255, 255, 255, 34))
    # particles, far to near
    p = rot(PTS, t * 3.1 + 0.4, 0.5 - 0.35 * t)
    z = p[:, 2] + cam
    order = np.argsort(-z)
    for i in order:
        if z[i] <= 0.3: continue
        sx, sy = cx + p[i, 0] / z[i] * scale, cy - p[i, 1] / z[i] * scale
        near = max(0.0, min(1.0, (cam + 1.6 - z[i]) / 3.2))
        col = lerp(COOL, HOT, (math.sin(i * 0.37 + t * 6) + 1) / 2)
        rad = SS * (0.8 + 2.6 * near)
        d.ellipse([sx - rad, sy - rad, sx + rad, sy + rad], fill=(*col.astype(int), int(90 + 150 * near)))
    glow = img.filter(ImageFilter.GaussianBlur(10 * SS))
    img = Image.blend(img, glow, 0.35)
    return img.resize((w, h), Image.LANCZOS)

def draw_line(d, p, cx, cy, cam, scale, col):
    z = p[:, 2] + cam
    xy = [(cx + x / zz * scale, cy - y / zz * scale) for (x, y), zz in zip(p[:, :2], z)]
    d.line(xy, fill=col, width=SS)

for tag, w, h, n in SETS:
    os.makedirs(OUT + '/' + tag, exist_ok=True)
    for k in range(n):
        t = k / (n - 1)
        frame(w, h, t).save(f'{OUT}/{tag}/{k + 1:03d}.webp', quality=68, method=6)
    frame(w, h, 0).save(f'{OUT}/poster-{tag}.webp', quality=80, method=6)
    print(tag, n, 'frames')
