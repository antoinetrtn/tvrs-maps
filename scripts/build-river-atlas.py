"""Bake Natural Earth 1:10m rivers (public domain) into sparse coverage tiles.
python3 scripts/build-river-atlas.py ne_10m_rivers_lake_centerlines.geojson
Source: https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
Source SHA-256: bb854a900ecbd3b408df46d5e16e3e0f974ba55993f9d8b5c26e855273c0905a
Longitude and latitude increase with texture coordinates, like the city atlas.
"""
import gzip
import json
import math
import sys
from pathlib import Path

import numpy as np

SIZE = 15  # texels per half degree
PITCH = SIZE + 2  # one shared border texel on all four sides
COLS = 112
index = np.zeros((360, 720, 2), dtype=np.uint8)
tiles = {}
y, x = np.mgrid[-1:SIZE + 1, -1:SIZE + 1] + 0.5


def tile_span(a, b):
    # Include the bank and the filtering gutter even on either side of a join.
    return range(int((min(a, b) - 4) // SIZE), int((max(a, b) + 4) // SIZE) + 1)


def stamp(path, rank):
    points = (np.array(path) + [180, 90]) * (2 * SIZE)
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        if ax == bx and ay == by:
            continue
        # A half-covered bank reads softer than a hard contour. Correct
        # horizontal foreshortening without overpainting polar tributaries.
        aspect = max(0.58, math.cos(math.radians(ay / (2 * SIZE) - 90)))
        dx, dy = (bx - ax) * aspect, by - ay
        size = 1.48 - rank * 0.069
        for row in tile_span(ay, by):
            for col in tile_span(ax, bx):
                u, v = (x + col * SIZE - ax) * aspect, y + row * SIZE - ay
                t = np.clip((u * dx + v * dy) / (dx * dx + dy * dy), 0, 1)
                r = np.hypot(u - t * dx, v - t * dy)
                ink = np.maximum(0, 1 - (r / size) ** 2) ** 1.8 * (1 - 0.038 * rank)
                if ink.any():
                    key = (row, col)
                    tiles[key] = np.maximum(tiles.get(key, 0), ink)


for feature in json.loads(Path(sys.argv[1]).read_text())['features']:
    props = feature['properties']
    rank = props['scalerank']
    # Include smaller tributaries on the detailed western Europe plate.
    west, south, east, north = feature.get('bbox', [180, 90, 180, 90])
    local = west < 28 and east > -20 and south < 58 and north > 34
    if props['featurecla'] == 'River' and (rank <= 7 or local):
        for path in feature['geometry']['coordinates']:
            if path:
                stamp(path, rank)

# Tile zero is the blank page for dry land. Quantize to 32 tones before gzip.
rows = len(tiles) // COLS + 1
atlas = np.zeros((rows * PITCH, COLS * PITCH), dtype=np.uint8)
for i, (key, ink) in enumerate(sorted(tiles.items()), 1):
    row, col = divmod(i, COLS)
    index[key] = [col, row]
    a, b = row * PITCH, col * PITCH
    atlas[a:a+PITCH, b:b+PITCH] = np.rint(ink * 31) * (255 / 31)

raw = index.tobytes() + atlas.tobytes()
packed = gzip.compress(raw, mtime=0)
print(len(tiles), atlas.shape, len(raw), len(packed))
Path("src/data/rivers.bin").write_bytes(packed)
