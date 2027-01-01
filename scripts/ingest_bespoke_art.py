#!/usr/bin/env python3
"""Auto-ingest newly generated zero-reuse bespoke artworks from `assets/v6_bespoke/raw/`.

Removes flat light backgrounds cleanly into soft-edged transparent RGBA sprites
(`assets/v6_bespoke/sprites/`), decontaminates white edge halos, dissolves hard
rectangular/oval diorama edges into a gentle Song-dynasty watercolor vignette,
and harmonizes whites slightly warmer to blend naturally with parchment terrain.
"""
import hashlib
import json
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets" / "v6_bespoke" / "raw"
OUT_DIR = ROOT / "assets" / "v6_bespoke" / "sprites"
QUEUE_PATH = ROOT / "data" / "bespoke_art_queue.json"

RAW_DIR.mkdir(parents=True, exist_ok=True)
OUT_DIR.mkdir(parents=True, exist_ok=True)


def _exterior_bg_mask(dist: np.ndarray, threshold: float = 42.0) -> np.ndarray:
    """BFS flood-fill from image borders to identify only exterior background pixels."""
    h, w = dist.shape
    is_cand = dist <= threshold
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if is_cand[0, x] and not visited[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_cand[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_cand[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_cand[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))
    return visited


def blend_fullbleed_watercolor(im: Image.Image, seed_str: str = "") -> tuple[Image.Image, bool]:
    """Dissolve hard oval/full-bleed landscape edges into an organic Song-dynasty
    watercolor fade harmonized with the parchment map base.

    Returns (processed_image, was_applied). Isolated building cutouts with
    outer-ring opaque coverage < 0.55 are returned unchanged.
    """
    rgba = im.convert("RGBA")
    arr = np.array(rgba).astype(np.float32)
    h, w = arr.shape[:2]
    alpha = arr[:, :, 3] / 255.0

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx - (w - 1) * 0.5) / max((w - 1) * 0.5, 1.0)
    ny = (yy - (h - 1) * 0.5) / max((h - 1) * 0.5, 1.0)
    r = np.sqrt(nx * nx + ny * ny)

    ring_mask = (r >= 0.72) & (r <= 0.86)
    ring_cov = float((alpha[ring_mask] > 0.5).mean()) if ring_mask.any() else 0.0
    if ring_cov < 0.55:
        return rgba, False

    # Deterministic organic angular harmonic noise seeded by filename
    digest = hashlib.md5((seed_str or "default").encode("utf-8")).digest()
    theta = np.arctan2(ny, nx)
    noise = np.zeros_like(r)
    weights = [0.024, 0.020, 0.015, 0.010, 0.006]
    for i, (k, amp) in enumerate(zip(range(2, 7), weights)):
        phi = (digest[i] / 255.0) * 2.0 * np.pi
        noise += amp * np.sin(k * theta + phi)
    r_org = r + noise

    r_inner = 0.44 if ring_cov >= 0.75 else 0.52
    r_outer = 0.94
    t = np.clip((r_outer - r_org) / max(r_outer - r_inner, 1e-4), 0.0, 1.0)
    fade = np.power(t * t * (3.0 - 2.0 * t), 1.35)

    new_alpha = alpha * fade
    alpha_img = Image.fromarray(np.clip(new_alpha * 255.0, 0, 255).astype(np.uint8), "L")
    blurred = np.array(alpha_img.filter(ImageFilter.GaussianBlur(radius=2.0))).astype(np.float32) / 255.0
    new_alpha = np.where(r <= 0.42, new_alpha, np.minimum(new_alpha, blurred))

    # Gentle outer-edge tint toward muted Song-dynasty parchment base (207, 194, 163)
    parchment = np.array([207.0, 194.0, 163.0], dtype=np.float32)
    edge_tint = np.clip((r_org - 0.46) / 0.48, 0.0, 1.0) * 0.28
    rgb = arr[:, :, :3]
    rgb = rgb * (1.0 - edge_tint[:, :, None]) + parchment[None, None, :] * edge_tint[:, :, None]

    arr[:, :, :3] = np.clip(rgb, 0.0, 255.0)
    arr[:, :, 3] = np.clip(new_alpha * 255.0, 0.0, 255.0)
    return Image.fromarray(arr.astype(np.uint8), "RGBA"), True


def cutout_ivory(src: Path, dst: Path):
    im = Image.open(src).convert("RGBA")
    arr = np.array(im).astype(np.float32)

    # Sample corner background color
    corners = np.vstack([arr[0, 0, :3], arr[0, -1, :3], arr[-1, 0, :3], arr[-1, -1, :3]])
    bg = corners.mean(axis=0)
    dist = np.linalg.norm(arr[:, :, :3] - bg[None, None, :], axis=2)

    # Exterior flood-fill preserves interior snow/white walls/roofs
    ext_bg = _exterior_bg_mask(dist, threshold=42.0)
    soft_alpha = np.clip((dist - 24.0) / 34.0, 0.0, 1.0)
    alpha = np.where(ext_bg, np.clip((dist - 36.0) / 22.0, 0.0, 0.35), np.maximum(soft_alpha, 0.92))
    alpha = np.where(ext_bg & (dist <= 32.0), 0.0, alpha)

    # White-halo decontamination on semi-transparent perimeter pixels
    a_safe = np.maximum(alpha, 0.25)[:, :, None]
    semi = (alpha > 0.05) & (alpha < 0.98)
    rgb = arr[:, :, :3].copy()
    decontam = np.clip((rgb - (1.0 - alpha[:, :, None]) * bg[None, None, :]) / a_safe, 0.0, 255.0)
    rgb = np.where(semi[:, :, None], decontam, rgb)

    # Gentle warm parchment color harmony (subtle tint on bright cool digital whites)
    rgb[:, :, 0] *= 1.000
    rgb[:, :, 1] *= 0.975
    rgb[:, :, 2] *= 0.915
    rgb = np.clip(rgb, 0.0, 255.0)

    arr[:, :, :3] = rgb
    arr[:, :, 3] = np.minimum(arr[:, :, 3], alpha * 255.0)
    out = Image.fromarray(arr.astype(np.uint8), "RGBA")
    bbox = out.getbbox()
    if bbox:
        out = out.crop(bbox)
    out.thumbnail((384, 384), Image.Resampling.LANCZOS)

    # Soft watercolor-vignette perimeter feather to dissolve hard diorama slabs
    oa = np.array(out).astype(np.float32)
    h, w = oa.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx - (w - 1) * 0.5) / max((w - 1) * 0.5, 1.0)
    ny = (yy - (h - 1) * 0.5) / max((h - 1) * 0.5, 1.0)
    r = np.sqrt(nx * nx + ny * ny)
    vignette = np.clip((1.02 - r) / (1.02 - 0.78), 0.0, 1.0)
    # Smoothstep curve for natural painterly falloff
    vignette = vignette * vignette * (3.0 - 2.0 * vignette)
    oa[:, :, 3] *= vignette

    alpha_img = Image.fromarray(np.clip(oa[:, :, 3], 0, 255).astype(np.uint8), "L")
    alpha_img = alpha_img.filter(ImageFilter.GaussianBlur(radius=1.4))
    oa[:, :, 3] = np.minimum(oa[:, :, 3], np.array(alpha_img).astype(np.float32))

    # Restore slightly stronger core opacity for sharp interior ink lines
    core = r <= 0.62
    oa[:, :, 3] = np.where(core, np.maximum(oa[:, :, 3], np.array(out)[:, :, 3].astype(np.float32)), oa[:, :, 3])

    final = Image.fromarray(np.clip(oa, 0, 255).astype(np.uint8), "RGBA")
    if dst.name.startswith("bespoke_poi_"):
        final, _ = blend_fullbleed_watercolor(final, dst.name)
    final.save(dst, optimize=True)


def main():
    q = json.loads(QUEUE_PATH.read_text(encoding="utf-8"))
    ingested = 0
    for item in q["items"]:
        if item["target_type"] not in ("poi_sprite", "small_world_landmark"):
            continue
        for ext in (".png", ".jpg", ".jpeg", ".webp"):
            cand = RAW_DIR / f"{item['id']}{ext}"
            if cand.exists():
                cutout_ivory(cand, ROOT / item["output_path"])
                item["status"] = "done"
                ingested += 1
                break
    q["summary"]["done"] = sum(1 for i in q["items"] if i["status"] in ("done", "done_master"))
    q["summary"]["queued"] = sum(1 for i in q["items"] if i["status"] == "queued")
    QUEUE_PATH.write_text(json.dumps(q, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"INGEST OK: {ingested} bespoke sprites feathered & saved | total unique ready: {q['summary']['done']}/{q['summary']['total']}")


if __name__ == "__main__":
    main()
