#!/usr/bin/env python3
"""Generate a sharp WebP tile pyramid (256x256, L.CRS.Simple) for the real-world terrain."""
import math
import shutil
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "v3" / "terrain" / "real_world_terrain_v3.jpg"
OUT = ROOT / "assets" / "tiles_webp" / "real"
TILE_SIZE = 256
TARGET_W = 6144
TARGET_H = 3456
MAX_ZOOM = 5
BG_COLOR = (232, 217, 187, 0)  # transparent edge pad over silk backdrop


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True, exist_ok=True)

    im = Image.open(SRC).convert("RGBA")
    src_size = im.size
    if src_size != (TARGET_W, TARGET_H):
        im = im.resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)
        rgb = im.convert("RGB").filter(ImageFilter.UnsharpMask(radius=1.2, percent=65, threshold=2))
        im = rgb.convert("RGBA")

    total = 0
    for z in range(MAX_ZOOM + 1):
        scale = 1.0 / (2 ** (MAX_ZOOM - z))
        zw = max(1, math.ceil(TARGET_W * scale))
        zh = max(1, math.ceil(TARGET_H * scale))
        scaled = im if z == MAX_ZOOM else im.resize((zw, zh), Image.Resampling.LANCZOS)
        cols = math.ceil(zw / TILE_SIZE)
        rows = math.ceil(zh / TILE_SIZE)
        z_dir = OUT / str(z)
        z_dir.mkdir(parents=True, exist_ok=True)
        for tx in range(cols):
            x_dir = z_dir / str(tx)
            x_dir.mkdir(parents=True, exist_ok=True)
            for ty in range(rows):
                x0 = tx * TILE_SIZE
                y0 = ty * TILE_SIZE
                x1 = min(zw, x0 + TILE_SIZE)
                y1 = min(zh, y0 + TILE_SIZE)
                tile = Image.new("RGBA", (TILE_SIZE, TILE_SIZE), BG_COLOR)
                crop = scaled.crop((x0, y0, x1, y1))
                tile.paste(crop, (0, 0))
                tile.save(x_dir / f"{ty}.webp", format="WEBP", quality=88, method=4)
                total += 1
        print(f"z={z}: {cols}x{rows} tiles ({zw}x{zh}px)")

    print(f"WEBP TILE PYRAMID OK: {src_size} -> {TARGET_W}x{TARGET_H} | {total} tiles in {OUT}")


if __name__ == "__main__":
    main()
