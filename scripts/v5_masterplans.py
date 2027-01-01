#!/usr/bin/env python3
"""v5.3 Restrained Song-Painting Masterplans & Iconic Props (ZERO recolor/kitbash filler).

Every sprite referenced here is a genuine hand-painted RGBA master from `assets/v3/sprites/`.
Sparse, intentional placement with generous breathing room (留白).
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
W = 6144
H = 3456
S3 = "../assets/v3/sprites"


def sp(key: str) -> str:
    return f"{S3}/{key}.png"


def biome_sprite_override(poi: dict, signature_sprites: dict):
    """Do NOT replace hand-painted masters with recolored/kitbashed clones."""
    return None


def build_v5_plane_props() -> list:
    """Zero decorative filler props — keep the painted continent clean and breathable."""
    return []


def build_sw_props(regions: list) -> dict:
    """Zero filler props inside small worlds."""
    return {}


def add_six_new_l2_interiors(interiors: dict) -> dict:
    """Only enable a new L2 interior when its own UNIQUE bespoke ground exists (zero reused map backgrounds!)."""
    out = dict(interiors)
    candidates = {}
    candidates["poi_maoling"] = {
        "id": "city_maoling", "poi_id": "poi_maoling", "region_id": "zone_jiangdong",
        "title": "江东·茂陵水城全图",
        "subtitle": "大晋江东繁华水城与东阳别府所在（原著 173 次提及）。",
        "image": "../assets/v6_bespoke/terrain/l2_maoling_ground.jpg",
        "scale_note": "内城东西约 16 里 · 孟奇初入江东扬名之地",
        "spawn_point": [0.55, 0.88], "exit_building_id": "ml_gate", "return_poi_id": "poi_maoling",
        "buildings": [
            {"id": "ml_gate", "name": "茂陵水关南门", "layer": "city", "sprite": sp("l2_mountain_gate"), "scale": 0.94, "u": 0.55, "v": 0.88, "first_chapter": "第2卷第14章", "desc": "水陆双通之茂陵南门水关。"},
            {"id": "ml_biefu", "name": "东阳别府", "layer": "clan", "sprite": sp("bldg_langya_lake"), "scale": 1.14, "u": 0.63, "v": 0.42, "first_chapter": "第2卷第16章", "desc": "江东权贵与江湖高人聚会之园林别府。"},
            {"id": "ml_wharf", "name": "运河画舫码头", "layer": "city", "sprite": sp("prop_river_boat"), "scale": 0.96, "u": 0.83, "v": 0.67, "first_chapter": "第2卷第14章", "desc": "直通广陵与大兴的繁华漕运码头。"},
            {"id": "ml_chunfeng", "name": "听涛春风楼", "layer": "city", "sprite": sp("l2_sutra_pavilion"), "scale": 0.96, "u": 0.56, "v": 0.68, "first_chapter": "第2卷第15章", "desc": "江湖豪杰饮酒打探消息之名楼。"},
            {"id": "ml_chamber", "name": "江东商会总栈", "layer": "city", "sprite": sp("bldg_water_city"), "scale": 0.98, "u": 0.38, "v": 0.54, "first_chapter": "第2卷第18章", "desc": "丝绸盐铁与丹药交易枢纽。"},
            {"id": "ml_baigu", "name": "白骨教暗宅", "layer": "ruin", "sprite": sp("l2_secret_cave"), "scale": 0.90, "u": 0.88, "v": 0.25, "first_chapter": "第2卷第22章", "desc": "魔门白骨教潜伏茂陵的秘密据点。"},
            {"id": "ml_yamen", "name": "茂陵县衙", "layer": "city", "sprite": sp("l2_imperial_yamen"), "scale": 0.94, "u": 0.41, "v": 0.25, "first_chapter": "第2卷第17章", "desc": "地方官府与六扇门联络点。"},
            {"id": "ml_temple", "name": "水城城隍庙", "layer": "sect", "sprite": sp("l2_main_hall"), "scale": 0.92, "u": 0.19, "v": 0.30, "first_chapter": "第2卷第19章", "desc": "护佑运河平安的江东香火古庙。"},
            {"id": "ml_yingxiong", "name": "英雄楼", "layer": "city", "sprite": sp("l2_sutra_pavilion"), "scale": 0.92, "u": 0.28, "v": 0.62, "first_chapter": "第2卷第16章", "desc": "茂陵城内江湖豪客设擂议事与探讯之名楼。"},
            {"id": "ml_6sm", "name": "茂陵六扇门", "layer": "city", "sprite": sp("l2_imperial_yamen"), "scale": 0.88, "u": 0.56, "v": 0.23, "first_chapter": "第2卷第20章", "desc": "大晋六扇门驻茂陵分衙。"},
            {"id": "ml_dajiang", "name": "大江帮茂陵分堂", "layer": "sect", "sprite": sp("bldg_water_city"), "scale": 0.92, "u": 0.78, "v": 0.46, "first_chapter": "第2卷第21章", "desc": "大江帮控守运河与月牙湖水路之分堂。"},
            {"id": "ml_huazhou", "name": "华洲会馆", "layer": "city", "sprite": sp("l2_courtyard_quarters"), "scale": 0.88, "u": 0.22, "v": 0.45, "first_chapter": "第2卷第17章", "desc": "华洲商旅与武人在茂陵落脚聚会之会馆。"},
            {"id": "ml_wangyuan", "name": "王氏宿园", "layer": "clan", "sprite": sp("bldg_clan_manor"), "scale": 0.90, "u": 0.73, "v": 0.25, "first_chapter": "第2卷第23章", "desc": "江东王氏于茂陵置办之别院园林。"},
        ],
        "paths": [[[0.24, 0.80], [0.34, 0.54], [0.50, 0.34]], [[0.34, 0.54], [0.66, 0.48], [0.72, 0.68]]],
    }
    candidates["poi_yuhai"] = {
        "id": "city_yuhai", "poi_id": "poi_yuhai", "region_id": "zone_hanhai",
        "title": "西域·鱼海“小江东”全图",
        "subtitle": "死亡瀚海尽头的大漠碧湖绿洲城（原著 138 次提及）。",
        "image": "../assets/v6_bespoke/terrain/l2_yuhai_ground.jpg",
        "scale_note": "环鱼海绿洲约 18 里 · 瀚海明珠",
        "spawn_point": [0.91, 0.45], "exit_building_id": "yh_gate", "return_poi_id": "poi_yuhai",
        "buildings": [
            {"id": "yh_gate", "name": "鱼海东门关", "layer": "city", "sprite": sp("l2_mountain_gate"), "scale": 0.94, "u": 0.90, "v": 0.46, "first_chapter": "第4卷第58章", "desc": "穿过车裂峡与播密后的绿洲正门。"},
            {"id": "yh_island", "name": "鱼海湖心岛水榭", "layer": "sect", "sprite": sp("bldg_langya_lake"), "scale": 1.12, "u": 0.49, "v": 0.50, "first_chapter": "第4卷第60章", "desc": "号称“小江东”的碧湖心岛。"},
            {"id": "yh_lord", "name": "鱼海城主府", "layer": "city", "sprite": sp("bldg_desert_town"), "scale": 1.04, "u": 0.50, "v": 0.25, "first_chapter": "第4卷第61章", "desc": "执掌瀚海枢纽政令与水源分配之府邸。"},
            {"id": "yh_market", "name": "胡商驼队总集", "layer": "city", "sprite": sp("l2_courtyard_quarters"), "scale": 0.96, "u": 0.65, "v": 0.71, "first_chapter": "第4卷第59章", "desc": "西域各国商队交易香料宝药之巨市。"},
            {"id": "yh_temple", "name": "西域密宗客院", "layer": "sect", "sprite": sp("bldg_vajra_temple"), "scale": 0.98, "u": 0.74, "v": 0.36, "first_chapter": "第4卷第62章", "desc": "金刚寺与修罗寺僧侣驻留鱼海之佛院。"},
            {"id": "yh_inn", "name": "天海源驿站", "layer": "city", "sprite": sp("prop_road_teahouse"), "scale": 0.92, "u": 0.80, "v": 0.29, "first_chapter": "第4卷第64章", "desc": "通往贪汗天海源秘境的补给大驿。"},
            {"id": "yh_pass", "name": "北出贪汗哨关", "layer": "city", "sprite": sp("bldg_frontier_pass"), "scale": 0.94, "u": 0.50, "v": 0.14, "first_chapter": "第4卷第65章", "desc": "前往勃达白山与贪汗秘境之北关。"},
            {"id": "yh_bridge", "name": "碧湖石拱桥", "layer": "city", "sprite": sp("prop_stone_bridge"), "scale": 0.86, "u": 0.39, "v": 0.58, "first_chapter": "第4卷第60章", "desc": "连接西岸与湖心岛之拱桥。"},
            {"id": "yh_lvzhou", "name": "城西绿洲清泉", "layer": "city", "sprite": sp("prop_oasis_palms"), "scale": 0.88, "u": 0.26, "v": 0.72, "first_chapter": "第4卷第60章", "desc": "滋养鱼海“小江东”与胡商驼队之天然绿洲泉眼。"},
        ],
        "paths": [[[0.22, 0.80], [0.36, 0.68], [0.38, 0.52], [0.52, 0.48]], [[0.52, 0.48], [0.74, 0.30]], [[0.52, 0.48], [0.76, 0.64]]],
    }
    candidates["poi_yedu"] = {
        "id": "city_yedu", "poi_id": "poi_yedu", "region_id": "zone_huanzhou_longxi",
        "title": "桓州·邺都古城全图",
        "subtitle": "大晋桓州府治与周郡要冲（原著 134 次提及）。",
        "image": "../assets/v6_bespoke/terrain/l2_yedu_ground.jpg",
        "scale_note": "内城方圆 18 里 · 孟奇下山早期历练重城",
        "spawn_point": [0.39, 0.87], "exit_building_id": "yd_gate", "return_poi_id": "poi_yedu",
        "buildings": [
            {"id": "yd_gate", "name": "邺都南门", "layer": "city", "sprite": sp("l2_mountain_gate"), "scale": 0.96, "u": 0.31, "v": 0.72, "first_chapter": "第1卷第44章", "desc": "邺都正南瓮城大门。"},
            {"id": "yd_fuya", "name": "桓州府衙", "layer": "city", "sprite": sp("l2_main_hall"), "scale": 1.12, "u": 0.48, "v": 0.30, "first_chapter": "第1卷第45章", "desc": "统管桓州诸郡军政的府衙中枢。"},
            {"id": "yd_6sm", "name": "六扇门桓州分衙", "layer": "city", "sprite": sp("l2_imperial_yamen"), "scale": 0.96, "u": 0.25, "v": 0.43, "first_chapter": "第1卷第46章", "desc": "辑捕大盗与悬赏发榜之地。"},
            {"id": "yd_tavern", "name": "迎仙酒楼", "layer": "city", "sprite": sp("l2_sutra_pavilion"), "scale": 0.94, "u": 0.58, "v": 0.43, "first_chapter": "第1卷第44章", "desc": "孟奇与同伴接任务聚会名楼。"},
            {"id": "yd_east", "name": "东市商坊", "layer": "city", "sprite": sp("bldg_prefecture_city"), "scale": 0.94, "u": 0.54, "v": 0.62, "first_chapter": "第1卷第45章", "desc": "邺都百货云集之东市。"},
            {"id": "yd_west", "name": "西市铁匠坊", "layer": "city", "sprite": sp("l2_courtyard_quarters"), "scale": 0.90, "u": 0.25, "v": 0.62, "first_chapter": "第1卷第47章", "desc": "兵甲修缮与铁匠作坊街区。"},
            {"id": "yd_zhou", "name": "周氏老宅", "layer": "clan", "sprite": sp("bldg_clan_manor"), "scale": 0.96, "u": 0.34, "v": 0.33, "first_chapter": "第1卷第48章", "desc": "桓州本地望族周氏宅院。"},
            {"id": "yd_ferry", "name": "商水渡口", "layer": "city", "sprite": sp("prop_river_boat"), "scale": 0.92, "u": 0.80, "v": 0.56, "first_chapter": "第1卷第49章", "desc": "沿商水顺流前往邑城之渡口。"},
            {"id": "yd_wanhua", "name": "万花楼", "layer": "city", "sprite": sp("l2_sutra_pavilion"), "scale": 0.88, "u": 0.65, "v": 0.36, "first_chapter": "第1卷第45章", "desc": "邺都繁华风月名楼，各方情报暗中交汇。"},
            {"id": "yd_zhenbao", "name": "珍宝阁", "layer": "city", "sprite": sp("bldg_prefecture_city"), "scale": 0.88, "u": 0.37, "v": 0.51, "first_chapter": "第1卷第46章", "desc": "售卖丹药、兵甲与奇物之商阁。"},
            {"id": "yd_wuguan", "name": "邺都武馆", "layer": "city", "sprite": sp("l2_dharma_hall"), "scale": 0.88, "u": 0.18, "v": 0.73, "first_chapter": "第1卷第45章", "desc": "邺都民间传授拳脚与基础刀剑之武馆。"},
            {"id": "yd_chenghuang", "name": "邺都城隍庙", "layer": "sect", "sprite": sp("l2_main_hall"), "scale": 0.88, "u": 0.61, "v": 0.73, "first_chapter": "第1卷第47章", "desc": "护佑周郡邺都香火之城隍古庙。"},
        ],
        "paths": [[[0.50, 0.82], [0.50, 0.42]], [[0.28, 0.48], [0.50, 0.42], [0.72, 0.52]]],
    }
    candidates["poi_sixiushan"] = {
        "id": "sect_sixiushan", "poi_id": "poi_sixiushan", "region_id": "zone_huanzhou_longxi",
        "title": "四秀山·浣花剑派全图",
        "subtitle": "原著高频剑道名门（230 次提及），清溪环峰、剑阁林立。",
        "image": "../assets/v6_bespoke/terrain/l2_sixiushan_ground.jpg",
        "scale_note": "四秀峰纵横 10 里 · 大晋名门剑派",
        "spawn_point": [0.17, 0.75], "exit_building_id": "sx_gate", "return_poi_id": "poi_sixiushan",
        "buildings": [
            {"id": "sx_gate", "name": "四秀山门", "layer": "city", "sprite": sp("l2_mountain_gate"), "scale": 0.94, "u": 0.17, "v": 0.75, "first_chapter": "第1卷第28章", "desc": "浣花剑派青石山门。"},
            {"id": "sx_hall", "name": "浣花剑堂", "layer": "sect", "sprite": sp("bldg_sword_pavilion"), "scale": 1.14, "u": 0.74, "v": 0.24, "first_chapter": "第1卷第29章", "desc": "剑派议事与传剑主殿。"},
            {"id": "sx_court", "name": "问剑演武坪", "layer": "sect", "sprite": sp("l2_dharma_hall"), "scale": 0.96, "u": 0.27, "v": 0.65, "first_chapter": "第1卷第30章", "desc": "弟子切磋浣花剑法之石坪。"},
            {"id": "sx_sutra", "name": "浣花藏剑阁", "layer": "sect", "sprite": sp("l2_sutra_pavilion"), "scale": 0.96, "u": 0.84, "v": 0.58, "first_chapter": "第1卷第32章", "desc": "收藏剑谱与历代名剑之高阁。"},
            {"id": "sx_waterfall", "name": "清溪飞瀑亭", "layer": "sect", "sprite": sp("prop_stone_bridge"), "scale": 0.88, "u": 0.51, "v": 0.49, "first_chapter": "第1卷第31章", "desc": "临溪悟剑的清幽石亭。"},
            {"id": "sx_master", "name": "掌门别院", "layer": "clan", "sprite": sp("bldg_clan_manor"), "scale": 0.94, "u": 0.29, "v": 0.30, "first_chapter": "第1卷第33章", "desc": "派主清修居所。"},
            {"id": "sx_cave", "name": "后山剑冢密洞", "layer": "ruin", "sprite": sp("l2_secret_cave"), "scale": 0.94, "u": 0.23, "v": 0.16, "first_chapter": "第2卷第40章", "desc": "前代剑修闭关遗迹。"},
            {"id": "sx_stele", "name": "历代祖师剑碑", "layer": "ruin", "sprite": sp("l2_pagoda_forest"), "scale": 0.88, "u": 0.78, "v": 0.77, "first_chapter": "第1卷第31章", "desc": "镌刻剑意之石碑群。"},
            {"id": "sx_zushi", "name": "浣花祖师堂", "layer": "sect", "sprite": sp("l2_main_hall"), "scale": 0.90, "u": 0.62, "v": 0.28, "first_chapter": "第1卷第32章", "desc": "供奉浣花剑派历代祖师之宗堂。"},
        ],
        "paths": [[[0.32, 0.82], [0.34, 0.60], [0.52, 0.44], [0.52, 0.18]], [[0.52, 0.44], [0.72, 0.36]], [[0.52, 0.44], [0.66, 0.68]]],
    }
    candidates["poi_guangling"] = {
        "id": "city_guangling", "poi_id": "poi_guangling", "region_id": "zone_jiangdong",
        "title": "江东·广陵城与王氏祖宅全图",
        "subtitle": "十四世家江东王氏本宅与长江名港。",
        "image": "../assets/v6_bespoke/terrain/l2_guangling_ground.jpg",
        "scale_note": "内城东西约 20 里 · 江东世家核心",
        "spawn_point": [0.50, 0.75], "exit_building_id": "gl_gate", "return_poi_id": "poi_guangling",
        "buildings": [
            {"id": "gl_gate", "name": "广陵南门", "layer": "city", "sprite": sp("l2_mountain_gate"), "scale": 0.96, "u": 0.50, "v": 0.75, "first_chapter": "第3卷第12章", "desc": "大江北上广陵正门。"},
            {"id": "gl_wang", "name": "江东王氏宗祠祖宅", "layer": "clan", "sprite": sp("bldg_clan_manor"), "scale": 1.16, "u": 0.42, "v": 0.22, "first_chapter": "第3卷第14章", "desc": "顶尖世家王氏传承千年之大宅。"},
            {"id": "gl_court", "name": "王氏演武校场", "layer": "clan", "sprite": sp("l2_courtyard_quarters"), "scale": 0.96, "u": 0.36, "v": 0.30, "first_chapter": "第3卷第15章", "desc": "家族子弟演练枪法与军阵之校场。"},
            {"id": "gl_wharf", "name": "广陵画舫码头", "layer": "city", "sprite": sp("prop_river_boat"), "scale": 0.98, "u": 0.68, "v": 0.78, "first_chapter": "第3卷第13章", "desc": "烟花三月画舫云集的大江码头。"},
            {"id": "gl_academy", "name": "广陵江东书院", "layer": "sect", "sprite": sp("bldg_langya_lake"), "scale": 0.98, "u": 0.58, "v": 0.31, "first_chapter": "第3卷第16章", "desc": "江南士子雅集之所。"},
            {"id": "gl_market", "name": "南市丝绸坊", "layer": "city", "sprite": sp("bldg_water_city"), "scale": 0.94, "u": 0.50, "v": 0.58, "first_chapter": "第3卷第13章", "desc": "广陵商贾云集之南市。"},
            {"id": "gl_temple", "name": "广陵白马寺", "layer": "sect", "sprite": sp("bldg_shaolin_temple"), "scale": 0.92, "u": 0.81, "v": 0.52, "first_chapter": "第3卷第18章", "desc": "城北古刹。"},
            {"id": "gl_bridge", "name": "二十四桥石拱", "layer": "city", "sprite": sp("prop_stone_bridge"), "scale": 0.86, "u": 0.50, "v": 0.44, "first_chapter": "第3卷第13章", "desc": "横跨内城运河之名桥。"},
            {"id": "gl_taiping", "name": "太平楼", "layer": "city", "sprite": sp("l2_sutra_pavilion"), "scale": 0.90, "u": 0.34, "v": 0.58, "first_chapter": "第3卷第14章", "desc": "广陵名楼，士林雅集与江湖传闻散播之地。"},
            {"id": "gl_houfu", "name": "广陵侯府", "layer": "clan", "sprite": sp("bldg_clan_manor"), "scale": 0.94, "u": 0.66, "v": 0.56, "first_chapter": "第3卷第15章", "desc": "江东王氏广陵爵位府邸。"},
            {"id": "gl_jiangshang", "name": "江上楼", "layer": "city", "sprite": sp("l2_sutra_pavilion"), "scale": 0.88, "u": 0.78, "v": 0.66, "first_chapter": "第3卷第17章", "desc": "临江高楼，江东豪杰观潮宴饮之名所。"},
        ],
        "paths": [[[0.34, 0.82], [0.48, 0.38], [0.46, 0.18]], [[0.48, 0.38], [0.72, 0.34]], [[0.56, 0.68], [0.58, 0.52], [0.74, 0.68]]],
    }
    candidates["poi_yuhuang"] = {
        "id": "sect_yuhuang", "poi_id": "poi_yuhuang", "region_id": "zone_zhongzhou",
        "title": "中州·玉皇山玄天宗全图",
        "subtitle": "原著高频道门大派（104 次提及），云海玉阙、丹鼎仙坪齐备。",
        "image": "../assets/v6_bespoke/terrain/l2_yuhuang_ground.jpg",
        "scale_note": "主峰海拔百丈 · 道门上宗之一",
        "spawn_point": [0.50, 0.77], "exit_building_id": "yhs_gate", "return_poi_id": "poi_yuhuang",
        "buildings": [
            {"id": "yhs_gate", "name": "玉皇山门牌阙", "layer": "city", "sprite": sp("l2_mountain_gate"), "scale": 0.96, "u": 0.50, "v": 0.77, "first_chapter": "第2卷第42章", "desc": "云阶尽头的道门巍峨山门。"},
            {"id": "yhs_sanqing", "name": "玄天三清正殿", "layer": "sect", "sprite": sp("bldg_daoist_palace"), "scale": 1.16, "u": 0.50, "v": 0.44, "first_chapter": "第2卷第44章", "desc": "供奉三清祖师的宗门大殿。"},
            {"id": "yhs_sword", "name": "紫霄试剑台", "layer": "sect", "sprite": sp("bldg_sword_pavilion"), "scale": 0.98, "u": 0.31, "v": 0.45, "first_chapter": "第2卷第45章", "desc": "玄天宗演练道法飞剑之高台。"},
            {"id": "yhs_alchemy", "name": "玄丹仙阁", "layer": "sect", "sprite": sp("l2_main_hall"), "scale": 0.94, "u": 0.69, "v": 0.45, "first_chapter": "第2卷第46章", "desc": "炼制保命丹药与灵液之地。"},
            {"id": "yhs_sutra", "name": "玄天藏经楼", "layer": "sect", "sprite": sp("l2_sutra_pavilion"), "scale": 0.96, "u": 0.50, "v": 0.19, "first_chapter": "第2卷第47章", "desc": "秘藏道门上乘功法之楼阁。"},
            {"id": "yhs_garden", "name": "灵芝仙苑", "layer": "sect", "sprite": sp("l2_dharma_hall"), "scale": 0.92, "u": 0.45, "v": 0.65, "first_chapter": "第2卷第48章", "desc": "培育灵药仙草的云雾山谷。"},
            {"id": "yhs_cliff", "name": "后山禁崖玄洞", "layer": "ruin", "sprite": sp("l2_secret_cave"), "scale": 0.94, "u": 0.34, "v": 0.24, "first_chapter": "第3卷第62章", "desc": "历代祖师闭关飞升遗址。"},
            {"id": "yhs_stele", "name": "悟道碑林", "layer": "ruin", "sprite": sp("l2_pagoda_forest"), "scale": 0.88, "u": 0.55, "v": 0.65, "first_chapter": "第2卷第45章", "desc": "刻录玄天道经的青石碑林。"},
            {"id": "yhs_jiange", "name": "玄天剑阁", "layer": "sect", "sprite": sp("bldg_sword_pavilion"), "scale": 0.92, "u": 0.36, "v": 0.33, "first_chapter": "第2卷第46章", "desc": "玄天宗收存仙剑与御剑法门之阁楼。"},
            {"id": "yhs_danfang", "name": "玄天丹房", "layer": "sect", "sprite": sp("l2_courtyard_quarters"), "scale": 0.88, "u": 0.64, "v": 0.33, "first_chapter": "第2卷第47章", "desc": "炼制宗门灵丹与外丹药液之丹房。"},
        ],
        "paths": [[[0.48, 0.82], [0.50, 0.46], [0.50, 0.18]], [[0.24, 0.52], [0.50, 0.46], [0.74, 0.48]]],
    }
    candidates["poi_bomi"] = {
        "id": "city_bomi", "poi_id": "poi_bomi", "region_id": "zone_hanhai",
        "title": "西域·播密无忧谷全图",
        "subtitle": "死亡瀚海核心绿洲秘谷，五条赤岩峡谷环抱翡翠星回湖。",
        "image": "../assets/v6_bespoke/terrain/l2_bomi_ground.jpg",
        "scale_note": "环星回湖纵横 15 里 · 第4卷西域核心舞台",
        "spawn_point": [0.50, 0.84], "exit_building_id": "bm_array_gate", "return_poi_id": "poi_bomi",
        "buildings": [
            {"id": "bm_xinghui", "name": "星回湖（映月潭）", "layer": "sect", "sprite": sp("bldg_langya_lake"), "scale": 1.02, "u": 0.50, "v": 0.53, "first_chapter": "第4卷第20章", "desc": "无忧谷中心翡翠绿洲湖，月映星回之地。"},
            {"id": "bm_array_gate", "name": "反五行困神阵门", "layer": "ruin", "sprite": sp("bldg_frontier_pass"), "scale": 0.94, "u": 0.65, "v": 0.29, "first_chapter": "第4卷第24章", "desc": "守护无忧谷咽喉的古代奇阵关门。"},
            {"id": "bm_huangquan", "name": "黄泉阵眼", "layer": "ruin", "sprite": sp("l2_secret_cave"), "scale": 0.92, "u": 0.25, "v": 0.72, "first_chapter": "第4卷第28章", "desc": "牵引阴寒九幽死气的隐秘阵眼石室。"},
            {"id": "bm_wuyou_flower", "name": "无忧花谷", "layer": "sect", "sprite": sp("l2_courtyard_quarters"), "scale": 0.92, "u": 0.60, "v": 0.42, "first_chapter": "第4卷第21章", "desc": "盛产奇异灵药无忧花之幽静谷院。"},
            {"id": "bm_altar", "name": "播密祖灵祭坛", "layer": "sect", "sprite": sp("bldg_qishan_altar"), "scale": 0.94, "u": 0.74, "v": 0.56, "first_chapter": "第4卷第22章", "desc": "播密古国传承祭祀祖灵之高台。"},
            {"id": "bm_guoshi", "name": "国师石室", "layer": "ruin", "sprite": sp("l2_main_hall"), "scale": 0.90, "u": 0.34, "v": 0.30, "first_chapter": "第4卷第25章", "desc": "播密国师闭关推演天机之岩壁石殿。"},
            {"id": "bm_liusha", "name": "流沙仙迹出口", "layer": "city", "sprite": sp("l2_mountain_gate"), "scale": 0.92, "u": 0.80, "v": 0.79, "first_chapter": "第4卷第32章", "desc": "经峡谷通往瀚海深处流沙仙迹之秘口。"},
        ],
        "paths": [[[0.50, 0.24], [0.50, 0.53], [0.80, 0.79]], [[0.22, 0.68], [0.50, 0.53], [0.74, 0.56]]],
    }
    candidates["poi_yingcheng"] = {
        "id": "city_yingcheng", "poi_id": "poi_yingcheng", "region_id": "zone_jiangdong",
        "title": "江东·郢城慈安寺全图",
        "subtitle": "重城环水、佛道交汇，含慈安寺、兴云庄与卧心观。",
        "image": "../assets/v6_bespoke/terrain/l2_yingcheng_ground.jpg",
        "scale_note": "内城东西约 18 里 · 令狐涛潜伏地",
        "spawn_point": [0.49, 0.82], "exit_building_id": "yc_gate", "return_poi_id": "poi_yingcheng",
        "buildings": [
            {"id": "yc_gate", "name": "慈安寺山门", "layer": "city", "sprite": sp("l2_mountain_gate"), "scale": 0.94, "u": 0.42, "v": 0.36, "first_chapter": "第2卷第62章", "desc": "郢城名刹慈安寺正门牌坊。"},
            {"id": "yc_daxiong", "name": "大雄宝殿", "layer": "sect", "sprite": sp("bldg_shaolin_temple"), "scale": 1.06, "u": 0.30, "v": 0.27, "first_chapter": "第2卷第63章", "desc": "慈安寺金顶主殿，香火鼎盛却暗藏魔影。"},
            {"id": "yc_fangzhang", "name": "方丈禅堂（令狐涛）", "layer": "ruin", "sprite": sp("l2_dharma_hall"), "scale": 0.94, "u": 0.40, "v": 0.25, "first_chapter": "第2卷第65章", "desc": "六极真魔令狐涛潜伏掌控慈安寺之禅堂。"},
            {"id": "yc_zuodao", "name": "左道密议佛堂", "layer": "ruin", "sprite": sp("l2_secret_cave"), "scale": 0.90, "u": 0.50, "v": 0.52, "first_chapter": "第2卷第66章", "desc": "左道魔修暗中串联密议之偏僻佛堂。"},
            {"id": "yc_lake", "name": "火烧湖畔水榭", "layer": "clan", "sprite": sp("bldg_langya_lake"), "scale": 0.98, "u": 0.69, "v": 0.48, "first_chapter": "第2卷第64章", "desc": "兴云庄荷湖水榭，曾爆发激烈外景夜战。"},
            {"id": "yc_sutra", "name": "藏经阁", "layer": "sect", "sprite": sp("l2_sutra_pavilion"), "scale": 0.92, "u": 0.19, "v": 0.35, "first_chapter": "第2卷第63章", "desc": "慈安寺收录佛经与武学残卷之高阁。"},
            {"id": "yc_well", "name": "古井暗道", "layer": "ruin", "sprite": sp("l2_courtyard_quarters"), "scale": 0.88, "u": 0.76, "v": 0.23, "first_chapter": "第2卷第67章", "desc": "卧心观与城外相通之隐秘地下通道。"},
        ],
        "paths": [[[0.31, 0.26], [0.42, 0.34], [0.54, 0.50], [0.69, 0.48]], [[0.42, 0.34], [0.72, 0.22]]],
    }
    candidates["poi_peijing"] = {
        "id": "city_peijing", "poi_id": "poi_peijing", "region_id": "zone_beizhou",
        "title": "北周·陪京曹氏祖宅全图",
        "subtitle": "北周陪都重镇，地仙湖与冰极湖分列曹氏祖宅两侧。",
        "image": "../assets/v6_bespoke/terrain/l2_peijing_ground.jpg",
        "scale_note": "内城东西约 20 里 · 高览与韩广博弈舞台",
        "spawn_point": [0.30, 0.78], "exit_building_id": "pj_gate", "return_poi_id": "poi_peijing",
        "buildings": [
            {"id": "pj_gate", "name": "朱雀正门", "layer": "city", "sprite": sp("l2_mountain_gate"), "scale": 0.98, "u": 0.30, "v": 0.78, "first_chapter": "第5卷第28章", "desc": "陪京南向宏伟朱雀正门。"},
            {"id": "pj_west_gate", "name": "西侧门", "layer": "city", "sprite": sp("bldg_frontier_pass"), "scale": 0.90, "u": 0.18, "v": 0.36, "first_chapter": "第5卷第30章", "desc": "通往北境关防与西郊山野之侧门。"},
            {"id": "pj_hall", "name": "议事主厅（高览/韩广）", "layer": "clan", "sprite": sp("bldg_clan_manor"), "scale": 1.06, "u": 0.54, "v": 0.50, "first_chapter": "第5卷第32章", "desc": "曹氏祖宅核心大厅，见证高览与韩广暗潮交锋。"},
            {"id": "pj_array", "name": "禁地大阵阵眼", "layer": "ruin", "sprite": sp("bldg_qishan_altar"), "scale": 0.92, "u": 0.62, "v": 0.25, "first_chapter": "第5卷第34章", "desc": "皇室行宫与地仙湖间守护秘密之大阵枢机。"},
            {"id": "pj_ice_vault", "name": "万载寒冰密室大门", "layer": "ruin", "sprite": sp("l2_secret_cave"), "scale": 0.92, "u": 0.89, "v": 0.35, "first_chapter": "第5卷第35章", "desc": "冰极湖畔寒气逼人的古墓密室入口。"},
            {"id": "pj_icefire", "name": "冰火谷阵台", "layer": "sect", "sprite": sp("bldg_langya_lake"), "scale": 0.92, "u": 0.29, "v": 0.37, "first_chapter": "第5卷第31章", "desc": "地仙湖心水榭与冰火对冲阵台。"},
            {"id": "pj_courtyard", "name": "宗师值守偏院", "layer": "clan", "sprite": sp("l2_courtyard_quarters"), "scale": 0.90, "u": 0.69, "v": 0.60, "first_chapter": "第5卷第29章", "desc": "曹氏宗师供奉驻守护卫之院落。"},
        ],
        "paths": [[[0.30, 0.78], [0.54, 0.50], [0.62, 0.25]], [[0.31, 0.42], [0.54, 0.50], [0.80, 0.38]]],
    }
    candidates["poi_longtai"] = {
        "id": "ruin_longtai", "poi_id": "poi_longtai", "region_id": "zone_donghai",
        "title": "东海·龙台古墓界入口全图",
        "subtitle": "濒海悬崖上的太古祭台群与青铜墓门，直通古墓界。",
        "image": "../assets/v6_bespoke/terrain/l2_longtai_ground.jpg",
        "scale_note": "九层石阶临海而建 · 阴火寒湖环龙骨沟",
        "spawn_point": [0.30, 0.84], "exit_building_id": "lt_sect_gate", "return_poi_id": "poi_longtai",
        "buildings": [
            {"id": "lt_gate", "name": "古墓界残破大阵门", "layer": "ruin", "sprite": sp("l2_mountain_gate"), "scale": 1.04, "u": 0.67, "v": 0.25, "first_chapter": "第4卷第168章", "desc": "耸立于岩壁尽头的青铜巨门，通往诸天古墓界。"},
            {"id": "lt_coffin", "name": "阴曹府君青铜棺柩", "layer": "ruin", "sprite": sp("l2_secret_cave"), "scale": 0.92, "u": 0.48, "v": 0.56, "first_chapter": "第4卷第172章", "desc": "阴火寒湖旁封印上古阴神遗物的青铜古棺。"},
            {"id": "lt_xinsheng", "name": "心圣遗蜕葬台", "layer": "sect", "sprite": sp("bldg_qishan_altar"), "scale": 0.94, "u": 0.35, "v": 0.63, "first_chapter": "第4卷第175章", "desc": "临海石台上的古老圣贤遗蜕葬地。"},
            {"id": "lt_dragon_pit", "name": "北极真龙骸骨坑", "layer": "ruin", "sprite": sp("l2_pagoda_forest"), "scale": 0.96, "u": 0.42, "v": 0.29, "first_chapter": "第4卷第170章", "desc": "深陷石沟的太古真龙巨骨遗骸。"},
            {"id": "lt_bone_altar", "name": "黄泉白骨祭坛", "layer": "ruin", "sprite": sp("bldg_qishan_altar"), "scale": 0.90, "u": 0.78, "v": 0.33, "first_chapter": "第4卷第171章", "desc": "环绕青铜墓门的古老黄泉献祭台。"},
            {"id": "lt_god_tomb", "name": "先天神尸墓冢", "layer": "ruin", "sprite": sp("l2_main_hall"), "scale": 0.90, "u": 0.31, "v": 0.21, "first_chapter": "第4卷第174章", "desc": "山脊之上封存太古神灵遗躯之荒冢。"},
            {"id": "lt_sect_gate", "name": "生死无常宗山门", "layer": "sect", "sprite": sp("l2_sutra_pavilion"), "scale": 0.90, "u": 0.16, "v": 0.35, "first_chapter": "第4卷第166章", "desc": "看守龙台外海渡口与险崖之宗门山门。"},
        ],
        "paths": [[[0.14, 0.48], [0.35, 0.63], [0.49, 0.47], [0.67, 0.25]], [[0.42, 0.29], [0.67, 0.25], [0.78, 0.33]]],
    }
    candidates["poi_haiyan"] = {
        "id": "ruin_haiyan", "poi_id": "poi_haiyan", "region_id": "zone_donghai",
        "title": "东海·海眼妖皇殿全图",
        "subtitle": "万顷漩涡中心的太古妖族圣殿，镇压东海海眼与小乾洞。",
        "image": "../assets/v6_bespoke/terrain/l2_haiyan_ground.jpg",
        "scale_note": "东海无尽海眼 · 妖皇与青帝因果所在",
        "spawn_point": [0.50, 0.78], "exit_building_id": "hy_gate", "return_poi_id": "poi_haiyan",
        "buildings": [
            {"id": "hy_gate", "name": "妖皇殿正门", "layer": "sect", "sprite": sp("l2_mountain_gate"), "scale": 0.98, "u": 0.39, "v": 0.56, "first_chapter": "第4卷第210章", "desc": "穿越海眼狂澜后登临礁台之正门巨阙。"},
            {"id": "hy_sanqing", "name": "三清迎宾殿", "layer": "sect", "sprite": sp("bldg_daoist_palace"), "scale": 0.96, "u": 0.22, "v": 0.75, "first_chapter": "第4卷第213章", "desc": "太古妖庭接待贵客与道门三清因果偏殿。"},
            {"id": "hy_chuiyizi", "name": "垂翼子秘道偏殿", "layer": "ruin", "sprite": sp("l2_dharma_hall"), "scale": 0.90, "u": 0.62, "v": 0.49, "first_chapter": "第4卷第215章", "desc": "暗藏隐秘逃生水道与妖族阵纹之偏殿。"},
            {"id": "hy_treasury", "name": "妖神宝库阁", "layer": "ruin", "sprite": sp("l2_sutra_pavilion"), "scale": 0.94, "u": 0.73, "v": 0.38, "first_chapter": "第4卷第218章", "desc": "收藏上古妖族奇珍与神兵残片之宝阁。"},
            {"id": "hy_xiaoqian", "name": "小乾洞偏门", "layer": "ruin", "sprite": sp("l2_secret_cave"), "scale": 0.94, "u": 0.22, "v": 0.33, "first_chapter": "第4卷第220章", "desc": "海礁溶洞入口，直通神秘小乾洞秘境。"},
            {"id": "hy_core", "name": "妖皇意志核心殿", "layer": "sect", "sprite": sp("l2_main_hall"), "scale": 1.12, "u": 0.58, "v": 0.30, "first_chapter": "第4卷第222章", "desc": "海眼漩涡正中，镇压太古妖皇不灭意志之核心神殿。"},
            {"id": "hy_teleport", "name": "海眼传送阵台", "layer": "ruin", "sprite": sp("bldg_qishan_altar"), "scale": 0.92, "u": 0.83, "v": 0.68, "first_chapter": "第4卷第224章", "desc": "联通东海深处与域外星海之古老传送石台。"},
        ],
        "paths": [[[0.50, 0.74], [0.50, 0.34], [0.50, 0.16]], [[0.32, 0.56], [0.50, 0.34], [0.68, 0.56]], [[0.22, 0.36], [0.50, 0.34], [0.74, 0.36]]],
    }
    candidates["poi_yicheng"] = {
        "id": "city_yicheng", "poi_id": "poi_yicheng", "region_id": "zone_huanzhou_longxi",
        "title": "邑城（商水）全图",
        "subtitle": "孟奇（苏孟）俗家故乡小城，重院深巷、商水渡口。",
        "image": "../assets/v6_bespoke/terrain/l2_yicheng_ground.jpg",
        "scale_note": "主角故乡情感锚点 · 城门—主街—苏氏深院纵轴",
        "spawn_point": [0.39, 0.78], "exit_building_id": "yc_gate", "return_poi_id": "poi_yicheng",
        "buildings": [
            {"id": "yc_gate", "name": "邑城南门", "layer": "city", "sprite": sp("l2_mountain_gate"), "scale": 0.92, "u": 0.39, "v": 0.72, "first_chapter": "第2卷第4章", "desc": "商水畔邑城正门，连通城外渡口与城内石板主街。"},
            {"id": "yc_wharf", "name": "商水渡口市集", "layer": "city", "sprite": sp("prop_stone_bridge"), "scale": 0.88, "u": 0.68, "v": 0.84, "first_chapter": "第2卷第5章", "desc": "商水河畔舟楫往来之市集码头。"},
            {"id": "yc_huayue", "name": "花月楼", "layer": "city", "sprite": sp("l2_sutra_pavilion"), "scale": 0.94, "u": 0.74, "v": 0.44, "first_chapter": "第2卷第18章", "desc": "邑城最繁华的多层酒楼，江湖消息与豪客云集之所。"},
            {"id": "yc_keyuan", "name": "客院（孟奇旧居）", "layer": "clan", "sprite": sp("l2_courtyard_quarters"), "scale": 0.88, "u": 0.14, "v": 0.54, "first_chapter": "第2卷第8章", "desc": "孟奇归乡定居、接待同道友人之幽静独立小院。"},
            {"id": "yc_sushi", "name": "苏氏深院", "layer": "clan", "sprite": sp("l2_main_hall"), "scale": 1.00, "u": 0.29, "v": 0.34, "first_chapter": "第2卷第6章", "desc": "苏孟俗家一重重宅院，庭院深深、松柳相映。"},
            {"id": "yc_alley", "name": "城中小巷", "layer": "city", "sprite": sp("l2_dharma_hall"), "scale": 0.84, "u": 0.54, "v": 0.59, "first_chapter": "第2卷第12章", "desc": "穿插于院墙夹道间的窄巷，唐忍等人曾在此折转遁行。"},
            {"id": "yc_north_yard", "name": "北侧庄院", "layer": "clan", "sprite": sp("l2_imperial_yamen"), "scale": 0.86, "u": 0.48, "v": 0.14, "first_chapter": "第2卷第9章", "desc": "由族中长辈与师叔分管的外院庄宅。"},
        ],
        "paths": [[[0.39, 0.72], [0.54, 0.59], [0.74, 0.44]], [[0.39, 0.72], [0.14, 0.54], [0.29, 0.34], [0.48, 0.14]], [[0.39, 0.72], [0.68, 0.84]]],
    }
    candidates["poi_huamei"] = {
        "id": "sect_huamei", "poi_id": "poi_huamei", "region_id": "zone_beizhou",
        "title": "北周·画眉山庄全图",
        "subtitle": "北周名门剑派庄院，青翠环抱、演武有序。",
        "image": "../assets/v6_bespoke/terrain/l2_huamei_ground.jpg",
        "scale_note": "北周剑道名庄 · 庄门—正厅—演武坪格局",
        "spawn_point": [0.36, 0.82], "exit_building_id": "hm_gate", "return_poi_id": "poi_huamei",
        "buildings": [
            {"id": "hm_gate", "name": "画眉山庄庄门", "layer": "sect", "sprite": sp("l2_mountain_gate"), "scale": 0.92, "u": 0.36, "v": 0.74, "first_chapter": "第2卷第62章", "desc": "画眉山庄石阶正门，迎客入院。"},
            {"id": "hm_main", "name": "画眉正厅", "layer": "sect", "sprite": sp("l2_main_hall"), "scale": 1.04, "u": 0.56, "v": 0.33, "first_chapter": "第2卷第63章", "desc": "山庄议事与接待江湖俊杰之主殿。"},
            {"id": "hm_sword_yard", "name": "演武剑坪", "layer": "sect", "sprite": sp("l2_dharma_hall"), "scale": 0.94, "u": 0.79, "v": 0.52, "first_chapter": "第2卷第64章", "desc": "弟子日常练剑与比武切磋之开阔石坪。"},
            {"id": "hm_guest", "name": "西厢待客院", "layer": "clan", "sprite": sp("l2_courtyard_quarters"), "scale": 0.88, "u": 0.20, "v": 0.46, "first_chapter": "第2卷第65章", "desc": "松竹掩映之客房院落。"},
            {"id": "hm_pavilion", "name": "后山观景亭", "layer": "sect", "sprite": sp("l2_sutra_pavilion"), "scale": 0.86, "u": 0.56, "v": 0.18, "first_chapter": "第2卷第66章", "desc": "庄后山腰歇脚远眺之亭台。"},
            {"id": "hm_back_trail", "name": "后山竹径阁", "layer": "ruin", "sprite": sp("l2_secret_cave"), "scale": 0.84, "u": 0.39, "v": 0.05, "first_chapter": "第4卷第32章", "desc": "穿过竹林山道直通山巅的静修小阁。"},
        ],
        "paths": [[[0.36, 0.74], [0.56, 0.33], [0.56, 0.18], [0.39, 0.05]], [[0.36, 0.74], [0.79, 0.52]], [[0.36, 0.74], [0.20, 0.46]]],
    }
    candidates["poi_zhenwu"] = {
        "id": "sect_zhenwu", "poi_id": "poi_zhenwu", "region_id": "zone_huanzhou_longxi",
        "title": "华洲南·真武派全图",
        "subtitle": "道门正宗剑派山门，张远山与符真真师门所在。",
        "image": "../assets/v6_bespoke/terrain/l2_zhenwu_ground.jpg",
        "scale_note": "山门牌坊—登天云梯—真武大殿—太极崖台",
        "spawn_point": [0.47, 0.88], "exit_building_id": "zw_gate", "return_poi_id": "poi_zhenwu",
        "buildings": [
            {"id": "zw_gate", "name": "真武山门牌坊", "layer": "sect", "sprite": sp("l2_mountain_gate"), "scale": 0.94, "u": 0.47, "v": 0.80, "first_chapter": "第1卷第45章", "desc": "青石双狮守卫之真武山门牌坊。"},
            {"id": "zw_steps", "name": "登天石阶", "layer": "sect", "sprite": sp("prop_stone_bridge"), "scale": 0.86, "u": 0.50, "v": 0.56, "first_chapter": "第2卷第40章", "desc": "穿行云瀑松崖之登山石梯与重重山门。"},
            {"id": "zw_main", "name": "真武大殿", "layer": "sect", "sprite": sp("bldg_daoist_palace"), "scale": 1.08, "u": 0.57, "v": 0.28, "first_chapter": "第3卷第18章", "desc": "供奉真武大帝法像之正宗主殿。"},
            {"id": "zw_sword_pav", "name": "真武藏剑阁", "layer": "sect", "sprite": sp("l2_sutra_pavilion"), "scale": 0.94, "u": 0.84, "v": 0.21, "first_chapter": "第4卷第10章", "desc": "收藏真武七截剑等道门传承典籍之高阁。"},
            {"id": "zw_cliff_arena", "name": "悬崖太极演武台", "layer": "sect", "sprite": sp("l2_dharma_hall"), "scale": 0.92, "u": 0.20, "v": 0.37, "first_chapter": "第3卷第22章", "desc": "挑出云海的太极石坪，弟子演练剑阵之所。"},
            {"id": "zw_east_yard", "name": "掌教与弟子道院", "layer": "clan", "sprite": sp("l2_courtyard_quarters"), "scale": 0.88, "u": 0.83, "v": 0.53, "first_chapter": "第2卷第42章", "desc": "张远山、符真真等门人清修居所。"},
            {"id": "zw_west_yard", "name": "真武西院", "layer": "clan", "sprite": sp("l2_courtyard_quarters"), "scale": 0.84, "u": 0.14, "v": 0.73, "first_chapter": "第2卷第41章", "desc": "山下接引来客之清幽偏院。"},
            {"id": "zw_zhangshi", "name": "张氏府", "layer": "clan", "sprite": sp("l2_imperial_yamen"), "scale": 0.84, "u": 0.30, "v": 0.72, "first_chapter": "第3卷第12章", "desc": "真武一带世家张氏宅第，六扇门总捕头一线亦有关联。"},
        ],
        "paths": [[[0.47, 0.80], [0.50, 0.56], [0.57, 0.28], [0.84, 0.21]], [[0.57, 0.28], [0.20, 0.37]], [[0.50, 0.56], [0.83, 0.53]], [[0.47, 0.80], [0.14, 0.73]]],
    }
    candidates["poi_donghai_jianzhuang"] = {
        "id": "sect_donghai_jianzhuang", "poi_id": "poi_donghai_jianzhuang", "region_id": "zone_east_sea",
        "title": "东海剑庄（何家）全图",
        "subtitle": "东海何氏岛上剑庄，万剑齐鸣、怒涛拍崖。",
        "image": "../assets/v6_bespoke/terrain/l2_donghai_jianzhuang_ground.jpg",
        "scale_note": "东海何氏世家 · 海港—何氏正殿—万剑院",
        "spawn_point": [0.46, 0.90], "exit_building_id": "dh_pier", "return_poi_id": "poi_donghai_jianzhuang",
        "buildings": [
            {"id": "dh_pier", "name": "海滨石码头", "layer": "city", "sprite": sp("prop_stone_bridge"), "scale": 0.90, "u": 0.46, "v": 0.85, "first_chapter": "第4卷第145章", "desc": "东海舟船登岸入庄之长石栈桥。"},
            {"id": "dh_gate", "name": "剑庄正门", "layer": "sect", "sprite": sp("l2_mountain_gate"), "scale": 0.92, "u": 0.57, "v": 0.67, "first_chapter": "第4卷第146章", "desc": "依海岩而筑的东海剑庄威严门楼。"},
            {"id": "dh_main", "name": "何氏正殿", "layer": "sect", "sprite": sp("l2_main_hall"), "scale": 1.06, "u": 0.59, "v": 0.28, "first_chapter": "第4卷第148章", "desc": "何暮等东海剑庄高层议事正殿。"},
            {"id": "dh_wanjian", "name": "万剑院", "layer": "sect", "sprite": sp("l2_dharma_hall"), "scale": 0.94, "u": 0.77, "v": 0.52, "first_chapter": "第4卷第150章", "desc": "剑架林立、门人观摩剑意的标志性大院。"},
            {"id": "dh_young_master", "name": "少庄主别院", "layer": "clan", "sprite": sp("l2_courtyard_quarters"), "scale": 0.88, "u": 0.19, "v": 0.53, "first_chapter": "第4卷第147章", "desc": "何九起居与待客之松竹海景别院。"},
            {"id": "dh_test_terrace", "name": "临海试剑崖台", "layer": "ruin", "sprite": sp("bldg_qishan_altar"), "scale": 0.90, "u": 0.38, "v": 0.15, "first_chapter": "第4卷第152章", "desc": "孤悬碧波之上的观涛试剑高台。"},
        ],
        "paths": [[[0.46, 0.85], [0.57, 0.67], [0.59, 0.28], [0.38, 0.15]], [[0.57, 0.67], [0.77, 0.52], [0.59, 0.28]], [[0.57, 0.67], [0.19, 0.53]]],
    }
    candidates["poi_pingjin"] = {
        "id": "city_pingjin", "poi_id": "poi_pingjin", "region_id": "zone_zhongzhou",
        "title": "中州·平津（崔氏）全图",
        "subtitle": "大晋高门平津崔氏所在重城，侯府巍峨。",
        "image": "../assets/v6_bespoke/terrain/l2_pingjin_ground.jpg",
        "scale_note": "十四世家之一 · 平津侯府与荷池别苑",
        "spawn_point": [0.50, 0.84], "exit_building_id": "pj_gate", "return_poi_id": "poi_pingjin",
        "buildings": [
            {"id": "pj_gate", "name": "平津南门", "layer": "city", "sprite": sp("l2_mountain_gate"), "scale": 0.94, "u": 0.50, "v": 0.76, "first_chapter": "第3卷第46章", "desc": "平津重城南门，车马通衢。"},
            {"id": "pj_street", "name": "中轴长街", "layer": "city", "sprite": sp("l2_sutra_pavilion"), "scale": 0.86, "u": 0.50, "v": 0.52, "first_chapter": "第3卷第47章", "desc": "贯通南北两门的繁华市井主街。"},
            {"id": "pj_marquis", "name": "平津侯府", "layer": "clan", "sprite": sp("l2_imperial_yamen"), "scale": 1.06, "u": 0.28, "v": 0.35, "first_chapter": "第3卷第48章", "desc": "平津崔氏（崔栩、崔清河）核心宅第与议事厅堂。"},
            {"id": "pj_cui_villa", "name": "崔氏荷池别苑", "layer": "clan", "sprite": sp("l2_courtyard_quarters"), "scale": 0.92, "u": 0.77, "v": 0.42, "first_chapter": "第3卷第50章", "desc": "崔氏接待贵客的临水园林别苑。"},
            {"id": "pj_yizhuang", "name": "城外义庄", "layer": "ruin", "sprite": sp("l2_secret_cave"), "scale": 0.86, "u": 0.83, "v": 0.18, "first_chapter": "第3卷第52章", "desc": "城郭东北松林间的郊外义庄，曾卷入诡案调查。"},
            {"id": "pj_north_gate", "name": "平津北门", "layer": "city", "sprite": sp("l2_mountain_gate"), "scale": 0.88, "u": 0.50, "v": 0.24, "first_chapter": "第3卷第54章", "desc": "北向出城官道关隘。"},
        ],
        "paths": [[[0.50, 0.76], [0.50, 0.52], [0.50, 0.24]], [[0.50, 0.52], [0.28, 0.35]], [[0.50, 0.52], [0.77, 0.42], [0.83, 0.18]]],
    }
    candidates["poi_chunyang"] = {
        "id": "sect_chunyang", "poi_id": "poi_chunyang", "region_id": "zone_beizhou",
        "title": "北周·纯阳宗全图",
        "subtitle": "北周道门清修大派，云海苍松、观云试剑。",
        "image": "../assets/v6_bespoke/terrain/l2_chunyang_ground.jpg",
        "scale_note": "山门—纯阳大殿—冲和居—观云剑台",
        "spawn_point": [0.40, 0.88], "exit_building_id": "cy_gate", "return_poi_id": "poi_chunyang",
        "buildings": [
            {"id": "cy_gate", "name": "纯阳山门", "layer": "sect", "sprite": sp("l2_mountain_gate"), "scale": 0.92, "u": 0.40, "v": 0.81, "first_chapter": "第5卷第18章", "desc": "苍松掩映的纯阳宗石牌山门。"},
            {"id": "cy_main", "name": "纯阳大殿", "layer": "sect", "sprite": sp("bldg_daoist_palace"), "scale": 1.06, "u": 0.46, "v": 0.37, "first_chapter": "第5卷第19章", "desc": "青瓦金脊之纯阳主殿，宗门大典与传法核心。"},
            {"id": "cy_chonghe", "name": "冲和居", "layer": "clan", "sprite": sp("l2_courtyard_quarters"), "scale": 0.88, "u": 0.12, "v": 0.48, "first_chapter": "第5卷第20章", "desc": "翠竹环绕的高道清修小院。"},
            {"id": "cy_meditate", "name": "东崖静修院", "layer": "clan", "sprite": sp("l2_courtyard_quarters"), "scale": 0.86, "u": 0.85, "v": 0.66, "first_chapter": "第5卷第21章", "desc": "清幽孤寂的闭关静修院落。"},
            {"id": "cy_terrace", "name": "观云剑台", "layer": "sect", "sprite": sp("bldg_qishan_altar"), "scale": 0.90, "u": 0.71, "v": 0.26, "first_chapter": "第5卷第22章", "desc": "高耸云端之绝壁石台，俯瞰千里云海。"},
        ],
        "paths": [[[0.40, 0.81], [0.46, 0.37], [0.71, 0.26]], [[0.46, 0.37], [0.12, 0.48]], [[0.46, 0.37], [0.85, 0.66]]],
    }
    candidates["poi_luyang"] = {
        "id": "city_luyang", "poi_id": "poi_luyang", "region_id": "zone_south_wildlands",
        "title": "南州·庐阳全图",
        "subtitle": "烟波湖畔的南州重城，无忧楼与古典园林相映。",
        "image": "../assets/v6_bespoke/terrain/l2_luyang_ground.jpg",
        "scale_note": "南州门户名城 · 府衙—园林—无忧楼",
        "spawn_point": [0.29, 0.86], "exit_building_id": "lyg_gate", "return_poi_id": "poi_luyang",
        "buildings": [
            {"id": "lyg_gate", "name": "庐阳南城门", "layer": "city", "sprite": sp("l2_mountain_gate"), "scale": 0.92, "u": 0.29, "v": 0.79, "first_chapter": "第3卷第82章", "desc": "庐阳南门城楼，通往市井长街。"},
            {"id": "lyg_yamen", "name": "南州府衙", "layer": "city", "sprite": sp("l2_imperial_yamen"), "scale": 1.00, "u": 0.22, "v": 0.46, "first_chapter": "第3卷第83章", "desc": "庐阳政事与州府公廨中枢。"},
            {"id": "lyg_wuyou", "name": "无忧楼", "layer": "city", "sprite": sp("l2_sutra_pavilion"), "scale": 1.00, "u": 0.78, "v": 0.40, "first_chapter": "第3卷第84章", "desc": "临湖而立的多层木塔酒楼，原文反复提及之庐阳地标。"},
            {"id": "lyg_garden", "name": "湖畔古典园林", "layer": "clan", "sprite": sp("l2_courtyard_quarters"), "scale": 0.90, "u": 0.48, "v": 0.30, "first_chapter": "第3卷第85章", "desc": "曲桥水榭点缀的宋式山水园林。"},
            {"id": "lyg_pier", "name": "湖港码头", "layer": "city", "sprite": sp("prop_stone_bridge"), "scale": 0.88, "u": 0.78, "v": 0.72, "first_chapter": "第3卷第86章", "desc": "千帆停泊的湖岸木质码头。"},
        ],
        "paths": [[[0.29, 0.79], [0.22, 0.46], [0.48, 0.30], [0.78, 0.40]], [[0.29, 0.79], [0.78, 0.72], [0.78, 0.40]]],
    }
    candidates["poi_wenan"] = {
        "id": "city_wenan", "poi_id": "poi_wenan", "region_id": "zone_jiangdong",
        "title": "文安（天命观）全图",
        "subtitle": "江东水乡渡镇与松山天命观。",
        "image": "../assets/v6_bespoke/terrain/l2_wenan_ground.jpg",
        "scale_note": "早期江湖落点 · 渡口—沈家—天命观",
        "spawn_point": [0.36, 0.86], "exit_building_id": "wa_wharf", "return_poi_id": "poi_wenan",
        "buildings": [
            {"id": "wa_wharf", "name": "江畔渡口码头", "layer": "city", "sprite": sp("prop_stone_bridge"), "scale": 0.90, "u": 0.36, "v": 0.79, "first_chapter": "第2卷第26章", "desc": "文安临江热闹渡口与舟船市肆。"},
            {"id": "wa_street", "name": "寒风长街", "layer": "city", "sprite": sp("l2_sutra_pavilion"), "scale": 0.86, "u": 0.52, "v": 0.59, "first_chapter": "第2卷第27章", "desc": "连接码头与北坡山道的镇中石板街。"},
            {"id": "wa_shen", "name": "沈家宅院", "layer": "clan", "sprite": sp("l2_courtyard_quarters"), "scale": 0.94, "u": 0.23, "v": 0.43, "first_chapter": "第2卷第28章", "desc": "文安大户沈家园林宅第。"},
            {"id": "wa_gate", "name": "天命观山门", "layer": "sect", "sprite": sp("l2_mountain_gate"), "scale": 0.88, "u": 0.72, "v": 0.33, "first_chapter": "第2卷第29章", "desc": "掩映于青松云雾间的天命观牌坊入口。"},
            {"id": "wa_temple", "name": "天命观正殿", "layer": "sect", "sprite": sp("bldg_daoist_palace"), "scale": 0.98, "u": 0.80, "v": 0.20, "first_chapter": "第2卷第30章", "desc": "虽不大却藏有因果秘辛的道观主殿。"},
            {"id": "wa_pagoda", "name": "松林古塔", "layer": "ruin", "sprite": sp("l2_pagoda_forest"), "scale": 0.84, "u": 0.91, "v": 0.13, "first_chapter": "第2卷第31章", "desc": "后山耸立的古老八角塔楼。"},
        ],
        "paths": [[[0.36, 0.79], [0.52, 0.59], [0.72, 0.33], [0.80, 0.20], [0.91, 0.13]], [[0.52, 0.59], [0.23, 0.43]]],
    }
    candidates["poi_changchuan"] = {
        "id": "city_changchuan", "poi_id": "poi_changchuan", "region_id": "zone_jiangdong",
        "title": "长川（烟霞楼）全图",
        "subtitle": "江州水乡运河小镇，烟霞楼临桥而立。",
        "image": "../assets/v6_bespoke/terrain/l2_changchuan_ground.jpg",
        "scale_note": "江州运河名镇 · 长街—烟霞楼—东阳别府",
        "spawn_point": [0.41, 0.92], "exit_building_id": "cc_gate", "return_poi_id": "poi_changchuan",
        "buildings": [
            {"id": "cc_gate", "name": "长川南街口", "layer": "city", "sprite": sp("l2_mountain_gate"), "scale": 0.86, "u": 0.41, "v": 0.89, "first_chapter": "第2卷第33章", "desc": "入镇石坊与官道连接处。"},
            {"id": "cc_shrine", "name": "入城道旁神庙", "layer": "ruin", "sprite": sp("l2_dharma_hall"), "scale": 0.84, "u": 0.57, "v": 0.87, "first_chapter": "第2卷第34章", "desc": "古树荫蔽下的镇口小神庙。"},
            {"id": "cc_street", "name": "水乡长街", "layer": "city", "sprite": sp("l2_sutra_pavilion"), "scale": 0.86, "u": 0.24, "v": 0.70, "first_chapter": "第2卷第35章", "desc": "斜贯全镇、酒肆茶坊林立的石板长街。"},
            {"id": "cc_yanxia", "name": "烟霞楼", "layer": "city", "sprite": sp("l2_sutra_pavilion"), "scale": 1.02, "u": 0.56, "v": 0.35, "first_chapter": "第2卷第36章", "desc": "扼守中心石拱桥畔的五层木构名楼。"},
            {"id": "cc_dongyang", "name": "东阳别府", "layer": "clan", "sprite": sp("l2_courtyard_quarters"), "scale": 0.98, "u": 0.27, "v": 0.25, "first_chapter": "第2卷第37章", "desc": "临水围墙内的世家花园别府。"},
            {"id": "cc_zhong", "name": "钟太平居", "layer": "clan", "sprite": sp("l2_courtyard_quarters"), "scale": 0.88, "u": 0.88, "v": 0.71, "first_chapter": "第2卷第38章", "desc": "河对岸幽静朴素的小院居所。"},
        ],
        "paths": [[[0.41, 0.89], [0.24, 0.70], [0.56, 0.35]], [[0.56, 0.35], [0.27, 0.25]], [[0.56, 0.35], [0.88, 0.71]], [[0.41, 0.89], [0.57, 0.87]]],
    }
    for pid, im in candidates.items():
        if (ROOT / "web" / im["image"]).exists():
            out[pid] = im
    return out


def build_plan_for_l2(pid: str, im: dict) -> tuple:
    """Clean architectural masterplan (wards, walls, waterways, avenues) + 4-5 natural props."""
    city_like = pid in ("poi_shendu", "poi_changle", "poi_maoling", "poi_yedu", "poi_guangling", "poi_yuhai")
    water_like = pid in ("poi_maoling", "poi_langya", "poi_guangling", "poi_yuhai", "poi_changle")
    desert_like = pid in ("poi_jingangsi", "poi_yuhai")
    heaven_like = pid in ("poi_yuxugong", "poi_yuhuang", "poi_sw_xiyou_lingshan_daxiong")

    if city_like:
        wards = [
            {"name": "核心宫衙坊", "kind": "palace", "polygon": [[0.28, 0.26], [0.70, 0.26], [0.70, 0.56], [0.28, 0.56]], "label_uv": [0.49, 0.30]},
            {"name": "西市百工坊", "kind": "ward", "polygon": [[0.10, 0.32], [0.27, 0.32], [0.27, 0.78], [0.10, 0.78]], "label_uv": [0.18, 0.38]},
            {"name": "东市商贾坊", "kind": "ward", "polygon": [[0.71, 0.32], [0.90, 0.32], [0.90, 0.78], [0.71, 0.78]], "label_uv": [0.80, 0.38]},
            {"name": "南城坊市区", "kind": "ward", "polygon": [[0.28, 0.58], [0.70, 0.58], [0.70, 0.80], [0.28, 0.80]], "label_uv": [0.49, 0.68]},
        ]
        walls = [
            {"name": "外郭城垣", "closed": True, "pts": [[0.09, 0.12], [0.91, 0.12], [0.91, 0.84], [0.09, 0.84]]},
            {"name": "内城紫垣", "closed": True, "pts": [[0.27, 0.25], [0.71, 0.25], [0.71, 0.57], [0.27, 0.57]]},
        ]
        avenues = [
            {"name": "朱雀御街", "kind": "imperial", "pts": [[0.50, 0.86], [0.50, 0.14]], "label_uv": [0.50, 0.74]},
            {"name": "东西长街", "kind": "street", "pts": [[0.10, 0.57], [0.90, 0.57]], "label_uv": [0.38, 0.57]},
        ]
    else:
        wards = [
            {"name": "主殿中枢院", "kind": "temple", "polygon": [[0.32, 0.32], [0.68, 0.32], [0.68, 0.60], [0.32, 0.60]], "label_uv": [0.50, 0.35]},
            {"name": "前山演武坪", "kind": "ward", "polygon": [[0.22, 0.62], [0.78, 0.62], [0.78, 0.84], [0.22, 0.84]], "label_uv": [0.50, 0.74]},
            {"name": "后山禁地", "kind": "forbidden", "polygon": [[0.26, 0.10], [0.74, 0.10], [0.74, 0.30], [0.26, 0.30]], "label_uv": [0.50, 0.13]},
        ]
        walls = [
            {"name": "护山石墙", "closed": False, "pts": [[0.14, 0.78], [0.14, 0.28], [0.28, 0.12], [0.72, 0.12], [0.86, 0.28], [0.86, 0.78]]},
        ]
        avenues = [
            {"name": "登峰石阶", "kind": "stair", "pts": [[0.48, 0.86], [0.48, 0.52], [0.50, 0.16]], "label_uv": [0.48, 0.68]},
            {"name": "东西禅道", "kind": "street", "pts": [[0.18, 0.48], [0.82, 0.48]], "label_uv": [0.36, 0.48]},
        ]

    waterways = []
    if water_like:
        waterways.append({
            "name": "护城碧湖" if pid in ("poi_yuhai", "poi_langya") else "内城漕运河",
            "is_lake": pid in ("poi_yuhai", "poi_langya"),
            "pts": ([[0.36, 0.38], [0.66, 0.38], [0.74, 0.62], [0.58, 0.76], [0.34, 0.68]] if pid in ("poi_yuhai", "poi_langya")
                    else [[0.08, 0.64], [0.38, 0.60], [0.66, 0.64], [0.92, 0.58]]),
            "label_uv": [0.62, 0.64],
        })
    elif pid == "poi_shendu":
        waterways.append({"name": "金水洛河", "is_lake": False, "pts": [[0.08, 0.86], [0.34, 0.84], [0.64, 0.86], [0.92, 0.82]], "label_uv": [0.68, 0.86]})

    # Zero decorative filler props inside L2 interiors
    return {"wards": wards, "walls": walls, "waterways": waterways, "avenues": avenues}, []


def enrich_all_l2_masterplans(interiors: dict) -> dict:
    out = add_six_new_l2_interiors(interiors)
    for pid, im in out.items():
        im["props"] = []
        n_b = len(im["buildings"])
        base_sub = im.get("subtitle", "").split("，")[0]
        im["subtitle"] = f"{base_sub}，含 {n_b} 栋独立建筑。"
    return out
