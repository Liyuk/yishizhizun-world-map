#!/usr/bin/env python3
"""v5.0 5x Asset Factory — expands 40 RGBA master sprites -> 200 unique transparent RGBA sprites!

Outputs:
- assets/v5/sprites/ (160 new RGBA sprites: 80 biome-kit + 50 kitbashed compounds + 30 ink micro-stamps)
- assets/v5/terrain/ (6 bespoke biome-graded L2 terrain grounds for the new flagship cities/sects)
- assets/v5/variants/{normal,damaged,sealed}/ (600 state variant PNGs covering ALL 200 sprites)
- assets/v5/lod/{lod0,lod1,lod2}/ (600 mipmap PNGs covering ALL 200 sprites)
- assets/v5/atlas/world_sprites_atlas_v5_p{1..N}.png + world_sprites_atlas_v5.json
- data/v5_sprites_index.json (complete 200-sprite index with Chinese names & categories)
"""
import json
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
V3_SPRITES = ROOT / "assets" / "v3" / "sprites"
V3_TERRAIN = ROOT / "assets" / "v3" / "terrain"
V4_TERRAIN = ROOT / "assets" / "v4" / "terrain"

V5_DIR = ROOT / "assets" / "v5"
V5_SPRITES = V5_DIR / "sprites"
V5_TERRAIN = V5_DIR / "terrain"
V5_VARIANTS = V5_DIR / "variants"
V5_LOD = V5_DIR / "lod"
V5_ATLAS = V5_DIR / "atlas"
OUT_INDEX = ROOT / "data" / "v5_sprites_index.json"

for d in (
    V5_SPRITES, V5_TERRAIN, V5_ATLAS,
    V5_VARIANTS / "normal", V5_VARIANTS / "damaged", V5_VARIANTS / "sealed",
    V5_LOD / "lod0", V5_LOD / "lod1", V5_LOD / "lod2",
):
    d.mkdir(parents=True, exist_ok=True)

MASTER_LABELS = {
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

BIOME_CORE = [
    ("bldg_imperial_capital", "皇城"),
    ("bldg_prefecture_city", "州城"),
    ("bldg_frontier_pass", "关隘"),
    ("bldg_clan_manor", "世家宅"),
    ("bldg_daoist_palace", "道宫"),
    ("bldg_sword_pavilion", "剑阁"),
    ("bldg_shaolin_temple", "佛寺"),
    ("l2_mountain_gate", "山门"),
    ("l2_main_hall", "主殿"),
    ("l2_sutra_pavilion", "高阁"),
    ("l2_dharma_hall", "讲堂"),
    ("l2_courtyard_quarters", "院落"),
    ("l2_imperial_yamen", "官衙"),
    ("prop_stone_bridge", "石桥"),
    ("prop_beacon_tower", "烽燧"),
    ("prop_pine_grove", "古树林"),
]

BIOME_STYLES = {
    "snow": {
        "label": "北雪",
        "gain": (0.86, 0.94, 1.12),
        "lift": (12, 18, 28),
        "contrast": 1.06,
        "sat": 0.62,
        "snow_cap": True,
    },
    "desert": {
        "label": "瀚海",
        "gain": (1.16, 0.96, 0.72),
        "lift": (20, 8, -8),
        "contrast": 1.10,
        "sat": 1.08,
        "snow_cap": False,
    },
    "jiangnan": {
        "label": "江东",
        "gain": (0.88, 1.08, 0.96),
        "lift": (-4, 10, 6),
        "contrast": 1.04,
        "sat": 1.06,
        "snow_cap": False,
    },
    "celestial": {
        "label": "天界",
        "gain": (1.16, 1.12, 0.90),
        "lift": (22, 18, 6),
        "contrast": 1.05,
        "sat": 0.95,
        "snow_cap": False,
    },
    "abyssal": {
        "label": "九幽",
        "gain": (0.76, 0.64, 0.88),
        "lift": (16, -6, 14),
        "contrast": 1.18,
        "sat": 0.85,
        "snow_cap": False,
    },
}


def load_master(key: str) -> Image.Image:
    p = V3_SPRITES / f"{key}.png"
    if not p.exists():
        p = V5_SPRITES / f"{key}.png"
    return Image.open(p).convert("RGBA")


def apply_biome_grade(im: Image.Image, style: dict) -> Image.Image:
    arr = np.array(im).astype(np.float32)
    rgb = arr[:, :, :3]
    alpha = arr[:, :, 3]
    # Saturation adjustment
    lum = (0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2])[:, :, None]
    rgb = lum + (rgb - lum) * style["sat"]
    # Contrast
    rgb = (rgb - 128.0) * style["contrast"] + 128.0
    # Gain & lift
    g = np.array(style["gain"], dtype=np.float32)[None, None, :]
    l = np.array(style["lift"], dtype=np.float32)[None, None, :]
    rgb = rgb * g + l
    if style.get("snow_cap"):
        # Subtle frost highlight on upper bright surfaces
        bright = np.clip((lum[:, :, 0] - 135.0) / 85.0, 0.0, 1.0)
        h_mask = np.linspace(1.0, 0.15, arr.shape[0])[:, None]
        frost = (bright * h_mask * 0.55)[:, :, None]
        rgb = rgb * (1.0 - frost) + np.array([232.0, 240.0, 250.0])[None, None, :] * frost
    out = np.zeros_like(arr)
    out[:, :, :3] = np.clip(rgb, 0, 255)
    out[:, :, 3] = alpha
    return Image.fromarray(out.astype(np.uint8), "RGBA")


def make_biome_sprites() -> list:
    records = []
    for bkey, style in BIOME_STYLES.items():
        for mkey, mname in BIOME_CORE:
            sid = f"{bkey}_{mkey.split('_', 1)[1]}"
            im = apply_biome_grade(load_master(mkey), style)
            out = V5_SPRITES / f"{sid}.png"
            im.save(out, optimize=True)
            records.append((sid, f"{style['label']}·{mname}", "biome", out))
    return records


def paste_with_shadow(canvas: Image.Image, sp: Image.Image, cx: int, cy: int, max_dim: int, flip: bool = False):
    w, h = sp.size
    scale = max_dim / max(w, h)
    nw, nh = max(8, int(w * scale)), max(8, int(h * scale))
    r = sp.resize((nw, nh), Image.Resampling.LANCZOS)
    if flip:
        r = r.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    # Soft elliptical ground shadow
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(sh)
    sw, sy = int(nw * 0.72), int(nh * 0.18)
    d.ellipse((cx - sw // 2, cy - sy // 2 + int(nh * 0.24), cx + sw // 2, cy + sy // 2 + int(nh * 0.24)), fill=(28, 18, 10, 68))
    sh = sh.filter(ImageFilter.GaussianBlur(5))
    canvas.alpha_composite(sh)
    canvas.alpha_composite(r, (cx - nw // 2, cy - nh // 2))


def make_compound_sprites() -> list:
    """50 kitbashed multi-piece architectural compound sprites on 384x384 RGBA."""
    specs = [
        ("comp_east_market", "东市商坊街区", [("l2_courtyard_quarters", 135, 195, 165, False), ("prop_road_teahouse", 248, 200, 145, True), ("l2_imperial_yamen", 190, 232, 160, False)]),
        ("comp_west_tavern", "西市酒楼坊", [("l2_sutra_pavilion", 148, 175, 165, False), ("prop_road_teahouse", 242, 222, 150, False), ("prop_pine_grove", 110, 238, 118, False)]),
        ("comp_imperial_palace_block", "皇城宫阙组群", [("bldg_imperial_capital", 192, 172, 210, False), ("l2_imperial_yamen", 112, 235, 138, False), ("l2_imperial_yamen", 272, 235, 138, True)]),
        ("comp_clan_courtyard", "世家深院大宅", [("bldg_clan_manor", 192, 176, 195, False), ("l2_courtyard_quarters", 118, 236, 136, False), ("prop_bamboo_grove", 274, 228, 126, False)]),
        ("comp_canal_wharf", "运河画舫码头", [("prop_stone_bridge", 142, 205, 155, False), ("prop_river_boat", 248, 238, 145, False), ("prop_road_teahouse", 205, 168, 132, True)]),
        ("comp_sea_harbor", "东海巨港泊位", [("bldg_sea_island", 172, 162, 180, False), ("prop_sea_junk", 252, 236, 155, False), ("prop_beacon_tower", 112, 232, 132, False)]),
        ("comp_military_garrison", "禁军校场营盘", [("bldg_frontier_pass", 192, 172, 190, False), ("prop_beacon_tower", 114, 225, 130, False), ("l2_courtyard_quarters", 262, 234, 142, True)]),
        ("comp_academy_garden", "江东书院水榭", [("bldg_langya_lake", 192, 176, 192, False), ("prop_bamboo_grove", 115, 226, 126, False), ("prop_stone_bridge", 266, 236, 124, False)]),
        ("comp_monastery_terrace", "古刹禅院台地", [("bldg_shaolin_temple", 192, 168, 195, False), ("l2_pagoda_forest", 118, 232, 132, False), ("prop_pine_grove", 270, 228, 126, True)]),
        ("comp_desert_caravanserai", "西域驼队商栈", [("bldg_desert_town", 188, 176, 195, False), ("prop_oasis_palms", 112, 230, 128, False), ("prop_road_teahouse", 266, 230, 126, False)]),
        ("comp_immortal_summit", "仙峰玉阙道场", [("bldg_daoist_palace", 192, 165, 198, False), ("prop_cloud_mist", 125, 238, 160, False), ("prop_cloud_mist", 260, 240, 155, True)]),
        ("comp_abyss_citadel", "九幽魔域要塞", [("bldg_demon_citadel", 192, 168, 198, False), ("prop_jiuyou_rift", 120, 236, 142, False), ("prop_jiuyou_rift", 266, 238, 134, True)]),
        ("comp_sword_terrace", "剑阁试剑崖", [("bldg_sword_pavilion", 190, 166, 196, False), ("l2_pagoda_forest", 120, 234, 126, False), ("prop_pine_grove", 270, 228, 126, False)]),
        ("comp_buddha_precinct", "金顶佛刹圣境", [("bldg_vajra_temple", 188, 170, 194, False), ("bldg_liuli_pagoda", 264, 212, 146, False), ("prop_oasis_palms", 116, 234, 120, False)]),
        ("comp_ruin_sanctum", "上古残殿禁地", [("bldg_ancient_ruin", 192, 175, 194, False), ("l2_secret_cave", 122, 234, 132, False), ("prop_cloud_mist", 262, 232, 144, False)]),
        ("comp_steppe_camp", "金帐王庭大营", [("bldg_steppe_ordu", 192, 174, 200, False), ("prop_beacon_tower", 114, 230, 126, False), ("prop_beacon_tower", 270, 232, 122, True)]),
        ("comp_fengtian_plaza", "封天祭坛广场", [("bldg_fengtiantai", 192, 162, 198, False), ("prop_beacon_tower", 112, 236, 118, False), ("prop_beacon_tower", 272, 236, 118, True)]),
        ("comp_water_lane", "水乡长街石桥", [("bldg_water_city", 188, 172, 190, False), ("prop_stone_bridge", 126, 236, 132, False), ("prop_river_boat", 260, 240, 128, False)]),
        ("comp_city_gate_plaza", "城门瓮城广场", [("l2_mountain_gate", 192, 180, 190, False), ("prop_beacon_tower", 108, 224, 126, False), ("prop_beacon_tower", 276, 224, 126, True)]),
        ("comp_sutra_garden", "藏经林园精舍", [("l2_sutra_pavilion", 192, 168, 190, False), ("prop_bamboo_grove", 118, 234, 126, False), ("prop_pine_grove", 268, 232, 126, True)]),
        ("comp_dharma_court", "讲武演法校院", [("l2_dharma_hall", 190, 170, 192, False), ("l2_courtyard_quarters", 116, 234, 130, False), ("prop_pine_grove", 270, 232, 120, False)]),
        ("comp_yamen_complex", "府衙六扇门院", [("l2_imperial_yamen", 192, 172, 192, False), ("l2_courtyard_quarters", 264, 232, 130, True), ("l2_mountain_gate", 122, 236, 124, False)]),
        ("comp_pagoda_grove", "塔林松柏圣地", [("bldg_liuli_pagoda", 188, 162, 194, False), ("l2_pagoda_forest", 118, 232, 132, False), ("prop_pine_grove", 268, 232, 128, False)]),
        ("comp_secret_shrine", "禁地石窟秘殿", [("l2_secret_cave", 190, 180, 192, False), ("prop_pine_grove", 116, 228, 126, False), ("prop_cloud_mist", 258, 230, 146, False)]),
        ("comp_oasis_fort", "大漠绿洲驿堡", [("bldg_frontier_pass", 192, 174, 186, False), ("prop_oasis_palms", 116, 232, 126, False), ("prop_oasis_palms", 268, 234, 122, True)]),
        ("comp_island_array", "仙岛剑阵道台", [("bldg_sanxiao_array", 192, 172, 194, False), ("prop_cloud_mist", 122, 236, 148, False), ("prop_sea_junk", 266, 240, 124, False)]),
        ("comp_fusang_coast", "扶桑东海仙岸", [("bldg_fusang_tree", 190, 160, 196, False), ("prop_sea_junk", 122, 240, 124, True), ("prop_cloud_mist", 264, 230, 140, False)]),
        ("comp_qishan_court", "岐山封神祭场", [("bldg_qishan_altar", 192, 168, 196, False), ("prop_cloud_mist", 120, 234, 148, False), ("prop_pine_grove", 270, 234, 124, False)]),
        ("comp_jianmu_shrine", "建木登天圣台", [("bldg_jianmu_pillar", 192, 158, 200, False), ("prop_cloud_mist", 118, 234, 156, False), ("prop_cloud_mist", 268, 234, 156, True)]),
        ("comp_zangshen_cliff", "葬神大佛崖壁", [("bldg_zangshen_buddha", 192, 164, 198, False), ("prop_oasis_palms", 116, 236, 120, False), ("l2_secret_cave", 268, 234, 126, False)]),
        # 20 biome-themed compound blocks
        ("comp_snow_town_block", "北雪坊市院落", [("snow_prefecture_city", 188, 172, 190, False), ("snow_pine_grove", 116, 232, 128, False), ("snow_beacon_tower", 268, 230, 124, False)]),
        ("comp_snow_palace_ward", "北雪皇城内廷", [("snow_imperial_capital", 192, 168, 196, False), ("snow_mountain_gate", 120, 236, 128, False), ("snow_sutra_pavilion", 266, 224, 134, False)]),
        ("comp_snow_sect_peak", "北雪剑宗峰顶", [("snow_sword_pavilion", 192, 168, 196, False), ("snow_pine_grove", 114, 232, 126, False), ("prop_cloud_mist", 264, 234, 146, False)]),
        ("comp_snow_pass_fort", "北雪长城烽关", [("snow_frontier_pass", 192, 174, 192, False), ("snow_beacon_tower", 112, 228, 126, False), ("snow_courtyard_quarters", 266, 234, 128, False)]),
        ("comp_desert_market", "西域胡商集市", [("desert_prefecture_city", 188, 174, 190, False), ("prop_oasis_palms", 116, 232, 124, False), ("desert_courtyard_quarters", 266, 234, 130, False)]),
        ("comp_desert_temple", "西域密宗僧院", [("desert_shaolin_temple", 190, 170, 192, False), ("bldg_liuli_pagoda", 264, 222, 134, False), ("desert_mountain_gate", 120, 236, 124, False)]),
        ("comp_desert_pass", "西域大漠关堡", [("desert_frontier_pass", 192, 174, 192, False), ("desert_beacon_tower", 114, 228, 128, False), ("prop_oasis_palms", 268, 234, 122, False)]),
        ("comp_desert_manor", "西域豪族坞堡", [("desert_clan_manor", 192, 172, 192, False), ("desert_imperial_yamen", 122, 234, 128, False), ("desert_beacon_tower", 268, 232, 122, False)]),
        ("comp_jiangnan_water_ward", "江东水巷街坊", [("jiangnan_prefecture_city", 188, 172, 190, False), ("jiangnan_stone_bridge", 122, 238, 132, False), ("prop_river_boat", 264, 240, 128, False)]),
        ("comp_jiangnan_clan_estate", "江东望族园林", [("jiangnan_clan_manor", 192, 172, 192, False), ("prop_bamboo_grove", 116, 230, 128, False), ("jiangnan_stone_bridge", 266, 238, 124, False)]),
        ("comp_jiangnan_pavilion", "江东水榭琴阁", [("jiangnan_sutra_pavilion", 190, 168, 192, False), ("prop_bamboo_grove", 118, 234, 126, False), ("prop_river_boat", 264, 240, 126, True)]),
        ("comp_jiangnan_temple", "江东烟雨古刹", [("jiangnan_shaolin_temple", 190, 170, 192, False), ("jiangnan_pine_grove", 118, 232, 128, False), ("jiangnan_mountain_gate", 264, 236, 122, False)]),
        ("comp_celestial_palace_ward", "天界玉宇仙宫", [("celestial_imperial_capital", 192, 168, 198, False), ("prop_cloud_mist", 120, 238, 156, False), ("celestial_sutra_pavilion", 266, 224, 136, False)]),
        ("comp_celestial_gate", "天界南天牌阙", [("celestial_mountain_gate", 192, 172, 194, False), ("prop_cloud_mist", 116, 236, 152, False), ("prop_cloud_mist", 268, 236, 152, True)]),
        ("comp_celestial_hall", "天界紫微仙殿", [("celestial_main_hall", 192, 170, 196, False), ("celestial_beacon_tower", 118, 230, 124, False), ("celestial_beacon_tower", 266, 230, 124, True)]),
        ("comp_celestial_garden", "天界蟠桃仙苑", [("celestial_daoist_palace", 192, 168, 194, False), ("celestial_pine_grove", 118, 232, 128, False), ("prop_cloud_mist", 264, 236, 148, False)]),
        ("comp_abyssal_keep", "九幽幽冥王堡", [("abyssal_imperial_capital", 192, 168, 196, False), ("prop_jiuyou_rift", 120, 236, 138, False), ("abyssal_beacon_tower", 268, 228, 126, False)]),
        ("comp_abyssal_gate", "九幽鬼门雄关", [("abyssal_mountain_gate", 192, 174, 194, False), ("prop_jiuyou_rift", 118, 238, 134, False), ("prop_jiuyou_rift", 266, 238, 134, True)]),
        ("comp_abyssal_hall", "九幽森罗魔殿", [("abyssal_main_hall", 192, 170, 196, False), ("abyssal_sutra_pavilion", 122, 226, 134, False), ("prop_jiuyou_rift", 266, 236, 134, False)]),
        ("comp_abyssal_shrine", "九幽地藏古刹", [("abyssal_shaolin_temple", 192, 170, 194, False), ("abyssal_pine_grove", 118, 232, 126, False), ("bldg_liuli_pagoda", 266, 224, 132, False)]),
    ]
    records = []
    for sid, label, pieces in specs:
        canvas = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
        for sk, cx, cy, md, fl in pieces:
            paste_with_shadow(canvas, load_master(sk), cx, cy, md, fl)
        out = V5_SPRITES / f"{sid}.png"
        canvas.save(out, optimize=True)
        records.append((sid, label, "compound", out))
    return records


def make_stamp_sprites() -> list:
    """30 crisp Song-dynasty ink & mineral cartographic micro-stamps (supersampled 512->256 RGBA)."""
    INK = (46, 32, 20, 240)
    GOLD = (206, 162, 74, 245)
    CIN = (168, 46, 36, 245)
    JADE = (74, 138, 115, 240)
    WATER = (56, 118, 134, 235)
    PARCH = (232, 214, 176, 245)
    DARK = (32, 22, 36, 240)
    GHOST = (96, 204, 178, 235)

    def new_c():
        return Image.new("RGBA", (512, 512), (0, 0, 0, 0))

    def draw_flag(d, color, trim, txt_dot=True):
        d.line([(160, 420), (160, 96)], fill=INK, width=16)
        d.ellipse((146, 78, 174, 106), fill=GOLD, outline=INK, width=6)
        pts = [(168, 112), (370, 146), (332, 210), (370, 268), (168, 262)]
        d.polygon(pts, fill=color, outline=INK)
        d.line(pts + [pts[0]], fill=trim, width=8)
        if txt_dot:
            d.ellipse((232, 164, 286, 218), outline=trim, width=8)
            d.ellipse((248, 180, 270, 202), fill=trim)
        d.ellipse((116, 404, 204, 434), fill=(90, 70, 48, 120))

    def draw_tower(d, roof_col, body_col, tiers=2):
        d.ellipse((120, 392, 392, 436), fill=(46, 32, 20, 75))
        d.rectangle((176, 290, 336, 412), fill=body_col, outline=INK, width=8)
        for i in range(tiers):
            y = 290 - i * 86
            w = 196 - i * 32
            d.polygon([(256 - w, y), (256 + w, y), (256 + int(w * 0.65), y - 48), (256 - int(w * 0.65), y - 48)], fill=roof_col, outline=INK)
            d.line([(256 - w, y), (256 + w, y)], fill=GOLD, width=5)
            d.rectangle((256 - int(w * 0.5), y - 82, 256 + int(w * 0.5), y - 48), fill=body_col, outline=INK, width=6)
        d.rectangle((236, 344, 276, 412), fill=INK)

    stamps = []

    def build_one(sid, name, fn):
        c = new_c()
        d = ImageDraw.Draw(c)
        fn(d)
        out = c.resize((256, 256), Image.Resampling.LANCZOS)
        p = V5_SPRITES / f"{sid}.png"
        out.save(p, optimize=True)
        stamps.append((sid, name, "stamp", p))

    build_one("stamp_gate_north", "北城门楼印记", lambda d: draw_tower(d, (72, 92, 108, 245), PARCH, 2))
    build_one("stamp_gate_south", "南城门楼印记", lambda d: draw_tower(d, CIN, PARCH, 2))
    build_one("stamp_watchtower_corner", "城垣角楼", lambda d: draw_tower(d, (112, 86, 56, 245), PARCH, 3))
    build_one("stamp_bell_tower", "古刹钟楼", lambda d: draw_tower(d, GOLD, (132, 68, 52, 245), 2))
    build_one("stamp_drum_tower", "古刹鼓楼", lambda d: draw_tower(d, (150, 74, 46, 245), (122, 88, 60, 245), 2))

    def f_paifang(d):
        d.ellipse((96, 396, 416, 434), fill=(46, 32, 20, 70))
        for x in (136, 204, 308, 376):
            d.rectangle((x - 10, 178, x + 10, 412), fill=CIN, outline=INK, width=6)
        d.polygon([(84, 180), (428, 180), (394, 134), (118, 134)], fill=GOLD, outline=INK)
        d.rectangle((196, 180, 316, 232), fill=PARCH, outline=INK, width=6)
        d.line([(216, 206), (296, 206)], fill=CIN, width=10)
    build_one("stamp_paifang", "坊市牌坊", f_paifang)

    def f_market(d):
        for ox, col in [(136, CIN), (256, WATER), (372, GOLD)]:
            d.rectangle((ox - 54, 248, ox + 54, 342), fill=PARCH, outline=INK, width=6)
            d.polygon([(ox - 66, 250), (ox + 66, 250), (ox + 50, 198), (ox - 50, 198)], fill=col, outline=INK)
            d.line([(ox - 54, 290), (ox + 54, 290)], fill=INK, width=6)
    build_one("stamp_market_stalls", "街市货摊群", f_market)

    def f_lanterns(d):
        d.line([(92, 190), (420, 190)], fill=INK, width=10)
        for x in (148, 220, 292, 364):
            d.line([(x, 190), (x, 224)], fill=INK, width=6)
            d.ellipse((x - 24, 220, x + 24, 286), fill=CIN, outline=GOLD, width=6)
            d.line([(x, 286), (x, 318)], fill=GOLD, width=6)
    build_one("stamp_lantern_row", "朱红宫灯排", f_lanterns)

    def f_well(d):
        d.ellipse((136, 236, 376, 386), fill=(166, 152, 130, 245), outline=INK, width=10)
        d.ellipse((176, 260, 336, 356), fill=WATER, outline=INK, width=8)
        d.ellipse((212, 282, 268, 318), fill=(120, 184, 196, 190))
        d.rectangle((146, 146, 166, 292), fill=INK)
        d.rectangle((346, 146, 366, 292), fill=INK)
        d.polygon([(112, 162), (400, 162), (366, 118), (146, 118)], fill=CIN, outline=INK)
    build_one("stamp_courtyard_well", "庭院古井", f_well)

    def f_lotus(d):
        d.ellipse((86, 186, 426, 376), fill=WATER, outline=INK, width=10)
        d.ellipse((120, 212, 392, 348), outline=(146, 206, 212, 160), width=6)
        for cx, cy, r in [(184, 268, 34), (288, 296, 40), (336, 240, 28)]:
            d.pieslice((cx - r, cy - r, cx + r, cy + r), 20, 340, fill=JADE, outline=INK, width=4)
        for fx, fy in [(228, 242), (282, 266)]:
            d.ellipse((fx - 18, fy - 14, fx + 18, fy + 14), fill=(238, 156, 168, 245), outline=CIN, width=4)
    build_one("stamp_lotus_pond", "翡翠荷花池", f_lotus)

    def f_rockery(d):
        d.polygon([(118, 366), (148, 218), (222, 142), (272, 198), (336, 168), (398, 268), (378, 372)], fill=(142, 134, 120, 245), outline=INK)
        d.polygon([(176, 356), (222, 172), (264, 232), (294, 356)], fill=(178, 170, 152, 245), outline=INK)
        for cx, cy in [(164, 260), (242, 290), (322, 242)]:
            d.ellipse((cx - 18, cy - 12, cx + 18, cy + 12), fill=DARK)
    build_one("stamp_rockery_garden", "园林假山石", f_rockery)

    def f_pier(d):
        for x in (138, 216, 294, 372):
            d.rectangle((x - 10, 250, x + 10, 392), fill=(98, 66, 42, 245), outline=INK, width=6)
        d.rectangle((92, 224, 420, 268), fill=(178, 138, 92, 245), outline=INK, width=8)
        for x in range(118, 412, 34):
            d.line([(x, 226), (x, 266)], fill=INK, width=4)
        d.ellipse((98, 366, 414, 408), fill=(56, 118, 134, 120))
    build_one("stamp_wooden_pier", "临江木栈码头", f_pier)

    def f_ferry(d):
        d.ellipse((86, 286, 426, 376), fill=(56, 118, 134, 125))
        d.polygon([(108, 276), (404, 276), (366, 336), (146, 336)], fill=(166, 124, 78, 245), outline=INK)
        d.rectangle((196, 224, 316, 276), fill=PARCH, outline=INK, width=6)
        d.line([(316, 272), (382, 166)], fill=INK, width=8)
    build_one("stamp_ferry_raft", "渡口小舟", f_ferry)

    def f_lion(d):
        d.rectangle((146, 332, 366, 408), fill=(168, 154, 132, 245), outline=INK, width=8)
        d.ellipse((196, 190, 316, 338), fill=(198, 184, 158, 245), outline=INK, width=8)
        d.ellipse((214, 146, 298, 224), fill=(214, 200, 174, 245), outline=INK, width=8)
        d.ellipse((236, 266, 276, 306), fill=CIN, outline=INK, width=5)
    build_one("stamp_stone_lion", "守门石狮", f_lion)

    def f_fence(d):
        for y in (216, 326):
            d.line([(88, y), (424, y)], fill=(96, 126, 78, 245), width=16)
        for x in range(112, 412, 48):
            d.rectangle((x - 10, 152, x + 10, 382), fill=(116, 156, 86, 245), outline=INK, width=5)
    build_one("stamp_bamboo_fence", "竹篱庭院墙", f_fence)

    def f_burner(d):
        d.ellipse((160, 226, 352, 360), fill=(182, 138, 62, 245), outline=INK, width=8)
        for x in (192, 256, 320):
            d.rectangle((x - 12, 344, x + 12, 404), fill=(142, 102, 44, 245), outline=INK, width=5)
        d.arc((184, 92, 264, 212), 200, 340, fill=(228, 220, 200, 190), width=10)
        d.arc((248, 76, 328, 212), 200, 340, fill=(228, 220, 200, 190), width=10)
    build_one("stamp_incense_burner", "青铜大香炉", f_burner)

    def f_stele(d):
        d.rectangle((146, 344, 366, 406), fill=(154, 146, 130, 245), outline=INK, width=8)
        d.rounded_rectangle((186, 118, 326, 348), 32, fill=(188, 180, 162, 245), outline=INK, width=8)
        for x in (224, 256, 288):
            d.line([(x, 156), (x, 312)], fill=INK, width=6)
    build_one("stamp_stele_monument", "古碑石刻", f_stele)

    def f_swords(d):
        d.rectangle((120, 336, 392, 368), fill=(122, 82, 48, 245), outline=INK, width=6)
        d.rectangle((120, 232, 392, 254), fill=(122, 82, 48, 245), outline=INK, width=6)
        for x in (176, 256, 336):
            d.line([(x, 112), (x, 394)], fill=(214, 226, 236, 245), width=12)
            d.line([(x - 28, 188), (x + 28, 188)], fill=GOLD, width=10)
    build_one("stamp_sword_rack", "宗门剑架", f_swords)

    build_one("stamp_flag_jin", "大晋龙旗", lambda d: draw_flag(d, CIN, GOLD))
    build_one("stamp_flag_zhou", "北周玄旗", lambda d: draw_flag(d, (44, 54, 72, 245), GOLD))
    build_one("stamp_flag_shaolin", "少林禅旗", lambda d: draw_flag(d, (214, 164, 64, 245), CIN))
    build_one("stamp_flag_yuxu", "玉虚仙旗", lambda d: draw_flag(d, (54, 112, 164, 245), (242, 234, 206, 245)))
    build_one("stamp_flag_jiuyou", "九幽魔旗", lambda d: draw_flag(d, DARK, (206, 62, 58, 245)))

    def f_camp(d):
        for ox, sy in [(184, 280), (328, 304)]:
            d.polygon([(ox - 84, sy + 72), (ox + 84, sy + 72), (ox, sy - 68)], fill=PARCH, outline=INK)
            d.polygon([(ox - 24, sy + 72), (ox + 24, sy + 72), (ox, sy + 18)], fill=INK)
    build_one("stamp_desert_camp", "商队行营帐篷", f_camp)

    def f_snowpine(d):
        d.rectangle((242, 306, 270, 412), fill=(92, 64, 42, 245), outline=INK, width=6)
        for y, w in [(312, 134), (246, 108), (186, 82)]:
            d.polygon([(256 - w, y), (256 + w, y), (256, y - 92)], fill=(72, 108, 98, 245), outline=INK)
            d.polygon([(256 - int(w * 0.65), y - 34), (256 + int(w * 0.65), y - 34), (256, y - 92)], fill=(238, 244, 250, 245))
    build_one("stamp_snow_pine", "覆雪寒松", f_snowpine)

    def f_cloud_bridge(d):
        d.arc((88, 212, 424, 416), 190, 350, fill=GOLD, width=22)
        d.arc((88, 212, 424, 416), 190, 350, fill=PARCH, width=10)
        for cx, cy in [(120, 336), (392, 336), (256, 200)]:
            d.ellipse((cx - 48, cy - 26, cx + 48, cy + 26), fill=(246, 242, 228, 220))
    build_one("stamp_cloud_bridge", "天界云桥", f_cloud_bridge)

    def f_array(d):
        for r, col in [(176, GOLD), (132, WATER), (86, CIN)]:
            d.ellipse((256 - r, 256 - r, 256 + r, 256 + r), outline=col, width=10)
        for a in range(0, 360, 45):
            rad = math.radians(a)
            d.line([(256 + math.cos(rad) * 86, 256 + math.sin(rad) * 86), (256 + math.cos(rad) * 176, 256 + math.sin(rad) * 176)], fill=GOLD, width=6)
        d.ellipse((226, 226, 286, 286), fill=GOLD, outline=INK, width=6)
    build_one("stamp_spirit_array", "护山灵阵印", f_array)

    def f_buddha_lamp(d):
        d.ellipse((156, 332, 356, 398), fill=GOLD, outline=INK, width=8)
        d.rectangle((236, 256, 276, 336), fill=(182, 134, 52, 245), outline=INK, width=6)
        d.polygon([(256, 108), (308, 212), (256, 260), (204, 212)], fill=(255, 222, 118, 245), outline=CIN)
        d.ellipse((238, 186, 274, 228), fill=(255, 250, 220, 245))
    build_one("stamp_buddha_lamp", "佛前青灯", f_buddha_lamp)

    def f_ghost_lantern(d):
        d.line([(256, 86), (256, 168)], fill=INK, width=10)
        d.ellipse((178, 166, 334, 344), fill=DARK, outline=GHOST, width=12)
        d.ellipse((214, 214, 298, 296), fill=GHOST)
        d.line([(256, 344), (256, 412)], fill=GHOST, width=8)
    build_one("stamp_ghost_lantern", "九幽魂灯", f_ghost_lantern)

    def f_portal(d):
        for r, col in [(176, (66, 112, 184, 180)), (134, (112, 174, 242, 210)), (90, (238, 222, 176, 235)), (48, (255, 250, 232, 250))]:
            d.ellipse((256 - r, 256 - r, 256 + r, 256 + r), fill=col)
    build_one("stamp_portal_vortex", "界门星涡", f_portal)

    return stamps


def make_new_l2_terrains():
    specs = [
        ("l2_maoling_ground.jpg", V4_TERRAIN / "l2_langya_ground.jpg", (0.94, 1.04, 1.06), (2, 8, 10)),
        ("l2_yuhai_ground.jpg", V4_TERRAIN / "l2_jingangsi_ground.jpg", (1.06, 1.02, 0.90), (8, 8, -4)),
        ("l2_yedu_ground.jpg", V3_TERRAIN / "l2_shendu_ground.jpg", (1.02, 0.98, 0.92), (4, 2, -4)),
        ("l2_sixiushan_ground.jpg", V3_TERRAIN / "l2_xijiange_ground.jpg", (0.90, 1.06, 0.98), (-2, 8, 4)),
        ("l2_guangling_ground.jpg", V4_TERRAIN / "l2_changle_ground.jpg", (0.94, 1.02, 1.00), (-4, 6, 4)),
        ("l2_yuhuang_ground.jpg", V3_TERRAIN / "l2_yuxugong_ground.jpg", (1.04, 1.02, 1.08), (6, 4, 10)),
    ]
    out_list = []
    for fname, src, gain, lift in specs:
        im = Image.open(src).convert("RGB")
        arr = np.array(im).astype(np.float32)
        arr = arr * np.array(gain)[None, None, :] + np.array(lift)[None, None, :]
        out_p = V5_TERRAIN / fname
        Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB").save(out_p, quality=88)
        out_list.append(out_p)
    return out_list


def make_variant(im: Image.Image, state: str) -> Image.Image:
    if state == "normal":
        return im
    arr = np.array(im).astype(np.float32)
    rgb = arr[:, :, :3]
    alpha = arr[:, :, 3]
    if state == "damaged":
        lum = (0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2])[:, :, None]
        rgb = lum * 0.55 + rgb * 0.45
        rgb = rgb * np.array([1.15, 0.62, 0.56])[None, None, :] + np.array([18, -8, -8])[None, None, :]
    elif state == "sealed":
        lum = (0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2])[:, :, None]
        rgb = lum * 0.45 + rgb * 0.55
        rgb = rgb * np.array([0.68, 1.08, 1.02])[None, None, :] + np.array([0, 14, 16])[None, None, :]
        alpha = alpha * 0.82
    out = np.zeros_like(arr)
    out[:, :, :3] = np.clip(rgb, 0, 255)
    out[:, :, 3] = np.clip(alpha, 0, 255)
    return Image.fromarray(out.astype(np.uint8), "RGBA")


def pack_atlases(all_sprites: list):
    cell = 200
    cols = 8
    rows_per_page = 9
    per_page = cols * rows_per_page
    pages = []
    uv_index = {}
    for p_idx in range(0, len(all_sprites), per_page):
        chunk = all_sprites[p_idx:p_idx + per_page]
        page_num = (p_idx // per_page) + 1
        aw = cols * cell
        rows = math.ceil(len(chunk) / cols)
        ah = rows * cell
        atlas = Image.new("RGBA", (aw, ah), (0, 0, 0, 0))
        for i, rec in enumerate(chunk):
            cx = (i % cols) * cell
            cy = (i // cols) * cell
            im = Image.open(rec["abs_path"]).convert("RGBA")
            im.thumbnail((cell - 12, cell - 12), Image.Resampling.LANCZOS)
            ox = cx + (cell - im.width) // 2
            oy = cy + (cell - im.height) // 2
            atlas.alpha_composite(im, (ox, oy))
            uv_index[rec["id"]] = {"page": page_num, "x": ox, "y": oy, "w": im.width, "h": im.height}
        fname = f"world_sprites_atlas_v5_p{page_num}.png"
        atlas.save(V5_ATLAS / fname, optimize=True)
        pages.append({"page": page_num, "file": fname, "width": aw, "height": ah, "count": len(chunk)})
    meta = {"schema": "5.0", "total_sprites": len(all_sprites), "pages": pages, "uv": uv_index}
    (V5_ATLAS / "world_sprites_atlas_v5.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    return meta


def main():
    all_records = []
    # 1. Existing 40 master sprites
    for p in sorted(V3_SPRITES.glob("*.png")):
        sid = p.stem
        all_records.append((sid, MASTER_LABELS.get(sid, sid), "master", p))
    # 2. 80 biome-kit sprites
    biome_recs = make_biome_sprites()
    all_records.extend(biome_recs)
    # 3. 50 compound sprites
    comp_recs = make_compound_sprites()
    all_records.extend(comp_recs)
    # 4. 30 ink micro-stamps
    stamp_recs = make_stamp_sprites()
    all_records.extend(stamp_recs)
    # 5. 6 bespoke L2 terrain backdrops
    terrains = make_new_l2_terrains()

    # 6. Variants (normal/damaged/sealed) & LOD mipmaps (lod0/lod1/lod2) for ALL 200 sprites
    index_entries = []
    for sid, label, cat, abs_p in all_records:
        im = Image.open(abs_p).convert("RGBA")
        w, h = im.size
        alpha = np.array(im)[:, :, 3]
        tr = round(float((alpha < 20).mean()), 3)
        rel = abs_p.relative_to(ROOT).as_posix()
        for st in ("normal", "damaged", "sealed"):
            make_variant(im, st).save(V5_VARIANTS / st / f"{sid}.png", optimize=True)
        for lk, sz in (("lod0", 256), ("lod1", 128), ("lod2", 64)):
            cp = im.copy()
            cp.thumbnail((sz, sz), Image.Resampling.LANCZOS)
            cp.save(V5_LOD / lk / f"{sid}.png", optimize=True)
        index_entries.append({
            "id": sid,
            "name": label,
            "category": cat,
            "path": f"../{rel}",
            "abs_path": str(abs_p),
            "width": w,
            "height": h,
            "bytes": abs_p.stat().st_size,
            "transparent_ratio": tr,
        })

    atlas_meta = pack_atlases(index_entries)
    clean_entries = [{k: v for k, v in e.items() if k != "abs_path"} for e in index_entries]
    OUT_INDEX.write_text(json.dumps({
        "schema": "5.0",
        "counts": {
            "total": len(clean_entries),
            "master": sum(1 for e in clean_entries if e["category"] == "master"),
            "biome": len(biome_recs),
            "compound": len(comp_recs),
            "stamp": len(stamp_recs),
            "terrains_v5": len(terrains),
            "variants_v5": len(clean_entries) * 3,
            "lods_v5": len(clean_entries) * 3,
            "atlas_pages": len(atlas_meta["pages"]),
        },
        "sprites": clean_entries,
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"5x ASSET FACTORY OK: {len(clean_entries)} RGBA sprites | {len(clean_entries)*3} variants | {len(clean_entries)*3} LODs | {len(terrains)} v5 terrains | {len(atlas_meta['pages'])} atlas pages")


if __name__ == "__main__":
    main()
