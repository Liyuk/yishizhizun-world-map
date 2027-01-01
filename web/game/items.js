(function () {
  "use strict";
  var _r1FallbackSeed = (Date.now() ^ 0x5f3759df) >>> 0;
  function _rngNext() {
    if (typeof window !== "undefined" && window.EngineCore && window.EngineCore.rng) return window.EngineCore.rng.next();
    _r1FallbackSeed = (Math.imul(_r1FallbackSeed, 1664525) + 1013904223) >>> 0;
    return _r1FallbackSeed / 4294967296;
  }

  var CATALOG = {};
  var BY_CAT = {
    weapon: [],
    armor: [],
    manual: [],
    medicine: [],
    food: [],
    item: [],
    all: []
  };
  var ALIASES = {
    "金创药": "medicine:普通疗伤丹药",
    "干粮": "food:军中干粮",
    "万界通识符": "item:万界通识符"
  };
  var inited = false;

  var WEAPON_SLOTS = {
    short: "weaponShort",
    mid: "weaponMid",
    long: "weaponLong"
  };

  var STAT_LABELS = {
    gengu: "根骨", bili: "臂力", shenfa: "身法", zhenqi: "真气", wuxing: "悟性", dingli: "定力",
    maxHp: "气血上限", maxGuard: "护体上限", outerAtk: "外功", innerAtk: "内功", pierce: "破防",
    dodge: "闪避", speed: "速度", qiRate: "提气", resistSeal: "抗封脉"
  };

  var WEAPON_PROFILES = {
    blade: { range: [1.0, 2.9], stances: ["劈", "撩", "崩"], attrs: { bili: 1, pierce: 2 } },
    sword: { range: [2.2, 5.2], stances: ["刺", "撩", "点"], attrs: { shenfa: 1, speed: 2 } },
    palm: { range: [0.6, 2.1], stances: ["拿", "崩", "点"], attrs: { gengu: 1, dodge: 2 } },
    staff: { range: [1.9, 5.5], stances: ["崩", "劈", "点"], attrs: { gengu: 1, pierce: 2 } },
    axe: { range: [1.2, 3.2], stances: ["劈", "崩", "撩"], attrs: { bili: 1, pierce: 3 } },
    whip: { range: [1.6, 3.8], stances: ["撩", "拿", "点"], attrs: { shenfa: 1, dodge: 2 } },
    spear: { range: [3.3, 7.0], stances: ["刺", "点", "崩"], attrs: { bili: 1, pierce: 3 } },
    bow: { range: [4.4, 9.2], stances: ["点", "刺", "崩"], attrs: { dingli: 1, pierce: 2 } },
    thrown: { range: [2.8, 7.4], stances: ["点", "刺", "撩"], attrs: { shenfa: 1, speed: 3 } },
    qin: { range: [4.4, 8.6], stances: ["音", "点", "崩"], attrs: { zhenqi: 1, qiRate: 2 } }
  };

  function weaponProfile(item) {
    if (/飞刀|袖箭|暗器|梨花针/.test(item.name)) return WEAPON_PROFILES.thrown;
    if (/弓|矢/.test(item.name)) return WEAPON_PROFILES.bow;
    if (/枪|矛/.test(item.name)) return WEAPON_PROFILES.spear;
    if (/斧/.test(item.name)) return WEAPON_PROFILES.axe;
    if (/鞭/.test(item.name)) return WEAPON_PROFILES.whip;
    return WEAPON_PROFILES[item.weaponType] || WEAPON_PROFILES.staff;
  }

  function statBonuses(item) {
    var stats = {};
    Object.keys(STAT_LABELS).forEach(function (key) { stats[key] = 0; });
    var power = tierPower(item.tier);
    var scale = Math.max(1, Math.round(power / 6));
    var lore = textOf(item.raw);
    var effect = item.effect;
    if (WEAPON_SLOTS[item.rangeBand] === item.slot && item.slot) {
      var profile = weaponProfile(item);
      item.range = profile.range.slice();
      item.stanceTypes = profile.stances.slice();
      Object.keys(profile.attrs).forEach(function (key) {
        stats[key] = profile.attrs[key] * scale;
      });
      stats.outerAtk = Math.round(item.atkBonus * item.outerRatio);
      stats.innerAtk = item.atkBonus - stats.outerAtk;
    } else if (item.slot === "armor") {
      stats.gengu = scale + 1;
      stats.maxHp = power + item.defOuter * 2;
      stats.maxGuard = power + item.defInner;
      stats.resistSeal = scale;
    } else if (item.slot === "treasure") {
      stats.zhenqi = scale;
      stats.maxGuard = item.defInner * 2;
      stats.innerAtk = item.atkBonus;
      stats.qiRate = scale;
      stats.resistSeal = scale + item.reflect;
    } else if (item.slot === "accessory") {
      stats.wuxing = scale;
      stats.shenfa = scale;
      stats.qiRate = scale + item.defInner;
    } else if (item.slot === "mask") {
      stats.dingli = scale;
      stats.dodge = scale + item.defInner;
      stats.resistSeal = scale;
    } else if (item.category === "manual") {
      scale = /彼岸|至高|无上/.test(lore) ? 3 : /基础|筑基/.test(lore) ? 1 : 2;
      stats.wuxing = scale;
      if (/身法|神行|遁术/.test(lore)) stats.shenfa = scale;
      else if (/护体|横练|炼体|锻体|金身/.test(lore)) stats.gengu = scale;
      else if (/刀法|拳法|剑法|刚猛/.test(lore)) stats.bili = scale;
      else if (/禅|神魂|心境/.test(lore)) stats.dingli = scale;
      else stats.zhenqi = scale;
    } else {
      // Describe the existing use effect in the stat vocabulary without making it passive.
      stats.maxHp = effect.healOuter;
      stats.maxGuard = effect.healInner;
      stats.qiRate = effect.restoreBreath;
      stats.gengu = effect.ration;
      stats.wuxing = effect.breakthrough;
      stats.pierce = Math.ceil(effect.combatThrow / 4);
      if (/清神|解药|抵御迷乱/.test(lore)) stats.resistSeal = scale;
      if (/天视|天聪|感知/.test(lore)) stats.wuxing = scale;
      if (/传承道具/.test(item.tier)) stats.wuxing = scale;
      if (/阵图|阵盘/.test(item.name)) {
        stats.innerAtk = power;
        stats.maxGuard = power;
      }
      if (item.tier === "脚力") stats.speed = item.name === "马匹" ? 4 : 2;
      if (/渡世宝筏/.test(item.name)) stats.maxGuard = power * 2;
    }
    return stats;
  }

  function formatStats(item) {
    var stats = item && item.stats;
    if (!stats) return [];
    return Object.keys(STAT_LABELS).filter(function (key) {
      return stats[key];
    }).map(function (key) {
      return { key: key, label: STAT_LABELS[key], value: stats[key] };
    });
  }

  function arsenal() {
    return (window.CODEX_DATA && window.CODEX_DATA.arsenal) || {};
  }

  function textOf(obj) {
    if (!obj) return "";
    return [obj.name, obj.tier, obj.title, obj.kind, obj.traits, obj.desc, obj.school, obj.origin]
      .filter(Boolean)
      .join(" ");
  }

  function has(re, s) {
    return re.test(String(s || ""));
  }

  function clamp(n, a, b) {
    n = Number(n) || 0;
    return Math.max(a, Math.min(b, n));
  }

  function cnDigit(ch) {
    return {
      零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4,
      五: 5, 六: 6, 七: 7, 八: 8, 九: 9
    }[ch];
  }

  function parseCnNumber(token) {
    token = String(token || "").trim();
    if (!token) return 0;
    if (/^\d+(?:\.\d+)?$/.test(token)) return parseFloat(token);
    if (token === "十") return 10;
    if (token === "百") return 100;
    if (token === "千") return 1000;
    if (token === "万") return 10000;
    var n = 0;
    var rest = token;
    var wan = rest.indexOf("万");
    if (wan >= 0) {
      var left = rest.slice(0, wan) || "一";
      n += parseCnNumber(left) * 10000;
      rest = rest.slice(wan + 1);
    }
    var qian = rest.indexOf("千");
    if (qian >= 0) {
      n += (parseCnNumber(rest.slice(0, qian) || "一") || 1) * 1000;
      rest = rest.slice(qian + 1);
    }
    var bai = rest.indexOf("百");
    if (bai >= 0) {
      n += (parseCnNumber(rest.slice(0, bai) || "一") || 1) * 100;
      rest = rest.slice(bai + 1);
    }
    var shi = rest.indexOf("十");
    if (shi >= 0) {
      n += (parseCnNumber(rest.slice(0, shi) || "一") || 1) * 10;
      rest = rest.slice(shi + 1);
    }
    if (rest) {
      var d = cnDigit(rest.charAt(0));
      if (d != null) n += d;
    }
    return n;
  }

  function fuzzyUnit(word) {
    word = String(word || "");
    if (word === "几") return 3;
    if (word === "数") return 3;
    if (word.indexOf("数十") === 0 || word === "数十") return 30;
    if (word.indexOf("数百") === 0 || word === "数百") return 300;
    if (word.indexOf("数千") === 0 || word === "数千") return 3000;
    if (word.indexOf("数万") === 0 || word === "数万") return 30000;
    if (word.indexOf("几十") === 0) return 30;
    if (word.indexOf("几百") === 0) return 300;
    if (word.indexOf("几千") === 0) return 3000;
    if (word.indexOf("几万") === 0) return 30000;
    if (word === "十余" || word === "十来") return 12;
    return 0;
  }

  function collectAmounts(priceStr, unitRe, allowLoose) {
    var s = String(priceStr || "").replace(/,/g, "").replace(/，/g, "");
    if (!s) return [];
    var amounts = [];
    var re = new RegExp(
      "((?:数十|数百|数千|数万|几十|几百|几千|几万|十余|十来|数|几)|(?:\\d+(?:\\.\\d+)?)|(?:[零〇一二两三四五六七八九十百千万]+))" +
        "\\s*(万)?\\s*" + unitRe,
      "g"
    );
    var m;
    while ((m = re.exec(s))) {
      var raw = m[1];
      var n = fuzzyUnit(raw) || parseCnNumber(raw);
      if (m[2]) n *= 10000;
      if (n > 0) amounts.push(n);
    }
    if (!amounts.length && allowLoose) {
      var loose = /(\d+(?:\.\d+)?)\s*(万)?/g;
      while ((m = loose.exec(s))) {
        var v = parseFloat(m[1]);
        if (m[2]) v *= 10000;
        if (v > 0) amounts.push(v);
      }
    }
    return amounts;
  }

  function collectBareAmounts(priceStr) {
    var s = String(priceStr || "").replace(/,/g, "").replace(/，/g, "");
    if (!s) return [];
    var amounts = [];
    var re = /((?:数十|数百|数千|数万|几十|几百|几千|几万|十余|十来|数|几)|(?:\d+(?:\.\d+)?)|(?:[零〇一二两三四五六七八九十百千万]+))\s*(万)?/g;
    var m;
    while ((m = re.exec(s))) {
      var raw = m[1];
      if (raw === "两" || raw === "万") continue;
      var n = fuzzyUnit(raw) || parseCnNumber(raw);
      if (m[2] || /万$/.test(raw)) {
        if (!/万$/.test(raw)) n *= 10000;
      }
      if (n > 0) amounts.push(n);
    }
    return amounts;
  }

  function parsePriceMerit(priceStr) {
    var s = String(priceStr || "");
    if (!s) return 0;
    if (!/善功/.test(s)) return 0;
    var meritPart = s;
    var slash = s.split("/");
    var parts = [];
    for (var i = 0; i < slash.length; i++) {
      if (/善功/.test(slash[i])) parts.push(slash[i]);
    }
    if (parts.length) meritPart = parts.join(" / ");
    var amounts = collectBareAmounts(meritPart);
    if (!amounts.length) amounts = collectAmounts(meritPart, "善功", true);
    if (!amounts.length) return 0;
    return Math.round(Math.min.apply(null, amounts));
  }

  function parsePriceSilver(priceStr) {
    var s = String(priceStr || "");
    if (!s) return 0;
    var silver = 0;
    var liang = collectAmounts(s, "(?:两|银子|白银)", false);
    if (liang.length) silver = Math.min.apply(null, liang);
    var qian = collectAmounts(s, "钱(?:银子)?", false);
    if (qian.length) {
      var q = Math.min.apply(null, qian) / 10;
      silver = silver ? Math.min(silver, q) : q;
    }
    var wen = collectAmounts(s, "文(?:铜钱)?", false);
    if (wen.length) {
      var w = Math.min.apply(null, wen) / 1000;
      silver = silver ? Math.min(silver, w) : w;
    }
    if (!silver && /数文|几文/.test(s)) silver = 0.003;
    if (!silver && /数钱|几钱/.test(s)) silver = 0.3;
    if (!silver && /数两|几两/.test(s)) silver = 3;
    if (!silver && /数十两/.test(s)) silver = 30;
    if (!silver && /数百两/.test(s)) silver = 300;
    return Math.round(silver * 1000) / 1000;
  }

  function tierPower(tier) {
    var t = String(tier || "");
    if (/彼岸|造化至宝/.test(t)) return 36;
    if (/绝世|天仙/.test(t)) return 24;
    if (/极品宝兵/.test(t)) return 16;
    if (/上品宝兵|宝兵/.test(t)) return 12;
    if (/利器/.test(t)) return 6;
    if (/凡品/.test(t)) return 3;
    if (/法衣|法器/.test(t)) return 8;
    return 8;
  }

  function classifyWeapon(raw) {
    var name = raw.name || "";
    var blob = textOf(raw);
    var slot = null;
    var weaponType = null;
    var rangeBand = "mid";
    var outerRatio = 0.55;
    var atkBonus = 0;
    var defOuter = 0;
    var defInner = 0;
    var reflect = 0;
    var power = tierPower(raw.tier);

    if (has(/道袍|僧衣|软甲|法衣/, blob) || has(/法衣/, raw.tier)) {
      slot = "armor";
      defOuter = Math.round(power * 0.7) + 4;
      outerRatio = 0.35;
    } else if (has(/面具|易容/, blob)) {
      slot = "mask";
      defInner = 2;
      outerRatio = 0.25;
    } else if (has(/储物袋|香囊|储物法器/, blob)) {
      slot = "accessory";
      defInner = 1;
      outerRatio = 0.2;
    } else if (has(/念珠|铜钟|古钟|玉佩|舍利|宝塔|古灯|青灯|镜|定海珠|幡|印|阵图|山河|杏黄旗|太极图|金斗|洛书|河图|封神榜|宝筏|生死轮|阎罗帖|如意|庆云|五指山|诸果|骸骨|菩提|通识符|轮回盘|轮回符|生死簿|判官笔|混元/, name) ||
      has(/法宝|至宝|奇物|法器/, raw.tier)) {
      slot = "treasure";
      defInner = Math.round(power * 0.45) + 2;
      reflect = Math.round(power * 0.2);
      atkBonus = Math.round(power * 0.25);
      outerRatio = 0.28;
      rangeBand = "mid";
    } else if (has(/琴/, name)) {
      slot = "weaponLong";
      weaponType = "qin";
      rangeBand = "long";
      outerRatio = 0.28;
      atkBonus = power;
    } else if (has(/弓|矢|枪|矛|飞刀|袖箭|梨花针|暗器/, name)) {
      slot = "weaponLong";
      weaponType = has(/刀/, name) ? "blade" : "staff";
      rangeBand = "long";
      outerRatio = has(/针|箭|暗器/, name) ? 0.62 : 0.7;
      atkBonus = power;
    } else if (has(/刀/, name)) {
      slot = "weaponShort";
      weaponType = "blade";
      rangeBand = "short";
      outerRatio = 0.78;
      atkBonus = power + 1;
    } else if (has(/剑/, name)) {
      slot = "weaponMid";
      weaponType = "sword";
      rangeBand = "mid";
      outerRatio = 0.58;
      atkBonus = power;
    } else if (has(/棍|棒|杖|杵|斧|鞭|尺|爪|掌/, name)) {
      weaponType = has(/爪|掌/, name) ? "palm" : "staff";
      rangeBand = has(/鞭|斧|爪|掌/, name) ? "short" : "mid";
      slot = rangeBand === "short" ? "weaponShort" : "weaponMid";
      outerRatio = weaponType === "palm" ? 0.48 : 0.72;
      atkBonus = power;
    } else {
      slot = "treasure";
      defInner = Math.round(power * 0.35) + 1;
      reflect = Math.round(power * 0.15);
      atkBonus = Math.round(power * 0.2);
      outerRatio = 0.32;
    }

    return {
      slot: slot,
      weaponType: weaponType,
      rangeBand: rangeBand,
      outerRatio: clamp(outerRatio, 0.2, 0.9),
      atkBonus: atkBonus,
      defOuter: defOuter,
      defInner: defInner,
      reflect: reflect
    };
  }

  function classifyLooseGear(raw) {
    var blob = textOf(raw);
    var name = raw.name || "";
    if (has(/道袍|僧衣|软甲|法衣/, blob)) {
      return { slot: "armor", defOuter: 8, defInner: 2, reflect: 0, atkBonus: 0, weaponType: null, rangeBand: null, outerRatio: 0.3 };
    }
    if (has(/面具|易容/, blob)) {
      return { slot: "mask", defOuter: 0, defInner: 3, reflect: 0, atkBonus: 0, weaponType: null, rangeBand: null, outerRatio: 0.22 };
    }
    if (has(/储物袋|香囊|储物法器/, blob)) {
      return { slot: "accessory", defOuter: 0, defInner: 1, reflect: 0, atkBonus: 0, weaponType: null, rangeBand: null, outerRatio: 0.2 };
    }
    if (has(/念珠|铜钟|古钟|玉佩|舍利|宝塔|古灯|青灯/, blob)) {
      return { slot: "treasure", defOuter: 1, defInner: 6, reflect: 3, atkBonus: 2, weaponType: null, rangeBand: "mid", outerRatio: 0.28 };
    }
    if (has(/琴/, name)) {
      return { slot: "weaponLong", defOuter: 0, defInner: 0, reflect: 0, atkBonus: 10, weaponType: "qin", rangeBand: "long", outerRatio: 0.28 };
    }
    if (has(/剑/, name)) {
      return { slot: "weaponMid", defOuter: 0, defInner: 0, reflect: 0, atkBonus: 10, weaponType: "sword", rangeBand: "mid", outerRatio: 0.58 };
    }
    if (has(/刀/, name)) {
      return { slot: "weaponShort", defOuter: 0, defInner: 0, reflect: 0, atkBonus: 10, weaponType: "blade", rangeBand: "short", outerRatio: 0.76 };
    }
    if (has(/梨花针|袖箭|暗器/, blob)) {
      return { slot: "weaponLong", defOuter: 0, defInner: 0, reflect: 0, atkBonus: 8, weaponType: "staff", rangeBand: "long", outerRatio: 0.64 };
    }
    return null;
  }

  function medicineEffect(raw) {
    var blob = textOf(raw);
    var name = raw.name || "";
    var effect = {
      healOuter: 0,
      healInner: 0,
      healPart: 0,
      restoreBreath: 0,
      silverValue: parsePriceSilver(raw.price),
      meritCost: parsePriceMerit(raw.price)
    };
    if (has(/疗伤|金创|伤后/, blob) || name === "普通疗伤丹药" || name === "疗伤丹药" || name === "蜡封丹药" || name === "红彤彤的丹药") {
      effect.healOuter = name === "疗伤丹药" ? 36 : 22;
      effect.healPart = name === "疗伤丹药" ? 2 : 1;
    }
    if (has(/补气|灵芝|回元|宝液|蟠桃|灵果/, blob)) {
      effect.healInner = Math.max(effect.healInner, has(/蟠桃|宝液/, blob) ? 28 : 18);
      effect.restoreBreath = Math.max(effect.restoreBreath, 12);
    }
    if (has(/天聪|天视|感知/, blob)) {
      effect.restoreBreath = Math.max(effect.restoreBreath, 8);
      effect.healInner = Math.max(effect.healInner, 6);
    }
    if (has(/内景|玉虚金丹|灌体|延寿|资质|太乙分神/, blob)) effect.healInner = 16;
    if (has(/解药|毒|夺心|悲酥/, blob)) {
      effect.detox = 1;
      effect.healInner = Math.max(effect.healInner, 10);
    }
    if (!effect.healOuter && !effect.healInner && !effect.restoreBreath) effect.healOuter = 8;
    Object.assign(effect, raw.recovery);
    return effect;
  }

  function foodEffect(raw) {
    var blob = textOf(raw);
    var name = raw.name || "";
    var effect = {
      healOuter: 4,
      healInner: 0,
      healPart: 0,
      restoreBreath: 2,
      ration: 1,
      breakthrough: 0,
      combatThrow: 0,
      silverValue: parsePriceSilver(raw.price) || 0.05,
      meritCost: parsePriceMerit(raw.price)
    };
    if (has(/干粮|馒头|馕|烧饼|包子|点心|桂花糕/, blob) || name === "军中干粮") {
      effect.healOuter = 6;
      effect.ration = 1;
    }
    if (has(/酒/, blob)) {
      effect.healOuter = 2;
      effect.restoreBreath = 6;
      effect.ration = 0;
    }
    if (has(/茶/, blob)) {
      effect.healInner = 4;
      effect.restoreBreath = 5;
      effect.ration = 0;
    }
    if (has(/仙果|月宫/, blob)) {
      effect.healOuter = 14;
      effect.healInner = 10;
      effect.ration = 1;
    }
    if (has(/稀粥/, blob)) {
      effect.healOuter = 10;
      effect.healPart = 1;
    }
    return effect;
  }

  function itemEffect(raw, gear) {
    var blob = textOf(raw);
    var effect = {
      healOuter: 0,
      healInner: 0,
      healPart: 0,
      restoreBreath: 0,
      ration: 0,
      breakthrough: 0,
      combatThrow: 0,
      silverValue: parsePriceSilver(raw.price),
      meritCost: parsePriceMerit(raw.price)
    };
    if (has(/清神|通识符/, blob)) effect.restoreBreath = 6;
    if (has(/梨花针|袖箭|暗器/, blob)) effect.combatThrow = 18;
    if (has(/银票/, blob)) effect.silverValue = Math.max(effect.silverValue, 50);
    if (gear && gear.slot) {
      effect.combatThrow = effect.combatThrow;
    }
    return effect;
  }

  function makeId(kind, raw) {
    if (raw && raw.id) return raw.id;
    return kind + ":" + (raw && raw.name ? raw.name : "unknown");
  }

  function categoryOfSlot(slot, fallback) {
    if (slot === "armor" || slot === "treasure" || slot === "accessory" || slot === "mask") return "armor";
    if (slot === "weaponShort" || slot === "weaponMid" || slot === "weaponLong") return "weapon";
    return fallback;
  }

  function pushItem(item) {
    if (isOriginal(item.raw)) Object.assign(item, { isOriginal: true, source: "original" });
    item.stats = item.category === "medicine" ? {} : statBonuses(item);
    CATALOG[item.id] = item;
    BY_CAT.all.push(item);
    if (BY_CAT[item.category]) BY_CAT[item.category].push(item);
    if (item.category === "weapon" || item.category === "armor") {
      /* already filed */
    } else if (item.slot && (item.slot.indexOf("weapon") === 0)) {
      BY_CAT.weapon.push(item);
    } else if (item.slot === "armor" || item.slot === "treasure" || item.slot === "accessory" || item.slot === "mask") {
      if (item.category !== "armor") BY_CAT.armor.push(item);
    }
  }

  function normalizeWeapon(raw) {
    var gear = classifyWeapon(raw);
    var category = categoryOfSlot(gear.slot, "weapon");
    return {
      id: makeId("weapon", raw),
      name: raw.name,
      category: category,
      sourceCategory: "weapon",
      slot: gear.slot,
      weaponType: gear.weaponType,
      rangeBand: gear.rangeBand,
      outerRatio: gear.outerRatio,
      atkBonus: gear.atkBonus,
      defOuter: gear.defOuter,
      defInner: gear.defInner,
      reflect: gear.reflect,
      tier: raw.tier || "",
      desc: raw.traits || raw.title || "",
      price: raw.price || "",
      priceMerit: parsePriceMerit(raw.price),
      priceSilver: parsePriceSilver(raw.price),
      poiName: raw.poi_name || "",
      effect: {
        healOuter: 0, healInner: 0, healPart: 0, restoreBreath: 0, ration: 0,
        breakthrough: 0, combatThrow: has(/针|箭|暗器|飞刀/, raw.name) ? 14 : 0,
        silverValue: parsePriceSilver(raw.price), meritCost: parsePriceMerit(raw.price)
      },
      raw: raw
    };
  }

  function normalizeManual(raw) {
    return {
      id: makeId("manual", raw),
      name: raw.name,
      category: "manual",
      sourceCategory: "manual",
      slot: null,
      weaponType: null,
      rangeBand: null,
      outerRatio: 0.4,
      atkBonus: 0,
      defOuter: 0,
      defInner: 0,
      reflect: 0,
      tier: raw.tier || "",
      school: raw.school || "",
      techniqueKind: raw.techniqueKind,
      bodyPart: raw.bodyPart,
      desc: raw.desc || "",
      price: raw.price || "",
      priceMerit: parsePriceMerit(raw.price),
      priceSilver: parsePriceSilver(raw.price),
      poiName: raw.poi_name || "",
      effect: {
        healOuter: 0, healInner: 0, healPart: 0, restoreBreath: 0, ration: 0,
        breakthrough: 0, combatThrow: 0,
        silverValue: parsePriceSilver(raw.price), meritCost: parsePriceMerit(raw.price)
      },
      raw: raw
    };
  }

  function recoveryDescription(effect) {
    return [
      effect.healOuter && "恢复外伤 " + effect.healOuter,
      effect.healInner && "恢复内伤 " + effect.healInner,
      effect.healPart && "减轻部位伤势 " + effect.healPart,
      effect.restoreBreath && "恢复真气 " + effect.restoreBreath,
      effect.detox && "解毒清脉"
    ].filter(Boolean).join(" · ");
  }

  function isOriginal(item) {
    return item?.isOriginal === true || item?.source === "original";
  }

  function originalBadge(item) {
    return (isOriginal(item) || isOriginal(item?.raw)) ? '<span class="orig-badge">同人原创</span>' : "";
  }

  function normalizeMedicine(raw) {
    var effect = medicineEffect(raw);
    return {
      id: makeId("medicine", raw),
      name: raw.name,
      category: "medicine",
      sourceCategory: "medicine",
      slot: null,
      weaponType: null,
      rangeBand: null,
      outerRatio: 0.2,
      atkBonus: 0,
      defOuter: 0,
      defInner: 0,
      reflect: 0,
      tier: raw.kind || "丹药",
      desc: recoveryDescription(effect),
      price: raw.price || "",
      priceMerit: effect.meritCost,
      priceSilver: effect.silverValue,
      poiName: "",
      effect: effect,
      raw: { ...raw, desc: recoveryDescription(effect) }
    };
  }

  function normalizeFood(raw) {
    var effect = foodEffect(raw);
    return {
      id: makeId("food", raw),
      name: raw.name,
      category: "food",
      sourceCategory: "food",
      slot: null,
      weaponType: null,
      rangeBand: null,
      outerRatio: 0.2,
      atkBonus: 0,
      defOuter: 0,
      defInner: 0,
      reflect: 0,
      tier: raw.kind || "饮食",
      desc: raw.origin || "",
      price: raw.price || "",
      priceMerit: effect.meritCost,
      priceSilver: effect.silverValue,
      poiName: "",
      effect: effect,
      raw: raw
    };
  }

  function normalizeItem(raw) {
    var gear = classifyLooseGear(raw);
    var effect = itemEffect(raw, gear);
    var category = gear ? categoryOfSlot(gear.slot, "item") : "item";
    if (gear && (gear.slot === "weaponShort" || gear.slot === "weaponMid" || gear.slot === "weaponLong") && effect.combatThrow) {
      category = "item";
    }
    return {
      id: makeId("item", raw),
      name: raw.name,
      category: category === "weapon" || category === "armor" ? category : "item",
      sourceCategory: "item",
      slot: gear ? gear.slot : null,
      weaponType: gear ? gear.weaponType : null,
      rangeBand: gear ? gear.rangeBand : null,
      outerRatio: gear ? gear.outerRatio : 0.2,
      atkBonus: gear ? gear.atkBonus : 0,
      defOuter: gear ? gear.defOuter : 0,
      defInner: gear ? gear.defInner : 0,
      reflect: gear ? gear.reflect : 0,
      tier: raw.kind || "道具",
      desc: raw.desc || "",
      price: raw.price || "",
      priceMerit: effect.meritCost,
      priceSilver: effect.silverValue,
      poiName: "",
      effect: effect,
      raw: raw
    };
  }

  const ORIGINAL_MANUALS = [
    ["reed_blade", "折芦刀法", "cuipo", "hand", "少林寺", "基础刀法，以反腕斩压制对手兵刃。"],
    ["eave_sword", "穿檐剑诀", "cuipo", "chest", "洗剑阁", "收肩藏锋，一剑取中线。"],
    ["courtyard_staff", "扫庭棍法", "cuipo", "foot", "少林寺", "贴地横扫，逼对手移步露隙。"],
    ["stone_palm", "推石掌", "cuipo", "belly", "真武派", "沉胯推掌，劲透中腹。"],
    ["bridge_step", "过桥步", "qingling", "foot", "洗剑阁", "窄步换重，退身时仍能守住中线。"],
    ["pine_guard", "抱松架", "huti", "chest", "少林寺", "合肘护胸，受力时以腰背卸劲。"],
    ["ridge_step", "绕峰身法", "qingling", "foot", "玉虚宫", "斜身走弧，避开正面的追击。"],
    ["lantern_breath", "守灯吐纳", "tiaoxi", "belly", "玉虚宫", "细匀吐纳，战中借片刻缓势回气。"],
    ["river_guard", "抱潮劲", "huti", "hand", "真武派", "双臂交错引劲，稳住握兵的手臂。"]
  ];

  const ORIGINAL_WEAPONS = [
    ["wood_staff", "榆木练棍", "凡品", "便于收势的齐眉棍。"],
    ["river_blade", "渡川短刀", "凡品", "刀背厚实，便于近身招架。"],
    ["reed_sword", "青芦剑", "利器", "剑脊窄直，适合刺击。"],
    ["bell_staff", "镇钟棍", "宝兵", "裹铜棍首，横扫时易压住对方兵刃。"],
    ["tide_sword", "横潮剑", "宝兵", "剑锋修长，擅取身前空隙。"],
    ["cotton_robe", "夹棉僧衣", "凡品", "厚棉衬里，能缓冲钝击。"],
    ["reed_armor", "织藤软甲", "利器", "藤条交织，兼顾防护和活动。"],
    ["water_charm", "避水秘宝", "法器", "东海商旅随身携带的护身秘宝。"]
  ];

  const ORIGINAL_MEDICINES = [
    ["bruise", "石苓伤药", 8, { healOuter: 24, healPart: 1 }],
    ["qi", "松露回气丸", 12, { healOuter: 0, restoreBreath: 24 }],
    ["inner", "竹露养息丹", 14, { healOuter: 0, healInner: 28 }],
    ["detox", "清脉解毒散", 16, { healOuter: 0, detox: 1 }]
  ];

  function addOriginals() {
    const source = { isOriginal: true, source: "original" };
    ORIGINAL_MANUALS.forEach(([key, name, techniqueKind, bodyPart, school, desc]) => {
      pushItem(normalizeManual({ ...source, id: "orig_tech_" + key, name, techniqueKind,
        bodyPart, school, desc, tier: "筑基功法" }));
    });
    ORIGINAL_WEAPONS.forEach(([key, name, tier, traits]) => {
      pushItem(normalizeWeapon({ ...source, id: "orig_" + key, name, tier, traits }));
    });
    ORIGINAL_MEDICINES.forEach(([key, name, price, recovery]) => {
      pushItem(normalizeMedicine({ ...source, id: "orig_med_" + key, name, kind: "伤药",
        price: price + "两", recovery }));
    });
    [
      ["camel", "骆驼", "瀚海商队驯养的脚力。"],
      ["waterskin", "水囊", "皮制水囊，可盛沙漠路上的饮水。"],
      ["ferry_ticket", "船票", "东海渡口签发的渡船凭票。"]
    ].forEach(([key, name, desc]) => {
      pushItem(normalizeItem({ ...source, id: "orig_" + key, name, desc, kind: "行旅用品" }));
    });
  }

  function resetCatalog() {
    CATALOG = {};
    BY_CAT = { weapon: [], armor: [], manual: [], medicine: [], food: [], item: [], all: [] };
  }

  function init() {
    resetCatalog();
    var data = arsenal();
    (data.weapons || []).forEach(function (raw) { pushItem(normalizeWeapon(raw)); });
    (data.manuals || []).forEach(function (raw) { pushItem(normalizeManual(raw)); });
    (data.medicines || []).forEach(function (raw) { pushItem(normalizeMedicine(raw)); });
    (data.foods || []).forEach(function (raw) { pushItem(normalizeFood(raw)); });
    (data.items || []).forEach(function (raw) { pushItem(normalizeItem(raw)); });
    addOriginals();
    inited = true;
    return BY_CAT.all.length;
  }

  function ensure() {
    if (!inited) init();
  }

  function resolveId(id) {
    if (!id) return "";
    var strId = String(id);
    var hashIdx = strId.indexOf("#");
    if (hashIdx > 0) {
      var baseResolved = resolveId(strId.slice(0, hashIdx));
      return baseResolved + strId.slice(hashIdx);
    }
    if (ALIASES[id]) return ALIASES[id];
    if (CATALOG[id]) return id;
    ensure();
    if (CATALOG[id]) return id;
    if (ALIASES[id]) return ALIASES[id];
    var keys = Object.keys(ALIASES);
    for (var i = 0; i < keys.length; i++) {
      if (id === keys[i] || id === "medicine:" + keys[i] || id === "food:" + keys[i] || id === "item:" + keys[i]) {
        return ALIASES[keys[i]];
      }
    }
    return id;
  }

  function hydrateAffixedItem(fullId, base) {
    if (!base) return null;
    var affixData = typeof window !== "undefined" && window.GameState && window.GameState.getItemAffixData
      ? window.GameState.getItemAffixData(fullId) : null;
    if (!affixData || !Array.isArray(affixData.affixes) || !affixData.affixes.length) {
      return fullId === base.id ? base : Object.assign({}, base, { id: fullId, baseId: base.id });
    }
    var mergedStats = Object.assign({}, base.stats || {});
    affixData.affixes.forEach(function (af) {
      if (af.kind === "flat" && af.stat && typeof af.value === "number") {
        mergedStats[af.stat] = (Number(mergedStats[af.stat]) || 0) + af.value;
      }
    });
    return Object.assign({}, base, {
      id: fullId,
      baseId: base.id,
      stats: mergedStats,
      affixData: affixData,
      affixes: affixData.affixes,
      highestAffixTier: affixData.highestTier || "fan"
    });
  }

  function getItem(id) {
    ensure();
    var resolved = resolveId(id);
    var strId = String(resolved || id || "");
    var hashIdx = strId.indexOf("#");
    var baseKey = hashIdx > 0 ? strId.slice(0, hashIdx) : strId;
    var base = CATALOG[baseKey] || CATALOG[resolved] || CATALOG[id] || null;
    return hydrateAffixedItem(strId || (base && base.id), base);
  }

  function rollEquipmentInstance(baseId, opts) {
    ensure();
    var base = getItem(String(baseId || "").split("#")[0]);
    if (!base || !window.GameTalents || !window.GameTalents.rollItemAffixes) return null;
    var affixData = window.GameTalents.rollItemAffixes(base, opts);
    var randTag = _rngNext().toString(36).slice(2, 7);
    var instId = base.id + "#af_" + randTag;
    if (window.GameState && window.GameState.setItemAffixData) {
      window.GameState.setItemAffixData(instId, affixData);
    }
    return { id: instId, baseId: base.id, affixData: affixData, item: getItem(instId) };
  }

  function listByCategory(cat) {
    ensure();
    cat = cat || "all";
    if (cat === "all") return BY_CAT.all.slice();
    return (BY_CAT[cat] || []).slice();
  }

  function findWeaponId(pred) {
    ensure();
    var list = (arsenal().weapons || []);
    for (var i = 0; i < list.length; i++) {
      if (pred(list[i])) return list[i].id;
    }
    return null;
  }

  function starterWeapon(origin, weaponChoice) {
    var choice = String(weaponChoice || "刀");
    if (origin === "shaolin") {
      if (choice === "棍") return findWeaponId(function (w) { return w.id === "wp_ex_074" || w.name === "少林棍棒"; }) || "wp_ex_074";
      if (choice === "剑") return findWeaponId(function (w) { return w.id === "wp_ex_068"; }) || "wp_ex_068";
      return findWeaponId(function (w) { return w.id === "wp_ex_061" || /少林戒刀/.test(w.name); }) || "wp_ex_061";
    }
    if (choice === "剑" || origin === "clan") {
      return findWeaponId(function (w) { return w.id === "wp_ex_068" || w.name === "江湖制式长剑"; }) || "wp_ex_068";
    }
    if (choice === "棍") {
      return findWeaponId(function (w) { return w.id === "wp_ex_074"; }) || "wp_ex_074";
    }
    return findWeaponId(function (w) { return w.id === "wp_ex_069" || w.name === "江湖制式长刀"; }) || "wp_ex_069";
  }

  function emptyEquipment() {
    return {
      weaponShort: null,
      weaponMid: null,
      weaponLong: null,
      armor: null,
      treasure: null,
      accessory: null,
      mask: null
    };
  }

  function getStarterKit(origin, weaponChoice) {
    ensure();
    origin = origin || "shaolin";
    weaponChoice = weaponChoice || (origin === "clan" ? "剑" : origin === "wanderer" ? "剑" : "刀");
    var silver = 120;
    if (origin === "clan") silver = 180;
    if (origin === "wanderer") silver = 90;
    if (origin === "canon") silver = 140;
    var weaponId = starterWeapon(origin, weaponChoice);
    var weapon = getItem(weaponId);
    var equipment = emptyEquipment();
    if (weapon && weapon.slot && equipment.hasOwnProperty(weapon.slot)) {
      equipment[weapon.slot] = weapon.id;
    } else if (weapon) {
      equipment.weaponMid = weapon.id;
    }
    var items = [
      { id: "food:军中干粮", qty: 3 },
      { id: "medicine:普通疗伤丹药", qty: 2 },
      { id: "item:万界通识符", qty: 1 }
    ];
    if (weaponId) items.push({ id: weaponId, qty: 1 });
    if (origin === "shaolin") items.push({ id: "food:少林斋饭", qty: 1 });
    if (origin === "clan") items.push({ id: "item:银票", qty: 1 });
    return { silver: silver, items: items, equipment: equipment };
  }

  function getEquipStats(equipment) {
    ensure();
    equipment = equipment || {};
    var stats = { atkBonus: 0, defOuter: 0, defInner: 0, reflect: 0, rangeBonus: 0 };
    Object.keys(equipment).forEach(function (slot) {
      var item = getItem(equipment[slot]);
      if (!item) return;
      stats.atkBonus += Number(item.atkBonus) || 0;
      stats.defOuter += Number(item.defOuter) || 0;
      stats.defInner += Number(item.defInner) || 0;
      stats.reflect += Number(item.reflect) || 0;
      if (item.rangeBand === "long") stats.rangeBonus += 1;
      else if (item.rangeBand === "mid") stats.rangeBonus += 0;
    });
    return stats;
  }

  function slotForItem(item) {
    if (!item) return null;
    if (item.slot) return item.slot;
    if (item.rangeBand && WEAPON_SLOTS[item.rangeBand]) return WEAPON_SLOTS[item.rangeBand];
    return null;
  }

  init();

  window.GameItems = {
    init: init,
    getItem: getItem,
    listByCategory: listByCategory,
    getStarterKit: getStarterKit,
    getEquipStats: getEquipStats,
    formatStats: formatStats,
    parsePriceMerit: parsePriceMerit,
    parsePriceSilver: parsePriceSilver,
    slotForItem: slotForItem,
    resolveId: resolveId,
    originalBadge: originalBadge,
    bodyBonusPractice: 50,
    emptyEquipment: emptyEquipment,
    rollEquipmentInstance: rollEquipmentInstance
  };
})();
