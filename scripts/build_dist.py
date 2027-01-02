#!/usr/bin/env python3
"""Build a lean, GitHub-Pages-safe dist/ directory using Python stdlib only."""
from __future__ import annotations

import pathlib
from html import escape as html_escape
import re
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB_DIR = ROOT / "web"
ASSETS_DIR = ROOT / "assets"
DIST_DIR = ROOT / "dist"

WEB_FILES = [
    "index.html",
    "wiki.html",
    "app.js",
    "wiki.js",
    "atlas_bgm.js",
    "feedback.js",
    "style.css",
    "wiki.css",
    "data.js",
    "atlas_index.js",
    "codex_data.js",
    "wiki_data.js",
    "wiki_index.js",
    "atlas_fonts.css",
    "features_data.js",
    "arena.js",
    "asset_manifest.json",
]
TEXT_EXTS = {".html", ".js", ".css", ".json"}
REF_PATTERN = re.compile(r"\.\./assets/[A-Za-z0-9_./\-]+")
DATA_REF_PATTERN = re.compile(r"\.\./data/[A-Za-z0-9_./\-]+\.json")
CACHE_BUST_FILES = {"index.html", "wiki.html", "app.js", "wiki.js"}
CACHE_BUST_RE = re.compile(r"\?v=\d+")
JS_VER_CONST_RE = re.compile(r'const (ASSET_VER|CODEX_ICON_VER) = "[^"]+";')


def get_build_ver() -> str:
    try:
        out = subprocess.check_output(
            ["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, text=True, stderr=subprocess.DEVNULL
        ).strip()
        if out:
            return out
    except Exception:
        pass
    return "v826"


def copy_file(src: pathlib.Path, dst: pathlib.Path) -> int:
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)
    return dst.stat().st_size


def copy_tree(src_dir: pathlib.Path, dst_dir: pathlib.Path) -> tuple[int, int]:
    count = 0
    total = 0
    if not src_dir.exists():
        return count, total
    for f in src_dir.rglob("*"):
        if f.is_file():
            rel = f.relative_to(src_dir)
            total += copy_file(f, dst_dir / rel)
            count += 1
    return count, total


def main() -> int:
    if DIST_DIR.exists():
        shutil.rmtree(DIST_DIR)
    DIST_DIR.mkdir(parents=True, exist_ok=True)

    file_count = 0
    total_bytes = 0

    # 1. Copy runtime web/ files into dist/
    for name in WEB_FILES:
        src = WEB_DIR / name
        if not src.is_file():
            print(f"[ERROR] Missing required web file: {src}", file=sys.stderr)
            return 1
        total_bytes += copy_file(src, DIST_DIR / name)
        file_count += 1

    # Copy vendor/
    c, b = copy_tree(WEB_DIR / "vendor", DIST_DIR / "vendor")
    file_count += c
    total_bytes += b

    # Copy engine/ (zero-build generic engine core)
    c, b = copy_tree(ROOT / "engine", DIST_DIR / "engine")
    file_count += c
    total_bytes += b

    # 2. Collect all ../assets/... references from runtime web files
    direct_refs: set[str] = set()
    for name in WEB_FILES:
        txt = (WEB_DIR / name).read_text(encoding="utf-8", errors="ignore")
        for m in REF_PATTERN.findall(txt):
            # Strip trailing slash directory prefixes
            if not m.endswith("/"):
                direct_refs.add(m[len("../assets/"):])

    copied_rel: set[str] = set()
    missing: list[str] = []
    assets_root = ASSETS_DIR.resolve()

    for rel in sorted(direct_refs):
        src = (ASSETS_DIR / rel).resolve()
        if not src.is_relative_to(assets_root):
            print(f"[ERROR] Asset reference escapes assets/: {rel}", file=sys.stderr)
            return 1
        if src.is_file():
            total_bytes += copy_file(src, DIST_DIR / "assets" / rel)
            copied_rel.add(rel)
            file_count += 1
        elif not src.exists():
            missing.append(rel)

    # 3. Copy dynamic asset trees (Small World backgrounds, WebP tiles, era variants, OG cover)
    extra_dirs = [
        "regions",
        "tiles_webp/real",
        "v4/variants/damaged",
        "v4/variants/sealed",
        "v6_bespoke/portraits",
        "v6_bespoke/sprites_webp",
        "v6_bespoke/portals_webp",
        "v6_bespoke/codex",
    ]
    for sub in extra_dirs:
        src_dir = ASSETS_DIR / sub
        if not src_dir.exists():
            continue
        for f in src_dir.rglob("*"):
            if f.is_file():
                rel = str(f.relative_to(ASSETS_DIR)).replace("\\", "/")
                if rel not in copied_rel:
                    total_bytes += copy_file(f, DIST_DIR / "assets" / rel)
                    copied_rel.add(rel)
                    file_count += 1

    og_cover = ASSETS_DIR / "og_cover.jpg"
    if og_cover.is_file() and "og_cover.jpg" not in copied_rel:
        total_bytes += copy_file(og_cover, DIST_DIR / "assets" / "og_cover.jpg")
        copied_rel.add("og_cover.jpg")
        file_count += 1

    # 3b. Game runtime (web/game.html + web/game/) and game-only data/assets.
    #     游戏版专属扩展：data/game_*.json 与 assets/game/（如反派 L2 内城）随游戏一起打包。
    game_html = WEB_DIR / "game.html"
    if game_html.is_file():
        total_bytes += copy_file(game_html, DIST_DIR / "game.html")
        file_count += 1
        c, b = copy_tree(WEB_DIR / "game", DIST_DIR / "game")
        file_count += c
        total_bytes += b

        game_texts = [game_html] + [f for f in (WEB_DIR / "game").rglob("*") if f.is_file()]
        game_asset_refs: set[str] = set()
        game_data_refs: set[str] = set()
        for f in game_texts:
            if f.suffix.lower() not in TEXT_EXTS:
                continue
            txt = f.read_text(encoding="utf-8", errors="ignore")
            for m in REF_PATTERN.findall(txt):
                if not m.endswith("/") and "." in pathlib.PurePosixPath(m).name:
                    game_asset_refs.add(m[len("../assets/"):])
            for m in DATA_REF_PATTERN.findall(txt):
                game_data_refs.add(m[len("../data/"):])
        # data/game_*.json 全部打包，并顺带收集其中引用的资产（如游戏专属内城底图）
        for f in sorted((ROOT / "data").glob("game_*.json")):
            game_data_refs.add(f.name)
        for name in sorted(game_data_refs):
            src = ROOT / "data" / name
            if not src.is_file():
                missing.append("data/" + name)
                continue
            total_bytes += copy_file(src, DIST_DIR / "data" / name)
            file_count += 1
            for m in REF_PATTERN.findall(src.read_text(encoding="utf-8", errors="ignore")):
                if not m.endswith("/"):
                    game_asset_refs.add(m[len("../assets/"):])
        for rel in sorted(game_asset_refs):
            if rel in copied_rel:
                continue
            src = (ASSETS_DIR / rel).resolve()
            if not src.is_relative_to(assets_root):
                print(f"[ERROR] Asset reference escapes assets/: {rel}", file=sys.stderr)
                return 1
            if src.is_file():
                total_bytes += copy_file(src, DIST_DIR / "assets" / rel)
                copied_rel.add(rel)
                file_count += 1
            elif not src.exists():
                missing.append(rel)
        for sub in ("game", "game_ui", "audio", "fonts", "ui"):
            src_dir = ASSETS_DIR / sub
            if not src_dir.exists():
                continue
            for f in src_dir.rglob("*"):
                if f.is_file():
                    rel = str(f.relative_to(ASSETS_DIR)).replace("\\", "/")
                    if rel not in copied_rel:
                        total_bytes += copy_file(f, DIST_DIR / "assets" / rel)
                        copied_rel.add(rel)
                        file_count += 1

        # Verify every HD mapping ships with its high-resolution asset.
        hd_manifest = ROOT / "data" / "game_hd_assets.json"
        if hd_manifest.is_file():
            import json
            for original, hd_ref in json.loads(hd_manifest.read_text(encoding="utf-8")).items():
                for ref in (original, hd_ref):
                    if not isinstance(ref, str) or not ref.startswith("assets/"):
                        missing.append(str(ref))
                        continue
                    rel = ref[len("assets/"):]
                    hd_src = (ASSETS_DIR / rel).resolve()
                    if not hd_src.is_relative_to(assets_root):
                        print(f"[ERROR] HD asset reference escapes assets/: {ref}", file=sys.stderr)
                        return 1
                    if not hd_src.is_file():
                        missing.append(ref)
                    elif not (DIST_DIR / ref).is_file():
                        total_bytes += copy_file(hd_src, DIST_DIR / ref)
                        copied_rel.add(rel)
                        file_count += 1

    # 4. Rewrite ../assets/ -> ./assets/ in all dist text files & unify ?v= cache-buster
    build_ver = get_build_ver()
    leftover = []
    for f in sorted(DIST_DIR.rglob("*")):
        if f.is_file() and f.suffix.lower() in TEXT_EXTS:
            txt = f.read_text(encoding="utf-8")
            updated = txt.replace("../assets/", "./assets/").replace("../engine/", "./engine/").replace("../data/", "./data/")
            if f in (DIST_DIR / "index.html", DIST_DIR / "wiki.html", DIST_DIR / "game.html"):
                meta = f'<meta name="yszz-version" content="{html_escape(build_ver, quote=True)}" />'
                existing = re.compile(r'<meta\s+name="yszz-version"[^>]*>')
                if existing.search(updated):
                    updated = existing.sub(lambda _: meta, updated, count=1)
                else:
                    updated = re.sub(r"(<head[^>]*>)", lambda m: m.group(1) + "\n  " + meta, updated, count=1)
            if f == DIST_DIR / "game.html":
                updated = re.sub(r"(feedback\.js)" + CACHE_BUST_RE.pattern, lambda m: m.group(1) + f"?v={build_ver}", updated)
            if f.name in CACHE_BUST_FILES:
                updated = CACHE_BUST_RE.sub(f"?v={build_ver}", updated)
                updated = JS_VER_CONST_RE.sub(rf'const \1 = "{build_ver}";', updated)
            if updated != txt:
                f.write_text(updated, encoding="utf-8")
            if "../assets/" in updated:
                leftover.append(str(f.relative_to(DIST_DIR)))

    # 4b. Ship license & third-party notices alongside the static build
    for notice_name in ("NOTICE", "LICENSE"):
        notice_src = ROOT / notice_name
        if notice_src.is_file():
            total_bytes += copy_file(notice_src, DIST_DIR / notice_name)
            file_count += 1

    # 5. Disable Jekyll on GitHub Pages
    (DIST_DIR / ".nojekyll").write_text("", encoding="utf-8")
    file_count += 1

    print(f"dist/ build OK: {file_count} files | {total_bytes / (1024 * 1024):.2f} MB | ver={build_ver}")
    print(f"Copied assets: {len(copied_rel)} files | Missing direct refs: {len(missing)}")
    if missing:
        print(f"[ERROR] Missing {len(missing)} direct asset ref(s): {missing[:10]}", file=sys.stderr)
        return 1
    if leftover:
        print(f"[ERROR] Leftover ../assets/ in: {leftover}", file=sys.stderr)
        return 1
    print("Path check OK: 0 leftover ../assets/ references")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
