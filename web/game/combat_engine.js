(function () {
  "use strict";

  var REALMS = [
    { id: 0, name: "蓄气", key: "xuqi_kaiqiao", mul: 0.72 },
    { id: 1, name: "开窍", key: "xuqi_kaiqiao", mul: 0.94 },
    { id: 2, name: "外景", key: "waijing", mul: 1.28 },
    { id: 3, name: "法身", key: "fashen", mul: 1.76 },
    { id: 4, name: "传说", key: "chuanshuo_zaohua_bian", mul: 2.34 },
    { id: 5, name: "造化", key: "chuanshuo_zaohua_bian", mul: 2.95 },
    { id: 6, name: "彼岸", key: "chuanshuo_zaohua_bian", mul: 3.60 }
  ];

  const BATTLEFIELDS = [
    { id: "shaolin", name: "莲台山 · 少林演武场", img: "../assets/regions/sw_shaohuashan.jpg", bonusCamp: "佛门圣地", note: "佛门攻防+6%" },
    { id: "imperial", name: "中州 · 皇城演武台", img: "../assets/regions/sw_jianhuang.jpg", bonusCamp: "大晋大周", note: "晋周攻防+6%" },
    { id: "xijiange", name: "华洲 · 洗剑阁寒潭", img: "../assets/regions/zone_huanzhou_longxi.jpg", bonusCamp: "世家江湖", note: "剑修精妙+8%" },
    { id: "guangling", name: "江东 · 广陵烟水畔", img: "../assets/regions/zone_jiangdong.jpg", bonusCamp: "玉虚主角团", note: "主角团迅疾+8%" },
    { id: "hanhai", name: "西域 · 死亡瀚海沙场", img: "../assets/regions/zone_hanhai.jpg", bonusCamp: "", note: "双方力道+6%" },
    { id: "biyou", name: "东海 · 碧游仙岛", img: "../assets/regions/sw_biyougong.jpg", bonusCamp: "世家江湖", note: "提气回复+18%" },
    { id: "kunlun", name: "昆仑 · 玉虚雪峰", img: "../assets/regions/zone_kunlun_snow.jpg", bonusCamp: "道门昆仑", note: "道门攻防+6%" },
    { id: "tianting", name: "九重天 · 南天门残骸", img: "../assets/regions/sw_xiyou_tianting.jpg", bonusCamp: "太古彼岸", note: "催破威力+10%" },
    { id: "jiuyou", name: "九幽 · 魔潮古岸", img: "../assets/regions/sw_jiuyou_mochao.jpg", bonusCamp: "魔门九幽", note: "魔门攻防+6%" },
    { id: "shenghuo", name: "诸天 · 圣火山烈焰台", img: "../assets/regions/sw_shenghuoshan.jpg", bonusCamp: "", note: "破绽概率+8%" },
    { id: "fusang", name: "诸天 · 扶桑古树金焰", img: "../assets/regions/sw_fusang_yaojie.jpg", bonusCamp: "", note: "架势回复+18%" },
    { id: "sunv", name: "诸天 · 素女云海瑶台", img: "../assets/regions/sw_sunv_xianjie.jpg", bonusCamp: "", note: "调息疗效+18%" },
  ];

  const CURATED_BOUNDS = {
    "孟奇": [0, 6], "江芷微": [0, 6], "顾小桑": [0, 6], "齐正言": [0, 6], "阮玉书": [0, 5],
    "赵恒": [0, 5], "张远山": [0, 4], "符真真": [0, 3], "清景": [0, 3], "何九": [1, 3],
    "杜怀伤": [1, 3], "高览": [2, 6], "韩广": [2, 5], "王思远": [2, 5], "王载": [2, 4],
    "陆大先生": [3, 4], "苏无名": [3, 5], "冲和": [3, 4], "空闻": [3, 4], "玄悲": [3, 3],
    "古尔多": [3, 5], "真慧": [3, 4], "魔佛": [3, 6], "霸王": [4, 5],
    "元始天尊": [6, 6], "道德天尊": [6, 6], "灵宝天尊": [6, 6], "阿弥陀佛": [6, 6],
    "如来": [6, 6], "菩提古佛": [6, 6], "天帝": [6, 6], "青帝": [6, 6],
    "无生老母": [6, 6], "金皇": [6, 6], "六道轮回之主": [6, 6], "冥皇": [6, 6],
    "后土": [6, 6], "女娲": [6, 6], "伏羲": [6, 6], "帝俊": [6, 6], "东皇太一": [6, 6],
    "紫微大帝": [6, 6], "酆都大帝": [6, 6], "太乙救苦天尊": [6, 6], "真武大帝": [6, 6],
  };

  function inferRealmBounds(ch) {
    if (CURATED_BOUNDS[ch.name]) return { min: CURATED_BOUNDS[ch.name][0], max: CURATED_BOUNDS[ch.name][1] };
    const r = String(ch.realm || "");
    let max = 1, min = 0;
    if (/道果|彼岸|古老者/.test(r)) { max = 6; min = ch.camp === "太古彼岸" ? 5 : 4; }
    else if (/人皇/.test(r)) { max = 6; min = 4; }
    else if (/造化/.test(r)) { max = 5; min = ch.camp === "太古彼岸" ? 4 : 3; }
    else if (/传说|陆地神仙/.test(r)) { max = 4; min = 3; }
    else if (/法身|天仙|大宗师/.test(r)) { max = 3; min = 2; }
    else if (/外景|宗师/.test(r)) { max = 2; min = 1; }
    else if (/开窍/.test(r)) { max = 1; min = 0; }
    else if (/蓄气/.test(r)) { max = 0; min = 0; }
    else if (ch.tier === "core") { max = 5; min = 0; }
    else if (ch.tier === "major") { max = 4; min = 2; }
    else if (ch.tier === "supporting") { max = 3; min = 1; }
    return { min, max };
  }

  var PARTS = [
    { id: "head", name: "头", weight: 14, innerMul: 1.15 },
    { id: "chest", name: "胸", weight: 26, innerMul: 1.25 },
    { id: "belly", name: "腹", weight: 22, innerMul: 1.20 },
    { id: "hand", name: "手", weight: 20, innerMul: 0.90 },
    { id: "foot", name: "足", weight: 18, innerMul: 0.85 }
  ];

  var DISTANCE_BANDS = [
    { id: "short", name: "近身", slot: "weaponShort", wepIdx: 0, min: 1.0, max: 3.2 },
    { id: "mid", name: "中距", slot: "weaponMid", wepIdx: 1, min: 2.4, max: 5.4 },
    { id: "long", name: "远距", slot: "weaponLong", wepIdx: 2, min: 4.4, max: 8.8 }
  ];

  var WEAPON_KITS = {
    blade: [
      { name: "拳掌寸劲", rangeMin: 1.0, rangeMax: 2.7, stances: ["崩", "拿", "点"], outerRatio: 0.72, innerRatio: 0.28 },
      { name: "本命宝刀", rangeMin: 2.2, rangeMax: 4.8, stances: ["劈", "撩", "崩"], outerRatio: 0.78, innerRatio: 0.22 },
      { name: "刀气飞刃", rangeMin: 4.4, rangeMax: 8.2, stances: ["劈", "点", "撩"], outerRatio: 0.45, innerRatio: 0.55 }
    ],
    sword: [
      { name: "随身短剑", rangeMin: 1.0, rangeMax: 2.8, stances: ["刺", "点", "拿"], outerRatio: 0.65, innerRatio: 0.35 },
      { name: "长锋青剑", rangeMin: 2.4, rangeMax: 5.0, stances: ["刺", "撩", "劈"], outerRatio: 0.68, innerRatio: 0.32 },
      { name: "御剑长虹", rangeMin: 4.6, rangeMax: 8.4, stances: ["刺", "点", "撩"], outerRatio: 0.40, innerRatio: 0.60 }
    ],
    qin: [
      { name: "玉簪指劲", rangeMin: 1.0, rangeMax: 2.8, stances: ["点", "拿", "刺"], outerRatio: 0.42, innerRatio: 0.58 },
      { name: "度人古琴", rangeMin: 3.4, rangeMax: 6.2, stances: ["音", "点", "撩"], outerRatio: 0.22, innerRatio: 0.78 },
      { name: "广寒仙音", rangeMin: 5.4, rangeMax: 8.8, stances: ["音", "点", "拿"], outerRatio: 0.14, innerRatio: 0.86 }
    ],
    staff: [
      { name: "金刚拳掌", rangeMin: 1.0, rangeMax: 2.6, stances: ["崩", "拿", "劈"], outerRatio: 0.70, innerRatio: 0.30 },
      { name: "少林禅杖", rangeMin: 2.2, rangeMax: 4.6, stances: ["劈", "崩", "撩"], outerRatio: 0.75, innerRatio: 0.25 },
      { name: "佛印遥击", rangeMin: 4.2, rangeMax: 7.8, stances: ["点", "音", "崩"], outerRatio: 0.32, innerRatio: 0.68 }
    ],
    palm: [
      { name: "贴身拿穴", rangeMin: 1.0, rangeMax: 2.8, stances: ["拿", "点", "崩"], outerRatio: 0.52, innerRatio: 0.48 },
      { name: "本命法印", rangeMin: 2.6, rangeMax: 5.4, stances: ["崩", "点", "劈"], outerRatio: 0.42, innerRatio: 0.58 },
      { name: "神通远击", rangeMin: 4.8, rangeMax: 8.6, stances: ["点", "音", "撩"], outerRatio: 0.26, innerRatio: 0.74 }
    ]
  };

  var FALLBACK_TIERS = {
    blade: {
      xuqi_kaiqiao: { cuipo: ["燃木刀法"], huti: ["铁布衫"], qingling: ["踏步提纵"], tiaoxi: ["吐纳调息"] },
      waijing: { cuipo: ["紫电狂刀"], huti: ["金钟罡气"], qingling: ["掠影步"], tiaoxi: ["活血归元"] },
      fashen: { cuipo: ["绝刀斩"], huti: ["不动明王身"], qingling: ["御空遁"], tiaoxi: ["法身自愈"] },
      chuanshuo_zaohua_bian: { cuipo: ["破灭一刀"], huti: ["混沌护道"], qingling: ["横渡虚空"], tiaoxi: ["一元复始"] }
    },
    sword: {
      xuqi_kaiqiao: { cuipo: ["长虹剑法"], huti: ["守中剑幕"], qingling: ["剑影步"], tiaoxi: ["剑心息气"] },
      waijing: { cuipo: ["青锋破空"], huti: ["太虚剑盾"], qingling: ["御风掠影"], tiaoxi: ["澄明调息"] },
      fashen: { cuipo: ["虚空剑域"], huti: ["无垢剑障"], qingling: ["一剑渡虚"], tiaoxi: ["剑意涤伤"] },
      chuanshuo_zaohua_bian: { cuipo: ["斩道一剑"], huti: ["万剑归宗"], qingling: ["剑光遁空"], tiaoxi: ["剑心不朽"] }
    },
    qin: {
      xuqi_kaiqiao: { cuipo: ["寒鸦惊弦"], huti: ["清音障"], qingling: ["凌波步"], tiaoxi: ["静心曲"] },
      waijing: { cuipo: ["十面埋伏"], huti: ["水月琴幕"], qingling: ["鹤唳身法"], tiaoxi: ["素女清音"] },
      fashen: { cuipo: ["太古遗响"], huti: ["清辉仙障"], qingling: ["踏月步"], tiaoxi: ["瑶台仙露"] },
      chuanshuo_zaohua_bian: { cuipo: ["大道清音"], huti: ["音律护道"], qingling: ["月影横空"], tiaoxi: ["仙乐复元"] }
    },
    staff: {
      xuqi_kaiqiao: { cuipo: ["罗汉拳"], huti: ["金钟罩"], qingling: ["少林身法"], tiaoxi: ["易筋调息"] },
      waijing: { cuipo: ["般若掌"], huti: ["金刚不坏"], qingling: ["菩提步"], tiaoxi: ["洗髓易筋"] },
      fashen: { cuipo: ["大金刚印"], huti: ["丈六金身"], qingling: ["莲华渡空"], tiaoxi: ["佛光愈体"] },
      chuanshuo_zaohua_bian: { cuipo: ["掌中佛国"], huti: ["万法不侵"], qingling: ["一苇渡虚"], tiaoxi: ["净土复元"] }
    },
    palm: {
      xuqi_kaiqiao: { cuipo: ["玄阴指"], huti: ["太极卸力"], qingling: ["导引步"], tiaoxi: ["归元吐纳"] },
      waijing: { cuipo: ["破空法印"], huti: ["罡气护罩"], qingling: ["云游步"], tiaoxi: ["元气调息"] },
      fashen: { cuipo: ["星斗镇印"], huti: ["八卦乾坤盾"], qingling: ["缩地成寸"], tiaoxi: ["灵光愈体"] },
      chuanshuo_zaohua_bian: { cuipo: ["混沌掌印"], huti: ["大道护体"], qingling: ["虚空穿梭"], tiaoxi: ["本源复始"] }
    }
  };

  var MAX_TURNS = 70;

  function clamp(n, a, b) {
    n = Number(n);
    if (!isFinite(n)) n = 0;
    return Math.max(a, Math.min(b, n));
  }

  function rand() {
    return Math.random();
  }

  function pick(list, fallback) {
    if (Array.isArray(list) && list.length) return list[Math.floor(rand() * list.length)];
    return fallback;
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function realmIndexOf(realm) {
    if (typeof realm === "number" && isFinite(realm)) {
      return clamp(Math.round(realm), 0, REALMS.length - 1);
    }
    var name = String(realm || "");
    var i;
    for (i = 0; i < REALMS.length; i++) {
      if (name === REALMS[i].name || name === REALMS[i].key || name.indexOf(REALMS[i].name) >= 0) return i;
    }
    if (name === "waijing") return 2;
    if (name === "fashen") return 3;
    if (name === "chuanshuo_zaohua_bian") return 4;
    return 1;
  }

  function inferWeaponKind(ch) {
    ch = ch || {};
    var nm = String(ch.name || "");
    if (/阮玉书/.test(nm)) return "qin";
    if (/江芷微|苏无名|齐正言|张远山|陆大先生|冲和|戚夏|剑皇|顾小桑|高览|何九|苏离/.test(nm)) return "sword";
    if (/孟奇|魔佛|霸王|韩广/.test(nm)) return "blade";
    if (/王思远/.test(nm)) return "palm";
    if (/玄悲|玄苦|空闻|空见|真慧|真永|法海|轮空法王/.test(nm)) return "staff";
    var txt = nm + " " + ((ch.signatures || []).join(" "));
    if (/古琴|天魔琴|度人琴|凤鸣琴|箫/.test(txt)) return "qin";
    if (/剑法|剑经|剑道|洗剑|截天七剑|太上剑/.test(txt)) return "sword";
    if (/刀法|刀道|阿难|狂刀|绝刀/.test(txt)) return "blade";
    if (/禅杖|降魔杖|佛棍|棍法/.test(txt) && !/魔佛/.test(nm)) return "staff";
    return "palm";
  }

  function getSkillsForRealm(ch, wk, realmIdx) {
    var r = REALMS[realmIdx] || REALMS[1];
    var kits = FALLBACK_TIERS[wk] || FALLBACK_TIERS.palm;
    var fb = kits[r.key] || kits.waijing;
    var tbr = (ch && ch.techniques_by_realm) || {};
    var curated = tbr[r.key] || {};
    function pickArr(k) {
      return Array.isArray(curated[k]) && curated[k].length ? curated[k].slice() : (fb[k] || []).slice();
    }
    return {
      cuipo: pickArr("cuipo"),
      huti: pickArr("huti"),
      qingling: pickArr("qingling"),
      tiaoxi: pickArr("tiaoxi")
    };
  }

  function bandOfDistance(dist) {
    if (dist <= 3.2) return DISTANCE_BANDS[0];
    if (dist <= 5.6) return DISTANCE_BANDS[1];
    return DISTANCE_BANDS[2];
  }

  function currentDistance(match) {
    return clamp(match.right.pos - match.left.pos, 1, 9);
  }

  function pickBodyPart(excludeId) {
    var cands = excludeId ? PARTS.filter(function (p) { return p.id !== excludeId; }) : PARTS;
    var total = cands.reduce(function (s, p) { return s + p.weight; }, 0);
    var r = rand() * total;
    var i;
    for (i = 0; i < cands.length; i++) {
      r -= cands[i].weight;
      if (r <= 0) return cands[i];
    }
    return cands[0] || PARTS[1];
  }

  function itemApi() {
    return window.GameItems || null;
  }

  function lookupItem(id) {
    var api = itemApi();
    return api && api.getItem ? api.getItem(id) : null;
  }

  function kitWeapons(kind, named) {
    var kit = (WEAPON_KITS[kind] || WEAPON_KITS.palm).map(function (w) {
      return {
        name: w.name,
        rangeMin: w.rangeMin,
        rangeMax: w.rangeMax,
        stances: w.stances.slice(),
        outerRatio: w.outerRatio,
        innerRatio: w.innerRatio,
        atkBonus: 0
      };
    });
    named = named || {};
    ["short", "mid", "long"].forEach(function (band, idx) {
      var item = named[band];
      if (!item) return;
      if (typeof item === "string") item = lookupItem(item);
      if (!item) return;
      kit[idx].name = item.name || kit[idx].name;
      if (item.outerRatio) {
        kit[idx].outerRatio = clamp(item.outerRatio, 0.2, 0.9);
        kit[idx].innerRatio = clamp(1 - kit[idx].outerRatio, 0.1, 0.8);
      }
      if (Array.isArray(item.range)) {
        kit[idx].rangeMin = item.range[0];
        kit[idx].rangeMax = item.range[1];
      }
      if (item.stanceTypes && item.stanceTypes.length) kit[idx].stances = item.stanceTypes.slice();
      kit[idx].atkBonus = Number(item.atkBonus) || 0;
    });
    return kit;
  }

  function makeEvent(match, actor, target, details) {
    return Object.assign({
      actorSide: actor.side, targetSide: target.side, partId: null,
      damage: 0, outerDmg: 0, innerDmg: 0, isCrit: false, isSeal: false,
      distance: currentDistance(match), skillName: "", stanceAdded: ""
    }, details);
  }

  function hurtPart(f, partId, outHit, inHit) {
    var previousOuter = f.outerDmg;
    var previousInner = f.innerDmg;
    applyHurt(f, outHit, inHit);
    var outerDmg = f.outerDmg - previousOuter;
    var innerDmg = f.innerDmg - previousInner;
    f.wounds[partId].outer += outerDmg;
    f.wounds[partId].inner += innerDmg;
    return { outerDmg, innerDmg };
  }

  function restoreWounds(f, oldOut, oldIn) {
    Object.values(f.wounds).forEach(function (wound) {
      if (oldOut) wound.outer = Math.round(wound.outer * f.outerDmg / oldOut);
      if (oldIn) wound.inner = Math.round(wound.inner * f.innerDmg / oldIn);
    });
  }

  function recover(match, f, qi, posture) {
    f.breath = clamp(f.breath + Math.round((qi + f.qiRate) * (match.field?.id === "biyou" ? 1.18 : 1)), 0, 100);
    f.stance = clamp(f.stance + Math.round(posture * (match.field?.id === "fusang" ? 1.18 : 1)), 0, 100);
  }

  function syncBars(f) {
    f.outer = Math.ceil(100 * (f.maxOuter - f.outerDmg) / f.maxOuter);
    f.inner = Math.ceil(100 * (f.maxInner - f.innerDmg) / f.maxInner);
    f.orbs = Array.isArray(f.stanceOrbs) ? f.stanceOrbs.length : 0;
    f.guard = f.hutiTurns > 0;
    f.posture = f.stance;
  }

  function applyHurt(f, outHit, inHit) {
    f.outerDmg = Math.min(f.maxOuter, f.outerDmg + Math.max(0, outHit));
    f.innerDmg = Math.min(f.maxInner, f.innerDmg + Math.max(0, inHit));
    syncBars(f);
  }

  function applyHealPool(f, healOuter, healInner) {
    var oldOut = f.outerDmg, oldIn = f.innerDmg;
    var outAmt = Math.round((Number(healOuter) || 0) / 100 * f.maxOuter);
    var inAmt = Math.round((Number(healInner) || 0) / 100 * f.maxInner);
    f.outerDmg = Math.max(0, f.outerDmg - outAmt);
    f.innerDmg = Math.max(0, f.innerDmg - inAmt);
    syncBars(f);
    restoreWounds(f, oldOut, oldIn);
  }

  function defeated(f) {
    return f.outerDmg >= f.maxOuter || f.innerDmg >= f.maxInner || f.outer <= 0 || f.inner <= 0;
  }

  function injuryScore(f) {
    return (f.outerDmg / Math.max(1, f.maxOuter)) + (f.innerDmg / Math.max(1, f.maxInner));
  }

  function buildFighter(cfg, side) {
    cfg = cfg || {};
    var ch = cfg.char || (cfg.id && window.GameState && window.GameState.getChar ? window.GameState.getChar(cfg.id) : null) || {};
    if (!ch.name && cfg.name) ch = Object.assign({}, ch, { name: cfg.name, signatures: cfg.signatures || ch.signatures });
    var realmIdx = cfg.realmIdx != null ? realmIndexOf(cfg.realmIdx) : realmIndexOf(cfg.realm || cfg.realmKey || ch.realm);
    var r = REALMS[realmIdx] || REALMS[1];
    var wk = cfg.weaponKind || inferWeaponKind(ch);
    var skills = cfg.skills || getSkillsForRealm(ch, wk, realmIdx);
    var techniques = cfg.techniques || {};
    var namedWeapons = cfg.weaponsNamed || {
      short: cfg.weaponShort,
      mid: cfg.weaponMid,
      long: cfg.weaponLong
    };
    var weapons = Array.isArray(cfg.weapons) && cfg.weapons.length === 3
      ? cfg.weapons.map(function (w) { return clone(w); })
      : kitWeapons(wk, namedWeapons);
    var eq = cfg.equipment || {};
    var atkBonus = Number(eq.atkBonus != null ? eq.atkBonus : cfg.atkBonus) || 0;
    var defOuter = Number(eq.defOuter != null ? eq.defOuter : cfg.defOuter) || 0;
    var defInner = Number(eq.defInner != null ? eq.defInner : cfg.defInner) || 0;
    var reflect = Number(eq.reflect != null ? eq.reflect : cfg.reflect) || 0;
    var tierMul = ch.tier === "core" ? 1.07 : (ch.tier === "major" ? 1.03 : 1.0);
    if (cfg.boss) tierMul *= 1.12;
    var stats = cfg.computedStats;
    var unit = cfg.campaignScale ? 1 / 8 : 1;
    var maxOuter = stats ? stats.maxHp : Math.round(920 * r.mul * tierMul * unit);
    var maxInner = stats ? stats.maxHp : Math.round(860 * r.mul * tierMul * unit);
    var maxGuard = stats ? stats.maxGuard : Math.round(180 * r.mul * tierMul * unit);
    var field = cfg.field;
    var favored = field && field.bonusCamp && field.bonusCamp === ch.camp;
    var campBoost = favored ? 1.06 : 1;
    var force = Math.round((80 + (wk === "blade" || wk === "staff" ? 16 : 6) + atkBonus) * r.mul * tierMul);
    var finesse = Math.round((78 + (wk === "sword" || wk === "qin" ? 16 : 8)) * r.mul * tierMul);
    var swift = Math.round((76 + (wk === "sword" || wk === "qin" ? 12 : 6)) * r.mul * tierMul);
    if (stats) {
      force = (stats.outerAtk + stats.innerAtk) * 2;
      finesse = 65 + stats.pierce * 3 + stats.speed * 0.4;
      swift = stats.speed * 2;
      weapons.forEach(function (weapon) { weapon.atkBonus = 0; });
    }
    force *= campBoost * (field?.id === "hanhai" ? 1.06 : 1);
    if (field?.id === "xijiange" && wk === "sword") finesse *= 1.08;
    if (field?.id === "guangling" && favored) swift *= 1.08;
    var startOuter = cfg.outer != null ? clamp(cfg.outer, 0, 100) : 100;
    var startInner = cfg.inner != null ? clamp(cfg.inner, 0, 100) : 100;
    var parts = Object.assign({ head: 0, chest: 0, belly: 0, hand: 0, foot: 0 }, cfg.parts || {});
    var fighter = {
      side: side,
      id: cfg.id || ch.id || "",
      char: ch,
      name: cfg.name || ch.name || (side === "left" ? "左方" : "右方"),
      camp: ch.camp || "世家江湖",
      wk: wk,
      realmIdx: realmIdx,
      realmName: r.name,
      realmKey: r.key,
      skills: skills,
      techniques: {
        cuipo1: techniques.cuipo1 || (skills.cuipo && skills.cuipo[0]) || "催破①",
        cuipo2: techniques.cuipo2 || (skills.cuipo && (skills.cuipo[1] || skills.cuipo[0])) || "催破②",
        huti: techniques.huti || (skills.huti && skills.huti[0]) || "护体",
        qingling: techniques.qingling || (skills.qingling && skills.qingling[0]) || "轻灵",
        tiaoxi: techniques.tiaoxi || (skills.tiaoxi && skills.tiaoxi[0]) || "调息"
      },
      weapons: weapons,
      wepIdx: cfg.wepIdx != null ? clamp(cfg.wepIdx, 0, 2) : 1,
      switchCd: 0,
      maxOuter: maxOuter,
      maxGuard: maxGuard,
      guardHp: maxGuard,
      damageUnit: unit,
      outerAtk: stats?.outerAtk,
      innerAtk: stats?.innerAtk,
      pierce: stats?.pierce || 0,
      qiRate: stats?.qiRate || 0,
      resistSeal: stats?.resistSeal || 0,
      maxInner: maxInner,
      outerDmg: Math.round(maxOuter * (1 - startOuter / 100)),
      innerDmg: Math.round(maxInner * (1 - startInner / 100)),
      outer: startOuter,
      inner: startInner,
      breath: cfg.breath != null ? clamp(cfg.breath, 0, 100) : 40,
      stance: cfg.stance != null ? clamp(cfg.stance, 0, 100) : 40,
      posture: 40,
      stanceOrbs: Array.isArray(cfg.stanceOrbs) ? cfg.stanceOrbs.slice(0, 6) : [],
      orbs: 0,
      force: force,
      finesse: finesse,
      swift: swift,
      deflect: Math.round((force * 0.72 + defOuter * 4) * campBoost),
      parry: Math.round(finesse * 0.74),
      evade: Math.round(swift * 0.72 + (stats?.dodge || 0) * 2),
      healPower: Math.round(115 * r.mul * tierMul * unit * (field?.id === "sunv" ? 1.18 : 1)),
      atkBonus: atkBonus,
      defOuter: defOuter,
      defInner: defInner,
      reflect: reflect,
      parts: parts,
      wounds: Object.fromEntries(PARTS.map(function ({ id }) {
        return [id, Object.assign({ outer: 0, inner: 0, sealed: 0 }, cfg.wounds?.[id])];
      })),
      flaw: 0,
      acupoint: 0,
      hutiTurns: 0,
      qinglingTurns: 0,
      healCd: 0,
      guard: false,
      pos: side === "left" ? 2.5 : 7.5,
      dmgOut: 0,
      dmgIn: 0,
      reflectTotal: 0,
      feints: 0,
      cuipos: 0,
      boss: !!cfg.boss
    };
    if (cfg.orbs) {
      var n = clamp(cfg.orbs, 0, 6);
      while (fighter.stanceOrbs.length < n) fighter.stanceOrbs.push("蓄");
    }
    syncBars(fighter);
    return fighter;
  }

  function publicFighter(f) {
    return {
      id: f.id,
      name: f.name,
      outer: f.outer,
      outerHp: f.maxOuter - f.outerDmg,
      innerHp: f.maxInner - f.innerDmg,
      maxOuter: f.maxOuter,
      maxInner: f.maxInner,
      guardHp: f.guardHp,
      maxGuard: f.maxGuard,
      wounds: clone(f.wounds),
      defeated: defeated(f),
      inner: f.inner,
      breath: f.breath,
      posture: f.stance,
      stance: f.stance,
      orbs: f.orbs,
      stanceOrbs: f.stanceOrbs.slice(),
      parts: clone(f.parts),
      guard: f.hutiTurns > 0,
      hutiTurns: f.hutiTurns,
      qinglingTurns: f.qinglingTurns,
      acupoint: f.acupoint,
      flaw: f.flaw,
      wepIdx: f.wepIdx,
      weaponName: (f.weapons[f.wepIdx] && f.weapons[f.wepIdx].name) || "",
      techniques: clone(f.techniques),
      realmName: f.realmName
    };
  }

  function resultOf(match, ok, events, extra) {
    extra = extra || {};
    return {
      ok: !!ok,
      events: events || [],
      log: match.log.slice(),
      ended: !!match.ended,
      winner: match.winner,
      draw: !!match.draw,
      retreated: !!match.retreated,
      turn: match.turn,
      distance: currentDistance(match),
      band: bandOfDistance(currentDistance(match)).id,
      message: extra.message || "",
      match: match
    };
  }

  function pushLog(match, line) {
    match.log.push(line);
    if (match.log.length > 80) match.log.shift();
  }

  function settle(match) {
    if (match.ended) return true;
    var aDead = defeated(match.left);
    var bDead = defeated(match.right);
    if (!aDead && !bDead && match.turn < MAX_TURNS) return false;
    match.ended = true;
    var aScore = injuryScore(match.left);
    var bScore = injuryScore(match.right);
    if (aDead && !bDead) match.winner = "right";
    else if (bDead && !aDead) match.winner = "left";
    else if (Math.abs(aScore - bScore) < 0.005) {
      match.draw = true;
      match.winner = null;
    } else if (aScore < bScore) match.winner = "left";
    else match.winner = "right";
    var reason = (aDead || bDead) ? (aDead && bDead ? "同归于尽" : "伤条满值") : "满七十回合裁定";
    if (match.draw) pushLog(match, "双方战成平局。（" + reason + "）");
    else if (match.winner === "left") pushLog(match, match.left.name + " 胜出。（" + reason + "）");
    else pushLog(match, match.right.name + " 胜出。（" + reason + "）");
    return true;
  }

  function snapshotTurn(match, actor) {
    return {
      turn: match.turn,
      leftHuti: match.left.hutiTurns,
      rightHuti: match.right.hutiTurns,
      leftQing: match.left.qinglingTurns,
      rightQing: match.right.qinglingTurns,
      switchCd: actor.switchCd,
      healCd: actor.healCd,
      acupoints: [match.left.acupoint, match.right.acupoint],
      seals: [match.left, match.right].map(f => Object.values(f.wounds).map(w => w.sealed))
    };
  }

  function restoreTurn(match, actor, snap) {
    match.turn = snap.turn;
    match.left.hutiTurns = snap.leftHuti;
    match.right.hutiTurns = snap.rightHuti;
    match.left.qinglingTurns = snap.leftQing;
    match.right.qinglingTurns = snap.rightQing;
    actor.switchCd = snap.switchCd;
    actor.healCd = snap.healCd;
    [match.left, match.right].forEach((f, side) => {
      f.acupoint = snap.acupoints[side];
      Object.values(f.wounds).forEach((w, part) => { w.sealed = snap.seals[side][part]; });
    });
    syncBars(match.left);
    syncBars(match.right);
  }

  function beginTurn(match, actor) {
    match.turn += 1;
    if (match.left.hutiTurns > 0) match.left.hutiTurns -= 1;
    if (match.right.hutiTurns > 0) match.right.hutiTurns -= 1;
    if (match.left.qinglingTurns > 0) match.left.qinglingTurns -= 1;
    if (match.right.qinglingTurns > 0) match.right.qinglingTurns -= 1;
    if (actor.switchCd > 0) actor.switchCd -= 1;
    if (actor.healCd > 0) actor.healCd -= 1;
    [match.left, match.right].forEach(function (fighter) {
      const wounds = Object.values(fighter.wounds);
      wounds.forEach(function (wound) {
        if (wound.sealed > 0) wound.sealed -= 1;
      });
      if (!wounds.some(wound => wound.sealed > 0)) fighter.acupoint = 0;
    });
    syncBars(match.left);
    syncBars(match.right);
  }

  function moveTowardIdeal(match, actor, stepClose, stepFar) {
    var dist = currentDistance(match);
    var wep = actor.weapons[actor.wepIdx];
    var ideal = (wep.rangeMin + wep.rangeMax) / 2;
    var step = dist > ideal ? stepClose : stepFar;
    move(match, actor, step);
  }

  function move(match, actor, step) {
    if (actor.side === "left") {
      match.left.pos = clamp(match.left.pos + step, 0.5, match.right.pos - 1.0);
    } else {
      match.right.pos = clamp(match.right.pos - step, match.left.pos + 1.0, 9.5);
    }
  }

  function autoSwitchIfNeeded(match, actor) {
    var dist = currentDistance(match);
    var curW = actor.weapons[actor.wepIdx];
    if (!((dist < curW.rangeMin - 0.3 || dist > curW.rangeMax + 0.4) && actor.switchCd === 0)) return null;
    var bestIdx = actor.wepIdx;
    var bestGap = Infinity;
    actor.weapons.forEach(function (w, i) {
      if (dist >= w.rangeMin - 0.2 && dist <= w.rangeMax + 0.2) {
        var gap = Math.abs(dist - (w.rangeMin + w.rangeMax) / 2);
        if (gap < bestGap) {
          bestGap = gap;
          bestIdx = i;
        }
      }
    });
    if (bestIdx === actor.wepIdx) return null;
    actor.wepIdx = bestIdx;
    actor.switchCd = 2;
    var line = actor.name + " 见身距 " + dist.toFixed(1) + " 丈，迅即换兵「" + actor.weapons[bestIdx].name + "」。";
    pushLog(match, line);
    return makeEvent(match, actor, actor, { fx: "switch", skillName: actor.weapons[bestIdx].name, text: "换兵" });
  }

  function strike(match, atk, def, opts) {
    opts = opts || {};
    var events = [];
    var dist = currentDistance(match);
    var wep = atk.weapons[atk.wepIdx];
    var canCuipo = !!opts.forceCuipo && atk.stanceOrbs.length >= 2 && atk.breath >= 55 && atk.stance >= 55;
    if (opts.forceCuipo && !canCuipo && opts.requireCuipo) {
      return { ok: false, events: events, message: "催破需二式，且提气、架势皆满五成五。" };
    }
    var part = pickBodyPart();
    var atkFinesse = atk.finesse * (1 - atk.parts.hand * 0.08);
    var atkForce = (atk.force + (wep.atkBonus || 0) * 6) * (1 - atk.parts.hand * 0.08);
    var defEvade = def.evade * (def.qinglingTurns > 0 ? 1.42 : 1.0) * (1 - def.parts.foot * 0.1);
    var hitBonus = canCuipo ? 18 : 0;
    var variance = REALMS[atk.realmIdx].mul;
    function lands(bonus) {
      return atkFinesse + (bonus + rand() * 55) * variance >= defEvade + def.parry * 0.3 + rand() * 45 * variance;
    }
    var hitRoll = lands(hitBonus);
    var feinted = false;
    var fx = canCuipo || dist >= 4.4
      ? ({ blade: "blade_qi", sword: "sword_beam", staff: "buddha_light" }[atk.wk] || "thunder")
      : "slash";
    var skillName = canCuipo ? opts.moveName || atk.techniques.cuipo1 : wep.name;
    var inRange = dist <= wep.rangeMax + 0.6 && dist >= wep.rangeMin - 0.4;

    if (!inRange) {
      hitRoll = false;
    }

    if (!hitRoll) {
      if (canCuipo) {
        atk.stanceOrbs.splice(0, 2);
        atk.breath = Math.max(0, atk.breath - 35);
        atk.stance = Math.max(0, atk.stance - 35);
        syncBars(atk);
        var missUlt = atk.name + " 催破绝学被 " + def.name + " 惊险拆招避开！";
        pushLog(match, missUlt);
        events.push(makeEvent(match, atk, def, { fx, kindLabel: "miss", partId: part.id, skillName, text: "催破落空" }));
        return { ok: true, events: events, message: missUlt };
      }
      if (inRange && atk.stanceOrbs.length >= 1 && rand() < 0.55) {
        atk.stanceOrbs.shift();
        part = pickBodyPart(part.id);
        var feintHit = lands(16);
        atk.feints += 1;
        if (!feintHit) {
          syncBars(atk);
          var missFeint = atk.name + " 耗 1 枚式珠变招改攻" + part.name + "部，仍被 " + def.name + " 看破化解。";
          pushLog(match, missFeint);
          events.push(makeEvent(match, atk, def, { fx, kindLabel: "miss", partId: part.id, skillName, text: "变招被拆" }));
          return { ok: true, events: events, message: missFeint };
        }
        feinted = true;
        def.flaw = Math.min(4, def.flaw + 1);
        pushLog(match, atk.name + " 耗 1 枚式珠骤然「变招」改攻" + part.name + "部，逼出破绽+1！");
      } else {
        recover(match, def, 10, 10);
        recover(match, atk, 14, 14);
        var gathered = inRange && atk.stanceOrbs.length < 6 ? pick(wep.stances, "崩") : "";
        if (gathered) atk.stanceOrbs.push(gathered);
        syncBars(atk);
        syncBars(def);
        var miss = atk.name + (inRange ? " 出招落空。" : " 身距超出兵刃范围。") + (gathered ? " 攒「" + gathered + "」式。" : "");
        pushLog(match, miss);
        events.push(makeEvent(match, atk, def, {
          fx, kindLabel: "miss", partId: part.id, skillName, stanceAdded: gathered, text: inRange ? "拆招卸力" : "兵刃够不着"
        }));
        return { ok: true, events: events, message: miss };
      }
    }

    var moveName = "";
    var newOrb = "";
    var stanceAdded = "";
    var powerMul = feinted ? 0.84 : 1.0;
    if (canCuipo) {
      var used = atk.stanceOrbs.splice(0, 2).join("");
      atk.breath = Math.max(0, atk.breath - 55);
      atk.stance = Math.max(0, atk.stance - 55);
      moveName = opts.moveName || pick(atk.skills.cuipo, "本门绝学");
      powerMul = opts.innerLean ? 1.86 : 1.98;
      atk.cuipos += 1;
      pushLog(match, atk.name + " 耗「" + used + "」催破【" + moveName + "】！");
    } else if (feinted) {
      moveName = wep.name + "·变招";
      recover(match, atk, 14, 14);
    } else {
      newOrb = pick(wep.stances, "崩");
      if (atk.stanceOrbs.length < 6) {
        atk.stanceOrbs.push(newOrb);
        stanceAdded = newOrb;
      }
      moveName = opts.moveName || (wep.name + "·" + newOrb + "式");
      recover(match, atk, 24, 24);
    }

    var isCrit = rand() < 0.08 + def.flaw * 0.08 + (match.field?.id === "shenghuo" ? 0.08 : 0);
    if (isCrit) def.flaw = Math.min(4, def.flaw + 1);
    if (canCuipo && match.field?.id === "tianting") powerMul *= 1.10;
    var flawMul = (1 + def.flaw * 0.18) * (isCrit ? 1.25 : 1);
    var torsoVuln = 1 + (def.parts.chest + def.parts.belly) * 0.08;
    var rawTotal = Math.max(48, (atkForce * 1.18 - def.deflect * 0.42) * powerMul * flawMul * (0.88 + rand() * 0.24));
    var hutiDr = def.hutiTurns > 0 ? 0.62 : 1.0;
    var attackSum = (atk.outerAtk || 0) + (atk.innerAtk || 0);
    var outerRatio = attackSum ? clamp((wep.outerRatio + atk.outerAtk / attackSum) / 2, 0.1, 0.9) : wep.outerRatio;
    var innerRatio = attackSum ? 1 - outerRatio : wep.innerRatio;
    if (opts.innerLean) {
      outerRatio = clamp(outerRatio - 0.18, 0.18, 0.8);
      innerRatio = clamp(1 - outerRatio, 0.2, 0.82);
    }
    rawTotal *= atk.damageUnit;
    var guardLoss = Math.min(def.guardHp, Math.round(rawTotal * 0.45));
    def.guardHp -= guardLoss;
    rawTotal -= guardLoss * clamp(0.62 - atk.pierce * 0.02, 0.15, 0.62);
    var outHit = Math.round(rawTotal * outerRatio * hutiDr * (1 - Math.min(0.35, def.defOuter * 0.012)));
    var inHit = Math.round(rawTotal * innerRatio * part.innerMul * torsoVuln * hutiDr * (1 - Math.min(0.35, def.defInner * 0.014)));
    var applied = hurtPart(def, part.id, outHit, inHit);
    outHit = applied.outerDmg;
    inHit = applied.innerDmg;
    atk.dmgOut += outHit;
    atk.dmgIn += inHit;
    if (canCuipo || rand() < 0.42) def.parts[part.id] = Math.min(3, (def.parts[part.id] || 0) + 1);

    var extraNote = "";
    var isSeal = false;
    if (!canCuipo && newOrb && /点|拿|音/.test(newOrb) && rand() < clamp(0.42 - def.resistSeal * 0.012, 0.08, 0.42)) {
      isSeal = true;
      def.wounds[part.id].sealed = 4;
      def.acupoint = Math.min(3, def.acupoint + 1);
      if (def.acupoint >= 2) {
        def.breath = Math.max(0, def.breath - 25);
        def.acupoint = 0;
        extraNote = " · 封穴断气(-25提气)!";
      } else {
        extraNote = " · 封穴+1";
      }
    }

    var reflectNote = "";
    var refDmg = 0;
    var thorns = def.hutiTurns > 0 ? 0.22 : 0;
    if (def.reflect) thorns += Math.min(0.18, def.reflect * 0.01);
    if (thorns > 0) {
      refDmg = Math.round((outHit + inHit) * thorns);
      refDmg = hurtPart(atk, "chest", 0, refDmg).innerDmg;
      def.reflectTotal += refDmg;
      reflectNote = "（反震 " + refDmg + " 内伤）";
    }

    syncBars(atk);
    syncBars(def);
    var line = atk.name + " " + (canCuipo ? "催破" : "击出") + "「" + moveName + "」命中" + part.name + "部，外伤+" + outHit + " / 内伤+" + inHit + extraNote + reflectNote + "。";
    pushLog(match, line);
    events.push(makeEvent(match, atk, def, {
      fx, damage: outHit + inHit, outerDmg: outHit, innerDmg: inHit,
      kindLabel: inHit > outHit ? "inner" : "outer", partId: part.id, skillName: moveName,
      isCrit, isSeal, stanceAdded
    }));
    if (refDmg) events.push(makeEvent(match, def, atk, {
      fx: "hit", damage: refDmg, innerDmg: refDmg, kindLabel: "inner", partId: "chest", skillName: "反震", text: "反震 · 内 " + refDmg
    }));
    return { ok: true, events: events, message: line };
  }

  function doHuti(match, atk, skillName) {
    if (atk.hutiTurns > 0) return { ok: false, events: [], message: "护体真气尚未散去。" };
    if (atk.stance < 40) return { ok: false, events: [], message: "架势不足，难以催动护体。" };
    atk.stance -= 40;
    atk.hutiTurns = 3;
    atk.guardHp = atk.maxGuard;
    syncBars(atk);
    var name = skillName || atk.techniques.huti || "护体罡气";
    var line = atk.name + " 催动护体「" + name + "」（3回合减伤 38% 并反震内伤）。";
    pushLog(match, line);
    return {
      ok: true,
      events: [makeEvent(match, atk, atk, { fx: "guard", kindLabel: "guard", skillName: name, text: "护体真气" })],
      message: line
    };
  }

  function doQingling(match, atk, skillName) {
    if (atk.qinglingTurns > 0) return { ok: false, events: [], message: "轻灵身法仍在运转。" };
    if (atk.breath < 35) return { ok: false, events: [], message: "提气不足，难以施展轻灵。" };
    atk.breath -= 35;
    atk.qinglingTurns = 2;
    moveTowardIdeal(match, atk, 2.0, -1.8);
    syncBars(atk);
    var name = skillName || atk.techniques.qingling || "轻灵身法";
    var dist = currentDistance(match);
    var line = atk.name + " 踏出轻灵「" + name + "」，提纵换位并提升闪避。当前身距 " + dist.toFixed(1) + " 丈。";
    pushLog(match, line);
    return {
      ok: true,
      events: [makeEvent(match, atk, atk, { fx: "ink_dash", kindLabel: "qingling", skillName: name, text: "轻灵·" + name })],
      message: line
    };
  }

  function doTiaoxi(match, atk, skillName) {
    if (atk.healCd > 0) return { ok: false, events: [], message: "调息未复，尚需再候 " + atk.healCd + " 回合。" };
    var name = skillName || atk.techniques.tiaoxi || "吐纳调息";
    var amt = Math.round(atk.healPower * (0.9 + rand() * 0.22));
    var oldOut = atk.outerDmg;
    var oldIn = atk.innerDmg;
    atk.outerDmg = Math.max(0, atk.outerDmg - Math.round(amt * 0.65));
    atk.innerDmg = Math.max(0, atk.innerDmg - Math.round(amt * 0.65));
    var healedOut = oldOut - atk.outerDmg;
    var healedIn = oldIn - atk.innerDmg;
    if (atk.flaw > 0) atk.flaw -= 1;
    atk.acupoint = 0;
    atk.healCd = 3;
    recover(match, atk, 18, 10);
    restoreWounds(atk, oldOut, oldIn);
    Object.values(atk.wounds).forEach(w => { w.sealed = 0; });
    atk.guardHp = Math.min(atk.maxGuard, atk.guardHp + Math.ceil(atk.maxGuard * 0.25));
    syncBars(atk);
    var line = atk.name + " 运起「" + name + "」调息疗伤（外伤-" + healedOut + " / 内伤-" + healedIn + "）。";
    pushLog(match, line);
    return {
      ok: true,
      events: [makeEvent(match, atk, atk, { fx: "heal", kindLabel: "heal", skillName: name, text: "调息 外-" + healedOut + "/内-" + healedIn })],
      message: line
    };
  }

  function doSwitch(match, atk, bandOrIdx) {
    var idx = atk.wepIdx;
    if (typeof bandOrIdx === "number") idx = clamp(bandOrIdx, 0, 2);
    else if (bandOrIdx === "short") idx = 0;
    else if (bandOrIdx === "mid") idx = 1;
    else if (bandOrIdx === "long") idx = 2;
    else idx = (atk.wepIdx + 1) % 3;
    if (idx === atk.wepIdx) return { ok: false, events: [], message: "已持此兵刃。" };
    atk.wepIdx = idx;
    atk.switchCd = 1;
    var dist = currentDistance(match);
    var band = DISTANCE_BANDS[idx];
    var line = atk.name + " 换持「" + atk.weapons[idx].name + "」（" + band.name + "），当前身距 " + dist.toFixed(1) + " 丈。";
    pushLog(match, line);
    return {
      ok: true,
      events: [makeEvent(match, atk, atk, { fx: "switch", skillName: atk.weapons[idx].name, text: "换兵" })],
      message: line
    };
  }

  function doItem(match, atk, action) {
    var effect = action.effect || {};
    var events = [];
    var label = action.itemName || "丹药";
    applyHealPool(atk, effect.healOuter, effect.healInner);
    if (effect.restoreBreath) recover(match, atk, Number(effect.restoreBreath) || 0, 0);
    if (effect.healPart) {
      Object.keys(atk.parts).forEach(function (id) {
        atk.parts[id] = Math.max(0, atk.parts[id] - effect.healPart);
      });
    }
    if (effect.combatThrow) {
      var def = atk.side === "left" ? match.right : match.left;
      var part = pickBodyPart();
      var throwDmg = Math.round(effect.combatThrow / 100 * def.maxOuter);
      var { outerDmg, innerDmg } = hurtPart(def, part.id, throwDmg, Math.round(throwDmg * 0.35));
      events.push(makeEvent(match, atk, def, {
        fx: "blade_qi", kindLabel: "outer", partId: part.id, skillName: label,
        damage: outerDmg + innerDmg, outerDmg, innerDmg
      }));
      pushLog(match, atk.name + " 掷出「" + label + "」，命中" + part.name + "部。");
    } else {
      events.push(makeEvent(match, atk, atk, { fx: "heal", kindLabel: "heal", skillName: label, text: "服药·" + label }));
      pushLog(match, atk.name + " 使用「" + label + "」。");
    }
    syncBars(atk);
    return { ok: true, events: events };
  }

  function doStep(match, atk, direction) {
    var pace = clamp(atk.swift / (80 * REALMS[atk.realmIdx].mul), 0.7, 1.45);
    move(match, atk, direction * 1.15 * pace * (1 - atk.parts.foot * 0.1));
    recover(match, atk, 18, 18);
    atk.guardHp = Math.min(atk.maxGuard, atk.guardHp + Math.ceil(atk.maxGuard * 0.10));
    syncBars(atk);
    var name = direction > 0 ? "推进" : "拉远";
    pushLog(match, atk.name + " " + name + "，身距 " + currentDistance(match).toFixed(1) + " 丈。");
    return { ok: true, events: [makeEvent(match, atk, atk, { fx: "ink_dash", kindLabel: "step", skillName: name, text: name })] };
  }

  function doRetreat(match, atk) {
    match.ended = true;
    match.retreated = true;
    match.winner = atk.side === "left" ? "right" : "left";
    var line = atk.name + " 抽身撤退，此战胜负未竟。";
    pushLog(match, line);
    return {
      ok: true,
      events: [makeEvent(match, atk, atk, { fx: "ink_dash", kindLabel: "retreat", skillName: "撤退", text: "撤退" })],
      message: line
    };
  }

  function createMatch(leftCfg = {}, rightCfg = {}, options = {}) {
    var field = options.field || null;
    var campaignScale = !!leftCfg.computedStats;
    var match = {
      left: buildFighter(Object.assign({}, leftCfg, { field, campaignScale }), "left"),
      right: buildFighter(Object.assign({}, rightCfg, { field, campaignScale }), "right"),
      field,
      arenaMode: !!options.arenaMode,
      turn: 0,
      log: [],
      ended: false,
      winner: null,
      draw: false,
      retreated: false,
      maxTurns: MAX_TURNS
    };
    var dist = currentDistance(match);
    pushLog(match, match.left.name + " 对阵 " + match.right.name + " · " + match.left.realmName + " / " + match.right.realmName + "。身距 " + dist.toFixed(1) + " 丈。");
    settle(match);
    return match;
  }

  function ensureReady(match) {
    if (!match || !match.left || !match.right) return "战局未立。";
    if (match.ended) return "此战已了。";
    return "";
  }

  function playerAct(match, action) {
    action = action || {};
    var err = ensureReady(match);
    if (err) return resultOf(match || { log: [], ended: true, winner: null, turn: 0, left: { pos: 2.5 }, right: { pos: 7.5 } }, false, [], { message: err });
    var atk = match.left;
    var def = match.right;
    var type = action.type || action;
    if (type === "retreat") {
      var ret = doRetreat(match, atk);
      return resultOf(match, true, ret.events, ret);
    }
    if (type === "cuipo2" && !(atk.stanceOrbs.length >= 2 && atk.breath >= 55 && atk.stance >= 55)) {
      return resultOf(match, false, [], { message: "催破需二式，且提气、架势皆满五成五。" });
    }
    var snap = snapshotTurn(match, atk);
    beginTurn(match, atk);
    var outcome;
    var switched;
    if (type === "huti") outcome = doHuti(match, atk, action.skillName);
    else if (type === "qingling") outcome = doQingling(match, atk, action.skillName);
    else if (type === "tiaoxi") outcome = doTiaoxi(match, atk, action.skillName);
    else if (type === "switch_weapon") outcome = doSwitch(match, atk, action.band != null ? action.band : action.wepIdx);
    else if (type === "use_item" && !match.arenaMode) outcome = doItem(match, atk, action);
    else if (type === "advance" || type === "withdraw") outcome = doStep(match, atk, type === "advance" ? 1 : -1);
    else if (type === "attack") outcome = strike(match, atk, def);
    else if (type === "cuipo") outcome = strike(match, atk, def, {
      forceCuipo: true, requireCuipo: true, innerLean: atk.wk === "qin" || atk.wk === "palm",
      moveName: atk.techniques.cuipo1
    });
    else if (type === "cuipo1") {
      switched = autoSwitchIfNeeded(match, atk);
      var ready1 = atk.stanceOrbs.length >= 2 && atk.breath >= 55 && atk.stance >= 55;
      outcome = strike(match, atk, def, {
        forceCuipo: ready1,
        requireCuipo: false,
        innerLean: false,
        moveName: ready1 ? atk.techniques.cuipo1 : ""
      });
    } else if (type === "cuipo2") {
      switched = autoSwitchIfNeeded(match, atk);
      outcome = strike(match, atk, def, {
        forceCuipo: true,
        requireCuipo: true,
        innerLean: true,
        moveName: atk.techniques.cuipo2
      });
    } else {
      restoreTurn(match, atk, snap);
      return resultOf(match, false, [], { message: "未知招式。" });
    }
    if (!outcome.ok) {
      restoreTurn(match, atk, snap);
      return resultOf(match, false, [], outcome);
    }
    settle(match);
    return resultOf(match, true, switched ? [switched].concat(outcome.events) : outcome.events, outcome);
  }

  function aiAct(match, side = "right") {
    var err = ensureReady(match);
    if (err) return resultOf(match || { log: [], ended: true, winner: null, turn: 0, left: { pos: 2.5 }, right: { pos: 7.5 } }, false, [], { message: err });
    var atk = match[side];
    var def = match[side === "left" ? "right" : "left"];
    beginTurn(match, atk);
    var switched = autoSwitchIfNeeded(match, atk);
    var dist = currentDistance(match);
    var wep = atk.weapons[atk.wepIdx];
    var outPct = atk.outerDmg / atk.maxOuter;
    var inPct = atk.innerDmg / atk.maxInner;
    var outcome;

    if ((outPct > 0.42 || inPct > 0.42) && atk.healCd === 0 && rand() < 0.36) {
      outcome = doTiaoxi(match, atk, pick(atk.skills.tiaoxi, atk.techniques.tiaoxi));
    } else if (atk.hutiTurns === 0 && atk.stance >= 40 && (outPct > 0.25 || inPct > 0.25) && rand() < 0.30) {
      outcome = doHuti(match, atk, pick(atk.skills.huti, atk.techniques.huti));
    } else if ((dist > wep.rangeMax || dist < wep.rangeMin) && atk.breath >= 35 && atk.qinglingTurns === 0) {
      outcome = doQingling(match, atk, pick(atk.skills.qingling, atk.techniques.qingling));
    } else if (dist > wep.rangeMax || dist < wep.rangeMin) {
      outcome = doStep(match, atk, dist > wep.rangeMax ? 1 : -1);
    } else {
      var canCuipo = atk.stanceOrbs.length >= 2 && atk.breath >= 55 && atk.stance >= 55;
      outcome = strike(match, atk, def, {
        forceCuipo: canCuipo,
        innerLean: canCuipo && atk.stanceOrbs.length >= 4,
        moveName: canCuipo ? pick(atk.skills.cuipo, atk.techniques.cuipo1) : ""
      });
    }
    settle(match);
    var events = switched ? [switched].concat(outcome.events) : outcome.events;
    return resultOf(match, true, events, outcome);
  }

  function cfgFromGameState(side) {
    var gs = window.GameState;
    if (!gs) return {};
    var s = gs.get();
    if (side !== "left") return {};
    var stats = gs.getComputedStats();
    var techs = Object.fromEntries(Object.entries(s.equippedTechniques || {}).map(([slot, art]) => [
      slot, typeof art === "object" && art ? art.name || art.id : art
    ]));
    return {
      id: s.protagonistId,
      char: gs.getChar(s.protagonistId),
      realm: s.realm,
      outer: s.outerHp,
      inner: s.innerHp,
      parts: s.parts || s.battle?.left?.parts,
      computedStats: stats,
      equipment: itemApi()?.getEquipStats(s.equipment || {}),
      weaponShort: stats.weapons.weaponShort,
      weaponMid: stats.weapons.weaponMid,
      weaponLong: stats.weapons.weaponLong,
      techniques: techs
    };
  }

  window.GameCombatEngine = {
    REALMS: REALMS,
    BATTLEFIELDS: BATTLEFIELDS,
    inferRealmBounds: inferRealmBounds,
    PARTS: PARTS,
    DISTANCE_BANDS: DISTANCE_BANDS,
    WEAPON_KITS: WEAPON_KITS,
    MAX_TURNS: MAX_TURNS,
    createMatch: createMatch,
    playerAct: playerAct,
    enemyAct: aiAct,
    aiAct: aiAct,
    publicFighter: publicFighter,
    currentDistance: currentDistance,
    bandOfDistance: bandOfDistance,
    realmIndexOf: realmIndexOf,
    inferWeaponKind: inferWeaponKind,
    getSkillsForRealm: getSkillsForRealm,
    cfgFromGameState: cfgFromGameState,
    defeated: defeated
  };
})();
