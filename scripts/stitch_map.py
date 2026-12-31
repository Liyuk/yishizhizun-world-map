#!/usr/bin/env python3
"""Stitch 《一世之尊》 v3.0 PURE TERRAIN World Map (33 clickable zones: 11 real-world + 2 upper/lower + 4 hubs + 16 small worlds).

CRITICAL v3.0 DESIGN:
- Base map & XYZ tiles are **PURE TERRAIN ONLY** (real_world_terrain_v3.jpg, NO buildings/cities baked in!).
- All cities, sects, clans, ruins, routes & L2 buildings render as LIVE interactive transparent RGBA layers in Leaflet.
- 16 canon small worlds arranged symmetrically: 8 left + 8 right, zero overlap.
"""
import json
import math
import os
import shutil
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
INDEX_PATH = ROOT / "data" / "world_index.json"
REGIONS_DIR = ROOT / "assets" / "regions"
TERRAIN_V3 = ROOT / "assets" / "v3" / "terrain" / "real_world_terrain_v3.jpg"
STITCHED_DIR = ROOT / "assets" / "stitched"
TILES_DIR = ROOT / "web" / "tiles"
LAYOUT_OUT = ROOT / "data" / "map_layout.json"

CANVAS_W = 6144
CANVAS_H = 4608
TILE_SIZE = 256
MAX_ZOOM = 5
PYRAMID_SPAN = TILE_SIZE * (2 ** MAX_ZOOM)  # 8192

CONTINENT_BOX = [992, 960, 4160, 2340]  # Exact 16:9 ratio
LI_PER_PX = 3.0

BASE_RGB = np.array([232.0, 217.0, 189.0], dtype=np.float32)
INK_DARK = (58, 40, 24)
INK_SOFT = (102, 74, 46)
CINNABAR = (168, 46, 36)
GOLD_INK = (168, 128, 56)


def make_parchment_canvas(w: int, h: int) -> Image.Image:
    rng = np.random.default_rng(42)
    low = rng.normal(0, 1, (h // 64, w // 64)).astype(np.float32)
    low_img = Image.fromarray(np.clip((low * 26 + 128), 0, 255).astype(np.uint8)).resize((w, h), Image.Resampling.BICUBIC)
    mid = rng.normal(0, 1, (h // 16, w // 16)).astype(np.float32)
    mid_img = Image.fromarray(np.clip((mid * 16 + 128), 0, 255).astype(np.uint8)).resize((w, h), Image.Resampling.BICUBIC)
    fine = rng.normal(0, 3.8, (h, w, 1)).astype(np.float32)

    arr = (
        BASE_RGB[None, None, :]
        + (np.asarray(low_img, dtype=np.float32) - 128.0)[:, :, None] * 0.42
        + (np.asarray(mid_img, dtype=np.float32) - 128.0)[:, :, None] * 0.22
        + fine
    )
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx / w - 0.5) * 2.0
    ny = (yy / h - 0.5) * 2.0
    dist = np.sqrt(nx * nx * 0.9 + ny * ny * 1.1)
    vignette = np.clip((dist - 0.66) / 0.85, 0.0, 1.0) ** 1.6
    arr -= vignette[:, :, None] * np.array([26.0, 30.0, 34.0], dtype=np.float32)
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")


def harmonize_to_parchment(img: Image.Image, strength: float = 0.55) -> Image.Image:
    arr = np.asarray(img.convert("RGB"), dtype=np.float32)
    h, w, _ = arr.shape
    mask = np.zeros((h, w), dtype=bool)
    bx, by = max(4, w // 12), max(4, h // 12)
    mask[:by, :] = True
    mask[-by:, :] = True
    mask[:, :bx] = True
    mask[:, -bx:] = True
    border = arr[mask]
    lum = border @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    bright = border[lum >= np.percentile(lum, 55)]
    tile_bg = np.median(bright, axis=0) if len(bright) > 50 else np.median(border, axis=0)
    ratio = np.clip(BASE_RGB / np.maximum(tile_bg, 120.0), 0.86, 1.16)
    ratio = (1.0 - strength) + strength * ratio
    arr = np.clip(arr * ratio[None, None, :], 0, 255).astype(np.uint8)
    return Image.fromarray(arr, mode="RGB")


def make_feather_mask(w: int, h: int, shape: str = "rounded", feather: float = 0.14) -> Image.Image:
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx / max(1, w - 1) - 0.5) * 2.0
    ny = (yy / max(1, h - 1) - 0.5) * 2.0
    if shape == "circle":
        r = np.sqrt(nx * nx + ny * ny)
    elif shape == "rect_feather":
        fx = np.clip((1.0 - np.abs(nx)) / max(feather, 1e-3), 0.0, 1.0)
        fy = np.clip((1.0 - np.abs(ny)) / max(feather * 1.4, 1e-3), 0.0, 1.0)
        alpha = fx * fy
        alpha = alpha * alpha * (3.0 - 2.0 * alpha)
        return Image.fromarray((alpha * 255).astype(np.uint8), mode="L").filter(ImageFilter.GaussianBlur(radius=14))
    else:
        p = 3.6
        r = (np.abs(nx) ** p + np.abs(ny) ** p) ** (1.0 / p)
    alpha = 1.0 - np.clip((r - (1.0 - feather)) / max(feather, 1e-3), 0.0, 1.0)
    alpha = alpha * alpha * (3.0 - 2.0 * alpha)
    return Image.fromarray((alpha * 255).astype(np.uint8), mode="L").filter(ImageFilter.GaussianBlur(radius=max(2, min(w, h) // 48)))


def draw_compass_rose(draw: ImageDraw.ImageDraw, cx: int, cy: int, r: int):
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), outline=INK_SOFT, width=3)
    draw.ellipse((cx - int(r * 0.88), cy - int(r * 0.88), cx + int(r * 0.88), cy + int(r * 0.88)), outline=INK_SOFT, width=1)
    for angle_deg, color, length in [(-90, CINNABAR, r * 0.96), (0, INK_DARK, r * 0.86), (90, INK_DARK, r * 0.86), (180, INK_DARK, r * 0.86)]:
        ang = math.radians(angle_deg)
        tip = (cx + math.cos(ang) * length, cy + math.sin(ang) * length)
        left = (cx + math.cos(ang - math.pi / 2) * r * 0.14, cy + math.sin(ang - math.pi / 2) * r * 0.14)
        right = (cx + math.cos(ang + math.pi / 2) * r * 0.14, cy + math.sin(ang + math.pi / 2) * r * 0.14)
        draw.polygon([tip, left, (cx, cy)], fill=color)
        draw.polygon([tip, right, (cx, cy)], fill=(222, 204, 170), outline=INK_DARK)
    draw.ellipse((cx - 8, cy - 8, cx + 8, cy + 8), fill=CINNABAR, outline=INK_DARK, width=2)


def find_zone_image(region: dict) -> Path | None:
    ov = region.get("image_file_override")
    if ov:
        if ov.startswith("../"):
            p = ROOT / "web" / ov
        else:
            p = REGIONS_DIR / ov
        if p.exists() and p.stat().st_size > 1000:
            return p
    rid = region["id"]
    for ext in (".jpg", ".png", ".jpeg", ".webp"):
        p = REGIONS_DIR / f"{rid}{ext}"
        if p.exists():
            return p
    return None


def main():
    STITCHED_DIR.mkdir(parents=True, exist_ok=True)
    if TILES_DIR.exists():
        shutil.rmtree(TILES_DIR)
    TILES_DIR.mkdir(parents=True, exist_ok=True)

    world = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
    regions = world["regions"]

    canvas = make_parchment_canvas(CANVAS_W, CANVAS_H)
    draw = ImageDraw.Draw(canvas, "RGBA")

    # Outer double-rule Song-dynasty frame
    draw.rectangle((36, 36, CANVAS_W - 36, CANVAS_H - 36), outline=INK_DARK, width=6)
    draw.rectangle((54, 54, CANVAS_W - 54, CANVAS_H - 54), outline=INK_SOFT, width=2)

    # Subtle cosmic rings framing the 16 small worlds
    ccx, ccy = CANVAS_W // 2, int(CANVAS_H * 0.46)
    for rx, ry, alpha in [(2260, 1620, 44), (2420, 1780, 30)]:
        draw.ellipse((ccx - rx, ccy - ry, ccx + rx, ccy + ry), outline=(112, 82, 50, alpha), width=2)

    # Paste PURE TERRAIN continuous Eastern Xianxia continent (ZERO buildings baked in!)
    cx0, cy0, cw, ch = CONTINENT_BOX
    unified_img = Image.open(TERRAIN_V3).convert("RGB")
    unified_img = harmonize_to_parchment(unified_img, strength=0.32)
    unified_img = unified_img.resize((cw, ch), Image.Resampling.LANCZOS)
    canvas.paste(unified_img, (cx0, cy0), make_feather_mask(cw, ch, shape="rect_feather", feather=0.06))
    draw.rounded_rectangle((cx0 - 6, cy0 - 6, cx0 + cw + 6, cy0 + ch + 6), radius=24, outline=(120, 90, 56, 130), width=2)

    # Place outer realms & all 16 small-world medallions (8 left + 8 right)
    layout_records = []
    missing_images = []
    for r in regions:
        rid = r["id"]
        layer = r["layer"]
        img_path = find_zone_image(r)
        if img_path is None:
            missing_images.append(rid)
            continue

        poly_px = None
        if r.get("zone_polygon"):
            poly_px = [[round(cx0 + cw * u), round(cy0 + ch * v)] for u, v in r["zone_polygon"]]
            xs = [p[0] for p in poly_px]
            ys = [p[1] for p in poly_px]
            box = [min(xs), min(ys), max(1, max(xs) - min(xs)), max(1, max(ys) - min(ys))]
        else:
            box = r["box"]

        x, y, w, h = box

        if layer != "real_world":
            tile = Image.open(img_path).convert("RGB")
            tile = harmonize_to_parchment(tile, strength=0.58)
            src_ratio = tile.width / tile.height
            dst_ratio = w / h
            if src_ratio > dst_ratio:
                nw = int(tile.height * dst_ratio)
                tile = tile.crop(((tile.width - nw) // 2, 0, (tile.width + nw) // 2, tile.height))
            else:
                nh = int(tile.width / dst_ratio)
                tile = tile.crop((0, (tile.height - nh) // 2, tile.width, (tile.height + nh) // 2))

            if layer in ("upper_realm", "lower_realm"):
                tile = tile.resize((w, h), Image.Resampling.LANCZOS)
                canvas.paste(tile, (x, y), make_feather_mask(w, h, shape="rounded", feather=0.22))
                outline_col = GOLD_INK if layer == "upper_realm" else (112, 42, 36)
                draw.rounded_rectangle((x - 8, y - 8, x + w + 8, y + h + 8), radius=44, outline=outline_col, width=3)
            else:
                size = min(w, h)
                mx = x + (w - size) // 2
                my = y + (h - size) // 2
                tile_sq = tile.resize((size, size), Image.Resampling.LANCZOS)
                draw.ellipse(
                    (mx - 10, my - 10, mx + size + 10, my + size + 10),
                    fill=(228, 212, 180, 215),
                    outline=INK_DARK if layer == "multiverse" else INK_SOFT,
                    width=4 if layer == "multiverse" else 3,
                )
                canvas.paste(tile_sq, (mx, my), make_feather_mask(size, size, shape="circle", feather=0.14))
                inner_col = CINNABAR if layer == "small_world" else GOLD_INK
                draw.ellipse((mx - 4, my - 4, mx + size + 4, my + size + 4), outline=inner_col, width=2)

        rel_img = os.path.relpath(img_path, ROOT / "web").replace("\\", "/")
        layout_records.append({
            "id": rid,
            "name": r["name"],
            "short_name": r.get("short_name", r["name"]),
            "layer": layer,
            "image_file": rel_img,
            "px": [x, y, w, h],
            "center_px": [x + w // 2, y + h // 2],
            "polygon_px": poly_px,
            "norm": [round(x / CANVAS_W, 5), round(y / CANVAS_H, 5), round(w / CANVAS_W, 5), round(h / CANVAS_H, 5)],
            "center_norm": [round((x + w / 2) / CANVAS_W, 5), round((y + h / 2) / CANVAS_H, 5)],
        })

    draw_compass_rose(draw, 1140, 3440, 72)

    raw_path = STITCHED_DIR / "world_map_v3_terrain.png"
    canvas.save(raw_path, format="PNG", optimize=True)
    print(f"Saved PURE TERRAIN stitched map: {raw_path}")

    overview = canvas.resize((2560, 1920), Image.Resampling.LANCZOS)
    overview.save(STITCHED_DIR / "world_map_overview.jpg", format="JPEG", quality=88, optimize=True)

    tile_count = 0
    for z in range(MAX_ZOOM + 1):
        z_dir = TILES_DIR / str(z)
        z_dir.mkdir(parents=True, exist_ok=True)
        scale = (2 ** z) * TILE_SIZE / float(PYRAMID_SPAN)
        scaled_w, scaled_h = max(1, int(round(CANVAS_W * scale))), max(1, int(round(CANVAS_H * scale)))
        scaled_img = canvas.resize((scaled_w, scaled_h), Image.Resampling.LANCZOS)
        for tx in range(math.ceil(scaled_w / TILE_SIZE)):
            tx_dir = z_dir / str(tx)
            tx_dir.mkdir(parents=True, exist_ok=True)
            for ty in range(math.ceil(scaled_h / TILE_SIZE)):
                tile_img = Image.new("RGB", (TILE_SIZE, TILE_SIZE), tuple(BASE_RGB.astype(int).tolist()))
                part = scaled_img.crop((tx * TILE_SIZE, ty * TILE_SIZE, min((tx + 1) * TILE_SIZE, scaled_w), min((ty + 1) * TILE_SIZE, scaled_h)))
                tile_img.paste(part, (0, 0))
                tile_img.save(tx_dir / f"{ty}.jpg", format="JPEG", quality=86, optimize=True)
                tile_count += 1
    print(f"Generated {tile_count} PURE TERRAIN Leaflet XYZ tiles across z=0..{MAX_ZOOM}")

    layout_data = {
        "version": "3.0",
        "canvas_width": CANVAS_W,
        "canvas_height": CANVAS_H,
        "tile_size": TILE_SIZE,
        "max_zoom": MAX_ZOOM,
        "pyramid_span": PYRAMID_SPAN,
        "li_per_px": LI_PER_PX,
        "unified_continent_box": CONTINENT_BOX,
        "overview_image": "../assets/stitched/world_map_overview.jpg",
        "regions": layout_records,
        "missing_images": missing_images,
    }
    LAYOUT_OUT.write_text(json.dumps(layout_data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved layout manifest: {LAYOUT_OUT} ({len(layout_records)} zones placed, {len(missing_images)} missing)")


if __name__ == "__main__":
    main()
