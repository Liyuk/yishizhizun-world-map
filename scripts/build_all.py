#!/usr/bin/env python3
"""Run the full World Map + Encyclopedia build pipeline sequentially."""
from __future__ import annotations

import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
STEPS = [
    ("World graph & web/data.js", "build_v4_world.py"),
    ("Character wiki & web/wiki_data.js", "build_character_wiki.py"),
    ("Codex & rankings web/codex_data.js", "build_codex_data.py"),
    ("Asset catalog & web/asset_manifest.json", "build_asset_catalog.py"),
    ("GitHub Pages dist/ bundle", "build_dist.py"),
]


def main() -> int:
    for idx, (label, script_name) in enumerate(STEPS, 1):
        script_path = ROOT / "scripts" / script_name
        print(f"\n[{idx}/{len(STEPS)}] {label} ({script_name}) ...", flush=True)
        res = subprocess.run([sys.executable, str(script_path)], cwd=ROOT)
        if res.returncode != 0:
            print(f"[FAIL] {script_name} exited with code {res.returncode}", file=sys.stderr)
            return res.returncode
    print("\nALL BUILD STEPS SUCCEEDED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
