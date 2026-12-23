"""Bake the globe's single-channel detail atlas from NASA Blue Marble.

Usage: python3 scripts/build-terrain-detail.py Whole_world_-_land_and_oceans_12000.jpg
Same 24000x12000 public-domain dataset as build-world-landcover.py.
North up. Rows 0..2047 = world, 2048..3071 = western Europe.
"""
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

Image.MAX_IMAGE_PIXELS = None
WIDTH = 4096


def plate(source, bounds, height):
    west, south, east, north = bounds
    x, y = source.width / 360, source.height / 180
    box = ((west + 180) * x, (90 - north) * y, (east + 180) * x, (90 - south) * y)
    rgb = np.asarray(source.resize((WIDTH, height), Image.Resampling.BOX, box=box))
    r, g, b = [v.astype(np.float32) for v in rgb.transpose(2, 0, 1)]
    # High-pass luminance only. Keep the biome inks, remove the ocean from
    # the local average so the coastline never picks up a bright fringe.
    land = ((b < r * 1.6) | (b < g)).astype(np.float32)
    value = np.log1p(0.299 * r + 0.587 * g + 0.114 * b)
    mode = ('nearest', 'wrap' if west == -180 else 'nearest')
    def mean(sigma):
        return gaussian_filter(value * land, sigma, mode=mode) / np.maximum(
            gaussian_filter(land, sigma, mode=mode), 0.001)
    detail = (value - mean(3)) * 0.68 + (value - mean(13)) * 0.32
    return np.clip(128 + 116 * np.tanh(detail * 3.4) * land, 0, 255).astype(np.uint8)


with Image.open(sys.argv[1]) as source:
    world = plate(source, (-180, -90, 180, 90), 2048)
    europe = plate(source, (-20, 34, 28, 58), 1024)
    atlas = np.vstack((world, europe))
    Image.fromarray(atlas).save('public/textures/terrain-detail.webp', quality=64, method=6)
