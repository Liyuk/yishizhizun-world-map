/* 《一世之尊》诸天竞技场 · 真·太吾绘卷式武道对决
 * - 角色境界「上限 + 下限」双向约束：无低境阶段的大能不会出现在低境对决池
 * - 分境界功法直连 WIKI_DATA.characters[].techniques_by_realm（卡境界严格锁招）
 * - 优先使用 assets/v6_bespoke/portraits/ 实绘立绘（缺失自动回退宋墨 SVG）
 * - 核心太吾算法：内外伤双血条 / 五部位伤势 / 三件兵刃自动切换 / 6珠攒「式」 /
 *   提气+架势双槽 / 催破·护体(3回合减伤反震)·轻灵(闪避位移)·调息 / 三维对抗 / 变招·破绽·封穴
 */
(function () {
  "use strict";

  const REALMS = [
    { id: 0, name: "蓄气", key: "xuqi_kaiqiao", mul: 0.72 },
    { id: 1, name: "开窍", key: "xuqi_kaiqiao", mul: 0.94 },
    { id: 2, name: "外景", key: "waijing", mul: 1.28 },
    { id: 3, name: "法身", key: "fashen", mul: 1.76 },
    { id: 4, name: "传说", key: "chuanshuo_zaohua_bian", mul: 2.34 },
    { id: 5, name: "造化", key: "chuanshuo_zaohua_bian", mul: 2.95 },
    { id: 6, name: "彼岸", key: "chuanshuo_zaohua_bian", mul: 3.60 },
  ];

  const PARTS = [
    { id: "head", name: "头", weight: 14, innerMul: 1.15 },
    { id: "chest", name: "胸", weight: 26, innerMul: 1.25 },
    { id: "belly", name: "腹", weight: 22, innerMul: 1.20 },
    { id: "hand", name: "手", weight: 20, innerMul: 0.90 },
    { id: "foot", name: "脚", weight: 18, innerMul: 0.85 },
  ];

  const CAMP_THEME = {
    "玉虚主角团": { bg1: "#3a2a14", bg2: "#16100a", accent: "#f0c869", robe: "#243044", aura: "rgba(240,200,105,0.42)" },
    "佛门圣地": { bg1: "#422c14", bg2: "#18100a", accent: "#e8a24a", robe: "#7a441e", aura: "rgba(232,162,74,0.42)" },
    "道门昆仑": { bg1: "#183142", bg2: "#0d161d", accent: "#78c2f0", robe: "#2c4c63", aura: "rgba(120,194,240,0.42)" },
    "大晋大周": { bg1: "#421e1a", bg2: "#190c0a", accent: "#e07764", robe: "#6b2620", aura: "rgba(224,119,100,0.42)" },
    "世家江湖": { bg1: "#17332b", bg2: "#0b1814", accent: "#6bc2a3", robe: "#255246", aura: "rgba(107,194,163,0.42)" },
    "魔门九幽": { bg1: "#36182c", bg2: "#140911", accent: "#c76b94", robe: "#401d35", aura: "rgba(199,107,148,0.42)" },
    "太古彼岸": { bg1: "#292045", bg2: "#110d1f", accent: "#bca6f7", robe: "#372c5e", aura: "rgba(188,166,247,0.42)" },
    "诸天小世界": { bg1: "#24331a", bg2: "#0f160b", accent: "#92c972", robe: "#344f25", aura: "rgba(146,201,114,0.42)" },
  };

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

  // 3-slot weapon kits per archetype (short / mid / long) with authentic Taiwu stances & outer/inner ratio
  const WEAPON_KITS = {
    blade: [
      { name: "拳掌寸劲", rangeMin: 1.0, rangeMax: 2.7, stances: ["崩", "拿", "点"], outerRatio: 0.72, innerRatio: 0.28 },
      { name: "本命宝刀", rangeMin: 2.2, rangeMax: 4.8, stances: ["劈", "撩", "崩"], outerRatio: 0.78, innerRatio: 0.22 },
      { name: "刀气飞刃", rangeMin: 4.4, rangeMax: 8.2, stances: ["劈", "点", "撩"], outerRatio: 0.45, innerRatio: 0.55 },
    ],
    sword: [
      { name: "随身短剑", rangeMin: 1.0, rangeMax: 2.8, stances: ["刺", "点", "拿"], outerRatio: 0.65, innerRatio: 0.35 },
      { name: "长锋青剑", rangeMin: 2.4, rangeMax: 5.0, stances: ["刺", "撩", "劈"], outerRatio: 0.68, innerRatio: 0.32 },
      { name: "御剑长虹", rangeMin: 4.6, rangeMax: 8.4, stances: ["刺", "点", "撩"], outerRatio: 0.40, innerRatio: 0.60 },
    ],
    qin: [
      { name: "玉簪指劲", rangeMin: 1.0, rangeMax: 2.8, stances: ["点", "拿", "刺"], outerRatio: 0.42, innerRatio: 0.58 },
      { name: "度人古琴", rangeMin: 3.4, rangeMax: 6.2, stances: ["音", "点", "撩"], outerRatio: 0.22, innerRatio: 0.78 },
      { name: "广寒仙音", rangeMin: 5.4, rangeMax: 8.8, stances: ["音", "点", "拿"], outerRatio: 0.14, innerRatio: 0.86 },
    ],
    staff: [
      { name: "金刚拳掌", rangeMin: 1.0, rangeMax: 2.6, stances: ["崩", "拿", "劈"], outerRatio: 0.70, innerRatio: 0.30 },
      { name: "少林禅杖", rangeMin: 2.2, rangeMax: 4.6, stances: ["劈", "崩", "撩"], outerRatio: 0.75, innerRatio: 0.25 },
      { name: "佛印遥击", rangeMin: 4.2, rangeMax: 7.8, stances: ["点", "音", "崩"], outerRatio: 0.32, innerRatio: 0.68 },
    ],
    palm: [
      { name: "贴身拿穴", rangeMin: 1.0, rangeMax: 2.8, stances: ["拿", "点", "崩"], outerRatio: 0.52, innerRatio: 0.48 },
      { name: "本命法印", rangeMin: 2.6, rangeMax: 5.4, stances: ["崩", "点", "劈"], outerRatio: 0.42, innerRatio: 0.58 },
      { name: "神通远击", rangeMin: 4.8, rangeMax: 8.6, stances: ["点", "音", "撩"], outerRatio: 0.26, innerRatio: 0.74 },
    ],
  };

  const FALLBACK_TIERS = {
    blade: {
      xuqi_kaiqiao: { cuipo: ["燃木刀法"], huti: ["铁布衫"], qingling: ["踏步提纵"], tiaoxi: ["吐纳调息"] },
      waijing: { cuipo: ["紫电狂刀"], huti: ["金钟罡气"], qingling: ["掠影步"], tiaoxi: ["活血归元"] },
      fashen: { cuipo: ["绝刀斩"], huti: ["不动明王身"], qingling: ["御空遁"], tiaoxi: ["法身自愈"] },
      chuanshuo_zaohua_bian: { cuipo: ["破灭一刀"], huti: ["混沌护道"], qingling: ["横渡虚空"], tiaoxi: ["一元复始"] },
    },
    sword: {
      xuqi_kaiqiao: { cuipo: ["长虹剑法"], huti: ["守中剑幕"], qingling: ["剑影步"], tiaoxi: ["剑心息气"] },
      waijing: { cuipo: ["青锋破空"], huti: ["太虚剑盾"], qingling: ["御风掠影"], tiaoxi: ["澄明调息"] },
      fashen: { cuipo: ["虚空剑域"], huti: ["无垢剑障"], qingling: ["一剑渡虚"], tiaoxi: ["剑意涤伤"] },
      chuanshuo_zaohua_bian: { cuipo: ["斩道一剑"], huti: ["万剑归宗"], qingling: ["剑光遁空"], tiaoxi: ["剑心不朽"] },
    },
    qin: {
      xuqi_kaiqiao: { cuipo: ["寒鸦惊弦"], huti: ["清音障"], qingling: ["凌波步"], tiaoxi: ["静心曲"] },
      waijing: { cuipo: ["十面埋伏"], huti: ["水月琴幕"], qingling: ["鹤唳身法"], tiaoxi: ["素女清音"] },
      fashen: { cuipo: ["太古遗响"], huti: ["清辉仙障"], qingling: ["踏月步"], tiaoxi: ["瑶台仙露"] },
      chuanshuo_zaohua_bian: { cuipo: ["大道清音"], huti: ["音律护道"], qingling: ["月影横空"], tiaoxi: ["仙乐复元"] },
    },
    staff: {
      xuqi_kaiqiao: { cuipo: ["罗汉拳"], huti: ["金钟罩"], qingling: ["少林身法"], tiaoxi: ["易筋调息"] },
      waijing: { cuipo: ["般若掌"], huti: ["金刚不坏"], qingling: ["菩提步"], tiaoxi: ["洗髓易筋"] },
      fashen: { cuipo: ["大金刚印"], huti: ["丈六金身"], qingling: ["莲华渡空"], tiaoxi: ["佛光愈体"] },
      chuanshuo_zaohua_bian: { cuipo: ["掌中佛国"], huti: ["万法不侵"], qingling: ["一苇渡虚"], tiaoxi: ["净土复元"] },
    },
    palm: {
      xuqi_kaiqiao: { cuipo: ["玄阴指"], huti: ["太极卸力"], qingling: ["导引步"], tiaoxi: ["归元吐纳"] },
      waijing: { cuipo: ["破空法印"], huti: ["罡气护罩"], qingling: ["云游步"], tiaoxi: ["元气调息"] },
      fashen: { cuipo: ["星斗镇印"], huti: ["八卦乾坤盾"], qingling: ["缩地成寸"], tiaoxi: ["灵光愈体"] },
      chuanshuo_zaohua_bian: { cuipo: ["混沌掌印"], huti: ["大道护体"], qingling: ["虚空穿梭"], tiaoxi: ["本源复始"] },
    },
  };

  // Curated lower & upper realm bounds [minRealmIdx, maxRealmIdx]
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

  const PRESETS = [
    { label: "孟奇 vs 江芷微（外景）", a: "孟奇", b: "江芷微", mode: "fair", fairRealm: 2, field: "xijiange" },
    { label: "孟奇 vs 顾小桑（法身）", a: "孟奇", b: "顾小桑", mode: "fair", fairRealm: 3, field: "guangling" },
    { label: "元始天尊 vs 魔佛（彼岸）", a: "元始天尊", b: "魔佛", mode: "fair", fairRealm: 6, field: "kunlun" },
    { label: "齐正言 vs 阮玉书（外景）", a: "齐正言", b: "阮玉书", mode: "fair", fairRealm: 2, field: "sunv" },
    { label: "高览 vs 韩广（传说）", a: "高览", b: "韩广", mode: "fair", fairRealm: 4, field: "jiuyou" },
    { label: "陆大先生 vs 苏无名（法身）", a: "陆大先生", b: "苏无名", mode: "fair", fairRealm: 3, field: "shaolin" },
  ];

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h);
  }

  function inferWeaponKind(ch) {
    const nm = String(ch.name || "");
    if (/阮玉书/.test(nm)) return "qin";
    if (/江芷微|苏无名|齐正言|张远山|陆大先生|冲和|戚夏|剑皇|顾小桑|高览|何九|苏离/.test(nm)) return "sword";
    if (/孟奇|魔佛|霸王|韩广/.test(nm)) return "blade";
    if (/王思远/.test(nm)) return "palm";
    if (/玄悲|玄苦|空闻|空见|真慧|真永|法海|轮空法王/.test(nm)) return "staff";
    const txt = `${nm} ${(ch.signatures || []).join(" ")}`;
    if (/古琴|天魔琴|度人琴|凤鸣琴|箫/.test(txt)) return "qin";
    if (/剑法|剑经|剑道|洗剑|截天七剑|太上剑/.test(txt)) return "sword";
    if (/刀法|刀道|阿难|狂刀|绝刀/.test(txt)) return "blade";
    if (/禅杖|降魔杖|佛棍|棍法/.test(txt) && !/魔佛/.test(nm)) return "staff";
    return "palm";
  }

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

  function getSkillsForRealm(ch, wk, realmIdx) {
    const r = REALMS[realmIdx] || REALMS[2];
    const fb = FALLBACK_TIERS[wk][r.key] || FALLBACK_TIERS[wk].waijing;
    const tbr = ch.techniques_by_realm || {};
    const curated = tbr[r.key] || {};
    const pick = (k) => (Array.isArray(curated[k]) && curated[k].length > 0 ? curated[k] : fb[k]);
    const hasWiki = ["cuipo", "huti", "qingling", "tiaoxi"].some((k) => Array.isArray(curated[k]) && curated[k].length > 0);
    return {
      cuipo: pick("cuipo"),
      huti: pick("huti"),
      qingling: pick("qingling"),
      tiaoxi: pick("tiaoxi"),
      source: hasWiki ? "wiki" : "fallback",
    };
  }

  function getCharPortraitSvg(ch, flip = false) {
    const theme = CAMP_THEME[ch.camp] || CAMP_THEME["世家江湖"];
    const gid = `ar_p_${hashStr(ch.name || "侠")}_${flip ? "r" : "l"}`;
    const glyph = (ch.name || "侠").slice(0, 1);
    const body = `<circle cx="50" cy="44" r="34" fill="${theme.aura}" opacity="0.45"/>
      <path d="M 16 100 Q 22 66 50 62 Q 78 66 84 100 Z" fill="${theme.robe}" stroke="${theme.accent}" stroke-width="1.2"/>
      <rect x="44" y="50" width="12" height="14" rx="4" fill="#d8b594"/>
      <circle cx="50" cy="40" r="15" fill="#e5c7a6"/>
      <path d="M 34 38 Q 34 18 50 18 Q 66 18 66 38 Q 60 28 50 28 Q 40 28 34 38 Z" fill="#181512"/>
      <circle cx="44" cy="41" r="1.6" fill="#231a14"/><circle cx="56" cy="41" r="1.6" fill="#231a14"/>`;
    return `<svg viewBox="0 0 100 100" class="ar-portrait-svg" aria-label="${esc(ch.name)}">
      <defs><radialGradient id="${gid}" cx="50%" cy="38%" r="65%"><stop offset="0%" stop-color="${theme.bg1}"/><stop offset="100%" stop-color="${theme.bg2}"/></radialGradient></defs>
      <rect width="100" height="100" rx="8" fill="url(#${gid})"/>
      <g${flip ? ' transform="translate(100,0) scale(-1,1)"' : ""}>${body}</g>
      <rect x="6" y="6" width="20" height="20" rx="3" fill="#8f2319" stroke="${theme.accent}" stroke-width="1"/>
      <text x="16" y="20" text-anchor="middle" fill="#fff4d6" font-size="11" font-weight="800" font-family="serif">${esc(glyph)}</text>
    </svg>`;
  }

  function getPortraitHtml(ch, flip = false) {
    const svg = getCharPortraitSvg(ch, flip);
    if (ch.portrait && !/^javascript:/i.test(ch.portrait)) {
      const sep = ch.portrait.includes("?") ? "&" : "?";
      return `<img class="ar-portrait-img${flip ? " is-flip" : ""}" src="${esc(ch.portrait)}${sep}v=794" alt="${esc(ch.name)}" data-fb-img="1" /><div class="ar-portrait-fb" style="display:none;width:100%;height:100%;">${svg}</div>`;
    }
    return svg;
  }

  function getArticulatedPuppetSvg(ch, wk, sideColor) {
    const theme = CAMP_THEME[ch.camp] || CAMP_THEME["世家江湖"];
    const robe = theme.robe, accent = theme.accent;
    const wep = wk === "blade"
      ? `<g class="pp-weapon"><path d="M 76 50 L 116 20 Q 120 24 114 31 L 78 56 Z" fill="#e6eef5" stroke="${accent}" stroke-width="1.3"/></g>`
      : wk === "sword"
        ? `<g class="pp-weapon"><line x1="74" y1="54" x2="118" y2="26" stroke="#e4f5ff" stroke-width="3.2" stroke-linecap="round"/><line x1="72" y1="48" x2="82" y2="59" stroke="${accent}" stroke-width="3"/></g>`
        : wk === "qin"
          ? `<g class="pp-weapon"><rect x="44" y="50" width="44" height="8" rx="3" fill="#6b3e1d" stroke="${accent}" stroke-width="1.2"/></g>`
          : wk === "staff"
            ? `<g class="pp-weapon"><line x1="56" y1="14" x2="94" y2="106" stroke="#a67c46" stroke-width="4.2" stroke-linecap="round"/></g>`
            : `<g class="pp-weapon"><circle cx="84" cy="46" r="11" fill="rgba(240,200,105,0.18)" stroke="${accent}" stroke-width="1.6" stroke-dasharray="3,2"/></g>`;
    return `<svg viewBox="0 0 128 124" class="ar-puppet-svg">
      <ellipse cx="52" cy="114" rx="32" ry="7" fill="rgba(0,0,0,0.52)" stroke="${sideColor}" stroke-opacity="0.5" stroke-width="1.2"/>
      <ellipse class="pp-shield-dome" cx="54" cy="64" rx="44" ry="50" fill="rgba(240,200,105,0.14)" stroke="#ffd866" stroke-width="2" stroke-dasharray="6,4"/>
      <ellipse class="pp-heal-ring" cx="54" cy="108" rx="36" ry="10" fill="rgba(120,235,165,0.22)" stroke="#88f0b0" stroke-width="2"/>
      <path d="M 38 66 Q 16 74 10 92 Q 24 88 38 78 Z" fill="${sideColor}" opacity="0.72"/>
      <g class="pp-leg-back"><path d="M 46 76 L 34 94 L 26 110" fill="none" stroke="#241b14" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="34" cy="94" r="3.4" fill="${accent}"/></g>
      <g class="pp-leg-front"><path d="M 56 76 L 68 92 L 72 110" fill="none" stroke="#2d2219" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="68" cy="92" r="3.6" fill="${accent}"/></g>
      <g class="pp-arm-back"><path d="M 44 46 L 28 58 L 36 68" fill="none" stroke="#36281c" stroke-width="6" stroke-linecap="round"/></g>
      <path d="M 38 40 Q 52 35 64 42 L 66 78 Q 52 84 36 78 Z" fill="${robe}" stroke="${accent}" stroke-width="1.5"/>
      <rect x="37" y="66" width="28" height="6" rx="2" fill="#8f2319" stroke="${accent}" stroke-width="1"/>
      <rect x="48" y="30" width="8" height="9" rx="3" fill="#d9b994"/>
      <circle cx="52" cy="22" r="11" fill="#e6c8a4" stroke="#3a291a" stroke-width="1.4"/>
      <path d="M 41 21 Q 42 10 52 10 Q 62 10 63 21 Q 56 16 52 16 Q 46 16 41 21 Z" fill="#1b1612"/>
      <circle cx="56" cy="22" r="1.4" fill="#1b140f"/>
      <g class="pp-arm-front"><path d="M 58 46 L 70 56 L 76 52" fill="none" stroke="#c7a57c" stroke-width="6.2" stroke-linecap="round"/><circle cx="58" cy="46" r="3.8" fill="${accent}"/><circle cx="70" cy="56" r="3.0" fill="${accent}"/>${wep}</g>
    </svg>`;
  }

  function getDefeatedPuppetSvg(ch, wk, sideColor) {
    const theme = CAMP_THEME[ch.camp] || CAMP_THEME["世家江湖"];
    const robe = theme.robe, accent = theme.accent;
    const wep = wk === "blade"
      ? `<g class="pp-weapon-down"><path d="M 80 56 L 89 112 L 82 112 L 73 59 Z" fill="#cfd8e0" stroke="${accent}" stroke-width="1.2"/><line x1="72" y1="60" x2="84" y2="57" stroke="${accent}" stroke-width="3" stroke-linecap="round"/></g>`
      : wk === "sword"
        ? `<g class="pp-weapon-down"><line x1="78" y1="54" x2="86" y2="112" stroke="#cfe4f0" stroke-width="3" stroke-linecap="round"/><line x1="71" y1="58" x2="85" y2="55" stroke="${accent}" stroke-width="2.8" stroke-linecap="round"/></g>`
        : wk === "qin"
          ? `<g class="pp-weapon-down"><rect x="64" y="99" width="44" height="8" rx="3" fill="#5e3619" stroke="${accent}" stroke-width="1.2" transform="rotate(9 86 103)"/><line x1="69" y1="103" x2="103" y2="106" stroke="#d8b77e" stroke-width="0.9" opacity="0.7"/></g>`
          : wk === "staff"
            ? `<g class="pp-weapon-down"><line x1="74" y1="36" x2="88" y2="112" stroke="#926c3d" stroke-width="4" stroke-linecap="round"/><circle cx="74" cy="36" r="4" fill="${accent}"/></g>`
            : `<g class="pp-weapon-down"><ellipse cx="80" cy="108" rx="11" ry="4" fill="rgba(214,175,95,0.12)" stroke="${accent}" stroke-width="1.2" stroke-dasharray="3,2"/></g>`;
    return `<svg viewBox="0 0 128 124" class="ar-puppet-svg is-defeated-svg" aria-label="${esc(ch.name)} 战败">
      <ellipse cx="56" cy="113" rx="46" ry="8" fill="rgba(0,0,0,0.42)" stroke="${sideColor}" stroke-opacity="0.32" stroke-width="1.1"/>
      <ellipse cx="56" cy="113" rx="34" ry="5.5" fill="rgba(180,150,110,0.12)" stroke="rgba(214,175,95,0.28)" stroke-width="1" stroke-dasharray="4,4"/>
      <path d="M 38 78 Q 16 90 10 108 Q 26 106 42 92 Z" fill="${sideColor}" opacity="0.45"/>
      <g class="pp-leg-back"><path d="M 46 88 L 32 106 L 18 110" fill="none" stroke="#1f1711" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="106" r="3.2" fill="${accent}" opacity="0.8"/></g>
      <g class="pp-leg-front"><path d="M 56 88 L 66 96 L 62 110" fill="none" stroke="#281e16" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="66" cy="96" r="3.4" fill="${accent}" opacity="0.85"/></g>
      <g class="pp-arm-back"><path d="M 46 64 L 38 86 L 44 108" fill="none" stroke="#36281c" stroke-width="5.8" stroke-linecap="round"/></g>
      <path d="M 40 58 Q 56 54 68 64 L 64 92 Q 48 96 36 88 Z" fill="${robe}" stroke="${accent}" stroke-width="1.4"/>
      <rect x="38" y="81" width="26" height="5.5" rx="2" fill="#7a1e16" stroke="${accent}" stroke-width="0.9"/>
      <rect x="56" y="51" width="8" height="8" rx="3" fill="#cfb08b" transform="rotate(24 60 55)"/>
      <circle cx="65" cy="46" r="10.5" fill="#d9b994" stroke="#3a291a" stroke-width="1.4"/>
      <path d="M 54 44 Q 56 33 67 34 Q 76 35 76 46 Q 69 40 64 41 Q 58 41 54 44 Z" fill="#1b1612"/>
      <path d="M 67 47 Q 70 49 72 47" fill="none" stroke="#2a1910" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M 68 53 Q 69 57 67.5 58" fill="none" stroke="#b82e24" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="67.5" cy="59.5" r="1.4" fill="#b82e24"/>
      <g class="pp-arm-front"><path d="M 60 66 L 72 70 L 78 62" fill="none" stroke="#b9966f" stroke-width="6" stroke-linecap="round"/><circle cx="60" cy="66" r="3.4" fill="${accent}"/><circle cx="72" cy="70" r="2.8" fill="${accent}"/>${wep}</g>
      <path d="M 86 28 Q 92 22 96 16" fill="none" stroke="rgba(255,140,110,0.45)" stroke-width="1.5" stroke-dasharray="2,3"/>
      <path d="M 92 34 Q 100 30 105 24" fill="none" stroke="rgba(214,175,95,0.4)" stroke-width="1.2" stroke-dasharray="2,3"/>
    </svg>`;
  }

  function buildFighter(ch, side, realmIdx, bf, lockRealm = false) {
    const wk = inferWeaponKind(ch);
    const bounds = inferRealmBounds(ch);
    const rIdx = lockRealm
      ? Math.max(0, Math.min(REALMS.length - 1, realmIdx))
      : Math.max(bounds.min, Math.min(bounds.max, realmIdx));
    const r = REALMS[rIdx];
    const skills = getSkillsForRealm(ch, wk, rIdx);
    const tierMul = ch.tier === "core" ? 1.07 : (ch.tier === "major" ? 1.03 : 1.0);
    const campBoost = (bf && bf.bonusCamp && ch.camp === bf.bonusCamp) ? 1.06 : 1.0;

    const maxOuter = Math.round(920 * r.mul * tierMul);
    const maxInner = Math.round(860 * r.mul * tierMul);
    const baseForce = Math.round((80 + (wk === "blade" || wk === "staff" ? 16 : 6)) * r.mul * tierMul * campBoost * (bf && bf.id === "hanhai" ? 1.06 : 1));
    const baseFinesse = Math.round((78 + (wk === "sword" || wk === "qin" ? 16 : 8)) * r.mul * tierMul * campBoost * (bf && bf.id === "xijiange" && wk === "sword" ? 1.08 : 1));
    const baseSwift = Math.round((76 + (wk === "sword" || wk === "qin" ? 12 : 6)) * r.mul * tierMul * campBoost * (bf && bf.id === "guangling" && ch.camp === "玉虚主角团" ? 1.08 : 1));

    return {
      side, char: ch, name: ch.name, camp: ch.camp || "世家江湖",
      wk, bounds, realmIdx: rIdx, realmName: r.name, skills,
      weapons: WEAPON_KITS[wk], wepIdx: 1, switchCd: 0,
      maxOuter, outerDmg: 0, maxInner, innerDmg: 0,
      breath: 40, stance: 40, stanceOrbs: [], // max 6 orbs
      force: baseForce, finesse: baseFinesse, swift: baseSwift,
      deflect: Math.round(baseForce * 0.72), parry: Math.round(baseFinesse * 0.74), evade: Math.round(baseSwift * 0.72),
      healPower: Math.round(115 * r.mul * tierMul * (bf && bf.id === "sunv" ? 1.18 : 1)),
      parts: { head: 0, chest: 0, belly: 0, hand: 0, foot: 0 },
      flaw: 0, acupoint: 0, hutiTurns: 0, qinglingTurns: 0, healCd: 0,
      pos: side === "a" ? 2.5 : 7.5,
      dmgOut: 0, dmgIn: 0, reflectTotal: 0, feints: 0, cuipos: 0,
    };
  }

  let activeSession = null;

  function parseRealmOpt(val, fallback) {
    if (val === undefined || val === null || val === "") return fallback;
    const n = parseInt(val, 10);
    return Number.isFinite(n) && n >= 0 && n < REALMS.length ? n : fallback;
  }

  window.YSZZ_ARENA = {
    destroy() {
      if (!activeSession) return;
      activeSession.stopLoop();
      activeSession.timeouts.forEach((id) => clearTimeout(id));
      activeSession.timeouts.clear();
      if (activeSession.onVis) document.removeEventListener("visibilitychange", activeSession.onVis);
      activeSession = null;
    },

    render(container, opts = {}) {
      window.YSZZ_ARENA.destroy();
      const WIKI = window.WIKI_DATA;
      if (!container || !WIKI || !Array.isArray(WIKI.characters) || WIKI.characters.length < 2) {
        if (container) container.innerHTML = `<div class="ar-empty" style="padding:28px;text-align:center;color:#d6b064;">角色数据不足（至少需要 2 位角色方可开启演武）。</div>`;
        return;
      }
      const chars = WIKI.characters;
      const charByName = new Map(chars.map((c) => [c.name, c]));

      let mode = opts.mode === "custom" ? "custom" : "fair";
      let fairRealm = parseRealmOpt(opts.fairRealm, 2); // 外景 default
      let nameA = (opts.a && charByName.has(opts.a)) ? opts.a : (charByName.has("孟奇") ? "孟奇" : chars[0].name);
      let nameB = (opts.b && charByName.has(opts.b)) ? opts.b : (charByName.has("江芷微") ? "江芷微" : chars[1].name);
      if (nameB === nameA) {
        const alt = chars.find((c) => c.name !== nameA);
        if (alt) nameB = alt.name;
      }
      let realmA = parseRealmOpt(opts.realmA, inferRealmBounds(charByName.get(nameA) || chars[0]).max);
      let realmB = parseRealmOpt(opts.realmB, inferRealmBounds(charByName.get(nameB) || chars[1]).max);
      let fieldId = BATTLEFIELDS.some((f) => f.id === opts.field) ? opts.field : "xijiange";
      let speed = 1, timer = null, running = false, finished = false, turn = 0;
      let stateA = null, stateB = null, logs = [];
      let poolTooSmall = false;
      const timeouts = new Set();

      function trackTimeout(fn, ms) {
        const id = setTimeout(() => { timeouts.delete(id); fn(); }, ms);
        timeouts.add(id);
        return id;
      }

      function stopLoop() { if (timer) { clearInterval(timer); timer = null; } running = false; }

      const onVis = () => {
        if (document.hidden && running) {
          stopLoop();
          const btn = container.querySelector("#arBtnStart");
          if (btn) btn.textContent = "▶ 继续对决";
        }
      };
      document.addEventListener("visibilitychange", onVis);
      activeSession = { stopLoop, timeouts, onVis };

      function eligibleForRealm(rIdx) {
        return chars.filter((c) => {
          const b = inferRealmBounds(c);
          return rIdx >= b.min && rIdx <= b.max;
        });
      }

      function enforceSelectionBounds() {
        if (mode === "fair") {
          const pool = eligibleForRealm(fairRealm);
          poolTooSmall = pool.length < 2;
          if (!pool.some((c) => c.name === nameA) && pool[0]) nameA = pool[0].name;
          if (!pool.some((c) => c.name === nameB) || nameB === nameA) {
            const alt = pool.find((c) => c.name !== nameA);
            if (alt) nameB = alt.name;
            else if (pool[0]) nameB = pool[0].name;
          }
          return pool;
        }
        poolTooSmall = false;
        const bA = inferRealmBounds(charByName.get(nameA) || chars[0]);
        const bB = inferRealmBounds(charByName.get(nameB) || chars[1]);
        realmA = Math.max(bA.min, Math.min(bA.max, realmA));
        realmB = Math.max(bB.min, Math.min(bB.max, realmB));
        return chars;
      }

      function initMatch() {
        stopLoop(); finished = false; turn = 0;
        const pool = enforceSelectionBounds();
        const bf = BATTLEFIELDS.find((f) => f.id === fieldId) || BATTLEFIELDS[0];
        const ca = charByName.get(nameA) || pool[0] || chars[0];
        const cb = charByName.get(nameB) || pool.find((c) => c.name !== ca.name) || chars[1];
        const isFair = mode === "fair";
        stateA = buildFighter(ca, "a", isFair ? fairRealm : realmA, bf, isFair);
        stateB = buildFighter(cb, "b", isFair ? fairRealm : realmB, bf, isFair);
        logs = [`<div class="ar-log-sys">⚔ 【${esc(bf.name)}】${esc(stateA.name)}（${esc(stateA.realmName)}）vs ${esc(stateB.name)}（${esc(stateB.realmName)}）｜ 双伤太吾演武启！</div>`];
        if (poolTooSmall) {
          logs.unshift(`<div class="ar-log-sys">⚠ 当前境界符合条件的角色不足 2 位，请切换境界或改为自由跨境模式。</div>`);
        }
      }

      function appendLog(html) {
        logs.unshift(html);
        if (logs.length > 60) logs.pop();
        const box = container.querySelector("#arLog");
        if (box) box.innerHTML = logs.join("");
      }

      function spawnFloat(side, text, cls = "") {
        const layer = container.querySelector("#arVfxLayer");
        if (!layer) return;
        const pct = side === "a" ? (stateA.pos / 10) * 100 : (stateB.pos / 10) * 100;
        const el = document.createElement("div");
        el.className = `ar-float ${cls}`;
        el.style.left = `${Math.max(8, Math.min(92, pct))}%`;
        el.textContent = text;
        layer.appendChild(el);
        trackTimeout(() => el.remove(), 980);
      }

      function pulseFighter(side, cls) {
        const el = container.querySelector(side === "a" ? "#arFighterA" : "#arFighterB");
        if (!el) return;
        el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
        trackTimeout(() => el.classList.remove(cls), 420);
      }

      function pickBodyPart(excludeId = null) {
        const cands = excludeId ? PARTS.filter((p) => p.id !== excludeId) : PARTS;
        const total = cands.reduce((s, p) => s + p.weight, 0);
        let r = Math.random() * total;
        for (const p of cands) { r -= p.weight; if (r <= 0) return p; }
        return cands[0] || PARTS[1];
      }

      function updateHudDom() {
        const setBar = (id, pct) => { const el = container.querySelector(id); if (el) el.style.width = `${Math.max(0, Math.min(100, pct))}%`; };
        const setTxt = (id, txt) => { const el = container.querySelector(id); if (el) el.textContent = txt; };
        const syncSide = (st, suf) => {
          setBar(`#arOut${suf}`, (st.outerDmg / st.maxOuter) * 100);
          setBar(`#arIn${suf}`, (st.innerDmg / st.maxInner) * 100);
          setBar(`#arBr${suf}`, st.breath);
          setBar(`#arSt${suf}`, st.stance);
          setTxt(`#arOutTxt${suf}`, `${st.outerDmg}/${st.maxOuter}`);
          setTxt(`#arInTxt${suf}`, `${st.innerDmg}/${st.maxInner}`);
          setTxt(`#arBrTxt${suf}`, `${st.breath}`);
          setTxt(`#arStTxt${suf}`, `${st.stance}`);
          const orbBox = container.querySelector(`#arOrbs${suf}`);
          if (orbBox) {
            orbBox.innerHTML = Array.from({ length: 6 }, (_, i) => {
              const s = st.stanceOrbs[i];
              return `<span class="ar-stance-orb${s ? " is-full" : ""}">${s || "·"}</span>`;
            }).join("");
          }
          const partBox = container.querySelector(`#arParts${suf}`);
          if (partBox) {
            partBox.innerHTML = PARTS.map((p) => {
              const lv = st.parts[p.id] || 0;
              return `<span class="ar-part${lv ? ` w-${Math.min(3, lv)}` : ""}">${p.name}${lv ? `:${lv}` : ""}</span>`;
            }).join("");
          }
          const wepTag = container.querySelector(`#arWepTag${suf}`);
          if (wepTag) wepTag.textContent = `兵刃：${st.weapons[st.wepIdx].name}`;
          const bBox = container.querySelector(`#arBuff${suf}`);
          if (bBox) {
            const tags = [];
            if (st.hutiTurns > 0) tags.push(`<span class="ar-tag def">护体${st.hutiTurns}</span>`);
            if (st.qinglingTurns > 0) tags.push(`<span class="ar-tag mov">轻灵${st.qinglingTurns}</span>`);
            if (st.flaw > 0) tags.push(`<span class="ar-tag bad">破绽×${st.flaw}</span>`);
            if (st.acupoint > 0) tags.push(`<span class="ar-tag bad">封穴×${st.acupoint}</span>`);
            bBox.innerHTML = tags.join("");
          }
          const fEl = container.querySelector(suf === "A" ? "#arFighterA" : "#arFighterB");
          if (fEl) {
            fEl.style.left = `${(st.pos / 10) * 100}%`;
            fEl.classList.toggle("has-shield", st.hutiTurns > 0);
          }
        };
        syncSide(stateA, "A"); syncSide(stateB, "B");
        const dist = Math.max(1.0, stateB.pos - stateA.pos);
        setTxt("#arDistVal", `身距 ${dist.toFixed(1)} 丈 · 第 ${turn} 回合`);
        const pin = container.querySelector("#arDistSpan");
        if (pin) { pin.style.left = `${(stateA.pos / 10) * 100}%`; pin.style.width = `${((stateB.pos - stateA.pos) / 10) * 100}%`; }
      }

      function showCallout(text) {
        const el = container.querySelector("#arCallout");
        if (!el) return;
        el.textContent = text; el.classList.remove("hidden");
        trackTimeout(() => { if (el.textContent === text) el.classList.add("hidden"); }, 1100);
      }

      function checkAndSettle(bf) {
        const aDead = stateA.outerDmg >= stateA.maxOuter || stateA.innerDmg >= stateA.maxInner;
        const bDead = stateB.outerDmg >= stateB.maxOuter || stateB.innerDmg >= stateB.maxInner;
        if (!aDead && !bDead && turn < 70) return false;
        finished = true; stopLoop();
        const aScore = (stateA.outerDmg / stateA.maxOuter) + (stateA.innerDmg / stateA.maxInner);
        const bScore = (stateB.outerDmg / stateB.maxOuter) + (stateB.innerDmg / stateB.maxInner);
        let winner = null, loser = null, isDraw = false;
        if (aDead && !bDead) { winner = stateB; loser = stateA; }
        else if (bDead && !aDead) { winner = stateA; loser = stateB; }
        else if (Math.abs(aScore - bScore) < 0.005) { isDraw = true; }
        else if (aScore < bScore) { winner = stateA; loser = stateB; }
        else { winner = stateB; loser = stateA; }

        if (!isDraw && winner && loser) {
          const loserEl = container.querySelector(loser.side === "a" ? "#arFighterA" : "#arFighterB");
          const winnerEl = container.querySelector(winner.side === "a" ? "#arFighterA" : "#arFighterB");
          const loserHud = container.querySelector(`.ar-fighter-hud.side-${loser.side}`);
          const winnerHud = container.querySelector(`.ar-fighter-hud.side-${winner.side}`);
          if (loserEl) {
            loserEl.classList.remove("has-shield", "has-heal", "anim-hit", "anim-lunge-a", "anim-lunge-b", "is-winner");
            loserEl.innerHTML = getDefeatedPuppetSvg(loser.char, loser.wk, loser.side === "a" ? "#e87862" : "#6fc0e8");
            loserEl.classList.add("is-defeated");
          }
          if (winnerEl) {
            winnerEl.classList.remove("anim-hit", "anim-lunge-a", "anim-lunge-b", "is-defeated");
            winnerEl.classList.add("is-winner");
          }
          if (loserHud) { loserHud.classList.remove("is-winner"); loserHud.classList.add("is-defeated"); }
          if (winnerHud) { winnerHud.classList.remove("is-defeated"); winnerHud.classList.add("is-winner"); }
          spawnFloat(loser.side, "气竭败阵！", "f-defeat");
        }
        const vBox = container.querySelector("#arVictory");
        const reasonTxt = (aDead || bDead) ? (aDead && bDead ? "同归于尽裁定" : "伤条满值") : "满 70 回合裁定";
        if (vBox) {
          vBox.classList.remove("hidden");
          const headTitle = isDraw
            ? `${esc(stateA.name)} 与 ${esc(stateB.name)} 战成平局`
            : `${esc(winner.name)}（${esc(winner.realmName)}）击败 ${esc(loser.name)}（${esc(loser.realmName)}）`;
          const summary = isDraw
            ? `历时 ${turn} 回合（${reasonTxt}）｜ 双方势均力敌，不分轩轾`
            : `历时 ${turn} 回合（${reasonTxt}）｜ 外伤 ${winner.dmgOut} · 内伤 ${winner.dmgIn} ｜ 催破 ${winner.cuipos} 次 ｜ 变招 ${winner.feints} 次 ｜ 反震 ${winner.reflectTotal}`;
          vBox.innerHTML = `
            <div class="ar-vic-seal">${isDraw ? "平" : "胜"}</div>
            <div class="ar-vic-body">
              <h3>${headTitle}</h3>
              <p>${summary}</p>
            </div>
            <div class="ar-vic-actions">
              <button id="arBtnExport" class="ar-btn gold" type="button">导出战报 PNG</button>
              <button id="arBtnShare" class="ar-btn" type="button">复制对决深链</button>
            </div>`;
          const bfName = bf ? bf.name : "演武场";
          vBox.querySelector("#arBtnExport").onclick = () => exportReportPng(winner || stateA, loser || stateB, isDraw, bfName, turn, reasonTxt);
          const sh = vBox.querySelector("#arBtnShare");
          sh.onclick = () => {
            const sp = new URLSearchParams({ a: nameA, b: nameB, mode, field: fieldId });
            if (mode === "fair") sp.set("fairRealm", String(fairRealm));
            else { sp.set("realmA", String(realmA)); sp.set("realmB", String(realmB)); }
            const url = `${location.origin}${location.pathname}#/arena?${sp.toString()}`;
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(url).then(() => {
                sh.textContent = "已复制!";
                trackTimeout(() => { sh.textContent = "复制对决深链"; }, 1400);
              }).catch(() => {
                sh.textContent = "请手动复制";
                window.prompt("复制对决深链：", url);
              });
            } else {
              window.prompt("复制对决深链：", url);
            }
          };
        }
        const startBtn = container.querySelector("#arBtnStart");
        if (startBtn) startBtn.textContent = "↻ 重新开战";
        appendLog(`<div class="ar-log-sys">${isDraw ? "⚖ 势均力敌，战成平局！" : `🏆 胜负已分（${reasonTxt}）！<strong>${esc(winner.name)}</strong> 赢得这场太吾式演武。`}</div>`);
        return true;
      }

      function stepTurn() {
        if (finished || poolTooSmall) return;
        turn += 1;
        const bf = BATTLEFIELDS.find((f) => f.id === fieldId);
        const brBoost = bf && bf.id === "biyou" ? 1.18 : 1.0;
        const stBoost = bf && bf.id === "fusang" ? 1.18 : 1.0;

        // Global-turn buff decay so Huti / Qingling last true global turns
        if (stateA.hutiTurns > 0) stateA.hutiTurns -= 1;
        if (stateB.hutiTurns > 0) stateB.hutiTurns -= 1;
        if (stateA.qinglingTurns > 0) stateA.qinglingTurns -= 1;
        if (stateB.qinglingTurns > 0) stateB.qinglingTurns -= 1;

        const swiftA = stateA.swift * (1 - stateA.parts.foot * 0.1) + (stateA.qinglingTurns > 0 ? 35 : 0);
        const swiftB = stateB.swift * (1 - stateB.parts.foot * 0.1) + (stateB.qinglingTurns > 0 ? 35 : 0);
        const aActs = (turn % 2 === 1) ? (swiftA + Math.random() * 16 >= swiftB + Math.random() * 16) : (Math.random() < 0.5);
        const atk = aActs ? stateA : stateB;
        const def = aActs ? stateB : stateA;
        const sideCls = atk.side === "a" ? "side-a" : "side-b";

        if (atk.switchCd > 0) atk.switchCd -= 1;
        if (atk.healCd > 0) atk.healCd -= 1;

        // Auto weapon switch (pick closest ideal range instead of last-match overwrite)
        let dist = Math.max(1.0, stateB.pos - stateA.pos);
        const curW = atk.weapons[atk.wepIdx];
        if ((dist < curW.rangeMin - 0.3 || dist > curW.rangeMax + 0.4) && atk.switchCd === 0) {
          let bestIdx = atk.wepIdx;
          let bestGap = Infinity;
          atk.weapons.forEach((w, i) => {
            if (dist >= w.rangeMin - 0.2 && dist <= w.rangeMax + 0.2) {
              const gap = Math.abs(dist - (w.rangeMin + w.rangeMax) / 2);
              if (gap < bestGap) { bestGap = gap; bestIdx = i; }
            }
          });
          if (bestIdx !== atk.wepIdx) {
            atk.wepIdx = bestIdx;
            atk.switchCd = 2;
            appendLog(`<div class="ar-log-row ${sideCls}"><strong>${esc(atk.name)}</strong> 见身距 ${dist.toFixed(1)} 丈，迅即换兵「${esc(atk.weapons[bestIdx].name)}」。</div>`);
            spawnFloat(atk.side, `换兵·${atk.weapons[bestIdx].name}`, "f-buff");
          }
        }
        const wep = atk.weapons[atk.wepIdx];

        // 1. Tiaoxi (heal outer & inner injuries + clear flaw/acupoint)
        const outPct = atk.outerDmg / atk.maxOuter;
        const inPct = atk.innerDmg / atk.maxInner;
        if ((outPct > 0.42 || inPct > 0.42) && atk.healCd === 0 && Math.random() < 0.36) {
          const sk = atk.skills.tiaoxi[Math.floor(Math.random() * atk.skills.tiaoxi.length)] || "吐纳调息";
          const amt = Math.round(atk.healPower * (0.9 + Math.random() * 0.22));
          const oldOut = atk.outerDmg, oldIn = atk.innerDmg;
          atk.outerDmg = Math.max(0, atk.outerDmg - Math.round(amt * 0.65));
          atk.innerDmg = Math.max(0, atk.innerDmg - Math.round(amt * 0.65));
          const healedOut = oldOut - atk.outerDmg, healedIn = oldIn - atk.innerDmg;
          if (atk.flaw > 0) atk.flaw -= 1;
          if (atk.acupoint > 0) atk.acupoint -= 1;
          atk.healCd = 3;
          pulseFighter(atk.side, "has-heal");
          spawnFloat(atk.side, `调息 外-${healedOut}/内-${healedIn}`, "f-heal");
          appendLog(`<div class="ar-log-row ${sideCls} is-heal"><strong>${esc(atk.name)}</strong> 运起「${esc(sk)}」调息疗伤（外伤-${healedOut} / 内伤-${healedIn}）。</div>`);
          updateHudDom(); checkAndSettle(bf); return;
        }

        // 2. Huti (3 global turns DR + thorns reflect)
        if (atk.hutiTurns === 0 && atk.stance >= 40 && (outPct > 0.25 || inPct > 0.25) && Math.random() < 0.30) {
          const sk = atk.skills.huti[Math.floor(Math.random() * atk.skills.huti.length)] || "护体罡气";
          atk.stance -= 40;
          atk.hutiTurns = 3;
          spawnFloat(atk.side, `护体真气`, "f-parry");
          appendLog(`<div class="ar-log-row ${sideCls}"><strong>${esc(atk.name)}</strong> 催动护体「${esc(sk)}」（3回合减伤 38% 并反震内伤）。</div>`);
          updateHudDom(); checkAndSettle(bf); return;
        }

        // 3. Qingling (2 global turns evade boost + instant distance shift)
        if ((dist > wep.rangeMax || dist < wep.rangeMin) && atk.breath >= 35 && atk.qinglingTurns === 0) {
          const sk = atk.skills.qingling[Math.floor(Math.random() * atk.skills.qingling.length)] || "轻灵身法";
          atk.breath -= 35;
          atk.qinglingTurns = 2;
          const ideal = (wep.rangeMin + wep.rangeMax) / 2;
          const step = dist > ideal ? 2.0 : -1.8;
          if (atk.side === "a") stateA.pos = Math.max(0.8, Math.min(stateB.pos - 1.0, stateA.pos + step));
          else stateB.pos = Math.min(9.2, Math.max(stateA.pos + 1.0, stateB.pos - step));
          spawnFloat(atk.side, `轻灵·${sk}`, "f-buff");
          appendLog(`<div class="ar-log-row ${sideCls}"><strong>${esc(atk.name)}</strong> 踏出轻灵「${esc(sk)}」，提纵换位并提升闪避。</div>`);
          updateHudDom(); checkAndSettle(bf); return;
        }

        // 4. Normal step move if still out of range
        if (dist > wep.rangeMax || dist < wep.rangeMin) {
          const step = dist > wep.rangeMax ? 1.2 : -1.0;
          if (atk.side === "a") stateA.pos = Math.max(0.8, Math.min(stateB.pos - 1.0, stateA.pos + step));
          else stateB.pos = Math.min(9.2, Math.max(stateA.pos + 1.0, stateB.pos - step));
          atk.breath = Math.min(100, atk.breath + Math.round(18 * brBoost));
          atk.stance = Math.min(100, atk.stance + Math.round(18 * stBoost));
          appendLog(`<div class="ar-log-row ${sideCls}"><strong>${esc(atk.name)}</strong> 调整步法，提气架势渐盈。</div>`);
          updateHudDom(); checkAndSettle(bf); return;
        }

        // 5. Strike or Cuipo Ultimate (requires >=2 式 orbs + breath >= 55 + stance >= 55)
        const canCuipo = atk.stanceOrbs.length >= 2 && atk.breath >= 55 && atk.stance >= 55;
        let part = pickBodyPart();
        const atkFinesse = atk.finesse * (1 - atk.parts.hand * 0.08);
        const atkForce = atk.force * (1 - atk.parts.hand * 0.08);
        const defEvade = def.evade * (def.qinglingTurns > 0 ? 1.42 : 1.0) * (1 - def.parts.foot * 0.1);
        const hitBonus = canCuipo ? 18 : 0;
        const hitRoll = (atkFinesse + hitBonus + Math.random() * 55) >= (defEvade + def.parry * 0.3 + Math.random() * 45);
        let feinted = false;

        if (!hitRoll) {
          if (canCuipo) {
            atk.stanceOrbs.splice(0, 2);
            atk.breath = Math.max(0, atk.breath - 35);
            atk.stance = Math.max(0, atk.stance - 35);
            pulseFighter(atk.side, atk.side === "a" ? "anim-lunge-a" : "anim-lunge-b");
            spawnFloat(def.side, "惊险避开催破!", "f-parry");
            appendLog(`<div class="ar-log-row ${sideCls}"><strong>${esc(atk.name)}</strong> 催破绝学被 <strong>${esc(def.name)}</strong> 惊险拆招避开！</div>`);
            updateHudDom(); checkAndSettle(bf); return;
          }
          // 变招! If attacker has >=1 式珠, attempt Feint to another part with a fresh hit roll
          if (atk.stanceOrbs.length >= 1 && Math.random() < 0.55) {
            atk.stanceOrbs.shift();
            part = pickBodyPart(part.id);
            const feintHit = (atkFinesse + 16 + Math.random() * 55) >= (defEvade + def.parry * 0.3 + Math.random() * 45);
            atk.feints += 1;
            if (!feintHit) {
              pulseFighter(atk.side, atk.side === "a" ? "anim-lunge-a" : "anim-lunge-b");
              spawnFloat(def.side, "变招被拆", "f-parry");
              appendLog(`<div class="ar-log-row ${sideCls}"><strong>${esc(atk.name)}</strong> 耗 1 枚式珠变招改攻<strong>${part.name}</strong>部，仍被 <strong>${esc(def.name)}</strong> 看破化解。</div>`);
              updateHudDom(); checkAndSettle(bf); return;
            }
            feinted = true;
            def.flaw = Math.min(4, def.flaw + (bf && bf.id === "shenghuo" ? 2 : 1));
            appendLog(`<div class="ar-log-row ${sideCls}"><strong>${esc(atk.name)}</strong> 耗 1 枚式珠骤然「变招」改攻<strong>${part.name}</strong>部，逼出 <b>破绽+${bf && bf.id === "shenghuo" ? 2 : 1}</b>！</div>`);
          } else {
            def.breath = Math.min(100, def.breath + 10);
            def.stance = Math.min(100, def.stance + 10);
            atk.breath = Math.min(100, atk.breath + Math.round(14 * brBoost));
            atk.stance = Math.min(100, atk.stance + Math.round(14 * stBoost));
            pulseFighter(atk.side, atk.side === "a" ? "anim-lunge-a" : "anim-lunge-b");
            spawnFloat(def.side, "拆招/闪避", "f-parry");
            appendLog(`<div class="ar-log-row ${sideCls}"><strong>${esc(atk.name)}</strong> 出招落空，被 <strong>${esc(def.name)}</strong> ${def.qinglingTurns > 0 ? "轻灵闪避" : "拆招卸力"}。</div>`);
            updateHudDom(); checkAndSettle(bf); return;
          }
        }

        // Consume orbs for Cuipo ultimate
        let moveName = "";
        let newOrb = "";
        let powerMul = feinted ? 0.84 : 1.0;
        if (canCuipo) {
          const used = atk.stanceOrbs.splice(0, 2).join("");
          atk.breath = Math.max(0, atk.breath - 55);
          atk.stance = Math.max(0, atk.stance - 55);
          moveName = atk.skills.cuipo[Math.floor(Math.random() * atk.skills.cuipo.length)] || "本门绝学";
          powerMul = 1.98 * (bf && bf.id === "tianting" ? 1.1 : 1);
          atk.cuipos += 1;
          showCallout(`✦ ${atk.name} 耗「${used}」催破【${moveName}】！`);
        } else if (feinted) {
          moveName = `${wep.name}·变招`;
          atk.breath = Math.min(100, atk.breath + Math.round(14 * brBoost));
          atk.stance = Math.min(100, atk.stance + Math.round(14 * stBoost));
        } else {
          // Normal strike generates 1 式 orb
          newOrb = wep.stances[Math.floor(Math.random() * wep.stances.length)];
          if (atk.stanceOrbs.length < 6) atk.stanceOrbs.push(newOrb);
          moveName = `${wep.name}·${newOrb}式`;
          atk.breath = Math.min(100, atk.breath + Math.round(24 * brBoost));
          atk.stance = Math.min(100, atk.stance + Math.round(24 * stBoost));
        }

        // Damage math (Outer + Inner split + Flaw + Part vulnerability + Huti DR/Thorns)
        const flawStep = bf && bf.id === "shenghuo" ? 0.22 : 0.18;
        const flawMul = 1 + def.flaw * flawStep;
        const torsoVuln = 1 + (def.parts.chest + def.parts.belly) * 0.08;
        const rawTotal = Math.max(48, (atkForce * 1.18 - def.deflect * 0.42) * powerMul * flawMul * (0.88 + Math.random() * 0.24));
        const hutiDr = def.hutiTurns > 0 ? 0.62 : 1.0;
        const outHit = Math.round(rawTotal * wep.outerRatio * hutiDr);
        const inHit = Math.round(rawTotal * wep.innerRatio * part.innerMul * torsoVuln * hutiDr);

        def.outerDmg = Math.min(def.maxOuter, def.outerDmg + outHit);
        def.innerDmg = Math.min(def.maxInner, def.innerDmg + inHit);
        atk.dmgOut += outHit; atk.dmgIn += inHit;

        // Body part wound accumulation
        if (canCuipo || Math.random() < 0.42) def.parts[part.id] = Math.min(3, (def.parts[part.id] || 0) + 1);
        // Acupoint sealing check (based on active orb, not full move name)
        let extraNote = "";
        if (!canCuipo && newOrb && /点|拿|音/.test(newOrb) && Math.random() < 0.42) {
          def.acupoint = Math.min(3, def.acupoint + 1);
          if (def.acupoint >= 2) {
            def.breath = Math.max(0, def.breath - 25);
            def.acupoint = 0;
            extraNote = " · 封穴断气(-25提气)!";
          } else extraNote = " · 封穴+1";
        }
        // Huti thorns reflect
        let reflectNote = "";
        if (def.hutiTurns > 0) {
          const refDmg = Math.round((outHit + inHit) * 0.22);
          atk.innerDmg = Math.min(atk.maxInner, atk.innerDmg + refDmg);
          def.reflectTotal += refDmg;
          reflectNote = `（反震 ${refDmg} 内伤）`;
        }

        pulseFighter(atk.side, atk.side === "a" ? "anim-lunge-a" : "anim-lunge-b");
        pulseFighter(def.side, "anim-hit");
        spawnFloat(def.side, `${canCuipo ? "催破 " : ""}外${outHit}/内${inHit}`, canCuipo ? "f-ult" : "f-dmg");
        appendLog(`<div class="ar-log-row ${sideCls}${canCuipo ? " is-ult" : ""}"><strong>${esc(atk.name)}</strong> ${canCuipo ? "催破" : "击出"}「${esc(moveName)}」命中<strong>${part.name}</strong>部，外伤<b>+${outHit}</b> / 内伤<b>+${inHit}</b>${extraNote}${reflectNote}。</div>`);
        updateHudDom();
        checkAndSettle(bf);
      }

      function startOrToggle() {
        if (poolTooSmall) return;
        if (finished) { initMatch(); renderAll(); }
        if (running) {
          stopLoop();
          const btn = container.querySelector("#arBtnStart");
          if (btn) btn.textContent = "▶ 继续对决";
          return;
        }
        running = true;
        const btn = container.querySelector("#arBtnStart");
        if (btn) btn.textContent = "⏸ 暂停演武";
        timer = setInterval(stepTurn, speed === 4 ? 220 : (speed === 2 ? 430 : 820));
      }

      function exportReportPng(winner, loser, isDraw, bfName, turns, reasonTxt) {
        const c = document.createElement("canvas"); c.width = 960; c.height = 540;
        const ctx = c.getContext("2d");
        if (!ctx) return;
        const grad = ctx.createLinearGradient(0, 0, 960, 540);
        grad.addColorStop(0, "#1c130c"); grad.addColorStop(1, "#0f0b08");
        ctx.fillStyle = grad; ctx.fillRect(0, 0, 960, 540);
        ctx.strokeStyle = "#d6b064"; ctx.lineWidth = 3; ctx.strokeRect(20, 20, 920, 500);
        ctx.textAlign = "center";
        ctx.fillStyle = "#f4d892"; ctx.font = "bold 36px 'Songti SC', serif";
        ctx.fillText("《一世之尊》诸天竞技场 · 太吾式战报", 480, 92, 860);
        ctx.fillStyle = "#cbb282"; ctx.font = "18px 'Songti SC', serif";
        ctx.fillText(`场地：${bfName || "演武场"} ｜ ${turns || turn} 回合（${reasonTxt || "已结算"}）`, 480, 134, 860);
        ctx.fillStyle = "#f0c869"; ctx.font = "bold 38px 'Songti SC', serif";
        ctx.fillText(`${stateA.name}(${stateA.realmName})  VS  ${stateB.name}(${stateB.realmName})`, 480, 232, 860);
        ctx.fillStyle = isDraw ? "#5c503a" : "#8f2319"; ctx.fillRect(350, 268, 260, 52);
        ctx.fillStyle = "#fff4d6"; ctx.font = "bold 24px 'Songti SC', serif";
        ctx.fillText(isDraw ? "平局" : `胜者：${winner.name}`, 480, 303, 240);
        ctx.fillStyle = "#e8d6a8"; ctx.font = "18px 'Songti SC', serif";
        ctx.fillText(`${winner.name}：外${winner.dmgOut} / 内${winner.dmgIn} · 催破${winner.cuipos} · 变招${winner.feints} · 反震${winner.reflectTotal}`, 480, 382, 860);
        ctx.fillStyle = "#b5a383";
        ctx.fillText(`${loser.name}：外${loser.dmgOut} / 内${loser.dmgIn} · 催破${loser.cuipos} · 变招${loser.feints} · 反震${loser.reflectTotal}`, 480, 418, 860);
        const a = document.createElement("a"); a.download = `yszz-arena-${isDraw ? "draw" : winner.name}.png`; a.href = c.toDataURL("image/png"); a.click();
      }

      function renderAll() {
        const pool = enforceSelectionBounds();
        const bf = BATTLEFIELDS.find((f) => f.id === fieldId) || BATTLEFIELDS[0];
        const charOpts = (mode === "fair" ? pool : chars).map((c) => {
          const b = inferRealmBounds(c);
          return `<option value="${esc(c.name)}">${esc(c.name)}（${REALMS[b.min].name}~${REALMS[b.max].name}）</option>`;
        }).join("");
        const realmOpts = (b) => REALMS.map((r) => {
          const dis = r.id < b.min ? "未涉此境" : (r.id > b.max ? "超上限" : "");
          return `<option value="${r.id}"${dis ? " disabled" : ""}>${r.name}${dis ? `（${dis}）` : ""}</option>`;
        }).join("");
        const fairOpts = REALMS.map((r) => `<option value="${r.id}">${r.name}（${eligibleForRealm(r.id).length}人）</option>`).join("");

        const skillRow = (st) => `
          <div class="ar-skill-strip">
            <span class="sk-stat" title="角色境界区间">${st.skills.source === "wiki" ? "★原著" : "推演"}</span>
            <span class="sk-chip atk" title="催破">催破·${esc(st.skills.cuipo[0])}</span>
            <span class="sk-chip def" title="护体">护体·${esc(st.skills.huti[0])}</span>
            <span class="sk-chip mov" title="轻灵">轻灵·${esc(st.skills.qingling[0])}</span>
            <span class="sk-chip heal" title="调息">调息·${esc(st.skills.tiaoxi[0])}</span>
          </div>`;

        container.innerHTML = `
          <div class="codex-head" style="margin-bottom:8px;">
            <h1>诸天竞技场 · 真·太吾式演武</h1>
            <p class="codex-sub">境界双向约束（有上限也有下限）＋ 直连 Wiki 分境界功法 ＋ 内外伤双条 / 五部位伤势 / 攒「式」催破 / 三兵刃切换 / 护体反震 / 变招·破绽·封穴。</p>
          </div>
          <div class="ar-setup">
            <select id="arMode" aria-label="境界模式">
              <option value="fair">同境切磋（按境界筛选角色）</option>
              <option value="custom">各自境界（严格上下限）</option>
            </select>
            ${mode === "fair" ? `<select id="arFairRealm" aria-label="切磋境界">${fairOpts}</select>` : ""}
            <div class="ar-pick"><span class="ar-dot red"></span><select id="arSelA" aria-label="甲方角色">${charOpts}</select></div>
            ${mode === "custom" ? `<select id="arRealmA" aria-label="甲方境界">${realmOpts(inferRealmBounds(charByName.get(nameA)))}</select>` : ""}
            <span class="ar-vs">VS</span>
            <div class="ar-pick"><span class="ar-dot blue"></span><select id="arSelB" aria-label="乙方角色">${charOpts}</select></div>
            ${mode === "custom" ? `<select id="arRealmB" aria-label="乙方境界">${realmOpts(inferRealmBounds(charByName.get(nameB)))}</select>` : ""}
            <select id="arField" aria-label="竞技场地">${BATTLEFIELDS.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join("")}</select>
            <button id="arBtnRand" class="ar-btn" type="button">🎲 随机斗蛐蛐</button>
          </div>
          <div class="ar-presets">
            ${PRESETS.map((p, i) => `<button class="ar-preset-chip" data-preset="${i}" type="button">${esc(p.label)}</button>`).join("")}
            <span class="ar-field-note">场地加成：${esc(bf.note)}</span>
          </div>

          <div class="ar-stage">
            <img class="ar-stage-bg" src="${esc(bf.img)}" alt="${esc(bf.name)}" />
            <div class="ar-stage-veil"></div>
            <div class="ar-stage-inner">
              <div class="ar-hud">
                <div class="ar-fighter-hud side-a">
                  <div class="ar-portrait-frame">${getPortraitHtml(stateA.char, false)}<span class="ar-realm-pill">${esc(stateA.realmName)}</span></div>
                  <div class="ar-bars">
                    <div class="ar-f-title"><strong>${esc(stateA.name)}</strong><small id="arWepTagA"></small></div>
                    <div class="ar-bar hp"><i id="arOutA"></i><span>外伤 <em id="arOutTxtA"></em></span></div>
                    <div class="ar-bar inner"><i id="arInA"></i><span>内伤 <em id="arInTxtA"></em></span></div>
                    <div class="ar-dual-row">
                      <div class="ar-bar qi"><i id="arBrA"></i><span>提气 <em id="arBrTxtA"></em></span></div>
                      <div class="ar-bar po"><i id="arStA"></i><span>架势 <em id="arStTxtA"></em></span></div>
                    </div>
                    <div id="arOrbsA" class="ar-orbs"></div>
                    <div id="arPartsA" class="ar-parts"></div>
                    <div id="arBuffA" class="ar-buffs"></div>
                  </div>
                </div>
                <div class="ar-mid-badge"><span id="arDistVal">身距 5.0 丈</span></div>
                <div class="ar-fighter-hud side-b">
                  <div class="ar-bars">
                    <div class="ar-f-title"><small id="arWepTagB"></small><strong>${esc(stateB.name)}</strong></div>
                    <div class="ar-bar hp"><i id="arOutB"></i><span>外伤 <em id="arOutTxtB"></em></span></div>
                    <div class="ar-bar inner"><i id="arInB"></i><span>内伤 <em id="arInTxtB"></em></span></div>
                    <div class="ar-dual-row">
                      <div class="ar-bar qi"><i id="arBrB"></i><span>提气 <em id="arBrTxtB"></em></span></div>
                      <div class="ar-bar po"><i id="arStB"></i><span>架势 <em id="arStTxtB"></em></span></div>
                    </div>
                    <div id="arOrbsB" class="ar-orbs" style="justify-content:flex-end;"></div>
                    <div id="arPartsB" class="ar-parts" style="justify-content:flex-end;"></div>
                    <div id="arBuffB" class="ar-buffs"></div>
                  </div>
                  <div class="ar-portrait-frame">${getPortraitHtml(stateB.char, true)}<span class="ar-realm-pill">${esc(stateB.realmName)}</span></div>
                </div>
              </div>

              <div class="ar-skill-pair">${skillRow(stateA)}${skillRow(stateB)}</div>

              <div id="arCallout" class="ar-callout hidden"></div>
              <div class="ar-battle-lane">
                <div id="arVfxLayer" class="ar-vfx-layer"></div>
                <div id="arFighterA" class="ar-fighter side-a" style="left:25%;">${getArticulatedPuppetSvg(stateA.char, stateA.wk, "#e87862")}</div>
                <div id="arFighterB" class="ar-fighter side-b" style="left:75%;">${getArticulatedPuppetSvg(stateB.char, stateB.wk, "#6fc0e8")}</div>
                <div class="ar-ground"></div>
              </div>

              <div class="ar-ruler">
                <div id="arDistSpan" class="ar-ruler-span"></div>
                ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<span>${n}丈</span>`).join("")}
              </div>
            </div>
          </div>

          <div class="ar-controls">
            <button id="arBtnStart" class="ar-btn gold" type="button">⚔ 开始对决</button>
            <button id="arBtnStep" class="ar-btn" type="button">单步演武</button>
            <button id="arBtnSpeed" class="ar-btn" type="button">速度：${speed}×</button>
            <button id="arBtnReset" class="ar-btn" type="button">↻ 重开</button>
          </div>
          <div id="arVictory" class="ar-victory hidden"></div>
          <div id="arLog" class="ar-log">${logs.join("")}</div>
        `;

        const sM = container.querySelector("#arMode"); sM.value = mode;
        const sA = container.querySelector("#arSelA"); sA.value = nameA;
        const sB = container.querySelector("#arSelB"); sB.value = nameB;
        const sF = container.querySelector("#arField"); sF.value = fieldId;
        sM.onchange = () => { mode = sM.value; initMatch(); renderAll(); };
        sA.onchange = () => { nameA = sA.value; realmA = inferRealmBounds(charByName.get(nameA)).max; initMatch(); renderAll(); };
        sB.onchange = () => { nameB = sB.value; realmB = inferRealmBounds(charByName.get(nameB)).max; initMatch(); renderAll(); };
        sF.onchange = () => { fieldId = sF.value; initMatch(); renderAll(); };
        const sFR = container.querySelector("#arFairRealm");
        if (sFR) { sFR.value = String(fairRealm); sFR.onchange = () => { fairRealm = Number(sFR.value); initMatch(); renderAll(); }; }
        const sRA = container.querySelector("#arRealmA");
        if (sRA) { sRA.value = String(realmA); sRA.onchange = () => { realmA = Number(sRA.value); initMatch(); renderAll(); }; }
        const sRB = container.querySelector("#arRealmB");
        if (sRB) { sRB.value = String(realmB); sRB.onchange = () => { realmB = Number(sRB.value); initMatch(); renderAll(); }; }

        container.querySelector("#arBtnRand").onclick = () => {
          const rp = mode === "fair" ? eligibleForRealm(fairRealm) : chars;
          if (rp.length >= 2) {
            const i1 = Math.floor(Math.random() * rp.length);
            let i2 = Math.floor(Math.random() * rp.length);
            if (i2 === i1) i2 = (i2 + 1) % rp.length;
            nameA = rp[i1].name; nameB = rp[i2].name;
            realmA = inferRealmBounds(rp[i1]).max; realmB = inferRealmBounds(rp[i2]).max;
          }
          fieldId = BATTLEFIELDS[Math.floor(Math.random() * BATTLEFIELDS.length)].id;
          initMatch(); renderAll();
        };
        container.querySelectorAll("[data-preset]").forEach((btn) => {
          btn.onclick = () => {
            const p = PRESETS[Number(btn.dataset.preset)]; if (!p) return;
            nameA = p.a; nameB = p.b; mode = p.mode; fieldId = p.field;
            if (p.fairRealm !== undefined) fairRealm = p.fairRealm;
            realmA = inferRealmBounds(charByName.get(nameA)).max;
            realmB = inferRealmBounds(charByName.get(nameB)).max;
            initMatch(); renderAll();
          };
        });
        const startBtnEl = container.querySelector("#arBtnStart");
        const stepBtnEl = container.querySelector("#arBtnStep");
        const randBtnEl = container.querySelector("#arBtnRand");
        if (poolTooSmall) {
          startBtnEl.disabled = true; stepBtnEl.disabled = true; randBtnEl.disabled = true;
        }
        container.querySelectorAll("img[data-fb-img]").forEach((img) => {
          img.addEventListener("error", () => {
            img.style.display = "none";
            if (img.nextElementSibling) img.nextElementSibling.style.display = "block";
          }, { once: true });
        });
        startBtnEl.onclick = startOrToggle;
        stepBtnEl.onclick = () => { if (!running && !poolTooSmall) stepTurn(); };
        container.querySelector("#arBtnSpeed").onclick = () => {
          speed = speed === 1 ? 2 : (speed === 2 ? 4 : 1);
          container.querySelector("#arBtnSpeed").textContent = `速度：${speed}×`;
          if (running) { stopLoop(); startOrToggle(); }
        };
        container.querySelector("#arBtnReset").onclick = () => { initMatch(); renderAll(); };
        updateHudDom();
      }

      initMatch();
      renderAll();
    },
  };
})();
