#!/usr/bin/env python3
"""Flood-fill white background removal & clean alpha feathering for architectural sprites.

Reads raw sprite images from assets/v3/sprites_raw/*.{png,jpg,jpeg,webp}
and writes crisp transparent RGBA PNGs to assets/v3/sprites/<name>.png.
"""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

RAW_DIR = Path(__file__).resolve().parent.parent / "assets/v3/sprites_raw"
OUT_DIR = Path(__file__).resolve().parent.parent / "assets/v3/sprites"


def is_bg_pixel(rgb: np.ndarray, hard_thresh: int = 232, chroma_thresh: int = 26) -> np.ndarray:
    mx = rgb.max(axis=2)
    mn = rgb.min(axis=2)
    lum = rgb.mean(axis=2)
    return (lum >= hard_thresh) & ((mx - mn) <= chroma_thresh)


def cutout_image(src: Path, dst: Path, max_dim: int = 384) -> dict:
    im = Image.open(src).convert("RGBA")
    arr = np.array(im, dtype=np.uint8)
    rgb = arr[:, :, :3].astype(np.int16)
    h, w = rgb.shape[:2]

    # Sample border brightness to adapt threshold slightly for off-white backgrounds
    border_pixels = np.concatenate([rgb[0, :], rgb[-1, :], rgb[:, 0], rgb[:, -1]], axis=0)
    bg_median = np.median(border_pixels, axis=0)
    dist_to_bg = np.sqrt(((rgb - bg_median) ** 2).sum(axis=2))
    candidate = (dist_to_bg <= 48) | is_bg_pixel(rgb, 228, 28)

    # Flood fill from all 4 borders through candidate pixels
    bg_mask = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if candidate[0, x] and not bg_mask[0, x]:
            bg_mask[0, x] = True
            q.append((0, x))
        if candidate[h - 1, x] and not bg_mask[h - 1, x]:
            bg_mask[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if candidate[y, 0] and not bg_mask[y, 0]:
            bg_mask[y, 0] = True
            q.append((y, 0))
        if candidate[y, w - 1] and not bg_mask[y, w - 1]:
            bg_mask[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg_mask[ny, nx] and candidate[ny, nx]:
                bg_mask[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(bg_mask, 0, 255).astype(np.float32)

    # Soften 1-2px edge halo where light pixels touch transparent background
    fg = ~bg_mask
    pad = np.pad(bg_mask, 1, constant_values=True)
    touches_bg = (
        pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
        | pad[:-2, :-2] | pad[:-2, 2:] | pad[2:, :-2] | pad[2:, 2:]
    )
    edge_light = fg & touches_bg & (dist_to_bg < 90)
    alpha[edge_light] = np.clip((dist_to_bg[edge_light] - 25.0) / 65.0 * 255.0, 0, 255)

    # Remove tiny isolated bright speckles inside soft halo
    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[:, :, :3] = arr[:, :, :3]
    out[:, :, 3] = np.clip(alpha, 0, 255).astype(np.uint8)

    # Crop tightly around non-transparent bounding box with 6px margin
    ys, xs = np.where(out[:, :, 3] > 20)
    if len(ys) == 0 or len(xs) == 0:
        raise ValueError(f"Empty foreground after cutout: {src}")
    y0 = max(0, int(ys.min()) - 6)
    y1 = min(h, int(ys.max()) + 7)
    x0 = max(0, int(xs.min()) - 6)
    x1 = min(w, int(xs.max()) + 7)
    cropped = Image.fromarray(out[y0:y1, x0:x1], mode="RGBA")

    # Resize to web-friendly sprite resolution preserving crispness
    cw, ch = cropped.size
    if max(cw, ch) > max_dim:
        scale = max_dim / max(cw, ch)
        cropped = cropped.resize((max(1, int(cw * scale)), max(1, int(ch * scale))), Image.Resampling.LANCZOS)

    dst.parent.mkdir(parents=True, exist_ok=True)
    cropped.save(dst, format="PNG", optimize=True)

    c_arr = np.array(cropped)
    trans_ratio = float((c_arr[:, :, 3] < 20).mean())
    return {
        "file": dst.name,
        "mode": cropped.mode,
        "size": cropped.size,
        "transparent_ratio": round(trans_ratio, 3),
    }


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    if not RAW_DIR.exists():
        print(f"No raw sprite dir yet: {RAW_DIR}")
        return
    files = sorted(
        p for p in RAW_DIR.iterdir()
        if p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}
    )
    print(f"Processing {len(files)} raw sprites...")
    ok = 0
    warn = 0
    for src in files:
        dst = OUT_DIR / f"{src.stem}.png"
        info = cutout_image(src, dst)
        ratio = info["transparent_ratio"]
        flag = "OK" if 0.12 <= ratio <= 0.88 else "WARN"
        if flag == "OK":
            ok += 1
        else:
            warn += 1
        print(f"  [{flag}] {info['file']:30s} {info['mode']} {info['size'][0]:3d}x{info['size'][1]:3d} trans={ratio:.1%}")
    print(f"Done: {ok} OK, {warn} WARN (total {len(files)})")


if __name__ == "__main__":
    main()
