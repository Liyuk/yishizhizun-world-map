#!/usr/bin/env python3
"""v5.3 Honest Zero-Bloat Asset Catalog Builder.

Catalogs ONLY genuine hand-painted assets (`40` RGBA master sprites + any future bespoke sprites
in `assets/v6_bespoke/sprites/` + real terrains + small-world paintings + DBs) and surfaces the
1:1 zero-reuse bespoke canon art queue (`data/bespoke_art_queue.json`) transparently.
"""
import json
from collections import defaultdict
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
GRAPH_PATH = ROOT / "data" / "game_world_graph.json"
WEB_DATA_PATH = ROOT / "web" / "data.js"
QUEUE_PATH = ROOT / "data" / "bespoke_art_queue.json"
MANIFEST_OUT = ROOT / "data" / "asset_manifest.json"

SPRITES_V3 = ROOT / "assets" / "v3" / "sprites"
SPRITES_V6 = ROOT / "assets" / "v6_bespoke" / "sprites"
TERRAIN_V6 = ROOT / "assets" / "v6_bespoke" / "terrain"
TERRAIN_V3 = ROOT / "assets" / "v3" / "terrain"
TERRAIN_V4 = ROOT / "assets" / "v4" / "terrain"
PLANES_V4 = ROOT / "assets" / "v4" / "planes"
REGIONS_DIR = ROOT / "assets" / "regions"

SPRITE_LABELS = {
    "bldg_imperial_capital": "皇城宫殿（神都/长乐/京师）",
    "bldg_prefecture_city": "州府名城",
    "bldg_water_city": "江东水乡名城",
    "bldg_frontier_pass": "边关雄关/驿堡",
    "bldg_desert_town": "西域绿洲集镇",
    "bldg_steppe_ordu": "草原大汗金帐王庭",
    "bldg_shaolin_temple": "汉地古刹佛寺",
    "bldg_vajra_temple": "西域金顶佛刹",
    "bldg_sword_pavilion": "悬崖剑阁宗门",
    "bldg_daoist_palace": "仙山道观玉阙",
    "bldg_clan_manor": "高墙世家府邸",
    "bldg_demon_citadel": "九幽魔城圣殿",
    "bldg_sea_island": "东海仙岛宗门",
    "bldg_ancient_ruin": "上古遗迹废墟",
    "bldg_fengtiantai": "地标·九层封天台",
    "bldg_liuli_pagoda": "地标·七层琉璃舍利塔",
    "bldg_zangshen_buddha": "地标·葬神山金顶大佛",
    "bldg_langya_lake": "地标·琅琊余湖楼阁",
    "bldg_fusang_tree": "地标·东海扶桑古树",
    "bldg_qishan_altar": "地标·岐山封神台",
    "bldg_sanxiao_array": "地标·三霄诛仙剑阵",
    "bldg_jianmu_pillar": "地标·九重天建木",
    "prop_pine_grove": "微件·墨松古柏群",
    "prop_bamboo_grove": "微件·江东翠竹林",
    "prop_oasis_palms": "微件·西域绿洲棕榈",
    "prop_river_boat": "微件·大江三层楼船",
    "prop_sea_junk": "微件·东海古帆战船",
    "prop_beacon_tower": "微件·边关烽燧",
    "prop_stone_bridge": "微件·江河石拱桥",
    "prop_road_teahouse": "微件·官道茶铺驿站",
    "prop_cloud_mist": "微件·仙山云海祥云",
    "prop_jiuyou_rift": "微件·九幽暗红裂隙",
    "l2_mountain_gate": "L2 山门牌坊",
    "l2_main_hall": "L2 大雄宝殿/主殿",
    "l2_sutra_pavilion": "L2 藏经阁/多层高阁",
    "l2_dharma_hall": "L2 达摩院/讲武堂",
    "l2_pagoda_forest": "L2 舍利塔林/剑碑林",
    "l2_courtyard_quarters": "L2 杂役院/演武院落",
    "l2_secret_cave": "L2 后山禁地/密道石窟",
    "l2_imperial_yamen": "L2 六扇门总衙/偏殿",
}


def img_meta(p: Path) -> dict:
    with Image.open(p) as im:
        mode = im.mode
        w, h = im.size
        tr = 0.0
        if mode == "RGBA":
            arr = np.array(im)[:, :, 3]
            tr = round(float((arr < 20).mean()), 3)
    return {"mode": mode, "width": w, "height": h, "bytes": p.stat().st_size, "transparent_ratio": tr}


def main():
    graph = json.loads(GRAPH_PATH.read_text(encoding="utf-8"))
    used_by = defaultdict(int)
    sprite_label_auto = {}
    for p in graph.get("pois", []):
        sk = p["sprite_key"]
        used_by[sk] += 1
        if sk.startswith("bespoke_") and sk not in sprite_label_auto:
            sprite_label_auto[sk] = p["name"]
    for pr in graph.get("props", []):
        used_by[pr["sprite_key"]] += 1
    for im in graph.get("interior_maps", {}).values():
        for b in im.get("buildings", []):
            sk = Path(b["sprite"]).stem
            used_by[sk] += 1
            if sk.startswith("bespoke_") and sk not in sprite_label_auto:
                sprite_label_auto[sk] = b["name"]

    # Active terrains & planes
    active_terrain_labels = {
        "assets/v3/terrain/real_world_terrain_v3.jpg": "真实界主大陆全图（WebP 瓦片母图）",
        "assets/v4/planes/plane_heaven.jpg": "九重天 · 位面底图",
        "assets/v4/planes/plane_underworld.jpg": "九幽地府 · 位面底图",
        "assets/v4/planes/plane_multiverse_cosmos.jpg": "诸天星海 · 星域底图",
    }
    for im in graph.get("interior_maps", {}).values():
        img_rel = im.get("image", "").replace("../", "")
        if img_rel:
            active_terrain_labels[img_rel] = im.get("title", Path(img_rel).stem)

    # Active Small World & Cosmos hub backgrounds (read from web/data.js payload for exact runtime parity!)
    js_text = WEB_DATA_PATH.read_text(encoding="utf-8")
    marker = "window.WORLD_DATA = "
    idx = js_text.index(marker)
    payload = json.loads(js_text[idx + len(marker):].strip().rstrip(";"))
    active_sw_labels = {}
    for r in payload.get("regions", []):
        if r.get("plane") == "cosmos" and r.get("image_file_override"):
            fname = Path(r["image_file_override"]).name
            active_sw_labels[fname] = r.get("name", Path(fname).stem)

    sprites = []
    for folder, cat in ((SPRITES_V3, "master"), (SPRITES_V6, "bespoke")):
        if not folder.exists():
            continue
        for p in sorted(folder.glob("*.png")):
            meta = img_meta(p)
            sid = p.stem
            rel = p.relative_to(ROOT).as_posix()
            uc = used_by.get(sid, 0)
            sprites.append({
                "id": sid,
                "name": SPRITE_LABELS.get(sid, sprite_label_auto.get(sid, sid)),
                "category": cat,
                "scope": "独绘原画" if cat == "bespoke" else ("环境微件" if sid.startswith("prop_") else "L2单体建筑" if sid.startswith("l2_") else "手绘母版"),
                "path": f"../{rel}",
                "format": "PNG",
                "used_count": uc,
                "unused": uc == 0,
                "estimated_vram_kb": round((meta["width"] * meta["height"] * 4) / 1024),
                **meta,
            })
    sprites.sort(key=lambda x: (x["unused"], -x["used_count"], x["id"]))

    terrains = []
    for folder in (TERRAIN_V6, TERRAIN_V3, TERRAIN_V4, PLANES_V4):
        if not folder.exists():
            continue
        for p in sorted(folder.glob("*.jpg")):
            meta = img_meta(p)
            rel = p.relative_to(ROOT).as_posix()
            is_used = rel in active_terrain_labels
            terrains.append({
                "id": p.stem,
                "name": active_terrain_labels.get(rel, p.stem),
                "category": "terrain",
                "scope": "三位面/星海底图" if folder == PLANES_V4 else ("L2 内图底图" if is_used and p.stem.startswith("l2_") else ("真实界底图" if is_used else "历史底图")),
                "path": f"../{rel}",
                "format": "JPEG",
                "used_count": 1 if is_used else 0,
                "unused": not is_used,
                **meta,
            })
    terrains.sort(key=lambda x: (x["unused"], -x["used_count"], x["id"]))

    world_bgs = []
    for p in sorted(REGIONS_DIR.glob("*.jpg")):
        if not (p.stem.startswith(("sw_", "heaven_", "underworld_", "multiverse_"))):
            continue
        meta = img_meta(p)
        is_used = p.name in active_sw_labels
        world_bgs.append({
            "id": p.stem,
            "name": active_sw_labels.get(p.name, p.stem),
            "category": "small_world_bg",
            "scope": "诸天星海/中枢" if p.stem.startswith("multiverse_") else ("小世界画卷" if is_used else "历史画卷"),
            "path": f"../assets/regions/{p.name}",
            "format": "JPEG",
            "used_count": 1 if is_used else 0,
            "unused": not is_used,
            **meta,
        })
    world_bgs.sort(key=lambda x: (x["unused"], -x["used_count"], x["id"]))

    data_bundles = []
    for rel, label in [
        ("data/game_world_graph.json", f"完整地理路网与 {len(graph.get('interior_maps', {}))} 座 L2 规划内图（{len(payload.get('regions', []))} 域界 · {len(graph.get('pois', []))} 地标）"),
        ("data/game_nav_export.json", "游戏运行时导航图谱"),
        ("data/character_wiki.json", "265 位原著角色 Wiki、关系图谱与全书大纲"),
        ("data/canon_enrichment.json", "原著地理考据与卷章事件索引"),
        ("web/codex_data.js", "神兵绝学 · 江湖榜单 · 纪元彼岸 · 势力版图库"),
        ("data/game_db/factions.json", "势力声望与时代兴衰表"),
        ("data/game_db/loot_and_manuals.json", "绝世功法与神兵产出掉落表"),
    ]:
        p = ROOT / rel
        if p.exists():
            data_bundles.append({
                "id": p.stem,
                "name": label,
                "category": "data",
                "scope": "典籍数据库",
                "path": f"../{rel}",
                "format": p.suffix.lstrip(".").upper(),
                "bytes": p.stat().st_size,
            })

    q_data = json.loads(QUEUE_PATH.read_text(encoding="utf-8")) if QUEUE_PATH.exists() else {"summary": {"total": 0, "done_master": 0, "queued": 0}, "items": []}
    active_sp = sum(1 for x in sprites if not x["unused"])
    active_tr = sum(1 for x in terrains if not x["unused"])
    active_sw = sum(1 for x in world_bgs if not x["unused"])
    summary = {
        "sprite_count": len(sprites),
        "active_sprite_count": active_sp,
        "unused_sprite_count": len(sprites) - active_sp,
        "terrain_and_plane_count": len(terrains),
        "active_terrain_count": active_tr,
        "unused_terrain_count": len(terrains) - active_tr,
        "small_world_bg_count": len(world_bgs),
        "active_sw_count": active_sw,
        "unused_sw_count": len(world_bgs) - active_sw,
        "data_bundle_count": len(data_bundles),
        "bespoke_total": q_data["summary"].get("total", 0),
        "bespoke_done": q_data["summary"].get("done_master", 0) + q_data["summary"].get("done", 0),
        "bespoke_queued": q_data["summary"].get("queued", 0),
        "total_cataloged_files": len(sprites) + len(terrains) + len(world_bgs) + len(data_bundles),
    }

    manifest = {
        "schema_version": "5.4",
        "summary": summary,
        "sprites": sprites,
        "terrains": terrains,
        "small_world_bgs": world_bgs,
        "data_bundles": data_bundles,
        "bespoke_queue": q_data["items"],
    }
    MANIFEST_OUT.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    web_manifest_out = ROOT / "web" / "asset_manifest.json"
    web_manifest_out.write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")

    js_text = WEB_DATA_PATH.read_text(encoding="utf-8")
    marker = "window.WORLD_DATA = "
    idx = js_text.index(marker)
    payload = json.loads(js_text[idx + len(marker):].strip().rstrip(";"))
    payload.pop("assets", None)
    payload["assets_summary"] = summary
    WEB_DATA_PATH.write_text(
        "// Auto-generated by build_v4_world.py + build_asset_catalog.py\n"
        f"window.WORLD_DATA = {json.dumps(payload, ensure_ascii=False)};\n",
        encoding="utf-8",
    )
    print(
        f"Asset catalog OK: sprites={active_sp}/{len(sprites)} active ({len(sprites)-active_sp} unused) | "
        f"terrains={active_tr}/{len(terrains)} active ({len(terrains)-active_tr} unused) | "
        f"sw={active_sw}/{len(world_bgs)} active ({len(world_bgs)-active_sw} unused) | "
        f"dbs={len(data_bundles)}"
    )


if __name__ == "__main__":
    main()
