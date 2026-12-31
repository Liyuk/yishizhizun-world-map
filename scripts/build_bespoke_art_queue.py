#!/usr/bin/env python3
"""Generate the Zero-Reuse Bespoke Canon Art Production Queue (`data/bespoke_art_queue.json`).

Every major city, sect, clan, ruin, L2 terrain, Heaven/Underworld landmark, and Small World
gets its OWN unique bespoke artwork prompt grounded in the 4.838M-char 《一世之尊》 novel.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GRAPH_PATH = ROOT / "data" / "game_world_graph.json"
INDEX_PATH = ROOT / "data" / "world_index.json"
OUT_QUEUE = ROOT / "data" / "bespoke_art_queue.json"

ALREADY_UNIQUE = {
    "poi_changle": "bldg_fengtiantai",
    "poi_shaolin": "bldg_liuli_pagoda",
    "poi_jingangsi": "bldg_zangshen_buddha",
    "poi_langya": "bldg_langya_lake",
    "poi_sanxiaodao": "bldg_sanxiao_array",
    "poi_h_jianmu": "bldg_jianmu_pillar",
    "poi_sw_fengshen_xiyou_qishan": "bldg_qishan_altar",
    "poi_haiyan": "bldg_fusang_tree",
}

STYLE_SPRITE = (
    "Song-dynasty Chinese ink-and-mineral-pigment cartographic architecture miniature, "
    "isolated centered on a clean solid flat warm-ivory #F5EBD6 background, zero text, zero labels, "
    "zero frame, crisp black ink linework with muted cinnabar/ochre/jade/gold washes, isometric 3/4 view."
)
STYLE_TERRAIN = (
    "Song-dynasty Chinese ink-and-mineral-pigment bird's-eye pure terrain cartography, "
    "zero text, zero labels, zero baked buildings (empty foundations/courtyard terraces only), "
    "hand-painted antique parchment texture, cohesive mineral blue-green & ochre washes."
)


def main():
    graph = json.loads(GRAPH_PATH.read_text(encoding="utf-8"))
    index = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
    reg_name = {r["id"]: r["name"] for r in index["regions"]}

    queue = []

    # Batch 1: Flagship Terrains (1 integrated world map + 6 bespoke L2 city/sect masterplan grounds)
    terrains = [
        ("terrain_world_integrated", "integrated_world", "真实界·天地星海一体化底图", "三界总图",
         "16:9 panoramic antique Chinese fantasy world map seamlessly integrating snowy Kunlun celestial clouds in the top-left corner, vast misty East Sea with a faint golden-blue starry vortex in the top-right corner, and an obsidian-crimson abyssal rift at the bottom-center edge, pure terrain with zero text or buildings."),
        ("l2_maoling_ground", "l2_terrain", "江东·茂陵水城专属底图", "江东",
         "Top-down 4:3 empty ground layout of a prosperous Jiangnan canal city with crisscrossing jade rivers, stone embankment walls, empty courtyard parcels, willow groves, and harbor docks. " + STYLE_TERRAIN),
        ("l2_yuhai_ground", "l2_terrain", "西域·鱼海“小江东”专属底图", "西域瀚海",
         "Top-down 4:3 empty oasis city layout featuring a brilliant turquoise desert lake surrounding a central island, ringed by palm groves, sandstone city walls, and sweeping golden dunes outside. " + STYLE_TERRAIN),
        ("l2_yedu_ground", "l2_terrain", "桓州·邺都古城专属底图", "桓州",
         "Top-down 4:3 empty fortified northern prefectural city layout with rectangular outer walls, wide north-south imperial avenue, empty market wards, and a curving river along the eastern flank. " + STYLE_TERRAIN),
        ("l2_sixiushan_ground", "l2_terrain", "四秀山·浣花剑派专属底图", "桓州",
         "Top-down 4:3 empty mountain sect terrain showing four graceful emerald peaks linked by winding stone stairways, a cascading waterfall creek, bamboo terraces, and flat building pads. " + STYLE_TERRAIN),
        ("l2_guangling_ground", "l2_terrain", "江东·广陵城与王氏祖宅专属底图", "江东",
         "Top-down 4:3 empty grand riverside metropolis layout with majestic outer ramparts, an inner aristocratic garden estate basin, canals leading to a mighty Yangtze-like river dock. " + STYLE_TERRAIN),
        ("l2_yuhuang_ground", "l2_terrain", "中州·玉皇山玄天宗专属底图", "中州",
         "Top-down 4:3 empty Daoist sacred mountain terrain rising above swirling golden clouds with symmetrical marble terraces, winding pilgrimage stairs, and ancient pine cliffs. " + STYLE_TERRAIN),
    ]
    for tid, ttype, name, reg, pr in terrains:
        queue.append({
            "id": tid, "batch": "batch_1_flagship_terrains", "target_type": ttype, "target_id": tid,
            "name": name, "region": reg, "status": "queued",
            "output_path": f"assets/v6_bespoke/terrain/{tid}.jpg",
            "prompt": pr,
        })

    # Batch 2 & 3: Every real-world POI (82 unique buildings!)
    for p in graph["pois"]:
        if p["plane"] != "real":
            continue
        pid = p["id"]
        is_t1 = p.get("tier") == 1 or p.get("has_interior")
        already = ALREADY_UNIQUE.get(pid)
        queue.append({
            "id": f"bespoke_{pid}",
            "batch": "batch_2_real_tier1" if is_t1 else "batch_3_real_tier2",
            "target_type": "poi_sprite",
            "target_id": pid,
            "name": p["name"],
            "region": reg_name.get(p["region_id"], p["region_id"]),
            "first_chapter": p.get("first_chapter", ""),
            "canon_note": p.get("canon_note", ""),
            "status": "done_master" if already else "queued",
            "existing_master": already,
            "output_path": f"assets/v6_bespoke/sprites/bespoke_{pid}.png",
            "prompt": f"Unique architectural miniature of '{p['name']}' ({reg_name.get(p['region_id'], '')}): {p.get('canon_note', '')} {STYLE_SPRITE}",
        })

    # Batch 4: All Heaven (5) + Underworld (5) + Small-World flagship landmarks (16)
    for p in graph["pois"]:
        if p["plane"] in ("heaven", "underworld"):
            pid = p["id"]
            already = ALREADY_UNIQUE.get(pid)
            queue.append({
                "id": f"bespoke_{pid}",
                "batch": "batch_4_planes_and_sw",
                "target_type": "poi_sprite",
                "target_id": pid,
                "name": p["name"],
                "region": "九重天" if p["plane"] == "heaven" else "九幽地府",
                "first_chapter": p.get("first_chapter", ""),
                "canon_note": p.get("canon_note", ""),
                "status": "done_master" if already else "queued",
                "existing_master": already,
                "output_path": f"assets/v6_bespoke/sprites/bespoke_{pid}.png",
                "prompt": f"Unique {'celestial jade-and-gold' if p['plane']=='heaven' else 'abyssal obsidian-and-crimson'} landmark of '{p['name']}': {p.get('canon_note', '')} {STYLE_SPRITE}",
            })
    for r in index["regions"]:
        if r.get("layer") == "small_world":
            queue.append({
                "id": f"bespoke_{r['id']}",
                "batch": "batch_4_planes_and_sw",
                "target_type": "small_world_landmark",
                "target_id": r["id"],
                "name": r["name"],
                "region": "诸天星海",
                "canon_note": r.get("summary", ""),
                "status": "queued",
                "output_path": f"assets/v6_bespoke/sprites/bespoke_{r['id']}.png",
                "prompt": f"Signature floating realm diorama icon for the 《一世之尊》 small world '{r['name']}': {r.get('summary', '')} {STYLE_SPRITE}",
            })

    summary = {
        "total": len(queue),
        "done_master": sum(1 for q in queue if q["status"] == "done_master"),
        "queued": sum(1 for q in queue if q["status"] == "queued"),
        "by_batch": {},
    }
    for q in queue:
        summary["by_batch"][q["batch"]] = summary["by_batch"].get(q["batch"], 0) + 1

    OUT_QUEUE.write_text(json.dumps({"schema": "6.0", "summary": summary, "items": queue}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"BESPOKE QUEUE OK: {summary}")


if __name__ == "__main__":
    main()
