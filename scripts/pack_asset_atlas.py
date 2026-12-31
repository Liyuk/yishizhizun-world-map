#!/usr/bin/env python3
"""M2 Asset Factory: Generate multi-state variants (normal/damaged/sealed), 3-tier LODs, and packed Texture Atlas.

Outputs:
- assets/v4/variants/normal|damaged|sealed/<sprite>.png
- assets/v4/variants/lod/lod0|lod1|lod2/<sprite>.png
- assets/v4/atlas/world_sprites_atlas.png
- assets/v4/atlas/world_sprites_atlas.json (Unity/Godot compatible UV atlas)
"""
import json
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SPRITES_DIR = ROOT / "assets" / "v3" / "sprites"
VARIANTS_DIR = ROOT / "assets" / "v4" / "variants"
ATLAS_DIR = ROOT / "assets" / "v4" / "atlas"

LOD_SIZES = {"lod0": 48, "lod1": 96, "lod2": 192}


def make_damaged_variant(im: Image.Image) -> Image.Image:
    """Scorched battle-damaged ink variant for war/fall era states."""
    rgba = im.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    rgb = arr[:, :, :3]
    alpha = arr[:, :, 3]
    # Desaturate + darken + subtle ember crimson-charcoal shift
    lum = (rgb[:, :, 0] * 0.299 + rgb[:, :, 1] * 0.587 + rgb[:, :, 2] * 0.114)[:, :, None]
    out_rgb = lum * 0.62 + rgb * 0.16
    out_rgb[:, :, 0] = np.clip(out_rgb[:, :, 0] * 1.12 + 12, 0, 255)
    out_rgb[:, :, 1] = np.clip(out_rgb[:, :, 1] * 0.80, 0, 255)
    out_rgb[:, :, 2] = np.clip(out_rgb[:, :, 2] * 0.72, 0, 255)
    out = np.dstack([out_rgb, alpha]).astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")


def make_sealed_variant(im: Image.Image) -> Image.Image:
    """Golden-jade mystic seal variant for sealed/isolated realms."""
    rgba = im.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    rgb = arr[:, :, :3]
    alpha = arr[:, :, 3]
    lum = (rgb[:, :, 0] * 0.299 + rgb[:, :, 1] * 0.587 + rgb[:, :, 2] * 0.114)[:, :, None]
    out_rgb = lum * 0.35 + rgb * 0.45
    out_rgb[:, :, 0] = np.clip(out_rgb[:, :, 0] * 1.05 + 26, 0, 255)
    out_rgb[:, :, 1] = np.clip(out_rgb[:, :, 1] * 1.08 + 18, 0, 255)
    out_rgb[:, :, 2] = np.clip(out_rgb[:, :, 2] * 0.86, 0, 255)
    out = np.dstack([out_rgb, alpha * 0.88]).astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")


def resize_fit(im: Image.Image, max_dim: int) -> Image.Image:
    w, h = im.size
    scale = max_dim / float(max(w, h))
    return im.resize((max(1, int(round(w * scale))), max(1, int(round(h * scale)))), Image.Resampling.LANCZOS)


def main():
    ATLAS_DIR.mkdir(parents=True, exist_ok=True)
    for st in ("normal", "damaged", "sealed"):
        (VARIANTS_DIR / st).mkdir(parents=True, exist_ok=True)
    for lod in LOD_SIZES:
        (VARIANTS_DIR / "lod" / lod).mkdir(parents=True, exist_ok=True)

    sprites = sorted(SPRITES_DIR.glob("*.png"))
    if not sprites:
        print("No sprites found!")
        return

    # 1. Generate state variants & 3-tier LODs
    variant_count = 0
    lod_count = 0
    atlas_items = []
    for sp in sprites:
        stem = sp.stem
        im = Image.open(sp).convert("RGBA")
        # normal / damaged / sealed
        norm = im
        dmg = make_damaged_variant(im)
        seal = make_sealed_variant(im)
        norm.save(VARIANTS_DIR / "normal" / f"{stem}.png", optimize=True)
        dmg.save(VARIANTS_DIR / "damaged" / f"{stem}.png", optimize=True)
        seal.save(VARIANTS_DIR / "sealed" / f"{stem}.png", optimize=True)
        variant_count += 3
        for lod_name, dim in LOD_SIZES.items():
            resize_fit(norm, dim).save(VARIANTS_DIR / "lod" / lod_name / f"{stem}.png", optimize=True)
            lod_count += 1
        atlas_items.append((stem, resize_fit(norm, 192)))

    # 2. Pack into a clean grid Texture Atlas (204x204 cells with 6px padding)
    cell = 204
    cols = math.ceil(math.sqrt(len(atlas_items)))
    rows = math.ceil(len(atlas_items) / cols)
    atlas_w = cols * cell
    atlas_h = rows * cell
    atlas = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
    frames = {}
    for idx, (stem, sim) in enumerate(atlas_items):
        r, c = divmod(idx, cols)
        ox = c * cell + (cell - sim.width) // 2
        oy = r * cell + (cell - sim.height) // 2
        atlas.paste(sim, (ox, oy), sim)
        frames[stem] = {
            "x": ox, "y": oy, "w": sim.width, "h": sim.height,
            "u0": round(ox / atlas_w, 5), "v0": round(oy / atlas_h, 5),
            "u1": round((ox + sim.width) / atlas_w, 5), "v1": round((oy + sim.height) / atlas_h, 5),
            "anchor": [0.5, 0.72],
        }

    atlas_png = ATLAS_DIR / "world_sprites_atlas.png"
    atlas_json = ATLAS_DIR / "world_sprites_atlas.json"
    atlas.save(atlas_png, optimize=True)
    atlas_json.write_text(json.dumps({
        "schema_version": "4.0",
        "atlas_image": atlas_png.name,
        "width": atlas_w,
        "height": atlas_h,
        "sprite_count": len(frames),
        "frames": frames,
    }, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"M2 Asset Factory OK: {len(sprites)} masters | {variant_count} state variants | {lod_count} LOD mipmaps | atlas {atlas_w}x{atlas_h} ({atlas_png.stat().st_size//1024}KB)")


if __name__ == "__main__":
    main()
