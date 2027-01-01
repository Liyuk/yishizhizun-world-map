#!/usr/bin/env python3
"""Build 《一世之尊》 v4.8 (M1-M3 Complete: 3-Plane Coaxial World + WoW Star Sea + 5-Era State Machine + 8 L2 Interiors + 100+ Props + Game DB).

Reuses the validated v3.3 canon POIs & routes, remaps:
- Real-world POIs onto FULL-BLEED 6144x3456 (`plane: "real"`)
- Upper-realm POIs onto FULL-BLEED 6144x3456 (`plane: "heaven"`)
- Lower-realm POIs onto FULL-BLEED 6144x3456 (`plane: "underworld"`)
- All 16 small worlds + 4 hubs onto FULL-BLEED 6144x3456 (`plane: "cosmos"`)
- Adds 40 unique master sprites bindings, 100+ environmental props, 5-era overrides, 8 flagship L2 interiors,
  and integrates `data/game_db/factions.json` + `data/game_db/loot_and_manuals.json`.
"""
import json
import math
from pathlib import Path
from v5_masterplans import (
    biome_sprite_override,
    build_sw_props,
    build_v5_plane_props,
    enrich_all_l2_masterplans,
    sp as v5_sp,
)

ROOT = Path(__file__).resolve().parent.parent
V3_INDEX = ROOT / "data" / "v3_source_index.json"
V3_GRAPH = ROOT / "data" / "v3_source_graph.json"
FACTIONS_PATH = ROOT / "data" / "game_db" / "factions.json"
LOOT_PATH = ROOT / "data" / "game_db" / "loot_and_manuals.json"
OUT_INDEX = ROOT / "data" / "world_index.json"
OUT_GRAPH = ROOT / "data" / "game_world_graph.json"
OUT_WEB_DATA = ROOT / "web" / "data.js"
OUT_NAV = ROOT / "data" / "game_nav_export.json"

W = 6144
H = 3456
OLD_CX0, OLD_CY0, OLD_CW, OLD_CH = 992, 960, 4160, 2340
LI_PER_PX = 2.1

ERAS = [
    {"id": "era_1", "name": "晋周并立", "label": "初期 · 晋周并立", "desc": "大晋与北周南北对峙，少林居武道盟主，玉虚宫隐没。"},
    {"id": "era_2", "name": "正邪大战", "label": "中期 · 正邪大战", "desc": "草原南侵、藏剑楼毁、空闻涅槃、鱼海争夺如来神掌总纲。"},
    {"id": "era_3", "name": "大周一统", "label": "后期 · 大周一统", "desc": "大晋并入北周，孟奇重立昆仑玉虚宫，甘州北化渊海，封天台兴。"},
    {"id": "era_4", "name": "末劫九幽", "label": "末劫 · 佛国九幽", "desc": "大周迁都长门岛，三霄布诛仙剑阵，东海极南喷涌九幽魔气。"},
    {"id": "era_5", "name": "玉虚新纪", "label": "新纪元 · 玉虚诸天", "desc": "末日之舟启航开辟新纪元，玉虚宫统摄诸天，阴世地藏净土镇幽冥。"},
]

# Bind signature v4 master sprites onto iconic POIs!
SIGNATURE_SPRITES = {
    "poi_changle": "bldg_fengtiantai",
    "poi_shaolin": "bldg_liuli_pagoda",
    "poi_jingangsi": "bldg_zangshen_buddha",
    "poi_langya": "bldg_langya_lake",
    "poi_sanxiaodao": "bldg_sanxiao_array",
    "poi_h_jianmu": "bldg_jianmu_pillar",
    "poi_sw_fengshen_xiyou_qishan": "bldg_qishan_altar",
    "poi_haiyan": "bldg_fusang_tree",
    "poi_motu": "prop_jiuyou_rift",
    "poi_ganzhou": "prop_jiuyou_rift",
    "poi_jin_aodao": "prop_jiuyou_rift",
}

# Dynamic 5-era state overrides (normal / damaged / sealed)
ERA_OVERRIDES = {
    "poi_cangjian": {"era_2": "damaged", "era_3": "damaged", "era_4": "damaged", "era_5": "sealed"},
    "poi_ganzhou": {"era_1": "normal", "era_2": "normal", "era_3": "normal", "era_4": "damaged", "era_5": "sealed"},
    "poi_yuxugong": {"era_1": "sealed", "era_2": "sealed", "era_3": "sealed", "era_4": "normal", "era_5": "normal"},
    "poi_xijiange": {"era_4": "sealed", "era_5": "normal"},
    "poi_guangling": {"era_3": "normal", "era_4": "damaged", "era_5": "normal"},
    "poi_jin_aodao": {"era_1": "sealed", "era_2": "sealed", "era_3": "sealed", "era_4": "damaged", "era_5": "sealed"},
    "poi_changmendao": {"era_1": "sealed", "era_2": "sealed", "era_3": "sealed", "era_4": "sealed", "era_5": "normal"},
    "poi_changle": {"era_4": "damaged", "era_5": "normal"},
}

# Star Sea (plane: cosmos) — 3 WoW-style orbital rings holding all 16 small worlds + 4 hubs
COSMOS_POS = {
    # Ring 1 (Left): 六道任务星域 — spaciously staggered!
    "sw_yinhuangbao": (0.12, 0.22),
    "sw_shaohuashan": (0.09, 0.45),
    "sw_shier_xiangshen": (0.14, 0.68),
    "sw_shenghuoshan": (0.24, 0.83),
    "sw_jianhuang": (0.24, 0.29),
    "sw_xiyou_lingshan": (0.25, 0.56),
    "sw_zhenwu_tomb": (0.37, 0.78),
    # Ring 2 (Center): 轮回枢纽 & 大千历史星域 — zero overlap with title pill!
    "multiverse_samsara": (0.50, 0.48),
    "multiverse_earth": (0.39, 0.23),
    "multiverse_dungeons": (0.61, 0.23),
    "sw_fengshen_xiyou": (0.50, 0.80),
    "sw_xiyou_tianting": (0.38, 0.52),
    "sw_shenmo_nujiang": (0.62, 0.52),
    "sw_lanruo_heishan": (0.50, 0.26),
    # Ring 3 (Right): 彼岸道场与高阶秘境星域
    "multiverse_worlds": (0.83, 0.50),
    "sw_biyougong": (0.73, 0.26),
    "sw_jiuyou_mochao": (0.74, 0.72),
    "sw_zhixu_qingwei": (0.86, 0.26),
    "sw_zhenkong": (0.88, 0.74),
    "sw_wanxiang_longtai": (0.63, 0.83),
    "sw_sunv_xianjie": (0.73, 0.49),
    "sw_fusang_yaojie": (0.92, 0.50),
}

HEAVEN_POS = {
    "poi_h_nantianmen": (0.20, 0.62),
    "poi_h_pantao": (0.24, 0.28),
    "poi_h_sansheng": (0.37, 0.40),
    "poi_h_yaochi": (0.48, 0.22),
    "poi_h_doushuai": (0.62, 0.62),
    "poi_h_tianlao": (0.68, 0.32),
    "poi_h_jianmu": (0.82, 0.58),
}

UNDERWORLD_POS = {
    "poi_u_huangquan": (0.18, 0.42),
    "poi_u_xuehai": (0.28, 0.72),
    "poi_u_minghai": (0.15, 0.78),
    "poi_u_xuehuang": (0.36, 0.56),
    "poi_u_suming": (0.62, 0.44),
    "poi_u_mengjing": (0.66, 0.78),
    "poi_u_luofeng": (0.50, 0.18),
    "poi_u_redmt": (0.45, 0.82),
    "poi_u_origin": (0.76, 0.24),
    "poi_u_dizang": (0.84, 0.68),
}

# Canon-verified coordinate overrides for existing real-world POIs (from Grok audit + novel quotes)
REAL_POS_OVERRIDES = {
    "poi_ganzhou": (0.500, 0.560),      # 洗剑阁北、神都南
    "poi_gezhou": (0.385, 0.365),       # 北周西陲、洗剑阁西北
    "poi_juyuan": (0.500, 0.390),       # 晋周国界、长乐南
    "poi_licheng": (0.4736, 0.4074),    # 晋周界、影华庵东南（拉开叠标）
    "poi_huamei": (0.625, 0.248),       # 北周卢龙近郊
    "poi_qinshan": (0.450, 0.642),      # 邺都东北、华洲西南
    "poi_kanli": (0.2194, 0.4595),      # 玉门关以西（略西南让绿洲）
    "poi_xuanwu": (0.5135, 0.7512),     # 真武东南二十里（拉开叠标）
    "poi_sixiushan": (0.375, 0.688),    # 近桓州府邺都
    "poi_yicheng": (0.4305, 0.6959),    # 邺都东南商水（拉开叠标）
    "poi_oasis1": (0.2401, 0.4016),     # 出玉门关首个绿洲（北移避堪离）
    "poi_maoling": (0.655, 0.525),      # 广陵西南江东境内
    "poi_changmendao": (0.9074, 0.3669),# 江东海外东海面（北移避剑庄）
    # --- Grok POI collision audit micro-nudges (Scheme B) ---
    # Cluster A: 陪京 / 地仙湖 / 影华庵 / 黎城 / 巨原 / 天柱山 / 法华林 / 砀山 / 玉皇山
    "poi_dixianhu": (0.4875, 0.3284),
    "poi_yinghua": (0.4468, 0.3834),
    "poi_tianzhushan": (0.4915, 0.4442),
    "poi_fahualin": (0.4606, 0.4745),
    "poi_dangshan": (0.4961, 0.4971),
    "poi_yuhuang": (0.4663, 0.5463),
    # Cluster B: 纯阳宗 / 梅山 / 画眉 / 卢龙
    "poi_meishan": (0.6068, 0.2106),
    "poi_lulong": (0.6621, 0.2656),
    # Cluster C: 长乐 / 上营城 / 石家堡
    "poi_shangying": (0.5493, 0.2445),
    "poi_shijiabao": (0.5721, 0.2011),
    # Cluster D: 茂陵 / 文安 / 广陵 / 烟雨山 / 兴云庄 / 郢城 / 长川 / 合川
    "poi_wenan": (0.6833, 0.5266),
    "poi_hechuan": (0.6746, 0.5830),
    "poi_yanyushan": (0.7015, 0.4769),
    "poi_xingyunzhuang": (0.7056, 0.5405),
    "poi_yingcheng": (0.7284, 0.5058),
    "poi_changchuan": (0.6852, 0.4210),
    # Cluster E: 贪汗 / 青灰石庙
    "poi_tanhan": (0.2243, 0.6013),
    "poi_qinghui_shimiao": (0.2433, 0.5550),
    # Cluster H: 东海诸岛
    "poi_qianlidao": (0.8846, 0.4933),
    "poi_chixiadao": (0.9258, 0.3284),
    "poi_xiaodao": (0.9611, 0.7133),
    # Clusters I / K / L
    "poi_weishan": (0.1912, 0.2286),
    "poi_yuanjuesi": (0.5449, 0.4248),
    "poi_luocheng": (0.5379, 0.5145),
    "poi_hongrizhen": (0.5330, 0.6684),
    "poi_dasheng_yifu": (0.5575, 0.7639),
}

# Pixel-snapped (local_x, local_y) anchors for all 16 Small Worlds (single source of truth)
SW_LOCAL_OVERRIDES = {
    # sw_yinhuangbao (4:3 full-bleed)
    "poi_sw_yinhuangbao_tunnel": (0.09, 0.78),
    "poi_sw_yinhuangbao_fork": (0.32, 0.56),
    "poi_sw_yinhuangbao_hut": (0.80, 0.72),
    "poi_sw_yinhuangbao_palace": (0.66, 0.25),
    # sw_shaohuashan (4:3 full-bleed)
    "poi_sw_shaohuashan_tea": (0.16, 0.80),
    "poi_sw_shaohuashan_guanhe": (0.16, 0.44),
    "poi_sw_shaohuashan_inn": (0.52, 0.76),
    "poi_sw_shaohuashan_hall": (0.62, 0.34),
    "poi_sw_shaohuashan_cave": (0.88, 0.72),
    "poi_sw_shaohuashan_tower": (0.86, 0.22),
    # sw_shier_xiangshen (4:3 full-bleed)
    "poi_sw_shier_xiangshen_boat": (0.18, 0.81),
    "poi_sw_shier_xiangshen_tianding": (0.40, 0.44),
    "poi_sw_shier_xiangshen_qiuchan": (0.56, 0.75),
    "poi_sw_shier_xiangshen_ningcheng": (0.82, 0.62),
    "poi_sw_shier_xiangshen_changhua": (0.79, 0.24),
    # sw_shenghuoshan (4:3 full-bleed)
    "poi_sw_shenghuoshan_fengyun": (0.19, 0.75),
    "poi_sw_shenghuoshan_desert_temple": (0.22, 0.39),
    "poi_sw_shenghuoshan_black_sand": (0.51, 0.76),
    "poi_sw_shenghuoshan_black_peak": (0.84, 0.49),
    "poi_sw_shenghuoshan_gold_palace": (0.69, 0.18),
    "poi_sw_shenghuoshan_volcano": (0.84, 0.78),
    # sw_jianhuang (4:3 full-bleed)
    "poi_sw_jianhuang_yuexi": (0.14, 0.78),
    "poi_sw_jianhuang_peishui": (0.29, 0.42),
    "poi_sw_jianhuang_capital": (0.52, 0.79),
    "poi_sw_jianhuang_palace": (0.68, 0.44),
    "poi_sw_jianhuang_zijige": (0.82, 0.20),
    # sw_xiyou_lingshan (4:3 full-bleed)
    "poi_sw_xiyou_lingshan_old_temple": (0.20, 0.76),
    "poi_sw_xiyou_lingshan_sw_forest": (0.21, 0.36),
    "poi_sw_xiyou_lingshan_lingyundu": (0.38, 0.60),
    "poi_sw_xiyou_lingshan_golden_staff": (0.80, 0.74),
    "poi_sw_xiyou_lingshan_daxiong": (0.66, 0.35),
    "poi_sw_xiyou_lingshan_summit": (0.77, 0.16),
    # sw_zhenwu_tomb (4:3 full-bleed, 9 landmarks aligned)
    "poi_sw_zhenwu_tomb_valley": (0.16, 0.78),
    "poi_sw_zhenwu_tomb_bridge": (0.21, 0.49),
    "poi_sw_zhenwu_tomb_chambers": (0.58, 0.52),
    "poi_sw_zhenwu_tomb_dragon_altar": (0.84, 0.75),
    "poi_sw_zhenwu_tomb_coffin": (0.86, 0.23),
    # sw_fengshen_xiyou (4:3 full-bleed)
    "poi_sw_fengshen_xiyou_luoyi": (0.16, 0.72),
    "poi_sw_fengshen_xiyou_chen_qi": (0.30, 0.43),
    "poi_sw_fengshen_xiyou_qishan": (0.67, 0.72),
    "poi_sw_fengshen_xiyou_yuxu_fs": (0.76, 0.34),
    "poi_sw_fengshen_xiyou_stars": (0.84, 0.14),
    # sw_shenmo_nujiang (4:3 full-bleed)
    "poi_sw_shenmo_nujiang_wudi": (0.17, 0.74),
    "poi_sw_shenmo_nujiang_south_army": (0.53, 0.81),
    "poi_sw_shenmo_nujiang_north_army": (0.56, 0.22),
    "poi_sw_shenmo_nujiang_west_hill": (0.22, 0.45),
    "poi_sw_shenmo_nujiang_river": (0.66, 0.56),
    # sw_lanruo_heishan (4:3 full-bleed)
    "poi_sw_lanruo_heishan_cangtian": (0.22, 0.71),
    "poi_sw_lanruo_heishan_lanruo": (0.40, 0.56),
    "poi_sw_lanruo_heishan_zhaosheng": (0.65, 0.25),
    "poi_sw_lanruo_heishan_blood_eye": (0.70, 0.79),
    "poi_sw_lanruo_heishan_modern": (0.89, 0.40),
    # sw_biyougong (4:3 full-bleed)
    "poi_sw_biyougong_plaza": (0.22, 0.72),
    "poi_sw_biyougong_biyou": (0.38, 0.28),
    "poi_sw_biyougong_xianjianchou": (0.54, 0.58),
    "poi_sw_biyougong_qiaoxia": (0.84, 0.65),
    # sw_xiyou_tianting (4:3 full-bleed)
    "poi_sw_xiyou_tianting_five_finger": (0.21, 0.78),
    "poi_sw_xiyou_tianting_south_gate": (0.24, 0.36),
    "poi_sw_xiyou_tianting_tianhe": (0.59, 0.49),
    "poi_sw_xiyou_tianting_stone_maze": (0.80, 0.73),
    "poi_sw_xiyou_tianting_gaolao": (0.82, 0.25),
    # sw_jiuyou_mochao (4:3 full-bleed)
    "poi_sw_jiuyou_mochao_pingle": (0.17, 0.76),
    "poi_sw_jiuyou_mochao_changning": (0.48, 0.54),
    "poi_sw_jiuyou_mochao_black_peak": (0.79, 0.24),
    # sw_zhixu_qingwei (4:3 full-bleed)
    "poi_sw_zhixu_qingwei_truth": (0.21, 0.75),
    "poi_sw_zhixu_qingwei_ice_wall": (0.22, 0.38),
    "poi_sw_zhixu_qingwei_zu_ruin": (0.62, 0.72),
    "poi_sw_zhixu_qingwei_qingwei": (0.76, 0.28),
    # sw_zhenkong (4:3 full-bleed)
    "poi_sw_zhenkong_border": (0.24, 0.72),
    "poi_sw_zhenkong_white_lotus": (0.42, 0.29),
    "poi_sw_zhenkong_hell_merge": (0.76, 0.78),
    "poi_sw_zhenkong_liuhun": (0.84, 0.25),
    # sw_wanxiang_longtai (4:3 full-bleed)
    "poi_sw_wanxiang_longtai_wanxiang": (0.24, 0.28),
    "poi_sw_wanxiang_longtai_yongsheng": (0.82, 0.31),
    "poi_sw_wanxiang_longtai_ice_lake": (0.21, 0.76),
    "poi_sw_wanxiang_longtai_longtai_tomb": (0.76, 0.75),
    # sw_sunv_xianjie (4:3 full-bleed)
    "poi_sw_sunv_gate": (0.21, 0.72),
    "poi_sw_sunv_palace": (0.55, 0.42),
    "poi_sw_sunv_pool": (0.84, 0.68),
    "poi_sw_sunv_peak": (0.75, 0.22),
    # sw_fusang_yaojie (4:3 full-bleed)
    "poi_sw_fusang_root": (0.25, 0.74),
    "poi_sw_fusang_tree": (0.50, 0.56),
    "poi_sw_fusang_canopy": (0.59, 0.30),
    "poi_sw_fusang_islands": (0.80, 0.75),
}


def build_props():
    """Generate 104 curated environmental micro-props across real/heaven/underworld planes."""
    props = []
    idx = 0

    def add_p(plane, sk, u, v, scale=0.62, label=""):
        nonlocal idx
        idx += 1
        props.append({
            "id": f"pr_{idx:03d}",
            "plane": plane,
            "sprite_key": sk,
            "sprite": f"../assets/v3/sprites/{sk}.png",
            "x": round(W * u),
            "y": round(H * v),
            "scale": scale,
            "label": label,
        })

    # Real-world pine & cypress groves along mountains
    for u, v, sc in [
        (0.32, 0.20, 0.55), (0.38, 0.16, 0.50), (0.47, 0.24, 0.58), (0.58, 0.20, 0.52),
        (0.64, 0.24, 0.54), (0.40, 0.45, 0.52), (0.46, 0.42, 0.48), (0.50, 0.52, 0.52),
        (0.33, 0.65, 0.56), (0.38, 0.75, 0.58), (0.44, 0.79, 0.54), (0.52, 0.76, 0.56),
        (0.60, 0.78, 0.58), (0.41, 0.85, 0.60), (0.48, 0.88, 0.56), (0.54, 0.86, 0.58),
        (0.24, 0.22, 0.56), (0.19, 0.30, 0.54), (0.12, 0.34, 0.52), (0.62, 0.34, 0.50),
    ]:
        add_p("real", "prop_pine_grove", u, v, sc, "山岭古松")

    # Jiangdong bamboo groves & southern flora
    for u, v, sc in [
        (0.66, 0.46, 0.52), (0.71, 0.48, 0.50), (0.65, 0.57, 0.54), (0.70, 0.59, 0.52),
        (0.76, 0.50, 0.48), (0.75, 0.62, 0.54), (0.59, 0.67, 0.52), (0.63, 0.71, 0.50),
        (0.46, 0.66, 0.48), (0.34, 0.82, 0.56), (0.58, 0.83, 0.54), (0.66, 0.85, 0.56),
    ]:
        add_p("real", "prop_bamboo_grove", u, v, sc, "翠竹林")

    # Western desert oasis palms
    for u, v, sc in [
        (0.11, 0.43, 0.58), (0.16, 0.49, 0.54), (0.21, 0.52, 0.56), (0.12, 0.59, 0.52),
        (0.18, 0.64, 0.55), (0.26, 0.53, 0.50), (0.06, 0.54, 0.54), (0.09, 0.66, 0.52),
        (0.24, 0.42, 0.48), (0.14, 0.76, 0.56),
    ]:
        add_p("real", "prop_oasis_palms", u, v, sc, "西域绿洲")

    # Great River 3-deck pleasure boats
    for u, v, sc in [
        (0.44, 0.43, 0.54), (0.54, 0.49, 0.56), (0.61, 0.51, 0.58), (0.68, 0.52, 0.55),
        (0.74, 0.46, 0.52), (0.59, 0.59, 0.54), (0.48, 0.61, 0.50), (0.36, 0.42, 0.50),
        (0.66, 0.64, 0.52),
    ]:
        add_p("real", "prop_river_boat", u, v, sc, "大江楼船")

    # Eastern Sea ancient war junks
    for u, v, sc in [
        (0.84, 0.34, 0.62), (0.89, 0.38, 0.64), (0.93, 0.45, 0.60), (0.86, 0.54, 0.62),
        (0.95, 0.60, 0.58), (0.83, 0.68, 0.60), (0.90, 0.79, 0.62), (0.84, 0.85, 0.58),
        (0.82, 0.25, 0.56),
    ]:
        add_p("real", "prop_sea_junk", u, v, sc, "东海战船")

    # Frontier beacon watchtowers
    for u, v, sc in [
        (0.37, 0.23, 0.50), (0.49, 0.21, 0.50), (0.61, 0.22, 0.50), (0.29, 0.31, 0.52),
        (0.24, 0.38, 0.50), (0.32, 0.56, 0.48), (0.44, 0.78, 0.48), (0.57, 0.77, 0.48),
    ]:
        add_p("real", "prop_beacon_tower", u, v, sc, "边关烽燧")

    # Stone arch river bridges & roadside teahouse post stations
    for u, v in [(0.49, 0.49), (0.58, 0.47), (0.64, 0.49), (0.42, 0.68), (0.53, 0.63)]:
        add_p("real", "prop_stone_bridge", u, v, 0.50, "江河石拱桥")
    for u, v in [(0.48, 0.36), (0.56, 0.41), (0.38, 0.35), (0.27, 0.47), (0.61, 0.45), (0.48, 0.58), (0.42, 0.73), (0.72, 0.42)]:
        add_p("real", "prop_road_teahouse", u, v, 0.48, "官道茶铺驿站")

    # Cloud swirls (real mountains + Heaven plane)
    for u, v in [(0.11, 0.11), (0.18, 0.18), (0.07, 0.24), (0.08, 0.85), (0.19, 0.82), (0.93, 0.26), (0.94, 0.74)]:
        add_p("real", "prop_cloud_mist", u, v, 0.76, "仙山云海")
    for u, v in [(0.12, 0.28), (0.28, 0.22), (0.44, 0.58), (0.62, 0.20), (0.78, 0.42), (0.88, 0.70), (0.26, 0.74), (0.66, 0.72)]:
        add_p("heaven", "prop_cloud_mist", u, v, 0.86, "天庭祥云")

    # Underworld abyssal rifts & dark ridges
    for u, v in [(0.14, 0.36), (0.26, 0.68), (0.44, 0.42), (0.58, 0.66), (0.75, 0.24), (0.88, 0.42), (0.46, 0.76), (0.64, 0.72)]:
        add_p("underworld", "prop_jiuyou_rift", u, v, 0.72, "九幽裂隙")
    for u, v in [(0.22, 0.44), (0.48, 0.30), (0.72, 0.62)]:
        add_p("underworld", "prop_cloud_mist", u, v, 0.72, "幽冥雾霭")

    # Also Fusang tree iconic prop on far East Sea horizon
    add_p("real", "bldg_fusang_tree", 0.96, 0.22, 0.82, "扶桑古树界域")
    return props


def build_extra_l2_interiors(existing_interiors: dict) -> dict:
    """Add 4 more flagship L2 interiors and pixel-snap all v3/v4 L2 building coordinates."""
    import copy
    out = copy.deepcopy(dict(existing_interiors))

    # Pixel-snap the 4 original v3 L2 maps against their 1152x864 painted foundations
    v3_snaps = {
        "poi_shaolin": (None, {
            "sl_gate": (0.22, 0.82), "sl_zayi": (0.33, 0.71), "sl_wuseng": (0.43, 0.62),
            "sl_daxiong": (0.56, 0.48), "sl_cangjing": (0.33, 0.31), "sl_puti": (0.54, 0.36),
            "sl_pagoda": (0.61, 0.20), "sl_cave": (0.43, 0.22),
        }),
        "poi_shendu": (None, {
            "sd_gate": (0.50, 0.82), "sd_palace": (0.50, 0.52), "sd_taijidian": (0.50, 0.39),
            "sd_yulin": (0.41, 0.28), "sd_guangling_hou": (0.64, 0.35), "sd_jinshui": (0.78, 0.36),
            "sd_zhuyilou": (0.21, 0.54), "sd_zhengshitang": (0.79, 0.54), "sd_6sm": (0.20, 0.36),
            "sd_antai": (0.31, 0.61), "sd_langya_hou": (0.69, 0.61), "sd_jinwang": (0.83, 0.68),
            "sd_sufuji": (0.19, 0.72), "sd_sufu": (0.35, 0.74), "sd_tianxiang": (0.64, 0.76),
            "sd_prince": (0.76, 0.76),
        }),
        "poi_xijiange": (None, {
            "xj_gate": (0.18, 0.80), "xj_pool": (0.64, 0.78), "xj_court": (0.34, 0.56),
            "xj_main": (0.57, 0.40), "xj_stele": (0.20, 0.44), "xj_hall": (0.32, 0.25),
            "xj_peak": (0.61, 0.12),
        }),
        "poi_yuxugong": ([0.30, 0.74], {
            "yx_gate": (0.30, 0.74), "yx_wells": (0.44, 0.69), "yx_yuqing": (0.42, 0.43),
            "yx_sixiang": (0.70, 0.42), "yx_lake": (0.52, 0.62), "yx_sutra": (0.42, 0.31),
            "yx_ark": (0.66, 0.26),
        }),
    }
    for pid, (sp, coords) in v3_snaps.items():
        if pid in out:
            if sp is not None:
                out[pid]["spawn_point"] = sp
            for b in out[pid]["buildings"]:
                if b["id"] in coords:
                    b["u"], b["v"] = coords[b["id"]]

    # Append canon buildings extracted from full local novel scan (deduped by id)
    extra_canon_bldgs = {
        "poi_shendu": [
            {"id": "sd_antai", "name": "安泰楼", "layer": "city", "sprite": "../assets/v3/sprites/l2_sutra_pavilion.png", "scale": 0.88, "u": 0.31, "v": 0.61, "first_chapter": "第3卷第1章", "desc": "神都名楼，达官显贵与江湖俊杰宴饮议事之所。"},
            {"id": "sd_langya_hou", "name": "琅琊侯府", "layer": "clan", "sprite": "../assets/v3/sprites/bldg_clan_manor.png", "scale": 0.88, "u": 0.69, "v": 0.61, "first_chapter": "第3卷第19章", "desc": "蓬州琅琊阮氏驻神都侯府。"},
            {"id": "sd_guangling_hou", "name": "广陵侯府", "layer": "clan", "sprite": "../assets/v3/sprites/bldg_clan_manor.png", "scale": 0.88, "u": 0.64, "v": 0.35, "first_chapter": "第3卷第19章", "desc": "江东王氏驻神都侯府，牵连朝堂与江湖格局。"},
            {"id": "sd_taijidian", "name": "太极殿", "layer": "city", "sprite": "../assets/v3/sprites/l2_main_hall.png", "scale": 1.00, "u": 0.50, "v": 0.39, "first_chapter": "第3卷第12章", "desc": "大晋皇宫朝会中枢，天子与重臣议定天下军政之正殿。"},
            {"id": "sd_6sm", "name": "神都六扇门总衙", "layer": "city", "sprite": "../assets/v3/sprites/l2_imperial_yamen.png", "scale": 0.92, "u": 0.20, "v": 0.36, "first_chapter": "第3卷第2章", "desc": "大晋六扇门中枢总衙，统辖天下捕快与人榜悬赏。"},
            {"id": "sd_jinwang", "name": "晋王府", "layer": "clan", "sprite": "../assets/v3/sprites/bldg_clan_manor.png", "scale": 0.92, "u": 0.83, "v": 0.68, "first_chapter": "第3卷第22章", "desc": "赵恒在神都的王府邸宅。"},
            {"id": "sd_sufu", "name": "苏府（苏孟宅邸）", "layer": "clan", "sprite": "../assets/v3/sprites/l2_courtyard_quarters.png", "scale": 0.90, "u": 0.35, "v": 0.74, "first_chapter": "第3卷第5章", "desc": "苏孟在神都落脚聚会之宅邸。"},
            {"id": "sd_tianxiang", "name": "天香楼", "layer": "city", "sprite": "../assets/v3/sprites/l2_sutra_pavilion.png", "scale": 0.88, "u": 0.64, "v": 0.76, "first_chapter": "第3卷第8章", "desc": "神都繁华酒楼，江湖秘闻与朝堂动向交汇处。"},
        ],
        "poi_shaolin": [
            {"id": "sl_jielv", "name": "戒律院", "layer": "sect", "sprite": "../assets/v3/sprites/l2_dharma_hall.png", "scale": 0.90, "u": 0.60, "v": 0.62, "first_chapter": "第1卷第15章", "desc": "少林执掌门规戒律与问责审讯之重院。"},
            {"id": "sl_fangzhang", "name": "方丈院", "layer": "sect", "sprite": "../assets/v3/sprites/l2_main_hall.png", "scale": 0.92, "u": 0.65, "v": 0.45, "first_chapter": "第1卷第18章", "desc": "方丈空闻静修与主持少林大局之院落。"},
            {"id": "sl_luohan", "name": "罗汉堂", "layer": "sect", "sprite": "../assets/v3/sprites/l2_dharma_hall.png", "scale": 0.90, "u": 0.36, "v": 0.54, "first_chapter": "第1卷第10章", "desc": "少林拳法与外门武学传承堂口。"},
            {"id": "sl_yaowang", "name": "药王院", "layer": "sect", "sprite": "../assets/v3/sprites/l2_courtyard_quarters.png", "scale": 0.88, "u": 0.74, "v": 0.35, "first_chapter": "第1卷第12章", "desc": "少林炼制百草丹药与救治伤员之院落。"},
            {"id": "sl_bore", "name": "般若堂", "layer": "sect", "sprite": "../assets/v3/sprites/l2_dharma_hall.png", "scale": 0.88, "u": 0.26, "v": 0.41, "first_chapter": "第1卷第20章", "desc": "参研七十二绝技与禅理之堂口。"},
            {"id": "sl_burenlou", "name": "山下不仁楼", "layer": "city", "sprite": "../assets/v3/sprites/l2_sutra_pavilion.png", "scale": 0.88, "u": 0.11, "v": 0.54, "first_chapter": "第1卷第36章", "desc": "少林山下江湖杀手与情报交易据点。"},
        ],
        "poi_yuxugong": [
            {"id": "yx_daoyi", "name": "道一殿", "layer": "sect", "sprite": "../assets/v3/sprites/l2_main_hall.png", "scale": 0.94, "u": 0.81, "v": 0.54, "first_chapter": "第7卷第20章", "desc": "玉虚宫论道与元始传法核心殿宇。"},
            {"id": "yx_sanqing", "name": "三清祖师殿", "layer": "sect", "sprite": "../assets/v3/sprites/bldg_daoist_palace.png", "scale": 1.00, "u": 0.54, "v": 0.37, "first_chapter": "第6卷第15章", "desc": "供奉三清圣尊之玉虚古殿。"},
            {"id": "yx_yanwu", "name": "玉虚演武坪", "layer": "sect", "sprite": "../assets/v3/sprites/l2_dharma_hall.png", "scale": 0.90, "u": 0.28, "v": 0.51, "first_chapter": "第6卷第22章", "desc": "门下弟子演练道法剑阵之仙坪。"},
        ],
        "poi_xijiange": [
            {"id": "xj_cangjian", "name": "藏剑楼", "layer": "sect", "sprite": "../assets/v3/sprites/l2_sutra_pavilion.png", "scale": 0.92, "u": 0.84, "v": 0.39, "first_chapter": "第2卷第36章", "desc": "洗剑阁收藏历代剑谱与名剑之高楼。"},
            {"id": "xj_houshan", "name": "后山悟剑崖", "layer": "ruin", "sprite": "../assets/v3/sprites/l2_secret_cave.png", "scale": 0.90, "u": 0.74, "v": 0.29, "first_chapter": "第3卷第40章", "desc": "历代剑修面壁参悟截天剑意之悬崖。"},
        ],
    }
    for pid, adds in extra_canon_bldgs.items():
        if pid in out:
            existing_ids = {b["id"] for b in out[pid]["buildings"]}
            for b in adds:
                if b["id"] not in existing_ids:
                    out[pid]["buildings"].append(b)

    out["poi_changle"] = {
        "id": "city_changle", "poi_id": "poi_changle", "region_id": "zone_beizhou",
        "title": "北周·长乐皇城与封天台全图",
        "subtitle": "大周人皇高览都城，东临飞雁湖，中轴巍立九层封天台。",
        "image": "../assets/v4/terrain/l2_changle_ground.jpg",
        "scale_note": "内城东西约 22 里 · 第7卷封神礼核心舞台",
        "spawn_point": [0.34, 0.80], "exit_building_id": "cl_gate", "return_poi_id": "poi_changle",
        "buildings": [
            {"id": "cl_gate", "name": "长乐南门", "layer": "city", "sprite": "../assets/v3/sprites/l2_mountain_gate.png", "scale": 0.95, "u": 0.61, "v": 0.78, "first_chapter": "第5卷第5章", "desc": "大周皇都正门。"},
            {"id": "cl_palace", "name": "长乐皇宫正殿", "layer": "city", "sprite": "../assets/v3/sprites/l2_main_hall.png", "scale": 1.18, "u": 0.31, "v": 0.44, "first_chapter": "第6卷第53章", "desc": "高览坐镇处理南北一统朝政中枢。"},
            {"id": "cl_fengtian", "name": "九层封天台", "layer": "sect", "sprite": "../assets/v3/sprites/bldg_fengtiantai.png", "scale": 1.24, "u": 0.65, "v": 0.39, "first_chapter": "第7卷第8章", "desc": "九层百丈人道祭坛，环五方五帝祭台。"},
            {"id": "cl_wufang", "name": "五方五帝祭台", "layer": "sect", "sprite": "../assets/v3/sprites/bldg_qishan_altar.png", "scale": 0.94, "u": 0.76, "v": 0.44, "first_chapter": "第7卷第10章", "desc": "环绕封天台分镇五方之祭坛，大周封神大典护法之所。"},
            {"id": "cl_jinwang", "name": "晋王府（赵恒）", "layer": "clan", "sprite": "../assets/v3/sprites/l2_imperial_yamen.png", "scale": 0.92, "u": 0.18, "v": 0.56, "first_chapter": "第7卷第38章", "desc": "赵恒于此证天子法身并密接封神榜。"},
            {"id": "cl_feiyan", "name": "飞雁湖水榭", "layer": "sect", "sprite": "../assets/v3/sprites/bldg_langya_lake.png", "scale": 0.98, "u": 0.89, "v": 0.54, "first_chapter": "第4卷第397章", "desc": "高览与孟奇四月初六会面借今生镜之处。"},
            {"id": "cl_jinxiu", "name": "锦绣山行宫", "layer": "sect", "sprite": "../assets/v3/sprites/l2_dharma_hall.png", "scale": 0.90, "u": 0.87, "v": 0.29, "first_chapter": "第6卷第60章", "desc": "长乐近郊名山胜景与皇室观景行宫。"},
            {"id": "cl_gaoshi", "name": "高氏宗庙", "layer": "clan", "sprite": "../assets/v3/sprites/bldg_clan_manor.png", "scale": 0.90, "u": 0.26, "v": 0.30, "first_chapter": "第1卷第9章", "desc": "北周皇室长乐高氏祖庙。"},
            {"id": "cl_yushufang", "name": "长乐宫御书房", "layer": "city", "sprite": "../assets/v3/sprites/l2_imperial_yamen.png", "scale": 0.88, "u": 0.44, "v": 0.51, "first_chapter": "第6卷第55章", "desc": "人皇高览批阅奏章与密议朝政之处。"},
            {"id": "cl_taimiao", "name": "大周太庙", "layer": "clan", "sprite": "../assets/v3/sprites/l2_main_hall.png", "scale": 0.92, "u": 0.16, "v": 0.22, "first_chapter": "第7卷第12章", "desc": "供奉北周历代先皇牌位之太庙。"},
            {"id": "cl_beacon", "name": "皇城烽火楼", "layer": "city", "sprite": "../assets/v3/sprites/prop_beacon_tower.png", "scale": 0.85, "u": 0.60, "v": 0.27, "first_chapter": "第7卷第16章", "desc": "警戒草原与南境军情之高台。"},
        ],
        "paths": [[[0.34, 0.80], [0.33, 0.55], [0.55, 0.43]], [[0.33, 0.55], [0.19, 0.44]], [[0.55, 0.43], [0.74, 0.62]]],
    }
    out["poi_langya"] = {
        "id": "city_langya", "poi_id": "poi_langya", "region_id": "zone_jiangdong",
        "title": "蓬州·琅琊余湖楼阁全图",
        "subtitle": "天下第一大港与十四世家阮氏祖宅。",
        "image": "../assets/v4/terrain/l2_langya_ground.jpg",
        "scale_note": "紧邻东海海岸 · 度人琴破空归来之地",
        "spawn_point": [0.26, 0.80], "exit_building_id": "ly_gate", "return_poi_id": "poi_langya",
        "buildings": [
            {"id": "ly_gate", "name": "琅琊港牌坊", "layer": "city", "sprite": "../assets/v3/sprites/l2_mountain_gate.png", "scale": 0.92, "u": 0.14, "v": 0.79, "first_chapter": "第4卷第134章", "desc": "东海渡海登岸天下第一大港入口。"},
            {"id": "ly_manor", "name": "阮氏余湖祖宅", "layer": "clan", "sprite": "../assets/v3/sprites/bldg_langya_lake.png", "scale": 1.18, "u": 0.66, "v": 0.27, "first_chapter": "第3卷第17章", "desc": "阮玉书家族本宅，坐拥烟波余湖。"},
            {"id": "ly_pavilion", "name": "琅嬛琴阁", "layer": "sect", "sprite": "../assets/v3/sprites/l2_sutra_pavilion.png", "scale": 0.96, "u": 0.55, "v": 0.37, "first_chapter": "第4卷第144章", "desc": "供奉绝世神兵度人琴之地。"},
            {"id": "ly_qinqi", "name": "琴棋坊", "layer": "city", "sprite": "../assets/v3/sprites/l2_courtyard_quarters.png", "scale": 0.90, "u": 0.32, "v": 0.51, "first_chapter": "第4卷第135章", "desc": "琅琊城内雅士与世家子弟切磋琴棋之名坊。"},
            {"id": "ly_niaoming", "name": "鸟鸣山", "layer": "sect", "sprite": "../assets/v3/sprites/l2_secret_cave.png", "scale": 0.88, "u": 0.16, "v": 0.28, "first_chapter": "第4卷第140章", "desc": "阮家周边清幽名山，林壑鸟鸣如箫。"},
            {"id": "ly_bridge", "name": "余湖拱桥", "layer": "city", "sprite": "../assets/v3/sprites/prop_stone_bridge.png", "scale": 0.82, "u": 0.43, "v": 0.33, "first_chapter": "第4卷第400章", "desc": "通往湖心水榭的月牙石桥。"},
            {"id": "ly_sanqing", "name": "西山三清观", "layer": "sect", "sprite": "../assets/v3/sprites/l2_dharma_hall.png", "scale": 0.90, "u": 0.11, "v": 0.22, "first_chapter": "第4卷第136章", "desc": "琅琊西山清修之地。"},
            {"id": "ly_houfu", "name": "琅琊侯府", "layer": "clan", "sprite": "../assets/v3/sprites/bldg_clan_manor.png", "scale": 0.94, "u": 0.45, "v": 0.22, "first_chapter": "第4卷第138章", "desc": "蓬州世家阮氏爵位府邸。"},
            {"id": "ly_boat", "name": "海港楼船码头", "layer": "city", "sprite": "../assets/v3/sprites/prop_river_boat.png", "scale": 0.88, "u": 0.74, "v": 0.72, "first_chapter": "第4卷第134章", "desc": "直通东海剑庄与长门岛之巨港。"},
        ],
        "paths": [[[0.26, 0.80], [0.36, 0.62], [0.66, 0.34], [0.80, 0.20]], [[0.66, 0.34], [0.76, 0.72]]],
    }
    out["poi_jingangsi"] = {
        "id": "city_jingangsi", "poi_id": "poi_jingangsi", "region_id": "zone_hanhai",
        "title": "西域·葬神山金刚寺全图",
        "subtitle": "大漠绝壁上的西域佛门四大寺。",
        "image": "../assets/v4/terrain/l2_jingangsi_ground.jpg",
        "scale_note": "坐落西域葬神山 · 供奉《如来神掌》第五式",
        "spawn_point": [0.47, 0.76], "exit_building_id": "jg_gate", "return_poi_id": "poi_jingangsi",
        "buildings": [
            {"id": "jg_gate", "name": "金刚寺山门", "layer": "city", "sprite": "../assets/v3/sprites/l2_mountain_gate.png", "scale": 0.90, "u": 0.63, "v": 0.81, "first_chapter": "第1卷第3章", "desc": "西域沙石山阶入口。"},
            {"id": "jg_oasis", "name": "寺前绿洲泉", "layer": "city", "sprite": "../assets/v3/sprites/prop_oasis_palms.png", "scale": 0.84, "u": 0.32, "v": 0.83, "first_chapter": "第2卷第2章", "desc": "大漠朝圣商旅补给清泉。"},
            {"id": "jg_main", "name": "金顶法王殿", "layer": "sect", "sprite": "../assets/v3/sprites/bldg_vajra_temple.png", "scale": 1.12, "u": 0.56, "v": 0.38, "first_chapter": "第2卷第57章", "desc": "轮空法王主持密宗佛法之主殿。"},
            {"id": "jg_buddha", "name": "葬神山金顶大佛", "layer": "sect", "sprite": "../assets/v3/sprites/bldg_zangshen_buddha.png", "scale": 1.20, "u": 0.64, "v": 0.21, "first_chapter": "第1卷第3章", "desc": "血刀头陀开宗传法圣地，镌刻如来神掌第五式。"},
            {"id": "jg_pagoda", "name": "密宗白塔林", "layer": "ruin", "sprite": "../assets/v3/sprites/l2_pagoda_forest.png", "scale": 0.90, "u": 0.75, "v": 0.28, "first_chapter": "第2卷第57章", "desc": "葬神山历代法王舍利塔。"},
            {"id": "jg_daxiong", "name": "金刚大雄宝殿", "layer": "sect", "sprite": "../assets/v3/sprites/bldg_vajra_temple.png", "scale": 0.98, "u": 0.47, "v": 0.47, "first_chapter": "第2卷第58章", "desc": "金刚寺僧众早晚功课与法会大殿。"},
            {"id": "jg_cangjing", "name": "金刚藏经阁", "layer": "sect", "sprite": "../assets/v3/sprites/l2_sutra_pavilion.png", "scale": 0.90, "u": 0.74, "v": 0.45, "first_chapter": "第4卷第60章", "desc": "收藏西域密宗经卷与武学典籍之宝阁。"},
            {"id": "jg_sheli", "name": "舍利塔", "layer": "ruin", "sprite": "../assets/v3/sprites/bldg_liuli_pagoda.png", "scale": 0.90, "u": 0.47, "v": 0.28, "first_chapter": "第2卷第59章", "desc": "供奉历代高僧舍利之庄严佛塔。"},
            {"id": "jg_cave", "name": "伏魔密窟", "layer": "ruin", "sprite": "../assets/v3/sprites/l2_secret_cave.png", "scale": 0.88, "u": 0.75, "v": 0.37, "first_chapter": "第4卷第63章", "desc": "金刚寺秘藏经卷与闭关石室。"},
        ],
        "paths": [[[0.47, 0.76], [0.57, 0.48], [0.57, 0.24]], [[0.47, 0.76], [0.63, 0.81]], [[0.57, 0.48], [0.36, 0.37]], [[0.57, 0.24], [0.34, 0.17]]],
    }
    out["poi_sw_xiyou_lingshan_daxiong"] = {
        "id": "city_daleiyin", "poi_id": "poi_sw_xiyou_lingshan_daxiong", "region_id": "sw_xiyou_lingshan",
        "title": "西游·大雷音寺灵山净土全图",
        "subtitle": "第一次死亡任务终局之地。",
        "image": "../assets/v4/terrain/l2_daleiyin_ground.jpg",
        "scale_note": "过凌云渡褪去凡胎 · 灵山峰顶镇压万佛大阵",
        "spawn_point": [0.53, 0.74], "exit_building_id": "dl_lingyun", "return_poi_id": "poi_sw_xiyou_lingshan_daxiong",
        "buildings": [
            {"id": "dl_lingyun", "name": "凌云渡口", "layer": "city", "sprite": "../assets/v3/sprites/prop_stone_bridge.png", "scale": 0.90, "u": 0.38, "v": 0.84, "first_chapter": "第3卷第102章", "desc": "凭匾额渡河褪去肉体凡胎。"},
            {"id": "dl_gate", "name": "破碎灵山石门", "layer": "ruin", "sprite": "../assets/v3/sprites/l2_mountain_gate.png", "scale": 0.94, "u": 0.46, "v": 0.57, "first_chapter": "第3卷第104章", "desc": "灵山外围山道入口，曾见金箍棒遗迹。"},
            {"id": "dl_daxiong", "name": "半塌大雄宝殿", "layer": "sect", "sprite": "../assets/v3/sprites/bldg_vajra_temple.png", "scale": 1.15, "u": 0.35, "v": 0.32, "first_chapter": "第3卷第107章", "desc": "送罗汉僵尸圆寂、获“佛前青灯”之地。"},
            {"id": "dl_buddha", "name": "万佛大阵金顶", "layer": "ruin", "sprite": "../assets/v3/sprites/bldg_zangshen_buddha.png", "scale": 1.12, "u": 0.68, "v": 0.14, "first_chapter": "第5卷第21章", "desc": "魔佛阿难与五指山镇压大圣妖神之终局峰顶。"},
            {"id": "dl_pagoda", "name": "迦叶遗蜕塔林", "layer": "ruin", "sprite": "../assets/v3/sprites/bldg_liuli_pagoda.png", "scale": 0.92, "u": 0.72, "v": 0.46, "first_chapter": "第5卷第18章", "desc": "大阿罗汉迦叶遗蜕坐镇之佛刹。"},
            {"id": "dl_gongdechi", "name": "八宝功德池", "layer": "sect", "sprite": "../assets/v3/sprites/bldg_langya_lake.png", "scale": 0.94, "u": 0.63, "v": 0.56, "first_chapter": "第3卷第105章", "desc": "灵山净土圣池，传说金莲与佛光常驻。"},
            {"id": "dl_cangjing", "name": "灵山藏经阁", "layer": "sect", "sprite": "../assets/v3/sprites/l2_sutra_pavilion.png", "scale": 0.90, "u": 0.52, "v": 0.34, "first_chapter": "第3卷第108章", "desc": "残存佛门无上典籍与因果经卷之高阁。"},
            {"id": "dl_cave", "name": "五指山裂缝深道", "layer": "ruin", "sprite": "../assets/v3/sprites/l2_secret_cave.png", "scale": 0.88, "u": 0.67, "v": 0.72, "first_chapter": "第3卷第106章", "desc": "灵山外围裂缝与白毛僵尸险地。"},
        ],
        "paths": [[[0.53, 0.74], [0.41, 0.56], [0.47, 0.41], [0.52, 0.31], [0.64, 0.17]], [[0.47, 0.41], [0.82, 0.55]]],
    }
    return out


def main():
    v3_idx = json.loads(V3_INDEX.read_text(encoding="utf-8"))
    v3_g = json.loads(V3_GRAPH.read_text(encoding="utf-8"))
    factions = json.loads(FACTIONS_PATH.read_text(encoding="utf-8"))["factions"]
    loot = json.loads(LOOT_PATH.read_text(encoding="utf-8"))["entries"]

    # Map loot items by poi_id
    loot_by_poi = {}
    for item in loot:
        loot_by_poi.setdefault(item["poi_id"], []).append(item)

    # Remap regions onto their planes (real / heaven / underworld / cosmos)
    regions = []
    reg_plane = {}
    for r in v3_idx["regions"]:
        rid = r["id"]
        layer = r["layer"]
        nr = dict(r)
        if layer == "real_world":
            nr["plane"] = "real"
            reg_plane[rid] = "real"
        elif layer == "upper_realm":
            nr["plane"] = "heaven"
            reg_plane[rid] = "heaven"
            nr["image_file_override"] = "../assets/v4/planes/plane_heaven.jpg"
        elif layer == "lower_realm":
            nr["plane"] = "underworld"
            reg_plane[rid] = "underworld"
            nr["image_file_override"] = "../assets/v4/planes/plane_underworld.jpg"
        else:
            nr["plane"] = "cosmos"
            reg_plane[rid] = "cosmos"
            u, v = COSMOS_POS.get(rid, (0.5, 0.5))
            bw, bh = 540, 480
            nr["box"] = [round(W * u - bw / 2), round(H * v - bh / 2), bw, bh]
            nr["cosmos_uv"] = [u, v]
            if rid == "sw_xiyou_tianting":
                nr["image_file_override"] = "sw_xiyou_tianting.jpg"
            elif rid == "sw_wanxiang_longtai":
                nr["image_file_override"] = "sw_wanxiang_longtai.jpg"
            elif rid == "sw_jiuyou_mochao":
                nr["image_file_override"] = "sw_jiuyou_mochao.jpg"
        regions.append(nr)

    # Remap POIs onto 6144x3456 full-bleed planes
    def remap_pt(p):
        rid = p["region_id"]
        pl = reg_plane[rid]
        if pl == "real":
            if p["id"] in REAL_POS_OVERRIDES:
                u, v = REAL_POS_OVERRIDES[p["id"]]
                return round(W * u), round(H * v), pl
            u = (p["x"] - OLD_CX0) / float(OLD_CW)
            v = (p["y"] - OLD_CY0) / float(OLD_CH)
            u = max(0.04, min(0.96, u))
            v = max(0.06, min(0.94, v))
            return round(W * u), round(H * v), pl
        if pl == "heaven":
            u, v = HEAVEN_POS.get(p["id"], (0.5, 0.5))
            return round(W * u), round(H * v), pl
        if pl == "underworld":
            u, v = UNDERWORLD_POS.get(p["id"], (0.5, 0.5))
            return round(W * u), round(H * v), pl
        # Cosmos: place inside its small-world medallion box
        r_obj = next(x for x in regions if x["id"] == rid)
        bx, by, bw, bh = r_obj["box"]
        lu, lv = p.get("local_x", 0.5), p.get("local_y", 0.5)
        return round(bx + bw * lu), round(by + bh * lv), pl

    interiors = enrich_all_l2_masterplans(build_extra_l2_interiors(v3_g["interior_maps"]))
    interior_ids = set(interiors.keys())

    pois = []
    pmap = {}
    for p in v3_g["pois"]:
        np_obj = dict(p)
        if p["id"] in SW_LOCAL_OVERRIDES:
            lu, lv = SW_LOCAL_OVERRIDES[p["id"]]
            np_obj["local_x"] = lu
            np_obj["local_y"] = lv
        nx, ny, pl = remap_pt(np_obj)
        np_obj["x"] = nx
        np_obj["y"] = ny
        np_obj["plane"] = pl
        bespoke_p = ROOT / "assets" / "v6_bespoke" / "sprites" / f"bespoke_{p['id']}.png"
        if bespoke_p.exists():
            np_obj["sprite_key"] = f"bespoke_{p['id']}"
            np_obj["sprite"] = f"../assets/v6_bespoke/sprites/bespoke_{p['id']}.png"
            np_obj["sprite_scale"] = max(np_obj.get("sprite_scale", 1.0), 1.12)
        elif p["id"] in SIGNATURE_SPRITES:
            sk = SIGNATURE_SPRITES[p["id"]]
            np_obj["sprite_key"] = sk
            np_obj["sprite"] = f"../assets/v3/sprites/{sk}.png"
            np_obj["sprite_scale"] = max(np_obj.get("sprite_scale", 1.0), 1.12)
        else:
            b_sk = biome_sprite_override(np_obj, SIGNATURE_SPRITES)
            if b_sk:
                np_obj["sprite_key"] = b_sk
                np_obj["sprite"] = v5_sp(b_sk)
        np_obj["has_interior"] = p["id"] in interior_ids
        if p["id"] in ERA_OVERRIDES:
            np_obj["era_overrides"] = ERA_OVERRIDES[p["id"]]
        np_obj["loot"] = loot_by_poi.get(p["id"], [])
        pois.append(np_obj)
        pmap[p["id"]] = np_obj

    # Recompute clean curved routes for full-bleed plane coordinates
    routes = []
    for rt in v3_g["routes"]:
        pa, pb = pmap.get(rt["from"]), pmap.get(rt["to"])
        if not pa or not pb:
            continue
        x1, y1 = pa["x"], pa["y"]
        x2, y2 = pb["x"], pb["y"]
        mx, my = (x1 + x2) / 2.0, (y1 + y2) / 2.0
        dx, dy = x2 - x1, y2 - y1
        d = max(1.0, math.hypot(dx, dy))
        bend = min(90.0, d * 0.12) * (1 if (sum(ord(c) for c in rt["id"]) % 2 == 0) else -1)
        cx, cy = mx - dy / d * bend, my + dx / d * bend
        wps = []
        for s in range(13):
            t = s / 12.0
            px_v = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t ** 2 * x2
            py_v = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t ** 2 * y2
            wps.append([round(px_v), round(py_v)])
        dist_li = round(d * LI_PER_PX) if pa["plane"] == "real" and pb["plane"] == "real" else 0
        nrt = dict(rt)
        nrt["from_plane"] = pa["plane"]
        nrt["to_plane"] = pb["plane"]
        nrt["waypoints"] = wps
        nrt["distance_li"] = dist_li
        if dist_li > 0:
            spd = {"imperial_road": 260, "mountain_trail": 120, "river_waterway": 340, "sea_route": 420}.get(rt["type"], 200)
            nrt["travel_days"] = round(dist_li / spd, 1)
        routes.append(nrt)

    # Terrain-alignment pass: reclassify non-river mountain crossings & snap key water/sea curves to painted channels
    poi_by_id = {p["id"]: p for p in pois}

    def _interp_chain(pts, total=13):
        if len(pts) < 2:
            return pts
        segs = []
        acc = 0.0
        for i in range(len(pts) - 1):
            dl = math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
            segs.append((acc, dl, pts[i], pts[i + 1]))
            acc += dl
        if acc < 1e-6:
            return [pts[0], pts[-1]]
        out = []
        for s in range(total):
            target = (s / (total - 1)) * acc
            for a0, dl, p0, p1 in segs:
                if target <= a0 + dl + 1e-6 or dl == segs[-1][1]:
                    tt = 0.0 if dl < 1e-6 else max(0.0, min(1.0, (target - a0) / dl))
                    out.append([round(p0[0] + (p1[0] - p0[0]) * tt), round(p0[1] + (p1[1] - p0[1]) * tt)])
                    break
        return out

    reclass_map = {
        frozenset(("poi_qinshan", "poi_wuliang")): ("mountain_trail", "西凉翻山古道"),
    }
    # Drop diagonal Wuliang <-> Yuhuang route that visually cuts directly under Shaolin
    routes = [r for r in routes if frozenset((r["from"], r["to"])) != frozenset(("poi_yuhuang", "poi_wuliang"))]

    # Add 16 missing adjacent real-world corridors (eliminating 3x-8x detours & dead ends)
    existing_pairs = {frozenset((r["from"], r["to"])) for r in routes}
    extra_real_routes = [
        # 中州—桓州交界
        ("poi_shaolin", "poi_yuhuang", "imperial_road", "少林玉皇官道"),
        ("poi_longyan", "poi_qinshan", "mountain_trail", "秦州翻山古道"),
        ("poi_longyan", "poi_yedu", "imperial_road", "秦桓官道"),
        ("poi_yinghua", "poi_shaolin", "mountain_trail", "影华庵禅道"),
        # 江东水乡
        ("poi_guangling", "poi_wenan", "river_waterway", "广陵文安水路"),
        ("poi_hechuan", "poi_wenan", "river_waterway", "合川文安运河"),
        ("poi_guangling", "poi_changchuan", "imperial_road", "广陵长川官道"),
        # 北周—草原边缘
        ("poi_motu", "poi_shijiabao", "mountain_trail", "北荒魔土古径"),
        ("poi_motu", "poi_yuyuan_snow", "mountain_trail", "魔土雪山险道"),
        ("poi_cangjian", "poi_lulong", "imperial_road", "北周藏剑官道"),
        ("poi_chunyang", "poi_cangjian", "mountain_trail", "纯阳藏剑山道"),
        ("poi_huamei", "poi_juyuan", "imperial_road", "巨原画眉官道"),
        ("poi_peijing", "poi_licheng", "imperial_road", "陪京黎城官道"),
        # 西域—南荒边缘
        ("poi_yongshenggu", "poi_luyang", "mountain_trail", "南荒永生古道"),
        ("poi_yuhai", "poi_luorihai", "mountain_trail", "瀚海落日沙道"),
        ("poi_yumenguan", "poi_ganzhou", "imperial_road", "玉门甘州官道"),
    ]
    added_cnt = 0
    for idx, (u_id, v_id, rtype, rlabel) in enumerate(extra_real_routes):
        key = frozenset((u_id, v_id))
        if key in existing_pairs or u_id not in poi_by_id or v_id not in poi_by_id:
            continue
        pa, pb = poi_by_id[u_id], poi_by_id[v_id]
        x1, y1, x2, y2 = pa["x"], pa["y"], pb["x"], pb["y"]
        mx, my = (x1 + x2) / 2.0, (y1 + y2) / 2.0
        dx, dy = x2 - x1, y2 - y1
        d = max(1.0, math.hypot(dx, dy))
        rid = f"rt_fix_{idx + 1:02d}"
        bend = min(75.0, d * 0.10) * (1 if (sum(ord(c) for c in rid) % 2 == 0) else -1)
        cx, cy = mx - dy / d * bend, my + dx / d * bend
        wps = []
        for s in range(13):
            t = s / 12.0
            wps.append([
                round((1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t ** 2 * x2),
                round((1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t ** 2 * y2),
            ])
        dist_li = round(d * LI_PER_PX)
        spd = {"imperial_road": 260, "mountain_trail": 120, "river_waterway": 340, "sea_route": 420}.get(rtype, 200)
        routes.append({
            "id": rid,
            "from": u_id,
            "to": v_id,
            "from_plane": pa["plane"],
            "to_plane": pb["plane"],
            "type": rtype,
            "label": rlabel,
            "waypoints": wps,
            "distance_li": dist_li,
            "travel_days": round(dist_li / spd, 1),
        })
        existing_pairs.add(key)

        added_cnt += 1
    print(f"Route fix: dropped Wuliang<->Yuhuang cut-through, added {added_cnt}/{len(extra_real_routes)} adjacent corridors")
    snap_controls = {
        frozenset(("poi_wuliang", "poi_shaolin")): [(2460, 1460)],
        frozenset(("poi_shendu", "poi_maoling")): [(3540, 1650)],
        frozenset(("poi_hechuan", "poi_nanzhou")): [(3680, 2320), (3360, 2560)],
        frozenset(("poi_linhai", "poi_langya")): [(4960, 1745)],
        frozenset(("poi_jingbo", "poi_changmendao")): [(5080, 1210)],
    }
    for nrt in routes:
        key = frozenset((nrt["from"], nrt["to"]))
        if key in reclass_map:
            ntype, nlabel = reclass_map[key]
            nrt["type"] = ntype
            nrt["label"] = nlabel
            if nrt["distance_li"] > 0:
                spd = {"imperial_road": 260, "mountain_trail": 120, "river_waterway": 340, "sea_route": 420}.get(ntype, 200)
                nrt["travel_days"] = round(nrt["distance_li"] / spd, 1)
        if key in snap_controls and nrt["from"] in poi_by_id and nrt["to"] in poi_by_id:
            pa, pb = poi_by_id[nrt["from"]], poi_by_id[nrt["to"]]
            mids = snap_controls[key]
            chain = [(pa["x"], pa["y"])] + mids + [(pb["x"], pb["y"])]
            # Preserve orientation if from/to is reversed relative to our control ordering
            if nrt["from"] in ("poi_nanzhou", "poi_langya", "poi_changmendao", "poi_maoling", "poi_shaolin"):
                chain = [(pa["x"], pa["y"])] + list(reversed(mids)) + [(pb["x"], pb["y"])]
            nrt["waypoints"] = _interp_chain(chain, 13)

    # Inject 2 additional canon Small Worlds: 素女仙界 & 扶桑古树界 (16 -> 18)
    extra_sw_regions = [
        {
            "id": "sw_sunv_xianjie",
            "name": "素女仙界",
            "short_name": "素女仙界",
            "subtitle": "冰雪仙宫 · 广寒仙池 · 玄女冰峰",
            "entry_type": "东海离华岛界门",
            "layer": "small_world",
            "plane": "cosmos",
            "image_file_override": "sw_sunv_xianjie.jpg",
            "summary": "素女道与玄女传承所系之冰雪仙界，经东海离华岛界门出入，含素女冰雪仙宫、广寒仙池与玄女冰峰。",
            "cosmos_uv": list(COSMOS_POS["sw_sunv_xianjie"]),
            "box": [round(W * COSMOS_POS["sw_sunv_xianjie"][0] - 270), round(H * COSMOS_POS["sw_sunv_xianjie"][1] - 240), 540, 480],
        },
        {
            "id": "sw_fusang_yaojie",
            "name": "扶桑古树界",
            "short_name": "扶桑古树界",
            "subtitle": "妖族星域 · 树冠妖殿 · 金乌神火",
            "entry_type": "彼岸妖族星域门户",
            "layer": "small_world",
            "plane": "cosmos",
            "image_file_override": "sw_fusang_yaojie.jpg",
            "summary": "妖族彼岸星域核心，巨型扶桑古树贯通云海，树冠筑妖圣宫殿，周围悬浮仙岛神山与金乌神火。",
            "cosmos_uv": list(COSMOS_POS["sw_fusang_yaojie"]),
            "box": [round(W * COSMOS_POS["sw_fusang_yaojie"][0] - 270), round(H * COSMOS_POS["sw_fusang_yaojie"][1] - 240), 540, 480],
        },
    ]
    extra_sw_pois = [
        ("poi_sw_sunv_gate", "离华仙界门户", "sw_sunv_xianjie", "pass", "sect", "l2_mountain_gate", "第4卷第200章", "连接东海离华岛与素女仙界的白玉界门。", "外景—法身", "素女道"),
        ("poi_sw_sunv_palace", "素女冰雪仙宫", "sw_sunv_xianjie", "sect", "sect", "bldg_daoist_palace", "第4卷第205章", "素女道主与玄女一脉坐镇的核心冰玉仙宫。", "法身—传说", "素女道"),
        ("poi_sw_sunv_pool", "广寒仙池与水榭", "sw_sunv_xianjie", "city", "sect", "bldg_water_city", "第5卷第60章", "月华凝结之仙池莲苑，玄女静修感悟之所。", "法身—传说", "素女道"),
        ("poi_sw_sunv_peak", "玄女冰峰", "sw_sunv_xianjie", "dungeon", "ruin", "bldg_ancient_ruin", "第6卷第10章", "终年积雪的晶玉神峰，封存上古太阴玄女秘印。", "传说—造化", "素女道"),
        ("poi_sw_fusang_root", "扶桑神根界门", "sw_fusang_yaojie", "pass", "ruin", "l2_mountain_gate", "第6卷第15章", "由古树盘根交织而成的妖界入口。", "法身—传说", "妖族"),
        ("poi_sw_fusang_tree", "扶桑古树本体", "sw_fusang_yaojie", "sect", "sect", "bldg_jianmu_pillar", "第6卷第20章", "撑起妖族星域的金色神树主干，萦绕金乌神火。", "传说—彼岸", "妖族"),
        ("poi_sw_fusang_canopy", "树冠妖圣宫殿", "sw_fusang_yaojie", "imperial_city", "sect", "bldg_daoist_palace", "第6卷第40章", "群妖大圣与妖皇殿旧部议事的云端金殿。", "传说—造化", "妖族"),
        ("poi_sw_fusang_islands", "妖族仙岛神山", "sw_fusang_yaojie", "dungeon", "ruin", "bldg_sea_island", "第7卷第20章", "环绕古树云海运转的众多妖族浮岛洞天。", "法身—传说", "妖族"),
    ]
    existing_rids = {r["id"] for r in regions}
    for er in extra_sw_regions:
        if er["id"] not in existing_rids:
            regions.append(er)
            reg_plane[er["id"]] = "cosmos"
    reg_by_id = {r["id"]: r for r in regions}
    for pid, pname, rid, cat, layer, sk, ch, note, rtier, fac in extra_sw_pois:
        if pid in poi_by_id:
            continue
        lu, lv = SW_LOCAL_OVERRIDES[pid]
        bx, by, bw, bh = reg_by_id[rid]["box"]
        sp_path = f"../assets/v3/sprites/{sk}.png"
        if not (ROOT / "assets" / "v3" / "sprites" / f"{sk}.png").exists():
            sp_path = v5_sp(sk)
        np_obj = {
            "id": pid,
            "name": pname,
            "region_id": rid,
            "plane": "cosmos",
            "category": cat,
            "building_layer": layer,
            "sprite_key": sk,
            "sprite": sp_path,
            "sprite_scale": 0.92,
            "local_x": lu,
            "local_y": lv,
            "x": round(bx + bw * lu),
            "y": round(by + bh * lv),
            "first_chapter": ch,
            "canon_note": note,
            "realm_tier": rtier,
            "faction": fac,
            "tier": 2,
            "has_interior": False,
        }
        pois.append(np_obj)
        poi_by_id[pid] = np_obj
        pmap[pid] = np_obj

    extra_sw_links = [
        ("poi_sw_sunv_gate", "poi_sw_sunv_palace", "mountain_trail", "仙阶云路"),
        ("poi_sw_sunv_palace", "poi_sw_sunv_pool", "mountain_trail", "莲池曲径"),
        ("poi_sw_sunv_palace", "poi_sw_sunv_peak", "mountain_trail", "冰峰天梯"),
        ("poi_sw_fusang_root", "poi_sw_fusang_tree", "mountain_trail", "神根古道"),
        ("poi_sw_fusang_tree", "poi_sw_fusang_canopy", "mountain_trail", "金枝天阶"),
        ("poi_sw_fusang_tree", "poi_sw_fusang_islands", "mountain_trail", "云海浮桥"),
        ("poi_mw_hub", "poi_sw_sunv_gate", "dimensional_portal", "素女仙界门户"),
        ("poi_mw_hub", "poi_sw_fusang_root", "dimensional_portal", "扶桑星域界门"),
    ]
    if "poi_east_lihua" in poi_by_id:
        extra_sw_links.append(("poi_east_lihua", "poi_sw_sunv_gate", "dimensional_portal", "离华岛素女界门"))
    for idx, (u_id, v_id, rtype, rlabel) in enumerate(extra_sw_links):
        key = frozenset((u_id, v_id))
        if key in existing_pairs or u_id not in poi_by_id or v_id not in poi_by_id:
            continue
        pa, pb = poi_by_id[u_id], poi_by_id[v_id]
        routes.append({
            "id": f"rt_sw_extra_{idx + 1:02d}",
            "from": u_id,
            "to": v_id,
            "from_plane": pa["plane"],
            "to_plane": pb["plane"],
            "type": rtype,
            "label": rlabel,
            "waypoints": [[pa["x"], pa["y"]], [pb["x"], pb["y"]]],
            "distance_li": 0,
            "travel_days": 0.0,
        })
        existing_pairs.add(key)

    # Batch A: Add 2 prefecture calligraphy zones (秦州 / 甘州) + 5 missing canon plane/world POIs
    extra_pref_zones = [
        {
            "id": "zone_qinzhou",
            "name": "秦州·龙岩道",
            "short_name": "秦州",
            "layer": "real_world",
            "plane": "real",
            "zone_polygon": [[0.38, 0.49], [0.46, 0.49], [0.46, 0.59], [0.38, 0.59]],
            "summary": "大晋西向交通要冲，秦州龙岩城坐镇于此，扼守中原与西域瀚海之咽喉。",
        },
        {
            "id": "zone_ganzhou",
            "name": "甘州·渊海缺口",
            "short_name": "甘州",
            "layer": "real_world",
            "plane": "real",
            "zone_polygon": [[0.46, 0.52], [0.54, 0.52], [0.54, 0.60], [0.46, 0.60]],
            "summary": "大晋北方重州，紧邻华洲北与西州，洗剑阁坐落于甘州南、华洲北交界处。",
        },
    ]
    for ez in extra_pref_zones:
        if ez["id"] not in existing_rids:
            regions.append(ez)
            existing_rids.add(ez["id"])
            reg_plane[ez["id"]] = "real"

    if "poi_mw_hub" in poi_by_id:
        poi_by_id["poi_mw_hub"]["name"] = "彼岸星海总枢"

    extra_plane_pois = [
        # (id, name, region_id, plane, cat, layer, sk, u, v, local_uv, ch, note, rtier, fac)
        ("poi_u_xuehai", "九幽血海", "underworld_jiuyou", "underworld", "dungeon", "ruin", "prop_jiuyou_rift",
         UNDERWORLD_POS["poi_u_xuehai"][0], UNDERWORLD_POS["poi_u_xuehai"][1], None,
         "第7卷第20章", "九幽无尽污秽血海，魔潮与幽冥大能交锋之核心禁地（全书提及 330 次）。", "传说—彼岸", "九幽"),
        ("poi_h_yaochi", "九重天·瑶池", "heaven_nine_layers", "heaven", "sect", "sect", "bldg_langya_lake",
         HEAVEN_POS["poi_h_yaochi"][0], HEAVEN_POS["poi_h_yaochi"][1], None,
         "第6卷第35章", "太古天庭瑶池胜境，西王母与仙神宴会、因果布局之要地（全书提及 194 次）。", "传说—彼岸", "天庭"),
        ("poi_h_doushuai", "三十三天·兜率宫", "heaven_nine_layers", "heaven", "sect", "sect", "bldg_daoist_palace",
         HEAVEN_POS["poi_h_doushuai"][0], HEAVEN_POS["poi_h_doushuai"][1], None,
         "第6卷第50章", "道德天尊与人教道场，自诸天杂项拆出单列于九重天（全书提及 54 次）。", "造化—古老者", "道门"),
        ("poi_mw_jile", "西方极乐世界", "multiverse_worlds", "cosmos", "sect", "sect", "bldg_vajra_temple",
         None, None, (0.72, 0.34),
         "第7卷第40章", "阿弥陀佛与菩提古佛所居佛门彼岸净土，自诸天杂项拆出单列（全书提及 45 次）。", "造化—古老者", "佛门"),
        ("poi_donghai_longgong", "东海龙宫（水晶宫）", "zone_east_sea", "real", "dungeon", "ruin", "bldg_sea_island",
         0.87, 0.66, None,
         "第4卷第208章", "深藏东海碧波之下的水族龙宫与水晶宫遗迹，与海眼妖皇殿遥相呼应。", "外景—法身", "东海"),
    ]
    for pid, pname, rid, pl, cat, layer, sk, u, v, local_uv, ch, note, rtier, fac in extra_plane_pois:
        if pid in poi_by_id:
            continue
        sp_path = f"../assets/v3/sprites/{sk}.png"
        if not (ROOT / "assets" / "v3" / "sprites" / f"{sk}.png").exists():
            sp_path = v5_sp(sk)
        if pl == "cosmos" and local_uv:
            bx, by, bw, bh = reg_by_id[rid]["box"]
            lu, lv = local_uv
            px, py = round(bx + bw * lu), round(by + bh * lv)
        else:
            lu, lv = None, None
            if pl == "real" and pid in REAL_POS_OVERRIDES:
                u, v = REAL_POS_OVERRIDES[pid]
            px, py = round(W * u), round(H * v)
        np_obj = {
            "id": pid,
            "name": pname,
            "region_id": rid,
            "plane": pl,
            "category": cat,
            "building_layer": layer,
            "sprite_key": sk,
            "sprite": sp_path,
            "sprite_scale": 0.96,
            "x": px,
            "y": py,
            "first_chapter": ch,
            "canon_note": note,
            "realm_tier": rtier,
            "faction": fac,
            "tier": 1 if pl != "real" else 2,
            "has_interior": False,
        }
        if lu is not None:
            np_obj["local_x"] = lu
            np_obj["local_y"] = lv
        pois.append(np_obj)
        poi_by_id[pid] = np_obj
        pmap[pid] = np_obj

    extra_plane_links = [
        ("poi_u_huangquan", "poi_u_xuehai", "mountain_trail", "黄泉血河"),
        ("poi_u_xuehai", "poi_u_redmt", "mountain_trail", "魔潮血径"),
        ("poi_h_pantao", "poi_h_yaochi", "mountain_trail", "蟠桃瑶池路"),
        ("poi_h_sansheng", "poi_h_yaochi", "mountain_trail", "云廊天路"),
        ("poi_h_sansheng", "poi_h_doushuai", "mountain_trail", "三十三天道"),
        ("poi_h_doushuai", "poi_h_jianmu", "mountain_trail", "建木仙阶"),
        ("poi_mw_hub", "poi_mw_jile", "dimensional_portal", "极乐彼岸门户"),
        ("poi_lihuadao", "poi_donghai_longgong", "sea_route", "东海潜航"),
        ("poi_donghai_longgong", "poi_haiyan", "sea_route", "海眼暗流"),
    ]
    for idx, (u_id, v_id, rtype, rlabel) in enumerate(extra_plane_links):
        key = frozenset((u_id, v_id))
        if key in existing_pairs or u_id not in poi_by_id or v_id not in poi_by_id:
            continue
        pa, pb = poi_by_id[u_id], poi_by_id[v_id]
        routes.append({
            "id": f"rt_plane_extra_{idx + 1:02d}",
            "from": u_id,
            "to": v_id,
            "from_plane": pa["plane"],
            "to_plane": pb["plane"],
            "type": rtype,
            "label": rlabel,
            "waypoints": [[pa["x"], pa["y"]], [pb["x"], pb["y"]]],
            "distance_li": 0,
            "travel_days": 0.0,
        })
        existing_pairs.add(key)

    # Phase 3: Full 1,397-chapter Grok Geography & Town Expansion (42 POIs + 宁州 + 11 L2 buildings)
    if "zone_ningzhou" not in existing_rids:
        regions.append({
            "id": "zone_ningzhou",
            "name": "宁州",
            "short_name": "宁州",
            "layer": "real_world",
            "plane": "real",
            "zone_polygon": [[0.60, 0.56], [0.68, 0.56], [0.68, 0.65], [0.60, 0.65]],
            "summary": "大晋东部州域，卷三开篇及江芷微线索所涉地域（全书提及 21 次）。",
        })
        existing_rids.add("zone_ningzhou")
        reg_plane["zone_ningzhou"] = "real"

    full_geo_pois = [
        # --- 3 Real-World Towns / Cities ---
        ("poi_hongrizhen", "红日镇", "zone_huanzhou_longxi", "real", "city", "city", "l2_courtyard_quarters", 0.545, 0.655, None, "第1卷第81章", "孟奇下山后长期落脚的周郡边镇，市井、魔坟与齐正言线重要锚点（51次/29章）。", "蓄气—开窍", "大晋"),
        ("poi_shangying", "上营城", "zone_beizhou", "real", "city", "city", "bldg_prefecture_city", 0.54, 0.25, None, "第4卷第260章", "北地边城重镇，孟奇北行刷声望与军镇交接之所。", "外景—法身", "北周"),
        ("poi_luocheng", "罗城", "zone_zhongzhou", "real", "city", "city", "bldg_water_city", 0.550, 0.495, None, "第6卷第76章", "碧月剑仙、调虎离山等情节反复出现的城池，近神都京畿（19次/17章）。", "法身—传说", "大晋"),
        # --- 7 East Sea & Overseas Islands ---
        ("poi_shijuedao", "十绝岛", "zone_east_sea", "real", "dungeon", "ruin", "bldg_sea_island", 0.96, 0.62, None, "第6卷第40章", "海外仙岛，夜帝与十绝阵核心舞台（31次/11章）。", "法身—传说", "海外"),
        ("poi_qianlidao", "潜离岛", "zone_east_sea", "real", "dungeon", "ruin", "bldg_sea_island", 0.89, 0.47, None, "第4卷第115章", "东海岛屿，何九灵堂异变发生地（13次/6章）。", "外景", "东海"),
        ("poi_changhuadao", "长华岛", "zone_east_sea", "real", "dungeon", "ruin", "bldg_sea_island", 0.95, 0.45, None, "第6卷第39章", "海外仙境岛屿，承接十绝岛前后航线（12次/4章）。", "法身", "海外"),
        ("poi_tianyidao", "天一岛", "zone_east_sea", "real", "dungeon", "ruin", "bldg_sea_island", 0.96, 0.55, None, "第6卷第80章", "扶桑古树与炼制之事所在海外岛屿。", "法身—传说", "海外"),
        ("poi_chixiadao", "赤霞岛", "zone_east_sea", "real", "dungeon", "ruin", "bldg_sea_island", 0.93, 0.36, None, "第6卷第42章", "海外岛链配岛，夜帝一线所涉。", "法身", "海外"),
        ("poi_guijianchou", "鬼见愁岛", "zone_east_sea", "real", "dungeon", "ruin", "bldg_sea_island", 0.86, 0.82, None, "第6卷第52章", "东海之约与血月异象所在之险岛。", "法身—传说", "东海"),
        ("poi_xiaodao", "霄岛", "zone_east_sea", "real", "dungeon", "ruin", "bldg_sea_island", 0.948, 0.695, None, "第6卷第38章", "跨卷反复出现的海外仙岛，紧邻三霄岛（38次/24章）。", "法身—造化", "海外"),
        # --- 9 Real-World Mountains / Rivers / Lakes ---
        ("poi_dangshan", "砀山", "zone_zhongzhou", "real", "dungeon", "ruin", "bldg_ancient_ruin", 0.49, 0.47, None, "第3卷第180章", "中原名山，跨卷多次出现（42次/9章）。", "外景—法身", "中原"),
        ("poi_yanyushan", "烟雨山", "zone_jiangdong", "real", "dungeon", "ruin", "bldg_ancient_ruin", 0.695, 0.492, None, "第3卷第150章", "江东名山，郢城西北、越湖左近（14次/10章）。", "外景", "江东"),
        ("poi_longyanshan", "龙岩山", "zone_qinzhou", "real", "dungeon", "ruin", "bldg_ancient_ruin", 0.40, 0.56, None, "第3卷第183章", "秦州龙岩城外险山，人榜排位与将计就计发生地。", "外景", "秦州"),
        ("poi_nujiang", "怒江", "zone_south_wildlands", "real", "pass", "ruin", "prop_stone_bridge", 0.52, 0.79, None, "第4卷第200章", "南境湍急大江，顽石真人请托与神魔传闻所涉（19次/10章）。", "外景—法身", "南荒"),
        ("poi_dixianhu", "地仙湖", "zone_beizhou", "real", "dungeon", "ruin", "bldg_langya_lake", 0.475, 0.335, None, "第4卷第210章", "北周陪京曹氏地仙湖，紧邻陪京（原文「陪京地仙湖」）。", "外景—法身", "北周"),
        ("poi_tianzhushan", "天柱山", "zone_zhongzhou", "real", "dungeon", "ruin", "bldg_ancient_ruin", 0.495, 0.425, None, "第6卷第110章", "不死妖神一线所在巍峨神山（20次/7章）。", "法身—传说", "中原"),
        ("poi_meishan", "梅山", "zone_beizhou", "real", "dungeon", "ruin", "bldg_ancient_ruin", 0.60, 0.24, None, "第6卷第120章", "大能余波与梅山一脉因果所涉之山。", "法身—传说", "北周"),
        ("poi_fahualin", "法华林", "zone_zhongzhou", "real", "dungeon", "ruin", "bldg_liuli_pagoda", 0.475, 0.465, None, "第7卷第45章", "一身挡四使大战发生之佛门古林，近神都与少林（21次/11章）。", "法身—传说", "佛门"),
        ("poi_chengtianshan", "撑天神山", "zone_kunlun_snow", "real", "dungeon", "ruin", "bldg_jianmu_pillar", 0.14, 0.24, None, "第7卷第60章", "历经波劫与四剑并立所涉之太古神山。", "传说—造化", "上古"),
        # --- 11 Real-World Sects / Estates / Ruins ---
        ("poi_xueshengong", "雪神宫", "zone_steppe", "real", "sect", "sect", "bldg_daoist_palace", 0.38, 0.14, None, "第1卷第58章", "北地古老宫观势力，关联十二相神与雪神掌（64次/21章）。", "外景—法身", "北地"),
        ("poi_jinguangdong", "金光洞", "zone_kunlun_snow", "real", "dungeon", "ruin", "l2_secret_cave", 0.21, 0.20, None, "第4卷第91章", "玉虚一脉洞府遗迹（57次/21章）。", "外景—法身", "道门"),
        ("poi_jushenzhuang", "聚神庄", "sw_zhenwu_tomb", "cosmos", "clan", "clan", "l2_courtyard_quarters", None, None, (0.15, 0.22), "第3卷第145章", "九乡世界外围核心庄院，皇甫庄主与皇甫夫人坐镇，第3卷「再入九乡」与第4卷「重返九乡」主舞台（52次/16章）。", "外景—法身", "九乡"),
        ("poi_xingyunzhuang", "兴云庄", "zone_jiangdong", "real", "clan", "clan", "l2_courtyard_quarters", 0.708, 0.508, None, "第3卷第237章", "兴云之宴与十里天秀发生地，位于越湖烟雨山左近（38次/19章）。", "外景", "世家"),
        ("poi_huangfuzhuang", "皇甫庄", "sw_zhenwu_tomb", "cosmos", "clan", "clan", "l2_courtyard_quarters", None, None, (0.38, 0.27), "第3卷第223章", "九乡世界皇甫家外院，第3卷雪夜与神宵矛法一线舞台（22次/7章）。", "外景—法身", "九乡"),
        ("poi_sw_zhenwu_tomb_yuexiang", "月之乡·洗月居", "sw_zhenwu_tomb", "cosmos", "sect", "sect", "bldg_langya_lake", None, None, (0.42, 0.79), "第3卷第222章", "九乡之一，洗月先生与洗月真人一脉所在，牵动聚神庄联姻与玄武佩之争。", "外景—法身", "九乡"),
        ("poi_sw_zhenwu_tomb_tianxiang", "天之乡·九乡仙地", "sw_zhenwu_tomb", "cosmos", "sect", "sect", "bldg_daoist_palace", None, None, (0.64, 0.19), "第3卷第224章", "九乡仙乡之首，天之乡主人与秦卿一线所在，遥应真武疑冢秘境。", "外景—法身", "九乡"),
        ("poi_yuanjuesi", "圆觉寺", "zone_zhongzhou", "real", "sect", "sect", "bldg_liuli_pagoda", 0.538, 0.445, None, "第3卷第110章", "神都京畿佛门古刹（11次/3章）。", "外景", "佛门"),
        ("poi_huguoguan", "护国观", "zone_zhongzhou", "real", "sect", "sect", "bldg_daoist_palace", 0.565, 0.468, None, "第6卷第180章", "大晋皇朝护国道观，位于神都正东郊（原文「京城东面的护国观」）。", "法身—传说", "大晋"),
        ("poi_dasheng_yifu", "大圣遗府", "zone_south_wildlands", "real", "dungeon", "ruin", "bldg_ancient_ruin", 0.545, 0.775, None, "第7卷第55章", "九头大圣一线之古老妖族遗府，南州北缘。", "传说—造化", "妖族"),
        ("poi_jiutouchong_dong", "九头虫洞府", "zone_south_wildlands", "real", "dungeon", "ruin", "l2_secret_cave", 0.56, 0.82, None, "第7卷第58章", "九头大圣遗藏洞府。", "法身—传说", "妖族"),
        ("poi_qinghui_shimiao", "青灰石庙", "zone_hanhai", "real", "dungeon", "ruin", "bldg_ancient_ruin", 0.235, 0.575, None, "第7卷第68章", "瀚海险地神秘古老石庙（16次/5章）。", "传说—彼岸", "未知"),
        ("poi_yuqinggong", "玉清宫", "zone_kunlun_snow", "real", "sect", "sect", "bldg_daoist_palace", 0.165, 0.185, None, "第6卷第1章", "道门玉清一脉圣地宫观，紧邻昆仑玉虚宫（14次/7章）。", "造化—彼岸", "道门"),
        # --- 8 Cosmos / Multiverse Nodes ---
        ("poi_mw_wanjie_mall", "万界商城", "multiverse_samsara", "cosmos", "city", "city", "bldg_imperial_capital", None, None, (0.24, 0.28), "第6卷第151章", "贯穿卷6–9的跨界交易枢纽，附万界论坛与武林驿（49次/26章）。", "全境", "诸天"),
        ("poi_mw_28realms", "二十八界", "multiverse_worlds", "cosmos", "dungeon", "ruin", "bldg_ancient_ruin", None, None, (0.14, 0.22), "第6卷第40章", "诸天二十八界格局节点（50次/31章）。", "法身—彼岸", "诸天"),
        ("poi_mw_liuli", "琉璃世界", "multiverse_worlds", "cosmos", "sect", "sect", "bldg_vajra_temple", None, None, (0.88, 0.78), "第4卷第230章", "佛门药师琉璃净土（19次/16章）。", "造化—彼岸", "佛门"),
        ("poi_mw_feixiang", "非想界", "multiverse_worlds", "cosmos", "sect", "sect", "bldg_daoist_palace", None, None, (0.12, 0.80), "第6卷第190章", "佛门天界之一（11次/8章）。", "传说—彼岸", "佛门"),
        ("poi_mw_emeng", "噩梦世界", "multiverse_dungeons", "cosmos", "dungeon", "ruin", "prop_jiuyou_rift", None, None, (0.68, 0.32), "第7卷第42章", "六道轮回高危噩梦副本（26次/5章）。", "法身—传说", "六道"),
        ("poi_mw_kunlunjie", "昆仑界", "multiverse_worlds", "cosmos", "sect", "sect", "bldg_daoist_palace", None, None, (0.44, 0.08), "第8卷第10章", "新纪元昆仑位面（14次/10章）。", "传说—彼岸", "玉虚"),
        ("poi_mw_xumishan", "须弥山", "multiverse_worlds", "cosmos", "sect", "sect", "bldg_liuli_pagoda", None, None, (0.92, 0.08), "第3卷第190章", "佛门宇宙神山（14次/13章）。", "造化—彼岸", "佛门"),
        ("poi_mw_suse", "素色云界", "multiverse_worlds", "cosmos", "dungeon", "ruin", "bldg_daoist_palace", None, None, (0.52, 0.92), "第7卷第120章", "后期特殊界域（12次/8章）。", "传说—彼岸", "道门"),
        # --- 4 Underworld Nodes ---
        ("poi_u_minghai", "冥海", "underworld_jiuyou", "underworld", "dungeon", "ruin", "bldg_sea_island", UNDERWORLD_POS["poi_u_minghai"][0], UNDERWORLD_POS["poi_u_minghai"][1], None, "第1卷第15章", "九幽幽冥之海，贯通全书多卷（36次/25章）。", "法身—彼岸", "九幽"),
        ("poi_u_xuehuang", "血黄长河", "underworld_jiuyou", "underworld", "dungeon", "ruin", "prop_jiuyou_rift", UNDERWORLD_POS["poi_u_xuehuang"][0], UNDERWORLD_POS["poi_u_xuehuang"][1], None, "第4卷第280章", "幽冥血黄长河（23次/14章）。", "传说—彼岸", "九幽"),
        ("poi_u_suming", "宿命之河", "underworld_jiuyou", "underworld", "dungeon", "ruin", "bldg_jianmu_pillar", UNDERWORLD_POS["poi_u_suming"][0], UNDERWORLD_POS["poi_u_suming"][1], None, "第7卷第80章", "牵涉众生宿命与一线生机之神秘长河（41次/6章）。", "造化—彼岸", "九幽"),
        ("poi_u_mengjing", "梦境地府", "underworld_jiuyou", "underworld", "dungeon", "ruin", "bldg_ancient_ruin", UNDERWORLD_POS["poi_u_mengjing"][0], UNDERWORLD_POS["poi_u_mengjing"][1], None, "第6卷第160章", "王家隐脉与地府幻境交汇处。", "法身—造化", "九幽"),
    ]
    for pid, pname, rid, pl, cat, layer, sk, u, v, local_uv, ch, note, rtier, fac in full_geo_pois:
        if pid in poi_by_id or rid not in reg_by_id:
            continue
        sp_path = f"../assets/v3/sprites/{sk}.png"
        if not (ROOT / "assets" / "v3" / "sprites" / f"{sk}.png").exists():
            sp_path = v5_sp(sk)
        if pl == "cosmos" and local_uv:
            bx, by, bw, bh = reg_by_id[rid]["box"]
            lu, lv = local_uv
            px, py = round(bx + bw * lu), round(by + bh * lv)
        else:
            lu, lv = None, None
            if pl == "real" and pid in REAL_POS_OVERRIDES:
                u, v = REAL_POS_OVERRIDES[pid]
            px, py = round(W * u), round(H * v)
        np_obj = {
            "id": pid,
            "name": pname,
            "region_id": rid,
            "plane": pl,
            "category": cat,
            "building_layer": layer,
            "sprite_key": sk,
            "sprite": sp_path,
            "sprite_scale": 0.84 if pl == "real" else 0.90,
            "x": px,
            "y": py,
            "first_chapter": ch,
            "canon_note": note,
            "realm_tier": rtier,
            "faction": fac,
            "tier": 2,
            "has_interior": False,
        }
        if lu is not None:
            np_obj["local_x"] = lu
            np_obj["local_y"] = lv
        pois.append(np_obj)
        poi_by_id[pid] = np_obj
        pmap[pid] = np_obj

    full_geo_links = [
        ("poi_u_huangquan", "poi_u_minghai", "mountain_trail", "黄泉入冥海"),
        ("poi_u_minghai", "poi_u_xuehai", "mountain_trail", "冥海血潮"),
        ("poi_u_xuehai", "poi_u_xuehuang", "mountain_trail", "血黄支流"),
        ("poi_u_xuehuang", "poi_u_suming", "mountain_trail", "宿命之渡"),
        ("poi_u_suming", "poi_u_mengjing", "mountain_trail", "梦境幽径"),
        ("poi_u_mengjing", "poi_u_dizang", "mountain_trail", "净土接引"),
        ("poi_ms_plaza", "poi_mw_wanjie_mall", "dimensional_portal", "万界商城传送"),
        ("poi_mw_hub", "poi_mw_28realms", "dimensional_portal", "二十八界通道"),
        ("poi_mw_hub", "poi_mw_liuli", "dimensional_portal", "琉璃净土"),
        ("poi_mw_hub", "poi_mw_feixiang", "dimensional_portal", "非想天界"),
        ("poi_mw_hub", "poi_mw_kunlunjie", "dimensional_portal", "昆仑界门"),
        ("poi_mw_hub", "poi_mw_xumishan", "dimensional_portal", "须弥佛国"),
        ("poi_mw_hub", "poi_mw_suse", "dimensional_portal", "素色云界"),
        ("poi_donghai_jianzhuang", "poi_qianlidao", "sea_route", "潜离航线"),
        ("poi_sanxiandao", "poi_shijuedao", "sea_route", "十绝航道"),
        ("poi_shijuedao", "poi_tianyidao", "sea_route", "天一航线"),
        ("poi_shijuedao", "poi_xiaodao", "sea_route", "霄岛航线"),
        ("poi_sanxiandao", "poi_changhuadao", "sea_route", "长华航线"),
        ("poi_tieyilou", "poi_chixiadao", "sea_route", "赤霞航线"),
        ("poi_haiyan", "poi_guijianchou", "sea_route", "鬼见愁海域"),
        # Connect all 22 previously isolated real-world POIs into 1 canon-aligned connected network
        ("poi_chengtianshan", "poi_weishan", "mountain_trail", "撑天神山古道"),
        ("poi_dangshan", "poi_shendu", "imperial_road", "砀山官道"),
        ("poi_dangshan", "poi_shaolin", "mountain_trail", "砀山少林道"),
        ("poi_dasheng_yifu", "poi_nanzhou", "mountain_trail", "大圣遗府南州径"),
        ("poi_dasheng_yifu", "poi_nujiang", "mountain_trail", "大圣怒江径"),
        ("poi_dixianhu", "poi_peijing", "imperial_road", "陪京地仙湖道"),
        ("poi_fahualin", "poi_shaolin", "mountain_trail", "法华林佛径"),
        ("poi_ganzhou", "poi_xijiange", "imperial_road", "甘州洗剑道"),
        ("poi_hongrizhen", "poi_xijiange", "imperial_road", "红日镇洗剑道"),
        ("poi_hongrizhen", "poi_zhenwu", "imperial_road", "红日镇真武道"),
        ("poi_huamei", "poi_lulong", "imperial_road", "画眉卢龙道"),
        ("poi_huguoguan", "poi_shendu", "imperial_road", "神都东郊护国道"),
        ("poi_jinguangdong", "poi_weishan", "mountain_trail", "金光洞山径"),
        ("poi_jiutouchong_dong", "poi_xueyijiao", "mountain_trail", "九头虫荒山径"),
        ("poi_jushenzhuang", "poi_huangfuzhuang", "mountain_trail", "九乡雪夜山道"),
        ("poi_jushenzhuang", "poi_sw_zhenwu_tomb_valley", "mountain_trail", "聚神庄红河谷径"),
        ("poi_sw_zhenwu_tomb_yuexiang", "poi_sw_zhenwu_tomb_valley", "mountain_trail", "月之乡山道"),
        ("poi_sw_zhenwu_tomb_tianxiang", "poi_huangfuzhuang", "mountain_trail", "天之乡仙道"),
        ("poi_luocheng", "poi_shendu", "imperial_road", "罗城神都官道"),
        ("poi_meishan", "poi_chunyang", "mountain_trail", "梅山纯阳径"),
        ("poi_nujiang", "poi_nanzhou", "mountain_trail", "怒江南州古道"),
        ("poi_qinghui_shimiao", "poi_tanhan", "mountain_trail", "青灰石庙沙径"),
        ("poi_shangying", "poi_changle", "imperial_road", "上营城长乐道"),
        ("poi_tianzhushan", "poi_shuiyue", "mountain_trail", "天柱山云径"),
        ("poi_xingyunzhuang", "poi_yanyushan", "imperial_road", "兴云庄越湖道"),
        ("poi_xingyunzhuang", "poi_yingcheng", "imperial_road", "兴云庄郢城道"),
        ("poi_xueshengong", "poi_bayangu", "mountain_trail", "雪神宫雪道"),
        ("poi_yanyushan", "poi_yingcheng", "mountain_trail", "烟雨山郢城径"),
        ("poi_yuanjuesi", "poi_shendu", "imperial_road", "圆觉寺官道"),
        ("poi_yuqinggong", "poi_yuxugong", "mountain_trail", "玉清玉虚仙道"),
    ]
    for idx, (u_id, v_id, rtype, rlabel) in enumerate(full_geo_links):
        key = frozenset((u_id, v_id))
        if key in existing_pairs or u_id not in poi_by_id or v_id not in poi_by_id:
            continue
        pa, pb = poi_by_id[u_id], poi_by_id[v_id]
        routes.append({
            "id": f"rt_geo_full_{idx + 1:02d}",
            "from": u_id,
            "to": v_id,
            "from_plane": pa["plane"],
            "to_plane": pb["plane"],
            "type": rtype,
            "label": rlabel,
            "waypoints": [[pa["x"], pa["y"]], [pb["x"], pb["y"]]],
            "distance_li": 0,
            "travel_days": 0.0,
        })
        existing_pairs.add(key)

    # Inject 11 additional canon buildings into existing L2 interior maps (deduped by name)
    extra_l2_bldgs = {
        "poi_shendu": [
            {"id": "sd_jinwangfu", "name": "晋王府", "layer": "clan", "sprite": v5_sp("l2_imperial_yamen"), "scale": 0.88, "u": 0.24, "v": 0.66, "first_chapter": "第3卷第323章", "desc": "大晋三皇子晋王赵恒在神都府邸（25次/11章）。"},
            {"id": "sd_taizifu", "name": "太子府", "layer": "clan", "sprite": v5_sp("l2_imperial_yamen"), "scale": 0.88, "u": 0.74, "v": 0.22, "first_chapter": "第3卷第29章", "desc": "神都东宫太子府邸，夺嫡风波核心。"},
            {"id": "sd_sihuangzi", "name": "四皇子府", "layer": "clan", "sprite": v5_sp("l2_courtyard_quarters"), "scale": 0.84, "u": 0.80, "v": 0.44, "first_chapter": "第3卷第30章", "desc": "大晋四皇子府邸。"},
            {"id": "sd_weiwangfu", "name": "魏王府", "layer": "clan", "sprite": v5_sp("l2_courtyard_quarters"), "scale": 0.86, "u": 0.09, "v": 0.45, "first_chapter": "第3卷第88章", "desc": "神都魏王府邸，跨卷多次出现。"},
            {"id": "sd_shenwei", "name": "神威侯府", "layer": "clan", "sprite": v5_sp("l2_courtyard_quarters"), "scale": 0.84, "u": 0.91, "v": 0.56, "first_chapter": "第3卷第165章", "desc": "神威侯府邸，负尽狂名一线。"},
            {"id": "sd_huanhou", "name": "桓侯府", "layer": "clan", "sprite": v5_sp("l2_courtyard_quarters"), "scale": 0.84, "u": 0.36, "v": 0.88, "first_chapter": "第3卷第329章", "desc": "神都桓侯府邸，圣皇魔令一线。"},
            {"id": "sd_qinzheng", "name": "勤政殿", "layer": "city", "sprite": v5_sp("l2_main_hall"), "scale": 0.90, "u": 0.58, "v": 0.28, "first_chapter": "第3卷第36章", "desc": "神都宫城内大晋天子批政之殿。"},
            {"id": "sd_liushoufu", "name": "留守府", "layer": "city", "sprite": v5_sp("l2_imperial_yamen"), "scale": 0.86, "u": 0.26, "v": 0.22, "first_chapter": "第3卷第282章", "desc": "官署重府，大宁与异人一线所涉（29次/12章）。"},
        ],
        "poi_shaolin": [
            {"id": "sl_yanwu", "name": "演武大殿", "layer": "sect", "sprite": v5_sp("l2_dharma_hall"), "scale": 0.90, "u": 0.48, "v": 0.70, "first_chapter": "第1卷第21章", "desc": "少林弟子比武较技与武学演练大殿（18次/4章）。"},
        ],
        "poi_langya": [
            {"id": "ly_ruanfu", "name": "阮府", "layer": "clan", "sprite": v5_sp("l2_imperial_yamen"), "scale": 0.92, "u": 0.68, "v": 0.56, "first_chapter": "第3卷第17章", "desc": "琅琊阮氏核心府邸，阮玉书家族所在。"},
        ],
        "poi_yuxugong": [
            {"id": "yx_yuqing", "name": "玉清殿", "layer": "sect", "sprite": v5_sp("bldg_daoist_palace"), "scale": 0.94, "u": 0.50, "v": 0.26, "first_chapter": "第7卷第22章", "desc": "玉虚宫核心道殿，元始一脉无上法理所在（32次/17章）。"},
        ],
    }
    for tpid, new_bs in extra_l2_bldgs.items():
        im = interiors.get(tpid)
        if not im:
            continue
        existing_bnames = {b.get("name", "") for b in im.get("buildings", [])}
        for nb in new_bs:
            if nb["name"] not in existing_bnames:
                im.setdefault("buildings", []).append(nb)
                existing_bnames.add(nb["name"])

    # Merge non-verbatim canon metadata enrichment (if generated)
    enrich_path = ROOT / "data" / "canon_enrichment.json"
    if enrich_path.exists():
        enrich = json.loads(enrich_path.read_text(encoding="utf-8"))
        for r in regions:
            e = enrich.get(r["id"])
            if e:
                r["mentions"] = e.get("mentions", 0)
                r["volumes"] = e.get("volumes", [])
                r["key_figures"] = e.get("key_figures", [])
                r["chapter_events"] = e.get("chapter_events", [])
        for p in pois:
            e = enrich.get(p["id"])
            if e:
                p["mentions"] = e.get("mentions", 0)
                p["volumes"] = e.get("volumes", [])
                p["key_figures"] = e.get("key_figures", [])
                p["chapter_events"] = e.get("chapter_events", [])
        for pid, im in interiors.items():
            for b in im.get("buildings", []):
                e = enrich.get(b["id"])
                if e:
                    b["mentions"] = e.get("mentions", 0)
                    b["volumes"] = e.get("volumes", [])
                    b["key_figures"] = e.get("key_figures", [])
                    b["chapter_events"] = e.get("chapter_events", [])

    # Final bespoke sprite override pass so extra/SW/underworld POIs also pick up bespoke_<id>.png automatically
    for p in pois:
        bp = ROOT / "assets" / "v6_bespoke" / "sprites" / f"bespoke_{p['id']}.png"
        if bp.exists():
            p["sprite_key"] = f"bespoke_{p['id']}"
            p["sprite"] = f"../assets/v6_bespoke/sprites/bespoke_{p['id']}.png"
            p["sprite_scale"] = max(p.get("sprite_scale", 1.0), 1.12)
    # Final bespoke L2 building override pass
    for pid, im in interiors.items():
        for b in im.get("buildings", []):
            bp_scoped = ROOT / "assets" / "v6_bespoke" / "sprites" / f"bespoke_l2_{pid}_{b['id']}.png"
            bp = bp_scoped if bp_scoped.exists() else (ROOT / "assets" / "v6_bespoke" / "sprites" / f"bespoke_l2_{b['id']}.png")
            if bp.exists():
                b["sprite"] = f"../assets/v6_bespoke/sprites/{bp.name}"

    props = build_v5_plane_props()
    sw_props = build_sw_props(regions)

    OUT_INDEX.write_text(json.dumps({
        "version": "5.0",
        "title": "一世之尊 · v5.0 五倍资产扩产 · 三层真实界与诸天星海",
        "scale_note": "真实界全屏画幅 6144×3456（东西约 12,900 里，2.1 里/像素）",
        "regions": regions,
    }, ensure_ascii=False, indent=2), encoding="utf-8")

    graph = {
        "version": "5.0",
        "canvas_width": W,
        "canvas_height": H,
        "li_per_px": LI_PER_PX,
        "continent_box": [0, 0, W, H],
        "eras": ERAS,
        "pois": pois,
        "routes": routes,
        "props": props,
        "sw_props": sw_props,
        "interior_maps": interiors,
        "factions": factions,
        "loot_and_manuals": loot,
    }
    OUT_GRAPH.write_text(json.dumps(graph, ensure_ascii=False, indent=2), encoding="utf-8")

    payload = {
        "meta": {
            "version": "5.0",
            "title": "一世之尊 · 舆图志",
            "subtitle": f"200 套 RGBA 资产 · {len(interiors)} 座 L2 规划内图 · {len(props)} 环境微件 · 16 小世界全填充",
            "scale_note": "真实界全屏画幅 6144×3456（东西约 12,900 里 · 2.1 里/像素）",
            "canvas_width": W,
            "canvas_height": H,
            "li_per_px": LI_PER_PX,
            "continent_box": [0, 0, W, H],
            "tile_size": 256,
            "max_zoom": 5,
            "pyramid_span": 8192,
        },
        "eras": ERAS,
        "regions": regions,
        "pois": pois,
        "routes": routes,
        "props": props,
        "sw_props": sw_props,
        "interior_maps": interiors,
        "factions": factions,
        "loot_and_manuals": loot,
        "layer_counts": {
            "city": sum(1 for p in pois if p["building_layer"] == "city"),
            "sect": sum(1 for p in pois if p["building_layer"] == "sect"),
            "clan": sum(1 for p in pois if p["building_layer"] == "clan"),
            "ruin": sum(1 for p in pois if p["building_layer"] == "ruin"),
            "props": len(props),
            "interiors": len(interiors),
        },
    }
    OUT_WEB_DATA.write_text(
        "// Auto-generated by scripts/build_v4_world.py\n"
        f"window.WORLD_DATA = {json.dumps(payload, ensure_ascii=False)};\n",
        encoding="utf-8",
    )
    print(f"v5.0 BUILD OK: {len(regions)} zones | {len(pois)} POIs | {len(routes)} routes | {len(props)} plane props | {sum(len(v) for v in sw_props.values())} SW props | {len(interiors)} L2 interiors ({sum(len(v['buildings']) for v in interiors.values())} bldgs, {sum(len(v.get('props', [])) for v in interiors.values())} L2 props)")
    import sys
    _scripts_dir = str(Path(__file__).resolve().parent)
    if _scripts_dir not in sys.path:
        sys.path.insert(0, _scripts_dir)
    from build_asset_catalog import main as build_asset_catalog_main
    build_asset_catalog_main()


if __name__ == "__main__":
    main()
