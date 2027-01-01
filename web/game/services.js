(function () {
  "use strict";

  const definitions = {
    inn: ["客栈", "rest"], pharmacy: ["药铺", "pill"], weapons: ["兵器铺", "blade"],
    goods: ["杂货铺", "bag"], trade: ["商行", "silver"], post: ["驿站", "compass"],
    bounty: ["悬赏榜", "scroll"], rest: ["静室", "rest"], sectPharmacy: ["门内药房", "pill"],
    library: ["藏经阁", "codex"], steward: ["门派执事", "scroll"], spar: ["演武场", "battle"],
    ferry: ["船票", "map"], water: ["水路补给", "rations"], rations: ["干粮补给", "rations"],
    horse: ["驿马", "compass"], merchant: ["行脚商人", "silver"]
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
      return { id, label: shaolinLabel || label, icon };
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
      return item && { ...item, item, price, currency: serviceId === "steward" ? "sectContrib" : "silver" };
    }).filter(Boolean);
  }

  function openPoiServices(poiId) {
    const poi = poiById(poiId);
    const services = getServicesForPoi(poi);
    if (!services.length) return false;
    const here = gs().get().currentPoiId === poiId;
    hud().openEventModal({
      variant: "services", title: poi.name,
      body: here ? "" : "<p>抵达后可使用当地服务。</p>",
      choices: services.map(service => ({
        ...service, disabled: !here && service.id === "bounty", onClick: () => openService(poi, service.id)
      }))
    });
    return true;
  }

  function openService(poi, id) {
    const service = getServicesForPoi(poi).find(entry => entry.id === id);
    if (!service) return false;
    const here = gs().get().currentPoiId === poi.id;
    if (id === "bounty") {
      if (!here) return false;
      window.GameRouter.go("hub");
      return true;
    }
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
      `<li><strong>${esc(item.name)}</strong>${window.GameItems.originalBadge(item)}
        <small>${esc(item.desc || item.tier)}</small></li>`).join("") + "</ul>" : "";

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
    } else if (id === "horse") {
      choices.push({ label: "换乘驿马", tag: "10 两", owned: s.storyFlags.postHorse, cost: { silver: 10 },
        effects: [{ type: "setFlag", id: "postHorse" }, { type: "toast", value: "下段陆路行程缩短四分之一。" }] });
    }

    hud().openEventModal({
      variant: "services", badge: service.label, title: poi.name, body,
      choices: choices.map(choice => {
        const check = engine.checkChoice(choice, { poi });
        return {
          ...choice, disabled: !here || !!choice.owned || !check.ok,
          tag: !here ? "抵达后可用" : check.ok ? choice.tag : check.message,
          onClick() {
            if (gs().get().currentPoiId !== poi.id) return;
            const result = engine.runChoice(choice, { poi, reason: service.label });
            if (!result.ok) hud().toast(result.message);
            else if (choice.item && id !== "library") hud().toast("已取得「" + choice.item.name + "」");
            if (!result.samsaraTrigger && id !== "spar") openService(poi, id);
          }
        };
      }).concat({ label: "返回据点服务", icon: "back", onClick: () => openPoiServices(poi.id) })
    });
    return true;
  }

  function serviceForBuilding(poi, building) {
    const name = building.name || "";
    const patterns = tierOf(poi) === "sect"
      ? [["library", /藏经|藏书|藏剑/], ["spar", /罗汉堂|演武/], ["sectPharmacy", /药/],
        ["rest", /杂役院|弟子道院|静室|禅房/], ["steward", /戒律院|方丈院|执事/]]
      : [["inn", /客栈|酒楼|春风楼|英雄楼|安泰楼|天香楼|宿园|会馆/],
        ["post", /驿馆|驿站/], ["pharmacy", /药王|药铺|药堂|医馆|郎中/],
        ["trade", /商行|商会|黑市|拍卖|总栈|坊市|当铺/], ["goods", /杂货/], ["weapons", /兵器铺/]];
    return patterns.find(([id, pattern]) => pattern.test(name) && getServicesForPoi(poi).some(service => service.id === id))?.[0];
  }

  window.GameServices = { getServicesForPoi, openPoiServices, getShopStock, openService, serviceForBuilding };
})();
