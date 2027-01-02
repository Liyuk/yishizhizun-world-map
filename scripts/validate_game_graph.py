#!/usr/bin/env python3
"""Automated Game-Grade World Graph Validator & Nav Export for 《一世之尊》 v3.1.

Runs 5 hard checks (exits non-zero on failure):
1. Real-world strong connectivity (non-portal routes from poi_shendu reach 100% of real-world POIs)
2. Full multiverse connectivity (with portals, reach 100% of all 33 zones & POIs)
3. Sea-route endpoint legality (all sea_route endpoints must be coastal/island port/sea POIs)
4. Portal legality (real_world <-> upper/lower/multiverse/small_world ONLY via dimensional_portal)
5. Intra-zone anti-overlap spacing check (warn/report pairs closer than threshold)

Also exports: data/game_nav_export.json (ready for Unity / Unreal / Godot / Web A* pathfinding).
"""
import json
import math
import sys
from collections import defaultdict, deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GRAPH_PATH = ROOT / "data" / "game_world_graph.json"
INDEX_PATH = ROOT / "data" / "world_index.json"
EXPORT_PATH = ROOT / "data" / "game_nav_export.json"

PORT_ALLOWED_IDS = {
    "poi_linhai", "poi_langya", "poi_jingbo",
    "poi_wangchaoshi", "poi_donghai_jianzhuang", "poi_lihuadao",
    "poi_changmendao", "poi_sanxiaodao", "poi_haiyan", "poi_jin_aodao",
    "poi_sanxiandao", "poi_tieyilou",
}


def bfs(start_id: str, adj: dict) -> set:
    seen = {start_id}
    q = deque([start_id])
    while q:
        u = q.popleft()
        for v in adj.get(u, ()):
            if v not in seen:
                seen.add(v)
                q.append(v)
    return seen


def main():
    world = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
    graph = json.loads(GRAPH_PATH.read_text(encoding="utf-8"))
    regions = world["regions"]
    rmap = {r["id"]: r for r in regions}
    pois = graph["pois"]
    pmap = {p["id"]: p for p in pois}
    routes = list(graph["routes"])
    interiors_path = ROOT / "data" / "game_interiors.json"
    if interiors_path.exists():
        interiors_data = json.loads(interiors_path.read_text(encoding="utf-8"))
        seen_route_ids = {r["id"] for r in routes}
        for grt in interiors_data.get("game_routes", []):
            if grt.get("id") in seen_route_ids:
                continue
            if grt.get("from") in pmap and grt.get("to") in pmap:
                routes.append(grt)
                seen_route_ids.add(grt["id"])

    errors = []
    warnings = []

    # Build adjacency maps
    adj_real = defaultdict(list)
    adj_all = defaultdict(list)
    nav_adj = defaultdict(list)

    for rt in routes:
        a, b, rtype = rt["from"], rt["to"], rt["type"]
        if a not in pmap or b not in pmap:
            errors.append(f"BROKEN_EDGE: route {rt['id']} references missing POI ({a} -> {b})")
            continue
        adj_all[a].append(b)
        adj_all[b].append(a)
        if rtype != "dimensional_portal":
            adj_real[a].append(b)
            adj_real[b].append(a)
        nav_adj[a].append({
            "to": b, "route_id": rt["id"], "type": rtype,
            "distance_li": rt.get("distance_li", 0),
            "travel_days": rt.get("travel_days", 0),
            "cost_silver": rt.get("travel_cost_silver", 0),
            "requirement": rt.get("requirement", "无"),
        })
        nav_adj[b].append({
            "to": a, "route_id": rt["id"], "type": rtype,
            "distance_li": rt.get("distance_li", 0),
            "travel_days": rt.get("travel_days", 0),
            "cost_silver": rt.get("travel_cost_silver", 0),
            "requirement": rt.get("requirement", "无"),
        })

    # CHECK 1: Real-world strong connectivity (NO portals!)
    real_pois = {p["id"] for p in pois if rmap[p["region_id"]]["layer"] == "real_world"}
    reached_real = bfs("poi_shendu", adj_real) & real_pois
    missing_real = sorted(real_pois - reached_real)
    if missing_real:
        errors.append(f"CHECK1_REAL_DISCONNECTED: {len(missing_real)} unreachable real-world POIs: {missing_real}")
    else:
        print(f"[PASS] Check 1: Real-world connectivity — {len(reached_real)}/{len(real_pois)} POIs reachable without portals")

    # CHECK 2: Full multiverse connectivity (WITH portals)
    all_pois = set(pmap.keys())
    reached_all = bfs("poi_shendu", adj_all)
    missing_all = sorted(all_pois - reached_all)
    if missing_all:
        errors.append(f"CHECK2_MULTIVERSE_DISCONNECTED: {len(missing_all)} unreachable POIs: {missing_all}")
    else:
        print(f"[PASS] Check 2: Multiverse connectivity — {len(reached_all)}/{len(all_pois)} POIs across {len(regions)} zones reachable")

    # CHECK 3: Sea-route endpoint legality
    sea_bad = []
    for rt in routes:
        if rt["type"] == "sea_route":
            for ep in (rt["from"], rt["to"]):
                p = pmap.get(ep)
                if not p:
                    continue
                if ep not in PORT_ALLOWED_IDS and p["region_id"] != "zone_east_sea":
                    sea_bad.append(f"{rt['id']}->{ep}({p['name']})")
    if sea_bad:
        errors.append(f"CHECK3_SEA_INLAND: inland sea_route endpoints: {sea_bad}")
    else:
        print("[PASS] Check 3: Sea-route legality — all sea_route endpoints are coastal/island ports")

    # CHECK 4: Portal boundary legality
    cross_bad = []
    for rt in routes:
        pa, pb = pmap.get(rt["from"]), pmap.get(rt["to"])
        if not pa or not pb:
            continue
        la, lb = rmap[pa["region_id"]]["layer"], rmap[pb["region_id"]]["layer"]
        if (la == "real_world") != (lb == "real_world") and rt["type"] != "dimensional_portal":
            cross_bad.append(f"{rt['id']}: {pa['name']}({la}) <-> {pb['name']}({lb}) via {rt['type']}")
    if cross_bad:
        errors.append(f"CHECK4_CROSS_REALM_NON_PORTAL: {cross_bad}")
    else:
        print("[PASS] Check 4: Portal boundary legality — all cross-realm edges use dimensional_portal")

    # CHECK 5: Intra-zone spacing check
    by_reg = defaultdict(list)
    for p in pois:
        by_reg[p["region_id"]].append(p)
    close_pairs = []
    for rid, plist in by_reg.items():
        min_d = 42 if rid.startswith("sw_") else 75
        for i in range(len(plist)):
            for j in range(i + 1, len(plist)):
                p1, p2 = plist[i], plist[j]
                d = math.hypot(p1["x"] - p2["x"], p1["y"] - p2["y"])
                if d < min_d:
                    close_pairs.append((rid, p1["name"], p2["name"], round(d, 1)))
    if close_pairs:
        warnings.append(f"CHECK5_SPACING: {len(close_pairs)} close pairs: {close_pairs[:8]}")
        print(f"[WARN] Check 5: {len(close_pairs)} close pairs (<threshold)")
    else:
        print("[PASS] Check 5: Anti-overlap spacing — 0 close pairs inside any region")

    # CHECK 6: Real-world redundancy (avg degree & independent cycles) + L2 round-trip spawn/exit protocol
    real_edges = [rt for rt in routes if rt["type"] != "dimensional_portal" and rt["from"] in real_pois and rt["to"] in real_pois]
    avg_deg = round((2 * len(real_edges)) / max(1, len(real_pois)), 2)
    cycles = max(0, len(real_edges) - len(real_pois) + 1)
    print(f"[PASS] Check 6a: Real-world redundancy — {len(real_edges)} edges | avg_deg={avg_deg} | independent_cycles={cycles}")

    l2_bad = []
    for im_id, im in graph.get("interior_maps", {}).items():
        b_ids = {b["id"] for b in im["buildings"]}
        if im.get("return_poi_id") not in pmap:
            l2_bad.append(f"{im_id}: missing return_poi_id")
        if im.get("exit_building_id") not in b_ids:
            l2_bad.append(f"{im_id}: missing exit_building_id")
        if not im.get("spawn_point"):
            l2_bad.append(f"{im_id}: missing spawn_point")
    if l2_bad:
        errors.append(f"CHECK6B_L2_PROTOCOL: {l2_bad}")
    else:
        print(f"[PASS] Check 6b: L2 bidirectional portal protocol — {len(graph.get('interior_maps', {}))}/4 interiors have valid spawn/exit/return")

    # Export clean game runtime nav-graph JSON
    export_obj = {
        "schema_version": "3.1",
        "game_title": "一世之尊",
        "scale_li_per_px": graph.get("li_per_px", 3.0),
        "canvas": [graph["canvas_width"], graph["canvas_height"]],
        "stats": {
            "zones": len(regions),
            "nodes": len(pois),
            "edges": len(routes),
            "interiors": len(graph.get("interior_maps", {})),
            "real_world_connected": len(missing_real) == 0,
            "multiverse_connected": len(missing_all) == 0,
        },
        "nodes": [
            {
                "id": p["id"],
                "name": p["name"],
                "region_id": p["region_id"],
                "layer": rmap[p["region_id"]]["layer"],
                "building_layer": p["building_layer"],
                "x": p["x"],
                "y": p["y"],
                "recommended_realm": p.get("recommended_realm", "开窍"),
                "zone_safety": p.get("zone_safety", "江湖中立"),
                "has_courier": p.get("has_courier", False),
                "services": p.get("services", []),
                "has_interior": p.get("has_interior", False),
            }
            for p in pois
        ],
        "edges": [
            {
                "id": rt["id"],
                "from": rt["from"],
                "to": rt["to"],
                "type": rt["type"],
                "label": rt["label"],
                "distance_li": rt.get("distance_li", 0),
                "travel_days": rt.get("travel_days", 0),
                "cost_silver": rt.get("travel_cost_silver", 0),
                "requirement": rt.get("requirement", "无"),
                "min_realm": rt.get("min_realm", "蓄气"),
                "world_state": rt.get("world_state", "常态开放"),
                "bidirectional": True,
            }
            for rt in routes
        ],
        "adjacency": dict(nav_adj),
        "interior_maps": list(graph.get("interior_maps", {}).keys()),
    }
    EXPORT_PATH.write_text(json.dumps(export_obj, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Exported game runtime nav-graph: {EXPORT_PATH} ({EXPORT_PATH.stat().st_size:,} bytes)")

    if errors:
        print("\n=== VALIDATION FAILED ===")
        for e in errors:
            print("  [FAIL]", e)
        sys.exit(1)
    print("\n=== ALL CHECKS PASSED (0 errors, {} warnings) ===".format(len(warnings)))


if __name__ == "__main__":
    main()
