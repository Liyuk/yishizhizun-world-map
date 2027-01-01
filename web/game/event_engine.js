(function () {
  "use strict";

  const FOOD_ID = "food:军中干粮";
  const definitions = new Map();
  const gs = () => window.GameState;
  const toast = message => window.GameHUD?.toast(message);
  const currencies = { silver: "银两", rations: "干粮", merit: "善功", sectContrib: "门派贡献" };
  const fail = message => ({ ok: false, message });
  const resolve = (value, context) => typeof value === "function" ? value(context) : value;
  const list = value => Array.isArray(value) ? value : [value];

  function register(definition) {
    if (!definition?.id) throw new TypeError("Event definitions need an id");
    definitions.set(definition.id, definition);
    return definition;
  }

  function matches(conditions = {}, context = {}) {
    const s = gs().get();
    const poiId = context.poiId ?? context.poi?.id ?? s.currentPoiId;
    const poi = context.poi || window.WORLD_DATA?.pois?.find(entry => entry.id === poiId);
    const location = { poiId, poiType: context.poiType ?? poi?.category, regionId: context.regionId ?? poi?.region_id,
      roadType: context.roadType };
    for (const key of Object.keys(location)) {
      if (conditions[key] != null && !list(conditions[key]).some(value => list(location[key]).includes(value))) return false;
    }
    const realm = gs().realmIndex(s.realm);
    const realmIndex = value => typeof value === "number" ? value : gs().realmIndex(value);
    if (conditions.minRealm != null && realm < realmIndex(conditions.minRealm)) return false;
    if (conditions.maxRealm != null && realm > realmIndex(conditions.maxRealm)) return false;
    if (conditions.minDay != null && s.day < conditions.minDay) return false;
    if (conditions.hasFlag && !list(conditions.hasFlag).every(flag => Object.hasOwn(s.storyFlags, flag) && s.storyFlags[flag])) return false;
    if (conditions.notFlag && list(conditions.notFlag).some(flag => Object.hasOwn(s.storyFlags, flag) && s.storyFlags[flag])) return false;
    return !conditions.hasItem || list(conditions.hasItem).every(item =>
      gs().getItemQty(typeof item === "string" ? item : item.id) >= (item.qty ?? 1));
  }

  function evaluate(context = {}, trigger) {
    return [...definitions.values()].filter(event => (!trigger || event.trigger === trigger) &&
      matches(event.conditions, context));
  }

  function balance(key) {
    return key === "rations" ? gs().getItemQty(FOOD_ID) : Number(gs().get()[key]) || 0;
  }

  function checkChoice(choice, context = {}) {
    const cost = resolve(choice.cost, context) || {};
    const conditions = { ...choice.conditions, ...choice.condition };
    for (const key of ["minRealm", "hasFlag", "hasItem"]) {
      if (cost[key] != null) conditions[key] = cost[key];
    }
    if (!matches(conditions, context)) return fail("尚未满足此选项的条件");
    for (const [key, label] of Object.entries(currencies)) {
      if (cost[key] == null) continue;
      if (!Number.isFinite(cost[key]) || cost[key] < 0) return fail("花费无效");
      if (balance(key) < cost[key]) return fail(label + "不足，需 " + cost[key]);
    }
    if (typeof window !== "undefined" && window.GameTrade) {
      const requested = resolve(choice.effects, context);
      if (Array.isArray(requested)) {
        for (const effect of requested) {
          let id = null, qty = 0;
          if (effect.type === "addItem" || effect.type === "addTechnique") {
            id = resolve(effect.id, context) ?? resolve(effect.value, context);
            qty = effect.qty ?? 1;
          } else if (effect.type === "rations") {
            qty = Number(resolve(effect.value, context) ?? effect.amount) || 0;
            id = FOOD_ID;
          }
          if (id && qty > 0 && !window.GameTrade.canFitItem(id, qty)) return fail(window.GameTrade.capacityMessage(id, qty));
        }
      }
    }
    return { ok: true, cost };
  }

  function changeCurrency(key, delta, reason) {
    if (!Number.isFinite(delta)) return fail("数值无效");
    if (balance(key) + delta < 0) return fail(currencies[key] + "不足");
    if (!delta) return { ok: true };
    if (key === "silver") gs().addSilver(delta, reason);
    else if (key === "merit") gs().addMerit(delta, reason);
    else if (key === "rations") {
      if (delta > 0) { if (window.GameTrade && !window.GameTrade.canFitItem(FOOD_ID, delta)) return fail(window.GameTrade.capacityMessage(FOOD_ID, delta)); gs().addItem(FOOD_ID, delta); }
      else gs().removeItem(FOOD_ID, -delta);
    } else gs().set({ sectContrib: balance(key) + delta });
    return { ok: true };
  }

  function applyEffect(effect, context, pending) {
    const reason = effect.reason || context.reason || "江湖际遇";
    const value = resolve(effect.value, context);
    const id = resolve(effect.id, context);
    if (Object.hasOwn(currencies, effect.type)) return changeCurrency(effect.type, value ?? effect.amount, reason);

    switch (effect.type) {
      case "addItem":
      case "addTechnique": {
        const item = window.GameItems.getItem(id ?? value);
        const qty = effect.qty ?? 1;
        if (!item || !Number.isInteger(qty) || qty < 1 ||
          (effect.type === "addTechnique" && item.category !== "manual")) return fail("未找到可取得的物品或功法");
        const before = gs().getItemQty(item.id);
        gs().addItem(item.id, qty);
        if (gs().getItemQty(item.id) < before + qty) return fail(window.GameTrade ? window.GameTrade.capacityMessage(item.id, qty) : "未能取得物品");
        break;
      }
      case "heal":
        gs().applyHeal(value ?? effect.effect);
        break;
      case "advanceShichen": {
        const amount = value ?? effect.amount;
        if (!Number.isInteger(amount) || amount < 0) return fail("时辰无效");
        const elapsed = gs().advanceTime(amount, reason);
        pending.samsaraTrigger ||= elapsed.samsaraTrigger;
        break;
      }
      case "setFlag":
        if (typeof id !== "string" || !id) return fail("缺少事件标记");
        gs().set({ storyFlags: { ...gs().get().storyFlags, [id]: value ?? true } });
        break;
      case "practiceTechnique": {
        const result = gs().practiceTechnique(id ?? value, effect);
        if (!result.ok) return result;
        pending.samsaraTrigger ||= result.samsaraTrigger;
        pending.messages.push(result.message);
        break;
      }
      case "startMission": {
        const result = window.GameMissions.accept(id ?? value);
        if (!result.ok) return result;
        break;
      }
      case "startBattle":
        pending.battle = value || effect.options || {};
        break;
      case "toast":
        pending.messages.push(value ?? effect.message);
        break;
      default:
        return fail("未知事件效果：" + effect.type);
    }
    return { ok: true };
  }

  function runChoice(choice, context = {}, { prompt = true } = {}) {
    const check = checkChoice(choice, context);
    if (!check.ok) return check;
    const pending = { messages: [], samsaraTrigger: false };
    const result = gs().transaction(() => {
      for (const key of Object.keys(currencies)) {
        if (check.cost[key]) changeCurrency(key, -check.cost[key], context.reason);
      }
      for (const effect of resolve(choice.effects, context) || []) {
        const applied = applyEffect(effect, context, pending);
        if (!applied.ok) return applied;
      }
      return { ok: true, samsaraTrigger: pending.samsaraTrigger };
    });
    if (!result.ok) return result;
    pending.messages.forEach(toast);
    const launch = pending.battle ? () => window.GameRouter?.go("battle", pending.battle) : undefined;
    if (result.samsaraTrigger && prompt) window.GameEvents?.presentSamsara(launch);
    else launch?.();
    return result;
  }

  function present(id, context = {}) {
    const event = definitions.get(id);
    if (!event || !matches(event.conditions, context)) return false;
    const options = resolve(event.dialog, context) || {};
    const show = () => {
      if (!matches(event.conditions, context)) return;
      if (!event.dialog) return;
      const choices = (resolve(event.choices, context) || []).map(choice => {
        const check = checkChoice(choice, context);
        return { ...choice, disabled: !check.ok, tag: check.ok ? choice.tag : check.message,
          onClick() {
            if (!matches(event.conditions, context)) return;
            const result = runChoice(choice, context);
            if (!result.ok) toast(result.message);
          } };
      });
      window.GameHUD?.openEventModal({ ...options, choices });
    };
    if (event.effects) {
      const result = runChoice({ effects: event.effects }, context, { prompt: false });
      if (!result.ok) return false;
      if (result.samsaraTrigger) {
        window.GameEvents?.presentSamsara(show);
        return true;
      }
    }
    show();
    return true;
  }

  window.GameEventEngine = { FOOD_ID, register, matches, evaluate, checkChoice, runChoice, present };
})();
