#!/usr/bin/env python3
"""Scan local novel archive (`data/novel/**/*.txt`) to build non-verbatim canon metadata.

Outputs `data/canon_enrichment.json` keyed by region / POI / L2 building id, containing ONLY:
  - mentions: total occurrences across the full novel
  - volumes: list of volume numbers (1..8) where mentioned
  - key_figures: up to 12 canon character names resolved via 3-tier strategy:
      1) Explicitly named in item's own metadata (name, canon_note, desc, faction, summary)
      2) Novel chapter co-occurrence counts for item's search terms
      3) Inherited from parent POI (for L2 buildings) or parent region (for POIs)
  - chapter_events: up to 6 key volume+chapter headers where mentions cluster (ZERO verbatim prose!)
"""
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NOVEL_DIR = ROOT / "data" / "novel"
DATA_JS = ROOT / "web" / "data.js"
OUT_PATH = ROOT / "data" / "canon_enrichment.json"

VOL_FILES = [
    (1, "vol1.txt"),
    (2, "vol2.txt"),
    (3, "vol3_a.txt"),
    (3, "vol3_b.txt"),
    (4, "vol4_a.txt"),
    (4, "vol4_b.txt"),
    (5, "vol5.txt"),
    (6, "vol6.txt"),
    (7, "vol7.txt"),
    (8, "vol8.txt"),
]

# Comprehensive deduplicated 《一世之尊》 canon figures (pure proper nouns)
CANON_FIGURES = list(dict.fromkeys([
    # Core & Real World
    "孟奇", "苏孟", "江芷微", "齐正言", "阮玉书", "赵恒", "顾小桑", "高览",
    "张远山", "符真真", "清景", "玄悲", "玄苦", "玄心", "空闻", "空见",
    "真定", "真慧", "真永", "真明", "冲和", "苏无名", "何九", "何七", "何暮",
    "王载", "王思远", "崔栩", "崔清河", "卢大", "杜怀伤", "陆大先生", "韩广",
    "顾长青", "言无疆", "戚夏", "严无咎", "叶玉琦", "曹献之", "周郡", "宁武",
    "司马石", "司马冲", "卓飞扬", "萧平", "钱允", "铁衣楼主", "轮空法王",
    "欢喜菩萨", "法海", "血衣教主", "灭天门主", "罗教教主", "无生老母",
    "霸王", "剑皇", "刀皇", "隐皇", "云鹤真人", "玉衡子", "玄机子", "天杀道人",
    "白衣书生", "大青根", "素女道主", "广陵王", "琅琊阮氏", "江东王氏", "东海剑庄主",
    # Heaven / Ancient / Mythic
    "元始天尊", "灵宝天尊", "道德天尊", "天帝", "昊天上帝", "东皇太一", "妖圣",
    "青帝", "黄帝", "炎帝", "伏羲", "女娲", "魔佛", "阿难", "菩提古佛",
    "阿弥陀佛", "药师王佛", "迦叶", "燃灯古佛", "观音", "弥勒",
    "东岳大帝", "紫微大帝", "玉皇大帝", "西王母", "广寒仙子", "真武大帝",
    "镇元子", "孔宣", "通天教主", "多宝天尊", "广成子", "玉鼎真人", "太乙真人",
    "陆压", "姜子牙", "孙悟空", "齐天大圣", "哪吒", "杨戬", "申公豹", "赵公明",
    "三霄", "闻仲", "吕洞宾", "李靖", "牛魔王", "猪八戒", "沙悟净", "唐僧",
    # Underworld / Small Worlds
    "冥皇", "酆都大帝", "地藏王", "孟婆", "崔判官", "魔主", "万识魔君", "九幽魔皇",
    "燕赤霞", "聂小倩", "宁采臣", "黑山老妖", "姥姥",
    "蚩尤", "共工", "祝融", "后羿", "嫦娥", "六道轮回之主",
]))

REGION_TERMS = {
    "zone_zhongzhou": ["神都", "中州", "少林", "玉皇山"],
    "zone_beizhou": ["长乐", "北周", "封天台", "晋王府"],
    "zone_jiangdong": ["茂陵", "广陵", "琅琊", "江东"],
    "zone_hanhai": ["瀚海", "鱼海", "播密", "金刚寺", "流沙集"],
    "zone_kunlun": ["昆仑", "玉虚宫", "西凉"],
    "zone_huanzhou_longxi": ["邺都", "四秀山", "浣花剑派", "周郡"],
    "zone_donghai": ["东海", "东海剑庄", "妖皇殿", "长门岛"],
    "zone_beihuang": ["草原", "金帐", "北荒", "冰雪仙宫"],
    "zone_nanhuang": ["南荒", "血衣教", "兰柯寺", "永生谷"],
    "zone_heaven": ["九重天", "天庭", "玉虚宫", "南天门"],
    "zone_underworld": ["九幽", "黄泉", "罗酆山", "地藏"],
    "sw_yinhuangbao": ["隐皇堡"],
    "sw_shaohuashan": ["少华山"],
    "sw_shier_xiangshen": ["十二相神", "大安"],
    "sw_xiyou_lingshan": ["大雷音寺", "灵山", "凌云渡"],
    "sw_zhenwu_tomb": ["真武疑冢", "真武大帝"],
    "sw_fengshen_xiyou": ["封神", "姜子牙"],
    "sw_shenmo_nujiang": ["怒江"],
    "sw_lanruo_heishan": ["兰若寺", "黑山"],
    "sw_biyougong": ["碧游宫"],
    "sw_xiyou_tianting": ["天庭", "南天门", "凌霄"],
    "sw_jiuyou_mochao": ["魔潮", "九幽"],
    "sw_zhixu_qingwei": ["止虚", "清微"],
    "sw_zhenkong": ["真空家乡", "无生老母", "罗教"],
    "sw_wanxiang_longtai": ["龙台", "古墓"],
    "sw_shenghuoshan": ["魔坟", "圣火山"],
    "sw_modern_earth": ["地球", "紫霄宫"],
    "sw_reincarnation_hub": ["六道轮回之主", "轮回广场", "轮回空间"],
}

DECO_PREFIXES = (
    "九层", "七层", "大晋", "北周", "西域", "东海", "昆仑", "地下", "中央",
    "古纳河", "极北", "阴世", "九幽", "轮回", "山下", "后山", "城西", "西山",
    "金刚", "灵山", "玄天", "玉虚", "大周", "浣花", "历代",
)
DECO_SUFFIXES = (
    "总坛", "正殿", "大殿", "祖宅", "南门", "北门", "东门", "西门", "山门",
    "分衙", "分堂", "别府", "码头", "遗址", "旧址", "禁地", "秘径", "入口",
    "全图", "石拱", "残骸", "总楼", "广场", "总衙", "清泉", "行宫", "主阁",
)
GENERIC_WORDS = {
    "大晋", "北周", "西域", "中州", "江东", "东海", "北荒", "南荒", "瀚海",
    "诸天", "轮回", "世界", "秘境", "城", "山", "湖", "海", "寺", "殿",
    "楼", "阁", "府", "宫", "塔", "观", "院", "堂", "台", "门", "桥", "洞",
}

CHAP_RE = re.compile(r"^(第[一二三四五六七八九十百千0-9]+章[^\n]{0,36})")


def extract_terms(raw_name: str) -> list:
    """Derive clean search terms from a region / POI / L2 building name."""
    name = raw_name.strip()
    parts = re.split(r"[（(·\[/与和]", name)
    terms = []
    for p in parts:
        p = p.strip().rstrip("）)]")
        for pre in DECO_PREFIXES:
            if p.startswith(pre) and len(p) > len(pre) + 1:
                p = p[len(pre):]
                break
        for suf in DECO_SUFFIXES:
            if p.endswith(suf) and len(p) > len(suf) + 1:
                p = p[:-len(suf)]
                break
        p = p.strip()
        if len(p) >= 2 and p not in GENERIC_WORDS:
            terms.append(p)
    base = re.sub(r"[（(\[].*?[）)\]]", "", name).strip()
    if "·" in base:
        tail = base.split("·")[-1].strip()
        if len(tail) >= 2 and tail not in GENERIC_WORDS:
            terms.append(tail)
    elif 2 <= len(base) <= 6 and base not in GENERIC_WORDS:
        terms.append(base)
    seen = set()
    uniq = []
    for t in terms:
        if t not in seen and len(t) >= 2:
            seen.add(t)
            uniq.append(t)
    return uniq[:3]


def load_web_data() -> dict:
    txt = DATA_JS.read_text(encoding="utf-8")
    m = re.search(r"window\.WORLD_DATA\s*=\s*(\{.*\})\s*;?\s*$", txt, flags=re.S)
    if not m:
        raise RuntimeError("Could not parse window.WORLD_DATA in web/data.js")
    return json.loads(m.group(1))


def main():
    data = load_web_data()
    fig_re = re.compile("|".join(re.escape(f) for f in CANON_FIGURES))

    # Build target registry for regions, POIs, and L2 buildings
    targets = {}  # id -> dict
    poi_region = {}
    bldg_parent = {}

    for r in data.get("regions", []):
        rid = r["id"]
        meta_blob = " ".join([r.get("name", ""), r.get("subtitle", ""), r.get("summary", "")])
        terms = REGION_TERMS.get(rid) or extract_terms(r.get("name", ""))
        targets[rid] = {"kind": "region", "name": r.get("name", ""), "terms": terms, "meta": meta_blob}

    for p in data.get("pois", []):
        pid = p["id"]
        poi_region[pid] = p.get("region_id", "")
        meta_blob = " ".join([
            p.get("name", ""), p.get("canon_note", ""), p.get("faction", ""), p.get("plane", ""),
        ])
        targets[pid] = {"kind": "poi", "name": p.get("name", ""), "terms": extract_terms(p.get("name", "")), "meta": meta_blob}

    for pid, im in data.get("interior_maps", {}).items():
        for b in im.get("buildings", []):
            bid = b["id"]
            bldg_parent[bid] = pid
            meta_blob = " ".join([b.get("name", ""), b.get("desc", "")])
            targets[bid] = {"kind": "bldg", "name": b.get("name", ""), "terms": extract_terms(b.get("name", "")), "meta": meta_blob}

    # Map search term -> target ids
    term_to_ids = defaultdict(list)
    for tid, info in targets.items():
        for t in info["terms"]:
            term_to_ids[t].append(tid)
    all_terms = sorted(term_to_ids.keys(), key=len, reverse=True)

    # Scan novel chapters for co-occurring figures & chapter hits
    stats = {
        tid: {
            "mentions": 0,
            "volumes": set(),
            "figures": Counter(),
            "chapters": Counter(),
        }
        for tid in targets
    }

    for vol_num, fname in VOL_FILES:
        fpath = NOVEL_DIR / fname
        if not fpath.exists():
            continue
        raw = fpath.read_text(encoding="utf-8", errors="ignore")
        cur_title = f"第{vol_num}卷 卷首"
        chap_buf = []

        def flush_chapter(vnum, title, text):
            if not text:
                return
            chap_figs = Counter(fig_re.findall(text))
            for t in all_terms:
                cnt = text.count(t)
                if cnt > 0:
                    for tid in term_to_ids[t]:
                        st = stats[tid]
                        st["mentions"] += cnt
                        st["volumes"].add(vnum)
                        st["chapters"][(vnum, title)] += cnt
                        if chap_figs:
                            w = min(cnt, 3)
                            for fn in chap_figs:
                                st["figures"][fn] += w

        for ln in raw.splitlines():
            m = CHAP_RE.match(ln.strip())
            if m:
                flush_chapter(vol_num, cur_title, "\n".join(chap_buf))
                cur_title = m.group(1).strip()
                chap_buf = []
            else:
                chap_buf.append(ln)
        flush_chapter(vol_num, cur_title, "\n".join(chap_buf))

    # Helper to resolve Tier 1 + Tier 2 figures (up to 12)
    def resolve_t12(tid):
        explicit = []
        for fn in fig_re.findall(targets[tid]["meta"]):
            if fn not in explicit:
                explicit.append(fn)
        cooc = [fn for fn, _ in stats[tid]["figures"].most_common(12)]
        merged = list(explicit)
        for fn in cooc:
            if fn not in merged:
                merged.append(fn)
            if len(merged) >= 12:
                break
        return merged

    resolved = {tid: resolve_t12(tid) for tid in targets}

    # Global fallback (only used if a region somehow has < 1 figure)
    global_fallback = ["孟奇", "江芷微", "齐正言", "阮玉书", "赵恒", "顾小桑"]

    # Tier 3a: Regions guaranteed non-empty
    for r in data.get("regions", []):
        rid = r["id"]
        if len(resolved[rid]) < 3:
            # Aggregate from child POIs first
            child_c = Counter()
            for p in data.get("pois", []):
                if p.get("region_id") == rid:
                    for fn in resolved.get(p["id"], []):
                        child_c[fn] += 1
            for fn, _ in child_c.most_common(8):
                if fn not in resolved[rid]:
                    resolved[rid].append(fn)
                if len(resolved[rid]) >= 8:
                    break
        if not resolved[rid]:
            resolved[rid] = list(global_fallback[:5])

    # Tier 3b: POIs inherit from parent region when Tiers 1+2 yield < 3
    for p in data.get("pois", []):
        pid = p["id"]
        rid = poi_region.get(pid, "")
        if len(resolved[pid]) < 3 and rid in resolved:
            for fn in resolved[rid]:
                if fn not in resolved[pid]:
                    resolved[pid].append(fn)
                if len(resolved[pid]) >= 6:
                    break
        if not resolved[pid]:
            resolved[pid] = list(global_fallback[:4])

    # Tier 3c: L2 buildings inherit from parent POI when Tiers 1+2 yield < 3
    for bid, pid in bldg_parent.items():
        if len(resolved[bid]) < 3 and pid in resolved:
            for fn in resolved[pid]:
                if fn not in resolved[bid]:
                    resolved[bid].append(fn)
                if len(resolved[bid]) >= 6:
                    break
        if not resolved[bid]:
            resolved[bid] = list(global_fallback[:4])

    out = {}
    for tid, st in stats.items():
        top_chaps = sorted(st["chapters"].items(), key=lambda x: (-x[1], x[0][0], x[0][1]))[:6]
        top_chaps_chrono = sorted(top_chaps, key=lambda x: (x[0][0], x[0][1]))
        out[tid] = {
            "mentions": st["mentions"],
            "volumes": sorted(st["volumes"]),
            "key_figures": resolved[tid][:12],
            "chapter_events": [
                {"volume": v, "chapter": title, "hits": hits}
                for (v, title), hits in top_chaps_chrono
            ],
        }

    OUT_PATH.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    r_ok = sum(1 for r in data.get("regions", []) if out[r["id"]]["key_figures"])
    p_ok = sum(1 for p in data.get("pois", []) if out[p["id"]]["key_figures"])
    b_ok = sum(1 for bid in bldg_parent if out[bid]["key_figures"])
    print(f"CANON ENRICH OK: regions={r_ok}/{len(data.get('regions', []))} | pois={p_ok}/{len(data.get('pois', []))} | bldgs={b_ok}/{len(bldg_parent)} -> {OUT_PATH}")


if __name__ == "__main__":
    main()
