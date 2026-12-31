#!/usr/bin/env python3
"""Slice full-bleed 16:9 Real-World Pure Terrain Map (`6144x3456`) into `web/tiles_real/{z}/{x}/{y}.jpg` (z=0..5)."""
import math
import shutil
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
TERRAIN_SRC = ROOT / "assets" / "v3" / "terrain" / "real_world_terrain_v3.jpg"
TILES_DIR = ROOT / "web" / "tiles_real"

CANVAS_W = 6144
CANVAS_H = 3456  # Exact 16:9 full-bleed real-world continent!
TILE_SIZE = 256
MAX_ZOOM = 5
PYRAMID_SPAN = TILE_SIZE * (2 ** MAX_ZOOM)  # 8192
BG_RGB = (27, 20, 13)


def main():
    if TILES_DIR.exists():
        shutil.rmtree(TILES_DIR)
    TILES_DIR.mkdir(parents=True, exist_ok=True)

    im = Image.open(TERRAIN_SRC).convert("RGB").resize((CANVAS_W, CANVAS_H), Image.Resampling.LANCZOS)
    total = 0
    for z in range(MAX_ZOOM + 1):
        z_dir = TILES_DIR / str(z)
        z_dir.mkdir(parents=True, exist_ok=True)
        scale = (2 ** z) * TILE_SIZE / float(PYRAMID_SPAN)
        sw = max(1, int(round(CANVAS_W * scale)))
        sh = max(1, int(round(CANVAS_H * scale)))
        scaled = im.resize((sw, sh), Image.Resampling.LANCZOS)
        for tx in range(math.ceil(sw / TILE_SIZE)):
            tx_dir = z_dir / str(tx)
            tx_dir.mkdir(parents=True, exist_ok=True)
            for ty in range(math.ceil(sh / TILE_SIZE)):
                tile = Image.new("RGB", (TILE_SIZE, TILE_SIZE), BG_RGB)
                part = scaled.crop((tx * TILE_SIZE, ty * TILE_SIZE, min((tx + 1) * TILE_SIZE, sw), min((ty + 1) * TILE_SIZE, sh)))
                tile.paste(part, (0, 0))
                tile.save(tx_dir / f"{ty}.jpg", format="JPEG", quality=87, optimize=True)
                total += 1
    print(f"Sliced {total} FULL-BLEED real-world tiles ({CANVAS_W}x{CANVAS_H}) into {TILES_DIR}")


if __name__ == "__main__":
    main()
