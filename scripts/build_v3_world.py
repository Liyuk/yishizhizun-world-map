#!/usr/bin/env python3
"""Build 《一世之尊》 v3.0 Canon World Map Data & Independent Building Layer Manifest.

Key v3.0 upgrades:
- 100% grounded in the full original novel (8 volumes + 11 extras, 1,314 chapters).
- Protagonist squad timeline REMOVED per user request; focus on geography, buildings & all 16 small worlds.
- Every city, sect, clan, ruin & L2 single building binds to an isolated transparent RGBA sprite
  (`assets/v3/sprites/*.png`) and one of 4 toggleable building layers (`city`/`sect`/`clan`/`ruin`).
- 4 flagship Level-2 interior site maps mounted on EMPTY pure-terrain grounds (`assets/v3/terrain/l2_*_ground.jpg`).
- 33 clickable zones = 11 continuous real-world zones + 2 upper/lower + 4 hubs + 16 canon small worlds.
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_INDEX = ROOT / "data" / "world_index.json"
OUT_GRAPH = ROOT / "data" / "game_world_graph.json"
OUT_WEB_DATA = ROOT / "web" / "data.js"
SPRITES_DIR = ROOT / "assets" / "v3" / "sprites"

CANVAS_W = 6144
CANVAS_H = 4608
CX0, CY0, CW, CH = 992, 960, 4160, 2340  # Exact 16:9 centerpiece continent
LI_PER_PX = 3.0

# 16 small-world medallions: 8 left + 8 right, evenly spaced with ZERO overlap
SMALL_WORLD_BOXES = {
    "sw_yinhuangbao": [120, 120, 560, 495],
    "sw_shaohuashan": [120, 675, 560, 495],
    "sw_shier_xiangshen": [120, 1230, 560, 495],
    "sw_shenghuoshan": [120, 1785, 560, 495],
    "sw_jianhuang": [120, 2340, 560, 495],
    "sw_xiyou_lingshan": [120, 2895, 560, 495],
    "sw_zhenwu_tomb": [120, 3450, 560, 495],
    "sw_fengshen_xiyou": [120, 4005, 560, 495],
    "sw_shenmo_nujiang": [5464, 120, 560, 495],
    "sw_lanruo_heishan": [5464, 675, 560, 495],
    "sw_biyougong": [5464, 1230, 560, 495],
    "sw_xiyou_tianting": [5464, 1785, 560, 495],
    "sw_jiuyou_mochao": [5464, 2340, 560, 495],
    "sw_zhixu_qingwei": [5464, 2895, 560, 495],
    "sw_zhenkong": [5464, 3450, 560, 495],
    "sw_wanxiang_longtai": [5464, 4005, 560, 495],
}

FIXED_BOXES = {
    "heaven_nine_layers": [2160, 130, 1824, 560],
    "underworld_jiuyou": [2160, 3830, 1824, 560],
    "multiverse_samsara": [1050, 180, 560, 500],
    "multiverse_earth": [4534, 180, 560, 500],
    "multiverse_dungeons": [1050, 3850, 560, 500],
    "multiverse_worlds": [4534, 3850, 560, 500],
}

ROUTE_SPEED_LI_PER_DAY = {
    "imperial_road": 260,
    "mountain_trail": 120,
    "river_waterway": 340,
    "sea_route": 420,
    "dimensional_portal": 0,
}


def c_pt(u: float, v: float):
    """Normalized [0..1] point on centerpiece continent -> canvas px."""
    return [round(CX0 + CW * u), round(CY0 + CH * v)]


def box_pt(box, u: float, v: float):
    x, y, w, h = box
    return [round(x + w * u), round(y + h * v)]


def bezier_chain(pts, steps_per_seg=10):
    if len(pts) < 2:
        return pts
    if len(pts) == 2:
        (x1, y1), (x2, y2) = pts
        mx, my = (x1 + x2) / 2.0, (y1 + y2) / 2.0
        dx, dy = x2 - x1, y2 - y1
        dist = max(1.0, math.hypot(dx, dy))
        bend = min(70.0, dist * 0.14)
        cx, cy = mx - dy / dist * bend, my + dx / dist * bend
        pts = [(x1, y1), (cx, cy), (x2, y2)]
    out = []
    n = len(pts)
    for i in range(n - 1):
        p0 = pts[max(0, i - 1)]
        p1 = pts[i]
        p2 = pts[i + 1]
        p3 = pts[min(n - 1, i + 2)]
        for s in range(steps_per_seg):
            t = s / float(steps_per_seg)
            t2, t3 = t * t, t * t * t
            x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
            y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
            out.append([round(x), round(y)])
    out.append([round(pts[-1][0]), round(pts[-1][1])])
    return out


def polyline_len_px(pts):
    return sum(math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1))


def make_poi(pid, name, rid, category, building_layer, sprite, scale, local_xy, abs_xy, first_chapter, canon_note, faction="", has_interior=False, tier=2):
    # Game-runnable defaults derived from region & building category
    realm_map = {
        "zone_zhongzhou": "蓄气-外景", "zone_jiangdong": "蓄气-外景",
        "zone_huanzhou_longxi": "蓄气-开窍", "zone_beizhou": "开窍-外景",
        "zone_gezhou_hexi": "开窍-外景", "zone_hanhai": "开窍-外景",
        "zone_kunlun_snow": "外景-造化", "zone_lingshan": "外景-传说",
        "zone_south_wildlands": "开窍-法身", "zone_east_sea": "外景-造化",
        "zone_steppe": "开窍-法身", "heaven_nine_layers": "法身-传说",
        "underworld_jiuyou": "法身-造化", "multiverse_samsara": "全境界",
        "multiverse_earth": "全境界", "multiverse_dungeons": "全境界",
        "multiverse_worlds": "传说-彼岸",
        "sw_yinhuangbao": "蓄气", "sw_shaohuashan": "蓄气-开窍",
        "sw_shier_xiangshen": "开窍", "sw_shenghuoshan": "开窍-外景",
        "sw_jianhuang": "开窍-外景", "sw_xiyou_lingshan": "开窍巅峰-外景",
        "sw_zhenwu_tomb": "开窍-外景", "sw_fengshen_xiyou": "外景-传说",
        "sw_shenmo_nujiang": "外景", "sw_lanruo_heishan": "外景-法身",
        "sw_biyougong": "外景-传说", "sw_xiyou_tianting": "外景巅峰",
        "sw_jiuyou_mochao": "外景-传说", "sw_zhixu_qingwei": "法身-造化",
        "sw_zhenkong": "法身-彼岸", "sw_wanxiang_longtai": "外景-法身",
    }
    if category == "imperial_city":
        safety, services, courier = "安全区", ["车夫驿站", "客栈", "六扇门悬赏", "商行拍卖"], True
    elif category == "port":
        safety, services, courier = "安全区", ["渡口楼船", "车夫驿站", "客栈"], True
    elif category == "city":
        safety, services, courier = "安全区", ["车夫驿站", "客栈", "杂货药铺"], True
    elif category == "pass":
        safety, services, courier = "江湖中立", ["边关驿站", "巡防守军"], True
    elif category == "sect":
        safety, services, courier = "安全区", ["门派传功", "藏经/秘宝", "客栈"], (tier == 1)
    elif category == "clan":
        safety, services, courier = "安全区", ["世家拜帖", "商行"], False
    else:
        safety, services, courier = "险地争夺", ["秘境探索", "遗迹首领"], False
    if has_interior:
        services = list(dict.fromkeys(services + ["L2建筑群内图"]))
    return {
        "id": pid,
        "name": name,
        "region_id": rid,
        "category": category,
        "building_layer": building_layer,  # city | sect | clan | ruin
        "sprite": f"../assets/v3/sprites/{sprite}.png",
        "sprite_key": sprite,
        "sprite_scale": scale,
        "local_x": round(local_xy[0], 3),
        "local_y": round(local_xy[1], 3),
        "x": abs_xy[0],
        "y": abs_xy[1],
        "first_chapter": first_chapter,
        "canon_note": canon_note,
        "faction": faction,
        "has_interior": has_interior,
        "tier": tier,
        "recommended_realm": realm_map.get(rid, "开窍-外景"),
        "zone_safety": safety,
        "has_courier": courier,
        "services": services,
    }


def make_region(rid, name, short_name, layer, image_file, summary, subtitle, entry_type="陆路/水路", first_chapter="", zone_polygon=None, box=None, meta=None):
    r = {
        "id": rid,
        "name": name,
        "short_name": short_name,
        "layer": layer,
        "image_file_override": image_file,
        "summary": summary,
        "subtitle": subtitle,
        "entry_type": entry_type,
        "first_chapter": first_chapter,
        "zone_polygon": zone_polygon,
        "meta": meta or {},
    }
    if box:
        r["box"] = box
    return r


def build_regions():
    return [
        # --- 11 real-world continuous continent zones (using pure terrain real_world_terrain_v3.jpg) ---
        make_region(
            "zone_steppe", "草原与极北·金帐王庭", "草原极北", "real_world",
            "../assets/v3/terrain/real_world_terrain_v3.jpg",
            "真实界极北与北疆草原。古纳河入海口立大汗金帐王庭，巴彦谷毗邻多伦苏海，金帐下方旧阵暗通魔土九幽裂隙；更北为极北冰原、冰雪仙宫与魔君冰湖秘境。",
            "古纳河金帐 · 巴彦谷 · 魔土 · 极北冰原", "边关/草原", "第4卷第264章",
            zone_polygon=[[0.24, 0.03], [0.73, 0.03], [0.71, 0.21], [0.27, 0.21]],
            meta={"factions": ["草原金帐", "长生教（长圣山）", "冰原部族"], "lore": "原著无“突厥”称呼，核心王庭在古纳河入海口。"},
        ),
        make_region(
            "zone_beizhou", "北周·长乐与四大世家", "北周长乐", "real_world",
            "../assets/v3/terrain/real_world_terrain_v3.jpg",
            "与大晋并立的人族帝国。都城长乐（含封天台、飞雁湖、皇宫），另有陪京（曹氏）、卢龙（夏侯氏）、巨原（上官氏）、黎城及北周三大宗门纯阳宗、画眉山庄、藏剑楼、水月庵、影华庵。",
            "长乐封天台 · 陪京 · 纯阳宗 · 画眉山庄", "官道/雄关", "第1卷第3章",
            zone_polygon=[[0.36, 0.21], [0.68, 0.21], [0.67, 0.39], [0.39, 0.39]],
            meta={"factions": ["长乐高氏", "纯阳宗", "画眉山庄", "藏剑楼", "水月庵", "影华庵"], "lore": "第7卷高览于长乐筑封天台行封神礼。"},
        ),
        make_region(
            "zone_gezhou_hexi", "北周西陲·葛州与西凉", "葛州西凉", "real_world",
            "../assets/v3/terrain/real_world_terrain_v3.jpg",
            "大晋西州与北周葛州交界地带，东承中州与桓州，西出玉门关直入西域死亡瀚海。葛州崔氏在北（接壤西域），西凉司马氏在南，兼扼武凉码头水陆要冲。",
            "葛州崔氏 · 西凉城 · 武凉码头 · 玉门关", "雄关/商道", "第2卷第1章",
            zone_polygon=[[0.24, 0.21], [0.36, 0.21], [0.39, 0.44], [0.23, 0.44]],
            meta={"factions": ["葛州崔氏", "西凉司马氏", "西州水帮"], "lore": "第2卷第64章孟奇被逐出少林后经玉门关至武凉码头。"},
        ),
        make_region(
            "zone_zhongzhou", "中州·神都与莲台少林", "中州神都", "real_world",
            "../assets/v3/terrain/real_world_terrain_v3.jpg",
            "大晋皇朝中枢所在。国都神都（皇城、朱衣楼六扇门总衙、苏府、玉林苑、金水河底通九重天碎片）；江北莲台山（古名少华山）坐落佛门大宗少林寺；玉皇山玄天宗镇守光阴刀与凌霄遗迹。",
            "神都皇城 · 莲台山少林 · 玉皇山玄天宗", "官道/水路", "第1卷第1章",
            zone_polygon=[[0.39, 0.39], [0.64, 0.39], [0.62, 0.59], [0.39, 0.59]],
            meta={"factions": ["神都赵氏", "少林寺", "玄天宗", "平津崔氏", "六扇门"], "lore": "原著少林真山名为莲台山（古名少华山），无“少室山”。"},
        ),
        make_region(
            "zone_jiangdong", "江东·江州与蓬州", "江东水乡", "real_world",
            "../assets/v3/terrain/real_world_terrain_v3.jpg",
            "原著明确定义江东即江州与蓬州合称（又称江左）。江州含广陵（江东王氏祖宅）、茂陵、大兴、合川（大江帮总坛）、郢城、岁鬼山、临海、龙台古墓界；蓬州含琅琊（余湖阮氏）与静波城。",
            "广陵 · 茂陵 · 合川 · 琅琊 · 龙台", "水路/海港", "第1卷第8章",
            zone_polygon=[[0.62, 0.39], [0.81, 0.39], [0.82, 0.67], [0.60, 0.67]],
            meta={"factions": ["江东王氏", "琅琊阮氏", "大江帮", "东海剑庄（临海）", "海潮门"], "lore": "第3卷第124章详述江州与蓬州格局。"},
        ),
        make_region(
            "zone_huanzhou_longxi", "华洲与桓州·双剑与真武", "华桓二州", "real_world",
            "../assets/v3/terrain/real_world_terrain_v3.jpg",
            "按原著正文彻底校正：华洲（非环州）北有洗剑阁、南有真武派（宣武城/铜龙镇），阳夏扼四州之冲；桓州山多水恶，州府兼周郡郡城为邺都，辖邑城与四秀山（浣花剑派），与陇南接三山四水（秦山城/增贤门）。",
            "洗剑阁 · 真武山 · 邺都 · 邑城 · 四秀山", "山径/水路", "第1卷第6章",
            zone_polygon=[[0.31, 0.59], [0.60, 0.59], [0.58, 0.77], [0.30, 0.77]],
            meta={"factions": ["洗剑阁", "真武派", "浣花剑派", "周郡王氏", "增贤门"], "lore": "第2卷第64章明确洗剑阁在华洲北、真武派在华洲南。"},
        ),
        make_region(
            "zone_hanhai", "西域·死亡瀚海与绿洲诸国", "死亡瀚海", "real_world",
            "../assets/v3/terrain/real_world_terrain_v3.jpg",
            "出玉门关即入纵横万里的西域大漠。东缘堪离城、流沙集，深入经第一绿洲、车裂峡、播密（无忧谷）至车犁、关越、勃达、白山、鱼海（小江东）、贪汗（天海源）与邪岭（库尔扎山）；北有金裟绿洲顾家堡，西有哈勒、葬神沙漠、葬神山（金刚寺）与修罗寺。",
            "流沙集 · 播密 · 鱼海 · 贪汗 · 金刚寺", "大漠商道", "第2卷第1章",
            zone_polygon=[[0.04, 0.36], [0.31, 0.36], [0.31, 0.67], [0.04, 0.67]],
            meta={"factions": ["金刚寺", "修罗寺", "欢喜庙", "顾家堡", "瀚海马匪"], "lore": "原著无“流沙河”，西行东缘为流沙集。"},
        ),
        make_region(
            "zone_kunlun_snow", "昆仑玉虚与大雪山", "昆仑雪山", "real_world",
            "../assets/v3/terrain/real_world_terrain_v3.jpg",
            "西域北缘大雪山自无尽渊海延绵至玉门关，深处雪山派镇守九座太古仙尊古墓；昆仑山巅为上古元始天尊道场玉虚宫（含三十六古井与玉清殿），山脚城池设巍山派。",
            "大雪山 · 九古墓 · 昆仑玉虚宫 · 巍山派", "雪山天阶", "第1卷/第7卷",
            zone_polygon=[[0.03, 0.05], [0.28, 0.05], [0.24, 0.36], [0.03, 0.36]],
            meta={"factions": ["昆仑玉虚宫", "雪山派", "巍山派"], "lore": "第7卷孟奇重立玉虚宫，第8卷成为末日之舟起点。"},
        ),
        make_region(
            "zone_lingshan", "西极·灵山荒漠与无尽渊海", "西极渊海", "real_world",
            "../assets/v3/terrain/real_world_terrain_v3.jpg",
            "西域最西极之地，葬神沙漠与西极荒漠尽头直抵无尽渊海；修罗寺扼渊海东南，更西传有上古佛门灵山坠落遗迹感应之地（须与死亡任务中的大雷音寺灵山净土小世界区分）。",
            "西极荒漠 · 无尽渊海 · 灵山遗迹感应", "绝境/界门", "第2卷第1章",
            zone_polygon=[[0.03, 0.67], [0.24, 0.67], [0.24, 0.96], [0.03, 0.96]],
            meta={"factions": ["修罗寺", "西域诸国"], "lore": "与第3/5卷死亡任务之灵山净土分列互参。"},
        ),
        make_region(
            "zone_south_wildlands", "南荒·十万大山与南州", "南荒南州", "real_world",
            "../assets/v3/terrain/real_world_terrain_v3.jpg",
            "大晋以南苍莽蛮荒，多瘴气毒蛊与上古部族。北缘南州扼边（宁武、九罗、庐阳）；深入有元央部族、长蛇山永生谷（昊天镜残魄梦幻宫殿）、荒荡山、血衣教及兰柯寺显化秘径。",
            "南州 · 长蛇山永生谷 · 荒荡山 · 血衣教", "蛮荒山径", "第1卷第3章",
            zone_polygon=[[0.24, 0.77], [0.65, 0.77], [0.65, 0.97], [0.24, 0.97]],
            meta={"factions": ["血衣教", "元央部族", "南州世家"], "lore": "第4卷下孟奇探永生谷遇血海罗刹并遁入兰柯寺。"},
        ),
        make_region(
            "zone_east_sea", "东海·诸岛与海眼妖殿", "东海诸岛", "real_world",
            "../assets/v3/terrain/real_world_terrain_v3.jpg",
            "大晋江东以东无垠大海。近海望潮石；外海有潜离岛、离华岛（素女仙界入口）、三仙岛、东海剑庄（何家）、铁衣楼总楼；后期大周再立长门岛（凝碧峰），并含三霄岛、炎陵岛、东桑大岛、金鳌岛旧址与海眼妖皇殿；极南直通九幽归墟口。",
            "望潮石 · 离华岛 · 长门岛 · 海眼 · 三霄岛", "海路/界门", "第3卷第111章",
            zone_polygon=[[0.81, 0.21], [0.99, 0.21], [0.99, 0.96], [0.76, 0.96]],
            meta={"factions": ["东海剑庄", "铁衣楼总楼", "大周长门岛", "妖皇殿"], "lore": "第7-8卷东海成为对抗三霄诛仙阵与九幽极南口主战场。"},
        ),
        # --- 2 upper/lower realms ---
        make_region(
            "heaven_nine_layers", "九重天·天庭残骸与建木", "九重天", "upper_realm",
            "heaven_nine_layers.jpg",
            "上古天庭崩落后的九重天残骸，神都金水河底可潜入。含南天门残骸、蟠桃园（索命园）、天罚门（剐龙台/斩妖台）、三生殿（过去/今生/来世）、仙界天牢与最上层建木；三十三天外另存兜率宫与紫霄宫。",
            "南天门 · 蟠桃园 · 三生殿 · 天牢 · 建木", "界门/秘径", "第4卷第185章",
            box=FIXED_BOXES["heaven_nine_layers"],
            meta={"factions": ["上古天庭遗脉", "神话", "兜率宫"], "lore": "第4卷第185-201章及第7卷第127-145章核心舞台。"},
        ),
        make_region(
            "underworld_jiuyou", "九幽魔域·黄泉与阴世地府", "九幽地府", "lower_realm",
            "underworld_jiuyou.jpg",
            "诸天万界之下的毁灭魔域与阴曹冥府。含九幽黄泉、罗酆山黑狱、赤色山脉（齐正言与赵恒驻地）、他化自在天、生死原点（真武枯坐处）、冥海遗迹，以及阴世地藏净土与酆都鬼城。",
            "黄泉 · 罗酆黑狱 · 赤色山脉 · 生死原点", "界门/裂隙", "第4卷第302章",
            box=FIXED_BOXES["underworld_jiuyou"],
            meta={"factions": ["九幽魔界", "地藏净土", "酆都鬼城", "魔君"], "lore": "第7-8卷及番外九详细展现九幽九层与新纪元阴世地府。"},
        ),
        # --- 4 multiverse core hubs ---
        make_region(
            "multiverse_samsara", "六道轮回空间", "轮回空间", "multiverse",
            "multiverse_samsara.jpg",
            "连接诸天万界任务的白玉广场与中央光柱，内设兑换体系、跨界传送与善功榜，实由魔佛阿难、陆压、魔君、七杀道人等大能联手构建。",
            "白玉广场 · 中央光柱 · 诸界传送门", "轮回传送", "第1卷第8章",
            box=FIXED_BOXES["multiverse_samsara"],
        ),
        make_region(
            "multiverse_earth", "地球现代·道尊渡世宝筏", "现代地球", "multiverse",
            "multiverse_earth.jpg",
            "孟奇穿越前所在现代世界，第8卷揭晓实为上古道尊留下的“渡世宝筏”，其三十三天外高悬紫霄宫。",
            "现代都市 · 道尊宝筏 · 紫霄宫", "因果/穿越", "第1卷第1章",
            box=FIXED_BOXES["multiverse_earth"],
        ),
        make_region(
            "multiverse_dungeons", "诸天任务小世界总枢", "任务总枢", "multiverse",
            "multiverse_dungeons.jpg",
            "汇总六道轮回已建模的全部16个重点小世界与秘境，并索引风云、笑傲、天龙、三国等仅作世界观提及的碎片世界。",
            "16个精建模小世界 · 诸天碎片索引", "界门索引", "第1卷第9章",
            box=FIXED_BOXES["multiverse_dungeons"],
        ),
        make_region(
            "multiverse_worlds", "彼岸道场与妖族星域", "彼岸星域", "multiverse",
            "multiverse_worlds.jpg",
            "汇集西方极乐世界（八宝功德池）、东方琉璃净土、菩提灵台方寸山、扶桑古树界域、妖族星域（九头大圣遗府）、大赤天兜率宫等至高道场。",
            "极乐世界 · 扶桑古树 · 妖族星域 · 兜率宫", "彼岸道场", "第7卷/第8卷",
            box=FIXED_BOXES["multiverse_worlds"],
        ),
        # --- 16 independent canon small worlds (8 left + 8 right) ---
        make_region(
            "sw_yinhuangbao", "隐皇堡世界", "隐皇堡", "small_world",
            "sw_yinhuangbao.jpg",
            "首次团队轮回任务世界。地下洞穴暗藏机关毒雾，分东西石室救人与中央仿皇宫大殿决战隐皇堡堡主。",
            "首次团队任务 · 地下甬道 → 中央皇宫", "轮回任务", "第1卷第9章",
            box=SMALL_WORLD_BOXES["sw_yinhuangbao"],
        ),
        make_region(
            "sw_shaohuashan", "少华山少林世界", "少华山", "small_world",
            "sw_shaohuashan.jpg",
            "第二次团队轮回任务世界（北蛮朵儿察攻打少华山少林）。含官道茶铺、关河镇口、山脚客栈、大雄宝殿、后山赤色巨石密道与七层琉璃舍利塔。",
            "第二次任务 · 关河镇 → 密道 → 舍利塔", "轮回任务", "第1卷第28章",
            box=SMALL_WORLD_BOXES["sw_shaohuashan"],
        ),
        make_region(
            "sw_shier_xiangshen", "天定城·十二相神世界", "天定城", "small_world",
            "sw_shier_xiangshen.jpg",
            "第三次单人任务世界（后以轮回符重返）。横跨大江楼船、天定城（城主府/秋蝉堂/大悲寺/地牢冰窖），东行水路达宁城与长华寺。",
            "雪神宫与十二相神 · 宁城长华寺", "轮回任务", "第1卷第57章",
            box=SMALL_WORLD_BOXES["sw_shier_xiangshen"],
        ),
        make_region(
            "sw_shenghuoshan", "圣火山·魔坟世界", "魔坟世界", "small_world",
            "sw_shenghuoshan.jpg",
            "正邪阵营对抗任务世界。由风云庄出发经大漠边缘破庙与魔主神庙遗迹，踏入自成一界的魔坟（黑沙血月荒漠→黑峰→重叠石门→金色宫殿）与圣火山外围。",
            "风云庄 → 魔主神庙 → 魔坟核心", "阵营任务", "第2卷第11章",
            box=SMALL_WORLD_BOXES["sw_shenghuoshan"],
        ),
        make_region(
            "sw_jianhuang", "大安朝·剑皇魔后世界", "大安朝", "small_world",
            "sw_jianhuang.jpg",
            "协作任务世界（护送前元帅陆观入京）。含越西、江南官道、山神庙、裴水渡口、大安京师王侯坊及皇城勤政殿、太极殿、紫极阁。",
            "越西 → 裴水 → 大安京师紫极阁", "协作任务", "第3卷第16章",
            box=SMALL_WORLD_BOXES["sw_jianhuang"],
        ),
        make_region(
            "sw_xiyou_lingshan", "西游·灵山净土死亡任务", "灵山死亡", "small_world",
            "sw_xiyou_lingshan.jpg",
            "原著第一次死亡任务（西游八百年后）。绝非虚构流沙河，真实推进为：西牛贺洲残破大雷音寺古寺 → 西南山林突围 → 凌云渡褪凡胎 → 破碎石门与金箍棒 → 半塌大雄宝殿 → 灵山峰顶万佛大阵。",
            "古寺 → 凌云渡 → 金箍棒 → 大雄宝殿", "死亡任务", "第3卷第91章",
            box=SMALL_WORLD_BOXES["sw_xiyou_lingshan"],
        ),
        make_region(
            "sw_zhenwu_tomb", "九乡世界·真武疑冢", "真武疑冢", "small_world",
            "sw_zhenwu_tomb.jpg",
            "真武连环任务第一步（轮回符主动开启）。沿九乡红河谷经生死铁索桥入壁画甬道、双墓室、镇龙台（真武九憾石刻）至九龙铜棺主墓室。",
            "铁索桥 → 双墓室 → 镇龙台 → 铜棺", "连环任务", "第3卷第139章",
            box=SMALL_WORLD_BOXES["sw_zhenwu_tomb"],
        ),
        make_region(
            "sw_fengshen_xiyou", "封神世界", "封神世界", "small_world",
            "sw_fengshen_xiyou.jpg",
            "贯穿全书的顶级大千世界。含周地洛邑守藏室、蔡国、汉国博乐城、陈国上营城、齐国临淄、岐山封神台、封神昆仑玉虚宫与无垠星空（太阴/乌巢）。",
            "洛邑 → 陈齐列国 → 岐山 → 封神玉虚", "大千世界", "第4卷第86章",
            box=SMALL_WORLD_BOXES["sw_fengshen_xiyou"],
        ),
        make_region(
            "sw_shenmo_nujiang", "神魔世界·怒江两岸", "怒江神魔", "small_world",
            "sw_shenmo_nujiang.jpg",
            "第二次死亡任务世界（红衣军杜怀伤率十八路义军与朝廷对峙怒江）。含武帝城客栈、南岸义军大营、北岸朝廷邪魔大营、怒江西丘与决战江面。",
            "武帝城 → 怒江两岸 → 决战江面", "死亡任务", "第4卷第216章",
            box=SMALL_WORLD_BOXES["sw_shenmo_nujiang"],
        ),
        make_region(
            "sw_lanruo_heishan", "兰若寺·黑山老妖世界", "兰若黑山", "small_world",
            "sw_lanruo_heishan.jpg",
            "单人专属任务世界（寻回七杀碑）。内嵌真实古界与现代科技平行界双层结构：苍天宗 → 兰若寺与乱葬岗 → 昭圣山天师府 → 鬼村巨尸血海眼 → 现代苍穹游戏公司/安南监狱。",
            "兰若寺 → 昭圣山 → 血海眼 → 现代界", "专属任务", "第4卷第318章",
            box=SMALL_WORLD_BOXES["sw_lanruo_heishan"],
        ),
        make_region(
            "sw_biyougong", "碧游天·仙迹坊与侨夏州", "碧游仙迹", "small_world",
            "sw_biyougong.jpg",
            "隐秘组织“仙迹”总坛所在（多处真实界秘门联通），含仙迹坊中央玉柱与碧游宫；深处第十入口经仙见愁航道通往海外侨夏州新海城与九重封印山谷。",
            "仙迹坊 → 碧游宫 → 仙见愁 → 侨夏州", "仙迹枢纽", "第4卷第3/70章",
            box=SMALL_WORLD_BOXES["sw_biyougong"],
        ),
        make_region(
            "sw_xiyou_tianting", "西游·五指山天庭碎片", "五指山界", "small_world",
            "sw_juedao_ruins.jpg",
            "六道主线任务世界（五指山侧峰潜入天庭碎片）。依次推进：南天门残骸 → 天河白云长桥 → 天蓬浮岛兵营/水师铜门 → 巨树石阵 → 星空跃迁高老庄藏书阁。",
            "五指山 → 南天门 → 天河 → 高老庄", "主线任务", "第4卷第165章",
            box=SMALL_WORLD_BOXES["sw_xiyou_tianting"],
        ),
        make_region(
            "sw_jiuyou_mochao", "九幽魔潮侵蚀世界", "魔潮世界", "small_world",
            "sw_asura_demon.jpg",
            "传说小队主线任务世界（封印七条九幽缝隙）。含平乐城外第一缝隙、长宁城中心战区及颠倒悬空的黑峰魔皇爪秘境。",
            "平乐城缝隙 → 长宁城 → 颠倒黑峰", "传说任务", "第4卷第374章",
            box=SMALL_WORLD_BOXES["sw_jiuyou_mochao"],
        ),
        make_region(
            "sw_zhixu_qingwei", "止虚山与清微界", "止虚清微", "small_world",
            "sw_zhixu_qingwei.jpg",
            "高阶秘境双界。止虚山（外道六师秘境：真理之门→先天术数门→冰晶止步墙→宿命之河→祖师废墟）；清微界（破碎清微天：仙见愁→九碑通道→彼岸交战核心）。",
            "真理门 → 宿命河 → 仙见愁 → 彼岸战场", "至高秘境", "第7卷第32/47章",
            box=SMALL_WORLD_BOXES["sw_zhixu_qingwei"],
        ),
        make_region(
            "sw_zhenkong", "真空家乡（并阴曹地府）", "真空家乡", "small_world",
            "sw_zhenkong.jpg",
            "无生老母（金皇）开辟之彼岸神道净土，后期撤出真实界并融合封神榜镇压之阴曹地府托入混沌。含境界白莲圣殿、混沌阴曹融合域与六魂幡台。",
            "白莲圣殿 → 混沌阴曹 → 六魂幡台", "彼岸神土", "第4卷/第8卷",
            box=SMALL_WORLD_BOXES["sw_zhenkong"],
        ),
        make_region(
            "sw_wanxiang_longtai", "万象洞天与龙台古墓界", "洞天古墓", "small_world",
            "sw_yaojie.jpg",
            "汇总真实界内嵌的四大秘境洞天：鱼海森罗万象洞天（永周城/墨宫/万象殿）、江东龙台生死无常宗古墓界、南荒永生谷梦幻宫殿与极北冰湖魔君秘境。",
            "万象殿 · 龙台古墓 · 永生谷 · 冰湖", "内嵌洞天", "第4卷第23/367章",
            box=SMALL_WORLD_BOXES["sw_wanxiang_longtai"],
        ),
    ]


def build_pois():
    pois = []
    def add_c(pid, name, rid, cat, layer, sprite, scale, u, v, ch, note, faction="", has_int=False, tier=2):
        pois.append(make_poi(pid, name, rid, cat, layer, sprite, scale, (u, v), c_pt(u, v), ch, note, faction, has_int, tier))

    def add_b(pid, name, rid, box, cat, layer, sprite, scale, u, v, ch, note, faction="", tier=2):
        pois.append(make_poi(pid, name, rid, cat, layer, sprite, scale, (u, v), box_pt(box, u, v), ch, note, faction, False, tier))

    # --- Real World: 11 Zones ---
    # 1. 草原与极北
    add_c("poi_jinzhang", "古纳河金帐王庭", "zone_steppe", "imperial_city", "city", "bldg_steppe_ordu", 1.15, 0.54, 0.12, "第4卷第264章", "大汗古尔多王庭所在，坐落古纳河入海口；正邪大战中毁于战火。", "草原金帐", tier=1)
    add_c("poi_bayangu", "巴彦谷·多伦苏海", "zone_steppe", "pass", "city", "bldg_desert_town", 0.78, 0.42, 0.16, "第4卷第275章", "毗邻多伦苏海的草原重要谷地与牧部聚落。", "草原金帐")
    add_c("poi_changsheng_mt", "长圣山·长生天界入口", "zone_steppe", "sect", "sect", "bldg_daoist_palace", 0.85, 0.31, 0.10, "第4卷第373章", "长生教大满信仰圣地，通往长生天界。", "长生教")
    add_c("poi_motu", "魔土（九幽裂隙）", "zone_steppe", "dungeon", "ruin", "bldg_demon_citadel", 0.85, 0.61, 0.17, "第4卷第302章", "金帐下方旧阵秘道所通隔绝魔土，曾连九幽裂隙。", "魔教/九幽")
    add_c("poi_ice_palace", "极北冰雪仙宫", "zone_steppe", "dungeon", "ruin", "bldg_ancient_ruin", 0.88, 0.66, 0.08, "第4卷第309章", "极北万古冰原遗迹，魔君埋葬七窍冰魄心之青铜棺所在。", "魔君遗迹")

    # 2. 北周·长乐与四大世家
    add_c("poi_changle", "长乐（封天台·飞雁湖）", "zone_beizhou", "imperial_city", "city", "bldg_imperial_capital", 1.25, 0.52, 0.28, "第1卷第9章", "北周皇都，长乐高氏祖地；含皇宫、九层封天台与城外飞雁湖。", "长乐高氏", tier=1)
    add_c("poi_peijing", "陪京（曹氏祖宅）", "zone_beizhou", "city", "clan", "bldg_clan_manor", 0.90, 0.45, 0.33, "第4卷第156章", "北周重镇陪京，五大世家之一曹氏所在；城外飞雁山地仙湖藏真武秘藏。", "陪京曹氏")
    add_c("poi_chunyang", "纯阳宗", "zone_beizhou", "sect", "sect", "bldg_daoist_palace", 0.95, 0.59, 0.25, "第4卷第30章", "北周道门魁首，冲和道人山门所在，内设道德殿。", "纯阳宗", tier=1)
    add_c("poi_huamei", "画眉山庄", "zone_beizhou", "sect", "sect", "bldg_sword_pavilion", 0.90, 0.48, 0.24, "第1卷第3章", "“一心剑”陆大先生创立，叶玉琦执掌，紧邻石家堡与落魂涧。", "画眉山庄")
    add_c("poi_cangjian", "藏剑楼", "zone_beizhou", "sect", "sect", "bldg_sword_pavilion", 0.85, 0.62, 0.33, "第1卷第17章", "北周持剑六派之一，正邪大战毁于无面天魔与曹氏遗蜕。", "藏剑楼")
    add_c("poi_shuiyue", "水月庵", "zone_beizhou", "sect", "sect", "bldg_shaolin_temple", 0.82, 0.55, 0.36, "第1卷第3章", "佛门四大寺之一，位于北周，晏然昔年修行地。", "水月庵")
    add_c("poi_lulong", "卢龙（映月潭）", "zone_beizhou", "city", "clan", "bldg_clan_manor", 0.82, 0.65, 0.26, "第4卷第61章", "北周五大世家夏侯氏所在，城外映月潭设仙迹碧游天入口。", "卢龙夏侯氏")
    add_c("poi_licheng", "黎城·孤岭破庙", "zone_beizhou", "city", "city", "bldg_frontier_pass", 0.78, 0.41, 0.26, "第5卷第1章", "北周边境重镇，城北孤岭破庙乃第5卷十年隐居之地。", "北周")

    # 3. 葛州与西凉
    add_c("poi_gezhou", "葛州（崔氏）", "zone_gezhou_hexi", "city", "clan", "bldg_clan_manor", 0.88, 0.31, 0.27, "第4卷第239章", "北周五大世家葛州崔氏所在，北接西域、位于西凉之北。", "葛州崔氏")
    add_c("poi_xiliang", "西凉城（司马氏）", "zone_gezhou_hexi", "city", "clan", "bldg_prefecture_city", 0.90, 0.33, 0.37, "第3卷第2章", "大晋西州重镇，西凉司马氏镇守西疆防线。", "西凉司马氏")
    add_c("poi_yumenguan", "玉门关", "zone_gezhou_hexi", "pass", "city", "bldg_frontier_pass", 0.95, 0.26, 0.34, "第2卷第1章", "大晋与西域分野第一雄关，出关即入死亡瀚海。", "大晋边关", tier=1)
    add_c("poi_wuliang", "武凉城（水陆码头）", "zone_gezhou_hexi", "port", "city", "bldg_prefecture_city", 0.84, 0.36, 0.41, "第2卷第64章", "西州南北水陆枢纽，楼船顺江可达东南华洲。", "大晋西州")

    # 4. 中州·神都与莲台少林
    add_c("poi_shendu", "神都（大晋皇城）", "zone_zhongzhou", "imperial_city", "city", "bldg_imperial_capital", 1.32, 0.52, 0.47, "第1卷第9章", "大晋国都，中州核心；含皇城、六扇门朱衣楼、苏府、玉林苑，金水河底直通九重天碎片（双击步入 L2 皇城内图）。", "神都赵氏", has_int=True, tier=1)
    add_c("poi_shaolin", "莲台山·少林寺", "zone_zhongzhou", "sect", "sect", "bldg_shaolin_temple", 1.12, 0.44, 0.48, "第1卷第1章", "佛门四大寺之一，原著明写位于莲台山（古名少华山，绝非少室山）。含杂役院、武僧院、大雄宝殿、藏经阁、达摩院、菩提院、舍利塔与阿难净土石门（双击步入 L2 内图）。", "少林寺", has_int=True, tier=1)
    add_c("poi_yuhuang", "玉皇山·玄天宗", "zone_zhongzhou", "sect", "sect", "bldg_daoist_palace", 0.92, 0.48, 0.55, "第1卷第19章", "道家三宗之一，山脚地底连凌霄殿遗迹，供奉光阴刀。", "玄天宗")
    add_c("poi_pingjin", "平津（崔氏）", "zone_zhongzhou", "city", "clan", "bldg_clan_manor", 0.88, 0.59, 0.44, "第1卷第52章", "大晋最强世家平津崔氏祖地。", "平津崔氏")

    # 5. 江东·江州与蓬州
    add_c("poi_guangling", "广陵（江东王氏）", "zone_jiangdong", "imperial_city", "clan", "bldg_clan_manor", 1.04, 0.67, 0.47, "第3卷第124章", "江州名城，江东王氏祖宅所在，城内有越湖、小南湖与凤凰洲。", "江东王氏", tier=1)
    add_c("poi_maoling", "茂陵（东阳别府）", "zone_jiangdong", "city", "city", "bldg_water_city", 0.96, 0.63, 0.53, "第1卷第8章", "江州往西重镇，锦水大潮畔藏上古法身洞府“东阳别府”。", "大晋江州", tier=1)
    add_c("poi_hechuan", "合川（大江帮总坛）", "zone_jiangdong", "sect", "sect", "bldg_water_city", 0.88, 0.68, 0.56, "第3卷第148章", "大江要冲，天下六擘之一大江帮总坛所在。", "大江帮")
    add_c("poi_yingcheng", "郢城（慈安寺）", "zone_jiangdong", "city", "city", "bldg_water_city", 0.84, 0.72, 0.51, "第3卷第124章", "江东名城，内有楼外楼与铁衣楼江东楼，城外红枫山藏慈安寺。", "大晋江州")
    add_c("poi_linhai", "临海港", "zone_jiangdong", "port", "city", "bldg_prefecture_city", 0.88, 0.78, 0.56, "第4卷第112章", "江州与蓬州交界第二大海港，东海剑庄影响最深之中原城池。", "临海云家")
    add_c("poi_longtai", "龙台（古墓界入口）", "zone_jiangdong", "dungeon", "ruin", "bldg_demon_citadel", 0.88, 0.73, 0.62, "第3卷第124章", "上古人皇移山镇水患之地，深谷内藏生死无常宗龙台古墓界。", "生死无常宗")
    add_c("poi_langya", "琅琊（余湖阮氏）", "zone_jiangdong", "imperial_city", "clan", "bldg_clan_manor", 1.04, 0.79, 0.45, "第3卷第17章", "蓬州州城、天下第一大港，十四世家之一琅琊阮氏祖宅所在。", "琅琊阮氏", tier=1)
    add_c("poi_jingbo", "静波城（海潮门）", "zone_jiangdong", "city", "sect", "bldg_water_city", 0.80, 0.75, 0.42, "第4卷第133章", "蓬州海滨名城，海潮门驻地。", "海潮门")

    # 6. 华洲与桓州
    add_c("poi_xijiange", "华洲北·洗剑阁", "zone_huanzhou_longxi", "sect", "sect", "bldg_sword_pavilion", 1.08, 0.51, 0.63, "第1卷第6章", "持剑六派之首，位于华洲北方（第2卷第64章明证）；苏无名、江芷微师门（双击步入 L2 建筑群内图）。", "洗剑阁", has_int=True, tier=1)
    add_c("poi_zhenwu", "华洲南·真武派", "zone_huanzhou_longxi", "sect", "sect", "bldg_daoist_palace", 1.02, 0.50, 0.71, "第1卷第6章", "道门三宗之一，位于华洲南面（真武山）；南二十里为门户宣武城，西有铜龙镇。", "真武派", tier=1)
    add_c("poi_yangxia", "阳夏城", "zone_huanzhou_longxi", "city", "city", "bldg_prefecture_city", 0.84, 0.57, 0.64, "第3卷第113章", "华、宁、狄、中四州交界码头重镇，顺江一月可达江东茂陵。", "大晋华洲")
    add_c("poi_yedu", "邺都（桓州府·周郡）", "zone_huanzhou_longxi", "city", "city", "bldg_prefecture_city", 0.96, 0.40, 0.66, "第3卷第47章", "桓州州府兼周郡郡城，周郡王氏本家所在地，临邺水与玉带桥。", "周郡王氏", tier=1)
    add_c("poi_yicheng", "邑城（商水）", "zone_huanzhou_longxi", "city", "clan", "bldg_water_city", 0.80, 0.44, 0.70, "第3卷第47章", "紧邻邺都下游，城内唐、叶、凌、万四家并立。", "桓州邑城")
    add_c("poi_sixiushan", "四秀山·浣花剑派", "zone_huanzhou_longxi", "sect", "sect", "bldg_sword_pavilion", 0.88, 0.34, 0.72, "第3卷第51章", "桓州险峻山峰，持剑六派之一浣花剑派山门所在。", "浣花剑派")
    add_c("poi_qinshan", "秦山城（三山四水）", "zone_huanzhou_longxi", "city", "city", "bldg_frontier_pass", 0.80, 0.36, 0.62, "第3卷第1章", "陇、桓、华三州交界要冲，周边有增贤门与秦山剑派。", "三山四水")

    # 7. 西域·死亡瀚海与绿洲诸国
    add_c("poi_kanli", "堪离城", "zone_hanhai", "city", "city", "bldg_desert_town", 0.76, 0.28, 0.44, "第2卷第2章", "流沙集以东、连接大晋与西域边缘的绿洲城池。", "西域东缘")
    add_c("poi_liushaji", "流沙集", "zone_hanhai", "city", "city", "bldg_desert_town", 0.95, 0.25, 0.47, "第2卷第1章", "西入死亡瀚海最后一个集镇，内有“瀚海第一家”客栈；北侧小山顶埋玄悲两幼子。", "西域商旅", tier=1)
    add_c("poi_chelixia", "车裂峡", "zone_hanhai", "pass", "city", "bldg_frontier_pass", 0.76, 0.20, 0.47, "第2卷第42章", "流沙集西行通往播密的必经险峡。", "死亡瀚海")
    add_c("poi_bomi", "播密·无忧谷", "zone_hanhai", "dungeon", "ruin", "bldg_ancient_ruin", 0.92, 0.14, 0.46, "第2卷第41章", "瀚海险地之首，五条峡谷尽头藏古播密国都与无忧谷真武遗藏。", "播密遗迹", tier=1)
    add_c("poi_cheli", "车犁", "zone_hanhai", "city", "city", "bldg_desert_town", 0.74, 0.16, 0.52, "第2卷第45章", "通往播密的瀚海要道，元孟支盘踞处。", "死亡瀚海")
    add_c("poi_yuhai", "鱼海（小江东）", "zone_hanhai", "city", "city", "bldg_water_city", 0.94, 0.19, 0.56, "第2卷第45章", "瀚海南部核心绿洲湖城，白霸征仿江东风格修建；城内小院藏万象洞天入口。", "鱼海城", tier=1)
    add_c("poi_tanhan", "贪汗（天海源秘境）", "zone_hanhai", "sect", "ruin", "bldg_daoist_palace", 0.86, 0.23, 0.59, "第2卷第48章", "鱼海对岸多峡谷险地，可移动妖族秘境“天海源”曾停驻于此。", "天海源妖族")
    add_c("poi_xieling", "邪岭（库尔扎山）", "zone_hanhai", "dungeon", "ruin", "bldg_demon_citadel", 0.80, 0.25, 0.63, "第2卷第45章", "瀚海东南马匪总寨，原名库尔扎山，“邪刀”则罗居立营于此。", "瀚海马匪")
    add_c("poi_jinsha", "金裟绿洲（顾家堡）", "zone_hanhai", "city", "clan", "bldg_desert_town", 0.78, 0.17, 0.40, "第2卷第42章", "死亡瀚海北部绿洲，顾长青出身世家堡寨。", "顾家堡")
    add_c("poi_hale", "哈勒国都", "zone_hanhai", "city", "city", "bldg_desert_town", 0.86, 0.08, 0.50, "第2卷第2章", "死亡瀚海以西、葬神沙漠以东的西域绿洲大国，哭老人任国师。", "哈勒")
    add_c("poi_jingangsi", "葬神山·金刚寺", "zone_hanhai", "sect", "sect", "bldg_vajra_temple", 1.05, 0.08, 0.59, "第1卷第3章", "西域佛门四大寺之一，坐落葬神山，供奉《如来神掌》第五式。", "金刚寺", tier=1)

    # 8. 昆仑玉虚与大雪山
    add_c("poi_yuxugong", "昆仑·玉虚宫", "zone_kunlun_snow", "sect", "sect", "bldg_daoist_palace", 1.18, 0.15, 0.14, "第7卷第1章", "昆仑山巅元始天尊至高道场，含三十六古井与玉清殿（双击步入 L2 玉虚宫内图）。", "玉虚宫", has_int=True, tier=1)
    add_c("poi_weishan", "昆仑山脚·巍山派", "zone_kunlun_snow", "city", "city", "bldg_prefecture_city", 0.82, 0.18, 0.21, "第7卷第1章", "昆仑山脚繁华城池，巍山派在此广招飞升下界修士。", "巍山派")
    add_c("poi_xueshan", "大雪山·雪山派与九古墓", "zone_kunlun_snow", "sect", "sect", "bldg_sword_pavilion", 0.96, 0.10, 0.27, "第2卷第1章", "贯穿西域北缘的雪山派祖庭，深处镇守九座太古仙尊遗蜕古墓。", "雪山派", tier=1)

    # 9. 西极·灵山荒漠与无尽渊海
    add_c("poi_xiuluosi", "修罗寺", "zone_lingshan", "sect", "ruin", "bldg_demon_citadel", 0.92, 0.13, 0.72, "第2卷第40章", "位于雪山派最西无尽渊海东南侧，邪魔九道之一，“大阿修罗”蒙南坐镇。", "修罗寺")
    add_c("poi_zangshen_shamo", "葬神沙漠·欢喜庙", "zone_lingshan", "dungeon", "ruin", "bldg_vajra_temple", 0.86, 0.08, 0.80, "第2卷第1章", "纵横万里的西极葬神大漠，后期欢喜庙退守其中秘境。", "欢喜庙")
    add_c("poi_lingshan_ruin", "西极·灵山坠落遗迹感应地", "zone_lingshan", "dungeon", "ruin", "bldg_ancient_ruin", 1.00, 0.16, 0.88, "第1卷/第5卷", "西极荒漠深处与上古灵山因果遥相感应之古迹（区别于死亡任务之灵山净土小世界）。", "佛门古迹", tier=1)

    # 10. 南荒与南州
    add_c("poi_nanzhou", "南州州城（宁武/九罗）", "zone_south_wildlands", "city", "city", "bldg_prefecture_city", 0.88, 0.49, 0.80, "第7卷第16章", "大周与南荒交界重州，抵御南荒罗教与蛮荒大军的前哨。", "南州")
    add_c("poi_yongshenggu", "长蛇山·永生谷", "zone_south_wildlands", "dungeon", "ruin", "bldg_ancient_ruin", 0.92, 0.37, 0.86, "第4卷第203章", "长蛇山深处秘谷，古镜内藏昊天镜残魄梦幻宫殿。", "南荒秘境")
    add_c("poi_xueyijiao", "荒荡山·血衣教", "zone_south_wildlands", "sect", "ruin", "bldg_demon_citadel", 0.90, 0.56, 0.89, "第4卷第206章", "南荒左道魔门核心，万虫尊者与血海罗刹活动区域。", "血衣教")
    add_c("poi_lankesi", "兰柯寺（显化秘径）", "zone_south_wildlands", "sect", "sect", "bldg_shaolin_temple", 0.86, 0.31, 0.92, "第1卷第3章", "佛门四大寺之一，实为月摩尼光王菩萨净土，随缘显化无固定实址。", "兰柯寺")

    # 11. 东海诸岛
    add_c("poi_wangchaoshi", "望潮石（拍卖岛）", "zone_east_sea", "port", "city", "bldg_sea_island", 0.86, 0.84, 0.49, "第4卷第80章", "江东近海巨礁，曾举办轰动诸派的延寿丹药拍卖会。", "东海散修")
    add_c("poi_donghai_jianzhuang", "东海剑庄（何家）", "zone_east_sea", "sect", "sect", "bldg_sea_island", 0.98, 0.90, 0.43, "第3卷第111章", "持剑六派之一，何七与何九隐于东海岛屿。", "东海剑庄", tier=1)
    add_c("poi_lihuadao", "离华岛（素女仙界口）", "zone_east_sea", "dungeon", "ruin", "bldg_sea_island", 0.88, 0.88, 0.57, "第4卷第124章", "一显一隐的东海秘岛，内通九天玄女残片素女仙界。", "素女道")
    add_c("poi_changmendao", "长门岛（大周新都）", "zone_east_sea", "imperial_city", "city", "bldg_imperial_capital", 1.05, 0.91, 0.31, "第8卷第4章", "云海无间界最大岛屿，第8卷高览在此再立大周，含凝碧峰。", "东海大周", tier=1)
    add_c("poi_sanxiaodao", "三霄岛与炎陵岛", "zone_east_sea", "dungeon", "ruin", "bldg_ancient_ruin", 0.92, 0.93, 0.68, "第8卷第30章", "金皇亲持完整诛仙剑阵之战场，第8卷三圣联手破阵。", "罗教/截教")
    add_c("poi_haiyan", "东海海眼·妖皇殿", "zone_east_sea", "dungeon", "ruin", "bldg_daoist_palace", 0.95, 0.85, 0.75, "第4卷第291章", "海底深渊归墟之眼，连通妖族星域妖皇殿与封神世界。", "妖族")
    add_c("poi_jin_aodao", "金鳌岛旧址与极南口", "zone_east_sea", "dungeon", "ruin", "bldg_demon_citadel", 0.90, 0.90, 0.86, "第7卷第150章", "东海极南坍陷喷涌九幽魔气，旁邻灵宝天尊金鳌岛旧址。", "九幽/截教")

    # --- 18 extra v3.1 canonical transit cities / ferries / courier stations ---
    add_c("poi_juyuan", "巨原（乐黎城）", "zone_beizhou", "city", "clan", "bldg_clan_manor", 0.80, 0.45, 0.22, "第3卷第300章", "北周巨原郡乐黎城，五大世家上官氏祖地。", "巨原上官氏")
    add_c("poi_shijiabao", "石家堡·落魂涧", "zone_beizhou", "pass", "city", "bldg_frontier_pass", 0.72, 0.56, 0.22, "第4卷第239章", "邻近画眉山庄的北周边地堡寨与落魂涧。", "北周")
    add_c("poi_yuyuan_snow", "玉原雪山", "zone_beizhou", "dungeon", "ruin", "bldg_ancient_ruin", 0.76, 0.67, 0.21, "第3卷第304章", "卢龙以北极寒雪山，山顶冰屋隐居怪人黄粱。", "北周北境")
    add_c("poi_yinghua", "影华庵", "zone_beizhou", "sect", "sect", "bldg_shaolin_temple", 0.76, 0.46, 0.37, "第1卷第79章", "北周尼庵宗门，镇庵疗伤神功《救人经》，符真真俗家师门。", "影华庵")
    add_c("poi_ganzhou", "甘州（渊海缺口）", "zone_gezhou_hexi", "dungeon", "ruin", "bldg_ancient_ruin", 0.80, 0.27, 0.23, "第7卷第23章", "大周西北甘州北部，第7卷遭魔君一指摧毁化为新渊海。", "大周西北")
    add_c("poi_longyan", "秦州·龙岩城", "zone_zhongzhou", "pass", "city", "bldg_frontier_pass", 0.78, 0.42, 0.54, "第3卷第183章", "狄州与秦州交界山城，翻越龙岩山即赴少林莲台山。", "大晋秦州")
    add_c("poi_daxing", "大兴城", "zone_jiangdong", "city", "city", "bldg_water_city", 0.78, 0.65, 0.42, "第3卷第124章", "江州名城，曾被蒋横川用作东阳别府明面掩护。", "大晋江州")
    add_c("poi_changchuan", "长川（烟霞楼）", "zone_jiangdong", "city", "city", "bldg_water_city", 0.78, 0.69, 0.44, "第3卷第175章", "江东名城，内有烟霞楼、钟家祖宅与长川镖局。", "大晋江州")
    add_c("poi_wenan", "文安（天命观）", "zone_jiangdong", "city", "city", "bldg_water_city", 0.76, 0.67, 0.51, "第3卷第237章", "茂陵与郢城之间江东城池，天命观所在。", "大晋江州")
    add_c("poi_anjun", "安郡（品剑轩）", "zone_jiangdong", "city", "city", "bldg_prefecture_city", 0.78, 0.72, 0.57, "第3卷第273章", "郢城至吴郡龙台必经大郡，洗剑阁设品剑轩据点。", "洗剑阁分舵")
    add_c("poi_xuanwu", "宣武城（真武门户）", "zone_huanzhou_longxi", "city", "city", "bldg_prefecture_city", 0.78, 0.55, 0.73, "第3卷第11章", "真武山南二十里门户重镇，水路直通秦山城。", "真武派")
    add_c("poi_tonglong", "铜龙镇", "zone_huanzhou_longxi", "pass", "city", "bldg_desert_town", 0.72, 0.46, 0.74, "第3卷第11章", "真武山西侧小镇，镇外山丘尼庵为符真真削发处。", "华洲")
    add_c("poi_oasis1", "西行第一绿洲", "zone_hanhai", "pass", "city", "bldg_desert_town", 0.72, 0.22, 0.44, "第2卷第41章", "流沙集正西首个瀚海绿洲驿站，商旅补给必经。", "死亡瀚海")
    add_c("poi_guanyue", "关越·勃达·白山驿", "zone_hanhai", "pass", "city", "bldg_desert_town", 0.74, 0.14, 0.57, "第2卷第45章", "车犁至鱼海城南部路线串联的三处水源绿洲驿。", "死亡瀚海")
    add_c("poi_luorihai", "落日海（马匪哨）", "zone_hanhai", "pass", "ruin", "bldg_desert_town", 0.72, 0.20, 0.62, "第2卷第47章", "死亡瀚海南部马匪王弘势力所据小绿洲。", "瀚海马匪")
    add_c("poi_luyang", "南州·庐阳", "zone_south_wildlands", "city", "clan", "bldg_clan_manor", 0.80, 0.41, 0.80, "第7卷第122章", "南州名城，庐阳宋氏所在，九叶返阳草重要商埠。", "庐阳宋氏")
    add_c("poi_sanxiandao", "三仙岛", "zone_east_sea", "sect", "sect", "bldg_sea_island", 0.82, 0.94, 0.51, "第4卷第296章", "吴季真隐居之东海仙岛，临近海眼与素女仙界旧线索。", "东海散仙")
    add_c("poi_tieyilou", "铁衣楼总楼", "zone_east_sea", "sect", "sect", "bldg_sea_island", 0.82, 0.95, 0.38, "第4卷第107章", "隐匿东海岛屿的神秘杀手与情报组织总楼。", "铁衣楼")

    # --- Upper & Lower Realms ---
    bh = FIXED_BOXES["heaven_nine_layers"]
    add_b("poi_h_nantianmen", "南天门残骸", "heaven_nine_layers", bh, "pass", "ruin", "bldg_ancient_ruin", 0.88, 0.22, 0.60, "第4卷第166章", "九重天崩塌后残留的宏伟天门。")
    add_b("poi_h_pantao", "蟠桃园（索命园）", "heaven_nine_layers", bh, "dungeon", "ruin", "bldg_ancient_ruin", 0.82, 0.38, 0.36, "第4卷第188章", "满园妖异血桃与寿星残骸，暗藏大劫杀机。")
    add_b("poi_h_sansheng", "三生殿（今生镜）", "heaven_nine_layers", bh, "sect", "sect", "bldg_daoist_palace", 0.96, 0.54, 0.52, "第4卷第192章", "过去、今生、来世三殿核心，藏今生镜与三生玉碟。")
    add_b("poi_h_tianlao", "仙界天牢（轮回磨盘）", "heaven_nine_layers", bh, "dungeon", "ruin", "bldg_demon_citadel", 0.85, 0.71, 0.38, "第7卷第135章", "囚禁六天祖龙、最初金乌、鬼帝成汤与刑天之重地。")
    add_b("poi_h_jianmu", "九重天建木", "heaven_nine_layers", bh, "sect", "sect", "bldg_ancient_ruin", 0.90, 0.84, 0.58, "第7卷第145章", "撑天建木残干，通往诸天混沌与大道之树。")

    bu = FIXED_BOXES["underworld_jiuyou"]
    add_b("poi_u_huangquan", "九幽黄泉与石庙", "underworld_jiuyou", bu, "dungeon", "ruin", "bldg_ancient_ruin", 0.84, 0.18, 0.50, "第7卷第73章", "黄泉浊流贯通九幽，岸边立十八座青灰石庙。")
    add_b("poi_u_luofeng", "罗酆山与黑狱", "underworld_jiuyou", bu, "dungeon", "ruin", "bldg_demon_citadel", 0.95, 0.38, 0.38, "第7卷第5章", "阴曹地府六层漆黑死峰与幽冥镇狱之地。")
    add_b("poi_u_redmt", "赤色山脉（魔界营）", "underworld_jiuyou", bu, "imperial_city", "city", "bldg_demon_citadel", 0.92, 0.55, 0.58, "第7卷第101章", "齐正言与赵恒于九幽建立的教化结界。")
    add_b("poi_u_origin", "生死原点", "underworld_jiuyou", bu, "dungeon", "ruin", "bldg_ancient_ruin", 0.86, 0.74, 0.42, "第7卷第73章", "九幽最深近道之所，真武大帝曾枯坐其中。")
    add_b("poi_u_dizang", "阴世地藏净土", "underworld_jiuyou", bu, "sect", "sect", "bldg_vajra_temple", 0.88, 0.86, 0.62, "番外九", "新纪元阴世地府核心，玄悲菩萨坐镇中央莲台。")

    # --- 4 Multiverse Hubs ---
    add_b("poi_ms_plaza", "轮回白玉广场", "multiverse_samsara", FIXED_BOXES["multiverse_samsara"], "imperial_city", "ruin", "bldg_ancient_ruin", 0.90, 0.50, 0.50, "第1卷第8章", "六道轮回中枢广场与中央光柱。")
    add_b("poi_me_city", "现代都市与紫霄宫", "multiverse_earth", FIXED_BOXES["multiverse_earth"], "city", "city", "bldg_imperial_capital", 0.84, 0.50, 0.50, "第8卷第22章", "道尊渡世宝筏所在，三十三天外悬紫霄宫。")
    add_b("poi_md_hub", "诸天任务总索引", "multiverse_dungeons", FIXED_BOXES["multiverse_dungeons"], "sect", "ruin", "bldg_ancient_ruin", 0.82, 0.50, 0.50, "第1卷第9章", "索引16大精建模小世界与诸天碎片。")
    add_b("poi_mw_hub", "极乐·扶桑·兜率宫", "multiverse_worlds", FIXED_BOXES["multiverse_worlds"], "sect", "sect", "bldg_daoist_palace", 0.90, 0.50, 0.50, "第8卷第1章", "彼岸道场与妖族星域集群。")

    # --- 16 Small Worlds (each with 4-6 detailed canon POIs + independent sprites!) ---
    sw_defs = {
        "sw_yinhuangbao": [
            ("tunnel", "地下外围甬道", "pass", "ruin", "l2_secret_cave", 0.20, 0.72, "第1卷第9章", "进入隐皇堡的暗道入口，机关暗伏。"),
            ("fork", "东西分岔石室", "city", "ruin", "l2_courtyard_quarters", 0.42, 0.50, "第1卷第11章", "东侧石室与西侧毒气甬道，关押麻良翰、程永等人。"),
            ("hut", "约定汇合石屋", "city", "city", "bldg_prefecture_city", 0.76, 0.54, "第1卷第14章", "小队约定汇合处，清景遇袭后头颅被掷入此屋。"),
            ("palace", "中央仿皇宫大殿", "imperial_city", "city", "bldg_imperial_capital", 0.66, 0.25, "第1卷第16章", "隐皇堡堡主与毒兽盘踞的核心大殿。"),
        ],
        "sw_shaohuashan": [
            ("tea", "官道茶铺与夜林", "pass", "city", "bldg_frontier_pass", 0.24, 0.68, "第1卷第28章", "孟奇小队落脚遇袭、突围夺马之地。"),
            ("guanhe", "关河镇口", "city", "city", "bldg_prefecture_city", 0.32, 0.56, "第1卷第31章", "张远山诛杀“镇河洛”关浩然之处。"),
            ("inn", "少华山脚客栈", "city", "city", "bldg_water_city", 0.48, 0.72, "第1卷第33章", "林别雪遇害化为干尸之处。"),
            ("hall", "少华山大雄宝殿", "sect", "sect", "bldg_shaolin_temple", 0.56, 0.29, "第1卷第33章", "百变书生偷袭方丈心寂、朵儿察破山门之主战场。"),
            ("cave", "赤色巨石遗迹密道", "dungeon", "ruin", "l2_secret_cave", 0.72, 0.60, "第1卷第38章", "密道尽头刻阿难梵文与“情义善仁，莫入此门”石门。"),
            ("tower", "七层琉璃舍利塔", "sect", "sect", "l2_pagoda_forest", 0.78, 0.34, "第1卷第41章", "方丈心寂舍身击废朵儿察左臂的终局高峰。"),
        ],
        "sw_shier_xiangshen": [
            ("boat", "大江三层楼船", "port", "city", "bldg_water_city", 0.22, 0.62, "第1卷第57章", "杀“申猴”救段向非相识之人处。"),
            ("tianding", "天定城水门与城主府", "imperial_city", "city", "bldg_prefecture_city", 0.42, 0.48, "第1卷第60章", "设校场石台、西南地牢冰窖，藏雪神宫与崔栩亡妻青玉棺。"),
            ("qiuchan", "秋蝉堂与大悲寺", "sect", "sect", "l2_dharma_hall", 0.48, 0.68, "第1卷第67章", "雇十二相神绑人、白衣剑神洛青遭围攻之地。"),
            ("ningcheng", "宁城（东行水路）", "city", "city", "bldg_water_city", 0.70, 0.56, "第2卷第31章", "孟奇轮回符重返后东行购《易经》、战车婉秀之地。"),
            ("changhua", "长华寺藏经阁", "sect", "sect", "bldg_shaolin_temple", 0.66, 0.40, "第2卷第34章", "圆蒙大师留信“灵山何处寻？”，广场斩杀盖远。"),
        ],
        "sw_shenghuoshan": [
            ("fengyun", "风云庄", "city", "clan", "bldg_clan_manor", 0.18, 0.68, "第2卷第11章", "正道四大门派集结出发点。"),
            ("desert_temple", "大漠边缘魔主神庙", "dungeon", "ruin", "bldg_ancient_ruin", 0.36, 0.56, "第2卷第15章", "魔主三头六臂神像后藏地底魔气石门。"),
            ("black_sand", "魔坟黑沙血月荒漠", "dungeon", "ruin", "bldg_demon_citadel", 0.54, 0.66, "第2卷第20章", "魔坟内部自成一界，倒映外界。"),
            ("black_peak", "九霄神雷黑峰", "dungeon", "ruin", "l2_secret_cave", 0.64, 0.44, "第2卷第22章", "魔主残躯被九霄神雷矛精气钉住处，留“你来迟了”遗言。"),
            ("gold_palace", "魔峰绝顶金色宫殿", "sect", "ruin", "bldg_daoist_palace", 0.51, 0.26, "第2卷第25章", "藏天庭界碑与重叠石门幻境核心。"),
            ("volcano", "圣火山外围大军营", "pass", "city", "bldg_frontier_pass", 0.79, 0.64, "第2卷第27章", "四大门派与三大宝兵镇压魔坟退守外围。"),
        ],
        "sw_jianhuang": [
            ("yuexi", "越西与山神庙", "pass", "city", "bldg_frontier_pass", 0.20, 0.72, "第3卷第16章", "护送陆观起步，斩郑家四凶与剑将军。"),
            ("peishui", "裴水渡口", "port", "city", "bldg_water_city", 0.35, 0.62, "第3卷第22章", "初遇“邪君”关颖之处。"),
            ("capital", "大安京师（王侯坊）", "city", "city", "bldg_prefecture_city", 0.55, 0.56, "第3卷第27章", "含驿馆、潇湘楼、太子与四皇子府、洛水小院。"),
            ("palace", "京师皇城（勤政/太极殿）", "imperial_city", "city", "bldg_imperial_capital", 0.54, 0.42, "第3卷第34章", "皇帝装死与夺嫡政变中枢。"),
            ("zijige", "紫极阁", "sect", "ruin", "l2_sutra_pavilion", 0.34, 0.29, "第3卷第39章", "决杀邪君关颖、吸收魔尊天外陨晶处。"),
        ],
        "sw_xiyou_lingshan": [
            ("old_temple", "残破大雷音寺古寺", "sect", "ruin", "bldg_vajra_temple", 0.18, 0.68, "第3卷第91章", "西游八百年后降临点，凭匾额与小玉佛开启灵山门户。"),
            ("sw_forest", "西南山林突围战地", "pass", "ruin", "l2_secret_cave", 0.34, 0.54, "第3卷第97章", "遭遇三头黄牛怪与赤烈鸟妖绝境阻击。"),
            ("lingyundu", "灵山凌云渡", "port", "ruin", "bldg_water_city", 0.50, 0.42, "第3卷第102章", "以大雷音寺匾额渡河，全员褪去肉体凡胎。"),
            ("golden_staff", "破碎石门与金箍棒", "dungeon", "ruin", "bldg_ancient_ruin", 0.55, 0.58, "第3卷第104章", "外围山道镇压大圣与妖神之惊天遗迹。"),
            ("daxiong", "半塌大雄宝殿", "sect", "sect", "bldg_shaolin_temple", 0.56, 0.27, "第3卷第107章", "送罗汉僵尸圆寂、反杀奔波儿灞获“佛前青灯”。"),
            ("summit", "灵山峰顶万佛大阵", "dungeon", "ruin", "bldg_vajra_temple", 0.71, 0.24, "第5卷第21章", "魔佛阿难真身与五指山镇压终极之地。"),
        ],
        "sw_zhenwu_tomb": [
            ("valley", "九乡干涸红河谷", "pass", "ruin", "l2_secret_cave", 0.20, 0.72, "第3卷第139章", "九乡崇山深处进入疑冢前哨。"),
            ("bridge", "生死之界铁索桥", "pass", "ruin", "bldg_frontier_pass", 0.38, 0.56, "第3卷第140章", "碑刻“过者死，出者生”。"),
            ("chambers", "双墓室（水幕/空棺）", "dungeon", "ruin", "bldg_ancient_ruin", 0.56, 0.46, "第3卷第142章", "藏《太阴荡魔真诀》石碑与“得此缘，归此处”空棺。"),
            ("dragon_altar", "镇龙台（九憾石刻）", "sect", "ruin", "l2_pagoda_forest", 0.70, 0.62, "第3卷第144章", "盘旋忘情黑雾阶梯，刻真武大帝生平九憾。"),
            ("coffin", "九龙铜棺主墓室", "dungeon", "ruin", "bldg_demon_citadel", 0.78, 0.34, "第3卷第145章", "刻“斩一丝恶念替死，葬一世之身于此”与雷神壁画。"),
        ],
        "sw_fengshen_xiyou": [
            ("luoyi", "周地洛邑守藏室", "city", "city", "l2_sutra_pavilion", 0.18, 0.64, "第4卷第362章", "老聃（孟奇他我）点化公子羽、孔昭之地。"),
            ("chen_qi", "陈国上营与齐国临淄", "imperial_city", "city", "bldg_imperial_capital", 0.38, 0.52, "第4卷第88章", "孟奇墨家传道推新法、收齐桓公吕小白。"),
            ("qishan", "岐山封神台", "sect", "ruin", "bldg_ancient_ruin", 0.56, 0.70, "第8卷第27章", "封神榜显化与天帝重置历史之地。"),
            ("yuxu_fs", "封神昆仑玉虚宫", "sect", "sect", "bldg_daoist_palace", 0.74, 0.54, "第4卷第254章", "三十六口古井、四象殿与青铜门地球肉身所在。"),
            ("stars", "封神无垠星空", "dungeon", "ruin", "bldg_sea_island", 0.74, 0.27, "第5卷第24章", "显烈王六年斩过去未来证“不灭元始身”。"),
        ],
        "sw_shenmo_nujiang": [
            ("wudi", "武帝城客栈", "city", "city", "bldg_prefecture_city", 0.28, 0.54, "第4卷第216章", "神魔世界开局降临与探查情报之地。"),
            ("south_army", "怒江南岸十八路义军", "pass", "city", "bldg_steppe_ordu", 0.38, 0.72, "第4卷第219章", "镇世天王杜怀伤与红衣军主力营盘。"),
            ("north_army", "怒江北岸朝廷邪魔营", "dungeon", "ruin", "bldg_demon_citadel", 0.74, 0.32, "第4卷第222章", "朝廷与影王、闻景、仁圣帝君大营。"),
            ("west_hill", "怒江西丘", "pass", "ruin", "l2_secret_cave", 0.82, 0.42, "第4卷第228章", "双方高阶伏击与破局转折点。"),
            ("river", "决战怒江江面", "port", "ruin", "bldg_ancient_ruin", 0.66, 0.58, "第4卷第234章", "木雕跨界一剑斩断通天之路放逐神魔。"),
        ],
        "sw_lanruo_heishan": [
            ("cangtian", "苍天宗", "sect", "sect", "bldg_daoist_palace", 0.20, 0.68, "第4卷第318章", "任务初始历练宗门与闭关室。"),
            ("lanruo", "兰若寺与乱葬岗", "sect", "ruin", "bldg_shaolin_temple", 0.40, 0.50, "第4卷第320章", "燕赤霞、宁采臣、聂小倩与树妖姥姥交锋地。"),
            ("zhaosheng", "昭圣山天师府", "sect", "sect", "l2_main_hall", 0.61, 0.44, "第4卷第328章", "正道天师符箓重地。"),
            ("blood_eye", "鬼村巨尸血海眼", "dungeon", "ruin", "bldg_demon_citadel", 0.66, 0.66, "第4卷第335章", "黑山老妖真实巨尸魔身镇压处。"),
            ("modern", "现代苍穹游戏公司", "city", "city", "bldg_imperial_capital", 0.78, 0.44, "第4卷第338章", "南宫冲所在平行现代界，《黑山老妖》游戏源头。"),
        ],
        "sw_biyougong": [
            ("plaza", "仙迹坊中央玉柱", "city", "sect", "l2_pagoda_forest", 0.26, 0.66, "第4卷第3章", "“仙迹”成员匿名议事与兑换枢纽。"),
            ("biyou", "碧游宫正殿", "sect", "sect", "bldg_daoist_palace", 0.56, 0.44, "第4卷第70章", "冲和/叶玉琦主持仙迹总坛，内藏第十入口。"),
            ("xianjianchou", "仙见愁汪洋航道", "port", "ruin", "bldg_sea_island", 0.66, 0.62, "第4卷第71章", "通往海外侨夏州的险恶海域。"),
            ("qiaoxia", "侨夏州·新海城", "city", "city", "bldg_prefecture_city", 0.72, 0.45, "第4卷第73章", "海外巡抚府所在，大青根九重封印山谷在城外。"),
        ],
        "sw_xiyou_tianting": [
            ("five_finger", "五指山侧峰入口", "pass", "ruin", "l2_secret_cave", 0.18, 0.70, "第4卷第165章", "进入天庭碎片的隐秘山谷。"),
            ("south_gate", "南天门残骸", "pass", "ruin", "bldg_ancient_ruin", 0.34, 0.48, "第4卷第166章", "破败天门与守桥银甲天兵。"),
            ("tianhe", "天河白云长桥与水师", "port", "ruin", "bldg_sea_island", 0.56, 0.38, "第4卷第168章", "天蓬浮岛兵营、铜门广场与黄金战车。"),
            ("stone_maze", "巨树石阵迷宫", "dungeon", "ruin", "l2_pagoda_forest", 0.70, 0.62, "第4卷第172章", "大道之树吸收核心生机、遭砀山君追杀处。"),
            ("gaolao", "高老庄藏书阁", "city", "city", "l2_sutra_pavilion", 0.76, 0.34, "第4卷第176章", "星空跃迁脱险坠落处，拾得《道德经》。"),
        ],
        "sw_jiuyou_mochao": [
            ("pingle", "平乐城外第一缝隙", "city", "city", "bldg_prefecture_city", 0.24, 0.64, "第4卷第374章", "清除第一条九幽魔潮缝隙的起点。"),
            ("changning", "长宁城中心战区", "imperial_city", "city", "bldg_imperial_capital", 0.54, 0.50, "第4卷第377章", "齐正言、神话星主与羲齐聚博弈核心。"),
            ("black_peak", "颠倒黑峰魔皇爪秘境", "dungeon", "ruin", "bldg_demon_citadel", 0.70, 0.30, "第4卷第382章", "齐正言以“血穹苍”收走绝世神兵魔皇爪之地。"),
        ],
        "sw_zhixu_qingwei": [
            ("truth", "止虚山·真理与术数门", "pass", "sect", "l2_mountain_gate", 0.22, 0.66, "第7卷第47章", "外道六师秘境第一重先天术数考验。"),
            ("ice_wall", "冰晶止步墙与宿命河", "dungeon", "ruin", "bldg_ancient_ruin", 0.44, 0.40, "第7卷第50章", "需以神格与变数搅乱宿命方能渡河。"),
            ("zu_ruin", "祖师舍钦闭关废墟", "sect", "ruin", "l2_secret_cave", 0.56, 0.68, "第7卷第54章", "发现祖师魂灯未灭与青帝行踪线索。"),
            ("qingwei", "清微界彼岸交战核心", "dungeon", "ruin", "bldg_daoist_palace", 0.66, 0.44, "第7卷第32章", "元始与灵宝打破过去未来的彼岸残破战场。"),
        ],
        "sw_zhenkong": [
            ("border", "真空家乡境界光门", "pass", "sect", "l2_mountain_gate", 0.24, 0.60, "第8卷第12章", "神光白芒退入混沌之边界。"),
            ("white_lotus", "白莲圣殿", "imperial_city", "sect", "bldg_daoist_palace", 0.50, 0.36, "第8卷第12章", "无生老母（金皇）及顾小桑真空净土核心。"),
            ("hell_merge", "混沌阴曹融合域", "dungeon", "ruin", "bldg_demon_citadel", 0.70, 0.66, "第8卷第12章", "封神榜镇压之阴曹地府融入真空家乡。"),
            ("liuhun", "六魂幡台", "dungeon", "ruin", "bldg_ancient_ruin", 0.76, 0.34, "第8卷第47章", "末日之战金皇竖幡绝命反击处。"),
        ],
        "sw_wanxiang_longtai": [
            ("wanxiang", "万象洞天（永周城/墨宫）", "city", "city", "bldg_water_city", 0.51, 0.27, "第4卷第23章", "鱼海森罗万象门后秘界，含墨宫总坛与万象殿。"),
            ("longtai_tomb", "龙台古墓界（生死无常宗）", "dungeon", "ruin", "bldg_demon_citadel", 0.54, 0.62, "第4卷第367章", "江东龙台山谷内血黄古墓群与北极真龙棺。"),
            ("yongsheng", "南荒永生谷梦幻宫殿", "dungeon", "ruin", "bldg_ancient_ruin", 0.79, 0.35, "第4卷第208章", "长蛇山古镜内昊天镜残魄空间。"),
            ("ice_lake", "极北冰湖魔君秘境", "dungeon", "ruin", "l2_secret_cave", 0.30, 0.72, "第4卷第308章", "冰封裂隙下历代魔皇爪传人遗影。"),
        ],
    }

    for rid, items in sw_defs.items():
        box = SMALL_WORLD_BOXES[rid]
        for key, name, cat, layer, sprite, u, v, ch, note in items:
            add_b(f"poi_{rid}_{key}", name, rid, box, cat, layer, sprite, 0.72, u, v, ch, note)

    return pois


def build_routes(pois):
    pmap = {p["id"]: p for p in pois}
    routes = []

    def add_rt(rid, frm, to, rtype, label, bends=None):
        if frm not in pmap or to not in pmap:
            return
        p1, p2 = pmap[frm], pmap[to]
        ctrl = [[p1["x"], p1["y"]]]
        if bends:
            for u, v in bends:
                ctrl.append(c_pt(u, v) if p1["region_id"].startswith("zone_") and p2["region_id"].startswith("zone_") else [u, v])
        ctrl.append([p2["x"], p2["y"]])
        wps = bezier_chain(ctrl, steps_per_seg=8)
        dist_li = round(polyline_len_px(wps) * LI_PER_PX)
        spd = ROUTE_SPEED_LI_PER_DAY.get(rtype, 200)
        t_days = round(dist_li / spd, 1) if spd > 0 else 0
        if rtype == "imperial_road":
            cost, req, min_realm, w_state = max(1, round(dist_li / 120)), "官道车马", "蓄气", "常态开放"
        elif rtype == "river_waterway":
            cost, req, min_realm, w_state = max(2, round(dist_li / 95)), "楼船水运", "蓄气", "常态开放"
        elif rtype == "sea_route":
            cost, req, min_realm, w_state = max(8, round(dist_li / 60)), "海船渡海", "开窍", "常态开放"
        elif rtype == "mountain_trail":
            cost, req, min_realm, w_state = 0, "步行/轻功", "蓄气", "常态开放"
        else:
            cost, req, min_realm, w_state = 0, "界门信物/轮回印", "外景", "轮回/界门开启"
        routes.append({
            "id": rid,
            "from": frm,
            "to": to,
            "from_region": p1["region_id"],
            "to_region": p2["region_id"],
            "type": rtype,
            "label": label,
            "waypoints": wps,
            "distance_li": dist_li,
            "travel_days": t_days,
            "travel_cost_silver": cost,
            "requirement": req,
            "min_realm": min_realm,
            "world_state": w_state,
            "bidirectional": True,
        })

    # Real-world trunk roads (curved along terrain!)
    add_rt("rt_steppe_1", "poi_jinzhang", "poi_bayangu", "imperial_road", "草原牧道")
    add_rt("rt_steppe_2", "poi_bayangu", "poi_changsheng_mt", "mountain_trail", "圣山古道")
    add_rt("rt_steppe_3", "poi_jinzhang", "poi_motu", "mountain_trail", "金帐魔土暗道")
    add_rt("rt_steppe_4", "poi_jinzhang", "poi_ice_palace", "mountain_trail", "极北冰原径")
    add_rt("rt_steppe_zhou", "poi_bayangu", "poi_licheng", "mountain_trail", "北疆边关道")
    add_rt("rt_zhou_1", "poi_licheng", "poi_changle", "imperial_road", "长乐北驿道")
    add_rt("rt_zhou_2", "poi_changle", "poi_huamei", "mountain_trail", "画眉山径")
    add_rt("rt_zhou_3", "poi_changle", "poi_chunyang", "imperial_road", "纯阳仙道")
    add_rt("rt_zhou_4", "poi_changle", "poi_peijing", "imperial_road", "陪京御道")
    add_rt("rt_zhou_5", "poi_changle", "poi_lulong", "imperial_road", "卢龙官道")
    add_rt("rt_zhou_6", "poi_changle", "poi_cangjian", "imperial_road", "藏剑东道")
    add_rt("rt_zhou_7", "poi_changle", "poi_shuiyue", "imperial_road", "水月古道")
    add_rt("rt_zhou_shendu", "poi_shuiyue", "poi_shendu", "imperial_road", "晋周南北干道", [(0.54, 0.42)])
    add_rt("rt_gezhou_1", "poi_peijing", "poi_gezhou", "imperial_road", "葛州西道")
    add_rt("rt_gezhou_2", "poi_gezhou", "poi_xiliang", "imperial_road", "凉葛官道")
    add_rt("rt_gezhou_3", "poi_xiliang", "poi_yumenguan", "imperial_road", "出塞玉门道")
    add_rt("rt_gezhou_4", "poi_xiliang", "poi_wuliang", "imperial_road", "武凉驿道")
    add_rt("rt_wuliang_shaolin", "poi_wuliang", "poi_shaolin", "river_waterway", "西水东航", [(0.40, 0.44)])
    add_rt("rt_zhong_1", "poi_shendu", "poi_shaolin", "imperial_road", "神都莲台官道")
    add_rt("rt_zhong_2", "poi_shendu", "poi_yuhuang", "mountain_trail", "玉皇山道")
    add_rt("rt_zhong_3", "poi_shendu", "poi_pingjin", "imperial_road", "平津驰道")
    add_rt("rt_zhong_jd_1", "poi_pingjin", "poi_guangling", "river_waterway", "大江下水航道")
    add_rt("rt_zhong_jd_2", "poi_shendu", "poi_maoling", "river_waterway", "大江中游干道", [(0.58, 0.51)])
    add_rt("rt_zhong_hua", "poi_yuhuang", "poi_xijiange", "mountain_trail", "华洲北行山道")
    add_rt("rt_jd_1", "poi_guangling", "poi_maoling", "river_waterway", "江州水路")
    add_rt("rt_jd_2", "poi_maoling", "poi_hechuan", "river_waterway", "大江帮航道")
    add_rt("rt_jd_3", "poi_guangling", "poi_yingcheng", "river_waterway", "广郢漕运")
    add_rt("rt_jd_4", "poi_yingcheng", "poi_linhai", "imperial_road", "临海官道")
    add_rt("rt_jd_5", "poi_guangling", "poi_jingbo", "imperial_road", "蓬州北道")
    add_rt("rt_jd_6", "poi_jingbo", "poi_langya", "imperial_road", "琅琊大道")
    add_rt("rt_jd_7", "poi_linhai", "poi_langya", "sea_route", "江蓬近海航线")
    add_rt("rt_jd_8", "poi_hechuan", "poi_longtai", "river_waterway", "龙台秘水")
    add_rt("rt_hua_1", "poi_xijiange", "poi_zhenwu", "imperial_road", "华洲南北大道")
    add_rt("rt_hua_2", "poi_xijiange", "poi_yangxia", "imperial_road", "阳夏驿道")
    add_rt("rt_hua_3", "poi_yangxia", "poi_maoling", "river_waterway", "阳夏至茂陵江道")
    add_rt("rt_hua_4", "poi_zhenwu", "poi_yicheng", "river_waterway", "商水支流")
    add_rt("rt_hua_5", "poi_yicheng", "poi_yedu", "river_waterway", "雅河逆流")
    add_rt("rt_hua_6", "poi_yedu", "poi_sixiushan", "mountain_trail", "四秀山径")
    add_rt("rt_hua_7", "poi_yedu", "poi_qinshan", "imperial_road", "三山四水古道")
    add_rt("rt_hua_8", "poi_qinshan", "poi_wuliang", "river_waterway", "西凉南下水路")
    add_rt("rt_hua_nan", "poi_zhenwu", "poi_nanzhou", "imperial_road", "南州关道")
    add_rt("rt_nan_1", "poi_nanzhou", "poi_xueyijiao", "mountain_trail", "荒荡瘴道")
    add_rt("rt_nan_2", "poi_nanzhou", "poi_yongshenggu", "mountain_trail", "长蛇山径")
    add_rt("rt_nan_3", "poi_yongshenggu", "poi_lankesi", "mountain_trail", "兰柯显化禅径")

    # West Hanhai FULL canon route chain!
    add_rt("rt_wh_0", "poi_yumenguan", "poi_kanli", "imperial_road", "西出堪离道")
    add_rt("rt_wh_1", "poi_kanli", "poi_liushaji", "imperial_road", "流沙商道")
    add_rt("rt_wh_2", "poi_liushaji", "poi_chelixia", "mountain_trail", "瀚海西行线")
    add_rt("rt_wh_3", "poi_chelixia", "poi_bomi", "mountain_trail", "播密险径")
    add_rt("rt_wh_4", "poi_chelixia", "poi_cheli", "mountain_trail", "车犁支道")
    add_rt("rt_wh_5", "poi_cheli", "poi_yuhai", "imperial_road", "关越勃达白山线")
    add_rt("rt_wh_6", "poi_yuhai", "poi_tanhan", "river_waterway", "渡鱼海湖")
    add_rt("rt_wh_7", "poi_tanhan", "poi_xieling", "mountain_trail", "邪岭险径")
    add_rt("rt_wh_8", "poi_liushaji", "poi_jinsha", "mountain_trail", "北漠绿洲道")
    add_rt("rt_wh_9", "poi_bomi", "poi_hale", "imperial_road", "哈勒西商路")
    add_rt("rt_wh_10", "poi_hale", "poi_jingangsi", "mountain_trail", "葬神山佛道")
    add_rt("rt_wh_11", "poi_jingangsi", "poi_xiuluosi", "mountain_trail", "西极修罗径")
    add_rt("rt_wh_12", "poi_xiuluosi", "poi_zangshen_shamo", "mountain_trail", "葬神大漠道")
    add_rt("rt_wh_13", "poi_zangshen_shamo", "poi_lingshan_ruin", "mountain_trail", "西极古迹线")
    add_rt("rt_kl_1", "poi_yumenguan", "poi_weishan", "mountain_trail", "雪山北麓道")
    add_rt("rt_kl_2", "poi_weishan", "poi_yuxugong", "mountain_trail", "昆仑仙阶")
    add_rt("rt_kl_3", "poi_weishan", "poi_xueshan", "mountain_trail", "大雪山古道")
    add_rt("rt_kl_4", "poi_xueshan", "poi_jinsha", "mountain_trail", "雪漠古径")

    # East Sea routes
    add_rt("rt_sea_1", "poi_langya", "poi_donghai_jianzhuang", "sea_route", "剑庄海路")
    add_rt("rt_sea_2", "poi_langya", "poi_changmendao", "sea_route", "长门航线")
    add_rt("rt_sea_3", "poi_linhai", "poi_wangchaoshi", "sea_route", "望潮海航")
    add_rt("rt_sea_4", "poi_wangchaoshi", "poi_lihuadao", "sea_route", "离华隐航")
    add_rt("rt_sea_5", "poi_lihuadao", "poi_sanxiaodao", "sea_route", "三霄航道")
    add_rt("rt_sea_6", "poi_sanxiaodao", "poi_haiyan", "sea_route", "海眼深航")
    add_rt("rt_sea_7", "poi_haiyan", "poi_jin_aodao", "sea_route", "极南归墟航道")

    # v3.1 extra transit routes (guarantees 100% connectivity & zero islands)
    add_rt("rt_v31_1", "poi_changle", "poi_juyuan", "imperial_road", "巨原北道")
    add_rt("rt_v31_2", "poi_huamei", "poi_shijiabao", "mountain_trail", "落魂涧山径")
    add_rt("rt_v31_3", "poi_shijiabao", "poi_chunyang", "imperial_road", "北疆驿路")
    add_rt("rt_v31_4", "poi_lulong", "poi_yuyuan_snow", "mountain_trail", "玉原雪径")
    add_rt("rt_v31_5", "poi_peijing", "poi_yinghua", "imperial_road", "影华驿道")
    add_rt("rt_v31_6", "poi_gezhou", "poi_ganzhou", "mountain_trail", "甘葛残道")
    add_rt("rt_v31_7", "poi_shaolin", "poi_longyan", "mountain_trail", "龙岩古道")
    add_rt("rt_v31_8", "poi_longyan", "poi_xijiange", "mountain_trail", "秦华山径")
    add_rt("rt_v31_9", "poi_guangling", "poi_daxing", "river_waterway", "大兴支航")
    add_rt("rt_v31_10", "poi_daxing", "poi_changchuan", "imperial_road", "长川官道")
    add_rt("rt_v31_11", "poi_changchuan", "poi_jingbo", "imperial_road", "江蓬驿路")
    add_rt("rt_v31_12", "poi_maoling", "poi_wenan", "river_waterway", "文安漕运")
    add_rt("rt_v31_13", "poi_wenan", "poi_yingcheng", "imperial_road", "郢安驿道")
    add_rt("rt_v31_14", "poi_yingcheng", "poi_anjun", "imperial_road", "安郡大道")
    add_rt("rt_v31_15", "poi_anjun", "poi_longtai", "river_waterway", "龙台水径")
    add_rt("rt_v31_16", "poi_zhenwu", "poi_xuanwu", "imperial_road", "宣武官道")
    add_rt("rt_v31_17", "poi_xuanwu", "poi_yangxia", "river_waterway", "宣阳水路")
    add_rt("rt_v31_18", "poi_zhenwu", "poi_tonglong", "mountain_trail", "铜龙镇径")
    add_rt("rt_v31_19", "poi_tonglong", "poi_yicheng", "mountain_trail", "桓华山道")
    add_rt("rt_v31_20", "poi_liushaji", "poi_oasis1", "mountain_trail", "第一绿洲驿")
    add_rt("rt_v31_21", "poi_oasis1", "poi_chelixia", "mountain_trail", "峡前荒道")
    add_rt("rt_v31_22", "poi_cheli", "poi_guanyue", "imperial_road", "关越勃达线")
    add_rt("rt_v31_23", "poi_guanyue", "poi_yuhai", "imperial_road", "白山鱼海道")
    add_rt("rt_v31_24", "poi_guanyue", "poi_luorihai", "mountain_trail", "落日海沙径")
    add_rt("rt_v31_25", "poi_luorihai", "poi_xieling", "mountain_trail", "邪岭南径")
    add_rt("rt_v31_26", "poi_nanzhou", "poi_luyang", "imperial_road", "庐阳商道")
    add_rt("rt_v31_27", "poi_donghai_jianzhuang", "poi_sanxiandao", "sea_route", "三仙海航")
    add_rt("rt_v31_28", "poi_changmendao", "poi_tieyilou", "sea_route", "铁衣隐航")
    add_rt("rt_v31_29", "poi_tieyilou", "poi_donghai_jianzhuang", "sea_route", "外海环航")

    # v3.3 Astra Round 1 P0: Redundant strategic loop routes (eliminates tree-like bottlenecks!)
    add_rt("rt_loop_01", "poi_shaolin", "poi_pingjin", "imperial_road", "晋中东驰道")
    add_rt("rt_loop_02", "poi_shaolin", "poi_peijing", "imperial_road", "莲台陪京北道")
    add_rt("rt_loop_03", "poi_yuhuang", "poi_yangxia", "imperial_road", "玉皇阳夏干道")
    add_rt("rt_loop_04", "poi_yuhuang", "poi_wuliang", "river_waterway", "西川东航")
    add_rt("rt_loop_05", "poi_xiliang", "poi_shaolin", "imperial_road", "西凉中州官道")
    add_rt("rt_loop_06", "poi_maoling", "poi_guangling", "imperial_road", "江州陆路官道")
    add_rt("rt_loop_07", "poi_daxing", "poi_pingjin", "imperial_road", "平兴北驿")
    add_rt("rt_loop_08", "poi_yingcheng", "poi_langya", "imperial_road", "郢琅东大道")
    add_rt("rt_loop_09", "poi_anjun", "poi_linhai", "imperial_road", "安临官道")
    add_rt("rt_loop_10", "poi_xijiange", "poi_yicheng", "mountain_trail", "华桓古径")
    add_rt("rt_loop_11", "poi_qinshan", "poi_yongshenggu", "mountain_trail", "三山南荒道")
    add_rt("rt_loop_12", "poi_yicheng", "poi_luyang", "imperial_road", "邑庐南驿")
    add_rt("rt_loop_13", "poi_chelixia", "poi_jinsha", "mountain_trail", "北漠穿沙径")
    add_rt("rt_loop_14", "poi_yuhai", "poi_jingangsi", "mountain_trail", "鱼海西佛道")
    add_rt("rt_loop_15", "poi_tanhan", "poi_kanli", "mountain_trail", "瀚海东返线")
    add_rt("rt_loop_16b", "poi_bomi", "poi_jinsha", "mountain_trail", "播金北沙径")
    add_rt("rt_loop_17", "poi_juyuan", "poi_bayangu", "mountain_trail", "巨原出塞道")
    add_rt("rt_loop_18", "poi_lulong", "poi_jinzhang", "mountain_trail", "卢龙北牧径")
    add_rt("rt_loop_19", "poi_cangjian", "poi_pingjin", "imperial_road", "藏平南道")
    add_rt("rt_loop_20", "poi_sanxiandao", "poi_lihuadao", "sea_route", "三仙离华航")
    add_rt("rt_loop_21", "poi_jingbo", "poi_changmendao", "sea_route", "静波长门航")
    add_rt("rt_loop_22", "poi_xieling", "poi_lankesi", "mountain_trail", "邪岭南禅径")
    add_rt("rt_loop_23", "poi_hale", "poi_xueshan", "mountain_trail", "哈勒北雪道")
    add_rt("rt_loop_24", "poi_hechuan", "poi_nanzhou", "river_waterway", "江州南州漕运")

    # Upper/Lower internal routes
    for a, b, lbl in [
        ("poi_h_nantianmen", "poi_h_pantao", "天门废道"),
        ("poi_h_pantao", "poi_h_sansheng", "三生神径"),
        ("poi_h_sansheng", "poi_h_tianlao", "天牢密廊"),
        ("poi_h_tianlao", "poi_h_jianmu", "建木古径"),
        ("poi_u_huangquan", "poi_u_luofeng", "黄泉引路"),
        ("poi_u_luofeng", "poi_u_redmt", "罗酆魔道"),
        ("poi_u_redmt", "poi_u_origin", "原点险径"),
        ("poi_u_origin", "poi_u_dizang", "地藏净土径"),
    ]:
        add_rt(f"rt_{a}_{b}", a, b, "mountain_trail", lbl)

    # Small world internal exploration routes (sequential)
    sw_order = {}
    for p in pois:
        if p["region_id"].startswith("sw_"):
            sw_order.setdefault(p["region_id"], []).append(p["id"])
    for rid, pids in sw_order.items():
        for i in range(len(pids) - 1):
            add_rt(f"rt_{rid}_{i}", pids[i], pids[i + 1], "mountain_trail", "界内推进路径")

    # Dimensional portals strictly to canonical entry hubs!
    add_rt("p_sd_h", "poi_shendu", "poi_h_nantianmen", "dimensional_portal", "金水河底→九重天碎片")
    add_rt("p_motu_u", "poi_motu", "poi_u_redmt", "dimensional_portal", "魔土裂隙→九幽")
    add_rt("p_sea_u", "poi_jin_aodao", "poi_u_huangquan", "dimensional_portal", "东海极南口→九幽")
    add_rt("p_sd_ms", "poi_shendu", "poi_ms_plaza", "dimensional_portal", "轮回接引")
    add_rt("p_sl_ms", "poi_shaolin", "poi_ms_plaza", "dimensional_portal", "轮回接引")
    add_rt("p_ms_me", "poi_ms_plaza", "poi_me_city", "dimensional_portal", "道尊因果")
    add_rt("p_ms_md", "poi_ms_plaza", "poi_md_hub", "dimensional_portal", "轮回总枢直连")
    add_rt("p_yx_mw", "poi_yuxugong", "poi_mw_hub", "dimensional_portal", "昆仑彼岸道标")
    add_rt("p_md_mw", "poi_md_hub", "poi_mw_hub", "dimensional_portal", "诸天彼岸通道")
    for rid, pids in sw_order.items():
        if rid in ("sw_yinhuangbao", "sw_shaohuashan", "sw_shier_xiangshen", "sw_shenghuoshan", "sw_jianhuang", "sw_xiyou_lingshan", "sw_zhenwu_tomb", "sw_fengshen_xiyou"):
            add_rt(f"p_ms_{rid}", "poi_ms_plaza", pids[0], "dimensional_portal", "六道传送")
        else:
            add_rt(f"p_mw_{rid}", "poi_mw_hub", pids[0], "dimensional_portal", "诸天界门")

    return routes


def build_interior_maps():
    """4 Flagship Level-2 Interior Site Maps mounted on EMPTY pure-terrain grounds!
    Every single building inside is an independent transparent RGBA sprite placed on its flat terrace/plot.
    """
    return {
        "poi_shaolin": {
            "id": "city_shaolin",
            "poi_id": "poi_shaolin",
            "region_id": "zone_zhongzhou",
            "title": "莲台山·少林寺全图",
            "subtitle": "原著第1卷实考：位于莲台山（古名少华山），8 栋单体建筑独立建模坐落于阶梯石台。",
            "image": "../assets/v3/terrain/l2_shaolin_ground.jpg",
            "scale_note": "山门至后山舍利塔高差约 1.2 里 · 点击任意建筑查看原著剧情",
            "spawn_point": [0.35, 0.85],
            "exit_building_id": "sl_gate",
            "return_poi_id": "poi_shaolin",
            "buildings": [
                {"id": "sl_gate", "name": "少林山门与迎客石阶", "layer": "city", "sprite": "../assets/v3/sprites/l2_mountain_gate.png", "scale": 0.90, "u": 0.35, "v": 0.85, "first_chapter": "第1卷第1章", "desc": "佛门四大寺山门，下接莲台山道，第5卷孟奇夜归遥拜师父之地。"},
                {"id": "sl_zayi", "name": "杂役院", "layer": "city", "sprite": "../assets/v3/sprites/l2_courtyard_quarters.png", "scale": 0.86, "u": 0.44, "v": 0.72, "first_chapter": "第1卷第2章", "desc": "真定（孟奇）与真慧挑水劈柴、百日筑基起步之院落。"},
                {"id": "sl_wuseng", "name": "武僧院与演武场", "layer": "sect", "sprite": "../assets/v3/sprites/l2_courtyard_quarters.png", "scale": 0.86, "u": 0.25, "v": 0.62, "first_chapter": "第1卷第5章", "desc": "修习罗汉拳、金钟罩的少林练武重地。"},
                {"id": "sl_daxiong", "name": "大雄宝殿", "layer": "sect", "sprite": "../assets/v3/sprites/l2_main_hall.png", "scale": 1.05, "u": 0.45, "v": 0.54, "first_chapter": "第1卷第19章", "desc": "少林中枢正殿，空闻方丈、玄悲与诸院首座议事及审讯之所。"},
                {"id": "sl_puti", "name": "达摩院与菩提院", "layer": "sect", "sprite": "../assets/v3/sprites/l2_dharma_hall.png", "scale": 0.92, "u": 0.60, "v": 0.43, "first_chapter": "第1卷第47章", "desc": "达摩院论武，菩提院乃玄悲收真定、真慧为徒传授拈花指之处。"},
                {"id": "sl_cangjing", "name": "藏经阁（四层旧楼）", "layer": "sect", "sprite": "../assets/v3/sprites/l2_sutra_pavilion.png", "scale": 0.92, "u": 0.36, "v": 0.41, "first_chapter": "第1卷第4章", "desc": "后山悬崖边四层旧楼，藏少林七十二绝技与《易筋经》《如来神掌》秘典。"},
                {"id": "sl_pagoda", "name": "七层琉璃舍利塔", "layer": "ruin", "sprite": "../assets/v3/sprites/l2_pagoda_forest.png", "scale": 0.96, "u": 0.55, "v": 0.28, "first_chapter": "第1卷第49章", "desc": "后山最高峰，地底七层镇压相柳族九元妖尊等妖魔。"},
                {"id": "sl_cave", "name": "后山禁地·阿难净土石门", "layer": "ruin", "sprite": "../assets/v3/sprites/l2_secret_cave.png", "scale": 0.90, "u": 0.43, "v": 0.16, "first_chapter": "第4卷第48章", "desc": "石门刻“情义善仁，莫入此门”，内封真空闻方丈十余年与阿难逆佛秘辛。"},
            ],
            "paths": [
                [[0.35, 0.85], [0.44, 0.72], [0.25, 0.62], [0.45, 0.54]],
                [[0.45, 0.54], [0.60, 0.43], [0.55, 0.28], [0.43, 0.16]],
                [[0.45, 0.54], [0.36, 0.41], [0.43, 0.16]],
            ],
        },
        "poi_shendu": {
            "id": "city_shendu",
            "poi_id": "poi_shendu",
            "region_id": "zone_zhongzhou",
            "title": "中州·神都皇城全图",
            "subtitle": "大晋帝都中轴水系与坊市空地底图，8 栋核心宫殿、衙署与世家府邸独立建模。",
            "image": "../assets/v3/terrain/l2_shendu_ground.jpg",
            "scale_note": "内城东西约 18 里 · 金水河九洞桥外潜入九重天碎片",
            "spawn_point": [0.50, 0.79],
            "exit_building_id": "sd_gate",
            "return_poi_id": "poi_shendu",
            "buildings": [
                {"id": "sd_gate", "name": "望天门（皇城正门）", "layer": "city", "sprite": "../assets/v3/sprites/l2_mountain_gate.png", "scale": 1.0, "u": 0.50, "v": 0.79, "first_chapter": "第4卷第1章", "desc": "神都内城御道南首正门。"},
                {"id": "sd_palace", "name": "大晋皇宫正殿", "layer": "city", "sprite": "../assets/v3/sprites/l2_main_hall.png", "scale": 1.25, "u": 0.50, "v": 0.50, "first_chapter": "第1卷第9章", "desc": "皇室神都赵氏中枢，九龙玺与天子剑威镇天下。"},
                {"id": "sd_zhuyilou", "name": "六扇门总衙·朱衣楼", "layer": "city", "sprite": "../assets/v3/sprites/l2_imperial_yamen.png", "scale": 1.02, "u": 0.31, "v": 0.54, "first_chapter": "第1卷第42章", "desc": "天地人三榜原榜张贴与大晋捕神/紫绶总捕头衙门。"},
                {"id": "sd_zhengshitang", "name": "政事堂", "layer": "city", "sprite": "../assets/v3/sprites/l2_dharma_hall.png", "scale": 0.96, "u": 0.69, "v": 0.54, "first_chapter": "第4卷第1章", "desc": "琼华宴之变后执掌天子剑与大晋中枢朝政。"},
                {"id": "sd_sufuji", "name": "神威侯苏氏府邸", "layer": "clan", "sprite": "../assets/v3/sprites/bldg_clan_manor.png", "scale": 0.95, "u": 0.30, "v": 0.72, "first_chapter": "第3卷第113章", "desc": "神都苏氏祖宅，原身“苏子远”籍贯所在。"},
                {"id": "sd_prince", "name": "皇太弟府（魏王府）", "layer": "clan", "sprite": "../assets/v3/sprites/l2_imperial_yamen.png", "scale": 0.95, "u": 0.70, "v": 0.72, "first_chapter": "第4卷第181章", "desc": "赵恒立为皇太弟后驻地，第4卷与孟奇密会。"},
                {"id": "sd_yulin", "name": "玉林苑", "layer": "sect", "sprite": "../assets/v3/sprites/l2_sutra_pavilion.png", "scale": 0.92, "u": 0.50, "v": 0.28, "first_chapter": "第4卷第1章", "desc": "神都皇家别苑，孟奇曾于玉林苑外一步登天历四重天劫。"},
                {"id": "sd_jinshui", "name": "金水河溶洞深眼", "layer": "ruin", "sprite": "../assets/v3/sprites/l2_secret_cave.png", "scale": 0.90, "u": 0.68, "v": 0.36, "first_chapter": "第4卷第185章", "desc": "九洞桥外冷清河段河底深眼，直通九重天碎片上三层。"},
            ],
            "paths": [
                [[0.50, 0.79], [0.50, 0.50], [0.50, 0.28]],
                [[0.31, 0.54], [0.50, 0.50], [0.69, 0.54]],
                [[0.50, 0.28], [0.68, 0.36]],
            ],
        },
        "poi_xijiange": {
            "id": "city_xijiange",
            "poi_id": "poi_xijiange",
            "region_id": "zone_huanzhou_longxi",
            "title": "华洲北·洗剑阁全图",
            "subtitle": "峭拔如剑的华洲峰峦与碧潭空地，7 栋独立建模剑阁建筑层叠悬崖之上。",
            "image": "../assets/v3/terrain/l2_xijiange_ground.jpg",
            "scale_note": "持剑六派之首 · 只尊道祖，不入道家",
            "spawn_point": [0.34, 0.80],
            "exit_building_id": "xj_gate",
            "return_poi_id": "poi_xijiange",
            "buildings": [
                {"id": "xj_gate", "name": "洗剑山门与剑阶", "layer": "city", "sprite": "../assets/v3/sprites/l2_mountain_gate.png", "scale": 0.95, "u": 0.34, "v": 0.80, "first_chapter": "第1卷第6章", "desc": "峭壁凿石而建的山门。"},
                {"id": "xj_pool", "name": "洗剑寒潭", "layer": "ruin", "sprite": "../assets/v3/sprites/l2_secret_cave.png", "scale": 0.88, "u": 0.62, "v": 0.72, "first_chapter": "第4卷第155章", "desc": "瀑布汇成的碧绿深潭，弟子试剑淬锋之地。"},
                {"id": "xj_court", "name": "试剑演武台", "layer": "sect", "sprite": "../assets/v3/sprites/l2_courtyard_quarters.png", "scale": 0.92, "u": 0.38, "v": 0.58, "first_chapter": "第4卷第155章", "desc": "外门与真传论剑平台。"},
                {"id": "xj_main", "name": "洗剑主阁", "layer": "sect", "sprite": "../assets/v3/sprites/bldg_sword_pavilion.png", "scale": 1.15, "u": 0.54, "v": 0.44, "first_chapter": "第1卷第9章", "desc": "供奉镇派神兵“斩我剑”与《太上剑经》。"},
                {"id": "xj_stele", "name": "历代祖师剑碑林", "layer": "ruin", "sprite": "../assets/v3/sprites/l2_pagoda_forest.png", "scale": 0.96, "u": 0.70, "v": 0.50, "first_chapter": "第4卷第155章", "desc": "外环多峰各留祖师剑意。"},
                {"id": "xj_hall", "name": "道祖剑堂", "layer": "sect", "sprite": "../assets/v3/sprites/l2_dharma_hall.png", "scale": 0.92, "u": 0.34, "v": 0.34, "first_chapter": "第7卷第75章", "desc": "苏无名静修证传说“剑贯星河”之处。"},
                {"id": "xj_peak", "name": "白虹仙峰阁", "layer": "sect", "sprite": "../assets/v3/sprites/l2_sutra_pavilion.png", "scale": 0.92, "u": 0.62, "v": 0.22, "first_chapter": "番外七", "desc": "江芷微静修与后世白虹宫仙尊道统起源。"},
            ],
            "paths": [
                [[0.34, 0.80], [0.38, 0.58], [0.54, 0.44], [0.62, 0.22]],
                [[0.38, 0.58], [0.62, 0.72]],
                [[0.54, 0.44], [0.70, 0.50]],
                [[0.54, 0.44], [0.34, 0.34]],
            ],
        },
        "poi_yuxugong": {
            "id": "city_yuxugong",
            "poi_id": "poi_yuxugong",
            "region_id": "zone_kunlun_snow",
            "title": "昆仑·玉虚宫全图",
            "subtitle": "云海雪峰之上的白玉仙阶空地，7 栋独立建模仙宫遗迹坐落玉台。",
            "image": "../assets/v3/terrain/l2_yuxugong_ground.jpg",
            "scale_note": "元始天尊道场 · 第8卷末日之舟启航地",
            "spawn_point": [0.48, 0.80],
            "exit_building_id": "yx_gate",
            "return_poi_id": "poi_yuxugong",
            "buildings": [
                {"id": "yx_gate", "name": "昆仑玉虚朱红大门", "layer": "city", "sprite": "../assets/v3/sprites/l2_mountain_gate.png", "scale": 1.0, "u": 0.48, "v": 0.80, "first_chapter": "第8卷第1章", "desc": "三百六十五枚金钉朱门，大青根常年守门。"},
                {"id": "yx_wells", "name": "三十六口古井", "layer": "ruin", "sprite": "../assets/v3/sprites/l2_pagoda_forest.png", "scale": 0.96, "u": 0.32, "v": 0.64, "first_chapter": "第7卷第76章", "desc": "各连一口密封最古宇宙，燃灯舍利照亮全井。"},
                {"id": "yx_yuqing", "name": "玉清正殿", "layer": "sect", "sprite": "../assets/v3/sprites/bldg_daoist_palace.png", "scale": 1.22, "u": 0.52, "v": 0.46, "first_chapter": "第8卷第1章", "desc": "新元始天尊孟奇坐镇讲道、敲响玉虚钟之主殿。"},
                {"id": "yx_sixiang", "name": "四象与开天偏殿", "layer": "sect", "sprite": "../assets/v3/sprites/l2_main_hall.png", "scale": 0.98, "u": 0.68, "v": 0.58, "first_chapter": "第4卷第389章", "desc": "藏四象印、开天印等元始九印之秘殿。"},
                {"id": "yx_lake", "name": "玄冰灵池·青莲处", "layer": "ruin", "sprite": "../assets/v3/sprites/l2_secret_cave.png", "scale": 0.88, "u": 0.30, "v": 0.42, "first_chapter": "第8卷第6章", "desc": "孤岭废墟曾留混沌青莲子，成第8卷挡六魂幡关键。"},
                {"id": "yx_sutra", "name": "玉虚藏书阁", "layer": "sect", "sprite": "../assets/v3/sprites/l2_sutra_pavilion.png", "scale": 0.96, "u": 0.68, "v": 0.34, "first_chapter": "第7卷第1章", "desc": "存放《八九玄功》《元始金章》与诸天典籍。"},
                {"id": "yx_ark", "name": "末日之舟启航台", "layer": "ruin", "sprite": "../assets/v3/sprites/bldg_ancient_ruin.png", "scale": 1.0, "u": 0.48, "v": 0.22, "first_chapter": "第8卷第48章", "desc": "终劫降临时收纳诸天万界幸存生灵启航新纪元。"},
            ],
            "paths": [
                [[0.48, 0.80], [0.52, 0.46], [0.48, 0.22]],
                [[0.48, 0.80], [0.32, 0.64], [0.30, 0.42], [0.52, 0.46]],
                [[0.52, 0.46], [0.68, 0.58]],
                [[0.52, 0.46], [0.68, 0.34]],
            ],
        },
    }


def main():
    regions = build_regions()
    pois = build_pois()
    routes = build_routes(pois)
    interiors = build_interior_maps()

    # Validate every referenced sprite exists!
    missing_sprites = []
    for p in pois:
        sp = ROOT / "web" / p["sprite"]
        if not sp.exists():
            missing_sprites.append(p["sprite"])
    for im in interiors.values():
        for b in im["buildings"]:
            sp = ROOT / "web" / b["sprite"]
            if not sp.exists():
                missing_sprites.append(b["sprite"])
    if missing_sprites:
        raise FileNotFoundError(f"Missing sprites: {sorted(set(missing_sprites))}")

    OUT_INDEX.write_text(json.dumps({
        "version": "3.0",
        "title": "一世之尊 · 诸天万界舆图（原著全本考据 · 独立建筑建模版）",
        "scale_note": "总画幅 6144px（按 3 里/像素计约 18,432 里）｜中央真实界陆域宽 4160px（东西约 12,480 里）",
        "regions": regions,
    }, ensure_ascii=False, indent=2), encoding="utf-8")

    graph = {
        "version": "3.0",
        "canvas_width": CANVAS_W,
        "canvas_height": CANVAS_H,
        "li_per_px": LI_PER_PX,
        "continent_box": [CX0, CY0, CW, CH],
        "pois": pois,
        "routes": routes,
        "interior_maps": interiors,
        "indexed_minor_worlds": [
            {"name": "风云世界", "note": "仅作原著轮回索引，未单独绘制地形"},
            {"name": "笑傲/倚天/神雕/射雕/天龙", "note": "低武初期试炼索引"},
            {"name": "仙剑/诛仙/聊斋/白蛇", "note": "仙侠志怪索引（黑山老妖已独立精建模）"},
            {"name": "中古/太古历史时空", "note": "由九重天/建木/黄粱枕回溯进入"},
        ],
    }
    OUT_GRAPH.write_text(json.dumps(graph, ensure_ascii=False, indent=2), encoding="utf-8")

    js_payload = {
        "meta": {
            "version": "3.0",
            "title": "一世之尊 · 诸天万界舆图",
            "subtitle": "原著八卷全本考据 · 纯地形与城池建筑独立分层建模 · 十六小世界详图",
            "scale_note": "总画幅 6144px（约 18,432 里）｜中央真实界陆域宽约 12,480 里（3 里/像素）",
            "canvas_width": CANVAS_W,
            "canvas_height": CANVAS_H,
            "li_per_px": LI_PER_PX,
            "continent_box": [CX0, CY0, CW, CH],
            "tile_size": 256,
            "max_zoom": 5,
            "pyramid_span": 8192,
        },
        "regions": regions,
        "pois": pois,
        "routes": routes,
        "interior_maps": interiors,
        "indexed_minor_worlds": graph["indexed_minor_worlds"],
        "layer_counts": {
            "city": sum(1 for p in pois if p["building_layer"] == "city"),
            "sect": sum(1 for p in pois if p["building_layer"] == "sect"),
            "clan": sum(1 for p in pois if p["building_layer"] == "clan"),
            "ruin": sum(1 for p in pois if p["building_layer"] == "ruin"),
        },
    }
    OUT_WEB_DATA.write_text(
        "// Auto-generated by scripts/build_v3_world.py — DO NOT EDIT BY HAND\n"
        f"window.WORLD_DATA = {json.dumps(js_payload, ensure_ascii=False)};\n",
        encoding="utf-8",
    )

    print(f"v3.0 BUILD OK: {len(regions)} zones | {len(pois)} POIs | {len(routes)} routes | {len(interiors)} L2 interiors | 0 missing sprites")
    print(f"Building layers: {js_payload['layer_counts']}")
    print(f"web/data.js bytes: {OUT_WEB_DATA.stat().st_size}")


if __name__ == "__main__":
    main()
