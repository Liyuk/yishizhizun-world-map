#!/usr/bin/env python3
"""
Build 《一世之尊》 v2 World Architecture:
- 25 clickable secondary zones (11 cohesive real-world zones on the new
  non-Earth Eastern Xianxia continent + 2 upper/lower + 4 multiverse + 8 small worlds)
- ~118 canonical POIs (all major cities, 14/14 世家, 4/4 佛寺, 3/3 道宗,
  6/6 持剑六派, 6/6 天下六擘, 9/9 邪魔九道)
- Strictly reachable routes with true distance_li & speed-based travel_time
- 7-character squad timeline (孟奇、江芷薇、齐正言、阮玉书、张远山、顾小桑、高览)
  across all 10 story stages (Volumes 1-8)

Updates:
- data/world_index.json
- data/game_world_graph.json
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX_PATH = ROOT / "data" / "world_index.json"
GRAPH_PATH = ROOT / "data" / "game_world_graph.json"
REGIONS_DIR = ROOT / "assets" / "regions"

CANVAS_W = 6144
CANVAS_H = 4608
CONTINENT_BOX = [992, 960, 4160, 2340]  # Exact 16:9 ratio on real_world_unified_v2.jpg
LI_PER_PX = 3.0

FIXED_BOXES = {
    "heaven_nine_layers": [2160, 140, 1824, 560],
    "underworld_jiuyou": [2160, 3820, 1824, 560],
    "multiverse_samsara": [1080, 190, 580, 520],
    "multiverse_earth": [4484, 190, 580, 520],
    "multiverse_dungeons": [1080, 3840, 580, 520],
    "multiverse_worlds": [4484, 3840, 580, 520],
}

# 13 small-world medallions: 6 left + 7 right, matching stitch_map.py
SMALL_WORLD_BOXES = {
    "sw_yinhuangbao": [130, 120, 680, 650],
    "sw_shaohuashan": [130, 860, 680, 650],
    "sw_shier_xiangshen": [130, 1600, 680, 650],
    "sw_shenghuoshan": [130, 2340, 680, 650],
    "sw_juedao_ruins": [130, 3080, 680, 650],
    "sw_zhenwu_tomb": [130, 3820, 680, 650],
    "sw_jianhuang": [5354, 110, 630, 560],
    "sw_xiyou_lingshan": [5354, 740, 630, 560],
    "sw_asura_demon": [5354, 1370, 630, 560],
    "sw_yaojie": [5354, 2000, 630, 560],
    "sw_zhenkong": [5354, 2630, 630, 560],
    "sw_biyougong": [5354, 3260, 630, 560],
    "sw_fengshen_xiyou": [5354, 3890, 630, 560],
}

SPEED_LI_PER_DAY = {
    "imperial_road": 400.0,
    "mountain_trail": 160.0,
    "river_waterway": 320.0,
    "sea_route": 450.0,
}


def c_pt(u, v):
    return [round(CONTINENT_BOX[0] + CONTINENT_BOX[2] * u), round(CONTINENT_BOX[1] + CONTINENT_BOX[3] * v)]


def poly_bbox(poly_uv):
    xs = [CONTINENT_BOX[0] + CONTINENT_BOX[2] * u for u, v in poly_uv]
    ys = [CONTINENT_BOX[1] + CONTINENT_BOX[3] * v for u, v in poly_uv]
    x0, x1 = int(min(xs)), int(max(xs))
    y0, y1 = int(min(ys)), int(max(ys))
    return [x0, y0, max(1, x1 - x0), max(1, y1 - y0)]


def make_curve(p1, p2, bend=0.0, steps=10):
    x1, y1 = p1
    x2, y2 = p2
    dx, dy = x2 - x1, y2 - y1
    dist = math.hypot(dx, dy)
    if dist < 1:
        return [[round(x1), round(y1)], [round(x2), round(y2)]]
    mx, my = (x1 + x2) / 2.0, (y1 + y2) / 2.0
    nx, ny = -dy / dist, dx / dist
    cx, cy = mx + nx * dist * bend, my + ny * dist * bend
    pts = []
    for i in range(steps + 1):
        t = i / steps
        pts.append([
            round((1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t ** 2 * x2),
            round((1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t ** 2 * y2),
        ])
    return pts


def make_spline(points, samples_per_seg=6):
    if len(points) <= 2:
        return [[round(p[0]), round(p[1])] for p in points]
    pts = [points[0]] + list(points) + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for s in range(samples_per_seg):
            t = s / samples_per_seg
            t2, t3 = t * t, t * t * t
            x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
            y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
            out.append([round(x), round(y)])
    out.append([round(points[-1][0]), round(points[-1][1])])
    return out


def polyline_length_px(pts):
    return sum(math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1))


def main():
    old_world = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
    outer_regions = [r for r in old_world["regions"] if r["layer"] != "real_world"]

    # 11 cohesive real-world secondary zones mapped directly to real_world_unified_v2.jpg
    rw_zones = [
        {
            "id": "zone_steppe",
            "name": "苍茫草原·金帐汗国",
            "layer": "real_world",
            "image_file_override": "zone_steppe.jpg",
            "relative_position": "长城以北的广袤游牧草原",
            "zone_polygon": [[0.34, 0.04], [0.76, 0.04], [0.74, 0.21], [0.54, 0.22], [0.36, 0.20]],
            "geography": "广袤无垠的北境草原与缓坡丘陵，散落游牧毡帐与金帐王庭，北境长城将草原与北周隔绝。",
            "factions": [
                {"name": "金帐汗国", "type": "皇朝", "alignment": "中立", "desc": "草原游牧霸主，古尔多雄踞王庭。"},
                {"name": "长生天萨满体系", "type": "道门", "alignment": "中立", "desc": "草原信仰体系，掌控祭典与巫祝秘法。"},
                {"name": "海拉苏部", "type": "组织", "alignment": "中立", "desc": "葛根高勒草原大部族，大日王脉所在。"},
            ],
            "clans": [{"name": "海拉苏部（大日王脉）", "location": "葛根高勒草原", "desc": "草原王侯氏族之一。"}],
            "landmarks": [{"name": "草原金帐王庭", "type": "城池", "desc": "汗国中枢。"}, {"name": "葛根高勒草原", "type": "山脉", "desc": "草原腹地牧场。"}],
            "key_characters": ["古尔多", "阿娅", "草原大萨满"],
            "connections": ["zone_beizhou", "zone_gezhou_hexi"],
            "plot_significance": "北境风云与草原雄主古尔多争霸的核心舞台。",
        },
        {
            "id": "zone_beizhou",
            "name": "北周·长乐与燕云",
            "layer": "real_world",
            "image_file_override": "zone_beizhou.jpg",
            "relative_position": "长城以南、中州以北的北方皇朝核心",
            "zone_polygon": [[0.43, 0.22], [0.77, 0.21], [0.77, 0.37], [0.47, 0.37]],
            "geography": "北倚巍峨长城山岭，南接平原河流，长乐城、陪京、巨原与卢龙重镇扼守南北战略要冲。",
            "factions": [
                {"name": "大周皇朝（北周）", "type": "皇朝", "alignment": "正道", "desc": "人皇高览统御，后期一统中原。"},
                {"name": "水月庵", "type": "佛门", "alignment": "正道", "desc": "佛门四寺之一，坐落北周境内。"},
                {"name": "画眉山庄", "type": "组织", "alignment": "正道", "desc": "天下六擘之一，风雅豪门。"},
                {"name": "长生教", "type": "魔道", "alignment": "邪魔", "desc": "邪魔九道之一，暗中渗透北周与草原。"},
            ],
            "clans": [
                {"name": "长乐高氏", "location": "长乐城", "desc": "北周皇族，当世人皇高览本家。"},
                {"name": "卢龙夏侯氏", "location": "卢龙城", "desc": "北疆军功世家。"},
                {"name": "巨原上官氏", "location": "巨原城", "desc": "大周核心勋贵。"},
                {"name": "陪京曹氏", "location": "陪京", "desc": "盘踞陪京的显赫大族。"},
            ],
            "landmarks": [{"name": "长乐城", "type": "城池", "desc": "大周皇都。"}, {"name": "北境长城·边关", "type": "城池", "desc": "天下第一雄关。"}],
            "key_characters": ["高览", "夏侯渊", "上官氏"],
            "connections": ["zone_steppe", "zone_zhongzhou", "zone_gezhou_hexi", "zone_jiangdong"],
            "plot_significance": "大周崛起与统一中原的政治军事中枢。",
        },
        {
            "id": "zone_zhongzhou",
            "name": "中州·神都与少室",
            "layer": "real_world",
            "image_file_override": "zone_zhongzhou.jpg",
            "relative_position": "真实界大陆正中央腹地",
            "zone_polygon": [[0.44, 0.37], [0.68, 0.37], [0.65, 0.59], [0.45, 0.59]],
            "geography": "广袤平原与大江中游，方正巍峨的神都雄踞核心，西倚苍翠少室山少林寺，北接纯阳与恒原。",
            "factions": [
                {"name": "大晋皇朝（六扇门）", "type": "皇朝", "alignment": "正道", "desc": "前期中原正统，六扇门总管天地人榜。"},
                {"name": "少林寺", "type": "佛门", "alignment": "正道", "desc": "孟奇起步之地，禅宗泰斗。"},
                {"name": "纯阳宗", "type": "道门", "alignment": "正道", "desc": "道门三宗之一。"},
                {"name": "玄天宗", "type": "道门", "alignment": "正道", "desc": "道门三宗之一，玉皇山圣地。"},
                {"name": "铁衣楼", "type": "组织", "alignment": "正道", "desc": "天下六擘之一，刚猛横练。"},
                {"name": "丐帮", "type": "组织", "alignment": "正道", "desc": "天下六擘之一，市井情报网。"},
                {"name": "太岳派", "type": "组织", "alignment": "正道", "desc": "天下六擘之一，雄镇中州名山。"},
                {"name": "灭天门 / 不仁楼 / 修罗寺", "type": "魔道", "alignment": "邪魔", "desc": "潜伏中原的邪魔九道势力。"},
            ],
            "clans": [
                {"name": "神都赵氏", "location": "神都", "desc": "大晋皇族。"},
                {"name": "神都苏氏", "location": "神都", "desc": "孟奇（苏孟）俗世渊源。"},
                {"name": "平津崔氏", "location": "平津城", "desc": "大晋门阀翘楚。"},
                {"name": "恒原郑氏", "location": "恒原城", "desc": "诗礼传家名门。"},
                {"name": "周郡王氏", "location": "周郡城", "desc": "中原望族。"},
            ],
            "landmarks": [{"name": "神都", "type": "城池", "desc": "大晋帝都。"}, {"name": "少室山·少林寺", "type": "宗门", "desc": "佛门圣地。"}],
            "key_characters": ["孟奇", "顾小桑", "赵恒", "玄悲", "陆大先生"],
            "connections": ["zone_beizhou", "zone_jiangdong", "zone_huanzhou_longxi", "zone_south_wildlands", "multiverse_samsara"],
            "plot_significance": "全书开篇少林起步、神都人榜争锋与六道接引的绝对中心。",
        },
        {
            "id": "zone_jiangdong",
            "name": "江东·水乡与东岸",
            "layer": "real_world",
            "image_file_override": "zone_jiangdong.jpg",
            "relative_position": "中州以东、濒临东海的富庶水网三角洲",
            "zone_polygon": [[0.65, 0.37], [0.80, 0.37], [0.80, 0.78], [0.62, 0.76]],
            "geography": "大江下游水网纵横、烟雨石桥，琅琊、庐阳、江东主城与东岸海港扼守出海要道。",
            "factions": [
                {"name": "兰柯寺", "type": "佛门", "alignment": "正道", "desc": "佛门四寺之一，镇守中原东翼。"},
                {"name": "藏剑楼", "type": "道门", "alignment": "正道", "desc": "持剑六派之一，收藏天下名剑。"},
                {"name": "碧月剑派", "type": "道门", "alignment": "正道", "desc": "持剑六派之一。"},
                {"name": "大江帮", "type": "组织", "alignment": "中立", "desc": "天下六擘之一，掌控大江漕运水路。"},
                {"name": "大罗教 / 素女道", "type": "魔道", "alignment": "邪魔", "desc": "潜伏江南暗处的邪魔九道。"},
            ],
            "clans": [
                {"name": "江东王氏", "location": "江东主城", "desc": "江南第一豪族，王思远本家。"},
                {"name": "琅琊阮氏", "location": "琅琊城", "desc": "阮玉书祖地，音律名门。"},
                {"name": "庐阳宋氏", "location": "庐阳城", "desc": "漕运与铸兵豪门。"},
            ],
            "landmarks": [{"name": "江东水乡", "type": "城池", "desc": "江南繁华核心。"}, {"name": "江东海港", "type": "城池", "desc": "出海东海的深水大港。"}],
            "key_characters": ["王思远", "阮玉书", "大江帮帮主"],
            "connections": ["zone_zhongzhou", "zone_beizhou", "zone_east_sea", "zone_south_wildlands"],
            "plot_significance": "世家门阀博弈、大江漕运与出海东海仙山的必经枢纽。",
        },
        {
            "id": "zone_huanzhou_longxi",
            "name": "桓陇·三山四水与西凉",
            "layer": "real_world",
            "image_file_override": "zone_huanzhou_longxi.jpg",
            "relative_position": "中州以西、南荒以北的险峻山川重镇",
            "zone_polygon": [[0.30, 0.42], [0.46, 0.42], [0.46, 0.72], [0.28, 0.70]],
            "geography": "三山四水交汇之地，峡谷关隘纵横，桓州、邺都、秦山城、陇南与西凉扼守西南西北要道。",
            "factions": [
                {"name": "真武派", "type": "道门", "alignment": "正道", "desc": "道门三宗之一，镇守华州真武山脉。"},
                {"name": "浣花剑派", "type": "道门", "alignment": "正道", "desc": "持剑六派之一，坐落桓州西南。"},
                {"name": "青辰派", "type": "组织", "alignment": "正道", "desc": "天下六擘之一，西南名门。"},
                {"name": "生死无常宗", "type": "魔道", "alignment": "邪魔", "desc": "邪魔九道中的诡秘暗杀宗门。"},
            ],
            "clans": [
                {"name": "陇南张氏", "location": "陇南城", "desc": "西陲门阀世家。"},
                {"name": "西凉司马氏", "location": "西凉城", "desc": "西北武勋世家。"},
            ],
            "landmarks": [{"name": "桓州城", "type": "城池", "desc": "西南第一州城。"}, {"name": "秦山城", "type": "城池", "desc": "六扇门情报重镇。"}],
            "key_characters": ["张远山", "真武掌门", "浣花阁主"],
            "connections": ["zone_zhongzhou", "zone_gezhou_hexi", "zone_south_wildlands", "zone_hanhai"],
            "plot_significance": "连接中原、西域与南荒的咽喉山地，早期与中期江湖大战频发。",
        },
        {
            "id": "zone_gezhou_hexi",
            "name": "葛州·洗剑与河西走廊",
            "layer": "real_world",
            "image_file_override": "zone_gezhou_hexi.jpg",
            "relative_position": "北周与西域瀚海之间的狭长边塞走廊",
            "zone_polygon": [[0.32, 0.20], [0.46, 0.22], [0.46, 0.42], [0.30, 0.42]],
            "geography": "东接绿野山麓与洗剑阁剑谷，西通荒漠关隘，是中原西出瀚海的咽喉。",
            "factions": [
                {"name": "洗剑阁", "type": "道门", "alignment": "正道", "desc": "持剑六派之一，江芷薇师门。"},
            ],
            "clans": [{"name": "葛州崔氏", "location": "葛州城", "desc": "北周西境望族，与平津崔氏同源。"}],
            "landmarks": [{"name": "葛州·洗剑阁", "type": "宗门", "desc": "剑道圣地。"}, {"name": "葛州城", "type": "城池", "desc": "西出走廊重城。"}],
            "key_characters": ["江芷薇", "苏无名", "洗剑阁主"],
            "connections": ["zone_beizhou", "zone_steppe", "zone_huanzhou_longxi", "zone_hanhai"],
            "plot_significance": "主角团西出瀚海、北周与西域往来的核心走廊。",
        },
        {
            "id": "zone_hanhai",
            "name": "西域·死亡瀚海与绿洲诸国",
            "layer": "real_world",
            "image_file_override": "zone_hanhai.jpg",
            "relative_position": "河西走廊以西、昆仑以南/北的大漠绿洲盆地",
            "zone_polygon": [[0.14, 0.30], [0.34, 0.30], [0.32, 0.56], [0.14, 0.54]],
            "geography": "漫天黄沙与戈壁峡谷之间点缀着碧蓝鱼海与绿洲城邦，东缘流沙集为西入瀚海最后集镇，葬神山金刚寺坐镇葬神沙漠。",
            "factions": [
                {"name": "金刚寺（葬神山）", "type": "佛门", "alignment": "正道", "desc": "佛门四大寺之一，坐落西域葬神山/葬神沙漠，毗邻死亡瀚海。"},
                {"name": "拜火教", "type": "组织", "alignment": "中立", "desc": "西域古老火焰教派。"},
                {"name": "欢喜庙", "type": "魔道", "alignment": "邪魔", "desc": "邪魔九道之一，盘踞大漠暗处。"},
                {"name": "瀚海马匪与散修", "type": "组织", "alignment": "中立", "desc": "活跃于死亡瀚海的沙盗与商帮。"},
            ],
            "clans": [{"name": "西域绿洲豪强", "location": "播密城 / 安国城 / 流沙集", "desc": "掌控绿洲水源与商路税金。"}],
            "landmarks": [{"name": "流沙集", "type": "城池", "desc": "西入死亡瀚海最后一个集镇。"}, {"name": "葬神山·金刚寺", "type": "宗门", "desc": "佛门四寺之一。"}, {"name": "鱼海", "type": "遗迹", "desc": "大漠翡翠湖泊。"}],
            "key_characters": ["安国邪", "瀚海刀客", "苏孟", "玄悲"],
            "connections": ["zone_gezhou_hexi", "zone_kunlun_snow", "zone_huanzhou_longxi"],
            "plot_significance": "第二卷《平沙茫茫黄入天》核心历练舞台，亦是玄悲携孟奇赴金刚寺质问盗经的必经之地。",
        },
        {
            "id": "zone_kunlun_snow",
            "name": "昆仑祖脉与大雪山",
            "layer": "real_world",
            "image_file_override": "zone_kunlun_snow.jpg",
            "relative_position": "西域西北与正西的万山之祖雪峰高原",
            "zone_polygon": [[0.14, 0.08], [0.35, 0.08], [0.34, 0.30], [0.13, 0.30]],
            "geography": "终年积雪的万丈祖脉高原，云海深处矗立玉虚宫，南麓冰川藏着大雪山派与九仙尊陵墓。",
            "factions": [
                {"name": "玉虚宫（元始道场）", "type": "道门", "alignment": "彼岸", "desc": "孟奇后期重建的元始道场。"},
                {"name": "雪山派", "type": "道门", "alignment": "正道", "desc": "持剑六派之一，世代守护九位上古仙尊陵墓。"},
            ],
            "clans": [],
            "landmarks": [{"name": "昆仑山·玉虚宫", "type": "宗门", "desc": "万山之祖道场。"}, {"name": "大雪山", "type": "山脉", "desc": "无尽渊海与九仙尊陵墓。"}],
            "key_characters": ["孟奇（元皇）", "雪山掌门", "道德/灵宝投影"],
            "connections": ["zone_hanhai", "zone_lingshan", "heaven_nine_layers"],
            "plot_significance": "孟奇法身立基、开宗建教并直通九重天南天门的至高祖脉。",
        },
        {
            "id": "zone_lingshan",
            "name": "西极·灵山坠落遗迹（真实界本体）",
            "layer": "real_world",
            "image_file_override": "zone_lingshan.jpg",
            "relative_position": "昆仑西南绝境、真实界上古佛土残骸（区别于死亡任务大雷音寺小世界）",
            "zone_polygon": [[0.01, 0.36], [0.15, 0.36], [0.15, 0.80], [0.01, 0.80]],
            "geography": "坠落倾覆的巨大石阶佛山与断塔，裂隙深处直通九幽魔域。",
            "factions": [
                {"name": "魔佛阿难一脉", "type": "魔道", "alignment": "彼岸", "desc": "引发灵山崩灭的古老魔佛。"},
                {"name": "佛祖镇压禁制", "type": "佛门", "alignment": "正道", "desc": "残留佛门封印。"},
            ],
            "clans": [],
            "landmarks": [{"name": "灵山坠落遗迹", "type": "遗迹", "desc": "万佛逆转大阵。"}, {"name": "九幽裂隙口", "type": "秘境", "desc": "通往九幽的深渊裂隙。"}],
            "key_characters": ["魔佛阿难", "无上真佛", "佛门古尊"],
            "connections": ["zone_hanhai", "zone_kunlun_snow", "underworld_jiuyou"],
            "plot_significance": "揭开灵山崩灭与六道真相的禁忌之地，真实界通往九幽的真实裂隙。",
        },
        {
            "id": "zone_south_wildlands",
            "name": "南荒·十万大山",
            "layer": "real_world",
            "image_file_override": "zone_south_wildlands.jpg",
            "relative_position": "中州与桓陇以南的蛮荒丛林山地",
            "zone_polygon": [[0.28, 0.70], [0.64, 0.70], [0.64, 0.98], [0.24, 0.98]],
            "geography": "十万大山云雾瘴气弥漫，暗河纵横，蛮族部落、巫蛊祭坛与血衣教总坛深藏峡谷。",
            "factions": [
                {"name": "血衣教", "type": "魔道", "alignment": "邪魔", "desc": "邪魔九道大本营之一。"},
                {"name": "南荒蛮族与蛊神一脉", "type": "妖族", "alignment": "中立", "desc": "信奉原始蛊神与巫祝。"},
                {"name": "齐正言魔道道场", "type": "魔道", "alignment": "中立", "desc": "齐正言以武入魔的南荒秘境。"},
            ],
            "clans": [{"name": "南荒巫祝氏族", "location": "十万大山各部", "desc": "世代守护蛊神祭坛。"}],
            "landmarks": [{"name": "十万大山", "type": "山脉", "desc": "原始毒瘴丛林。"}, {"name": "蛊神祭坛", "type": "秘境", "desc": "蛮族祭祀圣地。"}],
            "key_characters": ["齐正言", "血海罗刹", "蛊神"],
            "connections": ["zone_zhongzhou", "zone_huanzhou_longxi", "zone_jiangdong"],
            "plot_significance": "齐正言立足成魔与南荒妖魔混战的重要地图。",
        },
        {
            "id": "zone_east_sea",
            "name": "东海·群岛与海外仙山",
            "layer": "real_world",
            "image_file_override": "zone_east_sea.jpg",
            "relative_position": "江东海岸以东的浩瀚仙海与群岛",
            "zone_polygon": [[0.80, 0.24], [0.99, 0.24], [0.99, 0.90], [0.80, 0.90]],
            "geography": "浩渺碧波之上星罗棋布海外仙山、金色扶桑神树岛，海渊之下盘踞东海龙宫水晶宫。",
            "factions": [
                {"name": "东海剑庄", "type": "道门", "alignment": "正道", "desc": "持剑六派之一，何氏祖业。"},
                {"name": "东海龙宫（水晶宫）", "type": "妖族", "alignment": "中立", "desc": "水晶宫水族霸主。"},
                {"name": "十绝岛邪修", "type": "魔道", "alignment": "邪魔", "desc": "盘踞险岛的海盗与邪修。"},
            ],
            "clans": [{"name": "东海剑庄何氏", "location": "东海剑庄", "desc": "海外顶级剑道世家。"}],
            "landmarks": [{"name": "东海剑庄", "type": "宗门", "desc": "海外剑修中枢。"}, {"name": "扶桑古树", "type": "秘境", "desc": "极东金色神树。"}],
            "key_characters": ["何九", "东海龙王", "海外散仙"],
            "connections": ["zone_jiangdong"],
            "plot_significance": "第四卷《二十年纵横间》海外仙府与剑庄争锋主舞台。",
        },
    ]

    # 4 newly added canon small worlds -> 12 total small worlds / 29 clickable zones!
    extra_small_worlds = [
        {
            "id": "sw_shaohuashan",
            "name": "少华山·朵儿察世界",
            "layer": "small_world",
            "image_file_override": "sw_shaohuashan.jpg",
            "relative_position": "外环星海左侧·早期轮回任务世界",
            "geography": "秋意萧瑟的北方山峦古刹与密道石窟，山下谷道驻扎异族军营与关隘集镇。",
            "factions": [
                {"name": "朵儿察异族军阵", "type": "皇朝", "alignment": "邪魔", "desc": "率大军围攻少华山古刹的外族高手。"},
                {"name": "少华山禅林", "type": "佛门", "alignment": "正道", "desc": "关联少林密道与《阿难破戒刀法》真意传承。"},
            ],
            "clans": [],
            "landmarks": [
                {"name": "少华山古刹", "type": "宗门", "desc": "任务核心主战场。"},
                {"name": "密道传承石室", "type": "秘境", "desc": "阿难破戒刀法真意所在。"},
                {"name": "山下军镇关口", "type": "城池", "desc": "朵儿察屯兵之所。"},
            ],
            "key_characters": ["孟奇", "齐正言", "顾小桑（小紫）", "朵儿察"],
            "connections": ["multiverse_samsara", "multiverse_dungeons"],
            "plot_significance": "孟奇获得《阿难破戒刀法》真意并初遇顾小桑的关键轮回世界。",
        },
        {
            "id": "sw_shier_xiangshen",
            "name": "十二相神·寻人世界",
            "layer": "small_world",
            "image_file_override": "sw_shier_xiangshen.jpg",
            "relative_position": "外环星海左侧·单人轮回任务世界",
            "geography": "烟雨朦胧的江湖山镇、临水文士山庄与环绕山巅的十二座古老石龛。",
            "factions": [
                {"name": "十二相神", "type": "组织", "alignment": "邪魔", "desc": "神秘诡谲的江湖邪派组织，申猴等高手盘踞。"},
                {"name": "闲隐山庄", "type": "组织", "alignment": "中立", "desc": "段向非隐居之地，藏《幻形大法》。"},
            ],
            "clans": [{"name": "段氏山庄", "location": "闲隐庄", "desc": "段向非隐居家族。"}],
            "landmarks": [
                {"name": "十二相神古祠", "type": "遗迹", "desc": "邪派祭祀与伏击之地。"},
                {"name": "闲隐山庄", "type": "城池", "desc": "任务核心线索发生地。"},
                {"name": "溪畔山镇", "type": "城池", "desc": "江湖客歇脚集镇。"},
            ],
            "key_characters": ["孟奇", "段向非", "申猴"],
            "connections": ["multiverse_samsara", "multiverse_dungeons"],
            "plot_significance": "孟奇首次单人轮回任务，习得《幻形大法》奠定马甲基础。",
        },
        {
            "id": "sw_xiyou_lingshan",
            "name": "死亡任务·大雷音寺灵山小世界",
            "layer": "small_world",
            "image_file_override": "sw_xiyou_lingshan.jpg",
            "relative_position": "外环星海右侧·经典死亡轮回任务世界（独立于真实界灵山本体）",
            "geography": "荒废破败的金色佛山大殿、枯死菩提树与阴雾弥漫的朝圣石阶，死寂与妖魔并存。",
            "factions": [
                {"name": "堕落罗汉与妖魔", "type": "魔道", "alignment": "邪魔", "desc": "盘踞废墟大雷音寺的诡异强敌。"},
                {"name": "魔主残余传承", "type": "魔道", "alignment": "邪魔", "desc": "齐正言在此世界获得魔主传承。"},
            ],
            "clans": [],
            "landmarks": [
                {"name": "废墟大雷音寺", "type": "遗迹", "desc": "破败辉煌的上古西游灵山投影。"},
                {"name": "灵山何处寻牌坊", "type": "秘境", "desc": "孟奇顿悟脱去凡身之地。"},
                {"name": "幽雾莲池", "type": "秘境", "desc": "潜伏妖魔的阴森荷塘。"},
            ],
            "key_characters": ["孟奇", "江芷薇", "齐正言", "阮玉书", "罗胜衣", "奔波儿灞"],
            "connections": ["multiverse_samsara", "multiverse_dungeons", "multiverse_worlds"],
            "plot_significance": "主角团经历的第一次经典死亡任务，团队命运转折点。",
        },
        {
            "id": "sw_biyougong",
            "name": "碧游宫·灵宝秘境世界",
            "layer": "small_world",
            "image_file_override": "sw_biyougong.jpg",
            "relative_position": "外环星海右侧·上古圣人截教秘境",
            "geography": "碧海云涛中央悬浮的翠玉仙岛，多层道宫耸立，四角小岛立着四柄剑光石柱。",
            "factions": [
                {"name": "灵宝天尊截教遗脉", "type": "道门", "alignment": "彼岸", "desc": "三清之一灵宝天尊留下的至高剑道圣地。"},
            ],
            "clans": [],
            "landmarks": [
                {"name": "碧游主宫", "type": "宗门", "desc": "藏有上古截教大道传承。"},
                {"name": "四剑仙岛阵眼", "type": "秘境", "desc": "诛仙四剑剑意烙印之地。"},
                {"name": "东海碧涛渡口", "type": "城池", "desc": "秘境入口锚点。"},
            ],
            "key_characters": ["孟奇", "灵宝天尊投影", "上古截教仙"],
            "connections": ["multiverse_worlds", "heaven_nine_layers"],
            "plot_significance": "孟奇参悟诛仙剑意、接触三清终极秘辛的重要小世界。",
        },
        {
            "id": "sw_jianhuang",
            "name": "剑皇魔后·夺嫡世界",
            "layer": "small_world",
            "image_file_override": "sw_jianhuang.jpg",
            "relative_position": "外环星海右侧·第五个轮回任务世界",
            "geography": "宏伟皇朝帝都居中，西耸夕照落日峰，东设陆观边军大营，北城暗藏魔后月下幽坛。",
            "factions": [
                {"name": "四皇子与陆观军阵", "type": "皇朝", "alignment": "正道", "desc": "孟奇小队协助四皇子登基并促成陆大帅拜将。"},
                {"name": "剑皇与魔后势力", "type": "魔道", "alignment": "邪魔", "desc": "绝顶剑皇与魔后搅动朝堂夺嫡风云。"},
            ],
            "clans": [{"name": "当朝皇族", "location": "皇宫大内", "desc": "皇帝装死引发夺嫡惊变。"}],
            "landmarks": [
                {"name": "边军大营（陆观驻地）", "type": "城池", "desc": "陆大帅掌兵之地。"},
                {"name": "皇宫大内（装死密殿）", "type": "城池", "desc": "皇帝装死布局中枢。"},
                {"name": "落日峰", "type": "秘境", "desc": "惊神剑与剑皇决战名地。"},
            ],
            "key_characters": ["孟奇", "阮玉书", "罗胜衣", "剑皇", "魔后", "陆观"],
            "connections": ["multiverse_samsara", "multiverse_dungeons"],
            "plot_significance": "原著第五个轮回世界，涵盖皇帝装死、陆观拜将与剑皇落日峰之战。",
        },
    ]

    for r in outer_regions:
        r["image_file_override"] = f"{r['id']}.jpg"
    seen_ids = set()
    all_regions = []
    for r in rw_zones + outer_regions + extra_small_worlds:
        if r["id"] in seen_ids:
            continue
        seen_ids.add(r["id"])
        all_regions.append(r)
    world_out = {
        "meta": old_world.get("meta", {}),
        "style": "羊皮纸古籍风",
        "lore_systems": old_world["lore_systems"],
        "protagonist_journey": old_world["protagonist_journey"],
        "regions": all_regions,
    }
    INDEX_PATH.write_text(json.dumps(world_out, ensure_ascii=False, indent=2), encoding="utf-8")

    # Compute exact boxes for all 25 zones
    box_by_id = {}
    for r in rw_zones:
        box_by_id[r["id"]] = poly_bbox(r["zone_polygon"])
    for rid, box in {**FIXED_BOXES, **SMALL_WORLD_BOXES}.items():
        box_by_id[rid] = box

    def rel(rid, u, v):
        x, y, w, h = box_by_id[rid]
        return [round(x + w * u), round(y + h * v)]

    # 118+ Canonical POIs (u,v on real_world_unified_v2.jpg for real_world; local u,v for outer)
    C_UV = {
        # 苍茫草原
        "poi_jinzhang": (0.585, 0.145),
        "poi_gegen_steppe": (0.435, 0.135),
        "poi_shaman_peak": (0.680, 0.115),
        # 北周
        "poi_changle": (0.585, 0.305),
        "poi_peijing": (0.665, 0.295),
        "poi_juyuan": (0.525, 0.290),
        "poi_lulong": (0.725, 0.265),
        "poi_great_wall": (0.555, 0.232),
        "poi_north_relay": (0.695, 0.228),
        "poi_shuiyue": (0.742, 0.328),
        "poi_sect_huamei": (0.625, 0.258),
        "poi_sect_changsheng": (0.478, 0.255),
        # 中州
        "poi_shendu": (0.555, 0.505),
        "poi_clan_su": (0.585, 0.470),
        "poi_shaolin": (0.460, 0.375),
        "poi_pingjin": (0.618, 0.405),
        "poi_hengyuan": (0.545, 0.415),
        "poi_maoling": (0.495, 0.485),
        "poi_zhoujun": (0.485, 0.548),
        "poi_shendu_ferry": (0.515, 0.522),
        "poi_sect_chunyang": (0.518, 0.392),
        "poi_yuhuang": (0.602, 0.455),
        "poi_sect_taiyue": (0.628, 0.518),
        "poi_sect_tieyilou": (0.578, 0.548),
        "poi_sect_gaibang": (0.542, 0.562),
        "poi_evil_mietian": (0.470, 0.575),
        "poi_evil_xiuluo": (0.515, 0.582),
        "poi_evil_buren": (0.605, 0.562),
        # 江东
        "poi_jiangdong": (0.665, 0.655),
        "poi_jiangdong_port": (0.745, 0.635),
        "poi_langya": (0.710, 0.425),
        "poi_luyang": (0.675, 0.545),
        "poi_lanke": (0.732, 0.495),
        "poi_sect_cangjian": (0.758, 0.555),
        "poi_sect_biyue": (0.695, 0.695),
        "poi_sect_dajiang": (0.648, 0.585),
        "poi_evil_daluo": (0.732, 0.720),
        "poi_evil_sunv": (0.768, 0.688),
        # 桓陇
        "poi_huanzhou_city": (0.375, 0.595),
        "poi_yedu": (0.422, 0.565),
        "poi_qinshan": (0.435, 0.495),
        "poi_longnan": (0.342, 0.505),
        "poi_xiliang": (0.312, 0.448),
        "poi_huazhou_zhenwu": (0.425, 0.445),
        "poi_sect_huanhua": (0.345, 0.645),
        "poi_sect_qingchen": (0.398, 0.668),
        "poi_evil_wuchang": (0.318, 0.575),
        # 葛州·河西走廊
        "poi_gezhou_city": (0.415, 0.305),
        "poi_xijian": (0.382, 0.345),
        # 西域·死亡瀚海（流沙集与葬神山金刚寺严格归入瀚海）
        "poi_liushaji": (0.305, 0.372),
        "poi_sect_jingang": (0.268, 0.455),
        "poi_hanhai_oasis": (0.242, 0.405),
        "poi_yuhai": (0.212, 0.468),
        "poi_bomi": (0.168, 0.435),
        "poi_anguo": (0.195, 0.358),
        "poi_wuyougu": (0.285, 0.502),
        "poi_evil_huanxi": (0.258, 0.345),
        "poi_sect_baihuo": (0.165, 0.512),
        # 昆仑祖脉与大雪山
        "poi_kunlun_yuxu": (0.245, 0.205),
        "poi_snow_mountain": (0.185, 0.265),
        "poi_ice_abyss": (0.155, 0.195),
        "poi_heaven_ladder": (0.295, 0.138),
        # 西极灵山
        "poi_lingshan_gate": (0.105, 0.585),
        "poi_lingshan_array": (0.068, 0.625),
        "poi_lingshan_rear": (0.055, 0.475),
        "poi_jiuyou_rift": (0.092, 0.725),
        # 南荒十万大山
        "poi_south_pass": (0.485, 0.725),
        "poi_south_border_city": (0.425, 0.755),
        "poi_miasma_swamp": (0.355, 0.845),
        "poi_gushen_altar": (0.465, 0.855),
        "poi_xueyijiao": (0.555, 0.795),
        "poi_qizhengyan_hall": (0.568, 0.885),
        "poi_south_river_port": (0.382, 0.785),
        # 东海
        "poi_donghai_sword": (0.835, 0.385),
        "poi_penglai": (0.892, 0.325),
        "poi_fusang_tree": (0.925, 0.465),
        "poi_sea_market": (0.842, 0.535),
        "poi_crystal_palace": (0.855, 0.645),
        "poi_shijue_island": (0.895, 0.745),
    }

    raw_pois = [
        # 苍茫草原
        ("poi_jinzhang", "草原金帐王庭", "zone_steppe", 0, 0, "imperial_city", "外景—法身", 3, 7, "萨满图腾碑", "金帐汗国", ["汗国中枢", "草原世界BOSS"], "苍茫草原霸主古尔多王庭，金帐穹庐耸立。"),
        ("poi_gegen_steppe", "葛根高勒草原", "zone_steppe", 0, 0, "city", "外景", 3, 6, None, "海拉苏部", ["游牧部族", "名马坐骑"], "水草丰美的草原腹地，大日王脉聚居。"),
        ("poi_shaman_peak", "长生天圣峰", "zone_steppe", 0, 0, "sect", "法身", 4, 7, "祭天石碑", "长生天萨满体系", ["萨满祭典", "神灵借法"], "草原萨满祭祀长生天的神圣雪峰。"),
        # 北周
        ("poi_changle", "长乐城", "zone_beizhou", 0, 0, "imperial_city", "开窍—法身", 3, 4, "大周驿站总枢", "大周皇朝（长乐高氏）", ["人皇主线", "军功兑换"], "北周帝都，当世人皇高览坐镇之地。"),
        ("poi_peijing", "陪京", "zone_beizhou", 0, 0, "city", "开窍—外景", 3, 4, "陪京官驿", "陪京曹氏", ["陪京政争", "商贸枢纽"], "北周东部陪都重镇，曹氏盘踞。"),
        ("poi_juyuan", "巨原城", "zone_beizhou", 0, 0, "clan", "开窍—外景", 3, 4, "郡城驿", "巨原上官氏", ["门阀权谋", "宗族任务"], "大周核心勋贵巨原上官氏祖地。"),
        ("poi_lulong", "卢龙城", "zone_beizhou", 0, 0, "clan", "外景", 3, 5, "北疆军府", "卢龙夏侯氏", ["守边战功", "兵甲秘藏"], "北周东北军镇与夏侯氏世家祖地。"),
        ("poi_great_wall", "北境长城·边关", "zone_beizhou", 0, 0, "pass", "开窍—外景", 3, 6, "烽火军驿", "大周镇北军", ["守城战役", "关外通道"], "横亘北周与草原间的天下第一雄关。"),
        ("poi_north_relay", "北境军驿", "zone_beizhou", 0, 0, "pass", "开窍—外景", 3, 5, "快马军驿", "大周北疆军府", ["军情急报", "边荒补给"], "长城东段重要军镇。"),
        ("poi_shuiyue", "水月庵", "zone_beizhou", 0, 0, "sect", "开窍—外景", 2, 3, "莲台驿", "水月庵（佛门四寺）", ["素心琴剑", "医道疗伤"], "佛门四寺之一，北周名庵。"),
        ("poi_sect_huamei", "画眉山庄", "zone_beizhou", 0, 0, "sect", "外景", 3, 4, "山庄驿", "画眉山庄（天下六擘）", ["江湖豪客", "书画秘藏"], "天下六擘之一，风雅门派。"),
        ("poi_sect_changsheng", "长生教暗坛", "zone_beizhou", 0, 0, "dungeon", "外景—法身", 4, 7, None, "长生教（邪魔九道）", ["邪教清剿", "长生秘辛"], "邪魔九道之一，暗中渗透北周。"),
        # 中州
        ("poi_shendu", "神都", "zone_zhongzhou", 0, 0, "imperial_city", "蓄气—法身", 2, 3, "官道驿站总枢", "大晋皇朝（神都赵氏）", ["人榜争锋", "六扇门总舵", "拍卖黑市"], "大晋帝都，朝廷政事堂与各大世家总部所在。"),
        ("poi_clan_su", "神都苏氏府", "zone_zhongzhou", 0, 0, "clan", "蓄气—外景", 1, 2, "神都坊市", "神都苏氏", ["主角渊源", "清源支线"], "孟奇（苏孟）俗世身份渊源所在。"),
        ("poi_shaolin", "少室山·少林寺", "zone_zhongzhou", 0, 0, "sect", "蓄气—外景", 1, 2, "山门禅阵", "少林寺（佛门四寺）", ["新手出生点", "藏经阁", "如来神掌"], "孟奇起步之地，佛门泰山北斗。"),
        ("poi_pingjin", "平津城（清河）", "zone_zhongzhou", 0, 0, "clan", "开窍—外景", 2, 3, "漕运驿站", "平津崔氏", ["世家任务", "南北驰道"], "平津崔氏祖地，大晋北上要冲。"),
        ("poi_hengyuan", "恒原城", "zone_zhongzhou", 0, 0, "clan", "开窍—外景", 2, 3, "世家驿馆", "恒原郑氏", ["诗礼传家", "经书秘藏"], "恒原郑氏祖地，中原顶级门阀。"),
        ("poi_maoling", "茂陵城", "zone_zhongzhou", 0, 0, "city", "开窍—外景", 2, 5, "茂陵驿", "陆大先生 / 中立", ["陆大先生隐居地", "古冢探秘"], "剑道神话陆大先生隐居名城，亦邻前朝古陵。"),
        ("poi_zhoujun", "周郡城", "zone_zhongzhou", 0, 0, "clan", "开窍—外景", 2, 3, "郡城驿", "周郡王氏", ["宗族支线", "情报交易"], "周郡王氏祖地，与江东王氏遥相呼应。"),
        ("poi_shendu_ferry", "神都大江渡口", "zone_zhongzhou", 0, 0, "port", "蓄气—外景", 1, 2, "大江渡口", "大晋漕运司", ["主干水渡", "护镖奇遇"], "中州横跨大江的主干渡口。"),
        ("poi_sect_chunyang", "纯阳宗", "zone_zhongzhou", 0, 0, "sect", "外景—法身", 3, 5, "纯阳阵台", "纯阳宗（道门三宗）", ["道门正宗", "纯阳丹道"], "道门三大正宗之一。"),
        ("poi_yuhuang", "玉皇山·玄天宗", "zone_zhongzhou", 0, 0, "sect", "外景—法身", 3, 5, "宗门剑阵", "玄天宗（道门三宗）", ["道门三宗", "剑道论法"], "道门三大正宗之一，飞阁流丹。"),
        ("poi_sect_taiyue", "太岳派", "zone_zhongzhou", 0, 0, "sect", "外景", 3, 4, "太岳山门", "太岳派（天下六擘）", ["六擘试炼", "拳掌绝学"], "天下六擘之一，雄踞中州名岳。"),
        ("poi_sect_tieyilou", "铁衣楼", "zone_zhongzhou", 0, 0, "sect", "开窍—外景", 2, 4, "重甲驿", "铁衣楼（天下六擘）", ["横练功法", "护镖雇佣"], "天下六擘之一，刚猛横练外功。"),
        ("poi_sect_gaibang", "丐帮总舵", "zone_zhongzhou", 0, 0, "sect", "蓄气—外景", 1, 3, "市井暗桩", "丐帮（天下六擘）", ["情报打听", "侠义悬赏"], "天下六擘之一，弟子遍布市井。"),
        ("poi_evil_mietian", "灭天门", "zone_zhongzhou", 0, 0, "dungeon", "外景—法身", 4, 8, None, "灭天门（邪魔九道）", ["正魔围剿", "魔功残卷"], "邪魔九道核心魔宗。"),
        ("poi_evil_xiuluo", "修罗寺", "zone_zhongzhou", 0, 0, "dungeon", "外景—法身", 4, 8, None, "修罗寺（邪魔九道）", ["魔僧试炼", "杀生佛法"], "邪魔九道之一，堕入修罗道的魔门。"),
        ("poi_evil_buren", "不仁楼", "zone_zhongzhou", 0, 0, "dungeon", "外景", 3, 7, None, "不仁楼（邪魔九道）", ["黑市悬赏", "杀手试炼"], "邪魔九道地下杀手组织。"),
        # 江东
        ("poi_jiangdong", "江东主城", "zone_jiangdong", 0, 0, "clan", "开窍—外景", 2, 3, "水乡画舫驿", "江东王氏", ["世家恩怨", "江南画舫"], "王思远所属江东王氏本家，河渠纵横。"),
        ("poi_jiangdong_port", "江东海港", "zone_jiangdong", 0, 0, "port", "开窍—外景", 2, 4, "远洋码头", "大晋水师 / 江东王氏", ["出海东海起点", "海贸交易"], "中原通往东海群岛的最大深水海港。"),
        ("poi_langya", "琅琊城", "zone_jiangdong", 0, 0, "clan", "开窍—法身", 2, 3, "琴台驿", "琅琊阮氏", ["阮玉书族地", "七凰琴传承"], "顶级门阀琅琊阮氏祖地。"),
        ("poi_luyang", "庐阳城", "zone_jiangdong", 0, 0, "clan", "开窍—外景", 2, 3, "漕运庄口", "庐阳宋氏", ["商贸护镖", "兵甲铸造"], "庐阳宋氏驻地，江南与中原商贸重镇。"),
        ("poi_lanke", "兰柯寺", "zone_jiangdong", 0, 0, "sect", "外景", 3, 4, "禅林法阵", "兰柯寺（佛门四寺）", ["佛法辩经", "金身淬炼"], "佛门四寺之一，镇守中原东翼。"),
        ("poi_sect_cangjian", "藏剑楼", "zone_jiangdong", 0, 0, "sect", "外景—法身", 3, 5, "剑阁传阵", "藏剑楼（持剑六派）", ["神兵鉴赏", "名剑锻造"], "持剑六派之一，收藏天下名剑。"),
        ("poi_sect_biyue", "碧月剑派", "zone_jiangdong", 0, 0, "sect", "开窍—外景", 2, 4, "月下剑坪", "碧月剑派（持剑六派）", ["剑阵试炼", "月华剑气"], "持剑六派之一，清冷剑派。"),
        ("poi_sect_dajiang", "大江帮总舵", "zone_jiangdong", 0, 0, "sect", "开窍—外景", 2, 3, "江帮水驿", "大江帮（天下六擘）", ["漕运帮派", "水战任务"], "天下六擘之一，掌控万里大江航道。"),
        ("poi_evil_daluo", "罗教（大罗教）密坛", "zone_jiangdong", 0, 0, "dungeon", "外景—传说", 4, 8, None, "罗教/大罗教（邪魔九道）", ["无生白莲线索", "邪教清剿"], "邪魔九道之一，联系真空家乡。"),
        ("poi_evil_sunv", "素女道", "zone_jiangdong", 0, 0, "dungeon", "外景—法身", 3, 7, None, "素女道（邪魔九道）", ["幻术魅惑", "心神秘法"], "邪魔九道神秘女修宗门。"),
        # 桓陇
        ("poi_huanzhou_city", "桓州城", "zone_huanzhou_longxi", 0, 0, "city", "开窍—外景", 2, 4, "桓州驿", "大晋西南州府", ["西南第一州", "江湖任务"], "三山四水交汇的西南第一重镇。"),
        ("poi_yedu", "邺都", "zone_huanzhou_longxi", 0, 0, "city", "开窍—外景", 2, 4, "邺都官驿", "大晋 / 世家共治", ["人榜高手交锋", "黑市交易"], "原著人榜少侠频繁出没的繁华大城。"),
        ("poi_qinshan", "秦山城", "zone_huanzhou_longxi", 0, 0, "city", "开窍—外景", 2, 3, "六扇门暗驿", "六扇门外情报点", ["龙须面彩蛋", "悬赏情报"], "位于陇州、桓州、华州交界处的情报名城。"),
        ("poi_longnan", "陇南城", "zone_huanzhou_longxi", 0, 0, "clan", "开窍—外景", 2, 4, "关陇堡寨", "陇南张氏", ["边镇军功", "西行补给"], "大晋西陲名门陇南张氏祖地。"),
        ("poi_xiliang", "西凉城", "zone_huanzhou_longxi", 0, 0, "clan", "开窍—外景", 2, 4, "铁骑驿", "西凉司马氏", ["边骑招募", "兵家阵图"], "控制西北咽喉的武勋世家重城。"),
        ("poi_huazhou_zhenwu", "华州·真武山脉", "zone_huanzhou_longxi", 0, 0, "sect", "外景—法身", 3, 5, "山门传送石", "真武派（道门三宗）", ["真武七截阵", "宗门试炼"], "道门三宗之一，华州南与宁州北交界。"),
        ("poi_sect_huanhua", "浣花剑派", "zone_huanzhou_longxi", 0, 0, "sect", "开窍—外景", 2, 4, "浣花溪驿", "浣花剑派（持剑六派）", ["剑道比武", "蜀道奇遇"], "持剑六派之一，位于桓州山水间。"),
        ("poi_sect_qingchen", "青辰派", "zone_huanzhou_longxi", 0, 0, "sect", "外景", 3, 4, "青辰山门", "青辰派（天下六擘）", ["六擘论武", "道法秘传"], "天下六擘之一，西南名门。"),
        ("poi_evil_wuchang", "生死无常宗", "zone_huanzhou_longxi", 0, 0, "dungeon", "外景—法身", 4, 8, None, "生死无常宗（邪魔九道）", ["刺杀悬赏", "暗市黑单"], "邪魔九道诡秘暗杀宗门。"),
        # 葛州·河西
        ("poi_gezhou_city", "葛州城", "zone_gezhou_hexi", 0, 0, "clan", "开窍—外景", 2, 4, "葛州驿馆", "葛州崔氏", ["北周门阀", "西出关引"], "北周西境咽喉重城，葛州崔氏祖地。"),
        ("poi_xijian", "葛州·洗剑阁", "zone_gezhou_hexi", 0, 0, "sect", "开窍—外景", 2, 4, "剑碑传阵", "洗剑阁（持剑六派）", ["练剑谷", "斩我剑试炼"], "江芷薇师门，扼守西出瀚海门户。"),
        # 西域·瀚海
        ("poi_liushaji", "流沙集", "zone_hanhai", 0, 0, "port", "开窍—外景", 2, 5, "大漠商驿", "西域散修与商帮", ["西域黑市", "沙舟租赁"], "西入死亡瀚海的最后一个集镇。"),
        ("poi_sect_jingang", "葬神山·金刚寺", "zone_hanhai", 0, 0, "sect", "外景—法身", 3, 6, "金刚禅阵", "金刚寺（佛门四寺）", ["佛门四寺", "质问盗经剧情"], "佛门四寺之一，坐落西域葬神山/葬神沙漠，毗邻死亡瀚海。"),
        ("poi_hanhai_oasis", "瀚海绿洲驿", "zone_hanhai", 0, 0, "pass", "外景", 3, 6, "绿洲沙驿", "中立商旅", ["补水休整", "马匪清剿"], "死亡瀚海核心绿洲驿站。"),
        ("poi_yuhai", "鱼海", "zone_hanhai", 0, 0, "city", "外景—法身", 3, 6, "湖畔驿", "西域绿洲联盟", ["异兽垂钓", "古阵残迹"], "瀚海深处翡翠大泽与城邑。"),
        ("poi_bomi", "播密城", "zone_hanhai", 0, 0, "city", "外景", 3, 6, "西域烽驿", "西域城邦世家", ["西域秘宝", "密宗线索"], "丝路古邦重镇。"),
        ("poi_anguo", "安国城", "zone_hanhai", 0, 0, "city", "外景", 3, 6, "西域驿", "西域诸国", ["西域商贸", "安国邪支线"], "大漠绿洲名城。"),
        ("poi_wuyougu", "无忧谷", "zone_hanhai", 0, 0, "sect", "外景—法身", 3, 5, None, "隐世丹宗", ["奇花异草", "炼丹圣地"], "隐秘大漠岩谷桃源。"),
        ("poi_evil_huanxi", "欢喜庙", "zone_hanhai", 0, 0, "dungeon", "外景—法身", 4, 7, None, "欢喜庙（邪魔九道）", ["密宗魔僧", "西域讨伐"], "邪魔九道之一，大漠魔庙。"),
        ("poi_sect_baihuo", "拜火教圣坛", "zone_hanhai", 0, 0, "sect", "外景—法身", 3, 6, "圣火石碑", "拜火教", ["圣火秘术", "大漠支线"], "西域古老火焰宗教圣坛。"),
        # 昆仑祖脉与大雪山
        ("poi_kunlun_yuxu", "昆仑山·玉虚宫", "zone_kunlun_snow", 0, 0, "sect", "法身—传说", 4, 8, "玉虚云台阵", "玉虚宫（元始道场）", ["开宗立基", "飞升南天门"], "孟奇后期重建的元始道场。"),
        ("poi_snow_mountain", "大雪山·雪山派", "zone_kunlun_snow", 0, 0, "sect", "外景—法身", 4, 7, "雪山传送阵", "雪山派（持剑六派）", ["九仙尊陵墓", "极寒试炼"], "世代守护上古九位仙尊陵墓。"),
        ("poi_ice_abyss", "无尽渊海入口", "zone_kunlun_snow", 0, 0, "dungeon", "法身—传说", 5, 9, None, "上古封印", ["渊海团本", "上古妖魔"], "大雪山深处镇压的无尽渊海。"),
        ("poi_heaven_ladder", "天梯接引台", "zone_kunlun_snow", 0, 0, "pass", "法身—传说", 5, 8, "天门飞升台", "三清道统", ["直通九重天南天门"], "昆仑直上九重天的唯一飞升节点。"),
        # 西极灵山
        ("poi_lingshan_gate", "灵山山门残骸", "zone_lingshan", 0, 0, "ruin", "法身", 4, 7, "残碑传送", "正统佛门守望", ["舍利收集", "佛门心魔"], "上古佛土坠落残骸。"),
        ("poi_lingshan_array", "万佛逆转大阵遗址", "zone_lingshan", 0, 0, "dungeon", "法身—传说", 5, 9, None, "魔佛阿难遗留", ["高难团本", "彼岸线索"], "见证诸佛涅槃大劫的巨型残阵。"),
        ("poi_lingshan_rear", "灵山后山镇压之地", "zone_lingshan", 0, 0, "ruin", "传说", 5, 9, None, "佛门隐秘", ["封印加固", "古老秘辛"], "镇压大恐怖的禁忌绝地。"),
        ("poi_jiuyou_rift", "九幽裂隙口", "zone_lingshan", 0, 0, "pass", "传说", 5, 10, "裂隙封锁阵", "九幽通道", ["直通九幽魔域"], "真实界通往九幽的主要深渊裂隙。"),
        # 南荒
        ("poi_south_pass", "十万大山关口", "zone_south_wildlands", 0, 0, "pass", "开窍—外景", 2, 4, "南疆关驿", "大晋南疆守军", ["入荒许可", "驱瘴丹药"], "中原进入南荒唯一官道关口。"),
        ("poi_south_border_city", "南荒边城", "zone_south_wildlands", 0, 0, "city", "开窍—外景", 2, 4, "边城驿", "蛮汉杂居", ["蛮荒贸易", "雇佣向导"], "进入十万大山前的补给边城。"),
        ("poi_miasma_swamp", "毒瘴古泽", "zone_south_wildlands", 0, 0, "ruin", "外景", 3, 7, None, "蛮族/毒物", ["毒蛊采集", "环境挑战"], "终年毒雾笼罩的沼泽密林。"),
        ("poi_gushen_altar", "蛊神祭坛", "zone_south_wildlands", 0, 0, "sect", "外景—法身", 4, 7, "巫祝石碑", "蛊神一脉", ["巫道传承", "祭坛BOSS"], "十万大山原始图腾祭坛。"),
        ("poi_xueyijiao", "血衣教总坛", "zone_south_wildlands", 0, 0, "dungeon", "外景—法身", 4, 8, None, "血衣教（邪魔九道）", ["魔教围剿", "绝学抢夺"], "邪魔九道大本营之一。"),
        ("poi_qizhengyan_hall", "齐正言南荒道场", "zone_south_wildlands", 0, 0, "sect", "法身—传说", 4, 6, "剑印传送", "齐正言魔道势力", ["伙伴剧情", "切磋论道"], "齐正言以武入魔的南荒道场。"),
        ("poi_south_river_port", "南荒暗河渡口", "zone_south_wildlands", 0, 0, "port", "开窍—外景", 3, 5, "竹筏暗渡", "南荒水寨", ["暗河水路", "绕行毒沼"], "隐秘水上绕行通道。"),
        # 东海
        ("poi_donghai_sword", "东海剑庄", "zone_east_sea", 0, 0, "sect", "外景—法身", 3, 5, "海岛剑阵", "东海剑庄（持剑六派）", ["剑道比武", "航线中枢"], "海外剑道名门何氏祖业。"),
        ("poi_penglai", "蓬莱海外仙山", "zone_east_sea", 0, 0, "ruin", "法身", 4, 7, "仙山云台", "海外散修", ["仙府遗宝", "炼器奇石"], "东海迷雾中的上古仙山遗迹。"),
        ("poi_fusang_tree", "扶桑古树", "zone_east_sea", 0, 0, "ruin", "法身—传说", 5, 8, None, "上古妖神遗泽", ["金乌火种", "世界BOSS"], "极东火山岛参天金色神树。"),
        ("poi_sea_market", "东海散修坊市岛", "zone_east_sea", 0, 0, "port", "开窍—外景", 3, 4, "海商灯塔", "海外世家联盟", ["海贸自由港", "船只改装"], "东海航线十字路口自由港。"),
        ("poi_crystal_palace", "水晶宫（东海龙宫）", "zone_east_sea", 0, 0, "sect", "法身—传说", 4, 8, "定海珠阵", "东海龙族", ["水府探宝", "避水珠"], "东海漩涡下的龙族水晶宫。"),
        ("poi_shijue_island", "十绝岛", "zone_east_sea", 0, 0, "dungeon", "外景—法身", 4, 7, None, "海外邪修", ["十绝阵副本", "通缉海盗"], "险恶阵法盘踞的海外凶岛。"),
        # 九重天
        ("poi_nantianmen", "南天门", "heaven_nine_layers", 0.50, 0.80, "pass", "法身—传说", 5, 8, "天门接引台", "太古天庭旧部", ["登天考核", "天庭通行令"], "破碎巍峨的太古天庭正门。"),
        ("poi_lingxiao", "凌霄宝殿残骸", "heaven_nine_layers", 0.44, 0.42, "ruin", "传说—造化", 5, 9, "玉阶残阵", "昊天/天帝遗泽", ["昊天镜碎片", "顶级团本"], "曾统御万界的中枢残殿。"),
        ("poi_yaochi", "瑶池仙境", "heaven_nine_layers", 0.72, 0.50, "sect", "法身—造化", 5, 7, "瑶池镜阵", "西王母遗脉", ["蟠桃残果", "净心疗伤"], "苍玉仙池与枯荣桃林。"),
        ("poi_heaven_stele", "天庭界碑", "heaven_nine_layers", 0.24, 0.36, "ruin", "传说—造化", 6, 9, None, "彼岸残痕", ["纪元档案", "大道铭刻"], "记载太古封神真相的界碑。"),
        ("poi_sanqing_proj", "三清圣地投影", "heaven_nine_layers", 0.62, 0.20, "hub", "造化—彼岸", 6, 10, "清气虚桥", "三清正统", ["彼岸棋局", "证道参悟"], "兜率、玉虚、碧游三圣投影。"),
        # 九幽
        ("poi_red_mountains", "赤色山脉", "underworld_jiuyou", 0.20, 0.56, "pass", "法身—传说", 5, 8, "魔碑阵", "九幽魔军", ["九幽第一层", "先锋战"], "连接灵山裂隙的赤红火山裂谷。"),
        ("poi_blood_sea", "幽冥血海", "underworld_jiuyou", 0.42, 0.48, "ruin", "传说", 5, 9, None, "九幽邪神", ["血海炼体", "邪神讨伐"], "翻涌无尽污秽的黑暗血海。"),
        ("poi_yellow_springs", "黄泉渡口", "underworld_jiuyou", 0.34, 0.24, "port", "法身—传说", 5, 8, "幽冥古桥", "玄冥鬼帝", ["黄泉水路", "阴司支线"], "横跨黄泉阴河的孤桥渡口。"),
        ("poi_bone_palace", "白骨魔殿", "underworld_jiuyou", 0.56, 0.56, "dungeon", "造化—彼岸", 6, 10, None, "魔佛/九乱天尊", ["终局魔域BOSS", "九幽平定"], "九幽深处的白骨魔宫。"),
        # 诸天核心
        ("poi_samsara_pillar", "六道中央光柱", "multiverse_samsara", 0.50, 0.46, "hub", "蓄气—彼岸", 1, 1, "六道接引", "六道轮回之主", ["主城大厅", "任务接取"], "轮回小队汇聚的中央光柱广场。"),
        ("poi_samsara_monolith", "善功兑换碑", "multiverse_samsara", 0.50, 0.72, "hub", "蓄气—造化", 1, 1, "广场传送", "六道轮回之主", ["功法兑换", "神兵锻造"], "核心养成枢纽。"),
        ("poi_earth_city", "现代都市锚点", "multiverse_earth", 0.50, 0.48, "hub", "凡人—彼岸", 1, 1, "因果穿界", "彼岸隐局", ["序章穿越", "做减求空"], "孟奇穿越前的现代地球。"),
        ("poi_earth_rift", "地球因果裂隙", "multiverse_earth", 0.50, 0.76, "pass", "传说—彼岸", 5, 6, "因果线桥", "彼岸大能布置", ["回归地球", "他我印证"], "连接地球与轮回空间的因果通道。"),
        ("poi_worlds_nexus", "万界通识符中枢", "multiverse_worlds", 0.50, 0.48, "hub", "传说—彼岸", 5, 5, "万界通识网", "元皇/万界联盟", ["全服交易行", "马甲社交"], "修真界互联网中枢。"),
        ("poi_worlds_hourglass", "宙光碎片集群", "multiverse_worlds", 0.50, 0.24, "ruin", "传说—造化", 5, 8, None, "时光长河", ["时光副本", "他我收束"], "散落虚空的历史残片。"),
        ("poi_dungeons_hub", "轮回任务总枢纽", "multiverse_dungeons", 0.50, 0.50, "hub", "蓄气—法身", 1, 3, "副本光门", "六道轮回空间", ["副本大厅", "组队匹配"], "经典轮回任务跃迁节点。"),
        # 8 个外环小世界
        ("poi_sw_yhb_main", "隐皇堡主寨", "sw_yinhuangbao", 0.52, 0.46, "dungeon", "蓄气—开窍", 1, 3, "六道新手门", "隐皇堡（六窍堡主）", ["新手副本", "首杀BOSS"], "第一个新手轮回任务世界。"),
        ("poi_sw_yhb_cliff", "绝壁木栈道", "sw_yinhuangbao", 0.36, 0.70, "pass", "蓄气", 1, 2, None, "山寨守卫", ["潜行渗透", "伏击战"], "攻入隐皇堡的必经险径。"),
        ("poi_sw_shs_town", "塞外边镇集结地", "sw_shenghuoshan", 0.20, 0.78, "city", "开窍", 2, 4, "六道接引门", "塞外商旅", ["小队汇合", "追踪顾小桑"], "圣火山任务外围荒漠集镇，正邪散修混杂。"),
        ("poi_sw_shs_gobi", "戈壁追踪荒道", "sw_shenghuoshan", 0.34, 0.68, "pass", "开窍—外景", 2, 5, None, "大漠沙匪", ["追查白莲线索", "遭遇战"], "穿过戈壁逼近圣火山的必经险道。"),
        ("poi_sw_shs_foot", "圣火山脚群雄营地", "sw_shenghuoshan", 0.44, 0.56, "city", "开窍—外景", 2, 6, None, "各派/敌对小队", ["群雄角逐", "伏击与博弈"], "云霆锋、苏元英与魔教弟子聚集的火山山脚。"),
        ("poi_sw_shs_slope", "登山心魔栈道", "sw_shenghuoshan", 0.38, 0.42, "pass", "开窍—外景", 3, 7, None, "魔焰心魔", ["心魔拷问", "攀登考验"], "终年喷涌黑色魔焰的山腰险径。"),
        ("poi_sw_shs_peak", "圣火山顶魔焰石包（魔坟石门）", "sw_shenghuoshan", 0.54, 0.30, "ruin", "外景", 3, 8, None, "魔坟外阵", ["开启魔坟石门", "正魔混战"], "燃烧魔焰的巨大石包，魔坟正式开启之地。"),
        ("poi_sw_shs_tomb", "魔坟深处地宫", "sw_shenghuoshan", 0.74, 0.48, "dungeon", "开窍—外景", 3, 9, None, "魔佛/魔主遗迹", ["九霄神雷矛", "魔主传承", "天庭界碑"], "埋葬上古魔主残影与绝世神兵的深层地宫。"),
        ("poi_sw_jd_cliff", "绝刀断崖", "sw_juedao_ruins", 0.48, 0.36, "ruin", "外景—法身", 3, 7, "刀意石碑", "霸王绝刀遗迹", ["霸王刀意", "神兵线索"], "一刀劈开的万丈断崖。"),
        ("poi_sw_jd_pool", "远古雷池", "sw_juedao_ruins", 0.56, 0.70, "dungeon", "外景—法身", 4, 8, None, "雷劫遗痕", ["淬体雷劫", "紫雷绝学"], "电弧轰鸣的焦石雷池。"),
        ("poi_sw_zw_hall", "真武八卦石殿", "sw_zhenwu_tomb", 0.50, 0.46, "dungeon", "外景—法身", 3, 7, "八卦阵眼", "真武大帝遗冢", ["解谜机关", "太阴真诀"], "云雾峰顶的八角石殿。"),
        ("poi_sw_zw_villages", "九乡仙乡阵", "sw_zhenwu_tomb", 0.30, 0.72, "ruin", "开窍—外景", 3, 6, None, "疑冢幻阵", ["生平九憾", "道心考核"], "石桥相连的九座雾中仙乡。"),
        ("poi_sw_asura_plain", "阿修罗血战原", "sw_asura_demon", 0.44, 0.62, "dungeon", "法身—传说", 5, 9, "战意传送", "阿修罗族", ["无休阵营战", "PVP乱斗"], "阿修罗与魔修厮杀不休的焦土战场。"),
        ("poi_sw_asura_palace", "魔界核心魔殿", "sw_asura_demon", 0.58, 0.32, "sect", "传说—造化", 5, 9, None, "魔界巨擘", ["魔道传承", "魔皇BOSS"], "暗红玄武岩高原上的尖刺魔宫。"),
        ("poi_sw_yao_palace", "妖皇殿", "sw_yaojie", 0.52, 0.30, "sect", "传说—造化", 5, 9, "建木云桥", "妖族天庭遗脉", ["妖圣传承", "万妖朝拜"], "盘踞于建木顶冠的金顶古殿。"),
        ("poi_sw_yao_tree", "建木云岛", "sw_yaojie", 0.48, 0.66, "ruin", "法身—传说", 4, 7, None, "妖界生灵", ["天材地宝", "浮空探索"], "托起妖皇殿碎片的巨大神树。"),
        ("poi_sw_zk_altar", "无生白莲祭坛", "sw_zhenkong", 0.50, 0.50, "dungeon", "传说—彼岸", 6, 9, "白莲幻门", "罗教（无生老母）", ["心灵幻境战", "终极BOSS"], "纯白莲花石坛。"),
        ("poi_sw_zk_library", "密卷藏经幻阁", "sw_zhenkong", 0.64, 0.28, "ruin", "法身—传说", 5, 7, None, "罗教/白莲", ["禁书收集", "因果揭秘"], "记录罗教秘辛的虚幻经阁。"),
        ("poi_sw_fs_array", "诛仙剑阵残境", "sw_fengshen_xiyou", 0.34, 0.38, "dungeon", "传说—彼岸", 6, 10, "宙光裂口", "灵宝/截教遗痕", ["终极四剑团本"], "凝固的上古第一杀阵残影。"),
        ("poi_sw_fs_hourglass", "宙光刻漏断层", "sw_fengshen_xiyou", 0.56, 0.62, "ruin", "造化—彼岸", 6, 9, "时间锚点", "时光长河", ["西行倒影", "时空穿梭"], "串联封神西游的破碎沙漏。"),
        # 4 个新增小世界内部据点
        ("poi_sw_shs2_temple", "少华山古刹", "sw_shaohuashan", 0.50, 0.34, "dungeon", "蓄气—开窍", 1, 4, "六道传送门", "少华山禅林", ["任务主战场", "伏击守卫"], "朵儿察围攻的山地古刹。"),
        ("poi_sw_shs2_tunnel", "密道传承石室", "sw_shaohuashan", 0.34, 0.58, "ruin", "开窍", 2, 5, None, "阿难遗痕", ["破戒刀法真意", "顾小桑初遇"], "暗藏刀意传承的秘密石室。"),
        ("poi_sw_shs2_town", "山下军镇关口", "sw_shaohuashan", 0.62, 0.72, "city", "蓄气—开窍", 1, 3, None, "朵儿察军", ["潜行补给", "军营刺探"], "外族大军驻扎的山脚集镇。"),
        ("poi_sw_xs_town", "溪畔江湖镇", "sw_shier_xiangshen", 0.36, 0.68, "city", "开窍", 2, 3, "六道单人门", "中立市井", ["情报打听", "单人起点"], "烟雨溪畔的江湖山镇。"),
        ("poi_sw_xs_manor", "闲隐山庄", "sw_shier_xiangshen", 0.64, 0.50, "clan", "开窍", 2, 4, None, "段氏山庄", ["寻人主线", "幻形大法"], "段向非隐居的临水山庄。"),
        ("poi_sw_xs_shrine", "十二相神古祠", "sw_shier_xiangshen", 0.46, 0.28, "dungeon", "开窍—外景", 2, 6, None, "十二相神", ["斩杀申猴", "邪派清剿"], "山巅十二座石龛古祠。"),
        ("poi_sw_xy_village", "荒村野庙降落点", "sw_xiyou_lingshan", 0.22, 0.78, "city", "外景", 3, 5, "死亡任务门", "西游残界", ["降落起点", "残破野庙"], "死亡任务初始降落点，荒凉死寂。"),
        ("poi_sw_xy_river", "流沙河恶水渡口", "sw_xiyou_lingshan", 0.34, 0.68, "port", "外景", 3, 7, None, "流沙河妖氛", ["渡河险关", "诡异恶水"], "接近灵山前横亘的流沙恶水河道。"),
        ("poi_sw_xy_path", "灵山脚下妖云古道", "sw_xiyou_lingshan", 0.44, 0.56, "pass", "外景", 3, 7, None, "妖云瘴气", ["沿途妖物袭扰", "圆蒙线索"], "通往灵山残破大殿的阴森古道。"),
        ("poi_sw_xy_gate", "灵山何处寻牌坊", "sw_xiyou_lingshan", 0.38, 0.42, "ruin", "外景", 3, 6, None, "佛门真意", ["顿悟脱凡身", "解谜考核"], "揭示“大雷音寺”真相的关键牌坊。"),
        ("poi_sw_xy_temple", "废墟大雷音寺", "sw_xiyou_lingshan", 0.54, 0.30, "dungeon", "外景—法身", 3, 8, None, "堕落罗汉与妖魔", ["佛前青灯", "奔波儿灞战"], "西游灵山投影破败主殿。"),
        ("poi_sw_xy_pond", "幽雾莲池与魔主遗冢", "sw_xiyou_lingshan", 0.74, 0.52, "ruin", "外景—法身", 3, 8, None, "魔主传承", ["齐正言传承", "莲池妖魔"], "大雷音寺外潜伏魔主遗痕与妖魔的荷塘。"),
        ("poi_sw_jh_camp", "边军大营（陆观驻地）", "sw_jianhuang", 0.74, 0.68, "pass", "开窍—外景", 2, 5, "六道传送门", "陆观军阵", ["陆大帅拜将", "调兵勤王"], "陆观大帅掌兵之地，夺嫡局关键外援。"),
        ("poi_sw_jh_outer", "帝都外城与暗巷", "sw_jianhuang", 0.56, 0.66, "city", "开窍—外景", 2, 4, None, "皇城各方暗探", ["联络四皇子", "情报交锋"], "皇城外围暗流涌动的繁华坊市。"),
        ("poi_sw_jh_palace", "皇宫大内（装死密殿）", "sw_jianhuang", 0.48, 0.46, "imperial_city", "外景", 3, 7, None, "当朝皇族", ["皇帝装死布局", "夜探皇宫"], "皇帝假意昏迷装死、引爆皇子夺嫡的核心宫殿。"),
        ("poi_sw_jh_peak", "落日峰", "sw_jianhuang", 0.24, 0.34, "dungeon", "外景—法身", 3, 8, None, "剑皇", ["惊神剑决战", "剑皇交锋"], "夕照西山、惊神剑与剑皇巅峰对决之地。"),
        ("poi_sw_jh_altar", "魔后暗坛", "sw_jianhuang", 0.44, 0.22, "dungeon", "外景", 3, 7, None, "魔后势力", ["破除魔门阻挠", "支线BOSS"], "潜伏北城护城河畔的魔后幽秘据点。"),
        ("poi_sw_by_palace", "碧游主宫", "sw_biyougong", 0.50, 0.42, "sect", "传说—造化", 5, 9, "截教云桥", "灵宝截教遗脉", ["圣人剑道", "大道参悟"], "碧海翠岛上的灵宝仙宫。"),
        ("poi_sw_by_swords", "四剑仙岛阵眼", "sw_biyougong", 0.72, 0.64, "dungeon", "传说—彼岸", 6, 10, None, "诛仙四剑烙印", ["四剑试炼", "顶级剑印"], "环绕主岛的四座剑光石柱。"),
        ("poi_sw_by_port", "碧涛渡口", "sw_biyougong", 0.28, 0.70, "port", "法身—传说", 4, 6, "秘境锚点", "守岛散修", ["秘境入海口", "船只停泊"], "碧游宫外围海岛锚点。"),
    ]

    pois = []
    poi_pos = {}
    for row in raw_pois:
        pid, name, rid, u, v, cat, realm, tier, danger, ft_type, faction, hooks, desc = row
        if pid in C_UV:
            x, y = c_pt(*C_UV[pid])
        else:
            x, y = rel(rid, u, v)
        assert pid not in poi_pos, f"Duplicate POI {pid}"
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

    # Strictly reachable routes across 5 transport layers
    routes = []
    def rt(rid, name, rtype, a, b, pts, mode, danger, unlock, desc):
        assert a in poi_pos and b in poi_pos, f"Bad route endpoints {rid}: {a}->{b}"
        if rtype == "dimensional_portal":
            dist_li = 0
            tstr = "跨界瞬息"
        else:
            dist_li = int(round(polyline_length_px(pts) * LI_PER_PX / 10.0) * 10)
            days = max(0.5, round((dist_li / SPEED_LI_PER_DAY[rtype]) * 2) / 2)
            tstr = f"约 {days:g} 日（{dist_li} 里）"
        routes.append({
            "id": rid, "name": name, "type": rtype, "from_poi": a, "to_poi": b,
            "waypoints": pts, "distance_li": dist_li, "travel_mode": mode,
            "travel_time": tstr, "danger_level": danger, "unlock_condition": unlock, "desc": desc,
        })

    # 1. 官道驰道 (imperial_road)
    for rid, name, a, b, bend, danger, unlock, desc in [
        ("rt_shendu_shaolin", "洛少官道", "poi_shendu", "poi_shaolin", -0.10, 2, "开局解锁", "少林下山直抵神都的主干官道。"),
        ("rt_shendu_pingjin", "神都—平津驰道", "poi_shendu", "poi_pingjin", 0.08, 2, "开局解锁", "神都北上平津崔氏与北周的驰道。"),
        ("rt_shendu_hengyuan", "恒原官道", "poi_shendu", "poi_hengyuan", -0.06, 2, "开局解锁", "连接神都与恒原郑氏。"),
        ("rt_shendu_maoling", "茂陵驰道", "poi_shendu", "poi_maoling", 0.08, 3, "开局解锁", "神都西抵茂陵名城的平坦官路。"),
        ("rt_shendu_luyang", "神都—庐阳官道", "poi_shendu", "poi_luyang", 0.12, 3, "开局解锁", "连接中州与江东庐阳宋氏。"),
        ("rt_luyang_jiangdong", "江东驿道", "poi_luyang", "poi_jiangdong", -0.08, 2, "开局解锁", "庐阳通往江东王氏主城的繁华官道。"),
        ("rt_jiangdong_port", "江东海港驰道", "poi_jiangdong", "poi_jiangdong_port", -0.10, 2, "开局解锁", "直达东海深水海港。"),
        ("rt_pingjin_langya", "平津—琅琊官道", "poi_pingjin", "poi_langya", -0.08, 2, "开局解锁", "大晋北翼串联崔氏与阮氏的世家官道。"),
        ("rt_pingjin_changle", "晋周南北大驰道", "poi_pingjin", "poi_changle", -0.08, 4, "通关文牒", "连接大晋平津与北周帝都长乐城。"),
        ("rt_changle_peijing", "两京驰道", "poi_changle", "poi_peijing", 0.06, 2, "开窍期", "长乐城与东部陪京间的高速驰道。"),
        ("rt_changle_juyuan", "巨原官道", "poi_changle", "poi_juyuan", -0.08, 2, "开窍期", "长乐西往巨原上官氏。"),
        ("rt_changle_wall", "北境御驾军道", "poi_changle", "poi_great_wall", 0.08, 5, "北周军令", "调兵驰援北境长城的宽阔军道。"),
        ("rt_peijing_lulong", "燕云军道", "poi_peijing", "poi_lulong", 0.10, 4, "北周军令", "陪京东北直通卢龙夏侯氏军府。"),
        ("rt_juyuan_gezhou", "北周西境驰道", "poi_juyuan", "poi_gezhou_city", -0.08, 3, "开窍期", "巨原西通葛州与洗剑阁。"),
        ("rt_maoling_qinshan", "关陇驰道", "poi_maoling", "poi_qinshan", -0.08, 3, "开窍期", "连通中州茂陵与桓陇秦山城。"),
        ("rt_qinshan_yedu", "桓州官道", "poi_qinshan", "poi_yedu", 0.08, 3, "开窍期", "秦山城南抵邺都。"),
        ("rt_yedu_huanzhou", "邺桓官道", "poi_yedu", "poi_huanzhou_city", 0.08, 3, "开窍期", "连接邺都与西南第一重镇桓州城。"),
    ]:
        rt(rid, name, "imperial_road", a, b, make_curve(poi_pos[a], poi_pos[b], bend), "官道快马", danger, unlock, desc)

    # 2. 古道险径 (mountain_trail)
    for rid, name, a, b, bend, danger, unlock, desc in [
        ("rt_wall_jinzhang", "出关草原牧道", "poi_great_wall", "poi_jinzhang", -0.10, 7, "外景/潜入", "越过北境长城直指金帐王庭。"),
        ("rt_gegen_jinzhang", "七海部游牧路", "poi_gegen_steppe", "poi_jinzhang", -0.10, 6, "外景", "草原各部朝觐汗王之路。"),
        ("rt_jinzhang_shaman", "圣峰祭天道", "poi_jinzhang", "poi_shaman_peak", 0.12, 6, "外景", "通往长生天圣峰的牧道。"),
        ("rt_gezhou_xijian", "洗剑谷山径", "poi_gezhou_city", "poi_xijian", -0.10, 3, "开窍期", "前往洗剑阁拜山求剑之路。"),
        ("rt_xijian_liushaji", "西出瀚海商道", "poi_xijian", "poi_liushaji", -0.12, 5, "外景门槛", "自葛州越过戈壁山口直入西域流沙集。"),
        ("rt_liushaji_oasis", "死亡瀚海驼铃路", "poi_liushaji", "poi_hanhai_oasis", 0.12, 6, "备足水源", "漫天黄沙的瀚海商路。"),
        ("rt_oasis_jingang", "葬神沙漠朝圣道", "poi_hanhai_oasis", "poi_sect_jingang", 0.12, 6, "外景", "自瀚海绿洲西进葬神山金刚寺。"),
        ("rt_shs_1", "塞外边镇—戈壁荒道", "poi_sw_shs_town", "poi_sw_shs_gobi", 0.10, 5, "追踪顾小桑", "从塞外集镇切入瀚海戈壁。"),
        ("rt_shs_2", "戈壁—圣火山脚", "poi_sw_shs_gobi", "poi_sw_shs_foot", -0.10, 6, "追踪顾小桑", "抵达群雄聚集的圣火山脚。"),
        ("rt_shs_3", "山脚—心魔栈道", "poi_sw_shs_foot", "poi_sw_shs_slope", 0.12, 7, "魔焰考验", "踏上魔焰呼啸的登山栈道。"),
        ("rt_shs_4", "栈道—魔坟石门", "poi_sw_shs_slope", "poi_sw_shs_peak", -0.10, 8, "开启魔坟", "登顶圣火山魔焰石包。"),
        ("rt_shs_5", "石门—魔坟深处地宫", "poi_sw_shs_peak", "poi_sw_shs_tomb", 0.14, 9, "夺宝/逃生", "深入魔坟核心地宫。"),
        ("rt_xy_1", "荒村—流沙河小道", "poi_sw_xy_village", "poi_sw_xy_river", 0.10, 6, "死亡任务", "从初始降落点赶往流沙河。"),
        ("rt_xy_2", "流沙河—妖云古道", "poi_sw_xy_river", "poi_sw_xy_path", -0.10, 7, "死亡任务", "渡过流沙恶水逼近灵山脚下。"),
        ("rt_xy_3", "妖云古道—灵山牌坊", "poi_sw_xy_path", "poi_sw_xy_gate", 0.12, 7, "死亡任务", "寻得“灵山何处寻”石牌坊。"),
        ("rt_xy_4", "牌坊—大雷音寺山阶", "poi_sw_xy_gate", "poi_sw_xy_temple", -0.10, 8, "死亡任务", "拾级而上踏入废墟大雷音寺。"),
        ("rt_xy_5", "大雷音寺—幽雾莲池", "poi_sw_xy_temple", "poi_sw_xy_pond", 0.14, 8, "死亡任务", "寻至寺侧幽雾莲池与魔主遗冢。"),
        ("rt_jh_1", "边军大营—帝都外城", "poi_sw_jh_camp", "poi_sw_jh_outer", -0.10, 5, "勤王", "陆观率军逼近帝都。"),
        ("rt_jh_2", "外城—皇宫大内", "poi_sw_jh_outer", "poi_sw_jh_palace", 0.10, 6, "夜探", "潜入皇宫调查皇帝装死真相。"),
        ("rt_jh_3", "皇宫—落日峰", "poi_sw_jh_palace", "poi_sw_jh_peak", -0.12, 8, "决战", "惊神剑与剑皇落日峰对决。"),
        ("rt_jh_4", "皇宫—魔后暗坛", "poi_sw_jh_palace", "poi_sw_jh_altar", 0.12, 7, "清剿", "追击幕后魔后势力。"),
        ("rt_oasis_yuhai", "鱼海古道", "poi_hanhai_oasis", "poi_yuhai", 0.14, 6, "外景", "通往大漠翡翠湖鱼海。"),
        ("rt_yuhai_bomi", "播密丝路", "poi_yuhai", "poi_bomi", -0.10, 6, "外景", "连通西域古邦播密。"),
        ("rt_oasis_anguo", "安国商道", "poi_hanhai_oasis", "poi_anguo", -0.12, 6, "外景", "北线通往安国城。"),
        ("rt_oasis_snow", "大雪山冰线道", "poi_hanhai_oasis", "poi_snow_mountain", -0.16, 7, "外景巅峰", "直插大雪山雪山派的极寒冰道。"),
        ("rt_snow_kunlun", "昆仑天梯险径", "poi_snow_mountain", "poi_kunlun_yuxu", -0.14, 8, "法身境", "攀登万山之祖玉虚宫的云雾险径。"),
        ("rt_kunlun_ladder", "升仙云台道", "poi_kunlun_yuxu", "poi_heaven_ladder", 0.10, 8, "法身—传说", "玉虚宫通往天梯接引台的仙道。"),
        ("rt_bomi_lingshan", "西极碎佛古道", "poi_bomi", "poi_lingshan_gate", 0.12, 7, "法身境", "从西域荒漠裂谷西抵灵山坠落遗迹。"),
        ("rt_qinshan_zhenwu", "华州真武山道", "poi_qinshan", "poi_huazhou_zhenwu", -0.14, 4, "外景初探", "通往道门三宗真武派的盘山古道。"),
        ("rt_longnan_xiliang", "西凉古道", "poi_longnan", "poi_xiliang", -0.10, 4, "开窍期", "陇南张氏与西凉司马氏之间的关陇山路。"),
        ("rt_xiliang_liushaji", "陇西入沙径", "poi_xiliang", "poi_liushaji", -0.12, 5, "外景", "从西凉直插流沙集的险径。"),
        ("rt_huanzhou_hanhua", "浣花溪山道", "poi_huanzhou_city", "poi_sect_huanhua", 0.12, 4, "开窍期", "西南通往浣花剑派。"),
        ("rt_zhoujun_southpass", "南岭栈道", "poi_zhoujun", "poi_south_pass", 0.10, 4, "开窍期", "中州翻越群岭进入十万大山关口。"),
        ("rt_southpass_border", "蛮边古径", "poi_south_pass", "poi_south_border_city", -0.08, 4, "开窍期", "入荒补给必经之路。"),
        ("rt_border_gushen", "十万大山瘴径", "poi_south_border_city", "poi_gushen_altar", 0.12, 7, "驱瘴丹", "毒虫密布的巫祝古径。"),
        ("rt_southpass_xueyi", "血峡秘道", "poi_south_pass", "poi_xueyijiao", -0.10, 8, "外景", "通往血衣教总坛的陡峭暗径。"),
        ("rt_gushen_qi", "蛮荒论道径", "poi_gushen_altar", "poi_qizhengyan_hall", -0.10, 6, "法身", "通往齐正言南荒道场。"),
        ("rt_shaolin_chunyang", "太室—纯阳山道", "poi_shaolin", "poi_sect_chunyang", -0.10, 4, "开窍期", "中州佛道名宗间的古道。"),
    ]:
        rt(rid, name, "mountain_trail", a, b, make_curve(poi_pos[a], poi_pos[b], bend), "古道山行/驼队", danger, unlock, desc)

    # 3. 大江水路 (river_waterway) — traced directly along the actual drawn rivers on real_world_unified_v2.jpg!
    rt("rt_great_river", "真实界北源大江主航道", "river_waterway", "poi_kunlun_yuxu", "poi_jiangdong_port",
       make_spline([
           c_pt(0.245, 0.245), c_pt(0.310, 0.355), c_pt(0.320, 0.435),
           c_pt(0.368, 0.495), c_pt(0.415, 0.545), c_pt(0.485, 0.555),
           c_pt(0.515, 0.585), c_pt(0.555, 0.642), c_pt(0.620, 0.688),
           c_pt(0.685, 0.710), poi_pos["poi_jiangdong_port"],
       ], 6),
       "漕运楼船", 3, "开窍期", "紧贴大陆主画卷水系，发源于昆仑雪峰、蜿蜒横贯中州直抵江东入海口。")
    rt("rt_southwest_river", "西南大江支流航道", "river_waterway", "poi_huanzhou_city", "poi_shendu_ferry",
       make_spline([
           c_pt(0.220, 0.650), c_pt(0.310, 0.678), poi_pos["poi_huanzhou_city"],
           c_pt(0.455, 0.610), poi_pos["poi_shendu_ferry"],
       ], 6),
       "山地驳船", 4, "开窍期", "自西极雪岭汇入桓州三山四水，东流并入中州主航道。")
    rt("rt_grand_canal", "南北大运河漕运线", "river_waterway", "poi_changle", "poi_jiangdong",
       make_spline([
           poi_pos["poi_changle"], poi_pos["poi_pingjin"], c_pt(0.635, 0.485),
           poi_pos["poi_luyang"], poi_pos["poi_jiangdong"],
       ], 7),
       "官家漕船", 3, "通行令", "北周帝都长乐城经平津、庐阳直达江东的水上大动脉。")
    rt("rt_south_dark_river", "南荒毒瘴暗河", "river_waterway", "poi_south_river_port", "poi_miasma_swamp",
       make_spline([
           c_pt(0.355, 0.905), poi_pos["poi_miasma_swamp"],
           poi_pos["poi_south_river_port"], c_pt(0.455, 0.745),
       ], 6),
       "乌篷竹筏", 6, "驱瘴丹", "沿南荒深谷暗河蜿蜒绕开毒藤丛林。")
    rt("rt_yellow_springs_river", "九幽黄泉阴河", "river_waterway", "poi_yellow_springs", "poi_bone_palace",
       make_spline([poi_pos["poi_yellow_springs"], poi_pos["poi_blood_sea"], poi_pos["poi_bone_palace"]], 8),
       "冥舟/魂渡", 9, "传说/幽冥令", "阴冷蚀骨的九幽阴河，穿血海直抵白骨魔殿。")

    # 4. 东海航线 (sea_route)
    for rid, name, a, b, bend, danger, unlock, desc in [
        ("rt_sea_port_sword", "江东—东海剑庄航线", "poi_jiangdong_port", "poi_donghai_sword", -0.14, 4, "开窍—外景", "最成熟安全的近海航道。"),
        ("rt_sea_port_market", "江东—坊市岛航线", "poi_jiangdong_port", "poi_sea_market", 0.12, 4, "开窍期", "商船直航东海自由坊市岛。"),
        ("rt_sea_sword_penglai", "仙山云雾航线", "poi_donghai_sword", "poi_penglai", -0.14, 7, "法身/海图", "穿越东海迷雾前往蓬莱仙山。"),
        ("rt_sea_penglai_fusang", "极东扶桑远洋线", "poi_penglai", "poi_fusang_tree", -0.12, 8, "法身—传说", "前往极东金色神树岛的远洋航线。"),
        ("rt_sea_market_crystal", "水晶宫深海航道", "poi_sea_market", "poi_crystal_palace", 0.14, 8, "避水信物", "潜入漩涡下方东海龙宫。"),
        ("rt_sea_crystal_shijue", "十绝岛凶海航线", "poi_crystal_palace", "poi_shijue_island", 0.12, 7, "外景", "海妖与邪修频发的南线凶海。"),
    ]:
        rt(rid, name, "sea_route", a, b, make_curve(poi_pos[a], poi_pos[b], bend), "东海海船/仙舟", danger, unlock, desc)

    # 5. 跨界光脉 (dimensional_portal) — strictly canon reachable links ONLY!
    for rid, name, a, b, bend, danger, unlock, desc in [
        ("rt_port_shaolin_samsara", "六道接引光柱（少林）", "poi_shaolin", "poi_samsara_pillar", -0.18, 1, "轮回者烙印", "少林寺连接六道轮回空间的因果接引光束。"),
        ("rt_port_samsara_yhb", "轮回门·隐皇堡", "poi_samsara_pillar", "poi_sw_yhb_main", -0.14, 3, "新手任务", "通往隐皇堡新手副本世界。"),
        ("rt_port_samsara_shs", "轮回门·圣火山", "poi_samsara_pillar", "poi_sw_shs_peak", 0.12, 7, "死亡任务", "通往塞外圣火山与魔坟世界。"),
        ("rt_port_dungeons_juedao", "轮回门·绝刀遗迹", "poi_dungeons_hub", "poi_sw_jd_cliff", 0.10, 7, "外景", "通往霸王绝刀遗迹。"),
        ("rt_port_dungeons_zw", "轮回门·真武疑冢", "poi_dungeons_hub", "poi_sw_zw_hall", -0.12, 7, "玄武佩线索", "通往真武九乡疑冢。"),
        ("rt_port_kunlun_heaven", "昆仑—南天门飞升光路", "poi_heaven_ladder", "poi_nantianmen", -0.14, 8, "法身—传说", "昆仑祖脉直登九重天南天门的唯一飞升通道。"),
        ("rt_port_lingshan_jiuyou", "灵山九幽裂隙通道", "poi_jiuyou_rift", "poi_red_mountains", 0.14, 10, "传说境", "灵山后山裂隙直坠九幽赤色山脉。"),
        ("rt_port_earth_samsara", "地球因果穿越线", "poi_earth_rift", "poi_samsara_pillar", 0.10, 6, "彼岸线索", "连接现代地球与六道轮回空间的隐秘因果线。"),
        ("rt_port_worlds_asura", "万界通识脉·阿修罗界", "poi_worlds_nexus", "poi_sw_asura_plain", 0.18, 9, "法身—传说", "联通阿修罗界与魔界域。"),
        ("rt_port_worlds_yaojie", "万界通识脉·妖界", "poi_worlds_nexus", "poi_sw_yao_tree", 0.14, 8, "传说境", "联通妖界与妖皇殿碎片。"),
        ("rt_port_worlds_zk", "万界通识脉·真空家乡", "poi_worlds_nexus", "poi_sw_zk_altar", -0.12, 9, "传说—造化", "通往无生老母罗教真空家乡。"),
        ("rt_port_worlds_fs", "万界通识脉·封神西游碎片", "poi_worlds_nexus", "poi_sw_fs_hourglass", -0.12, 10, "造化—彼岸", "连接宙光碎片与封神西游残境。"),
        ("rt_port_samsara_shs2", "轮回门·少华山世界", "poi_samsara_pillar", "poi_sw_shs2_temple", 0.14, 4, "早期轮回任务", "通往少华山/朵儿察轮回任务世界。"),
        ("rt_port_samsara_xs", "轮回门·十二相神世界", "poi_samsara_pillar", "poi_sw_xs_town", 0.16, 4, "单人轮回任务", "通往孟奇首次单人任务世界。"),
        ("rt_port_worlds_xy", "轮回门·大雷音寺灵山小世界", "poi_samsara_pillar", "poi_sw_xy_temple", -0.12, 8, "死亡任务", "通往经典死亡任务大雷音寺灵山世界（区别于真实界西极灵山本体）。"),
        ("rt_port_worlds_by", "万界通识脉·碧游宫秘境", "poi_worlds_nexus", "poi_sw_by_port", 0.14, 9, "传说—造化", "通往灵宝天尊截教碧游宫秘境。"),
        ("rt_port_samsara_jh", "轮回门·剑皇魔后世界", "poi_samsara_pillar", "poi_sw_jh_camp", 0.10, 6, "第五轮回任务", "通往剑皇魔后与陆观拜将的夺嫡轮回世界。"),
    ]:
        rt(rid, name, "dimensional_portal", a, b, make_curve(poi_pos[a], poi_pos[b], bend), "六道/跨界光脉", danger, unlock, desc)

    # 9-Character Squad Dynamic Timeline with explicit life_state:
    # alive | fallen | possessed | reborn | demonized
    squad_timeline = [
        {
            "id": "mengqi", "name": "孟奇", "short_seal": "孟", "color": "#a82e24", "title": "元皇 / 元始天尊",
            "positions": [
                {"stage_idx": 0, "poi_id": "poi_shaolin", "realm": "蓄气", "life_state": "alive", "status": "穿越少林杂役僧“真定”，百日筑基。"},
                {"stage_idx": 1, "poi_id": "poi_sw_yhb_main", "realm": "蓄气/开窍", "life_state": "alive", "status": "初入六道轮回，隐皇堡首战立功。"},
                {"stage_idx": 2, "poi_id": "poi_hanhai_oasis", "realm": "开窍圆满", "life_state": "alive", "status": "还俗改名苏孟，平沙瀚海斩安国邪扬名。"},
                {"stage_idx": 3, "poi_id": "poi_shendu", "realm": "外景", "life_state": "alive", "status": "狂刀震撼神都人榜，与各方世家博弈。"},
                {"stage_idx": 4, "poi_id": "poi_donghai_sword", "realm": "外景巅峰", "life_state": "alive", "status": "四海纵横探东海仙山与大雷音寺死亡任务。"},
                {"stage_idx": 5, "poi_id": "poi_kunlun_yuxu", "realm": "法身", "life_state": "alive", "status": "证道法身，重立昆仑玉虚宫道场。"},
                {"stage_idx": 6, "poi_id": "poi_worlds_nexus", "realm": "传说", "life_state": "alive", "status": "推广万界通识符，收束他我诸界唯一。"},
                {"stage_idx": 7, "poi_id": "poi_bone_palace", "realm": "造化", "life_state": "alive", "status": "深入九幽血海，直面魔佛阿难棋局。"},
                {"stage_idx": 8, "poi_id": "poi_sanqing_proj", "realm": "半步彼岸", "life_state": "alive", "status": "登临九重天阙，参与三清与古老者博弈。"},
                {"stage_idx": 9, "poi_id": "poi_earth_city", "realm": "彼岸/元始", "life_state": "reborn", "status": "一刀断道途定纪元，卸光环立人间烟雨。"},
            ],
        },
        {
            "id": "jiangzhiwei", "name": "江芷薇", "short_seal": "江", "color": "#2f6e78", "title": "洗剑阁仙子",
            "positions": [
                {"stage_idx": 0, "poi_id": "poi_xijian", "realm": "蓄气圆满", "life_state": "alive", "status": "洗剑阁练剑谷闭关砺剑。"},
                {"stage_idx": 1, "poi_id": "poi_sw_yhb_main", "realm": "开窍", "life_state": "alive", "status": "与孟奇等组队完成隐皇堡试炼。"},
                {"stage_idx": 2, "poi_id": "poi_liushaji", "realm": "开窍巅峰", "life_state": "alive", "status": "护持小队西出瀚海历练剑心。"},
                {"stage_idx": 3, "poi_id": "poi_changle", "realm": "外景", "life_state": "alive", "status": "在北周与神都间历练，声名鹊起。"},
                {"stage_idx": 4, "poi_id": "poi_sw_zw_hall", "realm": "外景巅峰", "life_state": "alive", "status": "共探真武疑冢与大雷音寺死亡任务。"},
                {"stage_idx": 5, "poi_id": "poi_xijian", "realm": "法身", "life_state": "alive", "status": "回洗剑阁印证斩我剑意，证道法身。"},
                {"stage_idx": 6, "poi_id": "poi_kunlun_yuxu", "realm": "法身天仙", "life_state": "alive", "status": "坐镇玉虚与洗剑两脉，护持大局。"},
                {"stage_idx": 7, "poi_id": "poi_red_mountains", "realm": "传说", "life_state": "alive", "status": "仗剑随征九幽前线。"},
                {"stage_idx": 8, "poi_id": "poi_nantianmen", "realm": "传说圆满", "life_state": "alive", "status": "镇守南天门与太古天庭防线。"},
                {"stage_idx": 9, "poi_id": "poi_xijian", "realm": "造化", "life_state": "alive", "status": "大道功成，归隐洗剑练剑谷。"},
            ],
        },
        {
            "id": "qizhengyan", "name": "齐正言", "short_seal": "齐", "color": "#4a3a5c", "title": "混天魔君",
            "positions": [
                {"stage_idx": 0, "poi_id": "poi_yedu", "realm": "蓄气", "life_state": "alive", "status": "寒微出身，刻苦磨砺拳剑。"},
                {"stage_idx": 1, "poi_id": "poi_sw_yhb_main", "realm": "开窍", "life_state": "alive", "status": "隐皇堡中沉稳寡言，守护同伴。"},
                {"stage_idx": 2, "poi_id": "poi_sw_shs_tomb", "realm": "开窍圆满", "life_state": "demonized", "status": "塞外圣火山魔坟得魔主传承，踏入魔途。"},
                {"stage_idx": 3, "poi_id": "poi_shendu", "realm": "外景", "life_state": "demonized", "status": "冷峻强硬，以魔意跻身年轻一代前列。"},
                {"stage_idx": 4, "poi_id": "poi_qizhengyan_hall", "realm": "外景巅峰", "life_state": "demonized", "status": "独闯南荒十万大山，斩断群山开魔道。"},
                {"stage_idx": 5, "poi_id": "poi_qizhengyan_hall", "realm": "法身", "life_state": "demonized", "status": "在南荒自立道场，以武入魔证法身。"},
                {"stage_idx": 6, "poi_id": "poi_sw_asura_plain", "realm": "传说", "life_state": "demonized", "status": "征战阿修罗血战原与魔界群雄。"},
                {"stage_idx": 7, "poi_id": "poi_blood_sea", "realm": "传说圆满", "life_state": "demonized", "status": "横渡九幽血海，对抗古老邪魔。"},
                {"stage_idx": 8, "poi_id": "poi_lingxiao", "realm": "造化", "life_state": "demonized", "status": "参与九重天末劫大战。"},
                {"stage_idx": 9, "poi_id": "poi_qizhengyan_hall", "realm": "造化", "life_state": "alive", "status": "守望南荒道场，亦魔亦正镇压一方。"},
            ],
        },
        {
            "id": "ruanyushu", "name": "阮玉书", "short_seal": "阮", "color": "#3d7a5a", "title": "冰仙子 / 琅琊凤",
            "positions": [
                {"stage_idx": 0, "poi_id": "poi_langya", "realm": "蓄气圆满", "life_state": "alive", "status": "琅琊阮氏闺秀，深研琴道。"},
                {"stage_idx": 1, "poi_id": "poi_samsara_pillar", "realm": "开窍", "life_state": "alive", "status": "加入轮回小队，以音律镇压全局。"},
                {"stage_idx": 2, "poi_id": "poi_langya", "realm": "开窍圆满", "life_state": "alive", "status": "借琅琊阮氏底蕴突破琴剑。"},
                {"stage_idx": 3, "poi_id": "poi_jiangdong", "realm": "外景", "life_state": "alive", "status": "往来江东与神都，辅佐团队情报。"},
                {"stage_idx": 4, "poi_id": "poi_penglai", "realm": "外景巅峰", "life_state": "alive", "status": "随行东海仙山寻觅古琴奇缘。"},
                {"stage_idx": 5, "poi_id": "poi_langya", "realm": "法身", "life_state": "alive", "status": "于琅琊祖地琴鸣震世，证道法身。"},
                {"stage_idx": 6, "poi_id": "poi_worlds_nexus", "realm": "传说", "life_state": "alive", "status": "以万界通识网协调正道诸方。"},
                {"stage_idx": 7, "poi_id": "poi_lingshan_gate", "realm": "传说", "life_state": "alive", "status": "镇守灵山残骸防线阻断魔气。"},
                {"stage_idx": 8, "poi_id": "poi_yaochi", "realm": "造化", "life_state": "alive", "status": "瑶池仙境静抚七凰琴助战。"},
                {"stage_idx": 9, "poi_id": "poi_langya", "realm": "造化", "life_state": "alive", "status": "回归琅琊烟雨，守望人间。"},
            ],
        },
        {
            "id": "zhangyuanshan", "name": "张远山", "short_seal": "张", "color": "#385b73", "title": "真武大师兄",
            "positions": [
                {"stage_idx": 0, "poi_id": "poi_huazhou_zhenwu", "realm": "开窍", "life_state": "alive", "status": "真武派稳重核心弟子。"},
                {"stage_idx": 1, "poi_id": "poi_sw_yhb_main", "realm": "开窍", "life_state": "alive", "status": "隐皇堡初代队长，稳健统御小队。"},
                {"stage_idx": 2, "poi_id": "poi_qinshan", "realm": "开窍圆满", "life_state": "alive", "status": "奔走华州、桓州处理正道要务。"},
                {"stage_idx": 3, "poi_id": "poi_huazhou_zhenwu", "realm": "外景", "life_state": "alive", "status": "接掌真武重任，维系道门三宗。"},
                {"stage_idx": 4, "poi_id": "poi_sw_zw_hall", "realm": "外景巅峰", "life_state": "alive", "status": "真武疑冢中承接太阴真诀传承。"},
                {"stage_idx": 5, "poi_id": "poi_huazhou_zhenwu", "realm": "法身", "life_state": "alive", "status": "证道法身，出任真武派掌门。"},
                {"stage_idx": 6, "poi_id": "poi_kunlun_yuxu", "realm": "传说", "life_state": "alive", "status": "率真武门人与玉虚宫结为道门铁盟。"},
                {"stage_idx": 7, "poi_id": "poi_yellow_springs", "realm": "传说", "life_state": "alive", "status": "协同镇压九幽黄泉异动。"},
                {"stage_idx": 8, "poi_id": "poi_nantianmen", "realm": "造化", "life_state": "alive", "status": "立阵护卫太古天庭防线。"},
                {"stage_idx": 9, "poi_id": "poi_huazhou_zhenwu", "realm": "造化", "life_state": "alive", "status": "坐镇真武山脉，传道天下。"},
            ],
        },
        {
            "id": "guxiaosang", "name": "顾小桑", "short_seal": "顾", "color": "#b8862d", "title": "白莲圣女 / 金皇转世",
            "positions": [
                {"stage_idx": 0, "poi_id": "poi_evil_daluo", "realm": "蓄气", "life_state": "alive", "status": "罗教圣女初现端倪，布局无生。"},
                {"stage_idx": 1, "poi_id": "poi_jiangdong", "realm": "开窍", "life_state": "alive", "status": "游走江南与大晋暗处。"},
                {"stage_idx": 2, "poi_id": "poi_sw_shs_peak", "realm": "外景", "life_state": "alive", "status": "暗中引导孟奇卷入魔坟与白莲线索。"},
                {"stage_idx": 3, "poi_id": "poi_shendu", "realm": "外景", "life_state": "alive", "status": "神都与孟奇亦敌亦友、相爱相杀。"},
                {"stage_idx": 4, "poi_id": "poi_sw_zk_library", "realm": "外景巅峰", "life_state": "alive", "status": "出入真空家乡秘境探寻前世。"},
                {"stage_idx": 5, "poi_id": "poi_lingshan_array", "realm": "法身", "life_state": "fallen", "status": "【陨落转折】灵山残阵布局，先死后生、身殒遁世。"},
                {"stage_idx": 6, "poi_id": "poi_sw_zk_altar", "realm": "传说", "life_state": "reborn", "status": "【涅槃归来】重塑真性，对抗无生老母操控。"},
                {"stage_idx": 7, "poi_id": "poi_sw_zk_altar", "realm": "造化", "life_state": "reborn", "status": "掌控白莲真义，跳脱棋子宿命。"},
                {"stage_idx": 8, "poi_id": "poi_sw_fs_hourglass", "realm": "半步彼岸", "life_state": "reborn", "status": "在宙光刻漏间与孟奇遥相呼应。"},
                {"stage_idx": 9, "poi_id": "poi_kunlun_yuxu", "realm": "彼岸", "life_state": "reborn", "status": "大劫落幕，执手烟雨重归人间。"},
            ],
        },
        {
            "id": "gaolan", "name": "高览", "short_seal": "高", "color": "#8f5b1e", "title": "大周人皇",
            "positions": [
                {"stage_idx": 0, "poi_id": "poi_changle", "realm": "蓄气", "life_state": "alive", "status": "长乐高氏皇子潜龙待时。"},
                {"stage_idx": 1, "poi_id": "poi_changle", "realm": "开窍", "life_state": "alive", "status": "北周朝堂蓄势，锐意革新。"},
                {"stage_idx": 2, "poi_id": "poi_great_wall", "realm": "外景", "life_state": "alive", "status": "镇守北境长城，抵御金帐铁骑。"},
                {"stage_idx": 3, "poi_id": "poi_changle", "realm": "外景巅峰", "life_state": "alive", "status": "执掌人皇剑，与孟奇结拜为兄弟。"},
                {"stage_idx": 4, "poi_id": "poi_pingjin", "realm": "法身", "life_state": "alive", "status": "挥师南下，开启统一中原之战。"},
                {"stage_idx": 5, "poi_id": "poi_shendu", "realm": "法身巅峰", "life_state": "alive", "status": "受大晋降表，一统中原真实界。"},
                {"stage_idx": 6, "poi_id": "poi_changle", "realm": "传说", "life_state": "alive", "status": "汇聚人道气运，护持大周盛世。"},
                {"stage_idx": 7, "poi_id": "poi_jinzhang", "realm": "造化", "life_state": "alive", "status": "平定草原与四方外患。"},
                {"stage_idx": 8, "poi_id": "poi_heaven_stele", "realm": "造化圆满", "life_state": "alive", "status": "率人道诸雄共赴九重天末劫。"},
                {"stage_idx": 9, "poi_id": "poi_changle", "realm": "造化", "life_state": "alive", "status": "坐镇人皇京师，守望真实界纪元。"},
            ],
        },
        {
            "id": "luoshengyi", "name": "罗胜衣", "short_seal": "罗", "color": "#7a5230", "title": "铁拳无敌（早期队友）",
            "positions": [
                {"stage_idx": 0, "poi_id": "poi_samsara_pillar", "realm": "蓄气", "life_state": "alive", "status": "早期轮回空间候选者。"},
                {"stage_idx": 1, "poi_id": "poi_sw_yhb_main", "realm": "开窍", "life_state": "alive", "status": "随孟奇小队参与早期任务。"},
                {"stage_idx": 2, "poi_id": "poi_sw_shs_foot", "realm": "开窍圆满", "life_state": "alive", "status": "与小队并肩闯荡塞外圣火山与魔坟。"},
                {"stage_idx": 3, "poi_id": "poi_sw_jh_outer", "realm": "外景", "life_state": "alive", "status": "参与剑皇魔后夺嫡轮回世界。"},
                {"stage_idx": 4, "poi_id": "poi_sw_xy_temple", "realm": "外景", "life_state": "possessed", "status": "【夺舍陨落】死亡任务·大雷音寺惨遭诡异力量夺舍而亡。"},
                {"stage_idx": 5, "poi_id": "poi_sw_xy_temple", "realm": "已故", "life_state": "possessed", "status": "长眠于大雷音寺死亡任务遗迹。"},
                {"stage_idx": 6, "poi_id": "poi_sw_xy_temple", "realm": "已故", "life_state": "possessed", "status": "长眠于大雷音寺死亡任务遗迹。"},
                {"stage_idx": 7, "poi_id": "poi_sw_xy_temple", "realm": "已故", "life_state": "possessed", "status": "长眠于大雷音寺死亡任务遗迹。"},
                {"stage_idx": 8, "poi_id": "poi_sw_xy_temple", "realm": "已故", "life_state": "possessed", "status": "长眠于大雷音寺死亡任务遗迹。"},
                {"stage_idx": 9, "poi_id": "poi_sw_xy_temple", "realm": "已故", "life_state": "possessed", "status": "孟奇故人纪念碑印记。"},
            ],
        },
        {
            "id": "fuzhenzhen", "name": "符真真", "short_seal": "符", "color": "#6b7c68", "title": "早期轮回队友",
            "positions": [
                {"stage_idx": 0, "poi_id": "poi_samsara_pillar", "realm": "蓄气", "life_state": "alive", "status": "六道轮回空间小队成员。"},
                {"stage_idx": 1, "poi_id": "poi_sw_yhb_main", "realm": "开窍", "life_state": "alive", "status": "随队历练早期武侠任务。"},
                {"stage_idx": 2, "poi_id": "poi_sw_shs_gobi", "realm": "开窍圆满", "life_state": "alive", "status": "共赴西域塞外圣火山魔坟任务。"},
                {"stage_idx": 3, "poi_id": "poi_samsara_pillar", "realm": "外景", "life_state": "alive", "status": "在六道空间修整准备死亡任务。"},
                {"stage_idx": 4, "poi_id": "poi_sw_xy_pond", "realm": "外景", "life_state": "fallen", "status": "【陨落】死亡任务·大雷音寺血战中力竭身死。"},
                {"stage_idx": 5, "poi_id": "poi_sw_xy_pond", "realm": "已故", "life_state": "fallen", "status": "长眠于西游灵山小世界。"},
                {"stage_idx": 6, "poi_id": "poi_sw_xy_pond", "realm": "已故", "life_state": "fallen", "status": "长眠于西游灵山小世界。"},
                {"stage_idx": 7, "poi_id": "poi_sw_xy_pond", "realm": "已故", "life_state": "fallen", "status": "长眠于西游灵山小世界。"},
                {"stage_idx": 8, "poi_id": "poi_sw_xy_pond", "realm": "已故", "life_state": "fallen", "status": "长眠于西游灵山小世界。"},
                {"stage_idx": 9, "poi_id": "poi_sw_xy_pond", "realm": "已故", "life_state": "fallen", "status": "孟奇故人纪念碑印记。"},
            ],
        },
    ]

    for ch in squad_timeline:
        for pos in ch["positions"]:
            assert pos["poi_id"] in poi_pos, f"Bad squad poi_id: {ch['id']} -> {pos['poi_id']}"

    for r in all_regions:
        img = REGIONS_DIR / r["image_file_override"]
        assert img.exists(), f"Missing zone image: {img}"

    game_design = old_world.get("game_design", {})
    if not game_design:
        old_g = json.loads(GRAPH_PATH.read_text(encoding="utf-8"))
        game_design = old_g.get("game_design", {})

    interior_maps = {
        "poi_shaolin": {
            "id": "city_shaolin",
            "name": "少室山·少林寺全图",
            "image_file": "../assets/cities/city_shaolin.jpg",
            "desc": "孟奇穿越起步之地，完整呈现杂役院、武僧院、大雄宝殿、藏经阁、达摩院、舍利塔林与少林后山禁地密道。",
            "pois": [
                {"id": "sl_gate", "name": "少林山门与石阶", "u": 0.49, "v": 0.84, "cat": "pass", "desc": "迎客山门与登山石阶，下山即接洛少官道。"},
                {"id": "sl_novice", "name": "杂役院", "u": 0.25, "v": 0.68, "cat": "city", "desc": "真定（孟奇）穿越之初挑水劈柴、百日筑基之处。"},
                {"id": "sl_warrior", "name": "武僧院与演武场", "u": 0.74, "v": 0.62, "cat": "sect", "desc": "修习罗汉拳、金钟罩等少林武学的练武重地。"},
                {"id": "sl_hall", "name": "大雄宝殿", "u": 0.50, "v": 0.52, "cat": "sect", "desc": "少林寺中枢正殿，主持玄慈与诸长老议事之地。"},
                {"id": "sl_library", "name": "藏经阁", "u": 0.50, "v": 0.30, "cat": "hub", "desc": "收藏《如来神掌》与天下佛门绝学密典的至高宝阁。"},
                {"id": "sl_damo", "name": "达摩院", "u": 0.27, "v": 0.36, "cat": "sect", "desc": "玄悲、玄苦等禅宗高僧静修悟法之地。"},
                {"id": "sl_pagoda", "name": "舍利塔林", "u": 0.20, "v": 0.52, "cat": "ruin", "desc": "历代圆寂高僧舍利石塔林立，深藏古寺底蕴。"},
                {"id": "sl_backhill", "name": "少林后山禁地·密道", "u": 0.50, "v": 0.14, "cat": "dungeon", "desc": "幽深后山峭壁与隐秘古洞，藏有魔佛阿难与六道初期重大线索。"},
            ],
            "edges": [
                ["sl_gate", "sl_novice"], ["sl_gate", "sl_warrior"], ["sl_gate", "sl_hall"],
                ["sl_novice", "sl_pagoda"], ["sl_pagoda", "sl_damo"], ["sl_damo", "sl_library"],
                ["sl_warrior", "sl_hall"], ["sl_hall", "sl_library"], ["sl_library", "sl_backhill"],
            ],
        },
        "poi_shendu": {
            "id": "city_shendu",
            "name": "大晋帝都·神都全图",
            "image_file": "../assets/cities/city_shendu.jpg",
            "desc": "大晋皇朝中枢都城，汇集皇城宫禁、政事堂、六扇门总舵、人榜演武场、神都苏氏府与大江漕运码头。",
            "pois": [
                {"id": "sd_dock", "name": "南门大江码头", "u": 0.50, "v": 0.86, "cat": "port", "desc": "连接东西大江主航道的繁华漕运港口。"},
                {"id": "sd_market", "name": "朱雀坊市与暗市", "u": 0.52, "v": 0.72, "cat": "city", "desc": "天下奇珍异宝、情报悬赏汇聚之所。"},
                {"id": "sd_arena", "name": "人榜演武场", "u": 0.24, "v": 0.68, "cat": "dungeon", "desc": "第三卷《满堂花醉三千客》狂刀苏孟扬名之战舞台。"},
                {"id": "sd_sixdoors", "name": "六扇门总舵", "u": 0.22, "v": 0.44, "cat": "pass", "desc": "掌控天地人榜与朝廷缉捕要务的总部。"},
                {"id": "sd_council", "name": "政事堂", "u": 0.50, "v": 0.54, "cat": "city", "desc": "大晋皇朝宰辅与门阀世家博弈的朝堂中枢。"},
                {"id": "sd_palace", "name": "神都皇城·紫禁宫", "u": 0.50, "v": 0.34, "cat": "imperial_city", "desc": "神都赵氏皇权所在，护城大阵笼罩。"},
                {"id": "sd_su", "name": "神都苏氏府", "u": 0.74, "v": 0.36, "cat": "clan", "desc": "孟奇（苏孟）俗世身份渊源与清源旧缘府邸。"},
            ],
            "edges": [
                ["sd_dock", "sd_market"], ["sd_market", "sd_arena"], ["sd_market", "sd_council"],
                ["sd_arena", "sd_sixdoors"], ["sd_sixdoors", "sd_palace"], ["sd_council", "sd_palace"],
                ["sd_palace", "sd_su"], ["sd_council", "sd_su"],
            ],
        },
    }

    graph_out = {
        "meta": {
            "title": "一世之尊 v2.5 · 30 域界三级下钻水陆舆图与主角团生死动态图谱",
            "canvas_width": CANVAS_W,
            "canvas_height": CANVAS_H,
            "li_per_px": LI_PER_PX,
            "continent_width_li": int(round(CONTINENT_BOX[2] * LI_PER_PX)),
            "poi_count": len(pois),
            "route_count": len(routes),
            "route_types": {
                "imperial_road": {"label": "官道驰道", "color": "#5e3c22", "desc": "皇朝驿道与军道"},
                "mountain_trail": {"label": "古道险径", "color": "#7e5a34", "desc": "山路、大漠驼道与丛林栈道"},
                "river_waterway": {"label": "大江水路", "color": "#2f6e78", "desc": "大江、大运河、暗河与黄泉阴河"},
                "sea_route": {"label": "东海航线", "color": "#385b73", "desc": "东海海岛与深海航道"},
                "dimensional_portal": {"label": "跨界光脉", "color": "#a82e24", "desc": "严格按原著连通的跨界通道"},
            },
        },
        "pois": pois,
        "routes": routes,
        "squad_timeline": squad_timeline,
        "interior_maps": interior_maps,
        "game_design": game_design,
    }
    GRAPH_PATH.write_text(json.dumps(graph_out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"v2 OK: {len(all_regions)} zones | {len(pois)} POIs | {len(routes)} routes | {len(squad_timeline)} squad characters (0 errors)")


if __name__ == "__main__":
    main()
