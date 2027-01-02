#!/usr/bin/env python3
"""Generate 256px WebP map-marker companions for v6_bespoke sprites & portals (originals untouched)."""
from __future__ import annotations
import concurrent.futures
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAIRS = [
    (ROOT / "assets/v6_bespoke/sprites", ROOT / "assets/v6_bespoke/sprites_webp", 256),
    (ROOT / "assets/v6_bespoke/portals", ROOT / "assets/v6_bespoke/portals_webp", 256),
]

def convert_one(args):
    src, dst, width = args
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.is_file() and dst.stat().st_mtime >= src.stat().st_mtime:
        return src.stat().st_size, dst.stat().st_size
    subprocess.run(
        ["cwebp", "-quiet", "-q", "85", "-m", "6", "-resize", str(width), "0", str(src), "-o", str(dst)],
        check=True,
    )
    return src.stat().st_size, dst.stat().st_size

def main() -> int:
    jobs = []
    for sdir, ddir, width in PAIRS:
        if not sdir.is_dir():
            continue
        for src in sorted(sdir.glob("*.png")):
            jobs.append((src, ddir / (src.stem + ".webp"), width))
    orig_total = 0
    webp_total = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        for o, w in ex.map(convert_one, jobs):
            orig_total += o
            webp_total += w
    print(f"SPRITES WEBP OK: {len(jobs)} files | {orig_total/1024/1024:.2f} MB PNG -> {webp_total/1024/1024:.2f} MB WebP ({orig_total/max(webp_total,1):.1f}x smaller)")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
