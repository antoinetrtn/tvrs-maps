#!/usr/bin/env python3
"""Bake the daylight ocean's sRGB relief layer (north at the top).

Source: Natural Earth 1:10m bathymetry contours, public domain.
https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_bathymetry_all.zip
Usage: python3 scripts/build-ocean-relief.py ne_10m_bathymetry_all.zip
Requires numpy, scipy, Pillow and pyshp. No source download at runtime.
"""
import sys
import zipfile

import numpy as np
import shapefile
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

WIDTH, HEIGHT = 2880, 1440


def contours(source):
    depths = np.zeros((HEIGHT, WIDTH), dtype=np.float32)
    # Natural Earth polygons are nested from the shelf down to the trenches.
    layers = {int(n[:-4].split("_")[-1]): n for n in source.namelist() if n.endswith(".shp")}
    for depth, name in sorted(layers.items()):
        if not 0 < depth <= 7000:
            continue
        mask = Image.new("1", (WIDTH, HEIGHT))
        draw = ImageDraw.Draw(mask)
        with source.open(name) as shp:
            for shape in shapefile.Reader(shp=shp).iterShapes():
                for ring in rings(shape):
                    coords = [((lon + 180) * 8, (90 - lat) * 8) for lon, lat in ring]
                    draw.polygon(coords, fill=int(shapefile.signed_area(ring) < 0))
        depths[np.asarray(mask)] = depth
    return depths


def rings(shape):
    ends = list(shape.parts) + [len(shape.points)]
    for start, end in zip(ends, ends[1:]):
        yield shape.points[start:end]


def smoothstep(start, end, value):
    t = np.clip((value - start) / (end - start), 0, 1)
    return t * t * (3 - 2 * t)


def relief(depth):
    # Smooth the chart steps across the date line, keeping the shelf legible.
    mode = ("nearest", "wrap")
    d = (0.64 * gaussian_filter(depth, 2.1, mode=mode)
         + 0.28 * gaussian_filter(depth, 8, mode=mode) + 0.08 * depth)
    d = np.clip(d / 6500, 0, 1)[:, :, None]
    basin = smoothstep(0.38, 0.94, d)
    offshore = np.array([0.081, 0.145, 0.916]) * (1 - basin) + np.array([0.031, 0.034, 0.635]) * basin
    shelf = 1 - smoothstep(0, 0.51, d)
    blue = offshore * (1 - shelf) + np.array([0.195, 0.415, 0.994]) * shelf
    lat = np.pi * (0.5 - (np.arange(HEIGHT) + 0.5) / HEIGHT)
    light = 0.91 + 0.12 * smoothstep(-0.2, 0.84, np.sin(lat))
    return np.clip(np.round(blue * light[:, None, None] * 255), 0, 255).astype(np.uint8)


if __name__ == "__main__":
    with zipfile.ZipFile(sys.argv[1]) as archive:
        rgb = relief(contours(archive))
    image = Image.fromarray(rgb).resize((1440, 720), Image.Resampling.BOX)
    image.save("public/textures/ocean-relief-1440.webp", quality=96, method=6)
