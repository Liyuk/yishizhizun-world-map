(function () {
  "use strict";
  var _r1FallbackSeed = (Date.now() ^ 0x5f3759df) >>> 0;
  function _rngNext() {
    if (typeof window !== "undefined" && window.EngineCore && window.EngineCore.rng) return window.EngineCore.rng.next();
    _r1FallbackSeed = (Math.imul(_r1FallbackSeed, 1664525) + 1013904223) >>> 0;
    return _r1FallbackSeed / 4294967296;
  }

  var REALMS = [
    { id: 0, name: "蓄气", key: "xuqi_kaiqiao", mul: 1.00, statMul: 1.00, hpMul: 1.00 },
    { id: 1, name: "开窍", key: "xuqi_kaiqiao", mul: 1.042, statMul: 1.042, hpMul: 1.085 },
    { id: 2, name: "外景", key: "waijing", mul: 1.75, statMul: 1.75, hpMul: 2.15 },
    { id: 3, name: "法身", key: "fashen", mul: 3.90, statMul: 3.90, hpMul: 5.00 },
    { id: 4, name: "传说", key: "chuanshuo_zaohua_bian", mul: 6.60, statMul: 6.60, hpMul: 9.20 },
    { id: 5, name: "造化", key: "chuanshuo_zaohua_bian", mul: 11.20, statMul: 11.20, hpMul: 16.80 },
    { id: 6, name: "彼岸", key: "chuanshuo_zaohua_bian", mul: 19.50, statMul: 19.50, hpMul: 31.00 }
  ];

  const BATTLEFIELDS = [
    { id: "shaolin", name: "莲台山 · 少林演武场", img: "../assets/regions/sw_shaohuashan.jpg", bonusCamp: "佛门圣地", note: "佛门攻防+6%" },
    { id: "imperial", name: "中州 · 皇城演武台", img: "../assets/regions/sw_jianhuang.jpg", bonusCamp: "大晋大周", note: "晋周攻防+6%" },
    { id: "shaohuashan", name: "少华山 · 山门校场", img: "../assets/regions/sw_shaohuashan.jpg", bonusCamp: "", note: "山门地势+6%" },
    { id: "xijiange", name: "华洲 · 洗剑阁寒潭", img: "../assets/regions/zone_huanzhou_longxi.jpg", bonusCamp: "世家江湖", note: "剑修精妙+8%" },
    { id: "guangling", name: "江东 · 广陵烟水畔", img: "../assets/regions/zone_jiangdong.jpg", bonusCamp: "玉虚主角团", note: "主角团迅疾+8%" },
    { id: "hanhai", name: "西域 · 死亡瀚海沙场", img: "../assets/regions/zone_hanhai.jpg", bonusCamp: "", note: "双方力道+6%" },
    { id: "biyou", name: "东海 · 碧游仙岛", img: "../assets/regions/sw_biyougong.jpg", bonusCamp: "世家江湖", note: "提气回复+18%" },
    { id: "kunlun", name: "昆仑 · 玉虚雪峰", img: "../assets/regions/zone_kunlun_snow.jpg", bonusCamp: "道门昆仑", note: "道门攻防+6%" },
    { id: "tianting", name: "九重天 · 南天门残骸", img: "../assets/regions/sw_xiyou_tianting.jpg", bonusCamp: "太古彼岸", note: "摧破威力+10%" },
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
    { id: "short", name: "近身", slot: "weaponShort", wepIdx: 0, min: 2.0, max: 4.2 },
    { id: "mid", name: "中距", slot: "weaponMid", wepIdx: 1, min: 3.5, max: 6.5 },
    { id: "long", name: "远距", slot: "weaponLong", wepIdx: 2, min: 5.8, max: 9.0 }
  ];

  var WEAPON_KITS = {
    blade: [
      { name: "拳掌寸劲", rangeMin: 2.0, rangeMax: 4.2, speed: 1.18, stances: ["崩", "扫", "点"], outerRatio: 0.72, innerRatio: 0.28 },
      { name: "本命宝刀", rangeMin: 3.5, rangeMax: 6.5, speed: 1.0, stances: ["劈", "撩", "崩"], outerRatio: 0.78, innerRatio: 0.22 },
      { name: "刀气飞刃", rangeMin: 5.8, rangeMax: 9.0, speed: 0.86, stances: ["劈", "点", "撩"], outerRatio: 0.45, innerRatio: 0.55 }
    ],
    sword: [
      { name: "随身短剑", rangeMin: 2.0, rangeMax: 4.2, speed: 1.18, stances: ["刺", "点", "扫"], outerRatio: 0.65, innerRatio: 0.35 },
      { name: "长锋青剑", rangeMin: 3.5, rangeMax: 6.5, speed: 1.0, stances: ["刺", "撩", "劈"], outerRatio: 0.68, innerRatio: 0.32 },
      { name: "御剑长虹", rangeMin: 5.8, rangeMax: 9.0, speed: 0.86, stances: ["刺", "点", "撩"], outerRatio: 0.40, innerRatio: 0.60 }
    ],
    qin: [
      { name: "玉簪指劲", rangeMin: 2.0, rangeMax: 4.2, speed: 1.18, stances: ["点", "扫", "刺"], outerRatio: 0.42, innerRatio: 0.58 },
      { name: "度人古琴", rangeMin: 3.5, rangeMax: 6.5, speed: 1.0, stances: ["点", "点", "撩"], outerRatio: 0.22, innerRatio: 0.78 },
      { name: "广寒仙音", rangeMin: 5.8, rangeMax: 9.0, speed: 0.86, stances: ["点", "点", "扫"], outerRatio: 0.14, innerRatio: 0.86 }
    ],
    staff: [
      { name: "金刚拳掌", rangeMin: 2.0, rangeMax: 4.2, speed: 1.18, stances: ["崩", "扫", "劈"], outerRatio: 0.70, innerRatio: 0.30 },
      { name: "少林禅杖", rangeMin: 3.5, rangeMax: 6.5, speed: 1.0, stances: ["劈", "崩", "撩"], outerRatio: 0.75, innerRatio: 0.25 },
      { name: "佛印遥击", rangeMin: 5.8, rangeMax: 9.0, speed: 0.86, stances: ["点", "点", "崩"], outerRatio: 0.32, innerRatio: 0.68 }
    ],
    palm: [
      { name: "贴身拿穴", rangeMin: 2.0, rangeMax: 4.2, speed: 1.18, stances: ["扫", "点", "崩"], outerRatio: 0.52, innerRatio: 0.48 },
      { name: "本命法印", rangeMin: 3.5, rangeMax: 6.5, speed: 1.0, stances: ["崩", "点", "劈"], outerRatio: 0.42, innerRatio: 0.58 },
      { name: "神通远击", rangeMin: 5.8, rangeMax: 9.0, speed: 0.86, stances: ["点", "点", "撩"], outerRatio: 0.26, innerRatio: 0.74 }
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

  function clamp(n, a, b) {
    n = Number(n);
    if (Number.isNaN(n)) n = 0;
    return Math.max(a, Math.min(b, n));
  }

  function rand() {
    return _rngNext();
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

  const SIDES = ["left", "right"];
  const ORBS = ["劈", "刺", "撩", "点", "崩", "扫"];
  const SPEEDS = [1, 1.5, 2];
  const INTENTS = { advance: -1, hold: 0, retreat: 1 };
  const TIMERS = ["guardBuffMs", "footworkBuffMs", "sealTimerMs", "switchCdMs", "stunMs", "healCdMs", "pillCdMs"];
  const LIMIT_MS = 90000;
  const TECHNIQUES = {
    cuipo1: { kind: "cuipo", durationMs: 850, qiCost: 24, stanceCost: 34, orbCost: 2, cooldownMs: 2200 },
    cuipo2: { kind: "cuipo", durationMs: 1050, qiCost: 34, stanceCost: 24, orbCost: 2, cooldownMs: 2600 },
    huti: { kind: "huti", durationMs: 180, qiCost: 6, stanceCost: 18, orbCost: 0, cooldownMs: 6500, interruptible: false },
    qingling: { kind: "qingling", durationMs: 160, qiCost: 16, stanceCost: 6, orbCost: 0, cooldownMs: 5500, interruptible: false },
    tiaoxi: { kind: "tiaoxi", durationMs: 1350, qiCost: 10, stanceCost: 10, orbCost: 0, cooldownMs: 9500 }
  };
  const SLOTS = Object.keys(TECHNIQUES);
  const TARGETS = {
    blade: [8, 38, 30, 17, 7], sword: [27, 22, 12, 30, 9], qin: [24, 25, 22, 19, 10],
    staff: [8, 19, 28, 10, 35], palm: [10, 36, 30, 17, 7]
  };
  const HIT_TYPES = {
    劈: ["force", "deflect"], 崩: ["force", "deflect"], 刺: ["finesse", "parry"],
    点: ["finesse", "parry"], 撩: ["swift", "dodge"], 扫: ["swift", "dodge"]
  };

  const weaponOf = f => f.weapons[f.wepIdx];
  const opponent = side => side === "left" ? "right" : "left";
  const partMap = fn => Object.fromEntries(PARTS.map(({ id }, i) => [id, fn(id, i)]));
  const partPenalty = (f, id, penalty) => f.parts[id] >= 50 ? (f.parts[id] >= 80 ? 1 - penalty * 1.5 : 1 - penalty) : 1;
  const original = item => Boolean(item && (item.isOriginal || item.source === "original"));
  const inRange = (distance, weapon) => distance >= weapon.rangeMin && distance <= weapon.rangeMax;

  function bandOfDistance(distance) {
    return DISTANCE_BANDS[distance <= 4.2 ? 0 : distance < 5.8 ? 1 : 2];
  }

  function currentDistance(match) {
    return clamp(match.distance, 2, 9);
  }

  function makeWeapons(kind, cfg) {
    const kit = WEAPON_KITS[kind] || WEAPON_KITS.palm;
    return kit.map((base, i) => {
      const { id, slot } = DISTANCE_BANDS[i];
      const entry = cfg.weapons?.[i] || cfg.weaponsNamed?.[id] || cfg[slot];
      const item = (typeof entry === "string" ? window.GameItems?.getItem(entry) : entry) || {};
      const stances = (item.stanceTypes || item.stances || base.stances)
        .map(orb => ({ 拿: "扫", 音: "点" }[orb] || orb)).filter(orb => ORBS.includes(orb));
      const rangeMin = clamp(item.range?.[0] ?? item.rangeMin ?? base.rangeMin, 2, 9);
      const rangeMax = clamp(item.range?.[1] ?? item.rangeMax ?? base.rangeMax, rangeMin, 9);
      const outerRatio = clamp(item.outerRatio ?? base.outerRatio, 0, 1);
      return {
        ...base, ...item, rangeMin, rangeMax, outerRatio, innerRatio: clamp(item.innerRatio ?? (1 - outerRatio), 0, 1),
        speed: clamp(item.speed ?? base.speed, 0.45, 2.5),
        kind: item.weaponType || item.kind || kind,
        stances: stances.length ? stances : base.stances.slice(),
        isOriginal: original(item) || original(item.raw),
        source: item.source ?? item.raw?.source
      };
    });
  }

  function masteryPower(practice) {
    const p = Math.max(0, Math.min(100, Number(practice) || 0));
    if (p >= 100) return 1.5;
    if (p >= 75) return 1.35;
    if (p >= 50) return 1.22;
    if (p >= 25) return 1.10;
    return 1;
  }

  function inferredBodyPart(name, kind) {
    const n = String(name || "");
    if (/腿|步|身法|纵/.test(n) || kind === "qingling") return "foot";
    if (/刀|剑|掌|拳|指|爪|手/.test(n)) return "hand";
    if (/钟|护体|金身|甲/.test(n) || kind === "huti") return "chest";
    if (/调息|吐纳|易筋|心法|内功|经/.test(n) || kind === "tiaoxi") return "belly";
    return "chest";
  }

  function makeTechniques(cfg, kind, skills, wuxing) {
    const manuals = window.GameItems?.listByCategory("manual") || [];
    return Object.fromEntries(SLOTS.map(slot => {
      const base = TECHNIQUES[slot];
      const choices = skills[base.kind] || [];
      const entry = cfg.techniques?.[slot] || (slot === "cuipo2" && choices[1]) || choices[0];
      const name = typeof entry === "object" ? entry.name || entry.id : entry;
      const manual = manuals.find(item => item.id === (entry?.id || name) || item.name === name);
      const art = entry && typeof entry === "object" ? entry : {};
      const title = art.name || manual?.name || name || { cuipo: "摧破", huti: "护体", qingling: "轻灵", tiaoxi: "调息" }[base.kind];
      const targetKind = /指|点穴|剑|针/.test(title) ? "sword" : /腿|杖|棍/.test(title) ? "staff" : kind;
      const ratios = /金刚|刀|拳/.test(title) ? [0.78, 0.22] : /真气|望气|金章|琴/.test(title) ? [0.22, 0.78] : [0.55, 0.45];
      if (slot === "cuipo2") ratios[0] = Math.max(0.12, ratios[0] - 0.22);
      const outerRatio = clamp(art.outerRatio ?? ratios[0], 0, 1);
      const practice = cfg.getTechniquePractice ? clamp(cfg.getTechniquePractice(manual || entry), 0, 100) : null;
      const powerMultiplier = practice == null ? 1 : masteryPower(practice);
      const bodyPart = art.bodyPart ?? manual?.bodyPart;
      const bonusPart = practice != null && practice >= 100 ? (bodyPart || inferredBodyPart(title, base.kind)) : null;
      return [slot, {
        ...base, ...art, slot, kind: base.kind, name: title,
        durationMs: clamp((art.durationMs ?? base.durationMs) * 100 / (75 + wuxing * 0.5), 250, 10000),
        qiCost: clamp(art.qiCost ?? base.qiCost, 0, 100),
        stanceCost: clamp(art.stanceCost ?? base.stanceCost, 0, 100),
        orbCost: Math.round(clamp(art.orbCost ?? base.orbCost, 0, 6)),
        cooldownMs: Math.max(0, art.cooldownMs ?? base.cooldownMs),
        interruptible: art.interruptible !== false,
        targetParts: partMap((id, i) => Math.max(0, art.targetParts?.[id] ?? (base.kind === "cuipo" ? TARGETS[targetKind]?.[i] ?? TARGETS.palm[i] : 0))),
        practice, powerMultiplier, bonusPart,
        outerRatio, innerRatio: clamp(art.innerRatio ?? 1 - outerRatio, 0, 1),
        isOriginal: original(art) || original(manual) || original(manual?.raw),
        source: art.source ?? manual?.source ?? manual?.raw?.source
      }];
    }));
  }

  function baselineComputedStats(realmIdx) {
    const level = Math.max(0, (Number(realmIdx) || 0) - 1);
    const attrs = {};
    ["gengu", "bili", "shenfa", "zhenqi", "wuxing", "dingli"].forEach(key => {
      attrs[key] = 56 + level * (key === "gengu" || key === "zhenqi" ? 2 : 1);
    });
    return {
      attrs,
      maxHp: 30 + attrs.gengu * 5,
      maxGuard: 30 + attrs.zhenqi * 5,
      outerAtk: attrs.bili * 2,
      innerAtk: attrs.zhenqi * 2 + Math.floor(attrs.wuxing / 2),
      pierce: Math.floor(attrs.bili / 2),
      dodge: Math.floor(attrs.shenfa / 2),
      speed: 20 + attrs.shenfa * 2,
      qiRate: Math.floor((attrs.zhenqi + attrs.wuxing) / 4),
      resistSeal: attrs.dingli
    };
  }

  function buildFighter(cfg, side, field, campaignScale) {
    const ch = cfg.char || (cfg.id && window.GameState?.getChar(cfg.id)) || {};
    const name = cfg.name || ch.name || (side === "left" ? "左方" : "右方");
    const realmIdx = realmIndexOf(cfg.realmIdx ?? cfg.realm ?? cfg.realmKey ?? ch.realm);
    const realm = REALMS[realmIdx];
    const wk = cfg.weaponKind || inferWeaponKind({ ...ch, name });
    const stats = cfg.computedStats || baselineComputedStats(realmIdx);
    const tier = (ch.tier === "core" ? 1.07 : ch.tier === "major" ? 1.03 : 1) * (cfg.boss ? 0.98 : 1) * (Number(cfg.sparScale) > 0 ? Math.pow(Number(cfg.sparScale), 0.5) : 1);
    const favored = field?.bonusCamp === ch.camp && field?.bonusCamp;
    const campBoost = favored ? 1.06 : 1;
    const statMul = realm.statMul || realm.mul || 1;
    const hpMul = realm.hpMul || realm.mul || 1;
    const rank = statMul * tier;
    const hpRank = hpMul * tier;
    const poolScale = 1;
    const equipment = cfg.equipment || {};
    const { gengu = 52, bili = 52, shenfa = 52, zhenqi = 52, wuxing = 50, dingli = 50 } = stats?.attrs || {};
    const sparScale = Number(cfg.sparScale) > 0 ? Number(cfg.sparScale) : 1;
    const baseOuterPool = cfg.maxOuter != null ? Number(cfg.maxOuter) : ((stats?.maxHp ?? 280) * 2.6 * hpRank * poolScale);
    const baseInnerPool = cfg.maxInner != null ? Number(cfg.maxInner) : ((stats?.maxHp ?? 260) * 2.5 * hpRank * poolScale);
    const baseGuardPool = cfg.maxGuard != null ? Number(cfg.maxGuard) : ((stats?.maxGuard ?? 220) * 1.4 * hpRank * poolScale);
    const maxOuter = Math.max(1, Math.round(baseOuterPool * sparScale));
    const maxInner = Math.max(1, Math.round(baseInnerPool * sparScale));
    const maxGuard = Math.max(1, Math.round(baseGuardPool));
    const skills = cfg.skills || getSkillsForRealm(ch, wk, realmIdx);
    return {
      side, char: ch, id: cfg.id || ch.id || "", name, camp: ch.camp || "世家江湖",
      wk, realmIdx, realmName: realm.name, realmKey: realm.key, shenfa, dingli: stats?.resistSeal ?? dingli,
      weapons: makeWeapons(wk, cfg), wepIdx: Math.round(clamp(cfg.wepIdx ?? 1, 0, 2)),
      techniques: makeTechniques(cfg, wk, skills, wuxing), skillCdMs: Object.fromEntries(SLOTS.map(slot => [slot, 0])),
      atkProgress: clamp(cfg.atkProgress ?? 0, 0, 100), moveProgress: 0, strideRemaining: 0,
      moveIntent: Object.hasOwn(INTENTS, cfg.moveIntent) ? cfg.moveIntent : "hold",
      qi: clamp((cfg.qi ?? cfg.breath ?? 48) + (Number(cfg.talentMods?.openingQiBonus ?? stats?.talentMods?.combat?.openingQiBonus) || 0) - (cfg.hungry ? 15 : 0), 0, 100), stance: clamp(cfg.stance ?? 48, 0, 100),
      stanceOrbs: (cfg.stanceOrbs || ORBS.slice(0, clamp((cfg.orbs ?? 0) + Math.round(Number(cfg.talentMods?.openingStanceOrbs ?? stats?.talentMods?.combat?.openingStanceOrbs) || 0), 0, 6))).filter(orb => ORBS.includes(orb)).slice(-6),
      casting: null, ...Object.fromEntries(TIMERS.map(key => [key, 0])), aiThinkMs: 0,
      isBoss: Boolean(cfg.boss),
      bossMechanics: Array.isArray(cfg.bossMechanics) ? cfg.bossMechanics.slice() : [],
      bossMechCdMs: 4200,
      bossMechIdx: 0,
      maxOuter, maxInner, maxGuard, guard: maxGuard,
      outerDamage: Math.round(clamp(cfg.outerDamage ?? maxOuter * (1 - clamp(cfg.outer ?? 100, 0, 100) / 100), 0, maxOuter)),
      innerDamage: Math.round(clamp(cfg.innerDamage ?? maxInner * (1 - clamp(cfg.inner ?? 100, 0, 100) / 100), 0, maxInner)),
      parts: partMap(id => clamp(cfg.parts?.[id] ?? 0, 0, 100)),
      wounds: partMap(id => ({ outer: 0, inner: 0, ...cfg.wounds?.[id], sealed: 0 })),
      force: (36 + bili + (stats?.outerAtk ?? 104) * 0.18 + (/blade|staff/.test(wk) ? 8 : 0)) * rank * campBoost * (field?.id === "hanhai" ? 1.06 : 1),
      finesse: (22 + dingli * 0.78 + wuxing * 0.77 + (/sword|qin/.test(wk) ? 8 : 0)) * rank * (field?.id === "xijiange" && wk === "sword" ? 1.08 : 1),
      swift: (34 + (stats?.speed ?? 124) * 0.55) * rank * (field?.id === "guangling" && favored ? 1.08 : 1),
      deflect: (26 + gengu * 0.7 + bili * 0.45) * rank * campBoost,
      parry: (35 + dingli * 0.86) * rank,
      dodge: (28 + shenfa * 0.8 + (stats?.dodge ?? 26) * 0.38) * rank,
      pierceOuter: (38 + bili * 0.87 + (stats?.pierce ?? 26) * 0.36) * rank,
      pierceInner: (36 + zhenqi * 0.93 + wuxing * 0.12) * rank,
      guardOuter: (32 + gengu * 0.84 + (Number(equipment.defOuter) || 0) * 1.3) * rank * campBoost,
      guardInner: (31 + zhenqi * 0.82 + (Number(equipment.defInner) || 0) * 1.3) * rank * campBoost,
      outerPower: (stats?.outerAtk ?? 104) / 104,
      innerPower: (stats?.innerAtk ?? 129) / 129,
      attackPower: 86 * rank * poolScale * campBoost,
      reflect: Number(equipment.reflect) || 0,
      qiRate: 3.4 + (stats?.qiRate ?? 25) * 0.08,
      critBonus: Number(cfg.talentMods?.critChance ?? stats?.talentMods?.combat?.critChance) || 0,
      critDmgBonus: Number(cfg.talentMods?.critDmgPct ?? stats?.talentMods?.combat?.critDmgPct) || 0,
      skillPowerBonus: Number(cfg.talentMods?.skillPowerPct ?? stats?.talentMods?.combat?.skillPowerPct) || 0,
      guardIgnore: Number(cfg.talentMods?.guardIgnorePct ?? stats?.talentMods?.combat?.guardIgnorePct) || 0,
      reflectBonus: Number(cfg.talentMods?.reflectPct ?? stats?.talentMods?.combat?.reflectPct) || 0,
      dmgReduce: Number(cfg.talentMods?.dmgReducePct ?? stats?.talentMods?.combat?.dmgReducePct) || 0,
      healBonus: Number(cfg.talentMods?.healMul ?? stats?.talentMods?.combat?.healMul) || 0,
      guardBreakBonus: Number(cfg.talentMods?.guardBreakBonus ?? stats?.talentMods?.combat?.guardBreakBonus) || 0,
      atkSpeedBonus: Number(cfg.talentMods?.atkSpeedBonus ?? stats?.talentMods?.combat?.atkSpeedBonus) || 0,
      skillCdReducePct: Number(cfg.talentMods?.skillCdReducePct ?? stats?.talentMods?.combat?.skillCdReducePct) || 0,
      skillSealBonus: Number(cfg.talentMods?.skillSealBonus ?? stats?.talentMods?.combat?.skillSealBonus) || 0,
      critExtraOrbChance: Number(cfg.talentMods?.critExtraOrbChance ?? stats?.talentMods?.combat?.critExtraOrbChance) || 0
    };
  }

  function defeated(f) {
    return f.outerDamage >= f.maxOuter || f.innerDamage >= f.maxInner;
  }

  function publicFighter(f) {
    const outerHp = f.maxOuter - f.outerDamage;
    const innerHp = f.maxInner - f.innerDamage;
    return {
      id: f.id, name: f.name, realmName: f.realmName, wepIdx: f.wepIdx, weaponName: weaponOf(f).name,
      outer: Math.ceil(100 * outerHp / f.maxOuter), inner: Math.ceil(100 * innerHp / f.maxInner),
      outerHp, innerHp, maxOuter: f.maxOuter, maxInner: f.maxInner, outerDamage: f.outerDamage, innerDamage: f.innerDamage,
      guardHp: f.guard, maxGuard: f.maxGuard, guard: f.guardBuffMs > 0, defeated: defeated(f),
      qi: f.qi, breath: f.qi, stance: f.stance, posture: f.stance, orbs: f.stanceOrbs.length, stanceOrbs: f.stanceOrbs.slice(),
      parts: { ...f.parts }, wounds: partMap(id => ({ ...f.wounds[id] })),
      techniques: Object.fromEntries(SLOTS.map(slot => [slot, f.techniques[slot].name]))
    };
  }

  function emit(match, events, type, actor, target, details = {}, line) {
    events.push({ type, actorSide: actor?.side, targetSide: target?.side, elapsedMs: match.elapsedMs, distance: match.distance, ...details });
    if (line) {
      match.log.push(line);
      if (match.log.length > 80) match.log.shift();
    }
  }

  function end(match, events, winner, reason, line) {
    Object.assign(match, { ended: true, winner, endReason: reason });
    for (const side of SIDES) match[side].casting = null;
    emit(match, events, "end", null, null, { winner, reason }, line);
  }

  function settle(match, events) {
    const a = defeated(match.left);
    const b = defeated(match.right);
    if (!a && !b && match.elapsedMs < LIMIT_MS) return;
    const injury = f => f.outerDamage / f.maxOuter + f.innerDamage / f.maxInner;
    const gap = injury(match.right) - injury(match.left);
    const winner = a && b ? "draw" : a ? "right" : b ? "left" : Math.abs(gap) < 0.01 ? "draw" : gap > 0 ? "left" : "right";
    const reason = a || b ? "defeat" : "time_limit";
    const outcome = winner === "draw" ? "双方战成平局" : match[winner].name + " 胜出";
    end(match, events, winner, reason, (reason === "time_limit" ? "时限已到，" : "") + outcome + "。");
  }

  // Player-only balance for the three Shaolin martial-art archetypes.
  const MARTIAL_BALANCE = {
    "燃木刀法": { damage: 0.90, hp: 0.90 },
    "阿难破戒刀法": { damage: 0.90, hp: 0.90 },
    "罗汉拳": { damage: 0.95, hp: 0.91 },
    "韦陀杵": { damage: 0.81, hp: 0.76 },
    "伏魔杖法": { damage: 0.81, hp: 0.76 }
  };

  function applyMartialBalance(f, cfg) {
    if (!cfg.isCampaignPlayer) return;
    const art = [f.techniques.cuipo1, f.techniques.cuipo2].find(t => t && Object.hasOwn(MARTIAL_BALANCE, t.name));
    if (!art) return;
    const balance = MARTIAL_BALANCE[art.name];
    f.attackPower *= balance.damage;
    for (const [maxKey, damageKey] of [["maxOuter", "outerDamage"], ["maxInner", "innerDamage"]]) {
      const before = f[maxKey];
      f[maxKey] = Math.max(1, Math.round(before * balance.hp));
      f[damageKey] = Math.round(f[damageKey] * f[maxKey] / before);
    }
  }

  function createMatch(opts = {}, legacyRight, legacyOptions) {
    if (legacyRight !== undefined) opts = { ...legacyOptions, left: opts, right: legacyRight };
    const { left = {}, right = {}, field = null } = opts;
    const campaignScale = Boolean(left.computedStats || right.computedStats);
    const match = {
      left: buildFighter(left, "left", field, campaignScale), right: buildFighter(right, "right", field, campaignScale),
      field, weather: opts.weather || (typeof window !== "undefined" && window.GameWeather ? window.GameWeather.getCurrent() : null), elapsedMs: 0, paused: Boolean(opts.paused), speedMul: SPEEDS.includes(opts.speedMul) ? opts.speedMul : 1,
      distance: clamp(opts.distance ?? 5.2, 2, 9), aiLeft: Boolean(opts.aiLeft), aiRight: opts.aiRight !== false, aiLeftProfile: opts.aiLeftProfile || "optimal", aiRightProfile: opts.aiRightProfile || "enemy",
      ended: false, winner: null, endReason: "", log: []
    };
    applyMartialBalance(match.left, left);
    match.log.push(`${match.left.name} 对阵 ${match.right.name}，身距 ${match.distance.toFixed(1)} 丈。`);
    settle(match, []);
    return match;
  }

  const result = (match, events = [], message = "") => ({ match, events, changed: !message, ok: !message, message });
  const fail = (match, message) => result(match, [], message);
  const fighterAt = (match, side) => SIDES.includes(side) ? match?.[side] : null;
  const activeFighter = (match, side) => !match?.ended && fighterAt(match, side);

  function setPaused(match, paused) {
    if (!match || match.ended) return fail(match, "此战已了。");
    match.paused = Boolean(paused);
    return result(match);
  }

  function togglePause(match) {
    return setPaused(match, !match?.paused);
  }

  function setSpeed(match, speedMul) {
    if (!match || match.ended || !SPEEDS.includes(speedMul)) return fail(match, "倍速不可用。");
    match.speedMul = speedMul;
    return result(match);
  }

  function setMoveIntent(match, side, intent) {
    const f = activeFighter(match, side);
    if (!f || !Object.hasOwn(INTENTS, intent)) return fail(match, "步法指令不可用。");
    if (f.moveIntent !== intent) {
      f.moveIntent = intent;
      f.moveProgress = 0;
      f.strideRemaining = 0;
    }
    return result(match);
  }

  function skillStatus(match, side, slotOrIndex) {
    const f = activeFighter(match, side);
    const slot = typeof slotOrIndex === "number" ? SLOTS[slotOrIndex] : slotOrIndex;
    const skill = (f && SLOTS.includes(slot)) ? f.techniques[slot] : null;
    if (!skill) return { ready: false, message: "招式不可用。" };
    const cooldownMs = f.skillCdMs[slot];
    let message = "";
    if (f.casting) message = "正在运功。";
    else if (f.stunMs > 0) message = "硬直中，暂不能运功。";
    else if (cooldownMs > 0) message = "此招尚在回息。";
    else if (f.qi < skill.qiCost || f.stance < skill.stanceCost || f.stanceOrbs.length < skill.orbCost) {
      message = `需提气 ${skill.qiCost}、架势 ${skill.stanceCost}、式珠 ${skill.orbCost}。`;
    } else if (skill.kind === "cuipo" && !inRange(match.distance, weaponOf(f))) message = "对手超出当前兵器射程。";
    return { skill, cooldownMs, ready: !message, message };
  }

  function castSkill(match, side, slotOrIndex) {
    const { skill, message } = skillStatus(match, side, slotOrIndex);
    if (message) return fail(match, message);
    const f = match[side];
    f.qi -= skill.qiCost;
    f.stance -= skill.stanceCost;
    f.stanceOrbs.splice(0, skill.orbCost);
    f.casting = { ...skill, targetParts: { ...skill.targetParts }, progress: 0 };
    const events = [];
    emit(match, events, "cast_start", f, skill.kind === "cuipo" ? match[opponent(side)] : f,
      { slot: skill.slot, skillName: skill.name, durationMs: skill.durationMs, isOriginal: skill.isOriginal }, `${f.name} 开始运功「${skill.name}」。`);
    return result(match, events);
  }

  function switchWeapon(match, side, slotOrBand) {
    const f = activeFighter(match, side);
    const index = typeof slotOrBand === "string" ? DISTANCE_BANDS.findIndex(band => band.id === slotOrBand) : slotOrBand;
    if (!f || ![0, 1, 2].includes(index)) return fail(match, "兵器槽不可用。");
    if (f.casting) return fail(match, "运功中暂不能换兵。");
    if (f.wepIdx === index) return fail(match, "已持此兵。");
    if (f.switchCdMs > 0) return fail(match, "尚未稳住换兵架势。");
    f.wepIdx = index;
    f.switchCdMs = 1600;
    const weapon = weaponOf(f);
    const events = [];
    emit(match, events, "switch_weapon", f, f, { slot: index, weaponName: weapon.name, isOriginal: weapon.isOriginal }, `${f.name} 换持「${weapon.name}」。`);
    return result(match, events);
  }

  function recover(f, qi, stance) {
    f.qi = clamp(f.qi + qi, 0, 100);
    f.stance = clamp(f.stance + stance, 0, 100);
  }

  function heal(f, outerPct, innerPct, parts, bonusPart) {
    const outer = Math.min(f.outerDamage, Math.round(f.maxOuter * clamp(outerPct ?? 0, 0, 100) / 100));
    const inner = Math.min(f.innerDamage, Math.round(f.maxInner * clamp(innerPct ?? 0, 0, 100) / 100));
    for (const { id } of PARTS) {
      const wound = f.wounds[id];
      if (outer) wound.outer *= 1 - outer / f.outerDamage;
      if (inner) wound.inner *= 1 - inner / f.innerDamage;
      f.parts[id] = Math.max(0, f.parts[id] - parts * (id === bonusPart ? 1.25 : 1));
    }
    f.outerDamage -= outer;
    f.innerDamage -= inner;
    return { outer, inner };
  }

  function isRecoveryPill(item) {
    const effect = item?.effect;
    return Boolean(effect && (!item.category || item.category === "medicine") && !effect.combatThrow &&
      ["healOuter", "healInner", "healPart", "restoreBreath", "restoreQi", "clearSeal"].some(key => effect[key] > 0));
  }

  function useRecoveryPill(match, side, item) {
    const f = activeFighter(match, side);
    if (!f || !isRecoveryPill(item)) return fail(match, "此物不可用于战中恢复。");
    if (f.pillCdMs > 0) return fail(match, "药力尚未化开。");
    const effect = item.effect;
    const healed = heal(f, effect.healOuter, effect.healInner, Math.max(0, Number(effect.healPart) || 0) * 100 / 3);
    recover(f, Math.max(0, Number(effect.restoreQi ?? effect.restoreBreath) || 0), 0);
    f.sealTimerMs = 0;
    for (const wound of Object.values(f.wounds)) wound.sealed = 0;
    f.pillCdMs = 5000;
    const events = [];
    emit(match, events, "pill", f, f, { itemName: item.name, isOriginal: original(item) || original(item.raw), ...healed },
      `${f.name} 服用「${item.name || "恢复丹药"}」。`);
    return result(match, events);
  }

  function meditate(match, side) {
    return castSkill(match, side, "tiaoxi");
  }

  function retreat(match, side) {
    const f = activeFighter(match, side);
    if (!f) return fail(match, "此战已了。");
    const events = [];
    end(match, events, opponent(side), "retreat", `${f.name} 抽身撤退。`);
    return result(match, events);
  }

  function hurt(f, id, outer, inner) {
    const cheats = typeof window !== "undefined" && window.GameDevCheats;
    if (cheats && cheats.active) {
      if (cheats.godMode && f.side === "left") return { outerDmg: 0, innerDmg: 0, damage: 0, severity: 0 };
      if (cheats.oneHitKo && f.side === "right" && (outer > 0 || inner > 0)) { outer = f.maxOuter; inner = f.maxInner; }
    }
    const outerDmg = Math.min(f.maxOuter - f.outerDamage, Math.round(Math.max(0, outer)));
    const innerDmg = Math.min(f.maxInner - f.innerDamage, Math.round(Math.max(0, inner)));
    f.outerDamage += outerDmg;
    f.innerDamage += innerDmg;
    f.wounds[id].outer += outerDmg;
    f.wounds[id].inner += innerDmg;
    const severity = outerDmg / f.maxOuter + innerDmg / f.maxInner;
    f.parts[id] = clamp(f.parts[id] + severity * 205, 0, 100);
    return { outerDmg, innerDmg, damage: outerDmg + innerDmg, severity };
  }

  function pickPart(weights) {
    const weightOf = part => weights?.[part.id] ?? part.weight;
    let roll = rand() * PARTS.reduce((total, part) => total + weightOf(part), 0);
    return PARTS.find(part => (roll -= weightOf(part)) < 0) || PARTS[1];
  }

  function interrupt(match, events, attacker, defender, partId, severity, hitRatio, penetration, seal) {
    if (!defender.casting?.interruptible || defender.guardBuffMs > 0 || defeated(defender)) return;
    const stability = defender.dingli * partPenalty(defender, "head", 0.35);
    const pressure = severity * 220 + (hitRatio - 1) * 24 + (penetration - 1) * 25 + (seal ? 48 : 0) +
      (defender.sealTimerMs > 0 ? 12 : 0);
    if (pressure < 22 + stability * 0.34) return;
    const { name, slot } = defender.casting;
    defender.casting = null;
    defender.skillCdMs[slot] = 1100;
    defender.stunMs = 650;
    recover(defender, -8, -10);
    emit(match, events, "interrupt", attacker, defender, { partId, slot, skillName: name },
      `${attacker.name} 破招打断！${defender.name} 的「${name}」运功中断。`);
  }

  function strike(match, events, attacker, defender, skill) {
    const weapon = weaponOf(attacker);
    const part = pickPart(skill?.targetParts);
    const orb = skill ? (skill.slot === "cuipo2" ? "点" : weapon.stances[0]) : weapon.stances[Math.floor(rand() * weapon.stances.length)];
    const [hit, defense] = HIT_TYPES[orb];
    const wxMod = (typeof window !== "undefined" && window.GameWeather && match.weather)
      ? window.GameWeather.getCombatModifiers(match.weather, { skill, weapon, fighter: attacker, defender })
      : null;
    const aim = (attacker[hit] * (hit === "finesse" ? partPenalty(attacker, "head", 0.27) : 1) +
      (Number(weapon.atkBonus) || 0) * 0.8) * (wxMod ? wxMod.hitMul : 1);
    const footwork = defender.footworkBuffMs > 0 ?
      1 + 0.45 * defender.footworkPower + (defender.footworkPart === part.id ? 0.15 : 0) : 1;
    const footBonus = defense === "dodge" ? footwork : (1 + (footwork - 1) * 0.45);
    const evade = defender[defense] * (defense === "dodge" ?
      partPenalty(defender, "foot", 0.32) : 1) * footBonus * (wxMod && defense === "dodge" ? wxMod.evadeMul : 1);
    const hitRatio = aim / Math.max(1, evade);
    const name = skill?.name || weapon.name;
    const details = { partId: part.id, slot: skill?.slot, skillName: name, isOriginal: skill?.isOriginal ?? weapon.isOriginal };
    const type = skill ? "cast_complete" : "strike";
    const reach = inRange(match.distance, weapon);
    const counterOpening = Boolean(skill && (defender.casting || attacker.footworkBuffMs > 0));
    const chance = clamp(0.73 + (hitRatio - 1) * 0.42 + (skill ? 0.1 : 0) + (counterOpening ? 0.08 : 0), 0.12, 0.98);
    if (!reach || rand() >= chance) {
      if (reach) recover(defender, 4, 8);
      emit(match, events, type, attacker, defender, { ...details, missed: true, text: reach ? "化解" : "超出射程" },
        `${attacker.name} 的「${name}」${reach ? "被化解" : "落空，身距已变"}。`);
      return;
    }
    const crit = rand() < clamp(0.08 + (match.field?.id === "shenghuo" ? 0.08 : 0) + (attacker.critBonus || 0), 0.02, 0.38);
    const form = skill || weapon;
    const bonus = skill?.bonusPart === part.id;
    const critMul = 1.44 + clamp(attacker.critDmgBonus || 0, -0.15, 0.36);
    const starterInnerCap = (skill && skill.name === "玄阴指" && (attacker.realmIdx || 0) === 0) ? 0.68 : 1;
    const skillMul = skill ? 2.55 * skill.powerMultiplier * starterInnerCap * (1 + clamp(attacker.skillPowerBonus || 0, -0.15, 0.25)) : 1;
    const raw = attacker.attackPower * skillMul * (counterOpening ? 1.26 : 1) * (bonus ? 1.15 : 1) * (crit ? critMul : 1) *
      (skill && match.field?.id === "tianting" ? 1.10 : 1) * (wxMod ? wxMod.damageMul : 1) * (0.91 + rand() * 0.18);
    const perfectGuard = defender.guardBuffMs > 3500;
    const guard = defender.guardBuffMs > 0 ?
      1 + (perfectGuard ? 0.58 : 0.34) * defender.guardPower + (defender.guardPart === part.id ? 0.12 : 0) : 1;
    const guardIgnoreMul = 1 - clamp(attacker.guardIgnore || 0, 0, 0.20);
    const shield = guard * partPenalty(defender, "chest", 0.25) * guardIgnoreMul;
    const pierceOuter = (attacker.pierceOuter + (Number(weapon.atkBonus) || 0)) * (skill ? 1.22 : 1) * (bonus ? 1.12 : 1);
    const pierceInner = attacker.pierceInner * (skill ? 1.27 : 1) * (bonus ? 1.12 : 1);
    const outerDefense = defender.guardOuter * shield / Math.max(1, pierceOuter);
    const innerDefense = defender.guardInner * shield / Math.max(1, pierceInner);
    const isGuardBreakMech = skill && skill.bossMech === "guard_break";
    const isQiSurgeMech = skill && skill.bossMech === "qi_surge";
    const mechGuardMul = isGuardBreakMech ? (defender.guardBuffMs > 0 ? 0.58 : 1.42) : (isQiSurgeMech ? 1.32 : 1);
    if (isGuardBreakMech && defender.guardBuffMs <= 0) {
      defender.guard = Math.max(0, defender.guard - defender.maxGuard * 0.30);
    } else if (isGuardBreakMech && defender.guardBuffMs > 0) {
      recover(defender, 12, 8);
      emit(match, events, "boss_counter", defender, attacker, { mechanic: "guard_break" },
        `【卸力化解】${defender.name} 以护体真气卸去 ${attacker.name} 破防重斩大半威势，顺势提气回势！`);
    }
    const guardLoss = Math.min(defender.guard, raw * 0.55 * (1 + clamp(attacker.guardBreakBonus || 0, 0, 0.35)));
    defender.guard -= guardLoss;
    const realmGap = (defender.realmIdx || 0) - (attacker.realmIdx || 0);
    const realmPressure = realmGap <= 0 ? 1 : (realmGap === 1 ? (skill ? 1.0 : 0.94) : Math.max(0.16, 0.38 / realmGap));
    const dmgMit = 1 - clamp(defender.dmgReduce || 0, -0.12, 0.15);
    const power = (raw - guardLoss * 0.53) * realmPressure * dmgMit * mechGuardMul;
    const outer = power * form.outerRatio * attacker.outerPower * partPenalty(attacker, "hand", 0.29);
    const inner = power * form.innerRatio * attacker.innerPower * part.innerMul;
    const rebounds = ratio => ratio >= 1.65 || (defender.guardBuffMs > 0 && ratio > 1);
    const outerRebound = outer > 0 && rebounds(outerDefense);
    const innerRebound = inner > 0 && rebounds(innerDefense);
    const scale = defenseRatio => clamp(1 / (0.35 + defenseRatio * 0.72), 0.27, 1.55);
    const hitDamage = hurt(defender, part.id,
      outer * scale(outerDefense) * (outerRebound ? (perfectGuard ? 0.56 : 0.78) : 1), inner * scale(innerDefense) * (innerRebound ? (perfectGuard ? 0.56 : 0.78) : 1));
    if (!skill) {
      attacker.stanceOrbs.push(orb);
      if (crit || (attacker.critExtraOrbChance > 0 && rand() < attacker.critExtraOrbChance)) attacker.stanceOrbs.push(weapon.stances[(weapon.stances.indexOf(orb) + 1) % weapon.stances.length]);
      if (attacker.stanceOrbs.length > 6) attacker.stanceOrbs.splice(0, attacker.stanceOrbs.length - 6);
      recover(attacker, 10, 12);
    }
    const penetration = Math.max(form.outerRatio > 0 ? 1 / outerDefense : 0, form.innerRatio > 0 ? 1 / innerDefense : 0);
    const seal = (orb === "点" || (skill && attacker.skillSealBonus > 0)) && rand() < clamp((skill ? 0.62 : 0.23) + (skill ? (attacker.skillSealBonus || 0) : 0) + (hitRatio - 1) * 0.15 -
      defender.dingli * partPenalty(defender, "head", 0.35) * 0.002, 0.03, 0.82);
    const parried = outerRebound || innerRebound;
    const blocked = parried || (defender.guardBuffMs > 0 && guardLoss > 0);
    emit(match, events, type, attacker, defender, {
      ...details, ...hitDamage, isCrit: crit, blocked, stanceAdded: skill ? "" : orb, weaponKind: weapon.kind
    },
      `${attacker.name}「${name}」击中${defender.name}·${part.name}，外伤 ${hitDamage.outerDmg} / 内伤 ${hitDamage.innerDmg}。`);
    if (seal) {
      defender.wounds[part.id].sealed = 2400;
      defender.sealTimerMs = 2400;
      emit(match, events, "seal", attacker, defender, { partId: part.id }, `${defender.name}·${part.name}部封穴。`);
    }
    interrupt(match, events, attacker, defender, part.id, hitDamage.severity, hitRatio, penetration, seal);
    if (parried) {
      if (perfectGuard) {
        recover(defender, 14, 14);
        const defWep = weaponOf(defender);
        if (defender.stanceOrbs.length < 6 && defWep?.stances?.length) {
          defender.stanceOrbs.push(defWep.stances[0]);
        }
      }
      const reflected = (perfectGuard ? 0.21 : 0.11) + clamp(defender.reflect * 0.01 + (defender.reflectBonus || 0), 0, 0.24);
      const recoil = hurt(attacker, "chest", outerRebound ? outer * reflected : 0, innerRebound ? inner * reflected : 0);
      emit(match, events, "rebound", defender, attacker, { partId: "chest", ...recoil },
        `${defender.name} 护体反震，${attacker.name} 受震伤 ${recoil.damage}。`);
    }
  }

  function completeCast(match, events, f) {
    const skill = f.casting;
    f.casting = null;
    f.skillCdMs[skill.slot] = Math.round(skill.cooldownMs * (1 - clamp(f.skillCdReducePct || 0, 0, 0.25)));
    if (skill.kind === "cuipo") {
      strike(match, events, f, match[opponent(f.side)], skill);
      return;
    }
    const details = { slot: skill.slot, skillName: skill.name, kind: skill.kind, isOriginal: skill.isOriginal };
    if (skill.kind === "huti") {
      f.guardBuffMs = 5000;
      f.guardPower = skill.powerMultiplier;
      f.guardPart = skill.bonusPart;
      f.guard = clamp(f.guard + f.maxGuard * 0.30 * skill.powerMultiplier, 0, f.maxGuard);
    } else if (skill.kind === "qingling") {
      f.footworkBuffMs = 5000;
      f.footworkPower = skill.powerMultiplier;
      f.footworkPart = skill.bonusPart;
    } else {
      f.healCdMs = skill.cooldownMs;
      const potency = skill.powerMultiplier * (match.field?.id === "sunv" ? 1.18 : 1) * (1 + clamp(f.healBonus || 0, -0.25, 0.45));
      Object.assign(details, heal(f, 10 * potency, 13 * potency, 8 * potency, skill.bonusPart));
      recover(f, 25 * potency, 21 * potency);
    }
    emit(match, events, "cast_complete", f, f, details, `${f.name} 施展「${skill.name}」。`);
    emit(match, events, skill.kind === "tiaoxi" ? "heal" : "buff", f, f, details);
  }

  function tickFighter(match, f, dt, seconds) {
    for (const key of TIMERS) f[key] = Math.max(0, f[key] - dt);
    for (const slot of SLOTS) f.skillCdMs[slot] = Math.max(0, f.skillCdMs[slot] - dt);
    for (const wound of Object.values(f.wounds)) wound.sealed = Math.max(0, wound.sealed - dt);
    const seal = f.sealTimerMs > 0 ? 0.33 : 1;
    const wxTick = (typeof window !== "undefined" && window.GameWeather && match.weather)
      ? window.GameWeather.getCombatModifiers(match.weather, { fighter: f })
      : null;
    recover(f, seconds * f.qiRate * seal * partPenalty(f, "chest", 0.35) * (match.field?.id === "biyou" ? 1.18 : 1) * (wxTick ? wxTick.qiRateMul : 1),
      seconds * 4.4 * seal * partPenalty(f, "belly", 0.38) * (match.field?.id === "fusang" ? 1.18 : 1));
    f.guard = Math.min(f.maxGuard, f.guard + seconds * f.maxGuard * 0.038 * partPenalty(f, "chest", 0.30));
    if (f.stunMs > 0) return;
    if (f.casting) {
      const castSpeed = (f.casting.kind === "cuipo" && f.footworkBuffMs > 0) ? 1.28 : 1;
      f.casting.progress = clamp(f.casting.progress + 100 * dt * castSpeed / f.casting.durationMs, 0, 100);
    } else {
      const speed = weaponOf(f).speed * (35 + f.shenfa * 0.44 + f.swift * 0.05) * (1 + clamp(f.atkSpeedBonus || 0, -0.15, 0.20));
      f.atkProgress = Math.min(100, f.atkProgress + seconds * speed * (f.footworkBuffMs > 0 ? 1.28 : 1) *
        partPenalty(f, "hand", 0.32) * (f.sealTimerMs > 0 ? 0.70 : 1));
    }
  }

  function moveFighter(f, seconds, moveMul = 1) {
    const direction = INTENTS[f.moveIntent];
    if (!direction || f.stunMs > 0 || f.casting) return 0;
    const speed = (85 + f.shenfa * 1.25) * partPenalty(f, "foot", 0.40) * (f.footworkBuffMs > 0 ? 1.48 : 1) * moveMul;
    f.moveProgress += seconds * speed;
    if (f.moveProgress >= 100) {
      f.moveProgress -= 100;
      f.strideRemaining += 1;
    }
    const stride = Math.min(f.strideRemaining, seconds * speed / 100);
    f.strideRemaining -= stride;
    return stride * direction;
  }

  function decideAI(match, f, events, dt, profile) {
    f.aiThinkMs -= dt;
    if (f.aiThinkMs > 0 || f.casting || f.stunMs > 0) return;
    const tier = profile || (f.side === "left" ? (match.aiLeftProfile || "optimal") : (match.aiRightProfile || "enemy"));
    if (tier === "casual") {
      f.aiThinkMs = 700 + Math.round(rand() * 240);
    } else if (tier === "optimal") {
      f.aiThinkMs = 320;
    } else {
      f.aiThinkMs = 680;
    }
    const distance = match.distance;
    const enemy = match[opponent(f.side)];
    const enemyWeapon = weaponOf(enemy);
    const outerWorn = f.outerDamage / f.maxOuter;
    const innerWorn = f.innerDamage / f.maxInner;
    const worn = Math.max(outerWorn, innerWorn);
    const enemyInRange = inRange(distance, enemyWeapon);

    // Optimal AI uses matching recovery pill if player has one and needs that recovery
    if (tier === "optimal" && f.side === "left" && f.pillCdMs === 0 && window.GameState && window.GameItems) {
      const inv = window.GameState.get()?.inventory || [];
      const pillRow = inv.find(r => {
        if (r.qty <= 0) return false;
        const it = window.GameItems.getItem(r.id);
        if (!isRecoveryPill(it)) return false;
        const ef = it.effect || {};
        return (ef.healOuter > 0 && outerWorn > 0.22) ||
          (ef.healInner > 0 && innerWorn > 0.22) ||
          ((ef.restoreQi > 0 || ef.restoreBreath > 0) && f.qi < 55);
      });
      if (pillRow) {
        const pillItem = window.GameItems.getItem(pillRow.id);
        const res = useRecoveryPill(match, f.side, pillItem);
        if (res.ok) {
          if (typeof window.GameState.removeItem === "function") window.GameState.removeItem(pillRow.id, 1);
          events.push(...res.events);
          return;
        }
      }
    }

    if (!inRange(distance, weaponOf(f)) && f.switchCdMs === 0) {
      const shouldSwitch = tier !== "casual" || Math.abs(distance - weaponOf(f).rangeMax) > 1.2;
      if (shouldSwitch) {
        const index = f.weapons.findIndex(w => inRange(distance, w));
        if (index >= 0) events.push(...switchWeapon(match, f.side, index).events);
      }
    }
    const weapon = weaponOf(f);
    const min = weapon.rangeMin + 0.12;
    const max = weapon.rangeMax - 0.12;
    const kite = tier === "optimal" && max > enemyWeapon.rangeMax + 0.32 && (f.wepIdx === 2 || worn > 0.45);
    const intent = distance > max ? "advance" :
      (distance < min || (kite && distance < enemyWeapon.rangeMax + 0.25)) ? "retreat" : "hold";
    setMoveIntent(match, f.side, intent);

    const candidates = [];
    if (tier === "optimal") {
      // 1. Reactive Perfect-Parry right before enemy cuipo or basic strike (grants 霸体 + +14 qi/stance + orb!)
      if (f.guardBuffMs === 0 && (enemy.casting?.kind === "cuipo" || (enemyInRange && enemy.atkProgress > 75))) {
        candidates.push("huti");
      }
      // 2. Interrupt enemy interruptible casts immediately
      if (enemy.casting?.interruptible && inRange(distance, weapon)) {
        candidates.push("cuipo1", "cuipo2");
      }
      // 3. Keep qingling up (enables +40% 破招 combo, +28% atk speed, +28% cast speed)
      if (f.footworkBuffMs === 0) {
        candidates.push("qingling");
      }
      // 4. Cast cuipo with 霸体 or qingling combo or safe window (never cancel an 85%+ basic attack unless countering)
      if (inRange(distance, weapon) && (f.atkProgress < 80 || enemy.casting?.interruptible) &&
          (f.guardBuffMs > 700 || f.footworkBuffMs > 600 || enemy.stunMs > 0 || enemy.atkProgress < 45)) {
        const c1 = f.techniques.cuipo1, c2 = f.techniques.cuipo2;
        const s1 = (c1?.powerMultiplier || 1) * (enemy.guardOuter <= enemy.guardInner ? 1.08 : 0.96);
        const s2 = (c2?.powerMultiplier || 1) * (enemy.guardInner < enemy.guardOuter ? 1.08 : 0.96);
        candidates.push(s1 >= s2 ? "cuipo1" : "cuipo2", s1 >= s2 ? "cuipo2" : "cuipo1");
      }
      // 5. Meditate safely under 霸体 when significantly wounded
      if (worn > 0.45 && (f.guardBuffMs > 1400 || !enemyInRange || enemy.stunMs > 0)) {
        candidates.push("tiaoxi");
      }
    } else if (tier === "casual") {
      if (worn > 0.55 && rand() < 0.45) candidates.push("tiaoxi");
      if (inRange(distance, weapon) && rand() < 0.64) candidates.push(rand() < 0.5 ? "cuipo1" : "cuipo2");
      if (worn > 0.40 && f.guardBuffMs === 0 && rand() < 0.42) candidates.push("huti");
      if (f.footworkBuffMs === 0 && rand() < 0.32) candidates.push("qingling");
    } else {
      if (worn > 0.55 && enemy.atkProgress < 60 && rand() < 0.55) candidates.push("tiaoxi");
      if (inRange(distance, weapon) && rand() < 0.58) {
        candidates.push(enemy.guardOuter > enemy.guardInner ? "cuipo2" : "cuipo1");
        if (worn > 0.36 && f.guardBuffMs === 0 && rand() < 0.55) candidates.push("huti");
      } else if (f.footworkBuffMs === 0 && rand() < 0.40) candidates.push("qingling");
    }
    const ready = candidates.find(slot => skillStatus(match, f.side, slot).ready);
    if (ready) events.push(...castSkill(match, f.side, ready).events);
  }

  function tickBossMechanics(match, f, enemy, events, dt) {
    if (!f || !enemy || !f.bossMechanics || !f.bossMechanics.length || defeated(f) || defeated(enemy)) return;
    f.bossMechCdMs = Math.max(0, (f.bossMechCdMs || 0) - dt);
    if (f.bossMechCdMs > 0 || f.stunMs > 0 || f.casting) return;
    const mech = f.bossMechanics[f.bossMechIdx % f.bossMechanics.length];
    f.bossMechIdx = (f.bossMechIdx || 0) + 1;
    if (mech === "guard_break") {
      f.casting = {
        slot: "cuipo1", kind: "cuipo", name: "破防重斩",
        durationMs: 1350, progress: 0, interruptible: false,
        powerMultiplier: 1.42, outerRatio: 0.85, innerRatio: 0.15, bonusPart: "chest",
        bossMech: "guard_break", cooldownMs: 4200
      };
      f.bossMechCdMs = 6400;
      emit(match, events, "boss_mechanic", f, enemy, { mechanic: "guard_break" },
        `【破防蓄力】${f.name} 聚势沉肩，即将劈出破防重斩！（运起护体可卸去大半威势）`);
    } else if (mech === "qi_surge") {
      f.casting = {
        slot: "cuipo2", kind: "cuipo", name: "真气蓄势 · 绝学",
        durationMs: 1550, progress: 0, interruptible: true,
        powerMultiplier: 1.48, outerRatio: 0.25, innerRatio: 0.75, bonusPart: "belly",
        bossMech: "qi_surge", cooldownMs: 4800
      };
      f.bossMechCdMs = 7200;
      emit(match, events, "boss_mechanic", f, enemy, { mechanic: "qi_surge" },
        `【真气蓄势】${f.name} 气机贯通百会，正在酝酿绝学！（速以摧破招式打断！）`);
    } else if (mech === "qi_burn") {
      enemy.qi = Math.max(0, enemy.qi - 14);
      enemy.guard = Math.max(0, enemy.guard - enemy.maxGuard * 0.16);
      const burnDmg = Math.round(enemy.maxInner * 0.042);
      enemy.innerDamage = Math.min(enemy.maxInner - 1, enemy.innerDamage + burnDmg);
      f.bossMechCdMs = 5800;
      emit(match, events, "boss_mechanic", f, enemy, { mechanic: "qi_burn", burnDmg },
        `【内耗灼烧】${f.name} 煞气透体，灼耗真气 14 点与护体真气，造成内耗 ${burnDmg}！`);
    }
  }

  function step(match, dtMs) {
    const events = [];
    const dt = Math.min(clamp(dtMs, 0, 100) * match.speedMul, LIMIT_MS - match.elapsedMs);
    if (match.ended || match.paused || dt <= 0) return { match, events, changed: false };
    // Small slices keep movement, cooldowns and strike ordering consistent at every speed.
    let remaining = dt;
    while (remaining > 0 && !match.ended) {
      const slice = Math.min(remaining, 20);
      remaining -= slice;
      match.elapsedMs += slice;
      const fighters = [match.left, match.right];
      for (const f of fighters) tickFighter(match, f, slice, slice / 1000);
      if (match.aiLeft) decideAI(match, match.left, events, slice, match.aiLeftProfile || "optimal");
      if (match.aiRight) decideAI(match, match.right, events, slice, match.aiRightProfile || "enemy");
      tickBossMechanics(match, match.right, match.left, events, slice);
      const wxMove = (typeof window !== "undefined" && window.GameWeather && match.weather)
        ? window.GameWeather.getCombatModifiers(match.weather).moveSpeedMul : 1;
      const [leftMove, rightMove] = fighters.map(f => moveFighter(f, slice / 1000, wxMove));
      match.distance = clamp(match.distance + leftMove + rightMove, 2, 9);
      // Ready actions resolve in order of initiative. A strike can interrupt a ready cast.
      if (match.right.swift > match.left.swift) fighters.reverse();
      for (const f of fighters) {
        const enemy = match[opponent(f.side)];
        if (defeated(f) || defeated(enemy) || f.stunMs > 0) continue;
        if (f.casting?.progress >= 100) completeCast(match, events, f);
        else if (!f.casting && f.atkProgress >= 100 && inRange(match.distance, weaponOf(f))) {
          f.atkProgress = 0;
          strike(match, events, f, enemy);
        }
      }
      settle(match, events);
    }
    return { match, events, changed: true };
  }

  function cfgFromGameState(side) {
    const gs = window.GameState;
    if (!gs || side !== "left") return {};
    const s = gs.get();
    const stats = gs.getComputedStats();
    // Companions support the duelist with a fraction of their current combat stats.
    for (const id of s.partyIds) {
      if (id === s.protagonistId || !gs.getMember(id)) continue;
      const support = gs.getComputedStats(null, null, id);
      for (const stat of ["maxGuard", "outerAtk", "innerAtk", "qiRate", "speed", "dodge", "pierce", "resistSeal"]) {
        stats[stat] += Math.max(0, support[stat]) * 0.05;
      }
    }
    const swornBonus = (typeof window !== "undefined" && window.GameRelations && typeof window.GameRelations.swornBonus === "function")
      ? Math.max(0, Math.min(0.12, Number(window.GameRelations.swornBonus()) || 0))
      : 0;
    if (swornBonus > 0) {
      stats.outerAtk = Math.round(stats.outerAtk * (1 + swornBonus));
      stats.innerAtk = Math.round(stats.innerAtk * (1 + swornBonus));
      stats.maxGuard = Math.round(stats.maxGuard * (1 + swornBonus));
    }
    const parts = s.parts || s.battle?.left?.parts;
    return {
      id: s.protagonistId, isCampaignPlayer: true, char: gs.getPlayerChar(), realm: s.realm, outer: s.outerHp, inner: s.innerHp,
      // Campaign saves store body-part severity in the legacy 0–3 scale.
      parts: partMap(id => clamp(parts?.[id] ?? 0, 0, 3) * 100 / 3),
      computedStats: stats,
      equipment: window.GameItems?.getEquipStats(s.equipment || {}),
      ...stats.weapons,
      techniques: s.equippedTechniques,
      getTechniquePractice: gs.getTechniquePractice
    };
  }

  window.GameCombatEngine = {
    REALMS, BATTLEFIELDS, PARTS, DISTANCE_BANDS, WEAPON_KITS,
    inferRealmBounds, realmIndexOf, inferWeaponKind, getSkillsForRealm, cfgFromGameState,
    currentDistance, bandOfDistance, publicFighter, defeated,
    createMatch, step, setPaused, togglePause, setSpeed, setMoveIntent, castSkill, switchWeapon,
    useRecoveryPill, meditate, retreat, skillStatus, isRecoveryPill
  };
})();
