(function () {
  "use strict";

  const definitions = {
    inn: ["客栈", "inn"], pharmacy: ["药铺", "pill"], weapons: ["兵器铺", "blade"],
    goods: ["杂货铺", "shop"], trade: ["商行", "silver"], post: ["驿站", "compass"],
    bounty: ["悬赏榜", "scroll"], rest: ["静室", "meditate"], sectPharmacy: ["门内药房", "pill"],
    library: ["藏经阁", "book"], steward: ["门派执事", "scroll"], spar: ["演武场", "battle"],
    ferry: ["船票", "map"], water: ["水路补给", "rations"], rations: ["干粮补给", "rations"],
    horse: ["驿马", "compass"], merchant: ["行脚商人", "silver"]
  };
  const attendants = {
    inn: ["客栈掌柜", "客官一路风尘，先饮盏热茶，歇歇脚。"],
    pharmacy: ["坐堂郎中", "先让老夫瞧瞧伤处，再说用药。"],
    weapons: ["兵器铺铁匠", "兵刃趁手方能御敌，客官且试试分量。"],
    goods: ["杂货铺掌柜", "行囊里缺什么，客官只管开口。"],
    trade: ["商行掌柜", "四方货物都经这柜台，且看看有无合意的。"],
    post: ["驿丞", "此去官道迢迢，先在驿中养足精神。"],
    bounty: ["守榜差役", "新敕令已经挂出，阁下且看。"],
    rest: ["守静弟子", "此处无外人搅扰，请入内调息。"],
    sectPharmacy: ["管药弟子", "同门有伤，便来这里取药。"],
    library: ["守阁长老", "心定则卷中自有所得，请挑一部典籍细读。"],
    steward: ["门派执事", "门中典籍与兵刃，可凭贡献换取。"],
    spar: ["演武教习", "请到场中来，咱们点到为止。"],
    ferry: ["渡口船家", "风顺水稳，客官这便登船么？"],
    water: ["码头伙计", "水上难寻补给，干粮清水都备些罢。"],
    rations: ["关口粮商", "出关便是长路，且称些干粮带上。"],
    horse: ["驿站马倌", "马都喂饱了，上路前请挑一匹。"],
    merchant: ["行脚货郎", "荒径相逢也是缘分，来瞧瞧我担上的货。"]
  };
  const shaolinAttendants = {
    rest: ["知客僧 · 真永", "禅房已扫净，且放下行囊，静坐片刻。", "真永"],
    sectPharmacy: ["药王院僧人", "施主莫急，待贫僧为你敷药。"],
    library: ["藏经阁首座 · 玄悲", "卷中法门须细读，莫急于求成。", "玄悲"],
    spar: ["罗汉堂执事 · 真慧", "来来来，咱们拆几招，分出高下便收手。", "真慧"],
    steward: ["少林方丈 · 空闻", "阿弥陀佛，门中诸务，且慢慢说来。", "空闻"]
  };
  const serviceHints = {
    rest: "点击调息", library: "点击研习", spar: "点击切磋",
    sectPharmacy: "点击疗伤", pharmacy: "点击疗伤", steward: "门派执事"
  };

  const tiers = {
    city: ["inn", "pharmacy", "weapons", "goods", "trade", "post", "bounty"],
    sect: ["rest", "sectPharmacy", "library", "steward", "spar"],
    town: ["inn", "goods", "pharmacy"],
    port: ["ferry", "water"], pass: ["rations", "horse"], dungeon: ["merchant"]
  };
  const schools = {
    poi_shaolin: ["少林寺", "orig_bell_staff"],
    poi_xijiange: ["洗剑阁", "orig_reed_sword"],
    poi_zhenwu: ["真武派", "orig_tide_sword"],
    poi_yuxugong: ["玉虚宫", "orig_wood_staff"]
  };
  const food = window.GameEventEngine.FOOD_ID;
  const basicGear = [["orig_wood_staff", 24], ["orig_river_blade", 24], ["orig_reed_sword", 45], ["orig_reed_armor", 40]];
  const recovery = [["orig_med_bruise", 8], ["orig_med_qi", 12], ["orig_med_inner", 14], ["orig_med_detox", 16]];
  const gs = () => window.GameState;
  const hud = () => window.GameHUD;
  function itemArtUrl(item) {
    if (!item) return "../assets/ui/items/token.webp";
    const id = String(item.id || "");
    const cat = String(item.category || "");
    if (cat === "food" || /ration|water|camel/.test(id)) return "../assets/ui/items/ration.webp";
    if (cat === "medicine" || /pill|herb|balm|powder|tonic/.test(id)) return "../assets/ui/items/pill.webp";
    if (cat === "weapon") return "../assets/ui/items/blade.webp";
    if (cat === "armor") return "../assets/ui/items/armor.webp";
    if (cat === "manual") return "../assets/ui/items/manual.webp";
    return "../assets/ui/items/token.webp";
  }

  const poiById = id => window.WORLD_DATA?.pois?.find(poi => poi.id === id);

  function tierOf(poi) {
    if (!poi) return null;
    if (["city", "clan", "imperial_city"].includes(poi.category)) return poi.has_interior ? "city" : "town";
    if (poi.category === "sect") return "sect";
    return ["port", "pass", "dungeon"].includes(poi.category) ? poi.category : null;
  }

  function getServicesForPoi(poi) {
    return (tiers[tierOf(poi)] || []).map(id => {
      const [label, icon] = definitions[id];
      const shaolinLabel = poi.id === "poi_shaolin" && { rest: "禅房", spar: "罗汉堂" }[id];
      return { id, label: shaolinLabel || label, icon, hint: serviceHints[id] || shaolinLabel || label };
    });
  }

  function getShopStock(poi, serviceId) {
    if (!getServicesForPoi(poi).some(service => service.id === serviceId)) return [];
    const items = window.GameItems;
    const regional = {
      zone_hanhai: [["orig_camel", 60], ["orig_waterskin", 8]],
      zone_east_sea: [["orig_ferry_ticket", 10], ["orig_water_charm", 70]]
    }[poi.region_id] || [];
    const large = tierOf(poi) === "city";
    const [school, weapon] = schools[poi.id] || [poi.faction, "orig_wood_staff"];
    const stock = {
      pharmacy: recovery,
      sectPharmacy: recovery.slice(0, 3),
      weapons: [...basicGear, ["orig_bell_staff", 140], ["orig_tide_sword", 160]],
      goods: [[food, 3], ...(!large ? basicGear.slice(0, 3) : []), ...regional],
      trade: [["orig_cotton_robe", 28], ...regional, ["orig_tide_sword", 160]],
      ferry: [["orig_ferry_ticket", 10]],
      water: [[food, 3], ["orig_waterskin", 8], ...regional.filter(([id]) => id === "orig_water_charm")],
      rations: [[food, 3], ...regional],
      merchant: [[food, 4], ...recovery.slice(0, 2), ...regional],
      steward: [[weapon, 20], ...items.listByCategory("manual").filter(item => item.isOriginal && item.school === school)
        .map(item => [item.id, 10])]
    };
    return (stock[serviceId] || []).map(([id, price]) => {
      const item = items.getItem(id);
      const currency = serviceId === "steward" ? "sectContrib" : "silver";
      const discount = currency === "silver" && gs().getShopDiscount ? gs().getShopDiscount() : 1;
      const finalPrice = Math.max(1, Math.round(price * discount));
      return item && { ...item, item, price: finalPrice, currency };
    }).filter(Boolean);
  }

  function openPoiServices(poiId) {
    const poi = poiById(poiId);
    const services = getServicesForPoi(poi);
    if (!services.length) return false;
    const here = gs().get().currentPoiId === poiId;
    hud().openEventModal({
      variant: "services", title: poi.name,
      body: here ? "" : "<p class='service-lock-hint'>抵达后方可使用</p>",
      choices: services.map(service => ({
        ...service, disabled: !here, onClick: () => openService(poi, service.id)
      })).concat(here ? [] : [{
        label: "启程前往", icon: "compass",
        onClick: () => window.GameRouter.go("map", { poiId, openDrawer: true, travel: true })
      }])
    });
    return true;
  }

  function openService(poi, id) {
    const service = getServicesForPoi(poi).find(entry => entry.id === id);
    if (!service || gs().get().currentPoiId !== poi.id) return false;
    const [title, greeting, name] = (poi.id === "poi_shaolin" && shaolinAttendants[id]) || attendants[id];
    const npc = { title, greeting, icon: service.icon,
      portrait: name && window.WIKI_DATA?.characters?.find(character => character.name === name)?.portrait };
    const engine = window.GameEventEngine;
    const s = gs().get();
    const esc = hud().escapeHtml;
    const heal = value => ({ type: "heal", value });
    const time = value => ({ type: "advanceShichen", value });
    const stock = getShopStock(poi, id);
    const choices = stock.map(({ item, price, currency }) => {
      const owned = item.category === "manual" && gs().getItemQty(item.id) > 0;
      return {
        item, label: item.name, cost: { [currency]: price },
        tag: currency === "silver" ? price + " 两" : price + " 贡献", owned,
        effects: [{ type: "addItem", id: item.id }]
      };
    });
    let body = stock.length ? '<ul class="service-stock">' + stock.map(({ item }) =>
      `<li><img class="service-item-thumb" src="${itemArtUrl(item)}" alt="" loading="lazy"><div class="service-item-copy"><strong>${esc(item.name)}</strong>${window.GameItems.originalBadge(item)}
        <small>${esc(item.desc || item.tier)}</small></div></li>`).join("") + "</ul>" : "";

    if (id === "steward" && poi.id === "poi_shaolin") {
      const status = gs().shaolinInviteStatus();
      body = "<p>" + esc(status || "真慧愿与同门结伴游历。") + " 亦可承接门内杂务赚取银两与贡献。</p>" + body;
      choices.unshift(
        { label: "护山巡逻", icon: "compass", tag: "2 时辰 · +25 两 · +15 贡献",
          effects: [{ type: "advanceShichen", value: 2 }, { type: "silver", value: 25 }, { type: "sectContrib", value: 15 }, { type: "toast", value: "巡山一匝无事，获赏银 25 两、门派贡献 15" }] },
        { label: "抄录经卷", icon: "scroll", tag: "2 时辰 · +20 两 · +20 贡献",
          effects: [{ type: "advanceShichen", value: 2 }, { type: "silver", value: 20 }, { type: "sectContrib", value: 20 }, { type: "toast", value: "抄经完毕，获香火补贴 20 两、门派贡献 20" }] }
      );
    }

    if (id === "library") {
      const practice = gs().listPracticeTechniques();
      body = practice.length ? "<p>研习一次耗时一时辰，熟练度提升 10%。</p>" :
        "<p>习得功法后可在此研习。门派执事可兑换典籍。</p>";
      practice.forEach(item => {
        const progress = gs().getTechniquePractice(item.id);
        choices.push({ item, label: item.name, tag: progress + "%", owned: progress >= 100,
          effects: [{ type: "practiceTechnique", id: item.id }] });
      });
    } else if (id === "spar") {
      choices.push({ label: "同阶切磋", icon: "battle", tag: "实时演武", effects: [{
        type: "startBattle", value: { mode: "free", poiId: poi.id, leftId: s.protagonistId,
          sparIntensity: "peer", missionContext: { type: "sect_spar", poiId: poi.id } }
      }] });
      choices.push({ label: "高阶试炼", icon: "battle", tag: "高一阶", effects: [{
        type: "startBattle", value: { mode: "free", poiId: poi.id, leftId: s.protagonistId,
          sparIntensity: "high", missionContext: { type: "sect_spar", poiId: poi.id } }
      }] });
      body = "<p>同阶切磋对手与你境界相当；高阶试炼对手高出一阶。切磋得胜可获门派贡献 10。</p>";
    } else if (["rest", "inn", "post"].includes(id)) {
      choices.push({
        label: id === "rest" ? "入室调息" : "过夜歇脚", tag: id === "rest" ? "2 时辰" : "12 两 · 6 时辰",
        cost: id === "rest" ? {} : { silver: 12 },
        effects: [heal({ healOuter: 9999, healInner: 9999, restoreBreath: 100, healPart: 99 }),
          time(id === "rest" ? 2 : 6),
          { type: "toast", value: id === "rest" ? "入室调息两时辰，气血内外伤俱已平复" : "歇脚一夜，气血内外伤俱已平复" }]
      });
      if (id === "rest" && poi.id === "poi_shaolin") {
        const day = Math.floor((Number(s.timeShichen) || 0) / 12);
        const claimed = s.storyFlags && s.storyFlags.lastRationDay === day;
        choices.push({
          label: "伙房领斋粮", icon: "rations", tag: claimed ? "今日已领" : "免费 · +2 干粮", owned: claimed,
          customRun() { const res = gs().claimDailyRations(); hud().toast(res.ok ? "自少林伙房领得斋粮 ×2" : res.message); return res; }
        });
      }
      if (id === "inn") choices.push(
        { label: "点菜肴", tag: "6 两", cost: { silver: 6 }, effects: [heal({ healOuter: 28, healInner: 16 })] },
        { label: "打探线索", tag: "4 两", cost: { silver: 4 }, effects: [{ type: "merit", value: 10 },
          { type: "toast", value: s.activeQuest ? "敕令目标在「" + s.activeQuest.poiName + "」。" : "打探江湖闲话，善功 +10" }] }
      );
    } else if (id === "pharmacy" || id === "sectPharmacy") {
      if (Object.values(s.parts || s.battle?.left?.parts || {}).some(value => value > 0)) {
        choices.unshift({ label: "敷药包扎", tag: "8 两", cost: { silver: 8 },
          effects: [heal({ healPart: 1, healOuter: 10 })] });
      }
    } else if (["goods", "trade", "weapons", "merchant"].includes(id)) {
      const equipped = new Set(Object.values(s.equipment || {}).filter(Boolean));
      const sellables = (s.inventory || []).filter(row => {
        const it = window.GameItems?.getItem(row.id);
        if (!it || it.category === "manual" || /通识符|敕令/.test(it.name || "")) return false;
        const eqCount = equipped.has(row.id) ? 1 : 0;
        return (row.qty || 0) > eqCount;
      }).slice(0, 4);
      sellables.forEach(row => {
        const it = window.GameItems.getItem(row.id);
        let sellPrice = Math.max(2, Math.round((Number(it.price || it.silver || 12) || 12) * 0.5));
        if (it.category === "weapon") sellPrice = Math.max(sellPrice, 15);
        if (it.category === "armor") sellPrice = Math.max(sellPrice, 12);
        if (it.category === "medicine") sellPrice = Math.max(sellPrice, 5);
        choices.push({
          label: "典当 · " + it.name, icon: "silver", tag: "+" + sellPrice + " 两",
          customRun() { const res = gs().sellItem(row.id); hud().toast(res.ok ? "典当「" + it.name + "」，得银 " + res.price + " 两" : res.message); return res; }
        });
      });
    } else if (id === "horse") {
      choices.push({ label: "换乘驿马", tag: "10 两", owned: s.storyFlags.postHorse, cost: { silver: 10 },
        effects: [{ type: "setFlag", id: "postHorse" }, { type: "toast", value: "下段陆路行程缩短四分之一。" }] });
    }

    hud().openEventModal({
      variant: "services", badge: service.label, title: poi.name, body, npc,
      choices: choices.map(choice => {
        const check = engine.checkChoice(choice, { poi });
        return {
          ...choice, disabled: !!choice.owned || !check.ok,
          tag: check.ok ? choice.tag : check.message,
          onClick() {
            if (gs().get().currentPoiId !== poi.id) return;
            const result = choice.customRun ? choice.customRun() : engine.runChoice(choice, { poi, reason: service.label });
            if (result && !result.ok && !choice.customRun) hud().toast(result.message);
            else if (choice.item && id !== "library") hud().toast("已取得「" + choice.item.name + "」");
            if (!result.samsaraTrigger && id !== "spar") openService(poi, id);
          }
        };
      }).concat(id === "steward" && poi.id === "poi_shaolin" ? [{
        label: "邀请真慧同行", icon: "party", disabled: Boolean(gs().shaolinInviteStatus()),
        onClick() {
          if (gs().inviteShaolinCompanion()) hud().toast("真慧加入队伍");
          openService(poi, id);
        }
      }] : [], id === "bounty" ? [{
        label: "查阅敕令", icon: "scroll", onClick: () => window.GameRouter.go("hub")
      }] : [], { label: "返回据点服务", icon: "back", onClick: () => openPoiServices(poi.id) })
    });
    return true;
  }

  function serviceForBuilding(poi, building) {
    const name = building.name || "";
    const patterns = tierOf(poi) === "sect"
      ? [["library", /藏经|藏书|藏剑|般若堂/], ["spar", /罗汉堂|演武/], ["sectPharmacy", /药/],
        ["rest", /杂役院|弟子道院|静室|禅房/], ["steward", /戒律院|方丈院|执事|大雄宝殿/]]
      : [["inn", /客栈|酒楼|春风楼|英雄楼|安泰楼|天香楼|宿园|会馆/],
        ["post", /驿馆|驿站/], ["pharmacy", /药王|药铺|药堂|医馆|郎中/],
        ["trade", /商行|商会|黑市|拍卖|总栈|坊市|当铺/], ["goods", /杂货/], ["weapons", /兵器铺|铁匠/],
        ["merchant", /货郎|行脚商/], ["ferry", /码头|渡口/], ["bounty", /悬赏/]];
    return patterns.find(([id, pattern]) => pattern.test(name) && getServicesForPoi(poi).some(service => service.id === id))?.[0];
  }

  window.GameServices = { getServicesForPoi, openPoiServices, getShopStock, openService, serviceForBuilding };
})();
