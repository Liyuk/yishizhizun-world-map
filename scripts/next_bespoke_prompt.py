#!/usr/bin/env python3
"""Return JSON for the next queued bespoke canon artwork (skipping any raw/final file already on disk)."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
QPATH = ROOT / "data" / "bespoke_art_queue.json"
RAW = ROOT / "assets" / "v6_bespoke" / "raw"
SPR = ROOT / "assets" / "v6_bespoke" / "sprites"

def main():
    q = json.loads(QPATH.read_text(encoding="utf-8"))
    pending = []
    for it in q["items"]:
        if it["status"] != "queued":
            continue
        iid = it["id"]
        if (SPR / f"{iid}.png").exists() or (RAW / f"{iid}.png").exists():
            continue
        pending.append(it)
    if not pending:
        print(json.dumps({"done": True, "remaining": 0}, ensure_ascii=False))
        return
    it = pending[0]
    name = it["name"]
    region = it.get("region", "")
    note = (it.get("canon_note") or "").strip().replace('"', "'")
    prompt = (
        f"Generate an image: Song-dynasty Chinese ink-and-mineral-pigment cartographic architecture miniature "
        f"of {name} ({region}): {note} "
        f"isolated centered on a clean solid flat pure white #FFFFFF background, "
        f"zero text, zero labels, zero frame, isometric 3/4 view."
    )
    print(json.dumps({
        "done": False,
        "remaining": len(pending),
        "id": it["id"],
        "name": name,
        "batch": it.get("batch", ""),
        "prompt": prompt,
    }, ensure_ascii=False))

if __name__ == "__main__":
    main()
