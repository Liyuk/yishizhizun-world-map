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

  const COSMIC_ENDGAME_NPCS = new Set([
    "天帝","青帝","元始天尊","灵宝天尊","道德天尊","阿难","魔佛阿难","六道轮回之主",
    "无生老母","金皇","妖皇","伏羲","女娲","菩提","道尊","佛祖","阿弥陀佛","如来",
    "接引","准提","西王母","玉皇","截教教主","通天教主","太上老君","广成子","南华","魔皇","天尊","古佛"
  ]);

  function getPoiTone(poi) {
    if (!poi) return "city";
    const id = String(poi.id || "");
    const reg = String(poi.region_id || "");
    const name = String(poi.name || "");
    const fac = String(poi.faction || "");
    if (reg === "multiverse_samsara" || id === "poi_ms_plaza") return "samsara";
    if (reg === "multiverse_earth" || id === "poi_me_city") return "earth";
    if (reg === "heaven_nine_layers" || reg === "sw_xiyou_tianting") return "heaven";
    if (reg === "underworld_jiuyou" || reg === "sw_jiuyou_mochao") return "underworld";
    if (id === "poi_sw_xiyou_lingshan_daxiong" || id === "poi_longtai" || id === "poi_haiyan" || id === "poi_bomi" || id === "poi_lingshan_ruin" || poi.category === "dungeon") return "dungeon_ruin";
    if (/血衣教|修罗寺|欢喜庙|生死无常宗|魔土|邪岭|白骨教/.test(name + fac)) return "evil_sect";
    if (/少林|金刚寺|兰柯寺|水月庵|圆觉寺|影华庵|慈安寺/.test(name + fac)) return "buddhist";
    if (/玉虚宫|玄天宗|纯阳宗|真武派|洗剑阁|浣花剑派|天命观|护国观|玉清宫|雪山派/.test(name + fac)) return "taoist";
    if (id === "poi_shendu" || id === "poi_changle" || id === "poi_jinzhang") return "imperial";
    if (reg === "zone_hanhai" || /鱼海|流沙|堪离|金裟|哈勒|贪汗|玉门/.test(name)) return "desert";
    return "city";
  }

  function getServicesForPoi(poi) {
    const tone = getPoiTone(poi);
    if (tone === "samsara") {
      return [
        { id: "rest", label: "白玉广场静息", icon: "meditate", hint: "广场严禁私斗 · 调息整备" },
        { id: "library", label: "善功碑参悟", icon: "book", hint: "研习已录功法" }
      ];
    }
    if (tone === "earth") {
      return [
        { id: "rest", label: "现世定心", icon: "meditate", hint: "回溯本我 · 调息" }
      ];
    }
    if (tone === "heaven" || tone === "underworld" || tone === "dungeon_ruin") {
      return [
        { id: "rest", label: tone === "underworld" ? "煞隙避风调息" : "秘境残壁调息", icon: "meditate", hint: "整备气血内息" },
        { id: "library", label: "残碑古纹悟道", icon: "book", hint: "参悟遗留法理" }
      ];
    }
    if (tone === "evil_sect") {
      return [
        { id: "spar", label: "破阵剿邪", icon: "battle", hint: "实战清剿邪修" },
        { id: "rest", label: "暗处调息", icon: "meditate", hint: "暂避锋芒恢复状态" }
      ];
    }
    return (tiers[tierOf(poi)] || []).map(id => {
      const [label, icon] = definitions[id];
      const shaolinLabel = poi.id === "poi_shaolin" && { rest: "禅房", spar: "罗汉堂" }[id];
      const buddhistLabel = tone === "buddhist" && { rest: "客僧禅房", sectPharmacy: "药王院", library: "藏经阁", steward: "知客执事", spar: "武僧演武场" }[id];
      const taoistLabel = tone === "taoist" && { rest: "静修丹房", sectPharmacy: "丹阁", library: "道藏剑阁", steward: "观中执事", spar: "试剑演武台" }[id];
      const custom = shaolinLabel || buddhistLabel || taoistLabel || label;
      return { id, label: custom, icon, hint: serviceHints[id] || custom };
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
    if (!poi) return false;
    const gt = window.GameTowns;
    if (gt && !gt.isLoaded()) {
      gt.ensureLoaded().then(() => openPoiServices(poiId));
      return true;
    }
    const town = gt ? gt.getTown(poiId, gs().get()) : null;
    const isWild = Boolean(town && town.tier === "wild_menu");
    const wildEvents = isWild ? (town.events || []) : [];
    const services = getServicesForPoi(poi);
    if (!services.length && !wildEvents.length) return false;
    const here = gs().get().currentPoiId === poiId;
    const esc = hud().escapeHtml;
    let bodyHtml = here ? "" : "<p class='service-lock-hint'>抵达后方可使用</p>";
    if (isWild && town.rumors && town.rumors.length) {
      const rm = town.rumors[0];
      bodyHtml += "<p class='town-wild-rumor-box'><span class='town-rumor-tag'>" + esc(rm.tag || "见闻") + "</span>" + esc(rm.text) + "</p>";
    }
    const wildChoices = (here && wildEvents.length) ? wildEvents.map(ev => ({
      label: ev.title,
      icon: "compass",
      tag: ev.doneToday ? "今日已了" : (ev.tag || "同人原创"),
      disabled: ev.doneToday,
      onClick: () => window.GameTownView && window.GameTownView.openTownEventModal(poi.id, ev.id, () => openPoiServices(poi.id))
    })) : [];
    const baseHereChoices = here ? (
      isWild ? wildChoices.concat(hanhaiChoicesFor(poi, null)) :
      [{ label: "地域特产商行（跑商买卖）", icon: "silver", tag: "低买高卖", onClick: () => window.GameTrade && window.GameTrade.openMarketModal(poi.id, () => openPoiServices(poi.id)) }]
        .concat(window.GameTaiko && window.GameTaiko.isBoardEligiblePoi(poi) ? [{ label: "城镇委托板（接取 / 交差）", icon: "scroll", tag: "每3日刷新", onClick: () => window.GameTaiko.openCommissionBoard(poi.id, () => openPoiServices(poi.id)) }] : [])
        .concat(hanhaiChoicesFor(poi, null))
    ) : [];
    hud().openEventModal({
      variant: "services", title: poi.name,
      body: bodyHtml,
      choices: baseHereChoices.concat(services.map(service => ({
        ...service, disabled: !here, onClick: () => openService(poi, service.id)
      })).concat(here ? [] : [{
        label: "启程前往", icon: "compass",
        onClick: () => window.GameRouter.go("map", { poiId, openDrawer: true, travel: true })
      }]))
    });
    return true;
  }

  function openService(poi, id) {
    const service = getServicesForPoi(poi).find(entry => entry.id === id);
    if (!service || gs().get().currentPoiId !== poi.id) return false;
    const tone = getPoiTone(poi);
    const toneAttendants = {
      samsara: {
        rest: ["白玉广场光柱", "六道广场严禁私斗。静立光柱之畔，可平复伤势、整备真气。"],
        library: ["善功碑", "碑文映照诸天功法至理，静观片刻自有所悟。"]
      },
      earth: {
        rest: ["现世烟雨锚点", "远离刀光剑影，于熟悉红尘中守住本我心神。"]
      },
      heaven: {
        rest: ["太古天庭残壁", "残存仙灵之气萦绕断柱之间，可暂借打坐调息。"],
        library: ["天庭残碑", "碑面刻着破碎的太古仙道符纹，凝神参悟大有裨益。"]
      },
      underworld: {
        rest: ["九幽煞隙避风处", "寻得一处灵脉残缝避开血海煞潮，运转功法稳住气血。"],
        library: ["幽冥古刻", "赤黑石壁残留着九幽魔道与地藏法理的印记，谨慎体悟。"]
      },
      dungeon_ruin: {
        rest: ["秘境隐蔽石室", "石室尚存前人禁制余韵，可暂作落脚调息之所。"],
        library: ["秘境残碑", "古碑斑驳，字迹间隐约透出上古武道意韵。"]
      },
      evil_sect: {
        spar: ["邪派护法暗哨", "魔道巢穴危机四伏，既已现身，唯有以战破邪！"],
        rest: ["暗处藏身点", "暂避邪修耳目，运功疗伤以备再战。"]
      }
    };
    const [title, greeting, name] = (poi.id === "poi_shaolin" && shaolinAttendants[id]) || (toneAttendants[tone] && toneAttendants[tone][id]) || attendants[id];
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

    if (id === "goods" && window.GameTrade && window.GameTrade.isExpansionShop(poi.id)) {
      const expansion = window.GameTrade.expansionShop(poi.id);
      body = expansion.html + body;
      choices.unshift(expansion.choice);
    }

    hud().openEventModal({
      variant: "services", badge: service.label, title: poi.name, body, npc,
      choices: choices.map(choice => {
        const check = engine.checkChoice(choice, { poi });
        return {
          ...choice, disabled: !!choice.owned || (choice.expansionPurchase && choice.disabled) || !check.ok,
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


  /* =========================================================
   * Reusable Custom Living Anchors (衣 / 食 / 住 / 行) per L2
   * ========================================================= */
  const L2_CUSTOM_ANCHORS = {
    poi_shaolin: [
      { id: "sl_living_yi",   tag: "衣", name: "执事库房", u: 0.80, v: 0.50, hint: "兵器防具·典当", kind: "yi" },
      { id: "sl_living_shi",  tag: "食", name: "大斋堂",   u: 0.75, v: 0.65, hint: "素斋·一键满干粮", kind: "shi" },
      { id: "sl_living_zhu",  tag: "住", name: "客僧禅房", u: 0.68, v: 0.78, hint: "免费歇息·候天色", kind: "zhu" },
      { id: "sl_living_xing", tag: "行", name: "山门驿道", u: 0.48, v: 0.85, hint: "路程估算·出山", kind: "xing" }
    ]
  };

  function npcOf(title, greeting, icon, canonName) {
    const ch = canonName && window.WIKI_DATA?.characters?.find(c => c.name === canonName);
    return { title, greeting, icon: icon || "scroll", portrait: ch?.portrait || "" };
  }

  function discountPrice(base) {
    const d = gs().getShopDiscount ? gs().getShopDiscount() : 1;
    return Math.max(1, Math.round(base * d));
  }

  function discountLabel() {
    const info = gs().getSectRankInfo ? gs().getSectRankInfo() : null;
    if (!info || info.discount >= 1) return "无阶位折扣";
    return info.current.name + " · " + Math.round(info.discount * 10) + "折";
  }

  function hurtPartsList(s) {
    const parts = s.parts || s.battle?.left?.parts || {};
    const names = { head: "头", chest: "胸", belly: "腹", hand: "手", foot: "足" };
    return Object.entries(parts).filter(([, v]) => Number(v) > 0).map(([k, v]) => (names[k] || k) + "伤" + v);
  }

  function bumpTechniquePractice(amount, slotFilter) {
    const s = gs().get();
    const eq = s.equippedTechniques || {};
    const keys = slotFilter ? [slotFilter].filter(k => eq[k]) : Object.values(eq).filter(Boolean);
    const list = keys.length ? [...new Set(keys)] : (gs().listPracticeTechniques() || []).slice(0, 1).map(t => t.id || t.name);
    if (!list.length) return { ok: false, message: "尚未习得可研习功法" };
    const next = Object.assign({}, s.techniquePractice || {});
    let targetName = "";
    list.forEach((entry, idx) => {
      const m = gs().getTechnique(entry);
      const id = m?.id || (typeof entry === "string" ? entry : entry.id || entry.name);
      if (idx === 0) targetName = m?.name || id;
      next[id] = Math.min(100, (Number(next[id]) || 0) + amount);
    });
    gs().set({ techniquePractice: next });
    return { ok: true, name: targetName, count: list.length };
  }

  function startShaolinBattle(poi, opts) {
    const s = gs().get();
    const o = opts || {};
    window.GameHUD.closeEventModal();
    const missionCtx = o.questId
      ? { type: "quest_boss", questId: o.questId, poiId: poi.id, bossName: o.enemyName || "外院武僧", victorySummary: o.onWinSummary || "" }
      : { type: "sect_spar", poiId: poi.id };
    window.GameRouter.go("battle", Object.assign({
      mode: o.questId ? "campaign" : "free",
      poiId: poi.id,
      leftId: s.protagonistId,
      sparIntensity: o.sparIntensity || "peer",
      foeName: o.enemyName || undefined,
      missionContext: missionCtx
    }, o));
  }

  /* =========================================================
   * Custom Living Anchors (衣 / 食 / 住 / 行) Modals
   * ========================================================= */
  function settlementStyle(poi) {
    if (!poi) return "city";
    if (poi.id === "poi_shaolin") return "shaolin";
    const tone = getPoiTone(poi);
    if (tone === "dungeon_ruin" || tone === "heaven" || tone === "underworld" || tone === "evil_sect") return "ruin";
    if (tone === "buddhist") return "buddhist";
    if (tone === "taoist") return "taoist";
    if (tone === "desert") return "desert";
    if (poi.category === "sect" || tierOf(poi) === "sect") return "sect";
    return "city";
  }

  const CUSTOM_ANCHOR_CACHE = {};
  const PERIMETER_SLOTS = [
    [0.84, 0.82], [0.68, 0.84], [0.32, 0.84], [0.16, 0.82],
    [0.88, 0.66], [0.88, 0.48], [0.88, 0.30], [0.12, 0.66],
    [0.12, 0.48], [0.12, 0.30], [0.50, 0.88], [0.22, 0.16],
    [0.78, 0.16], [0.86, 0.18], [0.14, 0.18], [0.40, 0.88],
    [0.60, 0.88], [0.90, 0.76], [0.10, 0.76], [0.90, 0.38], [0.10, 0.38]
  ];

  function buildCustomAnchorsForPoi(poiId) {
    if (L2_CUSTOM_ANCHORS[poiId]) return L2_CUSTOM_ANCHORS[poiId];
    if (CUSTOM_ANCHOR_CACHE[poiId]) return CUSTOM_ANCHOR_CACHE[poiId];
    const wd = window.WORLD_DATA;
    const im = wd?.interior_maps?.[poiId];
    if (!im) return [];
    const poi = (wd?.pois || []).find(p => p.id === poiId) || { id: poiId, name: im.title || poiId };
    const style = settlementStyle(poi);
    const templates = {
      buddhist: [
        { tag: "衣", name: "寺内库房", hint: "僧衣兵刃·折银", kind: "yi" },
        { tag: "食", name: "佛门大斋堂", hint: "素斋·免费满干粮", kind: "shi" },
        { tag: "住", name: "客僧禅房", hint: "挂单调息·候天色", kind: "zhu" },
        { tag: "行", name: "山门石阶", hint: "路程估算·下山", kind: "xing" }
      ],
      taoist: [
        { tag: "衣", name: "器阁剑库", hint: "剑器道袍·折银", kind: "yi" },
        { tag: "食", name: "道观清斋", hint: "辟谷丹粮·满干粮", kind: "shi" },
        { tag: "住", name: "静修丹房", hint: "打坐调息·候天色", kind: "zhu" },
        { tag: "行", name: "山门玉阶", hint: "路程估算·出山", kind: "xing" }
      ],
      sect: [
        { tag: "衣", name: "执事库房", hint: "兵器防具·折银", kind: "yi" },
        { tag: "食", name: "门派膳堂", hint: "清膳·一键满干粮", kind: "shi" },
        { tag: "住", name: "客院静室", hint: "歇息疗伤·听传闻", kind: "zhu" },
        { tag: "行", name: "山门驿道", hint: "路程估算·下山", kind: "xing" }
      ],
      desert: [
        { tag: "衣", name: "沙海商坊", hint: "兵甲采买·典当", kind: "yi" },
        { tag: "食", name: "胡饼茶肆", hint: "大漠补给·满干粮", kind: "shi" },
        { tag: "住", name: "大漠客栈", hint: "歇息疗伤·听传闻", kind: "zhu" },
        { tag: "行", name: "驼队驿站", hint: "路程估算·启程", kind: "xing" }
      ],
      ruin: [
        { tag: "衣", name: "秘境整备点", hint: "兵甲修整·清理遗物", kind: "yi" },
        { tag: "食", name: "清泉干粮点", hint: "灵泉分装·满干粮", kind: "shi" },
        { tag: "住", name: "隐蔽石室", hint: "结界调息·候天色", kind: "zhu" },
        { tag: "行", name: "古阵界门", hint: "感应界门·撤离", kind: "xing" }
      ],
      city: [
        { tag: "衣", name: "兵器衣坊", hint: "兵甲采买·典当", kind: "yi" },
        { tag: "食", name: "茶饭酒肆", hint: "热食·一键满干粮", kind: "shi" },
        { tag: "住", name: "迎客栈房", hint: "歇息疗伤·听传闻", kind: "zhu" },
        { tag: "行", name: "城门车马行", hint: "路程估算·出城", kind: "xing" }
      ]
    };
    const specs = templates[style] || templates.city;
    const occupied = (im.buildings || []).map(b => [Number(b.u) || 0.5, Number(b.v) || 0.5]);
    const placed = [];
    for (const sp of specs) {
      let best = PERIMETER_SLOTS[0];
      let bestMinDist = -1;
      for (const cand of PERIMETER_SLOTS) {
        let minD = 99;
        for (const [ox, oy] of occupied) {
          const d = Math.hypot(cand[0] - ox, cand[1] - oy);
          if (d < minD) minD = d;
        }
        if (minD > bestMinDist) {
          bestMinDist = minD;
          best = cand;
        }
      }
      occupied.push(best);
      placed.push({
        id: poiId + "_living_" + sp.kind,
        tag: sp.tag,
        name: sp.name,
        u: best[0],
        v: best[1],
        hint: sp.hint,
        kind: sp.kind
      });
    }
    CUSTOM_ANCHOR_CACHE[poiId] = placed;
    return placed;
  }

  function nearbyRoutesForPoi(poi) {
    const wd = window.WORLD_DATA;
    if (!wd || !poi) return [];
    const poisById = new Map((wd.pois || []).map(p => [p.id, p]));
    const out = [];
    const seen = new Set([poi.id]);
    for (const rt of (wd.routes || [])) {
      const otherId = rt.from === poi.id ? rt.to : rt.to === poi.id ? rt.from : null;
      if (!otherId || seen.has(otherId)) continue;
      const other = poisById.get(otherId);
      if (!other || other.plane !== "real") continue;
      seen.add(otherId);
      const est = window.GameMap?.estimateTravel?.(poi.id, otherId);
      const li = est?.li || Math.round((rt.travel_days || 1.5) * 120);
      const cost = est?.rations || Math.max(1, Math.round(li / 70));
      out.push({ name: other.name, dist: "约 " + li + " 里", cost });
      if (out.length >= 4) break;
    }
    if (!out.length) {
      return [
        { name: "莲台山·少林寺", dist: "官道可达", cost: 4 },
        { name: "神都（大晋皇城）", dist: "官道可达", cost: 5 }
      ];
    }
    return out;
  }

  function openCustomAnchor(poi, anchor) {
    if (!poi || !anchor) return false;
    const s = gs().get();
    const esc = hud().escapeHtml;
    const style = settlementStyle(poi);
    const isShaolin = style === "shaolin";
    const isFriendlySect = isShaolin || style === "sect" || style === "buddhist" || style === "taoist"; const isRuin = style === "ruin";
    const rankInfo = gs().getSectRankInfo ? gs().getSectRankInfo() : { current: { name: "杂役僧" }, discount: 1, contrib: s.sectContrib || 0 };
    const returnLabel = isShaolin ? "返回少林全图" : ("返回" + (poi.name || "内城") + "全图");

    if (anchor.kind === "yi") {
      const gearCatalog = [
        ["orig_wood_staff", 24],
        ["orig_river_blade", 28],
        ["orig_reed_sword", 45],
        ["orig_reed_armor", 40]
      ];
      const gearStock = gearCatalog.map(([id, basePrice]) => {
        const item = window.GameItems?.getItem(id);
        return item ? { item, price: discountPrice(basePrice), basePrice } : null;
      }).filter(Boolean);
      const eqCounts = {};
      Object.values(s.equipment || {}).forEach(id => { if (id) eqCounts[id] = (eqCounts[id] || 0) + 1; });
      const spareCount = (s.inventory || []).reduce((acc, row) => {
        const it = window.GameItems?.getItem(row.id);
        if (!it || (it.category !== "weapon" && it.category !== "armor")) return acc;
        return acc + Math.max(0, (row.qty || 0) - (eqCounts[row.id] || 0));
      }, 0);

      const stockHtml = gearStock.map(({ item, price }) =>
        '<li><img class="service-item-thumb" src="' + itemArtUrl(item) + '" alt="" loading="lazy">' +
        '<div class="service-item-copy"><strong>' + esc(item.name) + '</strong><small>' + esc(item.desc || item.tier || "") + ' · 现价 ' + price + ' 两</small></div></li>'
      ).join("");
      const descLine = isShaolin
        ? "执事库房专司门内兵刃护甲采买与冗余战利品典当（按原价 50% 回收银两）。"
        : (esc(poi.name) + "·" + esc(anchor.name) + "专营江湖兵刃、防具采买与战利品典当（按原价 50% 回收银两）。");
      const body = "<p>" + descLine + "</p>" +
        '<p class="party-card-sub">当前阶位：<strong>' + esc(rankInfo.current.name) + '</strong>（' + esc(discountLabel()) + '） · 银两 <strong>' + (s.silver ?? 0) + '</strong> 两 · 可典当装备 <strong>' + spareCount + '</strong> 件</p>' +
        '<ul class="service-stock">' + stockHtml + '</ul>';

      const choices = gearStock.map(({ item, price }) => ({
        label: "购置 · " + item.name, icon: item.category === "armor" ? "guard" : "blade",
        tag: price + " 两", disabled: (s.silver || 0) < price,
        onClick() {
          if (window.GameTrade && !window.GameTrade.checkFit(item.id, 1)) return;
          if (!gs().spendSilver(price, anchor.name + "购置 " + item.name)) return hud().toast("银两不足");
          gs().addItem(item.id, 1, anchor.name);
          hud().toast("已购置「" + item.name + "」");
          openCustomAnchor(poi, anchor);
        }
      }));
      choices.push({
        label: "地域特产商行（跑商买卖）", icon: "silver", tag: "低买高卖",
        onClick() { window.GameTrade && window.GameTrade.openMarketModal(poi.id, () => openCustomAnchor(poi, anchor)); }
      });
      choices.push({
        label: "一键典当多余装备（50% 银两回收）", icon: "silver",
        tag: spareCount > 0 ? "可典当 " + spareCount + " 件" : "暂无多余装备",
        disabled: spareCount <= 0,
        onClick() {
          const res = gs().sellAllSpareGear();
          hud().toast(res.message);
          openCustomAnchor(poi, anchor);
        }
      });
      choices.push({
        label: "打开行囊装配查看", icon: "codex", tag: "卷册",
        onClick() { window.GameHUD.closeEventModal(); window.GameRouter.go("codex", { tab: "inventory" }); }
      });
      choices.push({ label: returnLabel, icon: "back", onClick: () => window.GameHUD.closeEventModal() });

      hud().openEventModal({
        variant: "services",
        badge: "衣 · " + anchor.name,
        title: isShaolin ? "少林执事库房" : (poi.name + " · " + anchor.name),
        npc: (isShaolin || style === "buddhist")
          ? npcOf("库房执事僧", "兵器趁手、僧衣坚韧，方好下山历练；多余战利品亦可在此折银。", "blade")
          : style === "taoist"
            ? npcOf("器阁执事道人", "道友兵甲若需修整，本阁制式剑器与护身法衣尽可取用。", "blade")
            : isRuin
              ? npcOf("秘境石龛遗存", "此处留有前代探险者遗落的兵甲与整备器具，可自行拾取整理。", "blade")
              : npcOf(anchor.name + "掌柜", "远行江湖，兵甲须得趁手。多余战利品尽可在此一键典当折银。", "blade"),
        body, choices
      });
      return true;
    }

    if (anchor.kind === "shi") {
      const curRations = gs().getItemQty(food);
      const missing = Math.max(0, 10 - curRations);
      const refillCost = isFriendlySect ? 0 : Math.max(2, discountPrice(missing * 2));
      const mealCost = isFriendlySect ? 0 : discountPrice(6);
      const body = "<p>" + (isShaolin
        ? "少林大斋堂晨钟暮鼓供养素斋，本门弟子远行前可<strong>一键免费补满干粮</strong>，无须繁琐逐份购置。"
        : (esc(poi.name) + "·" + esc(anchor.name) + "备有热食与远行干粮，支持<strong>一键补满干粮</strong>，省去逐份采购之苦。")) + "</p>" +
        '<p class="party-card-sub">当前干粮：<strong>' + curRations + '</strong> 份 · 银两 <strong>' + (s.silver ?? 0) + '</strong> 两 · 气血 <strong>' + s.outerHp + "/" + (s.outerMax || 100) + '</strong> · 内息 <strong>' + s.innerHp + "/" + (s.innerMax || 100) + '</strong></p>';
      const choices = [
        {
          label: isFriendlySect ? "一键免费领满干粮（补满至 10 份）" : "一键补满远行干粮（补满至 10 份）",
          icon: "rations",
          tag: missing <= 0 ? "已备足 10 份" : (isFriendlySect ? ("免费 · +" + missing + " 份") : (refillCost + " 两 · +" + missing + " 份")),
          disabled: missing <= 0 || (!isFriendlySect && (s.silver || 0) < refillCost),
          onClick() {
            if (!isFriendlySect) {
              if (window.GameTrade && !window.GameTrade.checkFit(food, missing)) return;
              if (!gs().spendSilver(refillCost, anchor.name + "一键补满干粮")) return hud().toast("银两不足");
              gs().addItem(food, missing, anchor.name);
              hud().toast("已一键补满干粮至 10 份（花费 " + refillCost + " 两）");
            } else {
              const res = gs().refillRationsFree(10);
              hud().toast(res.message);
            }
            openCustomAnchor(poi, anchor);
          }
        },
        {
          label: isFriendlySect ? "堂前用素斋（免费恢复状态）" : "堂前用热食（恢复 50% 气血内息）",
          icon: "meditate",
          tag: isFriendlySect ? "免费 · 气血内息 +50%" : (mealCost + " 两 · +50%"),
          disabled: !isFriendlySect && (s.silver || 0) < mealCost,
          onClick() {
            if (!isFriendlySect && !gs().spendSilver(mealCost, anchor.name + "用膳")) return hud().toast("银两不足");
            gs().applyHeal({ healOuter: Math.round((s.outerMax || 100) * 0.5), healInner: Math.round((s.innerMax || 100) * 0.5), restoreBreath: 50 });
            hud().toast("用过一餐热食，气血与内息舒泰许多");
            openCustomAnchor(poi, anchor);
          }
        },
        {
          label: "额外打包远行干粮（+5 份）", icon: "silver", tag: discountPrice(10) + " 两",
          disabled: (s.silver || 0) < discountPrice(10),
          onClick() {
            const p = discountPrice(10);
            if (window.GameTrade && !window.GameTrade.checkFit(food, 5)) return;
            if (!gs().spendSilver(p, anchor.name + "打包干粮")) return hud().toast("银两不足");
            gs().addItem(food, 5, "打包干粮");
            hud().toast("已额外打包干粮 ×5（现存 " + gs().getItemQty(food) + " 份）");
            openCustomAnchor(poi, anchor);
          }
        }
      ];
      if (!isFriendlySect && curRations < 2) {
        choices.push({
          label: "讨碗免费清茶糙饼（救急 +2 份干粮）", icon: "rations", tag: "免费救急",
          onClick() {
            gs().addItem(food, 2, "江湖救急干粮");
            hud().toast("店家见你囊中羞涩，顺手赠了 2 份干粮");
            openCustomAnchor(poi, anchor);
          }
        });
      }
      if (isShaolin && window.GameStoryDirector?.getShaolinStoryActions) {
        const slActs = window.GameStoryDirector.getShaolinStoryActions(poi, anchor.id, s, { reopen: () => openCustomAnchor(poi, anchor) });
        if (slActs.length) choices.unshift(...slActs);
      }
      choices.push({ label: returnLabel, icon: "back", onClick: () => window.GameHUD.closeEventModal() });
      hud().openEventModal({
        variant: "services",
        badge: "食 · " + anchor.name,
        title: isShaolin ? "少林大斋堂" : (poi.name + " · " + anchor.name),
        npc: (isShaolin || style === "buddhist")
          ? npcOf("斋堂火工僧", "施主辛苦，寺内素斋清净无荤腥，远行干粮自取便是。", "rations")
          : style === "taoist"
            ? npcOf("道观司膳道童", "道友请用清茶辟谷饼，下山干粮亦已备妥。", "rations")
            : isRuin
              ? npcOf("灵泉残碑", "清泉甘冽无毒，可就地分装饮水并清点随身干粮。", "rations")
              : npcOf(anchor.name + "伙计", "客官里边请！热饭热汤管够，远行干粮也能一键备齐。", "rations"),
        body, choices
      });
      return true;
    }

    if (anchor.kind === "zhu") {
      const hurt = hurtPartsList(s);
      const restCost = isFriendlySect ? 0 : discountPrice(8);
      const body = "<p>" + (isShaolin
        ? "客僧禅房清净无扰，免费挂单歇息即可回满气血、内息与护体真气，并平复一般轻伤。"
        : (esc(poi.name) + "·" + esc(anchor.name) + "清净安稳，歇息一时辰即可回满气血、内息与护体真气，并平复一般轻伤。")) + "</p>" +
        '<p class="party-card-sub">当前状态：' + (hurt.length ? "负伤（" + esc(hurt.join("、")) + "）" : "周身无碍") + ' · 银两 <strong>' + (s.silver ?? 0) + '</strong> 两 · 气血 <strong>' + s.outerHp + "/" + (s.outerMax || 100) + '</strong> · 内息 <strong>' + s.innerHp + "/" + (s.innerMax || 100) + '</strong></p>';
      const choices = [
        {
          label: isFriendlySect ? "挂单歇息（回满全状态 + 疗轻伤）" : "上房歇息（回满全状态 + 疗轻伤）",
          icon: "inn",
          tag: restCost ? (restCost + " 两 · 1 时辰") : "免费 · 1 时辰",
          disabled: restCost > 0 && (s.silver || 0) < restCost,
          onClick() {
            if (restCost > 0 && !gs().spendSilver(restCost, anchor.name + "歇息")) return hud().toast("银两不足");
            gs().applyHeal({ healOuter: 9999, healInner: 9999, restoreBreath: 100, healPart: 99 });
            gs().advanceTime(1, anchor.name + "歇息");
            hud().toast("于" + anchor.name + "安歇一时辰，气血、内息、护体俱已回满");
            openCustomAnchor(poi, anchor);
          }
        },
        {
          label: "静坐调息（免费恢复 50% 状态 · 2 时辰）", icon: "meditate", tag: "免费 · 2 时辰",
          onClick() {
            gs().applyHeal({
              healOuter: isFriendlySect ? 9999 : Math.round((s.outerMax || 100) * 0.5),
              healInner: isFriendlySect ? 9999 : Math.round((s.innerMax || 100) * 0.5),
              restoreBreath: 100,
              healPart: isFriendlySect ? 99 : 1
            });
            gs().advanceTime(2, anchor.name + "静坐");
            hud().toast("静坐两时辰，心神澄明，真气圆融");
            openCustomAnchor(poi, anchor);
          }
        },
        {
          label: "过日候天色（推进 1 日 · 刷新天候与商市）", icon: "compass", tag: "1 日",
          onClick() {
            gs().advanceShichen(12);
            if (window.GameWeather && window.GameWeather.rollForCurrentPoi) window.GameWeather.rollForCurrentPoi();
            if (window.GameHUD?.render) window.GameHUD.render();
            hud().toast("一宿安歇，天色已明，城中行情与天候随之更迭");
            openCustomAnchor(poi, anchor);
          }
        },
        {
          label: "向掌柜/知客打听江湖传闻", icon: "scroll", tag: "风闻",
          onClick() {
            const rumors = [
              "近来官道商旅往来频繁，各城特产行情常随天时起落，跨区贩运最易获利。",
              "传闻六道轮回光柱每过数日便会降下新敕令，入界前最好备齐干粮与疗伤丹药。",
              "江湖中人切磋较技最忌急躁，待内息圆融、功法纯熟再行破境方能稳妥。",
              "听说东海、西域与南荒各地风物迥异，若遇黄沙暴或瘴气，不妨先在客栈暂避一日。",
              "此地风平浪静，往来侠客多在演武场或酒肆茶楼落脚，偶有高手愿拆招指点。"
            ];
            const pick = rumors[(Number(gs().get().day) || 1 + String(poi.id || "").length) % rumors.length];
            hud().toast("【风闻】" + pick);
          }
        },
        { label: returnLabel, icon: "back", onClick: () => window.GameHUD.closeEventModal() }
      ];
      if (isShaolin && window.GameStoryDirector?.getShaolinStoryActions) {
        const slActs = window.GameStoryDirector.getShaolinStoryActions(poi, anchor.id, s, { reopen: () => openCustomAnchor(poi, anchor) });
        if (slActs.length) choices.unshift(...slActs);
      }
      hud().openEventModal({
        variant: "services",
        badge: "住 · " + anchor.name,
        title: isShaolin ? "客僧禅房" : (poi.name + " · " + anchor.name),
        npc: isShaolin
          ? npcOf("知客僧 · 真永", "禅房已扫净，且放下行囊歇息片刻，养足精神再行。", "inn", "真永")
          : npcOf(anchor.name + "掌柜", "上房已备妥热茶，且放下行囊歇息养神，亦可趁此时记下江湖行程。", "inn"),
        body, choices
      });
      return true;
    }

    if (anchor.kind === "xing") {
      const curRations = gs().getItemQty(food);
      const routes = isShaolin
        ? [
            { name: "洛阳城", dist: "约 120 里", cost: 2 },
            { name: "神都（大晋皇城）", dist: "约 260 里", cost: 4 },
            { name: "江东 · 茂陵", dist: "约 420 里", cost: 6 },
            { name: "江南 · 洗剑阁", dist: "约 560 里", cost: 8 }
          ]
        : nearbyRoutesForPoi(poi);
      const routeHtml = routes.map(r =>
        '<li><div class="service-item-copy"><strong>' + esc(r.name) + '</strong>' +
        '<small>' + esc(r.dist) + ' · 预估消耗干粮 ' + r.cost + ' 份（' + (curRations >= r.cost ? "干粮充足" : "建议补给") + '）</small></div></li>'
      ).join("");
      const shiAnchor = getCustomAnchors(poi.id).find(a => a.kind === "shi");
      const body = "<p>自" + esc(poi.name) + "启程即入大晋驿路江湖。远行按路程自动扣减干粮；若干粮不足，可先赴「食 · " + esc(shiAnchor?.name || "酒楼") + "」一键补满。</p>" +
        '<p class="party-card-sub">行囊现存干粮：<strong>' + curRations + '</strong> 份</p>' +
        '<ul class="service-stock">' + routeHtml + '</ul>';
      const choices = [
        {
          label: isShaolin ? "一键出山 · 踏入真实界大地图" : "启程离城 · 返回真实界大地图",
          icon: "map", tag: "前往大地图",
          onClick() {
            window.GameHUD.closeEventModal();
            window.GameMap?.exitL2?.(poi.id, false);
          }
        },
        {
          label: "先去「" + (shiAnchor?.name || "食铺") + "」补满干粮", icon: "rations",
          tag: curRations >= 10 ? "已满 10 份" : "一键补给",
          onClick() {
            if (shiAnchor) openCustomAnchor(poi, shiAnchor);
          }
        },
        { label: "留在" + (poi.name || "此地"), icon: "back", onClick: () => window.GameHUD.closeEventModal() }
      ];
      hud().openEventModal({
        variant: "services",
        badge: "行 · " + anchor.name,
        title: isShaolin ? "少林山门驿道" : (poi.name + " · " + anchor.name),
        npc: npcOf(isShaolin ? "驿道脚夫" : "车马行管事", "官道水路四通八达，备足干粮便好启程上路。", "compass"),
        body, choices
      });
      return true;
    }
    return false;
  }

  /* =========================================================
   * ALL 15 Shaolin Canon Building Interactions (ZERO dead pins)
   * ========================================================= */
  const SHAOLIN_HINTS = {
    sl_gate: "巡守·打听·出山",
    sl_zayi: "跑腿赚银·贡献",
    sl_yanwu: "切磋·越阶试炼",
    sl_wuseng: "拆招·体魄操练",
    sl_jielv: "功过·缉邪差事",
    sl_daxiong: "主线·礼佛静心",
    sl_fangzhang: "阶位晋升·同行",
    sl_luohan: "罗汉阵·护体",
    sl_bore: "参悟·功法提速",
    sl_cangjing: "兑换秘籍·借阅",
    sl_puti: "破境答疑·高阶",
    sl_pagoda: "调息·佛缘奇遇",
    sl_yaowang: "折扣丹药·疗伤",
    sl_cave: "禁地探查·试炼",
    sl_burenlou: "江湖暗线·典当"
  };

  function openShaolinBuilding(poi, building) {
    const id = building.id;
    const s = gs().get();
    const esc = hud().escapeHtml;
    const rankInfo = gs().getSectRankInfo ? gs().getSectRankInfo() : { current: { name: "杂役僧", perk: "" }, next: null, canPromote: false, reason: "", contrib: s.sectContrib || 0 };
    const reopen = () => openShaolinBuilding(poi, building);
    const backChoice = { label: "返回少林全图", icon: "back", onClick: () => window.GameHUD.closeEventModal() };
    const startShaolinStoryBoss = (questId, bossName, realm, weaponKind, sparScale, fieldId, victorySummary) => {
      window.GameMissions?.pinQuest?.(questId);
      window.GameHUD.closeEventModal();
      window.GameRouter.go("battle", {
        mode: "campaign",
        poiId: poi.id,
        fieldId: fieldId || "shaolin",
        foeName: bossName,
        boss: true,
        right: { name: bossName, realm: realm || "蓄气", weaponKind: weaponKind || "blade", boss: true, sparScale: sparScale || 0.85 },
        missionContext: { type: "quest_boss", questId, poiId: poi.id, bossName, victorySummary }
      });
    };
    const shaolinStoryActs = window.GameStoryDirector?.getShaolinStoryActions
      ? window.GameStoryDirector.getShaolinStoryActions(poi, id, s, { reopen, startShaolinBattle, startStoryBoss: startShaolinStoryBoss })
      : [];
    const activeGuide = s.activeQuest && window.GameStoryDirector?.formatGuideText ? window.GameStoryDirector.formatGuideText(s.activeQuest) : "";
    const openShaolinModal = (cfg) => {
      const nextChoices = shaolinStoryActs.length ? [...shaolinStoryActs, ...(cfg.choices || [])] : (cfg.choices || []);
      const guideBar = shaolinStoryActs.length && activeGuide
        ? '<p class="party-card-sub story-guide-banner">当前主线指引：' + esc(activeGuide) + '</p>'
        : '';
      return hud().openEventModal({ ...cfg, body: guideBar + (cfg.body || ""), choices: nextChoices });
    };

    if (id === "sl_gate") {
      const rumors = [
        "听说江东茂陵近来风云涌动，洗剑阁与大江帮皆有弟子出没。",
        "北周与大晋边关暗流渐起，六扇门金章捕头频频南下查案。",
        "江湖传言西域魔门在暗中搜寻前代法身遗蜕，正道诸派已起戒心。"
      ];
      openShaolinModal({
        variant: "services", badge: "少林山门", title: building.name,
        npc: npcOf("迎客知客僧 · 真永", "山门乃少林门户，迎往来香客，亦守莲台安宁。", "compass", "真永"),
        body: '<p>' + esc(building.desc || "石阶千级通山门，晨钟暮鼓声彻四野。") + '</p><p class="party-card-sub">当前银两 ' + (s.silver ?? 0) + ' 两 · 门派贡献 ' + (s.sectContrib ?? 0) + '</p>',
        choices: [
          {
            label: "承接山门巡守差事", icon: "compass", tag: "1 时辰 · +12 两 · +8 贡献",
            onClick() {
              gs().advanceTime(1, "山门巡守");
              gs().addSilver(12, "山门巡守");
              gs().addSectContrib(8, "山门巡守");
              hud().toast("巡视山门石阶无恙，得赏银 12 两、门派贡献 +8");
              reopen();
            }
          },
          {
            label: "向往来行脚客打听大晋传闻", icon: "scroll", tag: "免费 · 江湖情报",
            onClick() {
              const line = rumors[Math.floor(Math.random() * rumors.length)];
              gs().addFactionRep("fac_dajin", 1, "江湖打听");
              hud().toast("传闻：" + line);
              reopen();
            }
          },
          {
            label: "出山赴真实界大地图", icon: "map", tag: "离开少林内图",
            onClick() { window.GameHUD.closeEventModal(); window.GameMap?.exitL2?.("poi_shaolin", false); }
          },
          backChoice
        ]
      });
      return true;
    }

    if (id === "sl_zayi") {
      const day = Math.floor((Number(s.timeShichen) || 0) / 12);
      const claimed = Boolean(s.storyFlags && s.storyFlags.lastRationDay === day);
      openShaolinModal({
        variant: "services", badge: "杂役院", title: building.name,
        npc: npcOf("杂役院执事", "挑水劈柴皆是修行，干完差事银两与贡献一分不少。", "scroll"),
        body: '<p>' + esc(building.desc || "新入门弟子历练之所，日常杂务源源不断，最宜积累银两与门派贡献。") + '</p><p class="party-card-sub">当前银两 ' + (s.silver ?? 0) + ' 两 · 门派贡献 ' + (s.sectContrib ?? 0) + '</p>',
        choices: [
          {
            label: "挑水劈柴跑腿差事", icon: "silver", tag: "1 时辰 · +15 两 · +10 贡献",
            onClick() {
              gs().advanceTime(1, "杂役院跑腿");
              gs().addSilver(15, "杂役院差事");
              gs().addSectContrib(10, "杂役院差事");
              hud().toast("办妥杂役院差事，得银 15 两、门派贡献 +10");
              reopen();
            }
          },
          {
            label: "清扫院落与搬运经箱", icon: "scroll", tag: "1 时辰 · +10 两 · +12 贡献",
            onClick() {
              gs().advanceTime(1, "搬运经箱");
              gs().addSilver(10, "搬运经箱");
              gs().addSectContrib(12, "搬运经箱");
              hud().toast("搬运经箱稳妥妥当，得银 10 两、门派贡献 +12");
              reopen();
            }
          },
          {
            label: "顺手领今日斋粮（+2 干粮）", icon: "rations", tag: claimed ? "今日已领" : "免费", disabled: claimed,
            onClick() {
              const r = gs().claimDailyRations();
              hud().toast(r.ok ? "领得斋粮 ×2" : r.message);
              reopen();
            }
          },
          backChoice
        ]
      });
      return true;
    }

    if (id === "sl_yanwu") {
      openShaolinModal({
        variant: "services", badge: "演武大殿", title: building.name,
        npc: npcOf("演武师兄 · 真明", "刀剑无眼、切磋点到为止。选好对手便上场罢！", "battle", "真明"),
        body: '<p>' + esc(building.desc || "少林诸院弟子论武校技之大殿，可自由挑选同阶或越阶对手切磋，胜则增门派贡献。") + '</p><p class="party-card-sub">当前门派贡献：' + (s.sectContrib ?? 0) + ' · 气血 ' + s.outerHp + '/' + (s.outerMax || 100) + '</p>',
        choices: [
          { label: "同阶切磋 · 少林外院师兄", icon: "battle", tag: "实时演武 · 胜+15贡献", onClick() { startShaolinBattle(poi, { sparIntensity: "peer" }); } },
          { label: "越阶试炼 · 罗汉堂执事", icon: "sword", tag: "高一阶 · 胜+30贡献", onClick() { startShaolinBattle(poi, { sparIntensity: "high" }); } },
          { label: "检视自身功法与装配", icon: "codex", tag: "功法突破", onClick() { window.GameHUD.closeEventModal(); window.GameRouter.go("codex", { tab: "techniques" }); } },
          backChoice
        ]
      });
      return true;
    }

    if (id === "sl_wuseng") {
      openShaolinModal({
        variant: "services", badge: "武僧院", title: building.name,
        npc: npcOf("武僧教头", "根基不牢，地动山摇。先拆招练桩，再谈绝学！", "battle"),
        body: '<p>' + esc(building.desc || "少林武僧日日操演拳脚棍棒之处，可拆解招式提升功法熟练度，或操练体魄积攒贡献。") + '</p>',
        choices: [
          {
            label: "基础招式拆解（当前功法熟练 +18%）", icon: "blade", tag: "1 时辰 · 免费",
            onClick() {
              gs().advanceTime(1, "武僧院拆招");
              const res = bumpTechniquePractice(18);
              hud().toast(res.ok ? "招式拆解有得，「" + res.name + "」等熟练度 +18%" : res.message);
              reopen();
            }
          },
          {
            label: "站桩炼体操练（+6 贡献 · 调顺真气）", icon: "guard", tag: "1 时辰 · 免费",
            onClick() {
              gs().advanceTime(1, "武僧院炼体");
              gs().addSectContrib(6, "武僧院操练");
              gs().applyHeal({ restoreBreath: 40 });
              hud().toast("随武僧站桩一时辰，筋骨舒展，门派贡献 +6");
              reopen();
            }
          },
          backChoice
        ]
      });
      return true;
    }

    if (id === "sl_jielv") {
      openShaolinModal({
        variant: "services", badge: "戒律院", title: building.name,
        npc: npcOf("戒律院首座", "门规森严，功过分明。持戒护法者，寺中必有厚报。", "scroll"),
        body: '<p>' + esc(building.desc || "执掌少林戒律清规、查验门人功过，并派发护法缉邪差事。") + '</p><p class="party-card-sub">当前阶位：<strong>' + esc(rankInfo.current.name) + '</strong> · 门派贡献 <strong>' + (s.sectContrib ?? 0) + '</strong> · 少林声望 <strong>' + gs().getFactionRep("fac_shaolin") + '</strong></p>',
        choices: [
          {
            label: "承接护法缉邪差事（剿除山下流匪）", icon: "battle", tag: "实战 · +25两 +20贡献",
            onClick() {
              gs().addSilver(25, "护法缉邪预赏");
              gs().addSectContrib(20, "护法缉邪");
              gs().addFactionRep("fac_shaolin", 5, "护法缉邪");
              startShaolinBattle(poi, { sparIntensity: "peer" });
            }
          },
          {
            label: "诵经化煞清心（消耗 10 贡献 · 回满内息定力）", icon: "meditate", tag: "10 贡献",
            disabled: (s.sectContrib || 0) < 10,
            onClick() {
              if (!gs().spendSectContrib(10, "戒律院诵经化煞")) return hud().toast("门派贡献不足");
              gs().applyHeal({ healInner: 9999, restoreBreath: 100 });
              hud().toast("诵经半卷，心魔尽散，内息与定力已复");
              reopen();
            }
          },
          {
            label: "查阅「势力门派」功过与声望总览", icon: "codex", tag: "势力门派",
            onClick() { window.GameHUD.closeEventModal(); window.GameRouter.go("codex", { tab: "factions" }); }
          },
          backChoice
        ]
      });
      return true;
    }

    if (id === "sl_daxiong") {
      const quest = s.activeQuest;
      openShaolinModal({
        variant: "services", badge: "大雄宝殿", title: building.name,
        npc: npcOf("方丈侍者", "阿弥陀佛，礼佛净心，方能明见本性。", "scroll"),
        body: '<p>' + esc(building.desc || "少林寺中轴主殿，供奉三世佛祖，香火绵延千年。") + '</p><p class="party-card-sub">当前追踪：' + (quest ? esc(quest.title || quest.name) : "暂无门派主线，可先历练积累贡献或步入六道") + ' · 阶位：<strong>' + esc(rankInfo.current.name) + '</strong></p>',
        choices: [
          {
            label: "殿前礼佛静心（恢复内息与护体真气）", icon: "meditate", tag: "免费 · 1 时辰",
            onClick() {
              gs().advanceTime(1, "大雄宝殿礼佛");
              gs().applyHeal({ healInner: 9999, restoreBreath: 100 });
              gs().addFactionRep("fac_shaolin", 2, "礼佛");
              hud().toast("礼佛静心一时辰，内息澄明，少林声望 +2");
              reopen();
            }
          },
          {
            label: rankInfo.canPromote ? "阶位晋升条件已满 · 前往晋升" : "查看少林阶位与势力声望", icon: "codex",
            tag: rankInfo.canPromote ? "可晋升 " + rankInfo.next.name : rankInfo.current.name,
            onClick() { window.GameHUD.closeEventModal(); window.GameRouter.go("codex", { tab: "factions" }); }
          },
          backChoice
        ]
      });
      return true;
    }

    if (id === "sl_fangzhang") {
      const inviteStatus = gs().shaolinInviteStatus();
      openShaolinModal({
        variant: "services", badge: "方丈院", title: building.name,
        npc: npcOf("少林方丈 · 空闻", "阿弥陀佛，你近来修行勤勉，有何困惑且道来。", "scroll", "空闻"),
        body: '<p>' + esc(building.desc || "方丈静修与接见本门俊杰之院落。贡献与境界达标者，可在此请方丈册封晋升。") + '</p><p class="party-card-sub">当前阶位：<strong>' + esc(rankInfo.current.name) + '</strong>（' + esc(rankInfo.current.perk) + '）<br/>下一阶：' + (rankInfo.next ? esc(rankInfo.next.name) + " — " + esc(rankInfo.reason) : "已达最高阶位") + '</p>',
        choices: [
          {
            label: rankInfo.next ? "请方丈册封晋升 · " + rankInfo.next.name : "已位列达摩院弟子", icon: "breakthrough",
            tag: rankInfo.canPromote ? "立即晋升领赐物" : "条件未满",
            disabled: !rankInfo.canPromote,
            onClick() {
              const res = gs().promoteSectRank();
              hud().toast(res.message);
              reopen();
            }
          },
          {
            label: "邀请真慧同行历练", icon: "party", tag: inviteStatus ? "暂不可邀" : "编入小队",
            disabled: Boolean(inviteStatus),
            onClick() {
              if (gs().inviteShaolinCompanion()) hud().toast("真慧欢喜应诺，已加入轮回小队！");
              reopen();
            }
          },
          {
            label: "查看完整「势力门派」阶位与福利", icon: "codex", tag: "势力门派",
            onClick() { window.GameHUD.closeEventModal(); window.GameRouter.go("codex", { tab: "factions" }); }
          },
          backChoice
        ]
      });
      return true;
    }

    if (id === "sl_luohan") {
      openShaolinModal({
        variant: "services", badge: "罗汉堂", title: building.name,
        npc: npcOf("罗汉堂首座 · 真慧", "想练就金刚不坏之躯，先过我罗汉堂铜人阵再说！", "battle", "真慧"),
        body: '<p>' + esc(building.desc || "少林外功重镇，金钟罩、铁布衫、罗汉拳皆出于此。") + '</p>',
        choices: [
          { label: "挑战罗汉阵试炼", icon: "battle", tag: "实战试炼 · 胜+25贡献", onClick() { startShaolinBattle(poi, { sparIntensity: "high" }); } },
          {
            label: "请教外功护体法门（护体功法熟练 +20% · 回满护体）", icon: "guard", tag: "1 时辰 · 免费",
            onClick() {
              gs().advanceTime(1, "罗汉堂护体指点");
              const res = bumpTechniquePractice(20, "huti");
              gs().applyHeal({ restoreBreath: 100 });
              hud().toast(res.ok ? "得罗汉堂外功指点，「" + res.name + "」熟练度 +20%，护体真气全满" : "护体真气已回满");
              reopen();
            }
          },
          backChoice
        ]
      });
      return true;
    }

    if (id === "sl_bore") {
      openShaolinModal({
        variant: "services", badge: "般若堂", title: building.name,
        npc: npcOf("般若堂长老", "禅武一如，心不乱则招自活。且坐下参悟片刻。", "book"),
        body: '<p>' + esc(building.desc || "少林精研禅理与武学总纲之所，在此参悟可大幅加速功法熟练。") + '</p>',
        choices: [
          {
            label: "禅武参悟（当前功法熟练 +25%）", icon: "book", tag: "1 时辰 · 免费",
            onClick() {
              gs().advanceTime(1, "般若堂参悟");
              const bonus = Math.random() < 0.3 ? 15 : 0;
              const res = bumpTechniquePractice(25 + bonus);
              hud().toast(res.ok
                ? (bonus ? "灵光一闪顿悟禅机！「" + res.name + "」熟练度 +" + (25 + bonus) + "%" : "禅武参悟有得，「" + res.name + "」熟练度 +25%")
                : res.message);
              reopen();
            }
          },
          {
            label: "展开「功法突破」卷册", icon: "breakthrough", tag: "卷册",
            onClick() { window.GameHUD.closeEventModal(); window.GameRouter.go("codex", { tab: "techniques" }); }
          },
          backChoice
        ]
      });
      return true;
    }

    if (id === "sl_cangjing") {
      const manuals = (window.GameItems?.listByCategory("manual") || []).filter(m => /少林|金钟|铁布|罗汉|拈花|破戒|易筋|般若|韦陀|达摩|慈悲|折芦|抱松/.test((m.name || "") + (m.school || "") + (m.desc || ""))).slice(0, 6);
      const listHtml = manuals.map(m =>
        '<li><img class="service-item-thumb" src="' + itemArtUrl(m) + '" alt="" loading="lazy">' +
        '<div class="service-item-copy"><strong>' + esc(m.name) + '</strong><small>' + esc(m.desc || m.tier || "少林秘籍") + '</small></div></li>'
      ).join("");
      const body = '<p>' + esc(building.desc || "少林四层旧楼藏经阁，典藏天下佛门绝学。凭门派贡献可享阶位折扣兑换秘籍。") + '</p>' +
        '<p class="party-card-sub">当前门派贡献：<strong>' + (s.sectContrib ?? 0) + '</strong>（' + esc(discountLabel()) + '） · 善功 <strong>' + (s.merit ?? 0) + '</strong></p>' +
        '<ul class="service-stock">' + listHtml + '</ul>';
      const choices = manuals.map((m, idx) => {
        const owned = gs().getItemQty(m.id) > 0;
        const costContrib = discountPrice(25 + idx * 15);
        return {
          label: "贡献兑换 · " + m.name, icon: "book",
          tag: owned ? "已收录" : costContrib + " 贡献",
          disabled: owned || (s.sectContrib || 0) < costContrib,
          onClick() {
            if (!gs().spendSectContrib(costContrib, "藏经阁兑换 " + m.name)) return hud().toast("门派贡献不足");
            gs().addItem(m.id, 1, "藏经阁");
            hud().toast("已从藏经阁请得「" + m.name + "」");
            reopen();
          }
        };
      });
      choices.push({
        label: "借阅旧楼残卷研习（熟练度 +15%）", icon: "scroll", tag: "1 时辰 · 免费",
        onClick() {
          gs().advanceTime(1, "藏经阁借阅");
          const res = bumpTechniquePractice(15);
          hud().toast(res.ok ? "静读残卷一时辰，「" + res.name + "」熟练度 +15%" : res.message);
          reopen();
        }
      });
      choices.push(backChoice);
      openShaolinModal({
        variant: "services", badge: "藏经阁", title: building.name,
        npc: npcOf("藏经阁首座 · 玄悲", "藏经阁中一卷一世界，须凭本门贡献与定力方能取阅。", "book", "玄悲"),
        body, choices
      });
      return true;
    }

    if (id === "sl_puti") {
      const gate = gs().breakthroughGate ? gs().breakthroughGate() : null;
      const guide = gate ? (gate.ok ? "破境机缘已熟，可即刻冲击下一境！" : (gate.reasons || [gate.message]).filter(Boolean).join("；")) : "勤修功法、点亮窍穴、备足善功即可破境";
      const body = '<p>' + esc(building.desc || "达摩院与菩提院乃少林最高武学圣地，高僧云集，专司指点破境关隘。") + '</p><p class="party-card-sub">当前境界：<strong>' + esc(s.realm || "蓄气") + '</strong> · 破境指引：' + esc(guide) + '</p>';
      openShaolinModal({
        variant: "services", badge: "达摩院 · 菩提院", title: building.name,
        npc: npcOf("达摩院高僧", "蓄气夯基，开窍通幽，外景交感天地——切莫好高骛远。", "breakthrough"),
        body,
        choices: [
          {
            label: "请教高阶武学总纲（全装配功法熟练 +10%）", icon: "breakthrough", tag: "1 时辰 · 免费",
            onClick() {
              gs().advanceTime(1, "达摩院听讲");
              const res = bumpTechniquePractice(10);
              hud().toast(res.ok ? "聆听达摩院高僧开示，所修功法皆有所进（+10%）" : res.message);
              reopen();
            }
          },
          {
            label: "前往「功法突破」冲击窍穴与境界", icon: "codex", tag: "功法突破",
            onClick() { window.GameHUD.closeEventModal(); window.GameRouter.go("codex", { tab: "techniques" }); }
          },
          backChoice
        ]
      });
      return true;
    }

    if (id === "sl_pagoda") {
      openShaolinModal({
        variant: "services", badge: "七层琉璃舍利塔", title: building.name,
        npc: npcOf("守塔老僧", "舍利塔下佛光澄澈，静心调息或可偶得佛缘机缘。", "meditate"),
        body: '<p>' + esc(building.desc || "七层琉璃古塔供奉历代高僧舍利，塔下灵气清冽，最宜吐纳提纯真气。") + '</p>',
        choices: [
          {
            label: "塔下瞻仰调息（内息护体全满 · 真气提纯）", icon: "meditate", tag: "1 时辰 · 免费",
            onClick() {
              gs().advanceTime(1, "舍利塔调息");
              gs().applyHeal({ healOuter: 30, healInner: 9999, restoreBreath: 100 });
              hud().toast("于舍利塔下调息一时辰，内息与护体真气全满");
              reopen();
            }
          },
          {
            label: "绕塔默诵佛号寻佛缘", icon: "spark", tag: "1 时辰 · 偶发奇遇",
            onClick() {
              gs().advanceTime(1, "绕塔寻缘");
              const roll = Math.random();
              if (roll < 0.45) {
                gs().addMerit(15, "舍利塔佛缘");
                hud().toast("塔铃清响心有所感，得善功 +15！");
              } else if (roll < 0.8) {
                gs().addSectContrib(12, "舍利塔佛缘");
                hud().toast("偶遇老僧指点禅机，门派贡献 +12！");
              } else {
                const res = bumpTechniquePractice(20);
                hud().toast(res.ok ? "佛光入目豁然开朗，「" + res.name + "」熟练度 +20%！" : "心境澄明如水");
              }
              reopen();
            }
          },
          backChoice
        ]
      });
      return true;
    }

    if (id === "sl_yaowang") {
      const hurt = hurtPartsList(s);
      const medStock = recovery.map(([mid, basePrice]) => {
        const item = window.GameItems?.getItem(mid);
        return item ? { item, price: discountPrice(basePrice) } : null;
      }).filter(Boolean);
      const healFee = discountPrice(10);
      const medHtml = medStock.map(({ item, price }) =>
        '<li><img class="service-item-thumb" src="' + itemArtUrl(item) + '" alt="" loading="lazy">' +
        '<div class="service-item-copy"><strong>' + esc(item.name) + '</strong><small>' + esc(item.desc || "恢复良药") + ' · ' + price + ' 两</small></div></li>'
      ).join("");
      const body = '<p>' + esc(building.desc || "少林药王院专炼金疮跌打、回气清毒等恢复灵药，本门弟子按阶位享折扣。") + '</p>' +
        '<p class="party-card-sub">当前状态：' + (hurt.length ? "负伤（" + esc(hurt.join("、")) + "）" : "周身无碍") + ' · 银两 <strong>' + (s.silver ?? 0) + '</strong> 两（' + esc(discountLabel()) + '）</p>' +
        '<ul class="service-stock">' + medHtml + '</ul>';
      const choices = medStock.map(({ item, price }) => ({
        label: "购置 · " + item.name, icon: "pill", tag: price + " 两",
        disabled: (s.silver || 0) < price,
        onClick() {
          if (window.GameTrade && !window.GameTrade.checkFit(item.id, 1)) return;
          if (!gs().spendSilver(price, "药王院购药")) return hud().toast("银两不足");
          gs().addItem(item.id, 1, "药王院");
          hud().toast("已购得「" + item.name + "」");
          reopen();
        }
      }));
      choices.unshift({
        label: "执事敷药疗治部位重伤（清全部伤势 + 回满气血）", icon: "pill",
        tag: hurt.length ? healFee + " 两" : "周身无伤",
        disabled: !hurt.length || (s.silver || 0) < healFee,
        onClick() {
          if (!gs().spendSilver(healFee, "药王院疗伤")) return hud().toast("银两不足");
          gs().applyHeal({ healOuter: 9999, healInner: 9999, restoreBreath: 100, healPart: 99 });
          hud().toast("药王院妙手敷药，诸处重伤尽愈！");
          reopen();
        }
      });
      choices.push(backChoice);
      openShaolinModal({
        variant: "services", badge: "药王院", title: building.name,
        npc: npcOf("药王院执事僧", "只炼济世恢复之药，不碰虚妄增幅邪丹。哪里受了伤且伸手过来。", "pill"),
        body, choices
      });
      return true;
    }

    if (id === "sl_cave") {
      const unlocked = (s.sectContrib || 0) >= 20 || gs().realmIndex(s.realm) >= 1;
      openShaolinModal({
        variant: "services", badge: "后山禁地", title: building.name,
        npc: npcOf("石门碑影", "阿难净土石门森严，非具修为或门派资历者不可轻入。", "sword"),
        body: '<p>' + esc(building.desc || "少林后山幽谷石门，隐约透出古拙凌厉的刀意与佛韵。") + '</p><p class="party-card-sub">探查门槛：门派贡献 ≥ 20 或境界达开窍（当前贡献 ' + (s.sectContrib ?? 0) + '，境界 ' + esc(s.realm || "蓄气") + '）</p>',
        choices: [
          {
            label: "石门外参悟残存刀意（高风险高回报感悟）", icon: "spark",
            tag: unlocked ? "1 时辰 · 善功/熟练" : "需 20 贡献或开窍境",
            disabled: !unlocked,
            onClick() {
              gs().advanceTime(1, "后山禁地参悟");
              gs().addMerit(25, "石门刀意感悟");
              bumpTechniquePractice(15);
              hud().toast("于石门外凝神感悟一丝刀意，善功 +25、功法熟练 +15%！");
              reopen();
            }
          },
          {
            label: "迎战禁地石阶守门武僧（高难试炼）", icon: "battle",
            tag: unlocked ? "高阶实战 · 丰厚回报" : "需 20 贡献或开窍境",
            disabled: !unlocked,
            onClick() {
              gs().addMerit(20, "禁地试炼");
              startShaolinBattle(poi, { sparIntensity: "high" });
            }
          },
          backChoice
        ]
      });
      return true;
    }

    if (id === "sl_burenlou") {
      const eqCounts = {};
      Object.values(s.equipment || {}).forEach(eid => { if (eid) eqCounts[eid] = (eqCounts[eid] || 0) + 1; });
      const spareCount = (s.inventory || []).reduce((acc, row) => {
        const it = window.GameItems?.getItem(row.id);
        if (!it || (it.category !== "weapon" && it.category !== "armor")) return acc;
        return acc + Math.max(0, (row.qty || 0) - (eqCounts[row.id] || 0));
      }, 0);
      openShaolinModal({
        variant: "services", badge: "山下不仁楼", title: building.name,
        npc: npcOf("茶肆掌柜 · 江湖暗线", "山上清净，山下热闹。魔门动向、黑市典当，坐下喝壶粗茶慢慢聊。", "silver"),
        body: '<p>' + esc(building.desc || "莲台山脚三教九流汇聚之茶肆酒楼，可打探魔门黑市消息、典当战利品或采买江湖杂货。") + '</p><p class="party-card-sub">当前银两 <strong>' + (s.silver ?? 0) + '</strong> 两 · 可典当多余装备 <strong>' + spareCount + '</strong> 件</p>',
        choices: [
          {
            label: "打听魔门与江湖黑市情报", icon: "scroll", tag: "5 两 · 善功 +12",
            disabled: (s.silver || 0) < 5,
            onClick() {
              if (!gs().spendSilver(5, "不仁楼打听情报")) return hud().toast("银两不足");
              gs().addMerit(12, "不仁楼情报");
              hud().toast("掌柜压低嗓音道出数条魔门行踪线索，善功 +12！");
              reopen();
            }
          },
          {
            label: "一键典当多余战利品（50% 银两回收）", icon: "silver",
            tag: spareCount > 0 ? "可典当 " + spareCount + " 件" : "暂无多余装备",
            disabled: spareCount <= 0,
            onClick() {
              const res = gs().sellAllSpareGear();
              hud().toast(res.message);
              reopen();
            }
          },
          {
            label: "购置江湖干粮包（+4 份）", icon: "rations", tag: "8 两",
            disabled: (s.silver || 0) < 8,
            onClick() {
              if (window.GameTrade && !window.GameTrade.checkFit(food, 4)) return;
              if (!gs().spendSilver(8, "不仁楼买干粮")) return hud().toast("银两不足");
              gs().addItem(food, 4, "不仁楼杂货");
              hud().toast("已购得江湖干粮 ×4");
              reopen();
            }
          },
          backChoice
        ]
      });
      return true;
    }
    return false;
  }

  /* =========================================================
   * Universal L2 Anchor Interaction Resolver (ALL 28 L2 Maps · ZERO Dead Pins)
   * ========================================================= */
  const L2_ARCHETYPES = {
    gate:      { hint: "巡视·打听·出城", icon: "compass",  badge: "门关要冲" },
    hall:      { hint: "拜会·差事·切磋", icon: "scroll",   badge: "中枢正殿" },
    library:   { hint: "借阅典籍·研习", icon: "scroll",   badge: "藏书剑阁" },
    arena:     { hint: "演武切磋·磨砺", icon: "sword",    badge: "演武校场" },
    pharmacy:  { hint: "购丹疗伤·调息", icon: "meditate", badge: "丹房医馆" },
    pagoda:    { hint: "静坐悟道·祈福", icon: "meditate", badge: "古迹圣坛" },
    tavern:    { hint: "听闻·小酌·切磋", icon: "inn",      badge: "酒楼茶肆" },
    market:    { hint: "采买·典当·淘宝", icon: "silver",   badge: "坊市商栈" },
    forbidden: { hint: "秘境探查·奇遇", icon: "portal",   badge: "禁地秘窟" },
    wharf:     { hint: "渡口差事·补给", icon: "compass",  badge: "水路渡口" },
    imperial_yamen: { hint: "公堂呈报·查案", icon: "scroll",   badge: "朝廷官署" },
    sacred_hall:    { hint: "焚香悟道·诵经", icon: "meditate", badge: "清净正殿" },
    evil_lair:      { hint: "潜查邪踪·剿魔", icon: "battle",   badge: "魔道暗窝" },
    manor:          { hint: "拜会门人·论道", icon: "inn",      badge: "世家别院" },
    general:        { hint: "探访·打听·歇脚", icon: "scroll",   badge: "内城名胜" }
  };

  function classifyL2Building(poi, building) {
    const id = String(building?.id || "").toLowerCase();
    const name = String(building?.name || "");
    const layer = String(building?.layer || "").toLowerCase();
    const txt = id + " " + name;
    if (/baigu|zuodao|白骨教|左道密议|邪修|血衣|魔殿|魔坛/.test(txt)) return "evil_lair";
    if (/alchemy|danfang|garden|药|丹房|丹阁|医馆|灵芝/.test(txt)) return "pharmacy";
    if (/sutra|library|cangjing|academy|yushufang|jiange|stele|zhenbao|treasury|藏经|藏剑|书院|书房|琴阁|碑林|剑碑|珍宝阁|宝库/.test(txt)) return "library";
    if (/court|arena|wuguan|wanjian|sword_yard|cliff_arena|test_terrace|terrace|演武|校场|试剑|武馆|剑坪|剑台|擂台|万剑/.test(txt)) return "arena";
    if (/wharf|ferry|boat|pier|lingyun|码头|渡口|楼船/.test(txt)) return "wharf";
    if (/cave|cliff|array|huangquan|guoshi|well|ice_vault|coffin|dragon_pit|bone_altar|god_tomb|chuiyizi|xiaoqian|teleport|yizhuang|back_trail|禁|秘洞|密窟|暗道|阵眼|密室|墓|棺|骸骨|义庄|裂缝|传送阵/.test(txt)) return "forbidden";
    if (/market|chamber|east|west|qinqi|市集|商坊|商会|铁匠|驼队|总集|坊市|丝绸|琴棋坊/.test(txt)) return "market";
    if (/inn|tavern|chunfeng|yingxiong|huazhou|wanhua|taiping|jiangshang|huayue|yanxia|wuyou|客栈|酒楼|茶楼|会馆|驿站|春风楼|英雄楼|万花楼|太平楼|烟霞楼|花月楼|无忧楼/.test(txt)) return "tavern";
    if (/pagoda|sheli|altar|fengtian|buddha|oasis|lvzhou|bridge|lake|island|waterfall|gongdechi|wuyou_flower|beacon|塔|祭坛|封天台|大佛|功德池|绿洲|清泉|拱桥|水榭|观景亭|飞瀑亭|花谷|映月潭|烽火楼/.test(txt)) return "pagoda";
    if (/palace|yamen|fuya|6sm|zhengshi|皇宫|政事堂|六扇门|府衙|县衙|衙门/.test(txt)) return "imperial_yamen";
    if (/daxiong|sanqing|yuqing|taimiao|zushi|temple|shrine|大雄宝殿|三清正殿|玉清正殿|真武大殿|纯阳大殿|太庙|宗祠|宗庙|城隍庙|神庙|佛堂|白马寺|天命观正殿|金顶法王殿/.test(txt)) return "sacred_hall";
    if (/main|hall|lord|dajiang|大殿|正殿|正厅|议事|城主府|宝殿|核心殿|迎宾殿|分堂/.test(txt)) return "hall";
    if (/gate|pass|steps|street|alley|liusha|牌坊|山门|城门|南门|北门|侧门|水关|哨关|街口|石阶|长街|小巷|出口/.test(txt)) return "gate";
    if (/manor|biefu|wangyuan|houfu|ruanfu|jinwang|gaoshi|zhou|master|wang|fangzhang|courtyard|keyuan|sushi|north_yard|guest|yard|zhangshi|young_master|marquis|villa|chonghe|meditate|zhong|府|宅|院|居|苑|别府|园林|禅堂|行宫|道院/.test(txt) || layer === "clan") return "manor";
    if (layer === "ruin") return "forbidden";
    return "general";
  }

  function resolveLocalFaction(poi) {
    const facs = window.WORLD_DATA?.factions || [];
    if (!poi) return null;
    const byHq = facs.find(f => f.hq_poi === poi.id);
    if (byHq) return byHq;
    const fName = String(poi.faction || "");
    if (fName) {
      const byName = facs.find(f => f.name.includes(fName) || fName.includes(f.name.replace(/.*·/, "")));
      if (byName) return byName;
    }
    const byReg = facs.find(f => Array.isArray(f.regions) && f.regions.includes(poi.region_id));
    return byReg || facs[0] || null;
  }

  function resolveLocalNpc(poi, building, fallbackTitle, fallbackGreeting, icon) {
    const chars = window.WIKI_DATA?.characters || [];
    const figs = Array.isArray(building?.key_figures) ? building.key_figures : [];
    let picked = null;
    for (const nm of figs) {
      if (nm === "孟奇" || nm === "苏孟" || nm === "真定" || COSMIC_ENDGAME_NPCS.has(nm)) continue;
      const found = chars.find(c => c.name === nm && c.portrait && !COSMIC_ENDGAME_NPCS.has(c.name) && !/彼岸|造化|传说/.test(String(c.realm || "")));
      if (found) { picked = found; break; }
    }
    if (!picked && poi?.faction) {
      picked = chars.find(c => c.faction && c.faction.includes(poi.faction) && c.portrait && c.name !== "孟奇" && c.name !== "苏孟" && c.name !== "真定" && !COSMIC_ENDGAME_NPCS.has(c.name) && !/彼岸|造化|传说/.test(String(c.realm || ""))) || null;
    }
    if (picked) {
      return {
        title: (poi?.faction ? poi.faction + " · " : "") + picked.name,
        greeting: fallbackGreeting,
        icon: icon || "scroll",
        portrait: picked.portrait || ""
      };
    }
    return npcOf(fallbackTitle, fallbackGreeting, icon || "scroll");
  }


  function hanhaiChoicesFor(poi, building) {
    if (!poi) return [];
    const s = gs().get();
    const hist = s.missionHistory || {};
    const bId = building?.id || "";
    const out = [];
    const food = window.GameEvents?.FOOD_ID || "food:军中干粮";

    // Act 1: 西出玉门 · 瀚海风声 (poi_yumenguan or poi_yuhai inn/market/gate/general)
    if (!hist["m_hanhai_01"] && (poi.id === "poi_yumenguan" || (poi.id === "poi_yuhai" && (!bId || ["yh_inn", "yh_market", "yh_gate", "yh_lord"].includes(bId))))) {
      out.push({
        label: "【瀚海主线 · 幕一】补给干粮并打听沙盗与草原异动",
        icon: "scroll",
        tag: "主线推进",
        onClick() {
          gs().addItem(food, 2, "瀚海补给", { preserve: true });
          gs().addFactionRep?.("fac_yuhai", 8, "鱼海打听风声");
          window.GameMissions?.completeRealQuest?.("m_hanhai_01", {
            summary: "你在鱼海驿肆与胡商口中探明：赤沙马贼近来盘踞落日海一带，专劫往来商队，背后隐约有草原金帐与魔门暗线牵连。干粮水囊已然备足，下一站直指落日海马匪哨！",
            returnPoiId: poi.id
          });
        }
      });
    }

    // Act 2: 沙海马贼 · 血战黄沙 (poi_luorihai or poi_yuhai yh_pass/yh_gate)
    if (!hist["m_hanhai_02"] && (poi.id === "poi_luorihai" || (poi.id === "poi_yuhai" && (!bId || ["yh_pass", "yh_gate"].includes(bId))))) {
      out.push({
        label: "【瀚海主线 · 幕二】迎战赤沙马贼伏兵（实战）",
        icon: "blade",
        tag: "主线首领战",
        onClick() {
          window.GameMissions?.pinQuest?.("m_hanhai_02");
          window.GameHUD.closeEventModal();
          window.GameRouter.go("battle", {
            mode: "campaign",
            poiId: poi.id,
            fieldId: "hanhai",
            foeName: "赤沙马贼首领",
            boss: true,
            right: { name: "赤沙马贼首领", realm: "蓄气", weaponKind: "blade", boss: true, sparScale: 0.94 },
            missionContext: {
              type: "quest_boss",
              questId: "m_hanhai_02",
              poiId: poi.id,
              bossName: "赤沙马贼首领",
              victorySummary: "赤沙马贼首领伏诛！从其怀中搜出一封用火漆封口的密信，信中约定于鱼海湖心岛与西域密宗客院接头。"
            }
          });
        }
      });
    }

    // Act 3: 绿洲密探 · 魔门踪迹 (poi_yuhai yh_island / yh_temple / yh_lord)
    if (!hist["m_hanhai_03"] && poi.id === "poi_yuhai" && (!bId || ["yh_island", "yh_temple", "yh_lord"].includes(bId))) {
      out.push({
        label: "【瀚海主线 · 幕三】潜察魔门密使线索（智取破局）",
        icon: "scroll",
        tag: "智取 · 正道声望 +12",
        onClick() {
          gs().addFactionRep?.("fac_shaolin", 6, "瀚海除魔情报");
          gs().addFactionRep?.("fac_yuhai", 12, "鱼海清查暗桩");
          window.GameMissions?.completeRealQuest?.("m_hanhai_03", {
            summary: "你借夜色潜入水榭客院，未惊动城中百姓便截获密信副本并暗通知鱼海城主府，查明黑沙教护法沙罗陀已藏身城西绿洲清泉与北出贪汗古碑！",
            returnPoiId: "poi_yuhai"
          });
        }
      });
      out.push({
        label: "【瀚海主线 · 幕三】当场擒杀魔门暗桩（武力破局）",
        icon: "sword",
        tag: "实战 · 额外赏银",
        onClick() {
          window.GameMissions?.pinQuest?.("m_hanhai_03");
          gs().addFactionRep?.("fac_shaolin", 8, "鱼海斩魔");
          window.GameHUD.closeEventModal();
          window.GameRouter.go("battle", {
            mode: "campaign",
            poiId: "poi_yuhai",
            fieldId: "hanhai",
            foeName: "魔门暗桩首领",
            boss: true,
            right: { name: "魔门暗桩首领", realm: "蓄气", weaponKind: "sword", boss: true, sparScale: 0.96 },
            missionContext: {
              type: "quest_boss",
              questId: "m_hanhai_03",
              poiId: "poi_yuhai",
              bossName: "魔门暗桩首领",
              victorySummary: "魔门暗桩被你当场击溃！审问余党得知：黑沙教护法沙罗陀正在城西绿洲清泉与贪汗古碑处主持秘境血祭。"
            }
          });
        }
      });
    }

    // Act 4: 瀚海古碑 · 开窍破关 (poi_yuhai yh_lvzhou / yh_pass or poi_tanhan)
    if (!hist["m_hanhai_04"] && (poi.id === "poi_tanhan" || (poi.id === "poi_yuhai" && (!bId || ["yh_lvzhou", "yh_pass"].includes(bId))))) {
      out.push({
        label: "【瀚海主线 · 幕四】直面黑沙教护法 · 沙罗陀（开窍首领战）",
        icon: "blade",
        tag: "开窍破关",
        onClick() {
          window.GameMissions?.pinQuest?.("m_hanhai_04");
          window.GameHUD.closeEventModal();
          window.GameRouter.go("battle", {
            mode: "campaign",
            poiId: poi.id,
            fieldId: "hanhai",
            foeName: "黑沙教护法 · 沙罗陀",
            boss: true,
            right: { name: "黑沙教护法 · 沙罗陀", realm: "开窍", weaponKind: "blade", boss: true, sparScale: 0.82 },
            missionContext: {
              type: "quest_boss",
              questId: "m_hanhai_04",
              poiId: poi.id,
              bossName: "黑沙教护法 · 沙罗陀",
              victorySummary: "一番惊心动魄的大漠苦战，开窍强敌「黑沙教护法 · 沙罗陀」终被斩落马下！古碑阴煞尽散，瀚海西域危机暂平。"
            }
          });
        }
      });
    }

    // Side Quest 1: 驼铃暗契 · 胡商失货 (poi_yuhai yh_market)
    if (!hist["m_hanhai_side_caravan"] && poi.id === "poi_yuhai" && (!bId || bId === "yh_market")) {
      out.push({
        label: "【瀚海支线】助胡商追回失落的西域药匣",
        icon: "silver",
        tag: "支线 · 赠骆驼",
        onClick() {
          gs().addFactionRep?.("fac_yuhai", 8, "护商追货");
          window.GameMissions?.completeRealQuest?.("m_hanhai_side_caravan", {
            summary: "你顺着驼队留下的记号截住流沙黑道，顺利夺回冰心雪莲药匣。胡商感激涕零，当场赠你一匹健硕沙驼与丰厚赏银！",
            returnPoiId: "poi_yuhai"
          });
        }
      });
    }

    // Side Quest 2: 金裟古井 · 顾堡旧闻 (poi_jinsha)
    if (!hist["m_hanhai_side_gu"] && poi.id === "poi_jinsha") {
      out.push({
        label: "【瀚海支线】探查顾家堡古井异响并破除阴阵",
        icon: "meditate",
        tag: "支线 · 避水秘宝",
        onClick() {
          gs().addFactionRep?.("fac_yuhai", 10, "金裟绿洲解围");
          window.GameMissions?.completeRealQuest?.("m_hanhai_side_gu", {
            summary: "你跃入古井勘破邪修埋下的聚阴阵眼，以真气震碎阵盘。顾家堡长老大喜，奉上清脉解毒散与传家避水秘宝相谢！",
            returnPoiId: "poi_jinsha"
          });
        }
      });
    }

    // ===== 卷三～卷八 原著顺序主线与支线推进器 =====
    const startStoryBoss = (questId, bossName, realm, weaponKind, sparScale, fieldId, victorySummary) => {
      window.GameMissions?.pinQuest?.(questId);
      window.GameHUD.closeEventModal();
      window.GameRouter.go("battle", {
        mode: "campaign",
        poiId: poi.id,
        fieldId: fieldId || "default",
        foeName: bossName,
        boss: true,
        right: { name: bossName, realm, weaponKind, boss: true, sparScale },
        missionContext: {
          type: "quest_boss",
          questId,
          poiId: poi.id,
          bossName,
          victorySummary
        }
      });
    };

    // --- 卷三《满堂花醉三千客》（外景）---
    if (hist["m_hanhai_04"] && !hist["m_vol3_01"] && poi.id === "poi_shendu") {
      out.push({
        label: "【卷三 · 幕一】凭狂刀之名直闯神都人榜论武",
        icon: "sword", tag: "外景主线 · 实战",
        onClick: () => startStoryBoss("m_vol3_01", "人榜挑战者", "外景", "sword", 0.91, "shendu", "你在神都人榜擂台一战成名，「狂刀苏孟」名动大晋！江芷微飞鸽传书，邀你赴华洲洗剑阁一晤。")
      });
      out.push({
        label: "【卷三 · 幕一】借苏氏旧帖拜会六扇门朱衣楼（智取）",
        icon: "scroll", tag: "外景主线 · 声望 +15",
        onClick() {
          gs().addFactionRep?.("fac_dajin", 15, "神都拜会朱衣楼");
          window.GameMissions?.completeRealQuest?.("m_vol3_01", {
            summary: "你借神威侯苏氏旧帖稳住局势，摸清神都世家暗流，随即收到江芷微邀约前往华洲洗剑阁。",
            returnPoiId: "poi_shendu"
          });
        }
      });
    }
    if (hist["m_vol3_01"] && !hist["m_vol3_02"] && poi.id === "poi_xijiange") {
      out.push({
        label: "【卷三 · 幕二】登试剑演武台与洗剑阁执剑长老论剑",
        icon: "sword", tag: "外景主线 · 实战",
        onClick: () => {
          gs().addFactionRep?.("fac_xijiange", 12, "洗剑阁论剑");
          startStoryBoss("m_vol3_02", "洗剑阁执剑长老", "外景", "sword", 0.91, "default", "剑气纵横寒潭，你以刚猛刀意印证太上剑经，赢得洗剑阁满门敬重！北周长乐传来风云异动，该北上一行了。");
        }
      });
    }
    if (hist["m_vol3_02"] && !hist["m_vol3_03"] && (poi.id === "poi_changle" || poi.id === "poi_peijing")) {
      out.push({
        label: "【卷三 · 幕三】与疯王高览义结金兰 · 截杀罗教外景密使",
        icon: "blade", tag: "外景主线 · 实战",
        onClick: () => {
          gs().addFactionRep?.("fac_beizhou", 15, "长乐结交高览");
          startStoryBoss("m_vol3_03", "罗教外景密使", "外景", "blade", 0.91, "default", "你与高览联手破除陪京曹氏禁地暗局，斩杀罗教密使！线索直指西域大雪山九古墓与草原金帐。");
        }
      });
    }
    if (hist["m_vol3_03"] && !hist["m_vol3_04"] && (poi.id === "poi_xueshan" || poi.id === "poi_jinzhang")) {
      out.push({
        label: "【卷三 · 幕四】直面雪山魔宗护法 · 巴图尔（卷三首领战）",
        icon: "blade", tag: "外景首领 · 仙迹引子",
        onClick: () => startStoryBoss("m_vol3_04", "雪山魔宗护法 · 巴图尔", "外景", "blade", 0.92, "hanhai", "魔宗护法伏诛，大雪山九古墓秘辛水落石出！神秘组织「仙迹」递来玉符，赐你代号「元皇」——东海仙山风云正起。")
      });
    }
    if (!hist["m_vol3_side_guangling"] && poi.id === "poi_guangling") {
      out.push({
        label: "【卷三支线】广陵水榭赴王思远棋局 · 擒杀白骨教刺客",
        icon: "sword", tag: "外景支线",
        onClick: () => {
          gs().addFactionRep?.("fac_wangshi", 12, "广陵护局");
          startStoryBoss("m_vol3_side_guangling", "白骨教刺客", "外景", "sword", 0.86, "default", "你识破棋局暗机击退白骨教刺客，王思远含笑相谢，江东王氏对你刮目相看。");
        }
      });
    }
    if (!hist["m_vol3_side_chunyang"] && poi.id === "poi_chunyang") {
      out.push({
        label: "【卷三支线】观云剑台拜会冲和道长 · 剑意问心",
        icon: "meditate", tag: "外景支线",
        onClick() {
          gs().addFactionRep?.("fac_zhenwu", 10, "纯阳论道");
          window.GameMissions?.completeRealQuest?.("m_vol3_side_chunyang", {
            summary: "云海翻涌间与冲和道长论剑问心，你对道门剑意与外景天地交感豁然开朗！",
            returnPoiId: "poi_chunyang"
          });
        }
      });
    }

    // --- 卷四《二十年纵横间》（外景圆满 / 半步法身）---
    if (hist["m_vol3_04"] && !hist["m_vol4_01"] && (poi.id === "poi_wangchaoshi" || poi.id === "poi_donghai_jianzhuang")) {
      out.push({
        label: "【卷四 · 幕一】助东海剑庄截杀悍寇 · 夺取海外仙山古玉简",
        icon: "sword", tag: "卷四主线 · 实战",
        onClick: () => startStoryBoss("m_vol4_01", "东海悍寇头目", "外景", "blade", 0.91, "default", "东海悍寇溃败，你夺得标注海眼妖皇殿与蓬莱古路的玉简，东海剑庄何家设宴相谢。")
      });
      out.push({
        label: "【卷四 · 幕一】于望潮石重金竞拍海外仙山玉简（120 两）",
        icon: "silver", tag: "卷四主线 · 竞拍", disabled: (s.silver || 0) < 120,
        onClick() {
          if (!gs().spendSilver(120, "望潮石竞拍古玉简")) return hud().toast("银两不足");
          window.GameMissions?.completeRealQuest?.("m_vol4_01", {
            summary: "你一掷百二十两拍下海外仙山古玉简，顺着海图直指东海海眼妖皇遗殿。",
            returnPoiId: poi.id
          });
        }
      });
    }
    if (hist["m_vol4_01"] && !hist["m_vol4_02"] && (poi.id === "poi_haiyan" || poi.id === "poi_longtai")) {
      out.push({
        label: "【卷四 · 幕二】闯入海眼妖皇殿 · 迎战海眼妖圣残卫",
        icon: "blade", tag: "卷四主线 · 实战",
        onClick: () => startStoryBoss("m_vol4_02", "海眼妖圣残卫", "外景", "staff", 0.91, "default", "海眼妖圣残卫被你震碎，秘殿深处竟查出南荒血衣教与神话组织合围齐正言的密信！")
      });
    }
    if (hist["m_vol4_02"] && !hist["m_vol4_03"] && (poi.id === "poi_xueyijiao" || poi.id === "poi_luyang")) {
      out.push({
        label: "【卷四 · 幕三】驰援南荒十万大山 · 斩血衣教宗师血手罗刹",
        icon: "sword", tag: "卷四主线 · 实战",
        onClick: () => startStoryBoss("m_vol4_03", "血衣教宗师 · 血手罗刹", "外景", "blade", 0.91, "default", "血手罗刹伏诛，齐正言脱困！你于血战中隐约感应到霸王绝刀残韵与法身破关之机。")
      });
    }
    if (hist["m_vol4_03"] && !hist["m_vol4_04"] && (poi.id === "poi_zhenwu" || poi.id === "poi_nanzhou")) {
      out.push({
        label: "【卷四 · 幕四】破神话黑衣宗师死局（卷四破关首领战）",
        icon: "blade", tag: "半步法身首领",
        onClick: () => startStoryBoss("m_vol4_04", "神话黑衣宗师", "外景", "sword", 0.92, "default", "神话黑衣宗师败走！生死一线间你悟透元始真意，昆仑玉虚宫的呼唤已响彻识海。")
      });
    }
    if (!hist["m_vol4_side_langya"] && poi.id === "poi_langya") {
      out.push({
        label: "【卷四支线】琅嬛琴阁听琴 · 破除琴魔残影心魔阵",
        icon: "meditate", tag: "卷四支线",
        onClick: () => {
          gs().addFactionRep?.("fac_ruanshi", 14, "琅琊护琴");
          startStoryBoss("m_vol4_side_langya", "琴魔残影", "外景", "sword", 0.86, "default", "焦尾琴音清越如水，心魔残影消散，琅琊阮氏奉你为座上宾。");
        }
      });
    }
    if (!hist["m_vol4_side_yuhuang"] && poi.id === "poi_yuhuang") {
      out.push({
        label: "【卷四支线】玉皇山玄天丹阁护法论道",
        icon: "scroll", tag: "卷四支线",
        onClick() {
          window.GameMissions?.completeRealQuest?.("m_vol4_side_yuhuang", {
            summary: "你助玄天宗丹阁稳住炉火，获赠三瓶上等护脉灵丹。",
            returnPoiId: "poi_yuhuang"
          });
        }
      });
    }

    // --- 卷五《人有病，天知否？》（法身）---
    if (hist["m_vol4_04"] && !hist["m_vol5_01"] && poi.id === "poi_yuxugong") {
      out.push({
        label: "【卷五 · 幕一】重开玉虚朱红大门 · 以清净玉清道意镇压三十六古井",
        icon: "meditate", tag: "法身主线 · 立基",
        onClick() {
          gs().addFactionRep?.("fac_yuxugong", 20, "重立昆仑玉虚");
          window.GameMissions?.completeRealQuest?.("m_vol5_01", {
            summary: "昆仑玉虚宫朱红大门轰然洞开，三十六口古井星光重明！你以「元皇」之名重立玉虚道统，随即便感应到西域金刚寺与灵山的佛门异动。",
            returnPoiId: "poi_yuxugong"
          });
        }
      });
      out.push({
        label: "【卷五 · 幕一】强炼古井镇守傀儡 · 以霸刀立玉虚之威",
        icon: "blade", tag: "法身主线 · 实战",
        onClick: () => {
          gs().addFactionRep?.("fac_yuxugong", 20, "重立昆仑玉虚");
          startStoryBoss("m_vol5_01", "古井镇守傀儡", "法身", "staff", 0.91, "default", "你以雷霆刀意降服古井镇守傀儡，昆仑玉虚宫重现真实界！");
        }
      });
    }
    if (hist["m_vol5_01"] && !hist["m_vol5_02"] && (poi.id === "poi_jingangsi" || poi.id === "poi_bomi")) {
      out.push({
        label: "【卷五 · 幕二】登葬神山金顶法王殿 · 与金刚寺密宗法王法身印证",
        icon: "sword", tag: "法身主线 · 实战",
        onClick: () => {
          gs().addFactionRep?.("fac_jingangsi", 15, "金刚寺论禅");
          startStoryBoss("m_vol5_02", "金刚寺密宗法王", "法身", "staff", 0.91, "hanhai", "大日金身与如来神掌轰然交击，密宗法王合十赞叹，道出西极灵山万佛逆转大阵的惊天隐秘。");
        }
      });
    }
    if (hist["m_vol5_02"] && !hist["m_vol5_03"] && (poi.id === "poi_lingshan_ruin" || poi.id === "poi_sw_xiyou_lingshan_daxiong")) {
      out.push({
        label: "【卷五 · 幕三】踏入西极灵山残墟 · 斩灭阿难魔念化身",
        icon: "blade", tag: "法身主线 · 实战",
        onClick: () => startStoryBoss("m_vol5_03", "阿难魔念化身", "法身", "blade", 0.91, "hanhai", "万佛逆转残阵崩裂，阿难魔念化身消散！但更凶险的因果反噬已直扑昆仑玉虚宫。")
      });
    }
    if (hist["m_vol5_03"] && !hist["m_vol5_04"] && poi.id === "poi_yuxugong") {
      out.push({
        label: "【卷五 · 幕四】于玄冰灵池逆斩「魔佛阿难 · 因果投影」（卷五首领战）",
        icon: "blade", tag: "法身首领 · 诸果之因",
        onClick: () => startStoryBoss("m_vol5_04", "魔佛阿难 · 因果投影", "法身", "blade", 0.92, "default", "青莲绽放、诸果之因圆融无瑕！你一刀逆斩魔佛因果投影，法身圆满，正式开启万界通识大时代。")
      });
    }
    if (!hist["m_vol5_side_lankesi"] && poi.id === "poi_lankesi") {
      out.push({
        label: "【卷五支线】兰柯古刹听禅印心 · 平复法身业火",
        icon: "meditate", tag: "法身支线",
        onClick() {
          window.GameMissions?.completeRealQuest?.("m_vol5_side_lankesi", {
            summary: "兰柯古刹梵音荡涤心神，你的法身业火尽消，道心愈发通透。",
            returnPoiId: "poi_lankesi"
          });
        }
      });
    }

    // --- 卷六《东风夜放花千树》（传说）---
    if (hist["m_vol5_04"] && !hist["m_vol6_01"] && (poi.id === "poi_mw_wanjie_mall" || poi.id === "poi_yuxugong")) {
      out.push({
        label: "【卷六 · 幕一】点亮万界通识符因果光脉 · 广开众生愿力网",
        icon: "portal", tag: "传说主线 · 推演",
        onClick() {
          gs().addFactionRep?.("fac_yuxugong", 20, "万界通识符落成");
          window.GameMissions?.completeRealQuest?.("m_vol6_01", {
            summary: "万界通识符光脉照亮诸天万界！无数他我坐标在识海中浮现，该赴彼岸星海总枢收束他我了。",
            returnPoiId: poi.id
          });
        }
      });
    }
    if (hist["m_vol6_01"] && !hist["m_vol6_02"] && (poi.id === "poi_mw_hub" || poi.id === "poi_mw_kunlunjie")) {
      out.push({
        label: "【卷六 · 幕二】于诸天星海收束他我 · 斩杀宙光截道使",
        icon: "sword", tag: "传说主线 · 实战",
        onClick: () => startStoryBoss("m_vol6_02", "宙光截道使", "传说", "sword", 0.91, "default", "宙光截道使崩灭，万界他我归于一念！北周长乐封天台正值人皇登坛，大劫将至。")
      });
    }
    if (hist["m_vol6_02"] && !hist["m_vol6_03"] && (poi.id === "poi_changle" || poi.id === "poi_mw_hub")) {
      out.push({
        label: "【卷六 · 幕三】镇守长乐封天台 · 击溃妖圣魔尊联手化身（卷六首领战）",
        icon: "blade", tag: "传说首领 · 诸界唯一",
        onClick: () => {
          gs().addFactionRep?.("fac_beizhou", 25, "封天台护道");
          startStoryBoss("m_vol6_03", "妖圣魔尊联手化身", "传说", "blade", 0.92, "default", "封天台金光冲霄！人皇大势已成，你亦借此一战证得「诸界唯一」传说境。此时九幽血海骤起异变……");
        }
      });
    }
    if (!hist["m_vol6_side_fusang"] && (poi.id === "poi_haiyan" || poi.id === "poi_sw_fusang_tree")) {
      out.push({
        label: "【卷六支线】平息扶桑神树妖界异动 · 结下妖族善缘",
        icon: "scroll", tag: "传说支线",
        onClick() {
          window.GameMissions?.completeRealQuest?.("m_vol6_side_fusang", {
            summary: "你安抚扶桑古树炎煞，妖族古部承诺于末劫中守望相助。",
            returnPoiId: poi.id
          });
        }
      });
    }

    // --- 卷七《天意自古高难问》（造化）---
    if (hist["m_vol6_03"] && !hist["m_vol7_01"] && (poi.id === "poi_u_xuehai" || poi.id === "poi_u_huangquan")) {
      out.push({
        label: "【卷七 · 幕一】深入九幽血海暗面 · 斩灭九幽血海魔尊",
        icon: "blade", tag: "造化主线 · 实战",
        onClick: () => startStoryBoss("m_vol7_01", "九幽血海魔尊", "造化", "blade", 0.91, "default", "九幽血海魔尊陨落！你顺着血海因果线识破无生老母与魔佛在赤色山脉与真空家乡的联手暗局。")
      });
    }
    if (hist["m_vol7_01"] && !hist["m_vol7_02"] && (poi.id === "poi_u_redmt" || poi.id === "poi_sw_zhenkong_white_lotus")) {
      out.push({
        label: "【卷七 · 幕二】以元始九印反制真空家乡 · 破白莲无生法相",
        icon: "sword", tag: "造化主线 · 实战",
        onClick: () => startStoryBoss("m_vol7_02", "白莲无生法相", "造化", "staff", 0.91, "default", "白莲无生法相崩碎！你彻底看破魔佛「做减求空」的万古棋局，九重天太古天庭遗迹随之剧烈共振。")
      });
    }
    if (hist["m_vol7_02"] && !hist["m_vol7_03"] && (poi.id === "poi_h_nantianmen" || poi.id === "poi_h_yaochi")) {
      out.push({
        label: "【卷七 · 幕三】登临九重天阙 · 斩灭太古天庭劫煞（卷七首领战）",
        icon: "blade", tag: "造化首领 · 占据时光",
        onClick: () => startStoryBoss("m_vol7_03", "太古天庭劫煞", "造化", "sword", 0.92, "default", "南天门雷云散尽，你占据过去未来时光长河，踏入半步彼岸！纪元终局的大幕已彻底拉开。")
      });
    }
    if (!hist["m_vol7_side_dizang"] && poi.id === "poi_u_dizang") {
      out.push({
        label: "【卷七支线】护持阴世地藏渡魂法阵",
        icon: "meditate", tag: "造化支线",
        onClick() {
          window.GameMissions?.completeRealQuest?.("m_vol7_side_dizang", {
            summary: "幽冥渡魂金光稳固，九幽魔潮的戾气大为削减。",
            returnPoiId: "poi_u_dizang"
          });
        }
      });
    }

    // --- 卷八《苍茫大地谁主沉浮》（彼岸终章）---
    if (hist["m_vol7_03"] && !hist["m_vol8_01"] && (poi.id === "poi_h_doushuai" || poi.id === "poi_mw_hub")) {
      out.push({
        label: "【卷八 · 幕一】于三十三天兜率宫定住元始道心 · 收束终极因果",
        icon: "portal", tag: "彼岸终卷 · 破劫",
        onClick() {
          window.GameMissions?.completeRealQuest?.("m_vol8_01", {
            summary: "诸世之外苦海平息，你借地球锚点与诸果之因稳住真灵，直奔生死原点与九重天建木，迎接与魔佛阿难的终局一战！",
            returnPoiId: poi.id
          });
        }
      });
    }
    if (hist["m_vol8_01"] && !hist["m_vol8_02"] && (poi.id === "poi_u_origin" || poi.id === "poi_h_jianmu")) {
      out.push({
        label: "【卷八 · 幕二】生死原点终局决战 · 逆斩「魔佛阿难 · 终局法身」",
        icon: "blade", tag: "全书终局首领战",
        onClick: () => startStoryBoss("m_vol8_02", "魔佛阿难 · 终局法身", "彼岸", "blade", 0.92, "default", "一刀断尽万古算计！魔佛阿难终局法身烟消云散，纪元末劫化解，万界重归清明。请往现代都市紫霄宫或莲台山少林故地见证完满终章。")
      });
    }
    if (hist["m_vol8_02"] && !hist["m_vol8_03"] && (poi.id === "poi_me_city" || poi.id === "poi_shaolin")) {
      out.push({
        label: "【卷八 · 终章】烟雨归舟 · 见证「一世为尊」完满结局",
        icon: "meditate", tag: "全书终章 · 圆满",
        onClick() {
          gs().set({ originLabel: "元始天尊 · 一世为尊" });
          window.GameMissions?.completeRealQuest?.("m_vol8_03", {
            summary: "不问前尘，不求来世，只一世为尊！你已走完《一世之尊》全书八卷征程，证道元始彼岸，解锁终极称号「元始天尊 · 一世为尊」，此后可自在云游真实界与诸天万界。",
            returnPoiId: poi.id
          });
        }
      });
    }

    return out;
  }

  function openUniversalL2Building(poi, building) {
    if (!poi || !building) return false;
    const s = gs().get();
    const esc = hud().escapeHtml;
    const arch = classifyL2Building(poi, building);
    const meta = L2_ARCHETYPES[arch] || L2_ARCHETYPES.general;
    const fac = resolveLocalFaction(poi);
    const facId = fac?.id || "fac_dajin";
    const facLabel = poi.faction || fac?.name || poi.name;
    const curRep = gs().getFactionRep ? gs().getFactionRep(facId) : 0;
    const desc = building.desc || (poi.name + "内一处闻名江湖的所在。");
    const chapterNote = building.first_chapter ? (" · 出自" + building.first_chapter) : "";
    const statusLine = '<p class="party-card-sub">' + esc(facLabel) + '声望 <strong>' + curRep + '</strong> · 银两 <strong>' + (s.silver ?? 0) + '</strong> 两 · 气血 <strong>' + s.outerHp + "/" + (s.outerMax || 100) + '</strong> · 内息 <strong>' + s.innerHp + "/" + (s.innerMax || 100) + '</strong></p>';
    const body = "<p>" + esc(desc) + "</p>" + statusLine + (chapterNote ? '<p class="party-card-sub">' + esc(poi.name + chapterNote) + "</p>" : "");
    const returnChoice = { label: "返回" + (poi.name || "内城") + "全图", icon: "back", onClick: () => window.GameHUD.closeEventModal() };
    const choices = hanhaiChoicesFor(poi, building);
    let npcTitle = facLabel + "管事";
    let npcGreeting = "欢迎来到" + building.name + "，阁下有何指教？";

    if (arch === "gate") {
      npcTitle = poi.name + "守门值守";
      npcGreeting = "来者止步——见阁下气度不凡，可是来打听本地风声，或是准备启程离城？";
      choices.push({
        label: "向守门人打听本域风声与传闻", icon: "scroll", tag: "声望 +3 · 银两 +8",
        onClick() {
          gs().addFactionRep?.(facId, 3, building.name + "打听风声");
          gs().addSilver(8, building.name + "江湖线报");
          gs().advanceTime(1, "门关打听");
          hud().toast("打听到" + poi.name + "近况，" + facLabel + "声望 +3，顺手赚得跑腿银 8 两");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "协助城门巡防半个时辰", icon: "guard", tag: "1 时辰 · 银两 +18 · 声望 +5",
        onClick() {
          gs().advanceTime(1, "协助巡防");
          gs().addSilver(18, building.name + "巡防酬银");
          gs().addFactionRep?.(facId, 5, building.name + "巡防");
          hud().toast("协助" + building.name + "巡防完毕，获银 18 两、" + facLabel + "声望 +5");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "出关离城 · 返回真实界大地图", icon: "map", tag: "大地图",
        onClick() { window.GameHUD.closeEventModal(); window.GameMap?.exitL2?.(poi.id, false); }
      });
    } else if (arch === "imperial_yamen") {
      npcTitle = building.name + "值守官吏";
      npcGreeting = "公门重地，严禁私斗拔兵！阁下若有军情密报或欲承接官府悬赏，可在此登记呈报。";
      choices.push({
        label: "呈递公文 · 承接官府查案差事", icon: "scroll", tag: "1 时辰 · 银两 +26 · 声望 +8",
        onClick() {
          gs().advanceTime(1, building.name + "办案");
          gs().addSilver(26, building.name + "公门赏银");
          gs().addFactionRep?.(facId, 8, building.name + "效力");
          hud().toast("办妥官府公文差事，获赏银 26 两、" + facLabel + "声望 +8");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "查阅天地人三榜与地方卷宗", icon: "codex", tag: "声望 +4 · 江湖情报",
        onClick() {
          gs().addFactionRep?.(facId, 4, building.name + "阅卷");
          hud().toast("翻阅公门卷宗，对近来江湖风云与各方动向了然于胸");
          openUniversalL2Building(poi, building);
        }
      });
    } else if (arch === "sacred_hall") {
      const isBuddha = getPoiTone(poi) === "buddhist" || /佛|大雄|法王|宝殿/.test(building.name || "");
      npcTitle = isBuddha ? (building.name + "知客僧") : (building.name + "值殿道长");
      npcGreeting = isBuddha
        ? "阿弥陀佛，佛门清净宝殿严禁动武喧哗。施主可在此焚香静心，聆听梵音。"
        : "无量天尊，三清正殿乃清修重地，切莫兵刃相见。道友不妨静坐吐纳，体悟道意。";
      choices.push({
        label: isBuddha ? "礼佛静心 · 聆听早晚课（内息回满 + 护体熟练 +12）" : "焚香静坐 · 体悟道韵（内息回满 + 调息熟练 +12）",
        icon: "meditate", tag: "免费 · 内息回满",
        onClick() {
          gs().applyHeal({ healOuter: Math.round((s.outerMax || 100) * 0.25), healInner: 9999, restoreBreath: 100 });
          bumpTechniquePractice(12, isBuddha ? "huti" : "tiaoxi");
          hud().toast("殿前静心吐纳，内息尽复，心境澄明");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "添一炷清香结善缘（10 两 · 声望 +10）", icon: "scroll", tag: "10 两 · 声望 +10",
        disabled: (s.silver || 0) < 10,
        onClick() {
          if (!gs().spendSilver(10, building.name + "香火")) return hud().toast("银两不足");
          gs().addFactionRep?.(facId, 10, building.name + "香火善缘");
          hud().toast("虔诚上香，" + facLabel + "声望 +10");
          openUniversalL2Building(poi, building);
        }
      });
    } else if (arch === "evil_lair") {
      npcTitle = building.name + "暗哨戒备";
      npcGreeting = "此处阴气森森，皆是白骨教、血衣教等左道妖人盘踞之所，绝非善地！";
      choices.push({
        label: "暗中潜伏侦查邪派密谋（正道声望 +8 · 善功 +20）", icon: "scroll", tag: "1 时辰 · 侦查",
        onClick() {
          gs().advanceTime(1, building.name + "侦查邪修");
          gs().addFactionRep?.("fac_dajin", 8, "探查左道暗窝");
          gs().addMerit(20, "探查邪派暗窝");
          hud().toast("摸清此地邪修动向，上报正道获善功 +20");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "破门清剿左道邪修（实战 · 银两与善功）", icon: "sword", tag: "实战除魔",
        onClick() {
          startShaolinBattle(poi, {
            mode: "campaign",
            foeName: building.name + "邪修头目",
            right: { name: building.name + "邪修头目", realm: s.realm || "开窍", weaponKind: "blade", sparScale: 0.90 },
            missionContext: { type: "l2_evil_lair", poiId: poi.id, buildingId: building.id, title: "清剿" + building.name }
          });
        }
      });
    } else if (arch === "hall") {
      npcTitle = facLabel + "执事长老";
      npcGreeting = "此乃" + building.name + "，主理一域要务。阁下若愿效力或演武印证，尽可直言。";
      choices.push({
        label: "接取本域差事（清查隐患）", icon: "scroll", tag: "1 时辰 · 银两 +24 · 声望 +8",
        onClick() {
          gs().advanceTime(1, building.name + "差事");
          gs().addSilver(24, building.name + "差事酬银");
          gs().addFactionRep?.(facId, 8, building.name + "差事");
          hud().toast("办妥" + poi.name + "一桩差事，得银 24 两、" + facLabel + "声望 +8");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "殿前以武会友（实战切磋）", icon: "sword", tag: "演武切磋",
        onClick() {
          startShaolinBattle(poi, {
            sparIntensity: "peer",
            missionContext: { type: "l2_spar", poiId: poi.id, buildingId: building.id, title: building.name + "论武" }
          });
        }
      });
      choices.push({
        label: "递帖拜会 · 结纳当地势力", icon: "meditate", tag: "声望 +6",
        onClick() {
          gs().addFactionRep?.(facId, 6, "拜会" + building.name);
          hud().toast("一番寒暄论道，" + facLabel + "声望 +6");
          openUniversalL2Building(poi, building);
        }
      });
    } else if (arch === "library") {
      npcTitle = building.name + "守阁人";
      npcGreeting = "卷帙浩繁，剑意藏锋。静心研读一时辰，胜过盲目苦练十日。";
      choices.push({
        label: "借阅秘藏典籍 · 研习已装配功法", icon: "scroll", tag: "1 时辰 · 熟练度 +18",
        onClick() {
          gs().advanceTime(1, building.name + "研习");
          const msg = bumpTechniquePractice(18);
          gs().addFactionRep?.(facId, 3, building.name + "借阅");
          hud().toast("于" + building.name + "潜心研读：" + msg);
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "静心观碑悟道（回内息 + 护体熟练度）", icon: "meditate", tag: "免费 · 内息回满",
        onClick() {
          gs().applyHeal({ healOuter: 0, healInner: 9999, restoreBreath: 100 });
          bumpTechniquePractice(10, "guard");
          hud().toast("观摩前贤笔意，内息尽复，护体心法亦有所悟");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "翻阅诸天神兵与功法图录", icon: "codex", tag: "典籍总览",
        onClick() { window.GameHUD.closeEventModal(); window.GameRouter.go("codex", { tab: "arsenal" }); }
      });
    } else if (arch === "arena") {
      npcTitle = building.name + "教头";
      npcGreeting = "兵器无眼，拳脚见真章。可敢上台过上几招？";
      choices.push({
        label: "登台演武切磋（实战对决）", icon: "sword", tag: "实战 · 赢取银两与声望",
        onClick() {
          startShaolinBattle(poi, {
            sparIntensity: "peer",
            missionContext: { type: "l2_arena", poiId: poi.id, buildingId: building.id, title: building.name + "演武" }
          });
        }
      });
      choices.push({
        label: "独练招式打熬筋骨（兵器/拳掌熟练度 +20）", icon: "blade", tag: "1 时辰 · 熟练度 +20",
        onClick() {
          gs().advanceTime(1, building.name + "练武");
          const msg = bumpTechniquePractice(20);
          hud().toast("于" + building.name + "挥汗演练：" + msg);
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "台下观摩高手拆招（恢复护体真气）", icon: "guard", tag: "免费 · 护体回满",
        onClick() {
          gs().applyHeal({ healOuter: Math.round((s.outerMax || 100) * 0.2), healInner: Math.round((s.innerMax || 100) * 0.2), restoreBreath: 100 });
          hud().toast("观摩拆招颇有所得，护体真气恢复圆满");
          openUniversalL2Building(poi, building);
        }
      });
    } else if (arch === "pharmacy") {
      npcTitle = building.name + "坐堂丹师";
      npcGreeting = "刀剑行走江湖，哪有不受伤的？金疮药与疗伤调理此处一应俱全。";
      const healPrice = discountPrice(16);
      const pillPrice = discountPrice(18);
      choices.push({
        label: "请丹师疗伤正骨（清全身伤势 + 回满气血内息）", icon: "meditate",
        tag: healPrice + " 两", disabled: (s.silver || 0) < healPrice,
        onClick() {
          if (!gs().spendSilver(healPrice, building.name + "疗伤")) return hud().toast("银两不足");
          gs().applyHeal({ healOuter: 9999, healInner: 9999, restoreBreath: 100, healPart: 99 });
          hud().toast("经" + building.name + "调治，周身伤势尽愈，气血内息回满");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "购置上等金疮药（×2）", icon: "silver",
        tag: pillPrice + " 两", disabled: (s.silver || 0) < pillPrice,
        onClick() {
          if (window.GameTrade && !window.GameTrade.checkFit("jinchuang_powder", 2)) return;
          if (!gs().spendSilver(pillPrice, building.name + "购药")) return hud().toast("银两不足");
          gs().addItem("jinchuang_powder", 2, building.name);
          hud().toast("已购置「金疮药」×2");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "请教本地药草丹方（免费调息 + 声望）", icon: "scroll", tag: "免费 · 声望 +4",
        onClick() {
          gs().applyHeal({ healOuter: Math.round((s.outerMax || 100) * 0.35), healInner: Math.round((s.innerMax || 100) * 0.35), restoreBreath: 60 });
          gs().addFactionRep?.(facId, 4, building.name + "请教");
          hud().toast("闻药香调息片刻，气血舒缓，" + facLabel + "声望 +4");
          openUniversalL2Building(poi, building);
        }
      });
    } else if (arch === "pagoda") {
      npcTitle = building.name + "守坛隐士";
      npcGreeting = "古迹巍然，岁寒不改。此处灵气清冽，最宜静坐吐纳、参悟武意。";
      choices.push({
        label: "静坐吐纳调息（免费回满内息 + 50% 气血）", icon: "meditate", tag: "免费 · 1 时辰",
        onClick() {
          gs().advanceTime(1, building.name + "静坐");
          gs().applyHeal({ healOuter: Math.round((s.outerMax || 100) * 0.5), healInner: 9999, restoreBreath: 100 });
          hud().toast("于" + building.name + "静坐吐纳，内息圆满、气血大复");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "参悟古迹真意（功法熟练度 +16）", icon: "scroll", tag: "1 时辰 · 熟练度 +16",
        onClick() {
          gs().advanceTime(1, building.name + "悟道");
          const msg = bumpTechniquePractice(16);
          hud().toast("仰观" + building.name + "遗韵：" + msg);
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "布施香火 / 祭礼祈福", icon: "silver", tag: "10 两 · 声望 +10",
        disabled: (s.silver || 0) < 10,
        onClick() {
          if (!gs().spendSilver(10, building.name + "祈福")) return hud().toast("银两不足");
          gs().addFactionRep?.(facId, 10, building.name + "祈福");
          hud().toast("虔心祈福，" + facLabel + "声望 +10");
          openUniversalL2Building(poi, building);
        }
      });
    } else if (arch === "tavern") {
      npcTitle = building.name + "掌柜";
      npcGreeting = "三教九流齐聚一堂，江湖风声半数都在酒桌上！客官来壶好酒还是听段新鲜事？";
      const drinkCost = discountPrice(10);
      choices.push({
        label: "听茶客说书打听江湖消息", icon: "scroll", tag: "免费 · 银两 +10 · 声望 +3",
        onClick() {
          gs().addSilver(10, building.name + "江湖线报");
          gs().addFactionRep?.(facId, 3, building.name + "打听");
          gs().advanceTime(1, "酒楼打听");
          hud().toast("在" + building.name + "听得一桩江湖秘闻，顺手赢了十两茶资，声望 +3");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "叫一桌酒菜歇脚（回满状态 + 干粮 ×3）", icon: "rations",
        tag: drinkCost + " 两", disabled: (s.silver || 0) < drinkCost,
        onClick() {
          if (window.GameTrade && !window.GameTrade.checkFit(food, 3)) return;
          if (!gs().spendSilver(drinkCost, building.name + "小酌")) return hud().toast("银两不足");
          gs().applyHeal({ healOuter: 9999, healInner: 9999, restoreBreath: 100 });
          gs().addItem(food, 3, building.name);
          hud().toast("酒足饭饱，状态回满，顺手打包干粮 ×3");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "与席间豪客以武助兴（切磋）", icon: "sword", tag: "切磋",
        onClick() {
          startShaolinBattle(poi, {
            sparIntensity: "peer",
            missionContext: { type: "l2_tavern_spar", poiId: poi.id, buildingId: building.id, title: building.name + "助兴切磋" }
          });
        }
      });
    } else if (arch === "market") {
      npcTitle = building.name + "商栈管事";
      npcGreeting = "南北货物流通于此，远行干粮、疗伤散剂、战利品折银，样样公道！";
      const packPrice = discountPrice(10);
      choices.push({
        label: "采买远行干粮包（×5 份）", icon: "rations",
        tag: packPrice + " 两", disabled: (s.silver || 0) < packPrice,
        onClick() {
          if (window.GameTrade && !window.GameTrade.checkFit(food, 5)) return;
          if (!gs().spendSilver(packPrice, building.name + "买干粮")) return hud().toast("银两不足");
          gs().addItem(food, 5, building.name);
          hud().toast("已购置干粮 ×5");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "地域特产商行（跑商买卖）", icon: "silver", tag: "低买高卖",
        onClick() { window.GameTrade && window.GameTrade.openMarketModal(poi.id, () => openUniversalL2Building(poi, building)); }
      });
      choices.push({
        label: "一键典当多余装备（50% 银两回收）", icon: "silver", tag: "回收银两",
        onClick() {
          const res = gs().sellAllSpareGear();
          hud().toast(res.message);
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "坊市淘宝（15 两碰运气）", icon: "scroll",
        tag: "15 两 · 奇物/丹药", disabled: (s.silver || 0) < 15,
        onClick() {
          if (window.GameTrade && !window.GameTrade.checkFit("jinchuang_powder", 2)) return;
          if (!gs().spendSilver(15, building.name + "淘宝")) return hud().toast("银两不足");
          const roll = Math.random();
          if (roll < 0.4) {
            gs().addItem("jinchuang_powder", 2, "坊市淘宝");
            hud().toast("慧眼识珠！淘得上等金疮药 ×2");
          } else if (roll < 0.75) {
            gs().addSilver(28, "坊市捡漏转手");
            hud().toast("竟捡漏一件古玩转手卖出 28 两！");
          } else {
            gs().addMerit(15, "坊市残卷感悟");
            hud().toast("淘得半卷前人手札，冥冥中得善功 +15！");
          }
          openUniversalL2Building(poi, building);
        }
      });
    } else if (arch === "forbidden") {
      const pRealmIdx = gs().realmIndex ? gs().realmIndex(s.realm) : 0;
      const reqRealmIdx = /yuxugong|lingshan/.test(poi.id) ? 3
        : /haiyan|longtai|peijing|xueshan/.test(poi.id) ? 2
        : /bomi|jingangsi|yuhai/.test(poi.id) ? 1 : 1;
      const reqRealmName = (gs().realmOrder || ["蓄气","开窍","外景","法身","传说","造化","彼岸"])[reqRealmIdx] || "开窍";
      const underLeveled = pRealmIdx < reqRealmIdx;
      npcTitle = building.name + "禁地碑铭";
      npcGreeting = underLeveled
        ? ("【境界威压警示】此禁地气机森严，至少须达「" + reqRealmName + "」境方可从容涉足；你当前仅「" + (s.realm || "蓄气") + "」境，强闯必遭凶险！")
        : "此处气机诡谲，历代强者遗泽与凶险并存。你已具备足够境界，可酌情深入探查。";
      choices.push({
        label: underLeveled ? ("屏息远观禁地碑纹（安全感悟 · 善功 +12）") : "深入禁地探查（实战或获秘境奇遇）",
        icon: "portal",
        tag: underLeveled ? "安全 · 避开威压" : "推荐「" + reqRealmName + "」",
        onClick() {
          if (underLeveled) {
            gs().advanceTime(1, building.name + "远观");
            gs().addMerit(12, building.name + "远观碑纹");
            hud().toast("你量力而行，在禁地外围静观道纹，得善功 +12");
            openUniversalL2Building(poi, building);
            return;
          }
          if (Math.random() < 0.55) {
            startShaolinBattle(poi, {
              mode: "campaign",
              foeName: building.name + "镇守傀儡",
              right: { name: building.name + "镇守傀儡", realm: reqRealmName, weaponKind: "blade", sparScale: 0.90 },
              missionContext: { type: "l2_forbidden", poiId: poi.id, buildingId: building.id, title: building.name + "秘境遭遇" }
            });
          } else {
            gs().advanceTime(1, building.name + "探查");
            gs().addMerit(35, building.name + "秘境奇遇");
            gs().addSilver(40, building.name + "遗宝");
            hud().toast("深入" + building.name + "全身而退，拾获遗宝 40 两与善功 +35！");
            openUniversalL2Building(poi, building);
          }
        }
      });
      if (underLeveled) {
        choices.push({
          label: "明知凶险强行闯阵（越阶试炼 · " + reqRealmName + "境守卫）",
          icon: "sword", tag: "极危 · 越阶实战",
          onClick() {
            startShaolinBattle(poi, {
              mode: "campaign",
              foeName: building.name + "禁地守卫",
              right: { name: building.name + "禁地守卫", realm: reqRealmName, weaponKind: "blade", sparScale: 0.62 },
              missionContext: { type: "l2_forbidden", poiId: poi.id, buildingId: building.id, title: building.name + "强闯越阶" }
            });
          }
        });
      }
      choices.push({
        label: "外围查勘阵纹遗迹（安全 · 熟练度 +15）", icon: "scroll", tag: "1 时辰 · 安全",
        onClick() {
          gs().advanceTime(1, building.name + "查勘");
          const msg = bumpTechniquePractice(15);
          gs().addMerit(8, building.name + "查勘");
          hud().toast("于外围细察阵纹，获善功 +8；" + msg);
          openUniversalL2Building(poi, building);
        }
      });
    } else if (arch === "wharf") {
      npcTitle = building.name + "船帮管事";
      npcGreeting = "帆影往来，水路最省脚程。阁下可是要押一趟短途货船，还是备齐干粮出港？";
      choices.push({
        label: "接一趟水路护货差事", icon: "silver", tag: "1 时辰 · 银两 +22 · 声望 +5",
        onClick() {
          gs().advanceTime(1, building.name + "护货");
          gs().addSilver(22, building.name + "护货酬银");
          gs().addFactionRep?.(facId, 5, building.name + "护货");
          hud().toast("护送商船平安入港，获酬银 22 两、" + facLabel + "声望 +5");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "备齐水路干粮（×5 份）", icon: "rations",
        tag: discountPrice(10) + " 两", disabled: (s.silver || 0) < discountPrice(10),
        onClick() {
          const p = discountPrice(10);
          if (window.GameTrade && !window.GameTrade.checkFit(food, 5)) return;
          if (!gs().spendSilver(p, building.name + "干粮")) return hud().toast("银两不足");
          gs().addItem(food, 5, building.name);
          hud().toast("已备齐水路干粮 ×5");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "登船离港 · 返回真实界大地图", icon: "map", tag: "大地图",
        onClick() { window.GameHUD.closeEventModal(); window.GameMap?.exitL2?.(poi.id, false); }
      });
    } else {
      npcTitle = facLabel + "门人";
      npcGreeting = "此处清幽雅致，正是" + building.name + "。远来是客，不妨小坐叙话或切磋一二。";
      choices.push({
        label: "递帖拜会门人（结交本地势力）", icon: "scroll", tag: "1 时辰 · 声望 +6 · 银两 +12",
        onClick() {
          gs().advanceTime(1, "拜会" + building.name);
          gs().addFactionRep?.(facId, 6, "拜会" + building.name);
          gs().addSilver(12, building.name + "赠礼");
          hud().toast("拜会" + building.name + "相谈甚欢，" + facLabel + "声望 +6，受赠程仪 12 两");
          openUniversalL2Building(poi, building);
        }
      });
      choices.push({
        label: "园中切磋论武（实战）", icon: "sword", tag: "以武会友",
        onClick() {
          startShaolinBattle(poi, {
            sparIntensity: "peer",
            missionContext: { type: "l2_manor_spar", poiId: poi.id, buildingId: building.id, title: building.name + "论武" }
          });
        }
      });
      choices.push({
        label: "借厢房小憩调息（免费恢复 50% 状态）", icon: "meditate", tag: "免费 · 气血内息 +50%",
        onClick() {
          gs().applyHeal({ healOuter: Math.round((s.outerMax || 100) * 0.5), healInner: Math.round((s.innerMax || 100) * 0.5), restoreBreath: 80 });
          hud().toast("于" + building.name + "小憩片刻，气血内息大有恢复");
          openUniversalL2Building(poi, building);
        }
      });
    }

    if (window.GameTaiko && window.GameTaiko.isBoardEligiblePoi(poi)) {
      choices.push({ label: "查看城镇委托板（接取 / 交差）", icon: "scroll", tag: "城镇委托", onClick: () => window.GameTaiko.openCommissionBoard(poi.id, () => openUniversalL2Building(poi, building)) });
    }
    choices.push(returnChoice);
    hud().openEventModal({
      variant: "services",
      badge: meta.badge + " · " + (poi.faction || poi.name),
      title: building.name,
      npc: resolveLocalNpc(poi, building, npcTitle, npcGreeting, meta.icon),
      body,
      choices
    });
    return true;
  }

  function hasBuildingInteraction(poi, building) {
    if (!poi || !building) return false;
    return true;
  }

  function buildingHint(poi, building) {
    if (poi?.id === "poi_shaolin" && SHAOLIN_HINTS[building.id]) return SHAOLIN_HINTS[building.id];
    const arch = classifyL2Building(poi, building);
    return (L2_ARCHETYPES[arch] || L2_ARCHETYPES.general).hint;
  }

  function openBuildingInteraction(poi, building) {
    if (!poi || !building) return false;
    if (poi.id === "poi_shaolin" && SHAOLIN_HINTS[building.id]) {
      return openShaolinBuilding(poi, building);
    }
    return openUniversalL2Building(poi, building);
  }

  function getCustomAnchors(poiId) {
    return buildCustomAnchorsForPoi(poiId);
  }

  window.GameServices = {
    getServicesForPoi, openPoiServices, getShopStock, openService, serviceForBuilding,
    L2_CUSTOM_ANCHORS, getCustomAnchors, openCustomAnchor,
    hasBuildingInteraction, buildingHint, openBuildingInteraction, classifyL2Building
  };

})();
