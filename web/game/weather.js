(function () {
  "use strict";
  var _r1FallbackSeed = (Date.now() ^ 0x5f3759df) >>> 0;
  function _rngNext() {
    if (typeof window !== "undefined" && window.EngineCore && window.EngineCore.rng) return window.EngineCore.rng.next();
    _r1FallbackSeed = (Math.imul(_r1FallbackSeed, 1664525) + 1013904223) >>> 0;
    return _r1FallbackSeed / 4294967296;
  }

  var DEFAULT_CONFIG = {"version":1,"seasons":{"spring":{"label":"春","months":[1,2,3]},"summer":{"label":"夏","months":[4,5,6]},"autumn":{"label":"秋","months":[7,8,9]},"winter":{"label":"冬","months":[10,11,12]}},"weathers":{"clear":{"id":"clear","name":"晴朗","short":"晴","tone":"jade","icon":"clear","severity":"calm","duration":[8,14],"particle":"none","desc":"天清气朗，视野通透，行路与交锋皆循常理。","travel":{"timeMul":1,"rationMul":1,"encounterDelta":0,"hazardous":false},"combat":{"moveSpeedMul":1,"hitMul":1,"evadeMul":1,"qiRateMul":1,"rangedHitMul":1,"shortHitMul":1,"elements":{}},"transitions":{"clear":0.45,"overcast":0.35,"rain":0.1,"fog":0.1}},"overcast":{"id":"overcast","name":"阴云","short":"阴","tone":"ink","icon":"overcast","severity":"calm","duration":[6,12],"particle":"none","desc":"云层沉压，气压微凝，暗招与魔门/佛门沉势略占机锋。","travel":{"timeMul":1,"rationMul":1,"encounterDelta":0.05,"hazardous":false},"combat":{"moveSpeedMul":1,"hitMul":1,"evadeMul":1,"qiRateMul":0.97,"rangedHitMul":1,"shortHitMul":1,"elements":{"demon":1.06,"buddhist":1.05}},"transitions":{"clear":0.3,"overcast":0.25,"rain":0.25,"fog":0.1,"storm":0.1}},"rain":{"id":"rain","name":"细雨","short":"雨","tone":"azure","icon":"rain","severity":"mild","duration":[5,10],"particle":"rain","desc":"烟雨蒙蒙，路滑微湿；水寒与雷法得势，火系略受压制。","travel":{"timeMul":1.12,"rationMul":1.05,"encounterDelta":-0.05,"hazardous":false},"combat":{"moveSpeedMul":0.95,"hitMul":1,"evadeMul":1,"qiRateMul":1,"rangedHitMul":0.97,"shortHitMul":1,"elements":{"water":1.08,"ice":1.06,"thunder":1.06,"fire":0.92}},"transitions":{"overcast":0.4,"clear":0.25,"rain":0.15,"storm":0.15,"fog":0.05}},"storm":{"id":"storm","name":"暴雨雷霆","short":"雷雨","tone":"crimson","icon":"storm","severity":"harsh","duration":[3,6],"particle":"storm","desc":"倾盆骤雨夹电闪雷鸣，山道泥泞难行；雷水功法大涨，火系与长兵受阻。","travel":{"timeMul":1.3,"rationMul":1.15,"encounterDelta":-0.1,"hazardous":true,"hazardNote":"暴雨冲道、路滑难行，可先候天色转缓，或冒雨强行。"},"combat":{"moveSpeedMul":0.9,"hitMul":0.97,"evadeMul":1,"qiRateMul":0.95,"rangedHitMul":0.92,"shortHitMul":1,"elements":{"thunder":1.12,"water":1.1,"fire":0.88}},"transitions":{"rain":0.45,"overcast":0.35,"clear":0.15,"fog":0.05}},"fog":{"id":"fog","name":"大雾","short":"雾","tone":"ink","icon":"fog","severity":"mild","duration":[5,10],"particle":"fog","desc":"白雾锁径，三丈之外难辨虚实；身法闪避与近身短打占优，长兵远程失准。","travel":{"timeMul":1.15,"rationMul":1.05,"encounterDelta":0.12,"hazardous":false},"combat":{"moveSpeedMul":0.98,"hitMul":1,"evadeMul":1.08,"qiRateMul":1,"rangedHitMul":0.9,"shortHitMul":1.05,"elements":{"demon":1.05}},"transitions":{"clear":0.4,"overcast":0.35,"rain":0.15,"fog":0.1}},"snow":{"id":"snow","name":"飘雪","short":"雪","tone":"azure","icon":"snow","severity":"mild","duration":[6,11],"particle":"snow","desc":"素雪纷飞，寒气沁骨；行旅耗粮增加，寒冰功法得利，提气稍缓。","travel":{"timeMul":1.18,"rationMul":1.15,"encounterDelta":-0.05,"hazardous":false},"combat":{"moveSpeedMul":0.94,"hitMul":1,"evadeMul":1,"qiRateMul":0.95,"rangedHitMul":0.98,"shortHitMul":1,"elements":{"ice":1.1,"water":1.05,"fire":0.94}},"transitions":{"overcast":0.35,"clear":0.3,"snow":0.2,"blizzard":0.15}},"blizzard":{"id":"blizzard","name":"暴风雪","short":"暴雪","tone":"crimson","icon":"blizzard","severity":"harsh","duration":[3,6],"particle":"blizzard","desc":"朔风卷雪，冰封险道；行进大慢且极耗干粮，寒系威势骤增，身法提气皆滞。","travel":{"timeMul":1.38,"rationMul":1.3,"encounterDelta":-0.15,"hazardous":true,"hazardNote":"暴雪封路、寒风刺骨，建议候天色暂歇，或备足干粮强渡。"},"combat":{"moveSpeedMul":0.88,"hitMul":0.94,"evadeMul":1,"qiRateMul":0.9,"rangedHitMul":0.92,"shortHitMul":1,"elements":{"ice":1.14,"fire":0.9}},"transitions":{"snow":0.5,"overcast":0.35,"clear":0.15}},"sandstorm":{"id":"sandstorm","name":"黄沙暴","short":"沙暴","tone":"crimson","icon":"sandstorm","severity":"harsh","duration":[3,6],"particle":"sandstorm","desc":"黑风卷黄沙，遮天蔽日；沙道难辨易遇劫掠，远程失准，刚猛近战外功微增。","travel":{"timeMul":1.35,"rationMul":1.28,"encounterDelta":0.15,"hazardous":true,"hazardNote":"黄沙蔽日、极易迷途遇盗，可候沙暴退去，或强行顶风而行。"},"combat":{"moveSpeedMul":0.9,"hitMul":0.96,"evadeMul":1.06,"qiRateMul":0.92,"rangedHitMul":0.88,"shortHitMul":1.04,"elements":{"fierce":1.06,"water":0.92}},"transitions":{"overcast":0.4,"clear":0.35,"scorching":0.25}},"scorching":{"id":"scorching","name":"烈日酷暑","short":"烈日","tone":"gold","icon":"scorching","severity":"mild","duration":[6,12],"particle":"heat","desc":"赤日炎炎，暑气蒸腾；干粮饮水消耗加剧，火阳与佛门纯阳功法得势。","travel":{"timeMul":1.12,"rationMul":1.25,"encounterDelta":0,"hazardous":false},"combat":{"moveSpeedMul":0.98,"hitMul":1,"evadeMul":1,"qiRateMul":0.92,"rangedHitMul":1,"shortHitMul":1,"elements":{"fire":1.1,"buddhist":1.05,"ice":0.92,"water":0.92}},"transitions":{"clear":0.45,"scorching":0.25,"overcast":0.2,"sandstorm":0.1}},"sea_fog":{"id":"sea_fog","name":"东海潮雾","short":"海雾","tone":"azure","icon":"sea_fog","severity":"mild","duration":[5,10],"particle":"fog","desc":"潮生雾起，海天一色；闪避与水剑灵动占优，长距远程难锁身形。","travel":{"timeMul":1.16,"rationMul":1.05,"encounterDelta":0.1,"hazardous":false},"combat":{"moveSpeedMul":0.98,"hitMul":1,"evadeMul":1.08,"qiRateMul":1.02,"rangedHitMul":0.92,"shortHitMul":1.03,"elements":{"water":1.08,"sword":1.06,"fire":0.94}},"transitions":{"clear":0.4,"overcast":0.3,"rain":0.15,"sea_fog":0.15}},"miasma":{"id":"miasma","name":"南荒瘴气","short":"瘴气","tone":"crimson","icon":"miasma","severity":"harsh","duration":[4,8],"particle":"miasma","desc":"山林湿热起紫岚毒瘴；行进易疲且凶险暗藏，毒魔功法大炽，佛门清心可克。","travel":{"timeMul":1.22,"rationMul":1.18,"encounterDelta":0.15,"hazardous":true,"hazardNote":"毒瘴弥漫山谷，行路耗神，可先候山风散瘴，或屏息强行。"},"combat":{"moveSpeedMul":0.95,"hitMul":1,"evadeMul":1,"qiRateMul":0.9,"rangedHitMul":0.96,"shortHitMul":1,"elements":{"demon":1.1,"buddhist":1.06}},"transitions":{"fog":0.35,"overcast":0.3,"rain":0.25,"clear":0.1}},"samsara_jade":{"id":"samsara_jade","name":"玉柱清辉","short":"清辉","tone":"jade","icon":"samsara_jade","severity":"calm","duration":[12,24],"particle":"none","desc":"六道白玉广场清辉恒照，无风雨寒暑之扰，真气运转微增。","travel":{"timeMul":1,"rationMul":1,"encounterDelta":0,"hazardous":false},"combat":{"moveSpeedMul":1,"hitMul":1,"evadeMul":1,"qiRateMul":1.05,"rangedHitMul":1,"shortHitMul":1,"elements":{}},"transitions":{"samsara_jade":1}}},"regions":{"zone_zhongzhou":{"label":"中州·神都与少林","seasons":{"spring":{"clear":38,"overcast":25,"rain":22,"fog":10,"storm":5},"summer":{"clear":30,"scorching":22,"overcast":18,"rain":15,"storm":15},"autumn":{"clear":45,"overcast":25,"fog":18,"rain":12},"winter":{"clear":34,"overcast":28,"snow":28,"fog":10}}},"zone_jiangdong":{"label":"江东·烟雨江南","seasons":{"spring":{"rain":34,"fog":24,"overcast":20,"clear":17,"storm":5},"summer":{"rain":24,"storm":22,"scorching":20,"clear":20,"overcast":14},"autumn":{"clear":32,"fog":26,"overcast":22,"rain":20},"winter":{"overcast":32,"rain":28,"fog":18,"clear":14,"snow":8}}},"zone_huanzhou_longxi":{"label":"华洲桓州·山岳宗门","seasons":{"spring":{"clear":30,"fog":26,"overcast":22,"rain":16,"storm":6},"summer":{"clear":28,"storm":22,"overcast":20,"rain":18,"fog":12},"autumn":{"clear":38,"fog":26,"overcast":22,"rain":14},"winter":{"clear":30,"snow":30,"overcast":22,"fog":12,"blizzard":6}}},"zone_beizhou":{"label":"北周·长乐与四大世家","seasons":{"spring":{"clear":42,"overcast":28,"rain":16,"fog":10,"sandstorm":4},"summer":{"clear":34,"scorching":24,"overcast":18,"rain":12,"storm":12},"autumn":{"clear":48,"overcast":28,"fog":14,"rain":10},"winter":{"snow":38,"clear":24,"overcast":20,"blizzard":18}}},"zone_gezhou_hexi":{"label":"北周西陲·葛州与西凉","seasons":{"spring":{"clear":36,"sandstorm":24,"overcast":24,"scorching":10,"rain":6},"summer":{"scorching":36,"clear":30,"sandstorm":22,"overcast":12},"autumn":{"clear":44,"sandstorm":22,"overcast":24,"scorching":10},"winter":{"clear":32,"overcast":26,"snow":22,"sandstorm":12,"blizzard":8}}},"zone_hanhai":{"label":"西域·死亡瀚海","seasons":{"spring":{"clear":32,"sandstorm":34,"overcast":18,"scorching":16},"summer":{"scorching":44,"sandstorm":30,"clear":20,"overcast":6},"autumn":{"clear":36,"sandstorm":32,"scorching":18,"overcast":14},"winter":{"clear":34,"overcast":28,"sandstorm":30,"snow":8}}},"zone_steppe":{"label":"草原与极北·金帐王庭","seasons":{"spring":{"clear":30,"overcast":28,"snow":22,"fog":12,"storm":8},"summer":{"clear":42,"overcast":24,"rain":18,"storm":16},"autumn":{"clear":30,"overcast":30,"snow":28,"blizzard":12},"winter":{"blizzard":38,"snow":36,"overcast":16,"clear":10}}},"zone_kunlun_snow":{"label":"昆仑玉虚与大雪山","seasons":{"spring":{"snow":36,"clear":26,"fog":20,"blizzard":18},"summer":{"clear":36,"fog":26,"snow":24,"overcast":14},"autumn":{"snow":38,"clear":24,"fog":20,"blizzard":18},"winter":{"blizzard":42,"snow":36,"fog":12,"clear":10}}},"zone_lingshan":{"label":"西极·灵山荒漠","seasons":{"spring":{"clear":36,"sandstorm":30,"scorching":22,"overcast":12},"summer":{"scorching":48,"sandstorm":28,"clear":18,"overcast":6},"autumn":{"clear":38,"sandstorm":28,"scorching":20,"overcast":14},"winter":{"clear":40,"overcast":30,"sandstorm":24,"scorching":6}}},"zone_south_wildlands":{"label":"南荒·十万大山","seasons":{"spring":{"miasma":32,"rain":28,"fog":22,"overcast":12,"clear":6},"summer":{"storm":28,"miasma":28,"scorching":20,"rain":16,"overcast":8},"autumn":{"miasma":30,"fog":26,"rain":22,"overcast":14,"clear":8},"winter":{"fog":32,"overcast":28,"miasma":24,"rain":10,"clear":6}}},"zone_east_sea":{"label":"东海·诸岛与海眼","seasons":{"spring":{"sea_fog":36,"clear":26,"rain":20,"overcast":12,"storm":6},"summer":{"storm":26,"sea_fog":26,"clear":24,"rain":14,"scorching":10},"autumn":{"sea_fog":34,"clear":32,"overcast":20,"rain":14},"winter":{"sea_fog":32,"overcast":28,"rain":22,"clear":18}}},"heaven_nine_layers":{"label":"九重天·天庭残骸","seasons":{"spring":{"clear":45,"fog":35,"storm":20},"summer":{"clear":40,"storm":35,"fog":25},"autumn":{"clear":45,"fog":35,"storm":20},"winter":{"clear":40,"fog":40,"snow":20}}},"underworld_jiuyou":{"label":"九幽魔域","seasons":{"spring":{"miasma":45,"overcast":35,"fog":20},"summer":{"miasma":45,"overcast":35,"fog":20},"autumn":{"miasma":45,"overcast":35,"fog":20},"winter":{"miasma":45,"overcast":35,"fog":20}}},"multiverse_samsara":{"label":"六道轮回空间","seasons":{"spring":{"samsara_jade":100},"summer":{"samsara_jade":100},"autumn":{"samsara_jade":100},"winter":{"samsara_jade":100}}},"multiverse_worlds":{"label":"彼岸道场","seasons":{"spring":{"samsara_jade":100},"summer":{"samsara_jade":100},"autumn":{"samsara_jade":100},"winter":{"samsara_jade":100}}},"multiverse_dungeons":{"label":"诸天任务总枢","seasons":{"spring":{"samsara_jade":100},"summer":{"samsara_jade":100},"autumn":{"samsara_jade":100},"winter":{"samsara_jade":100}}},"multiverse_earth":{"label":"地球现代","seasons":{"spring":{"clear":45,"overcast":30,"rain":25},"summer":{"clear":40,"scorching":25,"rain":20,"storm":15},"autumn":{"clear":50,"overcast":30,"rain":20},"winter":{"clear":40,"overcast":35,"snow":25}}}},"smallWorldRegionAlias":{"sw_shenghuoshan":"zone_hanhai","sw_shier_xiangshen":"zone_jiangdong","sw_shaohuashan":"zone_zhongzhou","sw_jianhuang":"zone_beizhou","sw_xiyou_lingshan":"zone_lingshan","sw_zhenwu_tomb":"zone_huanzhou_longxi","sw_yinhuangbao":"zone_zhongzhou"},"defaultRegion":"zone_zhongzhou"};
  var config = DEFAULT_CONFIG;
  var talentHooks = [];

  var ELEMENT_LABELS = {
    thunder: "雷法",
    fire: "火阳",
    ice: "寒冰",
    water: "水潮",
    buddhist: "佛门",
    demon: "魔毒",
    fierce: "刚猛外功",
    sword: "剑意"
  };

  var ICON_PATHS = {
    clear: '<circle cx="9" cy="9" r="3.4"/><path d="M9 1.8v2M9 14.2v2M1.8 9h2M14.2 9h2M3.9 3.9l1.4 1.4M12.7 12.7l1.4 1.4M14.1 3.9l-1.4 1.4M5.3 12.7l-1.4 1.4"/>',
    overcast: '<path d="M4.5 13h9.2a2.8 2.8 0 0 0 .3-5.6A4.2 4.2 0 0 0 5.8 6a3 3 0 0 0-1.3 7Z"/>',
    rain: '<path d="M4.5 10.5h9a2.6 2.6 0 0 0 .3-5.2A4 4 0 0 0 6 4.1a2.8 2.8 0 0 0-1.5 6.4Z"/><path d="M6.2 13l-1 2.6M9.5 13l-1 2.6M12.8 13l-1 2.6"/>',
    storm: '<path d="M4.5 9.8h9a2.5 2.5 0 0 0 .2-5A4 4 0 0 0 6 3.7a2.7 2.7 0 0 0-1.5 6.1Z"/><path d="M9.6 10.2 7.4 13.4h2.1l-1 3.1 3.1-4.1H9.5l.8-2.2Z"/>',
    fog: '<path d="M3 6.2h12M2 9.4h14M4 12.6h10M5.5 15.3h7"/>',
    snow: '<path d="M9 2.2v13.6M3.1 5.6l11.8 6.8M14.9 5.6 3.1 12.4"/><path d="M7.5 3.6 9 5l1.5-1.4M7.5 14.4 9 13l1.5 1.4"/>',
    blizzard: '<path d="M2.5 6h9.5a2 2 0 1 0-1.8-2.8M2 9.5h13a1.8 1.8 0 1 1-1.6 2.6"/><path d="M4 13.2h.01M7.5 14.2h.01M11 13.2h.01M5.8 15.6h.01"/>',
    sandstorm: '<path d="M2 5.8h10.5a2 2 0 1 0-1.8-2.8M2 9.6h13.5a1.8 1.8 0 1 1-1.6 2.6M3 13.4h8"/><path d="M13 13.8h.01M15.2 6.8h.01"/>',
    scorching: '<circle cx="9" cy="8.5" r="3.6"/><path d="M9 1.5v1.8M2.2 8.5H4M14 8.5h1.8M4.2 3.7l1.3 1.3M13.8 3.7l-1.3 1.3M3 14.6c1.5-1 3-.9 4.5 0s3 1 4.5 0 2-.9 3 0"/>',
    sea_fog: '<path d="M2.5 6.4h13M3.5 9.6h11"/><path d="M2 13.6c1.6-1.2 3.2-1.2 4.8 0s3.2 1.2 4.8 0 2.8-1.2 4.4 0"/>',
    miasma: '<path d="M5.5 14.5c-1.5-1.6-1.4-3.7.2-5.1 1.4-1.2 1.5-3.2.2-4.6M9.5 15c-1.5-1.6-1.4-3.7.2-5.1 1.4-1.2 1.5-3.2.2-4.6M13.2 14.5c-1.2-1.4-1.1-3.2.2-4.4"/>',
    samsara_jade: '<circle cx="9" cy="9" r="6.2"/><circle cx="9" cy="9" r="2.1"/><path d="M9 2.8v4.1M9 11.1v4.1M3.6 5.9l3.5 2M10.9 10.1l3.5 2M14.4 5.9l-3.5 2M7.1 10.1l-3.5 2"/>'
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function svg(id) {
    var body = ICON_PATHS[id] || ICON_PATHS.clear;
    return '<svg class="wx-svg" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + "</svg>";
  }

  function loadConfig(nextConfig) {
    if (nextConfig && nextConfig.weathers && nextConfig.regions) {
      config = nextConfig;
    }
    return config;
  }

  function getConfig() {
    return config;
  }

  function seasonOfMonth(month) {
    var m = Math.max(1, Math.min(12, Math.floor(Number(month) || 1)));
    if (m <= 3) return "spring";
    if (m <= 6) return "summer";
    if (m <= 9) return "autumn";
    return "winter";
  }

  function seasonLabel(season) {
    return (config.seasons && config.seasons[season] && config.seasons[season].label) || "春";
  }

  function normalizeRegionId(regionId) {
    if (!regionId) return config.defaultRegion || "zone_zhongzhou";
    if (config.regions[regionId]) return regionId;
    if (config.smallWorldRegionAlias && config.smallWorldRegionAlias[regionId]) {
      return config.smallWorldRegionAlias[regionId];
    }
    if (String(regionId).indexOf("sw_") === 0) return config.defaultRegion || "zone_zhongzhou";
    return config.defaultRegion || "zone_zhongzhou";
  }

  function regionOfPoi(poiOrId) {
    var poi = null;
    if (poiOrId && typeof poiOrId === "object") {
      poi = poiOrId;
    } else if (typeof poiOrId === "string" && typeof window !== "undefined" && window.WORLD_DATA && Array.isArray(window.WORLD_DATA.pois)) {
      poi = window.WORLD_DATA.pois.find(function (p) { return p.id === poiOrId; }) || null;
    }
    return normalizeRegionId(poi && poi.region_id);
  }

  function getDef(weatherOrId) {
    var id = typeof weatherOrId === "string" ? weatherOrId : (weatherOrId && weatherOrId.id);
    return (config.weathers && config.weathers[id]) || config.weathers.clear;
  }

  function getPool(regionId, month) {
    var rid = normalizeRegionId(regionId);
    var season = seasonOfMonth(month);
    var reg = config.regions[rid] || config.regions[config.defaultRegion];
    return (reg && reg.seasons && reg.seasons[season]) || { clear: 100 };
  }

  function pickWeighted(weights, rng) {
    var r = typeof rng === "function" ? rng : Math.random;
    var entries = Object.entries(weights).filter(function (kv) { return kv[1] > 0; });
    if (!entries.length) return "clear";
    var total = 0;
    for (var i = 0; i < entries.length; i++) total += entries[i][1];
    var roll = r() * total;
    for (var j = 0; j < entries.length; j++) {
      roll -= entries[j][1];
      if (roll <= 0) return entries[j][0];
    }
    return entries[entries.length - 1][0];
  }

  function rollDuration(weatherId, rng) {
    var r = typeof rng === "function" ? rng : Math.random;
    var def = getDef(weatherId);
    var min = (def.duration && def.duration[0]) || 6;
    var max = (def.duration && def.duration[1]) || 12;
    return min + Math.floor(r() * (max - min + 1));
  }

  function rollNextWeather(prevId, regionId, month, rng) {
    var pool = getPool(regionId, month);
    var prevDef = prevId ? config.weathers[prevId] : null;
    var trans = prevDef && prevDef.transitions;
    var blended = {};
    var keys = Object.keys(pool);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var base = Number(pool[k]) || 0;
      if (base <= 0) continue;
      // Smooth Markov bias: favors natural weather progression without distorting annual regional distribution
      var tBias = trans ? (trans[k] != null ? (0.65 + trans[k] * 1.1) : 0.55) : 1.0;
      // Prevent back-to-back harsh storms/blizzards/sandstorms
      if (k === prevId && config.weathers[k] && config.weathers[k].severity === "harsh") {
        tBias *= 0.25;
      }
      blended[k] = base * tBias;
    }
    return pickWeighted(blended, rng);
  }

  function totalShichenOf(calendar) {
    if (typeof window !== "undefined" && window.GameCalendar && window.GameCalendar.toTotalShichen) {
      return window.GameCalendar.toTotalShichen(calendar);
    }
    var c = calendar || { year: 1, month: 1, day: 1, shichen: 3 };
    return ((c.year || 1) - 1) * 4320 + ((c.month || 1) - 1) * 360 + ((c.day || 1) - 1) * 12 + (c.shichen || 0);
  }

  function createInitial(regionId, calendar, rng) {
    var rid = normalizeRegionId(regionId);
    var month = (calendar && calendar.month) || 1;
    var id = pickWeighted(getPool(rid, month), rng);
    var dur = rollDuration(id, rng);
    return {
      id: id,
      regionId: rid,
      remainingShichen: dur,
      totalShichen: dur,
      updatedAtShichen: totalShichenOf(calendar),
      locked: false
    };
  }

  function ensureState(gameState, rng) {
    if (!gameState) return createInitial(config.defaultRegion, { month: 1 }, rng);
    var rid = regionOfPoi(gameState.currentPoiId);
    var cal = gameState.calendar || { year: 1, month: 1, day: 1, shichen: 3 };
    var w = gameState.weather;
    if (!w || !w.id || !config.weathers[w.id]) {
      return createInitial(rid, cal, rng);
    }
    if (w.locked) {
      return Object.assign({}, w, { regionId: rid });
    }
    if (w.regionId !== rid) {
      var pool = getPool(rid, cal.month);
      if (!pool[w.id]) {
        var nextId = rollNextWeather(w.id, rid, cal.month, rng);
        var dur = rollDuration(nextId, rng);
        return {
          id: nextId,
          regionId: rid,
          remainingShichen: dur,
          totalShichen: dur,
          updatedAtShichen: totalShichenOf(cal),
          locked: false
        };
      }
      return Object.assign({}, w, { regionId: rid });
    }
    return w;
  }

  function advance(weatherState, shichenDelta, regionId, calendar, rng) {
    var rid = normalizeRegionId(regionId || (weatherState && weatherState.regionId));
    var cal = calendar || { year: 1, month: 1, day: 1, shichen: 3 };
    if (!weatherState || !weatherState.id || !config.weathers[weatherState.id]) {
      return createInitial(rid, cal, rng);
    }
    if (weatherState.locked) {
      return Object.assign({}, weatherState, { regionId: rid, updatedAtShichen: totalShichenOf(cal) });
    }
    var delta = Math.max(0, Math.floor(Number(shichenDelta) || 0));
    var rem = (Number(weatherState.remainingShichen) || 1) - delta;
    var curId = weatherState.id;
    var curTotal = Number(weatherState.totalShichen) || 8;
    var pool = getPool(rid, cal.month);

    if (rid !== weatherState.regionId && !pool[curId]) {
      curId = rollNextWeather(curId, rid, cal.month, rng);
      curTotal = rollDuration(curId, rng);
      rem = curTotal;
    } else {
      var guard = 0;
      while (rem <= 0 && guard < 24) {
        curId = rollNextWeather(curId, rid, cal.month, rng);
        curTotal = rollDuration(curId, rng);
        rem += curTotal;
        guard++;
      }
      if (rem <= 0) rem = curTotal;
    }
    return {
      id: curId,
      regionId: rid,
      remainingShichen: rem,
      totalShichen: curTotal,
      updatedAtShichen: totalShichenOf(cal),
      locked: false
    };
  }

  function getCurrent() {
    if (typeof window !== "undefined" && window.GameState && window.GameState.get) {
      var s = window.GameState.get();
      if (s && s.weather && config.weathers[s.weather.id]) return s.weather;
      return ensureState(s);
    }
    return createInitial(config.defaultRegion, { month: 1 });
  }

  function registerTalentHook(fn) {
    if (typeof fn === "function") talentHooks.push(fn);
  }

  function applyTalentHooks(kind, base, ctx) {
    if (!talentHooks.length) return base;
    var out = Object.assign({}, base);
    for (var i = 0; i < talentHooks.length; i++) {
      try {
        var res = talentHooks[i](kind, out, ctx || {});
        if (res && typeof res === "object") out = Object.assign(out, res);
      } catch (e) {}
    }
    return out;
  }

  function fmtPct(mul) {
    var d = Math.round((mul - 1) * 100);
    if (d === 0) return "";
    return (d > 0 ? "+" : "") + d + "%";
  }

  function getTravelModifiers(weatherOrId, ctx) {
    var def = getDef(weatherOrId || getCurrent());
    var t = def.travel || { timeMul: 1, rationMul: 1, encounterDelta: 0, hazardous: false };
    var mod = applyTalentHooks("travel", {
      id: def.id,
      name: def.name,
      timeMul: Number(t.timeMul) || 1,
      rationMul: Number(t.rationMul) || 1,
      encounterDelta: Number(t.encounterDelta) || 0,
      hazardous: Boolean(t.hazardous),
      hazardNote: t.hazardNote || ""
    }, ctx);

    var parts = [];
    if (mod.timeMul !== 1) parts.push("耗时" + fmtPct(mod.timeMul));
    if (mod.rationMul !== 1) parts.push("干粮" + fmtPct(mod.rationMul));
    if (mod.encounterDelta !== 0) {
      parts.push("遇敌" + (mod.encounterDelta > 0 ? "+" : "") + Math.round(mod.encounterDelta * 100) + "%");
    }
    mod.summary = parts.length ? parts.join(" · ") : "行旅如常";
    return mod;
  }

  function adjustEncounterTable(table, weatherOrId, poi) {
    if (!Array.isArray(table) || !table.length) return table;
    var def = getDef(weatherOrId || getCurrent());
    var delta = Number(def.travel && def.travel.encounterDelta) || 0;
    return table.map(function (row) {
      var w = Number(row.w) || 0;
      if (row.id === "peace") {
        w = Math.max(8, Math.round(w * (1 - delta * 1.4)));
      } else if (row.id === "hanhai_sandstorm") {
        w = def.id === "sandstorm" ? Math.round(w * 1.8) : Math.max(2, Math.round(w * 0.45));
      } else if (row.id === "bandit" || row.id === "hanhai_raider") {
        w = Math.max(2, Math.round(w * (1 + delta * 1.8)));
      } else if (row.id === "cave" || row.id === "hero" || row.id === "hanhai_oasis") {
        w = Math.max(2, Math.round(w * (1 + delta * 0.6)));
      }
      return { id: row.id, w: w };
    });
  }

  function classifySkillElements(skill, weaponKind, fighter) {
    var tags = [];
    var text = ((skill && skill.name) || "") + " " + ((fighter && fighter.name) || "") + " " + ((fighter && fighter.camp) || "");
    if (/雷|电|霄|霆|紫雷/.test(text)) tags.push("thunder");
    if (/火|炎|阳|烈|焚|赤|九阳|纯阳|燃/.test(text)) tags.push("fire");
    if (/寒|冰|雪|霜|玄冥|冷/.test(text)) tags.push("ice");
    if (/水|海|潮|浪|江|雨|玄水|沧/.test(text)) tags.push("water");
    if (/佛|禅|如来|金刚|金钟|少林|罗汉|达摩|伏魔|阿难|拈花|大慈/.test(text)) tags.push("buddhist");
    if (/魔|血|毒|阴|幽|鬼|煞|天魔|修罗|黑风/.test(text)) tags.push("demon");
    if (weaponKind === "blade" || weaponKind === "staff" || /刀|棍|重|霸|破戒/.test(text)) tags.push("fierce");
    if (weaponKind === "sword" || /剑/.test(text)) tags.push("sword");
    return tags;
  }

  function summarizeCombat(c) {
    var parts = [];
    if (c.moveSpeedMul && c.moveSpeedMul !== 1) parts.push("身法" + fmtPct(c.moveSpeedMul));
    if (c.hitMul && c.hitMul !== 1) parts.push("命中" + fmtPct(c.hitMul));
    if (c.evadeMul && c.evadeMul !== 1) parts.push("闪避" + fmtPct(c.evadeMul));
    if (c.qiRateMul && c.qiRateMul !== 1) parts.push("提气" + fmtPct(c.qiRateMul));
    if (c.rangedHitMul && c.rangedHitMul !== 1) parts.push("长兵/远程" + fmtPct(c.rangedHitMul));
    if (c.shortHitMul && c.shortHitMul !== 1) parts.push("短兵" + fmtPct(c.shortHitMul));
    if (c.elements) {
      var eKeys = Object.keys(c.elements);
      for (var i = 0; i < eKeys.length; i++) {
        var ek = eKeys[i];
        var val = c.elements[ek];
        if (val && val !== 1) parts.push((ELEMENT_LABELS[ek] || ek) + fmtPct(val));
      }
    }
    return parts.length ? parts.join(" · ") : "无额外修正";
  }

  function getCombatModifiers(weatherOrId, ctx) {
    var def = getDef(weatherOrId || getCurrent());
    var c = def.combat || {};
    var out = {
      id: def.id,
      name: def.name,
      tone: def.tone || "ink",
      moveSpeedMul: Number(c.moveSpeedMul) || 1,
      hitMul: Number(c.hitMul) || 1,
      evadeMul: Number(c.evadeMul) || 1,
      qiRateMul: Number(c.qiRateMul) || 1,
      rangedHitMul: Number(c.rangedHitMul) || 1,
      shortHitMul: Number(c.shortHitMul) || 1,
      damageMul: 1,
      elements: c.elements || {}
    };

    // Element & weapon distance-band damage/hit adjustments
    if (ctx && (ctx.skill || ctx.weapon || ctx.fighter)) {
      var wk = (ctx.weapon && ctx.weapon.kind) || (ctx.fighter && ctx.fighter.wk) || "";
      var tags = classifySkillElements(ctx.skill, wk, ctx.fighter);
      var bestDelta = 0;
      for (var i = 0; i < tags.length; i++) {
        var em = out.elements[tags[i]];
        if (em && em !== 1) {
          var d = em - 1;
          if (Math.abs(d) > Math.abs(bestDelta)) bestDelta = d;
        }
      }
      // Cap element bonus/penalty within [-14%, +14%]
      out.damageMul = Math.max(0.86, Math.min(1.14, 1 + bestDelta));

      if (ctx.weapon) {
        var isLong = ctx.weapon.band === "long" || ctx.weapon.rangeMax >= 7.5;
        var isShort = ctx.weapon.band === "short" || ctx.weapon.rangeMax <= 3.6;
        if (isLong && out.rangedHitMul !== 1) out.hitMul *= out.rangedHitMul;
        else if (isShort && out.shortHitMul !== 1) out.hitMul *= out.shortHitMul;
      }
    }

    out = applyTalentHooks("combat", out, ctx);
    out.summary = summarizeCombat(c);
    return out;
  }

  function renderHudBadge(weatherState, regionId) {
    var w = weatherState && config.weathers[weatherState.id] ? weatherState : getCurrent();
    var def = getDef(w);
    var travel = getTravelModifiers(w);
    var combat = getCombatModifiers(w);
    var reg = config.regions[normalizeRegionId(regionId || w.regionId)];
    var regLabel = (reg && reg.label) || "真实界";
    var remText = w.locked ? "已锁定" : ("约余 " + Math.max(1, Number(w.remainingShichen) || 1) + " 时辰");

    return '<span class="hud-weather-sep" aria-hidden="true"></span>' +
      '<div class="hud-weather-pill tone-' + esc(def.tone || "ink") + '" tabindex="0" data-weather-id="' + esc(def.id) + '" aria-label="当前天气：' + esc(def.name) + '（' + esc(travel.summary) + '）">' +
        svg(def.icon) +
        '<span class="hud-weather-name">' + esc(def.name) + '</span>' +
        '<div class="hud-weather-tip" role="tooltip">' +
          '<div class="hud-weather-tip-head"><strong>' + esc(def.name) + '</strong><span>' + esc(regLabel) + ' · ' + esc(remText) + '</span></div>' +
          '<p class="hud-weather-tip-desc">' + esc(def.desc) + '</p>' +
          '<div class="hud-weather-tip-row"><b>行进</b><span>' + esc(travel.summary) + '</span></div>' +
          '<div class="hud-weather-tip-row"><b>交锋</b><span>' + esc(combat.summary) + '</span></div>' +
        '</div>' +
      '</div>';
  }

  function renderBattleBadge(weatherState) {
    var def = getDef(weatherState || getCurrent());
    var combat = getCombatModifiers(def.id);
    return '<span class="battle-weather-badge tone-' + esc(def.tone || "ink") + '" data-battle-weather="' + esc(def.id) + '" title="' + esc(def.desc + " 交锋：" + combat.summary) + '">' +
      svg(def.icon) +
      '<span>' + esc(def.name) + '</span>' +
      '<small>' + esc(combat.summary) + '</small>' +
    '</span>';
  }

  function setWeather(weatherId, opts) {
    if (!config.weathers[weatherId]) return null;
    opts = opts || {};
    var gs = typeof window !== "undefined" ? window.GameState : null;
    var s = gs && gs.get ? gs.get() : null;
    var rid = normalizeRegionId(opts.regionId || (s && regionOfPoi(s.currentPoiId)));
    var dur = Number(opts.remainingShichen) || rollDuration(weatherId);
    var next = {
      id: weatherId,
      regionId: rid,
      remainingShichen: dur,
      totalShichen: dur,
      updatedAtShichen: totalShichenOf(s && s.calendar),
      locked: Boolean(opts.locked)
    };
    if (gs && gs.set) gs.set({ weather: next });
    if (typeof window !== "undefined" && window.GameHUD && window.GameHUD.renderTopbar) {
      window.GameHUD.renderTopbar();
    }
    syncAtmosphere();
    return next;
  }

  // Lightweight Canvas Atmosphere Layer
  var atmosState = { raf: 0, particles: [], mode: "none", lastTs: 0, canvas: null, host: null };

  function reducedMotion() {
    return typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function initParticles(mode, w, h) {
    var count = mode === "storm" ? 56 : mode === "rain" ? 36 : mode === "blizzard" ? 52 : mode === "snow" ? 32 : mode === "sandstorm" ? 48 : mode === "miasma" ? 22 : 0;
    var arr = [];
    for (var i = 0; i < count; i++) {
      arr.push({
        x: _rngNext() * w,
        y: _rngNext() * h,
        len: mode === "storm" ? 14 + _rngNext() * 10 : 8 + _rngNext() * 7,
        r: mode === "miasma" ? 2.2 + _rngNext() * 3.5 : 1 + _rngNext() * 1.6,
        vx: mode === "sandstorm" ? 4.2 + _rngNext() * 2.8 : mode === "blizzard" ? 2.4 + _rngNext() * 1.8 : mode === "storm" ? -1.4 : mode === "rain" ? -0.7 : (_rngNext() - 0.5) * 0.5,
        vy: mode === "storm" ? 7.5 + _rngNext() * 3 : mode === "rain" ? 4.8 + _rngNext() * 2 : mode === "blizzard" ? 2.5 + _rngNext() * 1.6 : mode === "snow" ? 0.9 + _rngNext() * 0.8 : mode === "sandstorm" ? 0.9 + _rngNext() * 0.7 : -0.35 - _rngNext() * 0.35,
        a: mode === "miasma" ? 0.14 + _rngNext() * 0.14 : 0.22 + _rngNext() * 0.28
      });
    }
    return arr;
  }

  function tickAtmosphere(ts) {
    atmosState.raf = 0;
    var host = atmosState.host;
    var canvas = atmosState.canvas;
    if (!host || !canvas || atmosState.mode === "none" || reducedMotion()) return;
    var scene = document.getElementById("scene-map");
    if (scene && !scene.classList.contains("is-active")) return;

    if (ts - atmosState.lastTs >= 40) {
      atmosState.lastTs = ts;
      var rect = host.getBoundingClientRect();
      var w = Math.max(1, Math.floor(rect.width));
      var h = Math.max(1, Math.floor(rect.height));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        atmosState.particles = initParticles(atmosState.mode, w, h);
      }
      var ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, w, h);
        var mode = atmosState.mode;
        var list = atmosState.particles;
        for (var i = 0; i < list.length; i++) {
          var p = list[i];
          p.x += p.vx;
          p.y += p.vy;
          if (p.x > w + 12) p.x = -8;
          if (p.x < -12) p.x = w + 8;
          if (p.y > h + 12) p.y = -8;
          if (p.y < -12) p.y = h + 8;

          if (mode === "rain" || mode === "storm") {
            ctx.strokeStyle = mode === "storm" ? "rgba(176, 198, 212, " + p.a + ")" : "rgba(164, 188, 200, " + (p.a * 0.85) + ")";
            ctx.lineWidth = mode === "storm" ? 1.25 : 0.9;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x + p.vx * 1.6, p.y + p.len);
            ctx.stroke();
          } else if (mode === "sandstorm") {
            ctx.strokeStyle = "rgba(198, 168, 118, " + (p.a * 0.9) + ")";
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x + p.len * 0.9, p.y + 1.5);
            ctx.stroke();
          } else if (mode === "snow" || mode === "blizzard") {
            ctx.fillStyle = "rgba(226, 234, 236, " + p.a + ")";
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
          } else if (mode === "miasma") {
            ctx.fillStyle = "rgba(154, 126, 178, " + p.a + ")";
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    atmosState.raf = requestAnimationFrame(tickAtmosphere);
  }

  function syncAtmosphere(hostEl, weatherId) {
    if (typeof document === "undefined") return;
    var host = hostEl || document.getElementById("weatherAtmosphere");
    if (!host) return;
    var w = weatherId ? getDef(weatherId) : getDef(getCurrent());
    var mode = w.particle || "none";
    host.className = "weather-atmosphere is-" + w.id;
    atmosState.host = host;

    var canvas = host.querySelector("canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      host.appendChild(canvas);
    }
    atmosState.canvas = canvas;

    if (mode === "none" || mode === "fog" || mode === "heat" || reducedMotion()) {
      atmosState.mode = "none";
      if (atmosState.raf) {
        cancelAnimationFrame(atmosState.raf);
        atmosState.raf = 0;
      }
      var ctx = canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    if (atmosState.mode !== mode) {
      atmosState.mode = mode;
      var rect = host.getBoundingClientRect();
      atmosState.particles = initParticles(mode, Math.max(300, rect.width || 1200), Math.max(200, rect.height || 800));
    }
    if (!atmosState.raf) {
      atmosState.raf = requestAnimationFrame(tickAtmosphere);
    }
  }

  function mountDevBar() {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    var params = new URLSearchParams(window.location.search || "");
    if (params.get("dev") !== "1") return;
    if (document.getElementById("weatherDevBar")) return;

    var bar = document.createElement("div");
    bar.id = "weatherDevBar";
    bar.className = "weather-dev-bar";
    var optsHtml = Object.values(config.weathers).map(function (w) {
      return '<option value="' + esc(w.id) + '">' + esc(w.name) + '</option>';
    }).join("");
    bar.innerHTML =
      '<span>天色调试</span>' +
      '<select id="weatherDevSelect" aria-label="选择天气">' + optsHtml + '</select>' +
      '<button type="button" id="weatherDevApply">锁定</button>' +
      '<button type="button" id="weatherDevStep">+4时辰</button>';
    document.body.appendChild(bar);

    var sel = document.getElementById("weatherDevSelect");
    var cur = getCurrent();
    if (sel && cur) sel.value = cur.id;
    document.getElementById("weatherDevApply").addEventListener("click", function () {
      if (sel) setWeather(sel.value, { locked: true, remainingShichen: 8 });
    });
    document.getElementById("weatherDevStep").addEventListener("click", function () {
      if (window.GameState && window.GameState.advanceTime) {
        var curW = getCurrent();
        if (curW && curW.locked) window.GameState.set({ weather: Object.assign({}, curW, { locked: false }) });
        window.GameState.advanceTime(4, "dev_weather");
        if (window.GameHUD && window.GameHUD.renderTopbar) window.GameHUD.renderTopbar();
        syncAtmosphere();
      }
    });
  }

  if (typeof window !== "undefined") {
    // Load external JSON if reachable to keep data/game_weather.json as runtime source of truth
    if (typeof fetch === "function" && window.location && /^https?:/.test(window.location.protocol)) {
      fetch("../data/game_weather.json").then(function (r) {
        return r.ok ? r.json() : null;
      }).then(function (json) {
        if (json && json.weathers && json.regions) {
          loadConfig(json);
          if (window.GameHUD && window.GameHUD.renderTopbar) window.GameHUD.renderTopbar();
          syncAtmosphere();
        }
      }).catch(function () {});
    }
    if (typeof document !== "undefined") {
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", mountDevBar);
      } else {
        mountDevBar();
      }
    }
  }

  var api = {
    svg: svg,
    loadConfig: loadConfig,
    getConfig: getConfig,
    seasonOfMonth: seasonOfMonth,
    seasonLabel: seasonLabel,
    normalizeRegionId: normalizeRegionId,
    regionOfPoi: regionOfPoi,
    getDef: getDef,
    getPool: getPool,
    createInitial: createInitial,
    ensureState: ensureState,
    advance: advance,
    getCurrent: getCurrent,
    setWeather: setWeather,
    registerTalentHook: registerTalentHook,
    getTravelModifiers: getTravelModifiers,
    adjustEncounterTable: adjustEncounterTable,
    classifySkillElements: classifySkillElements,
    getCombatModifiers: getCombatModifiers,
    renderHudBadge: renderHudBadge,
    renderBattleBadge: renderBattleBadge,
    syncAtmosphere: syncAtmosphere
  };

  if (typeof window !== "undefined") window.GameWeather = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
