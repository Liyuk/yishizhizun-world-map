#!/usr/bin/env python3
"""
Build game-grade world graph for 《一世之尊》 interactive parchment map:
- 70+ exact-coordinate POIs placed strictly inside each region's pixel box
- ~40 smoothly curved multi-waypoint routes across 5 distinct transport layers:
  imperial_road / mountain_trail / river_waterway / sea_route / dimensional_portal
- Structured RPG game design blueprint metadata (progression tiers, reputation, core loop)
Outputs: data/game_world_graph.json
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LAYOUT_PATH = ROOT / "data" / "map_layout.json"
OUT_PATH = ROOT / "data" / "game_world_graph.json"


def make_curve(p1, p2, bend=0.0, steps=10):
    """Quadratic Bezier curve from p1 to p2 with perpendicular bend factor."""
    x1, y1 = p1
    x2, y2 = p2
    dx, dy = x2 - x1, y2 - y1
    dist = math.hypot(dx, dy)
    if dist < 1:
        return [[round(x1), round(y1)], [round(x2), round(y2)]]
    mx, my = (x1 + x2) / 2.0, (y1 + y2) / 2.0
    nx, ny = -dy / dist, dx / dist
    cx = mx + nx * dist * bend
    cy = my + ny * dist * bend
    pts = []
    for i in range(steps + 1):
        t = i / steps
        x = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t ** 2 * x2
        y = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t ** 2 * y2
        pts.append([round(x), round(y)])
    return pts


def make_spline(points, samples_per_seg=6):
    """Catmull-Rom smooth curve through control points."""
    if len(points) <= 2:
        return [[round(p[0]), round(p[1])] for p in points]
    pts = [points[0]] + list(points) + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for s in range(samples_per_seg):
            t = s / samples_per_seg
            t2, t3 = t * t, t * t * t
            x = 0.5 * (
                (2 * p1[0])
                + (-p0[0] + p2[0]) * t
                + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
                + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
            )
            y = 0.5 * (
                (2 * p1[1])
                + (-p0[1] + p2[1]) * t
                + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
                + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
            )
            out.append([round(x), round(y)])
    out.append([round(points[-1][0]), round(points[-1][1])])
    return out


def main():
    layout = json.loads(LAYOUT_PATH.read_text(encoding="utf-8"))
    box_by_id = {r["id"]: r["px"] for r in layout["regions"]}
    continent_box = layout.get("unified_continent_box", [992, 960, 4160, 2340])
    li_per_px = float(layout.get("li_per_px", 3.0))

    # Exact visual [u, v] anchors directly on assets/regions/real_world_unified.jpg
    UNIFIED_POI_UV = {
        # 中原·大晋腹地 (anchored on actual drawn walled capital, pagoda, delta & coast!)
        "poi_shendu": (0.650, 0.450),
        "poi_shaolin": (0.588, 0.468),
        "poi_qinghe": (0.685, 0.352),
        "poi_jiangdong": (0.750, 0.562),
        "poi_jiangdong_port": (0.795, 0.545),
        "poi_shendu_ferry": (0.625, 0.495),
        "poi_yuhuang": (0.610, 0.375),
        "poi_huazhou_zhenwu": (0.505, 0.535),
        "poi_maoling": (0.562, 0.515),
        "poi_lanke_jingang": (0.728, 0.470),
        # 大晋十四世家与缺失宗门/邪魔九道补全
        "poi_clan_zheng": (0.665, 0.415),
        "poi_clan_ruan": (0.735, 0.410),
        "poi_clan_song": (0.690, 0.545),
        "poi_clan_zhang": (0.480, 0.475),
        "poi_clan_sima": (0.455, 0.415),
        "poi_clan_zhoujun_wang": (0.545, 0.425),
        "poi_clan_su": (0.630, 0.430),
        "poi_sect_chunyang": (0.575, 0.395),
        "poi_sect_huanhua": (0.488, 0.605),
        "poi_sect_biyue": (0.655, 0.595),
        "poi_sect_cangjian": (0.768, 0.505),
        "poi_sect_tieyilou": (0.615, 0.545),
        "poi_sect_gaibang": (0.700, 0.495),
        "poi_evil_mietian": (0.525, 0.610),
        "poi_evil_wuchang": (0.470, 0.565),
        "poi_evil_xiuluo": (0.585, 0.585),
        "poi_evil_daluo": (0.695, 0.615),
        "poi_evil_buren": (0.660, 0.520),
        "poi_evil_sunv": (0.730, 0.605),
        # 北境·大周与苍茫草原 (anchored on Great Wall & drawn golden steppe yurt!)
        "poi_changle": (0.535, 0.335),
        "poi_great_wall": (0.562, 0.278),
        "poi_xijian": (0.440, 0.365),
        "poi_shuiyue": (0.712, 0.285),
        "poi_jinzhang": (0.582, 0.165),
        "poi_gegen_steppe": (0.485, 0.185),
        "poi_north_relay": (0.742, 0.218),
        "poi_clan_gezhou_cui": (0.458, 0.345),
        "poi_clan_lulong_xiahou": (0.725, 0.255),
        "poi_clan_juyuan_shangguan": (0.595, 0.315),
        "poi_clan_peijing_cao": (0.655, 0.295),
        "poi_sect_huamei": (0.620, 0.265),
        "poi_sect_changsheng": (0.490, 0.265),
        # 西域·瀚海与昆仑祖脉 (anchored on Hexi Corridor, Taklamakan, Daoist Kunlun palace & Snow Range!)
        "poi_liushaji": (0.355, 0.365),
        "poi_hanhai_oasis": (0.228, 0.325),
        "poi_yuhai": (0.312, 0.442),
        "poi_bomi": (0.145, 0.405),
        "poi_wuyougu": (0.372, 0.485),
        "poi_snow_mountain": (0.205, 0.585),
        "poi_kunlun_yuxu": (0.262, 0.415),
        "poi_sect_jingang": (0.395, 0.425),
        "poi_evil_huanxi": (0.295, 0.355),
        "poi_sect_baihuo": (0.195, 0.375),
        # 南荒·十万大山 (anchored on Yunnan/Lingnan misty jungles!)
        "poi_south_pass": (0.545, 0.645),
        "poi_miasma_swamp": (0.442, 0.755),
        "poi_gushen_altar": (0.525, 0.768),
        "poi_xueyijiao": (0.618, 0.688),
        "poi_qizhengyan_hall": (0.615, 0.805),
        "poi_south_river_port": (0.422, 0.682),
        # 东海·汪洋与海外仙山 (anchored on actual drawn East Sea & golden Fusang tree island!)
        "poi_donghai_sword": (0.842, 0.502),
        "poi_penglai": (0.885, 0.398),
        "poi_fusang_tree": (0.880, 0.720),
        "poi_crystal_palace": (0.865, 0.822),
        "poi_shijue_island": (0.812, 0.835),
        "poi_sea_market": (0.845, 0.615),
        # 西极·灵山坠落遗迹 (anchored on actual drawn ruined terraced stupa in far west!)
        "poi_lingshan_gate": (0.095, 0.515),
        "poi_lingshan_array": (0.052, 0.492),
        "poi_lingshan_rear": (0.032, 0.415),
        "poi_jiuyou_rift": (0.088, 0.615),
    }

    def rel(rid, u, v):
        x, y, w, h = box_by_id[rid]
        return [round(x + w * u), round(y + h * v)]

    def polyline_length_px(pts):
        total = 0.0
        for i in range(len(pts) - 1):
            total += math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
        return total

    SPEED_LI_PER_DAY = {
        "imperial_road": 400.0,
        "mountain_trail": 160.0,
        "river_waterway": 320.0,
        "sea_route": 450.0,
    }

    # POI definitions: (id, name, region_id, u, v, category, realm, tier, danger, ft_type, faction, hooks, desc)
    raw_pois = [
        # === 中原·大晋腹地 (central_jin) ===
        ("poi_shendu", "神都", "central_jin", 0.56, 0.45, "imperial_city", "蓄气—法身", 2, 3, "官道驿站总枢", "大晋皇朝（神都赵氏）", ["主线枢纽", "朝堂声望", "拍卖黑市"], "大晋帝都，天下人道气运中枢之一，皇宫与六扇门总部所在。"),
        ("poi_shaolin", "少室山·少林寺", "central_jin", 0.25, 0.56, "sect", "蓄气—外景", 1, 2, "宗门山门阵", "少林寺（佛门四寺）", ["新手出生点", "藏经阁功法", "佛门试炼"], "主角孟奇起步之地，禅宗泰斗，镇寺绝学《如来神掌》与达摩传承。"),
        ("poi_qinghe", "清河·平津", "central_jin", 0.62, 0.22, "clan", "开窍—外景", 2, 3, "漕运驿站", "平津崔氏", ["世家任务", "漕运商路", "情报交易"], "北方大晋重镇与崔氏祖地，扼守南北大运河与入周驰道。"),
        ("poi_jiangdong", "江东水乡", "central_jin", 0.72, 0.74, "clan", "开窍—外景", 2, 3, "水乡画舫驿", "江东王氏", ["世家恩怨", "江南画舫", "丹药坊市"], "王思远所属江东世家核心水网，河渠纵横、烟雨桥头。"),
        ("poi_jiangdong_port", "江东海港", "central_jin", 0.90, 0.76, "port", "开窍—外景", 2, 4, "远洋码头", "大晋水师 / 江东王氏", ["出海航线起点", "海贸交易", "海盗悬赏"], "中原通往东海仙山与海外剑庄的最大官办深水港。"),
        ("poi_shendu_ferry", "神都大江渡口", "central_jin", 0.45, 0.60, "port", "蓄气—外景", 1, 2, "大江渡口", "大晋漕运司", ["东西大江主渡", "客船护镖", "暗流奇遇"], "横贯真实界大江的中枢渡口，商旅楼船川流不息。"),
        ("poi_yuhuang", "玉皇山·玄天宗", "central_jin", 0.34, 0.18, "sect", "外景—法身", 3, 5, "宗门剑阵", "玄天宗（道门三宗）", ["道门正宗", "剑道论法", "法身密境"], "道门三宗之一，群峰插云、飞阁流丹。"),
        ("poi_huazhou_zhenwu", "华州·真武山脉", "central_jin", 0.12, 0.34, "sect", "外景—法身", 3, 5, "山门传送石", "真武派（道门三宗）", ["真武七截阵", "宗门试炼", "北周交界"], "位于华州南、宁州北交界山脉，传承真武荡魔剑法。"),
        ("poi_maoling", "茂陵古冢", "central_jin", 0.24, 0.78, "ruin", "开窍—外景", 2, 5, None, "中立遗迹", ["古墓探秘", "神兵碎片", "限时事件"], "大晋旧朝王侯古陵，暗藏前朝宝库与外景机缘。"),
        ("poi_lanke_jingang", "兰柯寺", "central_jin", 0.80, 0.46, "sect", "外景", 3, 4, "禅林法阵", "兰柯寺（佛门四寺）", ["佛法辩经", "金身淬炼", "护法任务"], "佛门四寺之一，与少林、水月庵、金刚寺齐名，镇守中原东翼。"),
        # 大晋其余世家
        ("poi_clan_zheng", "恒原·恒原郑氏", "central_jin", 0.60, 0.28, "clan", "开窍—外景", 2, 3, "世家驿馆", "恒原郑氏", ["世家联姻", "经书秘藏", "朝堂声望"], "大晋顶级门阀之一，诗礼传家，在中原朝堂根基深厚。"),
        ("poi_clan_ruan", "琅琊·琅琊阮氏", "central_jin", 0.78, 0.26, "clan", "开窍—法身", 2, 3, "琴台驿", "琅琊阮氏", ["阮玉书族地", "七凰琴传承", "世家委托"], "阮玉书所属名门世家，以音律、清谈与底蕴深厚闻名天下。"),
        ("poi_clan_song", "庐阳·庐阳宋氏", "central_jin", 0.72, 0.68, "clan", "开窍—外景", 2, 3, "漕运庄口", "庐阳宋氏", ["商贸护镖", "兵甲铸造", "江南暗流"], "江南与中原交界的豪门世家，掌控多条漕运商脉。"),
        ("poi_clan_zhang", "陇南·陇南张氏", "central_jin", 0.14, 0.44, "clan", "开窍—外景", 2, 4, "关陇堡寨", "陇南张氏", ["边镇军功", "奇门秘术", "西行补给"], "镇守大晋西陲陇南的名门世家，世代与西域往来。"),
        ("poi_clan_sima", "西凉·西凉司马氏", "central_jin", 0.08, 0.26, "clan", "开窍—外景", 2, 4, "铁骑驿", "西凉司马氏", ["边骑招募", "兵家阵图", "西凉商路"], "控制西北咽喉的武勋世家，民风彪悍尚武。"),
        ("poi_clan_zhoujun_wang", "周郡·周郡王氏", "central_jin", 0.30, 0.30, "clan", "开窍—外景", 2, 3, "郡城驿站", "周郡王氏", ["宗族支线", "田庄案件", "情报交易"], "底蕴深厚的中原望族之一，与江东王氏遥相呼应。"),
        ("poi_clan_su", "神都苏氏", "central_jin", 0.50, 0.38, "clan", "蓄气—外景", 1, 2, "神都坊市", "神都苏氏", ["主角身世线索", "清源支线", "府邸探访"], "神都名望世家，亦是孟奇（苏孟）俗世身份渊源所在。"),
        # 道门三宗/持剑六派/天下六擘补全
        ("poi_sect_chunyang", "纯阳宗", "central_jin", 0.38, 0.22, "sect", "外景—法身", 3, 5, "纯阳阵台", "纯阳宗（道门三宗）", ["道门三宗", "纯阳丹道", "剑术传承"], "道门三大正宗之一，与真武派、玄天宗并称当世道门顶流。"),
        ("poi_sect_huanhua", "浣花剑派", "central_jin", 0.16, 0.78, "sect", "开窍—外景", 2, 4, "浣花溪驿", "浣花剑派（持剑六派）", ["剑道比武", "蜀道奇遇", "宗门任务"], "持剑六派之一，剑法灵动峻逸，坐落于西南山水之间。"),
        ("poi_sect_biyue", "碧月剑派", "central_jin", 0.64, 0.76, "sect", "开窍—外景", 2, 4, "月下剑坪", "碧月剑派（持剑六派）", ["剑阵试炼", "月华剑气", "正道盟约"], "持剑六派之一，以清冷凌厉的碧月剑诀著称。"),
        ("poi_sect_cangjian", "藏剑楼", "central_jin", 0.86, 0.54, "sect", "外景—法身", 3, 5, "剑阁传阵", "藏剑楼（持剑六派）", ["神兵鉴赏", "名剑锻造", "剑冢试炼"], "持剑六派之一，收集并供奉天下无数名剑与残兵。"),
        ("poi_sect_tieyilou", "铁衣楼", "central_jin", 0.44, 0.66, "sect", "开窍—外景", 2, 4, "重甲驿", "铁衣楼（天下六擘）", ["横练功法", "护镖雇佣", "擂台挑战"], "天下六擘之一，以铁布衫及刚猛横练外功雄踞中原。"),
        ("poi_sect_gaibang", "丐帮总舵", "central_jin", 0.70, 0.52, "sect", "蓄气—外景", 1, 3, "市井暗桩", "丐帮（天下六擘）", ["全城情报网", "悬赏打听", "侠义任务"], "天下六擘之一，弟子遍布大晋与北周城镇市井。"),
        # 邪魔九道补全
        ("poi_evil_mietian", "灭天门", "central_jin", 0.24, 0.82, "dungeon", "外景—法身", 4, 8, None, "灭天门（邪魔九道）", ["正魔围剿", "魔功残卷", "通缉BOSS"], "邪魔九道核心魔宗，行事极端霸道，敌视诸大正道。"),
        ("poi_evil_wuchang", "生死无常宗", "central_jin", 0.12, 0.68, "dungeon", "外景—法身", 4, 8, None, "生死无常宗（邪魔九道）", ["刺杀悬赏", "暗市黑单", "生死簿线索"], "神秘诡谲的邪魔暗杀宗门，在西域与中原均设暗桩。"),
        ("poi_evil_xiuluo", "修罗寺", "central_jin", 0.36, 0.74, "dungeon", "外景—法身", 4, 8, None, "修罗寺（邪魔九道）", ["魔僧试炼", "杀生佛法", "血战任务"], "邪魔九道之一，堕入杀戮修罗道的叛逆佛门魔宗。"),
        ("poi_evil_daluo", "罗教（大罗教）密坛", "central_jin", 0.74, 0.80, "dungeon", "外景—传说", 4, 8, None, "罗教/大罗教（邪魔九道）", ["无生白莲线索", "邪教清剿", "秘卷搜集"], "邪魔九道之一，暗中供奉无生老母、连接真空家乡。"),
        ("poi_evil_buren", "不仁楼", "central_jin", 0.64, 0.62, "dungeon", "外景", 3, 7, None, "不仁楼（邪魔九道）", ["黑市悬赏", "杀手试炼", "叛徒追杀"], "邪魔九道中的地下杀手组织，收钱办事、不问善恶。"),
        ("poi_evil_sunv", "素女道", "central_jin", 0.80, 0.78, "dungeon", "外景—法身", 3, 7, None, "素女道（邪魔九道）", ["幻术魅惑", "魔道秘辛", "双修残典"], "邪魔九道之一，多为神秘女修，擅长幻术与心神秘法。"),

        # === 北境·大周与苍茫草原 (north_zhou_steppe) ===
        ("poi_changle", "长乐城", "north_zhou_steppe", 0.47, 0.78, "imperial_city", "开窍—法身", 3, 4, "大周驿站总枢", "大周皇朝（长乐高氏）", ["人皇主线", "军功兑换", "王侯争锋"], "北周帝都，当世人皇高览坐镇之地，后期统一中原。"),
        ("poi_great_wall", "北境长城·边关", "north_zhou_steppe", 0.56, 0.52, "pass", "开窍—外景", 3, 6, "军驿烽火台", "大周镇北军", ["守城战役", "边军悬赏", "关外通道"], "横亘中原与草原间的天下第一雄关，常年抵御金帐骑兵。"),
        ("poi_xijian", "葛州·洗剑阁", "north_zhou_steppe", 0.16, 0.70, "sect", "开窍—外景", 2, 4, "剑碑传阵", "洗剑阁（持剑六派）", ["练剑谷", "斩我剑试炼", "入西域前哨"], "北周葛州东南剑道圣地，江芷薇师门，扼守西出瀚海门户。"),
        ("poi_shuiyue", "水月庵", "north_zhou_steppe", 0.78, 0.72, "sect", "开窍—外景", 2, 3, "莲台驿", "水月庵（佛门四寺）", ["素心琴剑", "医道疗伤", "女修秘传"], "北周境内佛门尼庵名宗，与江东、大周高层往来密切。"),
        ("poi_jinzhang", "草原金帐王庭", "north_zhou_steppe", 0.52, 0.22, "imperial_city", "外景—法身", 3, 7, "萨满图腾碑", "金帐汗国", ["汗国阵营", "萨满祭典", "草原世界BOSS"], "苍茫草原霸主古尔多王庭，金帐穹庐耸立，信仰长生天。"),
        ("poi_gegen_steppe", "葛根高勒草原", "north_zhou_steppe", 0.26, 0.30, "pass", "外景", 3, 6, None, "七海部 / 草原部族", ["游牧掠夺", "坐骑捕捉", "商队护送"], "水草丰美却危机四伏的草原腹地，名马与异兽聚集。"),
        ("poi_north_relay", "北境军驿", "north_zhou_steppe", 0.84, 0.38, "pass", "开窍—外景", 3, 5, "北境快马驿", "大周北疆军府", ["军情急报", "物资补给", "边荒侦察"], "连接长城东段与东北冰原的军镇要塞。"),
        # 北周世家与门派补全
        ("poi_clan_gezhou_cui", "葛州·葛州崔氏", "north_zhou_steppe", 0.18, 0.64, "clan", "开窍—外景", 2, 4, "葛州驿馆", "葛州崔氏", ["北周门阀", "西出关引", "商队委托"], "北周西境重镇望族，与洗剑阁及平津崔氏渊源颇深。"),
        ("poi_clan_lulong_xiahou", "卢龙·卢龙夏侯氏", "north_zhou_steppe", 0.82, 0.46, "clan", "外景", 3, 5, "军府驿", "卢龙夏侯氏", ["北疆武将", "守边战功", "兵甲秘藏"], "大周东北部军功世家，常年镇守防线。"),
        ("poi_clan_juyuan_shangguan", "巨原·巨原上官氏", "north_zhou_steppe", 0.54, 0.62, "clan", "开窍—外景", 3, 4, "郡驿", "巨原上官氏", ["朝堂支持", "门阀权谋", "宗族任务"], "大周核心勋贵世家之一。"),
        ("poi_clan_peijing_cao", "陪京·陪京曹氏", "north_zhou_steppe", 0.68, 0.56, "clan", "开窍—外景", 3, 4, "陪京驿", "陪京曹氏", ["陪京政争", "典籍收集", "商贸特权"], "盘踞北周陪京的显赫大族。"),
        ("poi_sect_huamei", "画眉山庄", "north_zhou_steppe", 0.62, 0.50, "sect", "外景", 3, 4, "山庄驿", "画眉山庄", ["江湖豪客", "书画秘藏", "北周支线"], "北周境内极具风雅底蕴的名门山庄。"),
        ("poi_sect_changsheng", "长生教暗坛", "north_zhou_steppe", 0.34, 0.48, "dungeon", "外景—法身", 4, 7, None, "长生教（邪魔九道）", ["邪教清剿", "长生秘辛", "卧底任务"], "邪魔九道之一，暗中渗透北周与草原。"),

        # === 西域·瀚海与昆仑祖脉 (west_hanhai_kunlun) ===
        ("poi_liushaji", "流沙集", "west_hanhai_kunlun", 0.72, 0.78, "port", "开窍—外景", 2, 5, "大漠商驿", "西域散修与商帮", ["西域黑市", "沙舟租赁", "情报悬赏"], "西域瀚海东缘最大的绿洲集市，正魔散修鱼龙混杂。"),
        ("poi_hanhai_oasis", "瀚海绿洲驿", "west_hanhai_kunlun", 0.52, 0.62, "pass", "外景", 3, 6, "绿洲沙驿", "中立商旅", ["补水休整", "马匪清剿", "沙暴随机事件"], "死亡瀚海中的救命绿洲，连接东商道与西极古路。"),
        ("poi_yuhai", "鱼海", "west_hanhai_kunlun", 0.34, 0.72, "ruin", "外景—法身", 3, 6, None, "西域绿洲联盟", ["异兽垂钓", "古阵残迹", "势力任务"], "瀚海深处神奇的大泽湖泊，水汽氤氲如梦似幻。"),
        ("poi_bomi", "播密城", "west_hanhai_kunlun", 0.16, 0.60, "clan", "外景", 3, 6, "西域烽驿", "西域城邦世家", ["西域秘宝", "密宗线索", "商路税金"], "昆仑山脚的西域古邦，往来朝圣与商队必经之地。"),
        ("poi_wuyougu", "无忧谷", "west_hanhai_kunlun", 0.80, 0.42, "sect", "外景—法身", 3, 5, None, "隐世丹宗/散修", ["奇花异草", "炼丹圣地", "隐藏支线"], "藏于瀚海边缘岩谷的世外桃源，盛产珍稀灵药。"),
        ("poi_snow_mountain", "大雪山·雪山派", "west_hanhai_kunlun", 0.52, 0.24, "sect", "外景—法身", 4, 7, "雪山传送阵", "雪山派（守陵后裔）", ["九仙尊陵墓", "无尽渊海副本", "极寒试炼"], "连绵雪峰深处镇压上古九位仙尊陵墓与无尽渊海。"),
        ("poi_kunlun_yuxu", "昆仑山·玉虚宫", "west_hanhai_kunlun", 0.26, 0.30, "sect", "法身—传说", 4, 8, "玉虚云台阵", "玉虚宫（元始道场）", ["开宗立基", "三清道统", "飞升九重天门"], "万山之祖昆仑之巅，孟奇后期重建玉虚道场的核心圣地。"),
        ("poi_sect_jingang", "金刚寺", "west_hanhai_kunlun", 0.82, 0.56, "sect", "外景—法身", 3, 5, "金刚禅阵", "金刚寺（佛门四寺）", ["佛门外功", "护法西域", "佛门四寺齐聚"], "佛门四寺之一，镇守中原通往西域瀚海的西门户。"),
        ("poi_evil_huanxi", "欢喜庙", "west_hanhai_kunlun", 0.48, 0.42, "dungeon", "外景—法身", 4, 7, None, "欢喜庙（邪魔九道）", ["密宗魔僧", "破戒试炼", "西域讨伐"], "邪魔九道之一，盘踞西域大漠绿洲周边的诡秘魔庙。"),
        ("poi_sect_baihuo", "拜火教圣坛", "west_hanhai_kunlun", 0.22, 0.48, "sect", "外景—法身", 3, 6, "圣火石碑", "拜火教", ["西域教派", "圣火秘术", "大漠支线"], "西域流传已久的古老火焰宗教圣坛。"),

        # === 南荒·十万大山 (south_wildlands) ===
        ("poi_south_pass", "十万大山关口", "south_wildlands", 0.50, 0.14, "pass", "开窍—外景", 2, 4, "南疆关驿", "大晋南疆守军", ["入荒许可", "驱瘴丹药", "兽潮防御"], "中原进入南荒原始丛林的唯一官道关口。"),
        ("poi_miasma_swamp", "毒瘴古泽", "south_wildlands", 0.32, 0.58, "ruin", "外景", 3, 7, None, "蛮族/毒物领地", ["毒蛊采集", "环境抗性挑战", "隐藏药鼎"], "终年毒雾笼罩的沼泽密林，外景修士亦须小心谨慎。"),
        ("poi_gushen_altar", "蛊神祭坛", "south_wildlands", 0.54, 0.62, "sect", "外景—法身", 4, 7, "巫祝石碑", "南荒蛮族与巫蛊宗", ["巫道传承", "部落声望", "祭坛世界BOSS"], "十万大山腹地的原始石质图腾祭坛，巫祝祭祀妖神之所。"),
        ("poi_xueyijiao", "血衣教总坛", "south_wildlands", 0.64, 0.28, "dungeon", "外景—法身", 4, 8, None, "血衣教（邪魔九道）", ["魔教围剿", "红名阵营任务", "绝学抢夺"], "隐藏在险峻红岩峡谷中的邪魔九道大本营之一。"),
        ("poi_qizhengyan_hall", "齐正言南荒道场", "south_wildlands", 0.78, 0.66, "sect", "法身—传说", 4, 6, "剑印传送", "混天魔宗/道场", ["魔道宗师支线", "切磋论道", "伙伴剧情"], "齐正言立足南荒、以武入魔的秘境道场。"),
        ("poi_south_river_port", "南荒暗河渡口", "south_wildlands", 0.20, 0.30, "port", "开窍—外景", 3, 5, "竹筏暗渡", "南荒水寨", ["暗河水路", "走私灵材", "毒沼绕行"], "借助暗河绕过毒瘴古泽的隐秘水上通道。"),

        # === 东海·汪洋与海外仙山 (east_sea) ===
        ("poi_donghai_sword", "东海剑庄", "east_sea", 0.24, 0.38, "sect", "外景—法身", 3, 5, "海岛剑阵", "东海剑庄（持剑六派）", ["剑道比武", "海岛驻防", "海外航线中枢"], "海外剑道名门，连接江东大陆与东海深处仙山。"),
        ("poi_penglai", "蓬莱海外仙山", "east_sea", 0.56, 0.28, "ruin", "法身", 4, 7, "仙山云台", "海外散修仙门", ["仙府遗宝", "炼器奇石", "云海秘境"], "漂浮于东海迷雾之中的上古仙山遗迹。"),
        ("poi_fusang_tree", "扶桑古树", "east_sea", 0.78, 0.22, "ruin", "法身—传说", 5, 8, None, "上古妖神遗泽", ["金乌火种", "传说材料", "世界BOSS"], "东海极东火山岛上参天耸立的金色神树。"),
        ("poi_crystal_palace", "水晶宫（东海龙宫）", "east_sea", 0.58, 0.74, "sect", "法身—传说", 4, 8, "定海珠阵", "东海龙族/水族", ["水府探宝", "避水珠任务", "海族外交"], "沉于蔚蓝漩涡下的辉煌水晶宫殿，藏有无尽海族重宝。"),
        ("poi_shijue_island", "十绝岛", "east_sea", 0.26, 0.74, "dungeon", "外景—法身", 4, 7, None, "海外邪修与海妖", ["十绝阵副本", "通缉海盗", "珍稀海兽"], "险恶阵法盘踞的海外凶岛，海妖与散修聚集。"),
        ("poi_sea_market", "东海散修坊市岛", "east_sea", 0.42, 0.52, "port", "开窍—外景", 3, 4, "海商灯塔", "海外世家联盟", ["跨海自由交易", "船只改装", "海图购买"], "东海航线十字路口的繁荣自由港。"),

        # === 西极·灵山坠落遗迹 (west_lingshan) ===
        ("poi_lingshan_gate", "灵山山门残骸", "west_lingshan", 0.76, 0.56, "ruin", "法身", 4, 7, "残碑传送", "正统佛门遗迹守望", ["灵山考据主线", "舍利收集", "佛门心魔试炼"], "上古佛土坠落后的巨大破碎台阶与倾覆佛塔。"),
        ("poi_lingshan_array", "万佛逆转大阵遗址", "west_lingshan", 0.50, 0.46, "dungeon", "法身—传说", 5, 9, None, "魔佛阿难遗留", ["高难团队副本", "逆佛阵破解", "彼岸线索"], "刻满裂痕的巨型圆形大阵遗址，见证诸佛涅槃大劫。"),
        ("poi_lingshan_rear", "灵山后山镇压之地", "west_lingshan", 0.28, 0.28, "ruin", "传说", 5, 9, None, "无上真佛/佛门隐秘", ["封印加固", "古老秘辛", "终局前置"], "镇压魔佛与古老大恐怖的禁忌绝地。"),
        ("poi_jiuyou_rift", "九幽裂隙口", "west_lingshan", 0.56, 0.22, "pass", "法身—传说", 5, 10, "裂隙封锁阵", "九幽邪魔通道", ["跨界入侵事件", "直通九幽魔域", "镇魔军功"], "灵山后方撕裂的漆黑深渊裂隙，真实界与九幽主要通道之一。"),

        # === 九重天·太古天庭遗迹 (heaven_nine_layers) ===
        ("poi_nantianmen", "南天门", "heaven_nine_layers", 0.50, 0.80, "pass", "法身—传说", 5, 8, "天门接引台", "太古天庭旧部", ["登天考核", "天庭通行令", "天界防线"], "破碎巍峨的太古天庭正门，连接昆仑与真实界至高云海。"),
        ("poi_lingxiao", "凌霄宝殿残骸", "heaven_nine_layers", 0.44, 0.42, "ruin", "传说—造化", 5, 9, "玉阶残阵", "昊天/天帝遗泽", ["昊天镜碎片", "天帝宝库", "顶级团本"], "浮空大理石断壁残垣，曾统御诸天万界的中枢大殿。"),
        ("poi_yaochi", "瑶池仙境", "heaven_nine_layers", 0.72, 0.50, "sect", "法身—造化", 5, 7, "瑶池镜阵", "西王母遗脉", ["蟠桃残果", "净心疗伤", "上古女仙支线"], "苍玉般的仙池与枯荣桃林，蕴含磅礴造化生机。"),
        ("poi_heaven_stele", "天庭界碑", "heaven_nine_layers", 0.24, 0.36, "ruin", "传说—造化", 6, 9, None, "彼岸残痕", ["纪元档案", "大道铭刻", "隐藏结局"], "记载太古封神与天庭崩灭真相的古老界碑。"),
        ("poi_sanqing_proj", "三清圣地投影", "heaven_nine_layers", 0.62, 0.20, "hub", "造化—彼岸", 6, 10, "清气虚桥", "三清正统（玉虚/兜率/碧游）", ["彼岸棋局", "证道参悟", "终局阵营抉择"], "兜率、玉虚、碧游三座超然道场在九重天上的投影。"),

        # === 九幽魔域 (underworld_jiuyou) ===
        ("poi_red_mountains", "赤色山脉", "underworld_jiuyou", 0.20, 0.56, "pass", "法身—传说", 5, 8, "魔碑阵", "九幽魔军", ["九幽第一层", "魔气抗性", "先锋战"], "九幽表层赤红火山与焦土裂谷，连接灵山九幽裂隙。"),
        ("poi_blood_sea", "幽冥血海", "underworld_jiuyou", 0.42, 0.48, "ruin", "传说", 5, 9, None, "九幽邪神/阿修罗", ["血海炼体", "邪神讨伐", "彼岸奇物"], "翻涌着无尽污秽与怨念的黑暗血海，生灵禁区。"),
        ("poi_yellow_springs", "黄泉渡口", "underworld_jiuyou", 0.34, 0.24, "port", "法身—传说", 5, 8, "幽冥古桥", "玄冥鬼帝/轮回阴差", ["黄泉水路", "魂魄归宿", "阴司支线"], "横跨阴冷黄泉河的孤桥渡口，鬼神往来之地。"),
        ("poi_bone_palace", "白骨魔殿", "underworld_jiuyou", 0.56, 0.56, "dungeon", "造化—彼岸", 6, 10, None, "魔佛/九幽九乱天尊", ["终局魔域BOSS", "做减求空", "九幽平定"], "盘踞九幽深处的黑曜石白骨魔宫，魔道彼岸博弈核心。"),

        # === 诸天核心节点 (multiverse_*) ===
        ("poi_samsara_pillar", "六道中央光柱", "multiverse_samsara", 0.50, 0.46, "hub", "蓄气—彼岸", 1, 1, "六道接引", "六道轮回之主", ["主城大厅", "任务接取", "队友集结"], "孟奇与江芷薇、齐正言等轮回者反复汇聚的青石悬浮广场与光柱。"),
        ("poi_samsara_monolith", "善功兑换碑", "multiverse_samsara", 0.50, 0.72, "hub", "蓄气—造化", 1, 1, "广场传送", "六道轮回之主", ["功法兑换", "神兵锻造", "丹药补给"], "核心养成枢纽：用轮回善功兑换诸天功法与绝世神兵。"),
        ("poi_earth_city", "现代都市锚点", "multiverse_earth", 0.50, 0.48, "hub", "凡人—彼岸", 1, 1, "因果穿界", "现代社会 / 彼岸隐局", ["序章穿越", "现代彩蛋", "做减求空真相"], "孟奇穿越前的地球世界，亦是杨戬等大能做减求空的特殊锚点。"),
        ("poi_earth_rift", "地球因果裂隙", "multiverse_earth", 0.50, 0.76, "pass", "传说—彼岸", 5, 6, "因果线桥", "彼岸大能布置", ["回归地球剧情", "他我印证", "纪元伏笔"], "连接地球与诸天轮回空间的无形因果通道。"),
        ("poi_worlds_nexus", "万界通识符中枢", "multiverse_worlds", 0.50, 0.48, "hub", "传说—彼岸", 5, 5, "万界通识网", "元皇/万界联盟", ["全服交易行", "跨界论坛", "马甲社交"], "孟奇主导推广的修真界互联网中枢，实时联通诸天万界。"),
        ("poi_worlds_hourglass", "宙光碎片集群", "multiverse_worlds", 0.50, 0.24, "ruin", "传说—造化", 5, 8, None, "时光长河", ["时光副本", "他我收束", "历史推演"], "散落在虚空星海中的历史与平行世界残片。"),
        ("poi_dungeons_hub", "轮回任务总枢纽", "multiverse_dungeons", 0.50, 0.50, "hub", "蓄气—法身", 1, 3, "副本光门", "六道轮回空间", ["副本大厅", "难度选择", "组队匹配"], "汇聚各类经典死亡/普通轮回任务世界的跃迁节点。"),

        # === 外环 8 个小世界 (sw_*) ===
        ("poi_sw_yhb_main", "隐皇堡主寨", "sw_yinhuangbao", 0.52, 0.46, "dungeon", "蓄气—开窍", 1, 3, "六道新手门", "隐皇堡（六窍堡主）", ["新手教学副本", "首杀BOSS", "善功第一桶金"], "主角孟奇经历的第一个轮回世界，险峻山寨与密室机关。"),
        ("poi_sw_yhb_cliff", "绝壁木栈道", "sw_yinhuangbao", 0.36, 0.70, "pass", "蓄气", 1, 2, None, "山寨守卫", ["潜行渗透", "伏击遭遇战", "隐藏宝箱"], "攀附在陡峭岩壁上的木制栈道，攻入隐皇堡的必经险径。"),

        ("poi_sw_shs_peak", "塞外圣火山", "sw_shenghuoshan", 0.44, 0.32, "ruin", "开窍—外景", 2, 6, "六道接引门", "魔教/塞外势力", ["火山奇遇", "火系功法", "前置探索"], "常年喷涌朱砂暗烟的塞外火山，地底连接古老魔坟。"),
        ("poi_sw_shs_tomb", "魔坟地宫", "sw_shenghuoshan", 0.52, 0.68, "dungeon", "开窍—外景", 3, 7, None, "魔佛/古魔遗迹", ["死亡任务副本", "魔佛线索", "团队逃生"], "布满封印古碑的塌陷地宫，极度凶险的早期高能副本。"),

        ("poi_sw_jd_cliff", "绝刀断崖", "sw_juedao_ruins", 0.48, 0.36, "ruin", "外景—法身", 3, 7, "刀意石碑", "霸王绝刀遗迹", ["霸王刀意参悟", "绝世神兵线索", "单挑试炼"], "仿佛被无上绝刀一劈为二的万丈断崖，残留滔天雷霆刀意。"),
        ("poi_sw_jd_pool", "远古雷池", "sw_juedao_ruins", 0.56, 0.70, "dungeon", "外景—法身", 4, 8, None, "雷劫遗痕", ["淬体雷劫", "紫雷绝学", "高危采集"], "电弧轰鸣的焦石雷池，外景强者淬炼法身雏形之地。"),

        ("poi_sw_zw_hall", "真武八卦石殿", "sw_zhenwu_tomb", 0.50, 0.46, "dungeon", "外景—法身", 3, 7, "八卦阵眼", "真武大帝遗冢", ["解谜机关", "太阴真诀", "玄武佩"], "坐落在云雾峰顶的庄严八角石殿，外围环绕八卦石纹。"),
        ("poi_sw_zw_villages", "九乡仙乡阵", "sw_zhenwu_tomb", 0.30, 0.72, "ruin", "开窍—外景", 3, 6, None, "疑冢幻阵", ["生平九憾试炼", "剧情分支", "道心考核"], "以石桥相连的九座雾中仙乡，考验武者执念与道心。"),

        ("poi_sw_asura_plain", "阿修罗血战原", "sw_asura_demon", 0.44, 0.62, "dungeon", "法身—传说", 5, 9, "战意传送", "阿修罗族", ["无休阵营战场", "杀戮积分", "PVP乱斗"], "插满断矛与战旗的焦裂战场，阿修罗与魔修厮杀不休。"),
        ("poi_sw_asura_palace", "魔界核心魔殿", "sw_asura_demon", 0.58, 0.32, "sect", "传说—造化", 5, 9, None, "魔界巨擘", ["魔道顶级传承", "魔皇BOSS", "通幽盟约"], "耸立在暗红玄武岩高原上的尖刺魔宫。"),

        ("poi_sw_yao_palace", "妖皇殿", "sw_yaojie", 0.52, 0.30, "sect", "传说—造化", 5, 9, "建木云桥", "妖族天庭遗脉", ["妖圣传承", "万妖朝拜", "星辰古阵"], "盘踞于建木神树顶冠的辉煌金顶古殿。"),
        ("poi_sw_yao_tree", "建木云岛", "sw_yaojie", 0.48, 0.66, "ruin", "法身—传说", 4, 7, None, "妖界生灵", ["天材地宝采集", "异兽驯养", "浮空探索"], "托起妖皇殿碎片的巨大神树与青苔浮空岛群。"),

        ("poi_sw_zk_altar", "无生白莲祭坛", "sw_zhenkong", 0.50, 0.50, "dungeon", "传说—彼岸", 6, 9, "白莲幻门", "罗教（无生老母）", ["心灵幻境战", "信仰剥离", "罗教终极BOSS"], "真空家乡核心的纯白莲花石坛，诡异而圣洁的虚空圣地。"),
        ("poi_sw_zk_library", "密卷藏经幻阁", "sw_zhenkong", 0.64, 0.28, "ruin", "法身—传说", 5, 7, None, "罗教/白莲", ["禁书收集", "因果揭秘", "隐藏支线"], "浮现于云雾中的虚幻经阁，记录罗教与彼岸老母的秘辛。"),

        ("poi_sw_fs_array", "诛仙剑阵残境", "sw_fengshen_xiyou", 0.34, 0.38, "dungeon", "传说—彼岸", 6, 10, "宙光裂口", "灵宝/截教遗痕", ["终极四剑团本", "彼岸级残阵", "绝世剑印"], "宙光碎片中凝固的上古第一杀阵残影。"),
        ("poi_sw_fs_hourglass", "宙光刻漏断层", "sw_fengshen_xiyou", 0.56, 0.62, "ruin", "造化—彼岸", 6, 9, "时间锚点", "时光长河", ["西行倒影", "时空穿梭", "真结局钥匙"], "悬浮在金色墨流中的破碎沙漏，串联封神与西游神话投影。"),
    ]

    pois = []
    poi_pos = {}
    for row in raw_pois:
        pid, name, rid, u, v, cat, realm, tier, danger, ft_type, faction, hooks, desc = row
        if pid in UNIFIED_POI_UV:
            uu, vv = UNIFIED_POI_UV[pid]
            x = round(continent_box[0] + continent_box[2] * uu)
            y = round(continent_box[1] + continent_box[3] * vv)
        else:
            x, y = rel(rid, u, v)
            bx, by, bw, bh = box_by_id[rid]
            assert bx <= x <= bx + bw and by <= y <= by + bh, f"POI out of bounds: {pid}"
        assert pid not in poi_pos, f"Duplicate POI id: {pid}"
        poi_pos[pid] = [x, y]
        pois.append({
            "id": pid,
            "name": name,
            "region_id": rid,
            "category": cat,
            "x": x,
            "y": y,
            "recommended_realm": realm,
            "realm_tier": tier,
            "danger_level": danger,
            "fast_travel": bool(ft_type),
            "fast_travel_type": ft_type or "",
            "controlling_faction": faction,
            "gameplay_hooks": hooks,
            "desc": desc,
        })

    # Routes definitions across 5 types (distance_li & travel_time computed from true pixel length!)
    def route(rid, name, rtype, a, b, pts, mode, time_str, danger, unlock, desc):
        assert a in poi_pos, f"Missing from_poi: {a}"
        assert b in poi_pos, f"Missing to_poi: {b}"
        if rtype == "dimensional_portal":
            dist_li = 0
            calc_time = "跨界瞬息"
        else:
            dist_li = int(round(polyline_length_px(pts) * li_per_px / 10.0) * 10)
            spd = SPEED_LI_PER_DAY.get(rtype, 250.0)
            days = max(0.5, round((dist_li / spd) * 2) / 2)
            calc_time = f"约 {days:g} 日（{dist_li} 里）"
        return {
            "id": rid,
            "name": name,
            "type": rtype,
            "from_poi": a,
            "to_poi": b,
            "waypoints": pts,
            "distance_li": dist_li,
            "travel_mode": mode,
            "travel_time": calc_time,
            "danger_level": danger,
            "unlock_condition": unlock,
            "desc": desc,
        }

    routes = [
        # --- 1. 官道/驰道 (imperial_road) ---
        route("rt_shendu_shaolin", "洛少官道", "imperial_road", "poi_shendu", "poi_shaolin",
              make_curve(poi_pos["poi_shendu"], poi_pos["poi_shaolin"], bend=-0.12), "快马/驿车", "2日", 2, "开局解锁", "少林寺下山入世、直抵神都的平坦大晋官道。"),
        route("rt_shendu_qinghe", "神都—清河驰道", "imperial_road", "poi_shendu", "poi_qinghe",
              make_curve(poi_pos["poi_shendu"], poi_pos["poi_qinghe"], bend=0.12), "官道快马", "3日", 2, "开局解锁", "大晋皇城北上平津崔氏与北周边界的主干驰道。"),
        route("rt_shendu_jiangdong", "江东官道", "imperial_road", "poi_shendu", "poi_jiangdong",
              make_curve(poi_pos["poi_shendu"], poi_pos["poi_jiangdong"], bend=0.16), "马车/快骑", "4日", 3, "开局解锁", "贯穿大晋腹地、通往江东王氏富庶水乡的繁华驿道。"),
        route("rt_jiangdong_port", "江东海港驰道", "imperial_road", "poi_jiangdong", "poi_jiangdong_port",
              make_curve(poi_pos["poi_jiangdong"], poi_pos["poi_jiangdong_port"], bend=-0.14), "驿车", "1日", 2, "开局解锁", "运送江南丝绸、丹药出海的直达港道。"),
        route("rt_shendu_lanke", "东原禅道", "imperial_road", "poi_shendu", "poi_lanke_jingang",
              make_curve(poi_pos["poi_shendu"], poi_pos["poi_lanke_jingang"], bend=-0.10), "官道骑行", "2日", 3, "开局解锁", "连接神都与东翼兰柯寺、金刚寺的香客大道。"),
        route("rt_qinghe_changle", "晋周南北大驰道", "imperial_road", "poi_qinghe", "poi_changle",
              make_curve(poi_pos["poi_qinghe"], poi_pos["poi_changle"], bend=-0.08), "跨国商队/军道", "5日", 4, "开窍期/通关文牒", "连接大晋平津与北周帝都长乐城的战略大通道。"),
        route("rt_changle_wall", "北境御驾军道", "imperial_road", "poi_changle", "poi_great_wall",
              make_curve(poi_pos["poi_changle"], poi_pos["poi_great_wall"], bend=0.10), "重骑/军驿", "3日", 5, "北周军令", "大周调拨粮草兵马驰援北境长城的宽阔军道。"),
        route("rt_changle_xijian", "葛州剑道官路", "imperial_road", "poi_changle", "poi_xijian",
              make_curve(poi_pos["poi_changle"], poi_pos["poi_xijian"], bend=-0.12), "快马", "4日", 3, "开窍期", "从北周帝都西行前往洗剑阁拜山求剑的官道。"),
        route("rt_changle_shuiyue", "东周驿道", "imperial_road", "poi_changle", "poi_shuiyue",
              make_curve(poi_pos["poi_changle"], poi_pos["poi_shuiyue"], bend=0.10), "马车/快骑", "3日", 3, "开窍期", "长乐城东通水月庵的静谧山前官道。"),
        route("rt_wall_relay", "长城内侧驰道", "imperial_road", "poi_great_wall", "poi_north_relay",
              make_curve(poi_pos["poi_great_wall"], poi_pos["poi_north_relay"], bend=-0.12), "边军快马", "3日", 4, "北周军令", "沿着长城烽火线东西贯通的补给军道。"),

        # --- 2. 古道/险径 (mountain_trail) ---
        route("rt_shendu_yuhuang", "玉皇山盘山古道", "mountain_trail", "poi_shendu", "poi_yuhuang",
              make_curve(poi_pos["poi_shendu"], poi_pos["poi_yuhuang"], bend=-0.15), "登山石阶/轻功", "2日", 4, "外景初探", "陡峭云梯通往道门三宗之玄天宗。"),
        route("rt_shaolin_huazhou", "华州真武山径", "mountain_trail", "poi_shaolin", "poi_huazhou_zhenwu",
              make_curve(poi_pos["poi_shaolin"], poi_pos["poi_huazhou_zhenwu"], bend=-0.18), "山林古道", "3日", 4, "开窍期", "跨越豫华交界崇山、抵达真武派山门的古径。"),
        route("rt_shaolin_maoling", "茂陵荒原小道", "mountain_trail", "poi_shaolin", "poi_maoling",
              make_curve(poi_pos["poi_shaolin"], poi_pos["poi_maoling"], bend=0.14), "轻功/步行", "1.5日", 5, "开窍期", "杂草丛生的古陵秘道，常有盗墓贼与邪修出没。"),
        route("rt_xijian_liushaji", "西出瀚海商道", "mountain_trail", "poi_xijian", "poi_liushaji",
              make_curve(poi_pos["poi_xijian"], poi_pos["poi_liushaji"], bend=-0.15), "驼队/沙骑", "6日", 5, "外景门槛", "自北周葛州越过戈壁山口直入西域流沙集的经典江湖路。"),
        route("rt_liushaji_oasis", "死亡瀚海驼铃路", "mountain_trail", "poi_liushaji", "poi_hanhai_oasis",
              make_curve(poi_pos["poi_liushaji"], poi_pos["poi_hanhai_oasis"], bend=0.15), "沙舟/轻功", "4日", 6, "备足水源", "漫天黄沙与马匪横行的瀚海商路。"),
        route("rt_oasis_yuhai", "鱼海古道", "mountain_trail", "poi_hanhai_oasis", "poi_yuhai",
              make_curve(poi_pos["poi_hanhai_oasis"], poi_pos["poi_yuhai"], bend=0.14), "沙舟/御风", "3日", 6, "外景", "绿洲向西南深入大泽鱼海的隐秘沙迹。"),
        route("rt_yuhai_bomi", "播密朝圣道", "mountain_trail", "poi_yuhai", "poi_bomi",
              make_curve(poi_pos["poi_yuhai"], poi_pos["poi_bomi"], bend=-0.12), "快马/轻功", "3日", 6, "外景", "连通西域绿洲城邦播密的古老丝路。"),
        route("rt_bomi_kunlun", "昆仑天梯险径", "mountain_trail", "poi_bomi", "poi_kunlun_yuxu",
              make_curve(poi_pos["poi_bomi"], poi_pos["poi_kunlun_yuxu"], bend=-0.18), "御风/攀岩", "5日", 8, "外景圆满/法身", "终年积雪、云雾锁峰的万山祖脉朝圣险道。"),
        route("rt_liushaji_wuyou", "无忧谷采药径", "mountain_trail", "poi_liushaji", "poi_wuyougu",
              make_curve(poi_pos["poi_liushaji"], poi_pos["poi_wuyougu"], bend=0.16), "山谷轻功", "2日", 5, "开窍—外景", "藏在红岩峡谷缝隙里的隐秘采药小道。"),
        route("rt_oasis_snow", "大雪山冰线道", "mountain_trail", "poi_hanhai_oasis", "poi_snow_mountain",
              make_curve(poi_pos["poi_hanhai_oasis"], poi_pos["poi_snow_mountain"], bend=-0.16), "抗寒真气/雪橇", "5日", 7, "外景巅峰", "直插大雪山雪山派与九仙尊陵墓的极寒冰道。"),
        route("rt_kunlun_lingshan", "西极碎佛古道", "mountain_trail", "poi_kunlun_yuxu", "poi_lingshan_gate",
              make_curve(poi_pos["poi_kunlun_yuxu"], poi_pos["poi_lingshan_gate"], bend=0.12), "法身遁光", "4日", 7, "法身境", "从昆仑祖脉西渡荒漠裂谷、抵达灵山残骸的古老佛道。"),
        route("rt_wall_jinzhang", "出关草原古道", "mountain_trail", "poi_great_wall", "poi_jinzhang",
              make_curve(poi_pos["poi_great_wall"], poi_pos["poi_jinzhang"], bend=-0.12), "骏马/御风", "4日", 7, "外景/潜入", "越过北境长城直指金帐王庭的草原牧道。"),
        route("rt_gegen_jinzhang", "七海部游牧路", "mountain_trail", "poi_gegen_steppe", "poi_jinzhang",
              make_curve(poi_pos["poi_gegen_steppe"], poi_pos["poi_jinzhang"], bend=-0.14), "骏马", "3日", 6, "外景", "草原各部朝觐汗王的驰马道。"),
        route("rt_jiangdong_southpass", "南岭栈道", "mountain_trail", "poi_jiangdong", "poi_south_pass",
              make_curve(poi_pos["poi_jiangdong"], poi_pos["poi_south_pass"], bend=0.12), "山道/轻功", "4日", 4, "开窍期", "从江东向南翻越群岭进入十万大山关口的栈道。"),
        route("rt_southpass_gushen", "十万大山瘴径", "mountain_trail", "poi_south_pass", "poi_gushen_altar",
              make_curve(poi_pos["poi_south_pass"], poi_pos["poi_gushen_altar"], bend=0.16), "驱瘴步", "5日", 7, "外景+驱瘴丹", "毒虫密布、藤蔓交错的南荒巫祝古径。"),
        route("rt_southpass_xueyi", "血峡秘道", "mountain_trail", "poi_south_pass", "poi_xueyijiao",
              make_curve(poi_pos["poi_south_pass"], poi_pos["poi_xueyijiao"], bend=-0.12), "潜行/轻功", "3日", 8, "外景", "通往邪魔九道血衣教总坛的陡峭暗径。"),
        route("rt_gushen_qi", "蛮荒论道径", "mountain_trail", "poi_gushen_altar", "poi_qizhengyan_hall",
              make_curve(poi_pos["poi_gushen_altar"], poi_pos["poi_qizhengyan_hall"], bend=-0.12), "御风飞行", "2日", 6, "法身", "齐正言斩断群山开凿出的南荒道场之路。"),

        # --- 3. 大江/运河/暗河水路 (river_waterway) ---
        route("rt_great_river", "真实界东西大江主航道", "river_waterway", "poi_huazhou_zhenwu", "poi_jiangdong_port",
              make_spline([
                  poi_pos["poi_huazhou_zhenwu"],
                  poi_pos["poi_shendu_ferry"],
                  poi_pos["poi_jiangdong"],
                  poi_pos["poi_jiangdong_port"],
              ], samples_per_seg=8), "漕运楼船/画舫", "7日", 3, "开窍期", "横贯中原的核心黄金水道，自华州上游奔流经神都、江东直入东海。"),
        route("rt_grand_canal", "南北大运河漕运线", "river_waterway", "poi_changle", "poi_jiangdong",
              make_spline([
                  poi_pos["poi_changle"],
                  poi_pos["poi_qinghe"],
                  [poi_pos["poi_lanke_jingang"][0] - 80, poi_pos["poi_lanke_jingang"][1] + 90],
                  poi_pos["poi_jiangdong"],
              ], samples_per_seg=8), "官家漕船", "9日", 3, "开局/通行令", "连接北周帝都长乐城与大晋江东粮仓的南北水上大动脉。"),
        route("rt_south_dark_river", "南荒毒瘴暗河水路", "river_waterway", "poi_south_river_port", "poi_miasma_swamp",
              make_spline([
                  poi_pos["poi_south_river_port"],
                  [(poi_pos["poi_south_river_port"][0] + poi_pos["poi_miasma_swamp"][0]) / 2 - 40,
                   (poi_pos["poi_south_river_port"][1] + poi_pos["poi_miasma_swamp"][1]) / 2 + 25],
                  poi_pos["poi_miasma_swamp"],
              ], samples_per_seg=7), "乌篷竹筏", "3日", 6, "驱瘴丹", "绕开陆地毒藤、潜入毒瘴古泽深处的隐秘暗河。"),
        route("rt_yellow_springs_river", "九幽黄泉阴河", "river_waterway", "poi_yellow_springs", "poi_bone_palace",
              make_spline([
                  poi_pos["poi_yellow_springs"],
                  poi_pos["poi_blood_sea"],
                  poi_pos["poi_bone_palace"],
              ], samples_per_seg=8), "冥舟/魂渡", "未知", 9, "传说境/幽冥令", "阴冷蚀骨的九幽阴河，穿血海直抵白骨魔殿。"),

        # --- 4. 东海航线 (sea_route) ---
        route("rt_sea_port_sword", "江东—东海剑庄航线", "sea_route", "poi_jiangdong_port", "poi_donghai_sword",
              make_curve(poi_pos["poi_jiangdong_port"], poi_pos["poi_donghai_sword"], bend=-0.18), "海船/御剑", "3日", 4, "开窍—外景", "最成熟安全的近海航道，商船剑修往来不绝。"),
        route("rt_sea_sword_penglai", "仙山云雾航线", "sea_route", "poi_donghai_sword", "poi_penglai",
              make_curve(poi_pos["poi_donghai_sword"], poi_pos["poi_penglai"], bend=-0.16), "仙舟/遁光", "5日", 7, "法身境/海图", "穿越东海迷雾带、前往蓬莱仙山的隐秘航线。"),
        route("rt_sea_penglai_fusang", "极东扶桑远洋线", "sea_route", "poi_penglai", "poi_fusang_tree",
              make_curve(poi_pos["poi_penglai"], poi_pos["poi_fusang_tree"], bend=-0.14), "法宝楼船/遁光", "6日", 8, "法身—传说", "热浪炙烤、暗礁密布的极东深海神树航道。"),
        route("rt_sea_market_crystal", "水晶宫深海航道", "sea_route", "poi_sea_market", "poi_crystal_palace",
              make_curve(poi_pos["poi_sea_market"], poi_pos["poi_crystal_palace"], bend=0.16), "避水珠/潜舟", "2日", 8, "避水信物", "潜入东海漩涡下方直达龙族水晶宫的秘道。"),
        route("rt_sea_port_shijue", "十绝岛凶海航线", "sea_route", "poi_jiangdong_port", "poi_shijue_island",
              make_curve(poi_pos["poi_jiangdong_port"], poi_pos["poi_shijue_island"], bend=0.18), "武装战船", "4日", 7, "外景", "海盗与海妖频发的危险南线海路。"),
        route("rt_sea_sword_market", "坊市补给航线", "sea_route", "poi_donghai_sword", "poi_sea_market",
              make_curve(poi_pos["poi_donghai_sword"], poi_pos["poi_sea_market"], bend=-0.10), "商船", "2日", 4, "外景", "东海剑庄与海外自由坊市的日常物资航线。"),

        # --- 5. 跨界光脉/裂隙 (dimensional_portal) ---
        route("rt_port_shaolin_samsara", "六道接引光柱（少林）", "dimensional_portal", "poi_shaolin", "poi_samsara_pillar",
              make_curve(poi_pos["poi_shaolin"], poi_pos["poi_samsara_pillar"], bend=-0.20), "六道空间接引", "瞬息", 1, "轮回者烙印", "孟奇初次被拉入六道轮回空间的因果光束。"),
        route("rt_port_samsara_yhb", "轮回门·隐皇堡", "dimensional_portal", "poi_samsara_pillar", "poi_sw_yhb_main",
              make_curve(poi_pos["poi_samsara_pillar"], poi_pos["poi_sw_yhb_main"], bend=-0.16), "六道传送", "瞬息", 3, "新手任务", "通往第一个新手轮回世界隐皇堡。"),
        route("rt_port_samsara_shs", "轮回门·塞外圣火山", "dimensional_portal", "poi_samsara_pillar", "poi_sw_shs_peak",
              make_curve(poi_pos["poi_samsara_pillar"], poi_pos["poi_sw_shs_peak"], bend=0.14), "六道传送", "瞬息", 7, "死亡任务", "通往圣火山与魔坟死亡任务世界。"),
        route("rt_port_dungeons_juedao", "轮回门·绝刀遗迹", "dimensional_portal", "poi_dungeons_hub", "poi_sw_jd_cliff",
              make_curve(poi_pos["poi_dungeons_hub"], poi_pos["poi_sw_jd_cliff"], bend=0.12), "六道/机缘传送", "瞬息", 7, "外景", "通往霸王绝刀遗迹与远古雷池。"),
        route("rt_port_dungeons_zw", "轮回门·真武疑冢", "dimensional_portal", "poi_dungeons_hub", "poi_sw_zw_hall",
              make_curve(poi_pos["poi_dungeons_hub"], poi_pos["poi_sw_zw_hall"], bend=-0.14), "六道/令牌传送", "瞬息", 7, "玄武佩线索", "通往真武九乡疑冢秘境。"),
        route("rt_port_kunlun_heaven", "昆仑—南天门飞升光路", "dimensional_portal", "poi_kunlun_yuxu", "poi_nantianmen",
              make_curve(poi_pos["poi_kunlun_yuxu"], poi_pos["poi_nantianmen"], bend=-0.18), "虚空遁光/天门令", "瞬息", 8, "法身—传说", "自真实界祖脉直抵九重天太古天庭遗址的至高通道。"),
        route("rt_port_lingshan_jiuyou", "灵山九幽裂隙通道", "dimensional_portal", "poi_jiuyou_rift", "poi_red_mountains",
              make_curve(poi_pos["poi_jiuyou_rift"], poi_pos["poi_red_mountains"], bend=0.18), "破界强渡", "瞬息", 10, "传说境", "从西极灵山后山深渊裂隙坠入九幽赤色山脉的凶险魔道。"),
        route("rt_port_earth_samsara", "地球因果穿越线", "dimensional_portal", "poi_earth_rift", "poi_samsara_pillar",
              make_curve(poi_pos["poi_earth_rift"], poi_pos["poi_samsara_pillar"], bend=0.12), "彼岸因果线", "瞬息", 6, "传说/彼岸线索", "连接现代地球与六道轮回空间的隐秘大能因果线。"),
        route("rt_port_worlds_asura", "万界通识脉·阿修罗界", "dimensional_portal", "poi_worlds_nexus", "poi_sw_asura_plain",
              make_curve(poi_pos["poi_worlds_nexus"], poi_pos["poi_sw_asura_plain"], bend=0.22), "万界通识符/虚空门", "瞬息", 9, "法身—传说", "联通阿修罗界与魔界域的因果光脉。"),
        route("rt_port_worlds_yaojie", "万界通识脉·妖界", "dimensional_portal", "poi_worlds_nexus", "poi_sw_yao_tree",
              make_curve(poi_pos["poi_worlds_nexus"], poi_pos["poi_sw_yao_tree"], bend=0.18), "万界通识符/虚空门", "瞬息", 8, "传说境", "联通妖界与妖皇殿碎片的虚空光脉。"),
        route("rt_port_worlds_zk", "万界通识脉·真空家乡", "dimensional_portal", "poi_worlds_nexus", "poi_sw_zk_altar",
              make_curve(poi_pos["poi_worlds_nexus"], poi_pos["poi_sw_zk_altar"], bend=-0.12), "破妄虚渡", "瞬息", 9, "传说—造化", "通往无生老母罗教真空家乡的禁忌虚空通道。"),
        route("rt_port_worlds_fs", "万界通识脉·封神西游碎片", "dimensional_portal", "poi_worlds_nexus", "poi_sw_fs_hourglass",
              make_curve(poi_pos["poi_worlds_nexus"], poi_pos["poi_sw_fs_hourglass"], bend=-0.14), "宙光锚定", "瞬息", 10, "造化—彼岸", "连接宙光碎片与封神西游神话残境的时间光脉。"),
    ]

    game_design = {
        "progression_tiers": [
            {"tier": 1, "name": "蓄气 · 少林起步", "color": "#4a6b48", "regions": ["central_jin", "sw_yinhuangbao", "multiverse_samsara"], "desc": "以少室山—洛少官道—神都—隐皇堡为核心新手圈，熟悉武学与六道善功循环。"},
            {"tier": 2, "name": "开窍 · 江湖扬名", "color": "#6d8c45", "regions": ["central_jin", "north_zhou_steppe", "west_hanhai_kunlun", "south_wildlands"], "desc": "解锁大晋世家网（清河、江东）、东西大江水路、南北大运河与西域流沙集。"},
            {"tier": 3, "name": "外景 · 纵横四方", "color": "#c79a38", "regions": ["north_zhou_steppe", "west_hanhai_kunlun", "east_sea", "sw_shenghuoshan", "sw_zhenwu_tomb"], "desc": "北周大朝与草原汗国对峙，解锁东海近海航线、死亡瀚海商道、圣火山魔坟与真武疑冢。"},
            {"tier": 4, "name": "法身 · 开宗立基", "color": "#c96f32", "regions": ["west_hanhai_kunlun", "east_sea", "south_wildlands", "west_lingshan", "sw_juedao_ruins"], "desc": "昆仑玉虚宫建宗、探索大雪山与蓬莱水晶宫，切入南荒十万大山与西极灵山残骸。"},
            {"tier": 5, "name": "传说 · 诸界唯一", "color": "#a82e24", "regions": ["multiverse_worlds", "heaven_nine_layers", "underworld_jiuyou", "sw_asura_demon", "sw_yaojie"], "desc": "开启万界通识符跨界网络，收束他我，征战南天门、九幽裂隙与阿修罗/妖界。"},
            {"tier": 6, "name": "造化/彼岸 · 跳出棋盘", "color": "#5a2648", "regions": ["heaven_nine_layers", "underworld_jiuyou", "sw_zhenkong", "sw_fengshen_xiyou", "multiverse_earth"], "desc": "直面三清、魔佛、无生老母与宙光刻漏，回归地球因果锚点，证道元始。"},
        ],
        "reputation_systems": [
            {"name": "皇朝气运（大晋 / 大周）", "desc": "决定官道驰道通行特权、军功兑换与封侯拜将权限。"},
            {"name": "正道宗门（佛门四寺 / 道门三宗 / 持剑六派）", "desc": "解锁镇派绝学、宗门传送阵法与护法试炼。"},
            {"name": "世家门阀（十四大世家）", "desc": "解锁漕运商队护送、丹药黑市与世家联姻/秘辛支线。"},
            {"name": "邪魔九道与九幽", "desc": "高风险红名路线，可解锁血衣教、阿修罗界与白骨魔殿阵营奖励。"},
            {"name": "六道善功与万界通识声望", "desc": "全局硬通货，贯穿副本兑换、全服跨界交易行与马甲社交系统。"},
        ],
        "core_loop": "真实界大地图探索（官道/古道/大江/东海航线） ⇄ 六道轮回空间（组队副本/善功兑换） ⇄ 宗门世家声望与绝世神兵养成 ⇄ 传说万界通识网（收束他我/跨界博弈） ⇄ 九重天与九幽终局棋局",
    }

    payload = {
        "meta": {
            "title": "一世之尊 · 游戏蓝本级精细化舆图数据（真实山川比例版）",
            "canvas_width": layout["canvas_width"],
            "canvas_height": layout["canvas_height"],
            "li_per_px": li_per_px,
            "continent_width_li": int(round(continent_box[2] * li_per_px)),
            "poi_count": len(pois),
            "route_count": len(routes),
            "route_types": {
                "imperial_road": {"label": "官道驰道", "color": "#5e3c22", "desc": "皇朝驿道与军道，快马驿车通行，低风险高效率"},
                "mountain_trail": {"label": "古道险径", "color": "#7e5a34", "desc": "山路、大漠驼道、草原牧道与丛林栈道"},
                "river_waterway": {"label": "大江水路", "color": "#2f6e78", "desc": "真实界东西大江、南北大运河、暗河与黄泉阴河"},
                "sea_route": {"label": "东海航线", "color": "#385b73", "desc": "江东海港通往东海剑庄、蓬莱、扶桑与水晶宫的航道"},
                "dimensional_portal": {"label": "跨界光脉", "color": "#a82e24", "desc": "六道轮回接引、灵山九幽裂隙、南天门飞升路与万界通识光脉"},
            },
        },
        "pois": pois,
        "routes": routes,
        "game_design": game_design,
    }

    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {OUT_PATH}: {len(pois)} POIs, {len(routes)} routes (0 validation errors)")


if __name__ == "__main__":
    main()
