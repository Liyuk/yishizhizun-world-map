/* 《一世之尊》诸天竞技场 · 武道对决（太吾绘卷式赛博斗蛐蛐）
 * - 严格境界等级约束（蓄气 → 开窍 → 外景 → 法身 → 传说 → 造化 → 彼岸），不越原著上限
 * - 分境界解锁攻 / 防（护体盾） / 愈（调息回血） / 绝学四类招式与六维数值
 * - 关节结构宋墨木偶人（五种兵刃姿态 + 护体光罩 + 回春灵光）+ 12 张宋画场景立绘格斗背景
 */
(function () {
  "use strict";

  const REALMS = [
    { id: 0, name: "蓄气", tier: 0, hpMul: 0.72, atkMul: 0.68, defMul: 0.65, healMul: 0.70 },
    { id: 1, name: "开窍", tier: 0, hpMul: 0.92, atkMul: 0.88, defMul: 0.85, healMul: 0.88 },
    { id: 2, name: "外景", tier: 1, hpMul: 1.25, atkMul: 1.22, defMul: 1.18, healMul: 1.20 },
    { id: 3, name: "法身", tier: 2, hpMul: 1.72, atkMul: 1.68, defMul: 1.60, healMul: 1.65 },
    { id: 4, name: "传说", tier: 3, hpMul: 2.28, atkMul: 2.22, defMul: 2.10, healMul: 2.18 },
    { id: 5, name: "造化", tier: 3, hpMul: 2.85, atkMul: 2.75, defMul: 2.62, healMul: 2.70 },
    { id: 6, name: "彼岸", tier: 3, hpMul: 3.50, atkMul: 3.40, defMul: 3.25, healMul: 3.30 },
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

  // 12 Song-dynasty painted scene backgrounds (already in assets/regions/ & dist/assets/regions/)
  const BATTLEFIELDS = [
    { id: "shaolin", name: "莲台山 · 少林演武场", img: "../assets/regions/sw_shaohuashan.jpg", bonusCamp: "佛门圣地", note: "佛门圣地攻防 +6%" },
    { id: "imperial", name: "中州 · 皇城演武台", img: "../assets/regions/sw_jianhuang.jpg", bonusCamp: "大晋大周", note: "大晋大周攻防 +6%" },
    { id: "xijiange", name: "华洲 · 洗剑阁寒潭", img: "../assets/regions/zone_huanzhou_longxi.jpg", bonusCamp: "世家江湖", note: "剑修与世家暴击 +6%" },
    { id: "guangling", name: "江东 · 广陵烟水畔", img: "../assets/regions/zone_jiangdong.jpg", bonusCamp: "玉虚主角团", note: "主角团身法攻势 +6%" },
    { id: "hanhai", name: "西域 · 死亡瀚海沙场", img: "../assets/regions/zone_hanhai.jpg", bonusCamp: "", note: "大漠狂风：双方攻击 +6%" },
    { id: "biyou", name: "东海 · 碧游仙岛", img: "../assets/regions/sw_biyougong.jpg", bonusCamp: "世家江湖", note: "海外仙阵：真元回复 +20%" },
    { id: "kunlun", name: "昆仑 · 玉虚雪峰", img: "../assets/regions/zone_kunlun_snow.jpg", bonusCamp: "道门昆仑", note: "道门昆仑攻防 +6%" },
    { id: "tianting", name: "九重天 · 南天门残骸", img: "../assets/regions/sw_xiyou_tianting.jpg", bonusCamp: "太古彼岸", note: "太古威压：绝学伤害 +10%" },
    { id: "jiuyou", name: "九幽 · 魔潮古岸", img: "../assets/regions/sw_jiuyou_mochao.jpg", bonusCamp: "魔门九幽", note: "魔门九幽攻防 +6%" },
    { id: "shenghuo", name: "诸天 · 圣火山烈焰台", img: "../assets/regions/sw_shenghuoshan.jpg", bonusCamp: "", note: "炽焰灼场：双方暴击 +8%" },
    { id: "fusang", name: "诸天 · 扶桑古树金焰", img: "../assets/regions/sw_fusang_yaojie.jpg", bonusCamp: "", note: "大日灵气：双方真元加快" },
    { id: "sunv", name: "诸天 · 素女云海瑶台", img: "../assets/regions/sw_sunv_xianjie.jpg", bonusCamp: "", note: "仙乐清辉：双方回血 +18%" },
  ];

  const PRESETS = [
    { label: "孟奇 vs 江芷微（外景）", a: "孟奇", b: "江芷微", mode: "fair", fairRealm: 2, field: "xijiange" },
    { label: "孟奇 vs 顾小桑（法身）", a: "孟奇", b: "顾小桑", mode: "fair", fairRealm: 3, field: "guangling" },
    { label: "高览 vs 韩广（巅峰）", a: "高览", b: "韩广", mode: "custom", field: "jiuyou" },
    { label: "元始天尊 vs 魔佛（彼岸）", a: "元始天尊", b: "魔佛", mode: "fair", fairRealm: 6, field: "kunlun" },
    { label: "齐正言 vs 阮玉书（外景）", a: "齐正言", b: "阮玉书", mode: "fair", fairRealm: 2, field: "sunv" },
    { label: "张远山 vs 赵恒（法身）", a: "张远山", b: "赵恒", mode: "fair", fairRealm: 3, field: "imperial" },
  ];

  const ARCH_SKILLS = {
    blade: {
      label: "刀法", rangeMin: 1.5, rangeMax: 3.6, atkBonus: 14, defBonus: 4, healBonus: 0,
      tiers: [
        { atk: ["燃木刀法", "铁臂横斩"], def: ["金钟罩护体"], heal: ["吐纳调息"], ult: ["阿难破戒刀·初式"] },
        { atk: ["紫电狂刀", "惊涛断流"], def: ["金钟不动明王身"], heal: ["八九玄功·活血"], ult: ["雷刀天外飞仙"] },
        { atk: ["绝刀斩因果", "雷霆法相劈"], def: ["八九玄功·金刚不坏"], heal: ["法身滴血重生"], ult: ["如来神掌·万佛朝宗"] },
        { atk: ["诸果之因一刀", "元始破灭斩"], def: ["混沌青莲护道"], heal: ["造化生机重塑"], ult: ["元始一印·开天辟地"] },
      ],
    },
    sword: {
      label: "剑法", rangeMin: 2.0, rangeMax: 4.6, atkBonus: 12, defBonus: 5, healBonus: 2,
      tiers: [
        { atk: ["长虹贯日", "回风落雁剑"], def: ["守中剑幕"], heal: ["剑心归元"], ult: ["惊鸿一剑"] },
        { atk: ["太上剑气", "云烟掠影刺"], def: ["太虚剑盾"], heal: ["澄明剑意调息"], ult: ["太上剑经·斩尘"] },
        { atk: ["一剑光寒十九州", "虚空剑域"], def: ["无垢剑心护体"], heal: ["剑意涤伤"], ult: ["截天七剑·归一"] },
        { atk: ["太上忘情剑", "造化剑道长河"], def: ["万剑归宗护道"], heal: ["剑道不灭回春"], ult: ["诛仙一剑·断古今"] },
      ],
    },
    qin: {
      label: "琴音", rangeMin: 4.5, rangeMax: 7.6, atkBonus: 10, defBonus: 4, healBonus: 14,
      tiers: [
        { atk: ["寒鸦惊弦", "松风破晓"], def: ["清音障壁"], heal: ["静心曲·回春"], ult: ["广陵散·初响"] },
        { atk: ["十面埋伏音刃", "凤鸣九霄"], def: ["水月琴幕"], heal: ["素女清音疗伤"], ult: ["天魔琴音·摄魂"] },
        { atk: ["广寒仙乐压境", "太古遗响"], def: ["清辉仙障"], heal: ["瑶台仙露回春"], ult: ["凤凰神音·破法"] },
        { atk: ["诸天律动镇世", "太古道音"], def: ["大道清音护体"], heal: ["仙界生机复元"], ult: ["广寒绝响·定乾坤"] },
      ],
    },
    staff: {
      label: "棍拳", rangeMin: 1.0, rangeMax: 2.9, atkBonus: 11, defBonus: 10, healBonus: 8,
      tiers: [
        { atk: ["罗汉拳", "少林伏魔棍"], def: ["金钟罩铁布衫"], heal: ["易筋调息"], ult: ["大力金刚掌"] },
        { atk: ["般若掌", "大韦陀杵"], def: ["金刚不坏神功"], heal: ["洗髓易筋回春"], ult: ["龙象般若印"] },
        { atk: ["拈花一笑指", "法相降魔杵"], def: ["丈六金身护体"], heal: ["佛光普照愈伤"], ult: ["如来神掌·佛光初现"] },
        { atk: ["掌中佛国", "过去弥陀印"], def: ["万法不侵金身"], heal: ["净土莲华重生"], ult: ["阿弥陀佛·大寂灭印"] },
      ],
    },
    palm: {
      label: "神通", rangeMin: 3.0, rangeMax: 6.0, atkBonus: 12, defBonus: 7, healBonus: 6,
      tiers: [
        { atk: ["玄阴指", "太极推手"], def: ["太极圆转卸力"], heal: ["导引归元"], ult: ["浑天初式"] },
        { atk: ["无生剑气", "浑天宝鉴·白云"], def: ["真空护体圈"], heal: ["造化元气调息"], ult: ["浑天宝鉴·血苍穹"] },
        { atk: ["诸天星斗印", "人皇龙气镇压"], def: ["八卦乾坤盾"], heal: ["三清灵光愈体"], ult: ["翻天印·镇九霄"] },
        { atk: ["过去未来身合击", "混沌太极图"], def: ["诸果不沾护道"], heal: ["一元复始回春"], ult: ["一世之尊·大道独尊"] },
      ],
    },
  };

  const CHAR_TIER_OVERRIDES = {
    "孟奇": {
      0: { atk: ["燃木刀法", "铁布衫冲撞"], def: ["金钟罩·九关护体"], heal: ["少林吐纳调息"], ult: ["阿难破戒刀·初斩"] },
      1: { atk: ["紫电狂刀", "天外飞仙"], def: ["八九玄功·金刚体"], heal: ["八九玄功·自愈"], ult: ["阿难破戒刀·雷霆"] },
      2: { atk: ["霸王绝刀", "如来神掌·万佛"], def: ["元始金身护体"], heal: ["法身生机重续"], ult: ["诸果之因·三身合斩"] },
      3: { atk: ["元始一印", "诸果之因覆灭"], def: ["混沌青莲万法不侵"], heal: ["道果一元复始"], ult: ["开天辟地·一世之尊"] },
    },
    "顾小桑": {
      0: { atk: ["无生飞刃", "莲华幻影"], def: ["罗教幻雾护身"], heal: ["无生灵丹调息"], ult: ["真空一斩"] },
      1: { atk: ["无生剑法", "白莲镇魂"], def: ["真空家乡虚影"], heal: ["白莲生机回春"], ult: ["无生老母·真空掌"] },
      2: { atk: ["真空无相斩", "金皇古印"], def: ["真空不染护体"], heal: ["太古莲台愈伤"], ult: ["真空家乡·万法皆空"] },
      3: { atk: ["金皇大道镇世", "无生彼岸莲"], def: ["真空彼岸屏障"], heal: ["莲华不灭重生"], ult: ["真空家乡·终极寂灭"] },
    },
    "江芷微": {
      0: { atk: ["洗剑寒潭式", "青锋疾刺"], def: ["剑气格挡"], heal: ["剑心息气"], ult: ["长虹一剑"] },
      1: { atk: ["太上剑气", "剑出无悔"], def: ["无暇剑幕"], heal: ["澄明剑心愈伤"], ult: ["太上忘情初斩"] },
      2: { atk: ["截天剑意", "虚空一剑"], def: ["剑域护体"], heal: ["剑道本源调息"], ult: ["一剑破万法"] },
      3: { atk: ["造化剑道长河", "太上至境"], def: ["万剑护道不破"], heal: ["剑心不朽复元"], ult: ["剑道彼岸·斩因果"] },
    },
    "魔佛": {
      1: { atk: ["阿难破戒刀", "魔念侵心"], def: ["魔佛金身"], heal: ["吞噬生机"], ult: ["一念成魔"] },
      2: { atk: ["他化自在天魔刀", "如来魔掌"], def: ["丈六魔佛金身"], heal: ["魔莲吸元愈体"], ult: ["阿难破戒·断红尘"] },
      3: { atk: ["魔佛降世", "诸天他我齐斩"], def: ["大自在魔域护体"], heal: ["魔念不灭重生"], ult: ["一念佛魔·吞天噬地"] },
    },
  };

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
    const txt = `${ch.name} ${ch.realm || ""} ${ch.bio || ""} ${(ch.signatures || []).join(" ")}`;
    if (/阮玉书|琴|箫|乐|音/.test(txt)) return "qin";
    if (/孟奇|刀|阿难|魔佛|狂刀|绝刀/.test(txt)) return "blade";
    if (/江芷微|剑|洗剑|冲和|陆大先生|太上/.test(txt)) return "sword";
    if (/少林|玄苦|玄悲|空闻|金刚|僧|佛|棍|禅|杖/.test(txt) && !/魔佛/.test(ch.name)) return "staff";
    return "palm";
  }

  function inferMaxRealmIdx(ch) {
    const r = String(ch.realm || "");
    if (/道果|彼岸|人皇|古老者/.test(r)) return 6;
    if (/造化/.test(r)) return 5;
    if (/传说|陆地神仙/.test(r)) return 4;
    if (/法身|天仙|大宗师/.test(r)) return 3;
    if (/外景|宗师/.test(r)) return 2;
    if (/开窍/.test(r)) return 1;
    if (/蓄气/.test(r)) return 0;
    if (ch.tier === "core") return 5;
    if (ch.tier === "major") return 3;
    if (ch.tier === "supporting") return 2;
    return 1;
  }

  function getSkillsForRealm(ch, wk, realmIdx) {
    const rObj = REALMS[realmIdx] || REALMS[2];
    const t = rObj.tier;
    const base = ARCH_SKILLS[wk].tiers[t] || ARCH_SKILLS[wk].tiers[1];
    const ov = CHAR_TIER_OVERRIDES[ch.name] && CHAR_TIER_OVERRIDES[ch.name][t];
    if (ov) return ov;
    const sigs = (ch.signatures || []).filter((s) => s && s.length >= 2 && s.length <= 12);
    const ult = (t >= 1 && sigs.length) ? [sigs[0], ...base.ult] : base.ult;
    return { atk: base.atk, def: base.def, heal: base.heal, ult };
  }

  function resolveStageIdx(ch, arenaMode = "fair", customIdx = null) {
    if (!ch || !Array.isArray(ch.portrait_stages) || !ch.portrait_stages.length) return -1;
    if (customIdx !== null && customIdx >= 0 && customIdx < ch.portrait_stages.length) return customIdx;
    if (arenaMode === "peak" || arenaMode === "custom") return ch.portrait_stages.length - 1;
    const mid = ch.portrait_stages.findIndex((s) => s.min_vol <= 4 && s.max_vol >= 2);
    return mid >= 0 ? mid : 0;
  }

  function getCharPortraitHtml(ch, flip = false, arenaMode = "fair", customIdx = null) {
    let url = ch && ch.portrait;
    const idx = resolveStageIdx(ch, arenaMode, customIdx);
    if (idx >= 0) {
      url = ch.portrait_stages[idx].url;
    }
    if (url) {
      return `<img class="ar-portrait-img${flip ? " is-flip" : ""}" src="${esc(url)}?v=794" alt="${esc(ch.name)}" loading="lazy" decoding="async" />`;
    }
    return getCharPortraitSvg(ch, flip);
  }

  function getCharPortraitSvg(ch, flip = false) {
    const theme = CAMP_THEME[ch.camp] || CAMP_THEME["世家江湖"];
    const h = hashStr(ch.name || "侠");
    const wk = inferWeaponKind(ch);
    const gid = `ar_p_${h}_${flip ? "r" : "l"}`;
    const isFemale = /江芷微|顾小桑|阮玉书|符真真|仙子|道姑|圣女|老母|魔后|王母|女娲|尼|庵/.test(`${ch.name} ${ch.bio || ""} ${ch.realm || ""}`);
    const hasCrown = /高览|赵恒|天帝|元始|道德|灵宝|韩广|青帝|白帝|黑帝|赤帝|皇/.test(ch.name + (ch.realm || ""));
    const isMonk = /玄苦|玄悲|空闻|真定|清景|和尚|僧|佛/.test(ch.name + (ch.bio || "")) && !/孟奇/.test(ch.name);
    const hairColor = ch.name === "孟奇" ? "#1c1a24" : (ch.name === "顾小桑" ? "#26232f" : (isMonk ? "#c8a37c" : "#181512"));
    const robeColor = ch.name === "顾小桑" ? "#e9e3d3"
      : ch.name === "江芷微" ? "#315b66"
      : ch.name === "阮玉书" ? "#d7dfea"
      : ch.name === "孟奇" ? "#221e2e"
      : ch.name === "魔佛" ? "#2a1220"
      : theme.robe;
    const accent = theme.accent;
    const glyph = (ch.name || "侠").slice(0, 1);

    let weaponDeco = "";
    if (wk === "blade") weaponDeco = `<path d="M 18 82 L 76 16 L 82 22 L 24 88 Z" fill="#c9d3dc" fill-opacity="0.7" stroke="${accent}" stroke-width="1"/>`;
    else if (wk === "sword") weaponDeco = `<line x1="78" y1="12" x2="22" y2="86" stroke="#d8ecff" stroke-width="3" stroke-linecap="round"/><line x1="58" y1="54" x2="72" y2="66" stroke="${accent}" stroke-width="3"/>`;
    else if (wk === "qin") weaponDeco = `<ellipse cx="50" cy="76" rx="34" ry="8" fill="#5e3a20" stroke="${accent}" stroke-width="1.2"/><line x1="22" y1="74" x2="78" y2="74" stroke="#f5e3b5" stroke-width="1"/>`;
    else if (wk === "staff") weaponDeco = `<circle cx="50" cy="40" r="30" fill="none" stroke="${accent}" stroke-width="1.4" stroke-dasharray="4,3" opacity="0.75"/>`;
    else weaponDeco = `<circle cx="50" cy="42" r="28" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.6"/>`;

    const crownSvg = hasCrown
      ? `<path d="M 35 28 L 41 18 L 50 24 L 59 18 L 65 28 Z" fill="${accent}" stroke="#fff1cc" stroke-width="0.8"/>`
      : (isFemale ? `<path d="M 32 34 Q 50 14 68 34 L 72 68 Q 66 52 50 52 Q 34 52 28 68 Z" fill="${hairColor}"/>` : "");
    const topHair = isMonk
      ? `<circle cx="50" cy="36" r="15" fill="#d9ba93"/>`
      : `<path d="M 34 38 Q 34 18 50 18 Q 66 18 66 38 Q 60 28 50 28 Q 40 28 34 38 Z" fill="${hairColor}"/>${!isFemale ? `<ellipse cx="50" cy="18" rx="7" ry="5" fill="${hairColor}"/>` : ""}`;

    return `<svg viewBox="0 0 100 100" class="ar-portrait-svg${flip ? " is-flip" : ""}" aria-label="${esc(ch.name)}">
      <defs><radialGradient id="${gid}" cx="50%" cy="38%" r="65%"><stop offset="0%" stop-color="${theme.bg1}"/><stop offset="100%" stop-color="${theme.bg2}"/></radialGradient></defs>
      <rect width="100" height="100" rx="8" fill="url(#${gid})"/>
      <circle cx="50" cy="44" r="34" fill="${theme.aura}" opacity="0.45"/>
      ${weaponDeco}
      <path d="M 16 100 Q 22 66 50 62 Q 78 66 84 100 Z" fill="${robeColor}" stroke="${accent}" stroke-width="1.2"/>
      <path d="M 38 64 L 50 84 L 62 64" fill="none" stroke="${accent}" stroke-width="2" opacity="0.85"/>
      <rect x="44" y="50" width="12" height="14" rx="4" fill="#d8b594"/>
      <circle cx="50" cy="40" r="15" fill="#e5c7a6"/>
      ${topHair}${crownSvg}
      <circle cx="44" cy="41" r="1.6" fill="#231a14"/><circle cx="56" cy="41" r="1.6" fill="#231a14"/>
      <path d="M 46 48 Q 50 51 54 48" fill="none" stroke="#8c5a44" stroke-width="1.2" stroke-linecap="round"/>
      <rect x="6" y="6" width="20" height="20" rx="3" fill="#8f2319" stroke="${accent}" stroke-width="1"/>
      <text x="16" y="20" text-anchor="middle" fill="#fff4d6" font-size="11" font-weight="800" font-family="serif">${esc(glyph)}</text>
    </svg>`;
  }

  // Articulated Taiwu-style wooden/ink martial puppet with joints, sash, stance & weapon
  function getArticulatedPuppetSvg(ch, wk, sideColor) {
    const theme = CAMP_THEME[ch.camp] || CAMP_THEME["世家江湖"];
    const robe = theme.robe;
    const accent = theme.accent;
    const wep = wk === "blade"
      ? `<g class="pp-weapon"><path d="M 76 50 L 116 20 Q 120 24 114 31 L 78 56 Z" fill="#e6eef5" stroke="${accent}" stroke-width="1.3"/><rect x="70" y="50" width="10" height="4" rx="1" transform="rotate(-32 75 52)" fill="${accent}"/></g>`
      : wk === "sword"
        ? `<g class="pp-weapon"><line x1="74" y1="54" x2="118" y2="26" stroke="#e4f5ff" stroke-width="3.2" stroke-linecap="round"/><line x1="72" y1="48" x2="82" y2="59" stroke="${accent}" stroke-width="3"/></g>`
        : wk === "qin"
          ? `<g class="pp-weapon"><rect x="44" y="50" width="44" height="8" rx="3" fill="#6b3e1d" stroke="${accent}" stroke-width="1.2"/><line x1="48" y1="53" x2="84" y2="53" stroke="#f7e7ba" stroke-width="1"/></g>`
          : wk === "staff"
            ? `<g class="pp-weapon"><line x1="56" y1="14" x2="94" y2="106" stroke="#a67c46" stroke-width="4.2" stroke-linecap="round"/><circle cx="58" cy="18" r="5" fill="none" stroke="${accent}" stroke-width="1.6"/></g>`
            : `<g class="pp-weapon"><circle cx="84" cy="46" r="11" fill="rgba(240,200,105,0.18)" stroke="${accent}" stroke-width="1.6" stroke-dasharray="3,2"/><circle cx="84" cy="46" r="5" fill="${accent}" opacity="0.6"/></g>`;

    return `<svg viewBox="0 0 128 124" class="ar-puppet-svg">
      <ellipse cx="52" cy="114" rx="32" ry="7" fill="rgba(0,0,0,0.52)" stroke="${sideColor}" stroke-opacity="0.5" stroke-width="1.2"/>
      <ellipse class="pp-shield-dome" cx="54" cy="64" rx="44" ry="50" fill="rgba(240,200,105,0.14)" stroke="#ffd866" stroke-width="2" stroke-dasharray="6,4"/>
      <ellipse class="pp-heal-ring" cx="54" cy="108" rx="36" ry="10" fill="rgba(120,235,165,0.22)" stroke="#88f0b0" stroke-width="2"/>
      <path d="M 38 66 Q 16 74 10 92 Q 24 88 38 78 Z" fill="${sideColor}" opacity="0.72"/>
      <g class="pp-leg-back">
        <path d="M 46 76 L 34 94 L 26 110" fill="none" stroke="#241b14" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="34" cy="94" r="3.4" fill="${accent}" stroke="#18120c" stroke-width="1"/>
        <path d="M 22 110 L 34 110" stroke="#140e09" stroke-width="5" stroke-linecap="round"/>
      </g>
      <g class="pp-leg-front">
        <path d="M 56 76 L 68 92 L 72 110" fill="none" stroke="#2d2219" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="68" cy="92" r="3.6" fill="${accent}" stroke="#18120c" stroke-width="1"/>
        <path d="M 68 110 L 82 110" stroke="#140e09" stroke-width="5.2" stroke-linecap="round"/>
      </g>
      <g class="pp-arm-back">
        <path d="M 44 46 L 28 58 L 36 68" fill="none" stroke="#36281c" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="28" cy="58" r="2.8" fill="${accent}"/>
      </g>
      <path d="M 38 40 Q 52 35 64 42 L 66 78 Q 52 84 36 78 Z" fill="${robe}" stroke="${accent}" stroke-width="1.5"/>
      <path d="M 44 42 L 54 62 L 62 44" fill="none" stroke="${accent}" stroke-width="1.8"/>
      <rect x="37" y="66" width="28" height="6" rx="2" fill="#8f2319" stroke="${accent}" stroke-width="1"/>
      <rect x="48" y="30" width="8" height="9" rx="3" fill="#d9b994"/>
      <circle cx="52" cy="22" r="11" fill="#e6c8a4" stroke="#3a291a" stroke-width="1.4"/>
      <path d="M 41 21 Q 42 10 52 10 Q 62 10 63 21 Q 56 16 52 16 Q 46 16 41 21 Z" fill="#1b1612"/>
      <ellipse cx="52" cy="9" rx="5" ry="3.5" fill="#1b1612" stroke="${accent}" stroke-width="0.9"/>
      <circle cx="56" cy="22" r="1.4" fill="#1b140f"/>
      <g class="pp-arm-front">
        <path d="M 58 46 L 70 56 L 76 52" fill="none" stroke="#c7a57c" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="58" cy="46" r="3.8" fill="${accent}" stroke="#1b140f" stroke-width="1"/>
        <circle cx="70" cy="56" r="3.0" fill="${accent}" stroke="#1b140f" stroke-width="1"/>
        ${wep}
      </g>
    </svg>`;
  }

  function buildFighter(ch, side, realmIdx, weaponName, bf) {
    const wk = inferWeaponKind(ch);
    const arch = ARCH_SKILLS[wk];
    const maxR = inferMaxRealmIdx(ch);
    const rIdx = Math.max(0, Math.min(maxR, realmIdx));
    const r = REALMS[rIdx];
    const tierBonus = ch.tier === "core" ? 1.07 : (ch.tier === "major" ? 1.03 : 1.0);
    const wepAtk = weaponName ? Math.round(16 * r.atkMul) : 0;
    const campBoost = (bf && bf.bonusCamp && ch.camp === bf.bonusCamp) ? 1.06 : 1.0;
    const globalAtk = (bf && bf.id === "hanhai") ? 1.06 : 1.0;

    const maxHp = Math.round(1080 * r.hpMul * tierBonus);
    const atk = Math.round((86 + arch.atkBonus) * r.atkMul * tierBonus * campBoost * globalAtk + wepAtk);
    const def = Math.round((26 + arch.defBonus) * r.defMul * tierBonus * campBoost);
    const healPower = Math.round((135 + arch.healBonus * 4) * r.healMul * tierBonus * (bf && bf.id === "sunv" ? 1.18 : 1.0));
    const spd = Math.round(48 + rIdx * 9 + (wk === "sword" || wk === "qin" ? 7 : 0));
    const crit = Math.min(0.42, 0.11 + (ch.tier === "core" ? 0.06 : 0) + (wk === "blade" ? 0.05 : 0) + (bf && bf.id === "shenghuo" ? 0.08 : 0));
    const skills = getSkillsForRealm(ch, wk, rIdx);

    return {
      side, char: ch, name: ch.name, camp: ch.camp || "世家江湖",
      wk, arch, realmIdx: rIdx, maxRealmIdx: maxR, realmName: r.name,
      weaponName: weaponName || arch.label,
      maxHp, hp: maxHp, shield: 0, qi: 20, posture: 100,
      atk, def, healPower, spd, crit, skills,
      pos: side === "a" ? 2.5 : 7.5,
      healCd: 0, defCd: 0, buffs: [],
      dmgDealt: 0, healedTotal: 0, blockedTotal: 0, hitsLanded: 0, crits: 0, ults: 0,
    };
  }

  window.YSZZ_ARENA = {
    render(container, opts = {}) {
      const WIKI = window.WIKI_DATA;
      const CODEX = window.CODEX_DATA || { arsenal: { weapons: [] } };
      if (!container || !WIKI || !WIKI.characters) return;
      const chars = WIKI.characters;
      const charByName = new Map(chars.map((c) => [c.name, c]));
      const weapons = (CODEX.arsenal && CODEX.arsenal.weapons) || [];

      let nameA = (opts.a && charByName.has(opts.a)) ? opts.a : "孟奇";
      let nameB = (opts.b && charByName.has(opts.b)) ? opts.b : "江芷微";
      if (!charByName.has(nameA)) nameA = chars[0].name;
      if (!charByName.has(nameB)) nameB = chars[1].name;
      let mode = opts.mode === "custom" ? "custom" : "fair";
      let fairRealm = 2;
      let realmA = inferMaxRealmIdx(charByName.get(nameA));
      let realmB = inferMaxRealmIdx(charByName.get(nameB));
      let fieldId = BATTLEFIELDS.some((f) => f.id === opts.field) ? opts.field : "shaolin";
      let wepA = "", wepB = "";
      let stageIdxA = null, stageIdxB = null;
      let speed = 1;
      let timer = null, running = false, finished = false, turn = 0;
      let stateA = null, stateB = null, logs = [];

      function stopLoop() {
        if (timer) { clearInterval(timer); timer = null; }
        running = false;
      }

      function clampRealms() {
        const maxA = inferMaxRealmIdx(charByName.get(nameA) || chars[0]);
        const maxB = inferMaxRealmIdx(charByName.get(nameB) || chars[1]);
        const commonMax = Math.min(maxA, maxB);
        if (fairRealm > commonMax) fairRealm = commonMax;
        if (realmA > maxA) realmA = maxA;
        if (realmB > maxB) realmB = maxB;
        return { maxA, maxB, commonMax };
      }

      function initMatch() {
        stopLoop();
        finished = false;
        turn = 0;
        clampRealms();
        const ca = charByName.get(nameA) || chars[0];
        const cb = charByName.get(nameB) || chars[1];
        const bf = BATTLEFIELDS.find((f) => f.id === fieldId) || BATTLEFIELDS[0];
        const rA = mode === "fair" ? fairRealm : realmA;
        const rB = mode === "fair" ? fairRealm : realmB;
        stateA = buildFighter(ca, "a", rA, wepA, bf);
        stateB = buildFighter(cb, "b", rB, wepB, bf);
        logs = [`<div class="ar-log-sys">⚔ 【${esc(bf.name)}】${esc(stateA.name)}（${esc(stateA.realmName)}）对阵 ${esc(stateB.name)}（${esc(stateB.realmName)}），身距 ${(stateB.pos - stateA.pos).toFixed(1)} 丈。</div>`];
      }

      function appendLog(html) {
        logs.unshift(html);
        if (logs.length > 56) logs.pop();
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
        setTimeout(() => el.remove(), 980);
      }

      function pulseFighter(side, cls) {
        const el = container.querySelector(side === "a" ? "#arFighterA" : "#arFighterB");
        if (!el) return;
        el.classList.remove(cls);
        void el.offsetWidth;
        el.classList.add(cls);
        setTimeout(() => el.classList.remove(cls), 420);
      }

      function updateHudDom() {
        const setBar = (id, pct) => { const el = container.querySelector(id); if (el) el.style.width = `${Math.max(0, Math.min(100, pct))}%`; };
        const setTxt = (id, txt) => { const el = container.querySelector(id); if (el) el.textContent = txt; };
        setBar("#arHpA", (stateA.hp / stateA.maxHp) * 100);
        setBar("#arQiA", stateA.qi);
        setBar("#arPoA", stateA.posture);
        setTxt("#arHpTxtA", `${stateA.hp}/${stateA.maxHp}${stateA.shield > 0 ? ` (+${stateA.shield}盾)` : ""}`);
        setTxt("#arQiTxtA", `${stateA.qi}/100`);
        setTxt("#arPoTxtA", `${stateA.posture}`);

        setBar("#arHpB", (stateB.hp / stateB.maxHp) * 100);
        setBar("#arQiB", stateB.qi);
        setBar("#arPoB", stateB.posture);
        setTxt("#arHpTxtB", `${stateB.hp}/${stateB.maxHp}${stateB.shield > 0 ? ` (+${stateB.shield}盾)` : ""}`);
        setTxt("#arQiTxtB", `${stateB.qi}/100`);
        setTxt("#arPoTxtB", `${stateB.posture}`);

        const fa = container.querySelector("#arFighterA");
        const fb = container.querySelector("#arFighterB");
        if (fa) {
          fa.style.left = `${(stateA.pos / 10) * 100}%`;
          fa.classList.toggle("has-shield", stateA.shield > 0);
        }
        if (fb) {
          fb.style.left = `${(stateB.pos / 10) * 100}%`;
          fb.classList.toggle("has-shield", stateB.shield > 0);
        }
        const dist = Math.max(1.0, stateB.pos - stateA.pos);
        setTxt("#arDistVal", `身距 ${dist.toFixed(1)} 丈 · 第 ${turn} 回合`);
        const pin = container.querySelector("#arDistSpan");
        if (pin) {
          pin.style.left = `${(stateA.pos / 10) * 100}%`;
          pin.style.width = `${((stateB.pos - stateA.pos) / 10) * 100}%`;
        }
        const bA = container.querySelector("#arBuffA");
        const bB = container.querySelector("#arBuffB");
        const mkBuffs = (st) => {
          const arr = [...st.buffs];
          if (st.shield > 0) arr.unshift(`护体 ${st.shield}`);
          return arr.map((b) => `<span class="ar-tag">${esc(b)}</span>`).join("");
        };
        if (bA) bA.innerHTML = mkBuffs(stateA);
        if (bB) bB.innerHTML = mkBuffs(stateB);
      }

      function showCallout(text) {
        const el = container.querySelector("#arCallout");
        if (!el) return;
        el.textContent = text;
        el.classList.remove("hidden");
        setTimeout(() => { if (el.textContent === text) el.classList.add("hidden"); }, 1100);
      }

      function stepTurn() {
        if (finished) return;
        turn += 1;
        const bf = BATTLEFIELDS.find((f) => f.id === fieldId);
        const qiBoost = (bf && (bf.id === "biyou" || bf.id === "fusang")) ? 1.2 : 1.0;

        const aActs = (turn % 2 === 1)
          ? (stateA.spd + Math.random() * 14 >= stateB.spd + Math.random() * 10)
          : (Math.random() < 0.48);
        const atk = aActs ? stateA : stateB;
        const def = aActs ? stateB : stateA;
        if (atk.healCd > 0) atk.healCd -= 1;
        if (atk.defCd > 0) atk.defCd -= 1;
        const sideCls = atk.side === "a" ? "side-a" : "side-b";

        if (atk.hp < atk.maxHp * 0.62 && atk.healCd === 0 && Math.random() < 0.46) {
          const healSkill = atk.skills.heal[Math.floor(Math.random() * atk.skills.heal.length)];
          const amount = Math.round(atk.healPower * (0.9 + Math.random() * 0.25));
          atk.hp = Math.min(atk.maxHp, atk.hp + amount);
          atk.posture = Math.min(100, atk.posture + 18);
          atk.qi = Math.min(100, atk.qi + Math.round(14 * qiBoost));
          atk.healCd = 3;
          atk.healedTotal += amount;
          atk.buffs = ["回春"];
          pulseFighter(atk.side, "has-heal");
          spawnFloat(atk.side, `+${amount} ${healSkill}`, "f-heal");
          appendLog(`<div class="ar-log-row ${sideCls} is-heal"><strong>${esc(atk.name)}</strong> 运起「${esc(healSkill)}」调息疗伤，回复 <b>${amount}</b> 点气血。</div>`);
          updateHudDom();
          return;
        }

        if ((atk.posture < 48 || (atk.shield === 0 && atk.hp < atk.maxHp * 0.78)) && atk.defCd === 0 && Math.random() < 0.34) {
          const defSkill = atk.skills.def[Math.floor(Math.random() * atk.skills.def.length)];
          const sh = Math.round((atk.def * 2.6 + atk.maxHp * 0.08) * (0.92 + Math.random() * 0.16));
          atk.shield = Math.min(Math.round(atk.maxHp * 0.35), atk.shield + sh);
          atk.posture = Math.min(100, atk.posture + 30);
          atk.qi = Math.min(100, atk.qi + Math.round(18 * qiBoost));
          atk.defCd = 3;
          atk.buffs = ["守御"];
          spawnFloat(atk.side, `护体 +${sh}`, "f-parry");
          appendLog(`<div class="ar-log-row ${sideCls}"><strong>${esc(atk.name)}</strong> 展开「${esc(defSkill)}」，凝成 <b>${sh}</b> 点护体罡气并稳住架势。</div>`);
          updateHudDom();
          return;
        }

        const dist = Math.max(1.0, stateB.pos - stateA.pos);
        const ideal = (atk.arch.rangeMin + atk.arch.rangeMax) / 2;
        if (dist > atk.arch.rangeMax) {
          const move = Math.min(1.4, dist - ideal);
          if (atk.side === "a") stateA.pos = Math.min(stateB.pos - 1.0, stateA.pos + move);
          else stateB.pos = Math.max(stateA.pos + 1.0, stateB.pos - move);
        } else if (dist < atk.arch.rangeMin) {
          const move = Math.min(1.1, ideal - dist);
          if (atk.side === "a") stateA.pos = Math.max(0.8, stateA.pos - move);
          else stateB.pos = Math.min(9.2, stateB.pos + move);
        }
        const newDist = Math.max(1.0, stateB.pos - stateA.pos);
        const inRange = newDist >= atk.arch.rangeMin - 0.85 && newDist <= atk.arch.rangeMax + 0.95;

        if (!inRange) {
          atk.qi = Math.min(100, atk.qi + Math.round(20 * qiBoost));
          atk.posture = Math.min(100, atk.posture + 14);
          atk.buffs = ["蓄势"];
          appendLog(`<div class="ar-log-row ${sideCls}"><strong>${esc(atk.name)}</strong> 轻功提纵拉至 ${newDist.toFixed(1)} 丈，蓄积真元。</div>`);
          spawnFloat(atk.side, "提纵蓄势", "f-buff");
          updateHudDom();
          return;
        }

        const useUlt = atk.qi >= 100;
        const moveName = useUlt
          ? atk.skills.ult[Math.floor(Math.random() * atk.skills.ult.length)]
          : atk.skills.atk[Math.floor(Math.random() * atk.skills.atk.length)];

        if (!useUlt && Math.random() < (def.posture > 65 ? 0.17 : 0.07)) {
          def.posture = Math.max(0, def.posture - 14);
          def.qi = Math.min(100, def.qi + Math.round(12 * qiBoost));
          atk.qi = Math.min(100, atk.qi + Math.round(15 * qiBoost));
          def.buffs = ["化劲"];
          pulseFighter(atk.side, atk.side === "a" ? "anim-lunge-a" : "anim-lunge-b");
          spawnFloat(def.side, "化劲拆招", "f-parry");
          appendLog(`<div class="ar-log-row ${sideCls}"><strong>${esc(atk.name)}</strong> 施展「${esc(moveName)}」，被 <strong>${esc(def.name)}</strong> 化劲卸开。</div>`);
          updateHudDom();
          return;
        }

        const isCrit = Math.random() < atk.crit + (useUlt ? 0.18 : 0);
        const ultMul = useUlt ? (bf && bf.id === "tianting" ? 2.12 : 1.92) : 1.0;
        const raw = (atk.atk * ultMul - def.def * 0.62) * (0.88 + Math.random() * 0.24);
        let dmg = Math.max(Math.round(atk.atk * (useUlt ? 0.9 : 0.35)), Math.round(raw * (isCrit ? 1.48 : 1.0)));

        let absorbed = 0;
        if (def.shield > 0) {
          absorbed = Math.min(def.shield, dmg);
          def.shield -= absorbed;
          def.blockedTotal += absorbed;
          dmg -= absorbed;
        }

        def.hp = Math.max(0, def.hp - dmg);
        def.posture = Math.max(0, def.posture - (useUlt ? 28 : 14));
        def.qi = Math.min(100, def.qi + Math.round((useUlt ? 20 : 14) * qiBoost));
        atk.dmgDealt += (dmg + absorbed);
        atk.hitsLanded += 1;
        if (isCrit) atk.crits += 1;
        if (useUlt) {
          atk.ults += 1;
          atk.qi = 10;
          atk.buffs = ["破招"];
          def.buffs = ["震慑"];
          showCallout(`✦ ${atk.name}（${atk.realmName}）· 【${moveName}】！`);
        } else {
          atk.qi = Math.min(100, atk.qi + Math.round(24 * qiBoost));
          atk.buffs = isCrit ? ["破绽"] : [];
          def.buffs = def.posture <= 25 ? ["架势崩溃"] : [];
        }

        pulseFighter(atk.side, atk.side === "a" ? "anim-lunge-a" : "anim-lunge-b");
        pulseFighter(def.side, "anim-hit");
        const floatTxt = absorbed > 0
          ? (dmg > 0 ? `破盾 -${dmg}` : `护体抵挡 ${absorbed}`)
          : `${useUlt ? "绝学 " : ""}-${dmg}${isCrit ? " 暴!" : ""}`;
        spawnFloat(def.side, floatTxt, useUlt ? "f-ult" : (isCrit ? "f-crit" : (dmg === 0 ? "f-parry" : "f-dmg")));
        appendLog(`<div class="ar-log-row ${sideCls}${useUlt ? " is-ult" : ""}"><strong>${esc(atk.name)}</strong> ${useUlt ? "催动境界绝学" : "使出"}「${esc(moveName)}」，${absorbed > 0 ? `护体抵去 ${absorbed}、` : ""}造成 <b>${dmg}</b> 伤害${isCrit ? "（暴击）" : ""}。</div>`);
        updateHudDom();

        if (def.hp <= 0 || turn >= 65) {
          finished = true;
          stopLoop();
          const winner = stateA.hp >= stateB.hp ? stateA : stateB;
          const loser = winner === stateA ? stateB : stateA;
          const vBox = container.querySelector("#arVictory");
          if (vBox) {
            vBox.classList.remove("hidden");
            vBox.innerHTML = `
              <div class="ar-vic-seal">胜</div>
              <div class="ar-vic-body">
                <h3>${esc(winner.name)}（${esc(winner.realmName)}）击败 ${esc(loser.name)}（${esc(loser.realmName)}）</h3>
                <p>历时 ${turn} 回合 ｜ 输出 ${winner.dmgDealt} ｜ 护体抵伤 ${winner.blockedTotal} ｜ 回春 ${winner.healedTotal} ｜ 绝学 ${winner.ults} 次</p>
              </div>
              <div class="ar-vic-actions">
                <button id="arBtnExport" class="ar-btn gold" type="button">导出战报 PNG</button>
                <button id="arBtnShare" class="ar-btn" type="button">复制对决深链</button>
              </div>`;
            vBox.querySelector("#arBtnExport").onclick = () => exportReportPng(winner, loser);
            const sh = vBox.querySelector("#arBtnShare");
            sh.onclick = () => {
              const url = `${location.origin}${location.pathname}#/arena?a=${encodeURIComponent(nameA)}&b=${encodeURIComponent(nameB)}&mode=${mode}&field=${fieldId}`;
              navigator.clipboard?.writeText(url).catch(() => {});
              sh.textContent = "已复制!";
              setTimeout(() => { sh.textContent = "复制对决深链"; }, 1400);
            };
          }
          const startBtn = container.querySelector("#arBtnStart");
          if (startBtn) startBtn.textContent = "↻ 重新开战";
          appendLog(`<div class="ar-log-sys">🏆 演武终局！<strong>${esc(winner.name)}</strong> 胜出（共 ${turn} 回合）。</div>`);
        }
      }

      function startOrToggle() {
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
        const ms = speed === 4 ? 220 : (speed === 2 ? 440 : 840);
        timer = setInterval(stepTurn, ms);
      }

      function exportReportPng(winner, loser) {
        const c = document.createElement("canvas");
        c.width = 960; c.height = 540;
        const ctx = c.getContext("2d");
        const grad = ctx.createLinearGradient(0, 0, 960, 540);
        grad.addColorStop(0, "#1c130c"); grad.addColorStop(1, "#0f0b08");
        ctx.fillStyle = grad; ctx.fillRect(0, 0, 960, 540);
        ctx.strokeStyle = "#d6b064"; ctx.lineWidth = 3; ctx.strokeRect(20, 20, 920, 500);
        ctx.textAlign = "center";
        ctx.fillStyle = "#f4d892"; ctx.font = "bold 36px 'Songti SC', serif";
        ctx.fillText("《一世之尊》诸天竞技场 · 演武战报", 480, 88);
        const bf = BATTLEFIELDS.find((f) => f.id === fieldId);
        ctx.fillStyle = "#c8b694"; ctx.font = "18px 'Songti SC', serif";
        ctx.fillText(`${bf ? bf.name : ""}  ｜  历时 ${turn} 回合`, 480, 126);
        ctx.fillStyle = "#f0c869"; ctx.font = "bold 40px 'Songti SC', serif";
        ctx.fillText(`${stateA.name}(${stateA.realmName})  VS  ${stateB.name}(${stateB.realmName})`, 480, 232);
        ctx.fillStyle = "#8f2319"; ctx.fillRect(350, 268, 260, 52);
        ctx.strokeStyle = "#ffd866"; ctx.lineWidth = 2; ctx.strokeRect(350, 268, 260, 52);
        ctx.fillStyle = "#fff4d6"; ctx.font = "bold 24px 'Songti SC', serif";
        ctx.fillText(`胜者：${winner.name}`, 480, 303);
        ctx.fillStyle = "#e8d6a8"; ctx.font = "18px 'Songti SC', serif";
        ctx.fillText(`${winner.name}：输出 ${winner.dmgDealt} · 护体 ${winner.blockedTotal} · 回血 ${winner.healedTotal} · 绝学 ${winner.ults}`, 480, 382);
        ctx.fillStyle = "#b5a383";
        ctx.fillText(`${loser.name}：输出 ${loser.dmgDealt} · 护体 ${loser.blockedTotal} · 回血 ${loser.healedTotal} · 绝学 ${loser.ults}`, 480, 418);
        ctx.fillStyle = "#8a7554"; ctx.font = "15px serif";
        ctx.fillText("仅供书迷娱乐推演，非原著定论 · liyuk.github.io/yishizhizun-world-map", 480, 488);
        const a = document.createElement("a");
        a.download = `yszz-arena-${winner.name}.png`;
        a.href = c.toDataURL("image/png");
        a.click();
      }

      function renderAll() {
        const { maxA, maxB, commonMax } = clampRealms();
        const bf = BATTLEFIELDS.find((f) => f.id === fieldId) || BATTLEFIELDS[0];
        const charOpts = chars.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}（上限:${REALMS[inferMaxRealmIdx(c)].name}）</option>`).join("");
        const wepOpts = `<option value="">默认本门兵刃</option>` + weapons.slice(0, 36).map((w) => `<option value="${esc(w.name)}">${esc(w.name)}</option>`).join("");
        const realmOpts = (cap) => REALMS.map((r) => `<option value="${r.id}"${r.id > cap ? " disabled" : ""}>${r.name}${r.id > cap ? "（超上限）" : ""}</option>`).join("");

        const stagePillsHtml = (side, ch, customIdx) => {
          if (!ch || !Array.isArray(ch.portrait_stages) || ch.portrait_stages.length < 2) return "";
          const curIdx = resolveStageIdx(ch, mode, customIdx);
          return `<div class="ar-stage-pills">${ch.portrait_stages.map((st, idx) =>
            `<button type="button" class="ar-st-btn${idx === curIdx ? " active" : ""}" data-side="${side}" data-sidx="${idx}" title="卷${st.min_vol}–${st.max_vol}">${esc(st.label)}</button>`
          ).join("")}</div>`;
        };

        const skillRow = (st) => `
          <div class="ar-skill-strip">
            <span class="sk-stat">攻 <b>${st.atk}</b></span>
            <span class="sk-stat">防 <b>${st.def}</b></span>
            <span class="sk-stat">愈 <b>${st.healPower}</b></span>
            <span class="sk-chip atk" title="进攻招式">攻·${esc(st.skills.atk[0])}</span>
            <span class="sk-chip def" title="护体防御">防·${esc(st.skills.def[0])}</span>
            <span class="sk-chip heal" title="回血调息">愈·${esc(st.skills.heal[0])}</span>
            <span class="sk-chip ult" title="境界绝学">绝·${esc(st.skills.ult[0])}</span>
          </div>`;

        container.innerHTML = `
          <div class="codex-head" style="margin-bottom:8px;">
            <h1>诸天竞技场 · 武道对决</h1>
            <p class="codex-sub">严格按角色原著境界上限约束招式与战力（含攻、防护体、调息回血与境界绝学），搭配宋墨关节木偶与 12 处宋画实景场地。（仅供书迷娱乐推演，非原著定论）</p>
          </div>
          <div class="ar-setup">
            <div class="ar-pick"><span class="ar-dot red"></span><select id="arSelA" aria-label="甲方角色">${charOpts}</select></div>
            <span class="ar-vs">VS</span>
            <div class="ar-pick"><span class="ar-dot blue"></span><select id="arSelB" aria-label="乙方角色">${charOpts}</select></div>
            <select id="arMode" aria-label="境界模式">
              <option value="fair">同境切磋（公平）</option>
              <option value="custom">各自境界（可跨境）</option>
            </select>
            ${mode === "fair"
              ? `<select id="arFairRealm" aria-label="切磋境界">${realmOpts(commonMax)}</select>`
              : `<select id="arRealmA" aria-label="甲方境界">${realmOpts(maxA)}</select><select id="arRealmB" aria-label="乙方境界">${realmOpts(maxB)}</select>`
            }
            <select id="arField" aria-label="竞技场地">${BATTLEFIELDS.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join("")}</select>
            <button id="arBtnRand" class="ar-btn" type="button">🎲 随机斗蛐蛐</button>
          </div>
          <div class="ar-presets">
            ${PRESETS.map((p, i) => `<button class="ar-preset-chip" data-preset="${i}" type="button">${esc(p.label)}</button>`).join("")}
            <select id="arWepA" class="ar-mini-sel" title="甲方神兵">${wepOpts}</select>
            <select id="arWepB" class="ar-mini-sel" title="乙方神兵">${wepOpts}</select>
            <span class="ar-field-note">场地加成：${esc(bf.note)}</span>
          </div>

          <div class="ar-stage">
            <img class="ar-stage-bg" src="${esc(bf.img)}" alt="${esc(bf.name)}" />
            <div class="ar-stage-veil"></div>
            <div class="ar-stage-inner">
              <div class="ar-hud">
                <div class="ar-fighter-hud side-a">
                  <div class="ar-portrait-frame">${getCharPortraitHtml(stateA.char, false, mode, stageIdxA)}<span class="ar-realm-pill">${esc(stateA.realmName)}</span></div>
                  <div class="ar-bars">
                    <div class="ar-f-title"><strong>${esc(stateA.name)}</strong><small>${esc(stateA.weaponName)} · ${esc(stateA.camp)}</small></div>
                    ${stagePillsHtml("a", stateA.char, stageIdxA)}
                    <div class="ar-bar hp"><i id="arHpA"></i><span>气血 <em id="arHpTxtA"></em></span></div>
                    <div class="ar-bar qi"><i id="arQiA"></i><span>真元 <em id="arQiTxtA"></em></span></div>
                    <div class="ar-bar po"><i id="arPoA"></i><span>架势 <em id="arPoTxtA"></em></span></div>
                    <div id="arBuffA" class="ar-buffs"></div>
                  </div>
                </div>
                <div class="ar-mid-badge"><span id="arDistVal">身距 5.0 丈</span></div>
                <div class="ar-fighter-hud side-b">
                  <div class="ar-bars">
                    <div class="ar-f-title"><small>${esc(stateB.camp)} · ${esc(stateB.weaponName)}</small><strong>${esc(stateB.name)}</strong></div>
                    ${stagePillsHtml("b", stateB.char, stageIdxB)}
                    <div class="ar-bar hp"><i id="arHpB"></i><span>气血 <em id="arHpTxtB"></em></span></div>
                    <div class="ar-bar qi"><i id="arQiB"></i><span>真元 <em id="arQiTxtB"></em></span></div>
                    <div class="ar-bar po"><i id="arPoB"></i><span>架势 <em id="arPoTxtB"></em></span></div>
                    <div id="arBuffB" class="ar-buffs"></div>
                  </div>
                  <div class="ar-portrait-frame">${getCharPortraitHtml(stateB.char, true, mode, stageIdxB)}<span class="ar-realm-pill">${esc(stateB.realmName)}</span></div>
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

        const sA = container.querySelector("#arSelA"); sA.value = nameA;
        const sB = container.querySelector("#arSelB"); sB.value = nameB;
        const sM = container.querySelector("#arMode"); sM.value = mode;
        const sF = container.querySelector("#arField"); sF.value = fieldId;
        const sWA = container.querySelector("#arWepA"); sWA.value = wepA;
        const sWB = container.querySelector("#arWepB"); sWB.value = wepB;

        sA.onchange = () => { nameA = sA.value; stageIdxA = null; realmA = inferMaxRealmIdx(charByName.get(nameA)); initMatch(); renderAll(); };
        sB.onchange = () => { nameB = sB.value; stageIdxB = null; realmB = inferMaxRealmIdx(charByName.get(nameB)); initMatch(); renderAll(); };
        sM.onchange = () => { mode = sM.value; stageIdxA = null; stageIdxB = null; initMatch(); renderAll(); };
        sF.onchange = () => { fieldId = sF.value; initMatch(); renderAll(); };
        sWA.onchange = () => { wepA = sWA.value; initMatch(); renderAll(); };
        sWB.onchange = () => { wepB = sWB.value; initMatch(); renderAll(); };

        const sFR = container.querySelector("#arFairRealm");
        if (sFR) { sFR.value = String(fairRealm); sFR.onchange = () => { fairRealm = Number(sFR.value); initMatch(); renderAll(); }; }
        const sRA = container.querySelector("#arRealmA");
        if (sRA) { sRA.value = String(realmA); sRA.onchange = () => { realmA = Number(sRA.value); initMatch(); renderAll(); }; }
        const sRB = container.querySelector("#arRealmB");
        if (sRB) { sRB.value = String(realmB); sRB.onchange = () => { realmB = Number(sRB.value); initMatch(); renderAll(); }; }

        container.querySelector("#arBtnRand").onclick = () => {
          const i1 = Math.floor(Math.random() * chars.length);
          let i2 = Math.floor(Math.random() * chars.length);
          if (i2 === i1) i2 = (i2 + 1) % chars.length;
          nameA = chars[i1].name; nameB = chars[i2].name;
          stageIdxA = null; stageIdxB = null;
          realmA = inferMaxRealmIdx(chars[i1]); realmB = inferMaxRealmIdx(chars[i2]);
          wepA = ""; wepB = "";
          fieldId = BATTLEFIELDS[Math.floor(Math.random() * BATTLEFIELDS.length)].id;
          initMatch(); renderAll();
        };
        container.querySelectorAll("[data-preset]").forEach((btn) => {
          btn.onclick = () => {
            const p = PRESETS[Number(btn.dataset.preset)];
            if (!p) return;
            nameA = p.a; nameB = p.b; mode = p.mode; fieldId = p.field; wepA = ""; wepB = "";
            stageIdxA = null; stageIdxB = null;
            if (p.fairRealm !== undefined) fairRealm = p.fairRealm;
            realmA = inferMaxRealmIdx(charByName.get(nameA));
            realmB = inferMaxRealmIdx(charByName.get(nameB));
            initMatch(); renderAll();
          };
        });
        container.querySelectorAll(".ar-st-btn").forEach((btn) => {
          btn.onclick = () => {
            const side = btn.dataset.side;
            const sidx = Number(btn.dataset.sidx);
            if (side === "a") stageIdxA = sidx;
            else stageIdxB = sidx;
            const hud = container.querySelector(`.ar-fighter-hud.side-${side}`);
            const frame = hud && hud.querySelector(".ar-portrait-frame");
            const ch = side === "a" ? stateA.char : stateB.char;
            if (frame && ch && ch.portrait_stages && ch.portrait_stages[sidx]) {
              const img = frame.querySelector(".ar-portrait-img");
              if (img) img.src = `${ch.portrait_stages[sidx].url}?v=794`;
            }
            if (hud) {
              hud.querySelectorAll(".ar-st-btn").forEach((b) => b.classList.toggle("active", b === btn));
            }
          };
        });
        container.querySelector("#arBtnStart").onclick = startOrToggle;
        container.querySelector("#arBtnStep").onclick = () => { if (!running) stepTurn(); };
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
