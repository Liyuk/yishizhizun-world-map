(function(){
  "use strict";

  const tabs = {
    inventory: "行囊装备",
    techniques: "功法突破",
    arsenal: "神兵典籍",
    identity: "身份职业",
    curios: "名物志",
    factions: "势力门派",
    quests: "任务志",
    town: "置业派遣",
    achievements: "成就录",
    guide: "玩法说明"
  };
  const realms = {
    xuqi: "蓄气", kaiqiao: "开窍", waijing: "外景", fashen: "法身",
    chuanshuo: "传说", zaohua: "造化", bian: "彼岸"
  };
  let guideCache = null;
  let guideLoading = false;
  let showAllTabs = false;
  const categories = { cuipo: "摧破", huti: "护体", qingling: "轻灵", tiaoxi: "调息" };
  const EQUIP_SLOTS = [
    { id: "weaponShort", label: "短兵" },
    { id: "weaponMid", label: "中兵" },
    { id: "weaponLong", label: "长兵" },
    { id: "armor", label: "护甲" },
    { id: "treasure", label: "秘宝" },
    { id: "accessory", label: "饰品" },
    { id: "mask", label: "面具" }
  ];
  const BAG_FILTERS = [
    { id: "all", label: "全部" },
    { id: "weapon", label: "兵器" },
    { id: "armor", label: "防具秘宝" },
    { id: "medicine", label: "丹药" },
    { id: "food", label: "干粮" },
    { id: "item", label: "道具" },
    { id: "trade", label: "商货特产" }
  ];
  const TECH_SLOTS = [
    { id: "neigong", label: "主修内功" },
    { id: "cuipo1", label: "摧破①" },
    { id: "cuipo2", label: "摧破②" },
    { id: "huti", label: "护体" },
    { id: "qingling", label: "轻灵" },
    { id: "tiaoxi", label: "调息" }
  ];
  const COMBAT_STATS = [
    ["maxHp", "气血上限", "hp"], ["maxGuard", "护体真气", "guard"], ["outerAtk", "外功威力", "blade"],
    ["innerAtk", "内功威力", "qi"], ["pierce", "破防", "weaponShort"], ["dodge", "闪避", "footwork"],
    ["speed", "身法速率", "stance"], ["qiRate", "提气速率", "meditate"], ["resistSeal", "抗封脉", "shield"]
  ];
  const MERIDIANS = [
    ["head", "头", "user"], ["chest", "胸", "guard"], ["belly", "腹", "qi"],
    ["hand", "手", "spark"], ["foot", "足", "footwork"]
  ];
  const icon = window.GameIcons.svg;
  const escapeHtml = window.GameHUD.escapeHtml;
  const REALM_ORDER = ["蓄气", "开窍", "外景", "法身", "传说", "造化", "彼岸"];

  let root, profile, content;
  let tab = "inventory";
  let memberId;
  let bagFilter = "all";
  let arsenalFilter = "all";
  let arsenalOwnedOnly = false;
  let selectedItemId = null;
  let selectedTechSlot = "neigong";
  let selectedTechName = null;
  let hoveredItemId = null;
  let preview;

  function node(tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text != null) el.textContent = text;
    return el;
  }

  function portrait(ch) {
    const img = node("img", "");
    img.src = window.GameState.getPortraitUrl(ch);
    img.alt = ch?.name || "轮回者";
    img.loading = "lazy";
    return img;
  }

  function toast(msg) {
    if (window.GameHUD && window.GameHUD.toast) window.GameHUD.toast(msg);
  }

  function tabLock(key) {
    const api = window.GameFeatureUnlocks;
    if (!api || !api.getTabLock) return { gated: false, unlocked: true };
    return api.getTabLock(key);
  }

  function announceLockedTab(key) {
    const lock = tabLock(key);
    if (lock.gated && !lock.unlocked) toast("「" + lock.label + "」" + lock.lockText);
  }

  function renderLockedTab(lock) {
    const box = node("div", "feature-lock-panel");
    box.dataset.featureLock = lock.id;
    const mark = node("div", "feature-lock-mark");
    mark.innerHTML = icon("lock");
    mark.setAttribute("aria-hidden", "true");
    box.append(mark, node("h3", "feature-lock-title", "「" + lock.label + "」尚未解锁"), node("p", "feature-lock-text", lock.lockText + "。"));
    content.append(box);
  }

  function appendOriginal(element, item) {
    element.insertAdjacentHTML("beforeend", window.GameItems.originalBadge(item));
  }

  function techniqueInfo(entry) {
    const key = entry?.id || entry?.name || entry;
    return window.GameItems.listByCategory("manual").find(item => item.id === key || item.name === key) || entry;
  }

  const BESPOKE_CODEX_IDS = new Set(["mn_bajiu","mn_biantian_jidi","mn_busi_yinfa","mn_daoyi_yin","mn_fatian_xiangdi","mn_haoran_zhiqi","mn_huanxing_dafa","mn_jianchu_wuwo","mn_jietian_sword","mn_jinzhongzhao","mn_kaitian_yin","mn_luohan_quan","mn_nianhua_zhi","mn_pojie_daofa","mn_rulai_palm","mn_sheshen_jue","mn_tianwai_feixian","mn_tiebushan","mn_wuji_yinfa","mn_xiuli_qiankun","mn_yijinjing","mn_yiqi_sanqing","mn_yuanshi_jinzhang","mn_yuanshi_jiuyin","wp_baihong_sword","wp_bawang_juedao","wp_dashen_bian","wp_dinghai_zhu","wp_donghuang_zhong","wp_duren_qin","wp_ex_001","wp_ex_002","wp_ex_003","wp_ex_004","wp_ex_006","wp_ex_009","wp_ex_010","wp_ex_012","wp_ex_015","wp_ex_018","wp_ex_020","wp_ex_021","wp_ex_027","wp_ex_030","wp_fantian_yin","wp_fengshen_bang","wp_foqian_qingdeng","wp_guangyin_dao","wp_haotian_mirror","wp_huangquan_haigu","wp_hunyuan_jindou","wp_jinsheng_jing","wp_liuhun_fan","wp_liuhuo","wp_lunhui_fu","wp_lunhui_yin","wp_luoshu","wp_minghai_sword","wp_mohuang_claw","wp_pangu_banner","wp_panguan_bi","wp_puti_miaoshu","wp_qingping_sword","wp_qisha_bei","wp_renhuang_sword","wp_sanbao_ruyi","wp_shanhe_sheji","wp_shengsi_bu","wp_taiji_tu","wp_tianzhu_axe","wp_wanjie_tongshi","wp_wuzhishan","wp_xinghuang_qi","wp_yaosheng_qiang","wp_zhuguo_zhiyin","wp_zhutian_qingyun","wp_zhutian_shengsilun","wp_zhuxian_swords"]);

  function itemArtUrl(item) {
    if (!item) return "../assets/v6_bespoke/codex/cat_item_token.png";
    const id = String(item.id || "");
    if (BESPOKE_CODEX_IDS.has(id)) return "../assets/v6_bespoke/codex/" + id + ".png";
    const cat = String(item.category || "");
    const blob = (item.name || "") + " " + (item.school || "") + " " + (item.kind || "") + " " + (item.tier || "");
    if (cat === "food" || /ration|water|camel|干粮|菜|茶|酒/.test(id + blob)) {
      if (/茶/.test(blob)) return "../assets/v6_bespoke/codex/cat_food_tea.png";
      if (/酒|饮/.test(blob)) return "../assets/v6_bespoke/codex/cat_food_drink.png";
      return "../assets/v6_bespoke/codex/cat_food_snack.png";
    }
    if (cat === "medicine" || /pill|herb|balm|powder|tonic|丹|丸|散|药/.test(id + blob)) {
      if (/毒/.test(blob)) return "../assets/v6_bespoke/codex/cat_med_poison.png";
      if (/丹|丸/.test(blob)) return "../assets/v6_bespoke/codex/cat_med_pill.png";
      return "../assets/v6_bespoke/codex/cat_med_elixir.png";
    }
    if (cat === "manual" || id.startsWith("mn_")) {
      if (/刀/.test(blob)) return "../assets/v6_bespoke/codex/cat_mn_blade.png";
      if (/剑/.test(blob)) return "../assets/v6_bespoke/codex/cat_mn_sword.png";
      if (/佛|少林|金刚|罗汉|如来|禅|菩提|易筋/.test(blob)) return "../assets/v6_bespoke/codex/cat_mn_buddha.png";
      if (/道|玉虚|元始|太上|三清|真武/.test(blob)) return "../assets/v6_bespoke/codex/cat_mn_dao.png";
      if (/魔|幽|天魔|血/.test(blob)) return "../assets/v6_bespoke/codex/cat_mn_demon.png";
      if (/步|身法|轻功/.test(blob)) return "../assets/v6_bespoke/codex/cat_mn_movement.png";
      return "../assets/v6_bespoke/codex/cat_mn_martial.png";
    }
    if (cat === "armor" || /甲|衣|袍|衫/.test(blob)) return "../assets/v6_bespoke/codex/cat_wp_garment.png";
    if (cat === "weapon" || id.startsWith("wp_")) {
      if (/剑/.test(blob)) return "../assets/v6_bespoke/codex/cat_wp_sword.png";
      if (/刀/.test(blob)) return "../assets/v6_bespoke/codex/cat_wp_blade.png";
      if (/钟|塔/.test(blob)) return "../assets/v6_bespoke/codex/cat_wp_bell_pagoda.png";
      if (/印|镜|图/.test(blob)) return "../assets/v6_bespoke/codex/cat_wp_mirror_seal.png";
      if (/棍|杖|枪|斧|鞭/.test(blob)) return "../assets/v6_bespoke/codex/cat_wp_heavy.png";
      return "../assets/v6_bespoke/codex/cat_wp_artifact.png";
    }
    if (/通识符|轮回/.test(blob)) return "../assets/v6_bespoke/codex/cat_item_samsara.png";
    if (/符/.test(blob)) return "../assets/v6_bespoke/codex/cat_item_talisman.png";
    return "../assets/v6_bespoke/codex/cat_item_token.png";
  }

  function itemOf(id) {
    return window.GameItems && id ? window.GameItems.getItem(id) : null;
  }

  function qtyOf(id) {
    return window.GameState.getItemQty ? window.GameState.getItemQty(id) : 0;
  }

  function realmIndex(realm) {
    const name = String(realm || "开窍");
    for (let i = 0; i < REALM_ORDER.length; i++) {
      if (name.indexOf(REALM_ORDER[i]) >= 0) return i;
    }
    return 1;
  }

  function unlockedRealmKeys(realm) {
    const idx = realmIndex(realm);
    const keys = ["xuqi", "xuqi_kaiqiao"];
    if (idx >= 1) keys.push("kaiqiao");
    if (idx >= 2) keys.push("waijing");
    if (idx >= 3) keys.push("fashen");
    if (idx >= 4) keys.push("chuanshuo", "chuanshuo_zaohua_bian");
    if (idx >= 5) keys.push("zaohua");
    if (idx >= 6) keys.push("bian");
    return keys;
  }

  function rarity(item) {
    if (!item) return "";
    if (/彼岸|造化|绝世|天仙/.test(item.tier)) return " rarity-legendary";
    if (/宝兵|法器|法衣|外景/.test(item.tier)) return " rarity-rare";
    return " rarity-common";
  }

  function showProfile(s, ch) {
    const doll = node("div", "paper-doll");
    const box = node("div", "codex-portrait-box");
    box.append(portrait(ch));
    const name = node("div", "doll-name", ch?.name || "轮回者");
    name.append(node("span", "seal-tag gold", s.realm));
    const body = node("div", "meridian-body has-art");
    body.setAttribute("aria-label", "五部经络与伤势");
    body.setAttribute("role", "group");
    const artImg = node("img", "meridian-art");
    artImg.src = "../assets/ui/paperdoll_meridian.png";
    artImg.alt = "经络铜人图";
    body.append(artImg);
    const parts = s.parts || s.battle?.left?.parts || {};
    for (const [id, label, glyph] of MERIDIANS) {
      const injury = Number(parts[id]) || 0;
      const point = node("span", "meridian-point" + (injury ? " is-hurt" : ""));
      point.dataset.part = id;
      point.title = label + (injury ? "部伤势 " + injury : "部经络通畅");
      point.innerHTML = icon(glyph);
      point.append(node("span", "", label + (injury ? " " + injury : "")));
      body.append(point);
    }
    const grid = node("div", "paper-doll-slots");
    grid.append(body);
    for (const { id, label } of EQUIP_SLOTS) {
      const item = itemOf(s.equipment?.[id]);
      const btn = node("button", "equip-slot" + (item ? " is-filled" : "") + rarity(item));
      btn.type = "button";
      btn.dataset.unequip = id;
      btn.disabled = !item;
      btn.title = item ? [item.tier, "点击卸下" + item.name].filter(Boolean).join(" · ") : label;
      const slotLabel = node("span", "equip-slot-label");
      slotLabel.innerHTML = icon(id);
      slotLabel.append(label);
      btn.append(slotLabel, node("strong", "equip-slot-name", item ? item.name : "空位"));
      appendOriginal(btn, item);
      grid.append(btn);
    }
    const stats = window.GameState.getComputedStats(null, null, memberId);
    const hpMax = memberId ? stats.maxHp : (s.outerMax || stats.maxHp || 100);
    const hpCur = memberId ? hpMax : (s.outerHp ?? hpMax);
    const qiMax = memberId ? stats.maxHp : (s.innerMax || stats.maxHp || 100);
    const qiCur = memberId ? qiMax : (s.innerHp ?? qiMax);
    const gMax = memberId ? stats.maxGuard : (s.guardMax || stats.maxGuard || 100);
    const gCur = memberId ? gMax : (s.guard ?? gMax);
    const vitals = node("div", "doll-vitals");
    const addVital = (label, cur, max, cls) => {
      const row = node("div", "doll-vital-row");
      const track = node("span", "doll-vital-track " + cls);
      const fill = node("i", "");
      fill.style.width = Math.max(0, Math.min(100, Math.round((cur / Math.max(1, max)) * 100))) + "%";
      track.append(fill);
      row.append(
        node("span", "doll-vital-label", label),
        track,
        node("span", "doll-vital-num", cur + "/" + max)
      );
      vitals.append(row);
    };
    addVital("气血", hpCur, hpMax, "is-hp");
    addVital("内息", qiCur, qiMax, "is-qi");
    addVital("护体", gCur, gMax, "is-guard");
    const hurtList = MERIDIANS
      .map(([id, label]) => [label, Number(parts[id]) || 0])
      .filter(([, v]) => v > 0)
      .map(([label, v]) => label + "伤 " + v);
    const statusRow = node("div", "doll-status-row");
    statusRow.append(
      node("span", "doll-vital-label", "状态"),
      node("span", "seal-tag " + (hurtList.length ? "" : "jade"), hurtList.length ? hurtList.join(" · ") : "周身无碍")
    );
    vitals.append(statusRow);
    doll.append(box, name, vitals);
    if (!memberId && window.GameTalents) {
      const T = window.GameTalents;
      const traitIds = T.normalizeTraits(s.innateTraits, s.destinyTrait || s.originLabel);
      const traitSec = node("div", "talents-section");
      const tHead = node("div", "talents-section-head");
      tHead.append(node("strong", "", "先天命格"), node("span", "", traitIds.length + " 枚"));
      const tList = node("div", "trait-list");
      traitIds.forEach(id => {
        const tr = T.getTrait(id);
        if (!tr) return;
        const tier = T.getTier(tr.tier);
        const chip = node("span", "trait-chip is-" + tr.polarity);
        const mods = T.formatEffects(tr.effects).join(" · ");
        chip.title = tr.desc + (mods ? " | 效果：" + mods : "") + (tr.acquireHint ? " | 途径：" + tr.acquireHint : "");
        chip.append(
          node("span", "trait-polarity-dot", ""),
          node("span", "trait-tier-tag tier-" + tr.tier, tier.name),
          node("span", "", tr.name)
        );
        tList.append(chip);
      });
      traitSec.append(tHead, tList);
      doll.append(traitSec);

      const unlocked = Array.isArray(s.learnedTalents) ? s.learnedTalents : [];
      const active = Array.isArray(s.activeTalents) ? s.activeTalents : [];
      const maxActive = (T.getData && T.getData().maxActiveTalents) || 6;
      const talSec = node("div", "talents-section");
      const lHead = node("div", "talents-section-head");
      lHead.append(node("strong", "", "后天天赋 · 心得"), node("span", "", "已启用 " + active.length + "/" + maxActive + " · 已悟 " + unlocked.length + "/" + T.listTalents().length));
      const lList = node("div", "trait-list");
      const showList = unlocked.length ? unlocked.map(id => T.getTalent(id)).filter(Boolean) : T.listTalents().slice(0, 4);
      showList.forEach(tal => {
        const isUnlocked = unlocked.includes(tal.id);
        const isActive = active.includes(tal.id);
        const tier = T.getTier(tal.tier);
        const btn = node("button", "talent-chip" + (isActive ? " is-active" : "") + (!isUnlocked ? " is-locked" : ""));
        btn.type = "button";
        if (isUnlocked) btn.dataset.toggleTalent = tal.id;
        else btn.disabled = true;
        const mods = T.formatEffects(tal.effects).join(" · ");
        btn.title = tal.schoolName + " · " + tal.desc + " | 效果：" + mods + " | 解锁：" + tal.unlockText + (isUnlocked ? " | 点击切换启用/停用" : "");
        btn.append(
          node("span", "trait-tier-tag tier-" + tal.tier, tier.name),
          node("span", "", tal.name + (isActive ? " · 运" : !isUnlocked ? " · 未悟" : ""))
        );
        lList.append(btn);
      });
      talSec.append(lHead, lList);
      doll.append(talSec);
    } else if (!memberId && window.GameState.getDestinyPerk) {
      const dp = window.GameState.getDestinyPerk();
      if (dp) {
        const dpEl = node("div", "destiny-perk-banner");
        dpEl.append(node("span", "seal-tag", "先天命格 · " + dp.name), node("small", "", dp.summary));
        doll.append(dpEl);
      }
    }
    if (memberId) doll.append(node("p", "party-card-sub", "同行者的装备与功法可在交战时助阵。"));
    doll.append(grid);
    profile.replaceChildren(doll);
  }

  function showStats() {
    const api = window.GameState;
    const base = api.getComputedStats(null, null, memberId);
    const panel = node("section", "character-stats");
    const title = node("h4", "mission-title", "六项属性");
    const previewLabel = node("span", "preview-label");
    title.append(previewLabel);
    const attributes = node("div", "attr-grid");
    const derived = node("div", "derived-grid");
    const deltas = [];

    function statValue(key, value, isAttribute) {
      const number = node("strong", "sheet-value", value);
      const badge = node("span", "stat-delta");
      badge.hidden = true;
      deltas.push({ key, value, badge, isAttribute });
      number.append(badge);
      return number;
    }

    const scale = Math.max(36, ...Object.values(base.attrs));
    for (const { key, name, desc } of api.ATTR_META) {
      const value = base.attrs[key];
      const { breakdown } = base;
      const cell = node("div", "attr-cell");
      cell.tabIndex = 0;
      const label = node("span", "attr-label", name);
      const details = `基础 ${breakdown.base[key]} · 境界 ${breakdown.realm[key]} · 装备 ${breakdown.gear[key]} · 功法 ${breakdown.art[key]}`;
      const tip = node("span", "attr-tooltip", details + " · " + desc);
      cell.setAttribute("aria-label", name + " " + value + " · " + tip.textContent);
      const meter = node("meter", "attr-meter");
      meter.max = scale;
      meter.value = value;
      meter.setAttribute("aria-label", name);
      cell.append(label, statValue(key, value, true), meter, tip);
      attributes.append(cell);
    }
    for (const [key, label, glyph] of COMBAT_STATS) {
      const cell = node("div", "stat-cell");
      cell.innerHTML = icon(glyph);
      cell.append(label, statValue(key, base[key], false));
      derived.append(cell);
    }
    panel.append(title, attributes, node("h4", "mission-title", "战斗数值"), derived);
    content.append(panel);
    preview = { base, deltas, label: previewLabel };
  }

  function updatePreview() {
    if (!preview) return;
    const id = hoveredItemId || selectedItemId;
    const item = itemOf(id);
    const candidate = canEquip(item) && qtyOf(id) > 0 ? item : null;
    const simulatedEquip = candidate ? { [candidate.slot]: candidate.id } : null;
    const compared = simulatedEquip ? window.GameState.getComputedStats(simulatedEquip, null, memberId) : preview.base;
    preview.label.textContent = candidate ? "试装 · " + candidate.name : "";
    for (const { key, value, badge, isAttribute } of preview.deltas) {
      const delta = (isAttribute ? compared.attrs[key] : compared[key]) - value;
      badge.hidden = !delta;
      badge.classList.toggle("delta-up", delta > 0);
      badge.classList.toggle("delta-down", delta < 0);
      badge.textContent = delta ? (delta > 0 ? "+" : "") + delta : "";
    }
    for (const card of content.querySelectorAll("[data-item-card]")) {
      const selected = card.dataset.itemCard === selectedItemId;
      card.classList.toggle("is-selected", selected);
      card.querySelector("[data-select-item]")?.setAttribute("aria-pressed", String(selected));
    }
  }

  function bagRows(s) {
    const inv = Array.isArray(s.inventory) ? s.inventory : [];
    return inv.map(row => {
      const item = itemOf(row.id) || { id: row.id, name: row.id, category: "item", desc: "", slot: null };
      return { row, item };
    }).filter(({ item }) => {
      if (bagFilter === "all") return true;
      if (bagFilter === "weapon") return item.category === "weapon" || (item.slot && String(item.slot).indexOf("weapon") === 0);
      if (bagFilter === "armor") return item.category === "armor" || ["armor", "treasure", "accessory", "mask"].includes(item.slot);
      return item.category === bagFilter || item.sourceCategory === bagFilter;
    });
  }

  function canEquip(item) {
    return !!(item && item.slot);
  }

  function canUse(item) {
    if (!item) return false;
    return item.category === "medicine" || item.category === "food" || item.name === "银票";
  }

  function canQuick(item) {
    if (!item) return false;
    return item.category === "medicine" || item.category === "food" || !!(item.effect && item.effect.combatThrow);
  }

  function showInventory(s) {
    const right = node("div", "bag-panel");
    if (!memberId && window.GameTrade) {
      const used = window.GameTrade.getUsedCapacity(s);
      const cap = window.GameTrade.getCapacity(s);
      const pct = Math.min(100, Math.round((used / Math.max(1, cap)) * 100));
      const bar = node("div", "bag-capacity-bar");
      const info = node("div", "bag-capacity-info");
      const textRow = node("div", "bag-capacity-text");
      textRow.innerHTML = "<span>行囊已用（已穿戴装备、功法秘籍与任务信物不占格子）" + (used > cap ? " · 已超出上限，请先清出空位" : "") + "</span><strong data-capacity>" + used + " / " + cap + " 格</strong>";
      const track = node("div", "trade-cap-track");
      const fill = node("div", "trade-cap-fill" + (pct >= 90 ? " is-full" : ""));
      fill.style.width = pct + "%";
      track.append(fill);
      info.append(textRow, track);
      bar.append(info);
      const hint = node("small", "bag-expansion-hint", used >= 0 && window.GameTrade.getNextExpansion(s) ? "城镇杂货铺可购「行囊缝补包」" : "行囊已扩充至上限");
      bar.append(hint);
      right.append(bar);
      const pending = Array.isArray(s.bagPending) ? s.bagPending : [];
      if (pending.length) {
        const pendingBar = node("div", "bag-capacity-bar bag-pending-bar");
        pendingBar.append(node("span", "", "暂存奖励 " + pending.reduce((sum, p) => sum + p.qty, 0) + " 件 · 行囊已用 " + window.GameTrade.capacityText(s)));
        const claim = node("button", "btn-gold", "领取暂存奖励");
        claim.type = "button";
        claim.dataset.claimPending = "1";
        claim.addEventListener("click", () => { const res = window.GameTrade.claimPending(); toast(res.message); render(); });
        pendingBar.append(claim);
        right.append(pendingBar);
      }
    }
    const filters = node("div", "panel-tabs bag-filters");
    BAG_FILTERS.forEach(f => {
      const btn = node("button", f.id === bagFilter ? "tab-chip is-active" : "tab-chip", f.label);
      btn.type = "button";
      btn.dataset.bag = f.id;
      filters.append(btn);
    });
    right.append(filters);

    const grid = node("div", "bag-grid bag-list");
    const split = node("div", "bag-split");
    const detail = node("aside", "bag-detail");
    const rows = bagRows(s);
    const cargoEntries = (!memberId && window.GameTrade && (bagFilter === "all" || bagFilter === "trade"))
      ? Object.entries(s.tradeCargo || {}).filter(([, v]) => v && v.qty > 0) : [];
    if (!rows.length && !cargoEntries.length) grid.append(node("div", "mission-desc", "此栏暂无物品。"));
    const detailFor = [];
    cargoEntries.forEach(([gid, hold]) => {
      const g = window.GameTrade.getGood(gid);
      if (!g) return;
      const key = "cargo:" + gid;
      const card = node("button", "bag-card bag-row");
      card.type = "button";
      card.dataset.itemCard = key;
      card.dataset.bagSelect = key;
      const thumb = node("span", "bag-item-icon bag-cargo-glyph");
      thumb.innerHTML = icon("scroll");
      card.append(thumb, node("span", "bag-item-title", g.name), node("span", "bag-row-qty", "×" + hold.qty));
      grid.append(card);
      detailFor.push({ key, cargo: [gid, hold, g] });
    });
    rows.forEach(({ row, item }) => {
      const card = node("button", "bag-card bag-row" + rarity(item));
      card.type = "button";
      card.dataset.itemCard = row.id;
      card.dataset.bagSelect = row.id;
      if (canEquip(item)) card.dataset.previewItem = row.id;
      const thumb = node("img", "bag-item-icon");
      thumb.src = itemArtUrl(item);
      thumb.alt = "";
      thumb.loading = "lazy";
      const title = node("span", "bag-item-title", item.name);
      title.title = item.name;
      card.append(thumb, title, node("span", "bag-row-qty", "×" + row.qty));
      grid.append(card);
      detailFor.push({ key: row.id, row, item });
    });
    const keys = detailFor.map(d => d.key);
    if (!selectedItemId || !keys.includes(selectedItemId)) selectedItemId = keys[0] || null;
    const current = detailFor.find(d => d.key === selectedItemId);
    if (!current) {
      detail.append(node("p", "mission-desc", "从左侧选择一件物品查看详情。"));
    } else if (current.cargo) {
      const [gid, hold, g] = current.cargo;
      detail.append(node("h4", "bag-detail-title", g.name));
      const tags = node("div", "bag-detail-meta");
      tags.append(node("span", "", "×" + hold.qty));
      tags.append(node("span", "", "本品 " + window.GameTrade.slotsFor(gid, hold.qty) + " 格 · 每格叠 " + window.GameTrade.getStackLimit(gid) + " 份"));
      if (g.smallWorldOnly) tags.append(node("span", "", "小世界奇珍"));
      detail.append(tags, node("p", "shop-item-desc", "商货特产 · 均价 " + hold.avgCost + " 两 · " + (g.desc || "")));
      const actions = node("div", "bag-actions");
      const drop = node("button", "btn-ink", "丢弃 1 份");
      drop.type = "button";
      drop.addEventListener("click", () => {
        const nextCargo = { ...(window.GameState.get().tradeCargo || {}) };
        if (!nextCargo[gid]) return;
        if (nextCargo[gid].qty <= 1) delete nextCargo[gid];
        else nextCargo[gid] = { ...nextCargo[gid], qty: nextCargo[gid].qty - 1 };
        window.GameState.set({ tradeCargo: nextCargo });
        toast("已丢弃 1 份「" + g.name + "」 · 行囊已用 " + window.GameTrade.capacityText()); render();
      });
      actions.append(drop);
      detail.append(actions);
    } else {
      const { row, item } = current;
      const hero = node("div", "bag-detail-hero");
      const big = node("img", "bag-detail-icon");
      big.src = itemArtUrl(item);
      big.alt = "";
      const headText = node("div", "bag-detail-headtext");
      const h = node("h4", "bag-detail-title", item.name);
      appendOriginal(h, item);
      headText.append(h);
      const tags = node("div", "bag-detail-meta");
      tags.append(node("span", "", "×" + row.qty));
      if (window.GameTrade) {
        const stackLimit = window.GameTrade.getStackLimit(row.id);
        tags.append(node("span", "", stackLimit === 0 ? "不占格子" : stackLimit === 1 ? "每件 1 格" : "每格叠 " + stackLimit + " 份"));
      }
      if (item.tier) tags.append(node("span", "", item.tier));
      headText.append(tags);
      hero.append(big, headText);
      detail.append(hero, node("p", "shop-item-desc", item.desc || ""));
      if (Array.isArray(item.affixes) && item.affixes.length && window.GameTalents) {
        const afBox = node("div", "item-affix-list");
        item.affixes.forEach(af => {
          const tier = window.GameTalents.getTier(af.tier);
          const rowEl = node("div", "item-affix-row tier-text-" + af.tier);
          rowEl.append(
            node("span", "affix-tier-tag tier-" + af.tier, tier.name),
            node("span", "", af.name + " · " + (window.GameTalents.STAT_LABELS[af.stat] || af.stat) + " " + (af.kind === "pct" ? (af.value >= 0 ? "+" : "") + Math.round(af.value * 100) + "%" : (af.value >= 0 ? "+" : "") + Math.round(af.value)))
          );
          afBox.append(rowEl);
        });
        detail.append(afBox);
      }
      const actions = node("div", "bag-actions");
      if (canEquip(item)) {
        const eq = node("button", "btn-gold", "装备");
        eq.type = "button";
        eq.dataset.equipItem = row.id;
        actions.append(eq);
      }
      if (!memberId && canUse(item)) {
        const use = node("button", "btn-crimson", item.category === "food" ? "食用" : "服用");
        use.type = "button";
        use.dataset.useItem = row.id;
        actions.append(use);
      }
      if (!memberId && canQuick(item)) {
        const q = node("button", "btn-ink", "放入快捷栏");
        q.type = "button";
        q.dataset.quickItem = row.id;
        actions.append(q);
      }
      if (item.category === "manual") {
        const go = node("button", "btn-ink bag-manual-go", "去功法装配");
        go.type = "button";
        go.dataset.manualGo = "1";
        actions.append(go);
      }
      const drop = node("button", "btn-ink", "丢弃");
      drop.type = "button";
      drop.dataset.dropItem = row.id;
      actions.append(drop);
      detail.append(actions);
    }
    split.append(grid, detail);
    right.append(split);

    if (memberId) {
      content.append(right);
      return;
    }
    const quick = node("div", "quick-bar");
    quick.append(node("div", "mission-title", "快捷消耗品"));
    const slots = node("div", "quick-slots");
    (s.quickSlots || [null, null, null, null]).forEach((id, i) => {
      const item = itemOf(id);
      const cell = node("div", "quick-cell");
      const btn = node("button", "quick-slot" + (item ? " is-filled" : ""));
      btn.type = "button";
      btn.dataset.quickUse = String(i);
      btn.disabled = !item;
      btn.title = item ? (item.name + " ×" + qtyOf(id) + (item.desc ? " — " + item.desc : "")) : ("快捷槽 " + (i + 1) + "（空）");
      const frame = node("span", "quick-tile-frame");
      if (item) {
        const img = node("img", "quick-tile-img");
        img.src = itemArtUrl(item);
        img.alt = item.name;
        frame.append(img, node("span", "quick-qty-badge", "×" + qtyOf(id)));
      } else {
        const emptyIcon = node("span", "quick-empty-glyph");
        emptyIcon.innerHTML = icon("pill");
        frame.append(emptyIcon);
      }
      btn.append(frame, node("span", "quick-tile-name", item ? item.name : ("槽 " + (i + 1))));
      cell.append(btn);
      if (item) {
        const clear = node("button", "quick-clear-x", "×");
        clear.type = "button";
        clear.dataset.quickClear = String(i);
        clear.title = "卸下 " + item.name;
        clear.setAttribute("aria-label", "卸下快捷栏 " + (i + 1) + " 的" + item.name);
        cell.append(clear);
      }
      slots.append(cell);
    });
    quick.append(slots);

    content.append(right, quick);
  }

  function ownedManuals(s) {
    const owned = new Set(s.ownedIds || []);
    (s.inventory || []).forEach(row => owned.add(row.id));
    const list = window.GameItems ? window.GameItems.listByCategory("manual") : [];
    return list.filter(item => owned.has(item.id));
  }

  function techniqueCandidates(s, ch) {
    const names = [];
    const seen = new Set();
    function add(entry, group) {
      const item = techniqueInfo(entry);
      const name = item?.name || entry;
      if (!name || seen.has(name)) return;
      seen.add(name);
      names.push({ name, group, item });
    }
    unlockedRealmKeys(s.realm).forEach(key => {
      const pack = ch?.techniques_by_realm?.[key] || {};
      Object.keys(categories).forEach(group => {
        (pack[group] || []).forEach(name => add(name, group));
      });
    });
    ownedManuals(s).forEach(manual => {
      const blob = `${manual.name} ${manual.tier || ""} ${manual.desc || ""} ${manual.school || ""}`;
      let group = "neigong";
      if (/身法|轻灵|缩地|筋斗|幻魔/.test(blob)) group = "qingling";
      else if (/护体|金钟|铁布|玄功|不坏|金身/.test(blob)) group = "huti";
      else if (/调息|救人|疗|长春/.test(blob)) group = "tiaoxi";
      else if (/刀|剑|掌|拳|斩|击|印|破戒|飞仙/.test(blob)) group = "cuipo";
      else if (/经|功|典|章|总纲|心诀/.test(blob)) group = "neigong";
      add(manual, manual.techniqueKind || group);
    });
    return names;
  }

  function slotAccepts(slotId, group) {
    if (slotId === "neigong") return group === "neigong" || group === "tiaoxi";
    if (slotId === "cuipo1" || slotId === "cuipo2") return group === "cuipo";
    if (slotId === "huti") return group === "huti";
    if (slotId === "qingling") return group === "qingling";
    if (slotId === "tiaoxi") return group === "tiaoxi" || group === "neigong";
    return true;
  }

  function showTechniques(s, ch) {
    const slots = node("div", "tech-slots");
    const strikes = node("div", "tech-strikes");
    TECH_SLOTS.forEach(info => {
      const current = s.equippedTechniques && s.equippedTechniques[info.id];
      const btn = node("button", "tech-slot" + (selectedTechSlot === info.id ? " is-active" : "") + (current ? " is-filled" : ""));
      btn.type = "button";
      btn.dataset.techSlot = info.id;
      btn.append(node("span", "equip-slot-label", info.label));
      const art = techniqueInfo(current);
      const slotName = node("strong", "", art?.name || current || "空位");
      if (!current) slotName.insertAdjacentHTML("afterbegin", icon("scroll"));
      btn.append(slotName);
      appendOriginal(btn, art);
      if (info.id === "cuipo1") slots.append(strikes);
      (info.id.startsWith("cuipo") ? strikes : slots).append(btn);
    });
    content.append(node("div", "mission-title", "功法装配"), slots);

    const candWrap = node("div", "tech-candidates tech-list");
    const techSplit = node("div", "bag-split tech-split");
    const techDetail = node("aside", "bag-detail tech-detail");
    const list = techniqueCandidates(s, ch).filter(row => slotAccepts(selectedTechSlot, row.group) || row.group === "neigong");
    if (!list.length) candWrap.append(node("div", "mission-desc", "当前境界尚无对应招式，可先兑换典籍。"));
    list.forEach(row => {
      const btn = node("button", "bag-card bag-row tech-cand" + (selectedTechName === row.name ? " is-selected" : ""));
      btn.type = "button";
      btn.dataset.techSelect = row.name;
      btn.append(node("span", "bag-item-title", row.name));
      appendOriginal(btn, row.item);
      candWrap.append(btn);
    });
    if (!selectedTechName || !list.some(row => row.name === selectedTechName)) selectedTechName = list.length ? list[0].name : null;
    const picked = list.find(row => row.name === selectedTechName);
    if (picked) {
      const h = node("h4", "bag-detail-title", picked.name);
      appendOriginal(h, picked.item);
      techDetail.append(h);
      const art = picked.item || {};
      const meta = node("div", "bag-detail-meta");
      if (categories[picked.group]) meta.append(node("span", "", categories[picked.group]));
      if (art.tier) meta.append(node("span", "", art.tier));
      techDetail.append(meta);
      techDetail.append(node("p", "shop-item-desc", art.desc || "此功法暂无详述。"));
      const eq = node("button", "btn-gold", "装配到所选槽位");
      eq.type = "button";
      eq.dataset.equipTech = picked.name;
      const acts = node("div", "bag-actions");
      acts.append(eq);
      if (s.equippedTechniques[selectedTechSlot]) {
        const clear = node("button", "btn-ink", "卸下所选功法");
        clear.type = "button";
        clear.dataset.clearTech = "";
        acts.append(clear);
      }
      techDetail.append(acts);
    } else {
      techDetail.append(node("p", "mission-desc", "" + (list.length ? "从左侧选择一门功法查看详情。" : "当前没有可装配的候选功法。") + ""));
    }
    techSplit.append(candWrap, techDetail);
    content.append(node("div", "shop-item-desc", "先点选装配槽，再从左侧选功法，在右侧详情中装配。候选来自已解锁境界招式与已兑换典籍。"), techSplit);
    if (memberId) return;
    showPractice();
    showAcupoints(s);

    const idx = realmIndex(s.realm);
    const next = idx < REALM_ORDER.length - 1 ? REALM_ORDER[idx + 1] : null;
    const cost = window.GameState.breakthroughCost ? window.GameState.breakthroughCost(s.realm) : null;
    const gateInfo = window.GameState.breakthroughGate ? window.GameState.breakthroughGate(s.realm) : null;
    const meritNeed = gateInfo?.checks?.find(c => c.label === "善功")?.req;
    const pointNeed = gateInfo?.checks?.find(c => c.label === "点亮窍穴")?.req;
    const panel = node("div", "break-panel");
    panel.append(node("div", "mission-title", "闭关突破"));
    const grid = node("div", "stat-grid");
    [["当前境界", s.realm || "开窍"], ["下一境界", next || "已至彼岸"],
      ["所需善功", meritNeed ?? (cost ? cost.merit : "—")], ["所需时辰", cost ? cost.shichen : "—"],
      ["窍穴进度", pointNeed != null ? s.acupoints.length + " / " + pointNeed : (cost ? s.acupoints.length + " / " + cost.points : s.acupoints.length)]].forEach(([label, value]) => {
      const cell = node("div", "stat-cell", label);
      cell.append(node("strong", "", value));
      grid.append(cell);
    });
    panel.append(grid);
    panel.append(node("div", "mission-desc", "突破顺序：蓄气 → 开窍 → 外景 → 法身 → 传说 → 造化 → 彼岸。囊中若有突破丹药，闭关时会一并服用。"));
    const gate = window.GameState.breakthroughGate ? window.GameState.breakthroughGate(s.realm) : null;
    if (gate && gate.checks && gate.checks.length) {
      const req = node("ul", "breakthrough-reqs");
      gate.checks.forEach(check => {
        const li = node("li", check.ok ? "is-met" : "is-unmet",
          `${check.ok ? "已足" : "未足"} · ${check.label} ${check.have}/${check.req}`);
        req.append(li);
      });
      panel.append(req);
    }
    const go = node("button", "btn-crimson", next ? "闭关突破" : "已至绝巅");
    go.type = "button";
    go.dataset.breakthrough = "1";
    go.disabled = !next || Boolean(gate && !gate.ok);
    if (gate && !gate.ok) go.title = "突破条件未足：" + gate.missing.join("；");
    panel.append(go);
    content.append(panel);

    const CROSS_REALM_CAP = {
      "金钟罩": "外景", "阿难破戒刀": "法身", "阿难破戒刀法": "法身",
      "如来神掌": "彼岸", "八九玄功": "彼岸", "元始九印": "彼岸",
      "截天七剑": "彼岸", "道心种魔大法": "造化", "天帝玉册": "彼岸",
      "易筋经": "法身", "洗髓经": "法身", "拈花指": "外景", "降龙十八掌": "外景"
    };
    function inferTechRealmKey(art, name) {
      const blob = `${art?.minRealm || ""} ${art?.realm || ""} ${art?.tier || ""} ${art?.desc || ""} ${name || ""}`;
      if (/彼岸|道果|元始|绝世神功|天仙绝学/.test(blob)) return "bian";
      if (/造化/.test(blob)) return "zaohua";
      if (/传说/.test(blob)) return "chuanshuo";
      if (/法身|人仙|地仙/.test(blob)) return "fashen";
      if (/外景|宗师|半步外景/.test(blob)) return "waijing";
      if (/开窍|蓄气圆满|小成/.test(blob)) return "kaiqiao";
      return "xuqi";
    }
    function inferTechGroup(art, name, fallback) {
      if (fallback && categories[fallback]) return fallback;
      const k = art?.techniqueKind || "";
      if (categories[k]) return k;
      const blob = `${name || ""} ${art?.desc || ""}`;
      if (/步|身法|轻功|缩地|筋斗|幻魔|梯云/.test(blob)) return "qingling";
      if (/钟|护体|金身|铁布|玄功|不坏|甲/.test(blob)) return "huti";
      if (/经|心法|内功|吐纳|调息|疗|长春|易筋|洗髓/.test(blob)) return "tiaoxi";
      return "cuipo";
    }
    // Collect ONLY techniques learned/owned/equipped by the inspected character (player or companion)
    const byRealm = {};
    Object.keys(realms).forEach(k => { byRealm[k] = { cuipo: [], huti: [], qingling: [], tiaoxi: [] }; });
    const seenLearned = new Set();
    function addLearned(entry, hintGroup) {
      const art = techniqueInfo(entry);
      const nm = (art && art.name) || (typeof entry === "string" ? entry : "");
      if (!nm || seenLearned.has(nm)) return;
      seenLearned.add(nm);
      const rk = inferTechRealmKey(art, nm);
      const gp = inferTechGroup(art, nm, hintGroup);
      byRealm[rk][gp].push({ name: nm, art, cap: CROSS_REALM_CAP[nm] || null });
    }
    Object.entries(s.equippedTechniques || {}).forEach(([slotId, val]) => {
      if (!val) return;
      const g = slotId === "neigong" || slotId === "tiaoxi" ? "tiaoxi" : slotId === "huti" ? "huti" : slotId === "qingling" ? "qingling" : "cuipo";
      addLearned(val, g);
    });
    Object.keys(s.techniquePractice || {}).forEach(nm => addLearned(nm));
    ownedManuals(s).forEach(m => addLearned(m, m.techniqueKind));
    if (s !== window.GameState.get()) {
      techniqueCandidates(s, ch).forEach(c => addLearned(c.item || c.name, c.group));
    }

    const lore = node("div", "codex-grid realm7-grid");
    const emptyRealms = [];
    for (const [key, label] of Object.entries(realms)) {
      const bucket = byRealm[key];
      const totalInRealm = Object.values(bucket).reduce((sum, arr) => sum + arr.length, 0);
      if (!totalInRealm) {
        emptyRealms.push({ key, label });
        continue;
      }
      const card = node("article", "mission-slip realm7-card");
      const headRow = node("div", "realm7-card-head");
      headRow.append(node("span", "seal-tag gold", label + "境"), node("span", "realm7-count", totalInRealm + " 门已习"));
      card.append(headRow);
      for (const [group, title] of Object.entries(categories)) {
        const entries = bucket[group] || [];
        if (!entries.length) continue;
        const row = node("div", "mission-desc");
        row.append(node("strong", "serif", `${title}　`));
        entries.forEach((item, index) => {
          row.append((index ? "、" : "") + item.name);
          if (item.cap && item.cap !== label) {
            row.append(node("span", "realm7-cap", `（可修至${item.cap}）`));
          }
          appendOriginal(row, item.art);
        });
        card.append(row);
      }
      lore.append(card);
    }
    if (!lore.children.length) {
      const emptyHint = node("p", "party-card-sub", "尚未习得任何功法，可在藏经阁、门派执事或六道光柱处参悟秘籍。");
      lore.append(emptyHint);
    }
    content.append(node("div", "mission-title", "分境界功法（独立七境 · 仅显已习）"), lore);
    if (emptyRealms.length) {
      const fold = document.createElement("details");
      fold.className = "realm7-fold";
      const sum = document.createElement("summary");
      sum.textContent = "尚未涉足之境（" + emptyRealms.map(r => r.label).join(" · ") + "）";
      fold.append(sum);
      const body = node("div", "realm7-fold-body");
      emptyRealms.forEach(r => {
        body.append(node("span", "realm7-pill", r.label + "境 · 尚未涉足"));
      });
      fold.append(body);
      content.append(fold);
    }
  }

  function techniqueBonusText(art) {
    const name = String(art?.name || "");
    const kind = art?.techniqueKind || "";
    if (/腿|步|身法|纵/.test(name) || kind === "qingling") return "足部身法 / 移速";
    if (/钟|护体|金身|甲/.test(name) || kind === "huti") return "胸腹护体 / 抗外伤";
    if (/调息|吐纳|易筋|心法|内功|经/.test(name) || kind === "tiaoxi") return "内息 / 调息回复";
    if (/刀|剑|掌|拳|指|棍|枪|爪/.test(name) || kind === "cuipo") return "手部臂力 / 破甲";
    return "手部臂力 / 破甲";
  }

  function showPractice() {
    const api = window.GameState;
    const threshold = window.GameItems.bodyBonusPractice;
    const panel = node("section", "practice-panel");
    const list = node("div", "practice-grid");
    panel.append(node("h3", "mission-title", "功法研习"), list);
    const learned = api.listPracticeTechniques();
    if (!learned.length) list.append(node("p", "mission-desc", "学得功法后即可研习。"));
    for (const art of learned) {
      const id = art.id || art.name;
      const progress = api.getTechniquePractice(id);
      const card = node("article", "practice-card");
      const name = node("strong", "", art.name);
      appendOriginal(name, art);
      const meter = node("progress", "practice-progress");
      meter.max = 100;
      meter.value = progress;
      meter.setAttribute("aria-label", art.name + "熟练度");
      const tier = progress >= 100 ? "圆满 (+50%威力 + 部位专精特效)"
        : progress >= 75 ? "大成 (+35%威力)"
        : progress >= 50 ? "小成 (+22%威力)"
        : progress >= 25 ? "入门 (+10%威力)"
        : "初窥";
      const status = `${tier} · ${techniqueBonusText(art)}`;
      const study = node("button", "btn-ink", "研习功法");
      study.type = "button";
      study.dataset.practice = id;
      study.disabled = progress >= 100;
      study.setAttribute("aria-label", "研习功法 · " + art.name + " · 1 时辰");
      card.append(name, node("span", "practice-percent", progress + "%"), meter,
        node("small", "shop-item-desc", status), study);
      list.append(card);
    }
    if (learned.length) panel.append(node("p", "shop-item-desc", "每次研习耗费 1 时辰，熟练度提升 10%。"));
    content.append(panel);
  }

  function showAcupoints(s) {
    const api = window.GameState;
    const points = api.acupoints;
    const lit = new Set(s.acupoints);
    const merit = s.merit;
    const stats = api.getComputedStats().attrs;
    const attrName = key => api.ATTR_META.find(meta => meta.key === key)?.name || key;
    const panel = node("section", "acupoint-panel");
    panel.append(node("h3", "mission-title", "蓄气 / 开窍 窍穴突破图"));
    panel.append(node("p", "shop-item-desc", `已点亮 ${lit.size} / ${points.length} · 善功 ${merit}`));
    const chart = node("div", "acupoint-chart");
    chart.innerHTML = `
      <svg viewBox="0 0 240 304" aria-label="经络与窍穴">
        <path class="acupoint-silhouette" aria-hidden="true"
          d="M120 18 C94 18 93 51 105 66 L104 76 Q77 79 74 101 L62 142 41 183 Q35 203 50 207
            Q58 209 64 191 L87 150 96 119 94 167 Q86 187 92 212 L99 263 87 282
            Q84 292 102 290 L114 285 120 209 137 279 Q139 288 151 289 Q168 290 163 281
            L150 264 151 212 Q156 186 147 163 L143 119 155 153 175 191 Q182 210 194 205
            Q204 201 195 182 L177 142 165 100 Q159 80 136 76 L134 67 Q151 49 143 32 Q137 18 120 18Z"/>
        ${points.map(point => {
          const parent = points.find(entry => entry.id === point.parent);
          return parent ? `<path class="acupoint-link${lit.has(point.id) && lit.has(parent.id) ? " is-lit" : ""}"
            d="M${parent.x} ${parent.y} Q${point.x} ${parent.y} ${point.x} ${point.y}" />` : "";
        }).join("")}
        ${points.map(point => {
          const parent = points.find(entry => entry.id === point.parent);
          const isLit = lit.has(point.id);
          const ready = (!parent || lit.has(parent.id)) && merit >= point.cost;
          const status = isLit ? "已点亮" : parent && !lit.has(parent.id) ? "先点亮" + parent.name :
            point.cost + " 善功 · 1 时辰";
          const label = escapeHtml(`${point.name} · ${status} · ${attrName(point.stat)} +1`);
          const left = ["quchi", "laogong", "zuqiao", "shenque", "qihai"].includes(point.id);
          return `<g class="acupoint-node${isLit ? " is-lit" : ready ? " is-ready" : ""}" data-acupoint="${point.id}"
            transform="translate(${point.x} ${point.y})" role="button" tabindex="${isLit ? -1 : 0}"
            aria-label="${label}" aria-disabled="${isLit}">
            <title>${label}</title><circle class="acupoint-hit" r="10"/><circle r="4"/>
            <text x="${left ? -10 : 10}" y="4" text-anchor="${left ? "end" : "start"}">${point.name}</text>
          </g>`;
        }).join("")}
      </svg>`;
    panel.append(chart, node("p", "shop-item-desc", "循经络点亮窍穴，每处提升对应属性 1 点。"));
    const keys = [...new Set(points.map(point => point.stat))];
    panel.append(node("p", "acupoint-stats", keys.map(key => `${attrName(key)} ${stats[key]}`).join(" · ")));
    content.append(panel);
  }

  function advanceCultivation(result) {
    toast(result.message);
    if (result.samsaraTrigger) window.GameEvents.presentSamsara();
    return false;
  }

  function isOwned(s, item) {
    const id = item.id || (item.sourceCategory === "medicine" || item.category === "medicine" ? `medicine:${item.name}` : item.id);
    if (qtyOf(id) > 0) return true;
    const owned = new Set(s.ownedIds || []);
    return owned.has(id) || owned.has(item.id) || owned.has(`medicine:${item.name}`);
  }

  const ARSENAL_FILTERS = [
    { id: "all", label: "全部" },
    { id: "weapons", label: "兵器神兵" },
    { id: "manuals", label: "功法典籍" },
    { id: "medicine", label: "丹药" },
    { id: "misc", label: "宝物道具" }
  ];

  function arsenalGroup(label) {
    if (label === "神兵" || label === "兵器") return "weapons";
    if (label === "功法") return "manuals";
    if (label === "丹药") return "medicine";
    return "misc";
  }

  function showArsenal(s) {
    const arsenal = window.CODEX_DATA.arsenal;
    const items = [];
    for (const [key, label] of [["weapons", "神兵"], ["medicines", "丹药"], ["manuals", "功法"]]) {
      arsenal[key].forEach(item => {
        const id = item.id || ("medicine:" + item.name);
        const acquired = isOwned(s, { ...item, id, category: key === "medicines" ? "medicine" : key === "manuals" ? "manual" : "weapon" });
        items.push({ item, label, acquired, id });
      });
    }
    const ids = new Set(items.map(row => row.id));
    for (const item of window.GameItems.listByCategory("all")) {
      if (!ids.has(item.id) && window.GameItems.originalBadge(item)) {
        items.push({ item, label: { manual: "功法", medicine: "丹药", weapon: "兵器", armor: "防具" }[item.category] || "道具",
          acquired: isOwned(s, item), id: item.id });
      }
    }
    items.sort((a, b) => Number(b.acquired) - Number(a.acquired));
    const ownedTotal = items.filter(row => row.acquired).length;

    const toolbar = node("div", "arsenal-toolbar");
    const filters = node("div", "arsenal-filters panel-tabs");
    ARSENAL_FILTERS.forEach(f => {
      const count = f.id === "all" ? items.length : items.filter(row => arsenalGroup(row.label) === f.id).length;
      const btn = node("button", "tab-chip" + (f.id === arsenalFilter ? " is-active" : ""), f.label + " " + count);
      btn.type = "button";
      btn.dataset.arsenal = f.id;
      btn.setAttribute("aria-pressed", String(f.id === arsenalFilter));
      filters.append(btn);
    });
    const toggle = node("button", "tab-chip arsenal-owned-toggle" + (arsenalOwnedOnly ? " is-active" : ""), "仅看已录");
    toggle.type = "button";
    toggle.dataset.arsenalOwned = "1";
    toggle.setAttribute("aria-pressed", String(arsenalOwnedOnly));
    filters.append(toggle);
    toolbar.append(filters);
    const visible = items.filter(row => (arsenalFilter === "all" || arsenalGroup(row.label) === arsenalFilter) && (!arsenalOwnedOnly || row.acquired));
    toolbar.append(node("div", "mission-title arsenal-count",
      "已录 " + ownedTotal + " 件 · 共 " + items.length + " 件" + (visible.length !== items.length ? " · 当前显示 " + visible.length + " 件" : "")));
    content.append(toolbar);

    const grid = node("div", "codex-grid");
    if (!visible.length) grid.append(node("p", "shop-item-desc", "此分类下暂无已录条目。"));
    for (const { item, label, acquired, id } of visible) {
      const card = node("article", "shop-item codex-entry " + (acquired ? "is-owned" : "is-unowned"));
      const head = node("div", "shop-item-head");
      const thumb = document.createElement("img");
      thumb.className = "codex-entry-thumb";
      thumb.src = itemArtUrl({ ...item, id, category: label === "功法" ? "manual" : label === "丹药" ? "medicine" : label === "防具" ? "armor" : "weapon" });
      thumb.alt = "";
      thumb.loading = "lazy";
      const qty = qtyOf(id);
      const name = node("span", "shop-item-name", item.name + (qty ? " ×" + qty : ""));
      appendOriginal(name, itemOf(id) || item);
      head.append(thumb, name, node("span", "codex-stamp " + (acquired ? "is-owned" : "is-unowned"), acquired ? "已录" : "未获"));
      const source = item.poi_name || item.school || item.kind || "轮回兑换 / 江湖流传";
      const foot = node("div", "shop-item-foot");
      foot.append(node("span", "codex-kind", label + (item.tier || item.kind ? " · " + (item.tier || item.kind) : "")), node("span", "", item.price));
      card.append(head, node("div", "shop-item-desc", item.traits || item.desc),
        node("div", "shop-item-desc", "来源：" + source), foot);
      grid.append(card);
    }
    content.append(grid);
  }


  let factionFilter = "all";
  const FACTION_FILTERS = [
    { id: "all", label: "诸天门派" },
    { id: "orthodox", label: "佛道剑宗" },
    { id: "imperial", label: "皇朝世家" },
    { id: "heterodox", label: "魔门异族" },
    { id: "secret", label: "隐秘轮回" }
  ];

  function factionGroup(camp) {
    const c = String(camp || "");
    if (/佛门|道门|持剑/.test(c)) return "orthodox";
    if (/皇朝|朝廷|世家/.test(c)) return "imperial";
    if (/邪魔|草原|妖族/.test(c)) return "heterodox";
    return "secret";
  }

  function repLabel(val) {
    if (val >= 60) return ["崇敬倚重", "is-ally"];
    if (val >= 25) return ["友善亲厚", "is-friendly"];
    if (val >= 5) return ["略有交情", "is-warm"];
    if (val <= -20) return ["势同水火", "is-hostile"];
    if (val < 0) return ["心存戒备", "is-wary"];
    return ["素昧平生", "is-neutral"];
  }

  function showFactions(s) {
    const gs = window.GameState;
    const rankInfo = gs.getSectRankInfo ? gs.getSectRankInfo() : null;
    const factions = (window.CODEX_DATA && window.CODEX_DATA.factions) || [];

    // 1. Player's Current Sect & Promotion Card
    if (rankInfo) {
      const sectBox = node("section", "faction-sect-hero");
      const emblem = document.createElement("img");
      emblem.className = "faction-hero-emblem";
      emblem.src = "../assets/v6_bespoke/codex/" + (s.sectId || "fac_shaolin") + ".png";
      emblem.alt = "少林寺";
      emblem.loading = "lazy";

      const meta = node("div", "faction-hero-meta");
      const titleRow = node("div", "faction-hero-title");
      const _sectInfo = window.GameTaiko && window.GameTaiko.getSectInfo ? window.GameTaiko.getSectInfo(s.sectId) : null;
      titleRow.append(
        node("strong", "", "本门 · " + (_sectInfo ? _sectInfo.shortName : "少林寺")),
        node("span", "seal-tag gold", rankInfo.current.name),
        node("span", "faction-contrib-pill", "门派贡献 " + rankInfo.contrib)
      );
      meta.append(
        titleRow,
        node("p", "faction-hero-perk", "现享福利：" + rankInfo.current.perk)
      );

      if (rankInfo.next) {
        const pct = Math.min(100, Math.round((rankInfo.contrib / Math.max(1, rankInfo.next.minContrib)) * 100));
        const progWrap = node("div", "faction-rank-progress");
        const bar = node("div", "faction-rank-bar");
        const fill = node("i");
        fill.style.width = pct + "%";
        bar.append(fill);
        progWrap.append(
          node("div", "faction-rank-note", "下一阶「" + rankInfo.next.name + "」：需贡献 " + rankInfo.contrib + "/" + rankInfo.next.minContrib + " · " + rankInfo.reason),
          bar
        );
        meta.append(progWrap);
      } else {
        meta.append(node("div", "faction-rank-note", "已位列少林最高弟子阶位「达摩院弟子」"));
      }

      const actions = node("div", "faction-hero-actions");
      const promoBtn = node("button", "btn-ink" + (rankInfo.canPromote ? " is-crimson" : ""),
        rankInfo.next ? (rankInfo.canPromote ? "晋升 · " + rankInfo.next.name : "贡献/境界未满") : "已达顶阶");
      promoBtn.type = "button";
      promoBtn.dataset.promoteSect = "1";
      promoBtn.disabled = !rankInfo.canPromote;
      actions.append(promoBtn);

      // Rank ladder chips
      const ladder = node("div", "faction-ladder");
      (rankInfo.ranks || []).forEach((r, idx) => {
        const chip = node("span", "faction-ladder-step" + (idx <= rankInfo.rankIdx ? " is-reached" : ""),
          r.name + (r.discount < 1 ? " (" + Math.round(r.discount * 10) + "折)" : ""));
        ladder.append(chip);
      });
      meta.append(ladder);

      sectBox.append(emblem, meta, actions);
      content.append(sectBox);
    }

    // 2. Camp Filter Bar
    const toolbar = node("div", "arsenal-toolbar");
    const filters = node("div", "arsenal-filters panel-tabs");
    FACTION_FILTERS.forEach(f => {
      const count = f.id === "all" ? factions.length : factions.filter(fac => factionGroup(fac.camp) === f.id).length;
      const btn = node("button", "tab-chip" + (f.id === factionFilter ? " is-active" : ""), f.label + " " + count);
      btn.type = "button";
      btn.dataset.facCamp = f.id;
      btn.setAttribute("aria-pressed", String(f.id === factionFilter));
      filters.append(btn);
    });
    toolbar.append(filters);
    const visible = factions.filter(fac => factionFilter === "all" || factionGroup(fac.camp) === factionFilter);
    toolbar.append(node("div", "mission-title arsenal-count", "收录诸天势力 " + factions.length + " 门 · 当前显示 " + visible.length + " 门"));
    content.append(toolbar);

    // 3. 38 Bespoke Faction Emblem Grid
    const grid = node("div", "faction-grid");
    for (const fac of visible) {
      const rep = gs.getFactionRep ? gs.getFactionRep(fac.id) : 0;
      const [relText, relCls] = repLabel(rep);
      const card = node("article", "faction-card" + (fac.id === (s.sectId || "fac_shaolin") ? " is-own-sect" : ""));
      const head = node("div", "faction-card-head");
      const img = document.createElement("img");
      img.className = "faction-emblem";
      img.src = "../assets/v6_bespoke/codex/" + fac.id + ".png";
      img.alt = fac.name;
      img.loading = "lazy";
      const titleWrap = node("div", "faction-card-title");
      titleWrap.append(
        node("strong", "", fac.name),
        node("span", "faction-camp-tag", fac.camp || "江湖势力")
      );
      const repBadge = node("span", "faction-rep-badge " + relCls, relText + " (" + (rep > 0 ? "+" : "") + rep + ")");
      head.append(img, titleWrap, repBadge);

      const metaLine = node("div", "faction-card-meta",
        "执掌：" + (fac.leader || "群雄共主") + (fac.pois && fac.pois.length ? " · 据点：" + fac.pois.slice(0, 2).map(p => p.name).join("、") : ""));
      const desc = node("p", "faction-card-desc", fac.desc || fac.era_arc || "");
      card.append(head, metaLine, desc);
      grid.append(card);
    }
    content.append(grid);
  }

  function showMemberSwitcher(s) {
    const bar = root.querySelector("[data-members]");
    bar.replaceChildren(node("strong", "mission-title", "同行成员"));
    for (const id of s.partyIds) {
      const hero = id === s.protagonistId;
      const ch = hero ? window.GameState.getPlayerChar() : window.GameState.getChar(id);
      if (!ch) continue;
      const active = id === (memberId || s.protagonistId);
      const btn = node("button", "tab-chip member-chip" + (active ? " is-active" : ""));
      btn.type = "button";
      btn.dataset.member = hero ? "" : id;
      btn.setAttribute("aria-pressed", String(active));
      const img = portrait(ch);
      img.alt = "";
      btn.append(img, ch.name);
      bar.append(btn);
    }
  }

  function firstEmptyQuick(s) {
    const slots = s.quickSlots || [];
    for (let i = 0; i < 4; i++) if (!slots[i]) return i;
    return 0;
  }

  function handleAction(btn) {
    if (btn.dataset.toggleTalent && window.GameState?.toggleActiveTalent) {
      const ok = window.GameState.toggleActiveTalent(btn.dataset.toggleTalent);
      if (!ok) toast("最多同时启用 6 枚后天心得");
      return true;
    }
    if (btn.dataset.questFilter) {
      questFilter = btn.dataset.questFilter;
      return true;
    }
    if (btn.dataset.pinQuest && window.GameMissions?.pinQuest) {
      const res = window.GameMissions.pinQuest(btn.dataset.pinQuest);
      if (res.ok) {
        toast("已追踪任务「" + res.mission.title + "」");
        if (window.GameHUD?.render) window.GameHUD.render();
      } else toast(res.message || "无法追踪");
      return true;
    }
    if (btn.dataset.unpinQuest && window.GameMissions?.unpinQuest) {
      window.GameMissions.unpinQuest();
      toast("已取消任务追踪");
      if (window.GameHUD?.render) window.GameHUD.render();
      return true;
    }
    if (btn.dataset.enterSmallWorld && window.GameMissions?.openSmallWorld) {
      const dlg = document.getElementById("gameScroll");
      if (dlg && dlg.open) dlg.close();
      window.GameMissions.openSmallWorld(btn.dataset.enterSmallWorld);
      return false;
    }
    if (btn.dataset.gotoQuestPoi) {
      if (btn.dataset.gotoQuestId && window.GameMissions?.pinQuest) {
        window.GameMissions.pinQuest(btn.dataset.gotoQuestId);
      }
      const dlg = document.getElementById("gameScroll");
      if (dlg && dlg.open) dlg.close();
      const poiId = btn.dataset.gotoQuestPoi;
      window.GameRouter.go("map", { poiId, openDrawer: true, enterL2: window.GameState.get().activeL2Id === poiId || poiId === "poi_shaolin" });
      return false;
    }

    const s = window.GameState.get();
    if (btn.dataset.tab) {
      tab = btn.dataset.tab;
      announceLockedTab(tab);
      content.scrollTop = 0;
      return true;
    }
    if (btn.dataset.manualGo) {
      tab = "techniques";
      content.scrollTop = 0;
      return true;
    }
    if (btn.dataset.arsenal) {
      arsenalFilter = btn.dataset.arsenal;
      content.scrollTop = 0;
      return true;
    }
    if (btn.hasAttribute("data-arsenal-owned")) {
      arsenalOwnedOnly = !arsenalOwnedOnly;
      content.scrollTop = 0;
      return true;
    }
    if (btn.dataset.bag) {
      bagFilter = btn.dataset.bag;
      selectedItemId = null;
      return true;
    }
    if (btn.hasAttribute("data-member")) {
      memberId = btn.dataset.member || undefined;
      selectedItemId = null;
      selectedTechSlot = "neigong";
      return true;
    }
    if (btn.dataset.techSlot) {
      selectedTechSlot = btn.dataset.techSlot;
      return true;
    }
    if (btn.dataset.equipTech) {
      window.GameState.equipTechnique(selectedTechSlot, btn.dataset.equipTech, memberId);
      toast("已装配「" + btn.dataset.equipTech + "」");
      return false;
    }
    if (btn.hasAttribute("data-clear-tech")) {
      window.GameState.equipTechnique(selectedTechSlot, null, memberId);
      return false;
    }
    if (btn.dataset.practice) {
      return advanceCultivation(window.GameState.practiceTechnique(btn.dataset.practice));
    }
    if (btn.dataset.acupoint) {
      return advanceCultivation(window.GameState.illuminateAcupoint(btn.dataset.acupoint));
    }
    if (btn.dataset.breakthrough) {
      return advanceCultivation(window.GameState.attemptBreakthrough());
    }
    if (btn.dataset.unequip) {
      const id = btn.dataset.unequip;
      if (window.GameState.unequipItem(id, memberId)) {
        toast("已卸下" + EQUIP_SLOTS.find(item => item.id === id).label);
      }
      return false;
    }
    if (btn.dataset.facCamp) {
      factionFilter = btn.dataset.facCamp;
      render();
      return false;
    }
    if (btn.dataset.promoteSect) {
      const res = window.GameState.promoteSectRank();
      toast(res.message);
      render();
      return false;
    }
    if (btn.dataset.equipItem) {
      const item = itemOf(btn.dataset.equipItem);
      const target = item?.slot;
      if (!target) {
        toast("此物无法装备");
        return false;
      }
      const ok = window.GameState.equipItem(target, btn.dataset.equipItem, memberId);
      toast(ok ? "已装备「" + (item && item.name) + "」" : "无法装备此物");
      return false;
    }
    if (btn.dataset.useItem) {
      const result = window.GameState.useItem(btn.dataset.useItem, "codex");
      toast(result && result.message ? result.message : "无法使用");
      return false;
    }
    if (btn.dataset.quickItem) {
      const idx = firstEmptyQuick(s);
      const ok = window.GameState.setQuickSlot(idx, btn.dataset.quickItem);
      toast(ok ? "已放入快捷栏 " + (idx + 1) : "无法放入快捷栏");
      return false;
    }
    if (btn.dataset.dropItem) {
      const item = itemOf(btn.dataset.dropItem);
      const ok = window.GameState.removeItem(btn.dataset.dropItem, 1);
      toast(ok ? "已丢弃「" + ((item && item.name) || "物品") + "」" + (window.GameTrade ? " · 行囊已用 " + window.GameTrade.capacityText() : "") : "丢弃失败");
      return false;
    }
    if (btn.dataset.quickClear != null) {
      window.GameState.setQuickSlot(Number(btn.dataset.quickClear), null);
      return false;
    }
    if (btn.dataset.quickUse != null) {
      const idx = Number(btn.dataset.quickUse);
      const id = (s.quickSlots || [])[idx];
      if (!id) return true;
      const result = window.GameState.useItem(id, "codex");
      toast(result && result.message ? result.message : "无法使用");
      return false;
    }
    return true;
  }

  function render() {
    if (!root) return;
    const s = window.GameState.get();
    if (memberId === s.protagonistId || !window.GameState.getMember(memberId)) memberId = undefined;
    const ch = memberId ? window.GameState.getChar(memberId) : window.GameState.getPlayerChar();
    const target = memberId ? { ...s, ...window.GameState.getMember(memberId), parts: {} } : s;
    const focusedMember = document.activeElement?.closest("[data-member]")?.dataset.member;
    showMemberSwitcher(s);
    if (focusedMember != null) root.querySelector(`[data-member="${CSS.escape(focusedMember)}"]`)?.focus({ preventScroll: true });
    showProfile(target, ch);
    document.querySelectorAll("#gameScroll [data-tab]").forEach(btn => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active);
    });
    const scrollTitle = document.getElementById("gameScrollTitle");
    if (scrollTitle && root.classList.contains("is-active")) {
      scrollTitle.textContent = tabs[tab] || "命格行囊";
    }
    const focus = document.activeElement;
    const focusAttr = ["data-practice", "data-acupoint", "data-breakthrough"].find(attr => focus?.hasAttribute(attr));
    const focusValue = focusAttr && focus.getAttribute(focusAttr);
    content.replaceChildren();
    content.classList.toggle("is-inventory", tab === "inventory");
    hoveredItemId = null;
    preview = null;
    const activeLock = tabLock(tab);
    if (activeLock.gated && !activeLock.unlocked) {
      renderLockedTab(activeLock);
      syncLockedTabs();
      return;
    }
    if (tab === "inventory") {
      showStats();
      showInventory(s);
      updatePreview();
    }
    if (tab === "techniques") showTechniques(target, ch);
    if (tab === "arsenal") showArsenal(s);
    if (tab === "identity" && window.GameTaiko) window.GameTaiko.renderIdentityTab(content, s);
    if (tab === "curios" && window.GameTaiko) window.GameTaiko.renderCuriosTab(content, s);
    if (tab === "factions") showFactions(s);
    if (tab === "quests") showQuests(s);
    if (tab === "town" && window.GameTown) window.GameTown.renderPanel(content);
    if (tab === "achievements" && window.GameAchievements) window.GameAchievements.renderPanel(content);
    if (tab === "guide") showGuide();
    if (focusAttr) content.querySelector(`[${focusAttr}="${CSS.escape(focusValue)}"]`)?.focus({ preventScroll: true });
  }


  let questFilter = "all";

  function showQuests(s) {
    const gm = window.GameMissions;
    const all = gm && gm.listAllQuests ? gm.listAllQuests() : [];
    const wrap = node("div", "quest-journal-wrap");

    // Category filter bar
    const filters = [
      { id: "all", label: "全部任务" },
      { id: "sect", label: "门派与主线" },
      { id: "long_term", label: "长期目标" },
      { id: "samsara", label: "六道轮回" },
      { id: "side", label: "江湖奇遇 · 支线" }
    ];
    const bar = node("div", "bag-filters quest-filters");
    filters.forEach(f => {
      const btn = node("button", "tab-chip" + (questFilter === f.id ? " is-active" : ""), f.label);
      btn.type = "button";
      btn.dataset.questFilter = f.id;
      bar.append(btn);
    });
    wrap.append(bar);

    if ((questFilter === "long_term" || questFilter === "all") && window.GameTimeline && window.GameTimeline.renderLongTermCard) {
      const tlCard = window.GameTimeline.renderLongTermCard(s);
      if (tlCard) wrap.append(tlCard);
    }

    const visible = all.filter(q => questFilter === "all" || q.category === questFilter);
    const activeAndOpen = visible.filter(q => q.status !== "completed");
    const completed = visible.filter(q => q.status === "completed");

    // Active / Available section
    const secActive = node("section", "quest-section");
    secActive.append(node("h4", "quest-section-title", "进行中（" + activeAndOpen.length + "）"));
    if (!activeAndOpen.length) {
      secActive.append(node("p", "party-card-sub", "当前暂无已接取的进行中任务，可在据点人物、门派执事或六道光柱处接取。"));
    } else {
      const listEl = node("div", "quest-list");
      activeAndOpen.forEach(q => {
        const card = node("article", "quest-card" + (q.isPinned ? " is-pinned" : ""));
        const head = node("div", "quest-card-head");
        const titleWrap = node("div", "quest-card-title-wrap");
        titleWrap.append(node("span", "quest-cat-tag is-" + q.category, q.categoryLabel));
        titleWrap.append(node("h5", "quest-card-title", q.title));
        if (q.isOriginal) {
          const origTag = node("span", "quest-origin-tag", "同人原创");
          if (q.originalNote) origTag.title = q.originalNote;
          titleWrap.append(origTag);
        }
        head.append(titleWrap);
        head.append(node("span", "quest-status-pill" + (q.isPinned ? " is-pinned" : ""), q.isPinned ? "当前追踪" : q.difficulty));
        card.append(head);

        card.append(node("p", "quest-card-desc", q.desc));
        card.append(node("p", "quest-card-meta", "目标：" + q.objective + " · 状态：" + q.progressText));
        if (q.guideText) card.append(node("p", "quest-card-guide", "指引：" + q.guideText));
        card.append(node("p", "quest-card-reward", "赏格：善功 " + (q.meritReward || 0) + " · 银两 " + (q.silverReward || 0) + " · 地点：" + (q.worldName || q.poiName || "")));

        const actions = node("div", "quest-card-actions");
        if (q.isPinned) {
          const unpinBtn = node("button", "btn-ink", "取消追踪");
          unpinBtn.type = "button";
          unpinBtn.dataset.unpinQuest = "1";
          actions.append(unpinBtn);
        } else if (!q.isLongTerm) {
          const pinBtn = node("button", "btn-ink", "设为追踪");
          pinBtn.type = "button";
          pinBtn.dataset.pinQuest = q.id;
          actions.append(pinBtn);
        }
        if (q.isSmallWorld) {
          const goBtn = node("button", "btn-crimson", "踏入小世界");
          goBtn.type = "button";
          goBtn.dataset.enterSmallWorld = q.id;
          actions.append(goBtn);
        } else if (q.poiId) {
          const goBtn = node("button", "btn-gold", "前往据点");
          goBtn.type = "button";
          goBtn.dataset.gotoQuestPoi = q.poiId;
          goBtn.dataset.gotoQuestId = q.id;
          actions.append(goBtn);
        }
        card.append(actions);
        listEl.append(card);
      });
      secActive.append(listEl);
    }
    wrap.append(secActive);

    // Completed history section
    const secDone = node("section", "quest-section quest-section-done");
    secDone.append(node("h4", "quest-section-title", "已了履历（" + completed.length + "）"));
    if (!completed.length) {
      secDone.append(node("p", "party-card-sub", "尚未有已了结的任务记录。"));
    } else {
      const doneList = node("div", "quest-list");
      completed.forEach(q => {
        const card = node("article", "quest-card is-done");
        const head = node("div", "quest-card-head");
        const titleWrap = node("div", "quest-card-title-wrap");
        titleWrap.append(node("span", "quest-cat-tag is-" + q.category, q.categoryLabel));
        titleWrap.append(node("h5", "quest-card-title", q.title));
        head.append(titleWrap);
        head.append(node("span", "quest-status-pill is-done", "已了结"));
        card.append(head);
        card.append(node("p", "quest-card-meta", q.worldName || q.poiName || ""));
        doneList.append(card);
      });
      secDone.append(doneList);
    }
    wrap.append(secDone);
    content.append(wrap);
  }

  function showGuide() {
    const wrap = node("div", "guide-wrap");
    if (!guideCache) {
      wrap.append(node("p", "party-card-sub", "正在展阅《大晋江湖行止录》……"));
      content.append(wrap);
      if (!guideLoading) {
        guideLoading = true;
        fetch("../data/game_guide.json")
          .then(r => (r.ok ? r.json() : null))
          .then(data => {
            guideCache = data || { title: "玩法说明", subtitle: "", sections: [] };
            guideLoading = false;
            if (tab === "guide") render();
          })
          .catch(() => {
            guideCache = { title: "玩法说明", subtitle: "暂无法读取玩法典籍。", sections: [] };
            guideLoading = false;
            if (tab === "guide") render();
          });
      }
      return;
    }
    const head = node("div", "guide-head");
    head.append(node("h4", "guide-title", guideCache.title || "玩法说明"));
    if (guideCache.subtitle) head.append(node("p", "guide-sub", guideCache.subtitle));
    wrap.append(head);
    const grid = node("div", "guide-grid");
    (guideCache.sections || []).forEach(sec => {
      const card = node("article", "guide-card");
      const top = node("div", "guide-card-head");
      if (sec.tag) top.append(node("span", "seal-tag gold", sec.tag));
      top.append(node("h5", "guide-card-title", sec.title || ""));
      card.append(top);
      if (sec.summary) card.append(node("p", "guide-card-summary", sec.summary));
      if (Array.isArray(sec.points) && sec.points.length) {
        const ul = document.createElement("ul");
        ul.className = "guide-points";
        sec.points.forEach(pt => ul.append(node("li", "", pt)));
        card.append(ul);
      }
      grid.append(card);
    });
    wrap.append(grid);
    content.append(wrap);
  }

  function init() {
    if (root) return;
    if (window.GameItems && window.GameItems.init) window.GameItems.init();
    root = document.getElementById("scene-codex");
    root.innerHTML = `<div class="codex-layout">
      <aside class="scroll-panel">
        <div class="panel-head"><h3>人物命格</h3></div>
        <div class="member-switcher" data-members></div>
        <div class="panel-body" data-profile></div>
      </aside>
      <section class="scroll-panel">
        <div class="panel-head codex-right-head" style="flex-wrap:wrap;gap:8px">
          <h3>命格行囊</h3>
          <div class="panel-tabs" style="flex-wrap:wrap"></div>
        </div>
        <div class="panel-body" data-content></div>
      </section>
    </div>`;
    profile = root.querySelector("[data-profile]");
    content = root.querySelector("[data-content]");
    const nav = root.querySelector(".panel-tabs");
    const scrollHead = document.querySelector("#gameScroll .game-scroll-head");
    let topTabs = scrollHead && scrollHead.querySelector(".scroll-top-tabs");
    if (scrollHead && !topTabs) {
      topTabs = node("nav", "scroll-top-tabs");
      topTabs.setAttribute("aria-label", "命格页签");
      scrollHead.insertBefore(topTabs, scrollHead.querySelector("[data-close-scroll]"));
      topTabs.addEventListener("click", event => {
        const btn = event.target.closest("button[data-tab]");
        if (!btn) return;
        window.GameFX.play("page");
        tab = btn.dataset.tab;
        announceLockedTab(tab);
        content.scrollTop = 0;
        render();
      });
    }
    for (const [key, label] of Object.entries(tabs)) {
      const btn = node("button", "tab-chip", label);
      btn.dataset.tab = key;
      nav.append(btn);
      if (topTabs) {
        const topBtn = node("button", "", label);
        topBtn.type = "button";
        topBtn.dataset.tab = key;
        topTabs.append(topBtn);
      }
    }
    const moreBtn = node("button", "tab-chip tab-more-toggle", "更多 ▾");
    moreBtn.type = "button";
    moreBtn.dataset.toggleMoreTabs = "1";
    nav.append(moreBtn);
    if (topTabs) {
      const topMore = node("button", "tab-more-toggle", "更多 ▾");
      topMore.type = "button";
      topMore.dataset.toggleMoreTabs = "1";
      topTabs.append(topMore);
      topTabs.addEventListener("click", event => {
        if (event.target.closest("[data-toggle-more-tabs]")) {
          showAllTabs = !showAllTabs;
          syncTabVisibility();
        }
      });
    }
    nav.addEventListener("click", event => {
      if (event.target.closest("[data-toggle-more-tabs]")) {
        showAllTabs = !showAllTabs;
        syncTabVisibility();
      }
    });
    function updateHover(event, leaving) {
      const from = event.target.closest("[data-preview-item]");
      const to = event.relatedTarget?.closest?.("[data-preview-item]");
      if (from === to || !from) return;
      hoveredItemId = (leaving ? to : from)?.dataset.previewItem || null;
      updatePreview();
    }
    content.addEventListener("pointerover", event => updateHover(event, false));
    content.addEventListener("pointerout", event => updateHover(event, true));
    content.addEventListener("focusin", event => updateHover(event, false));
    content.addEventListener("focusout", event => updateHover(event, true));
    content.addEventListener("keydown", event => {
      const point = event.target.closest("[data-acupoint]");
      if (!point || point.getAttribute("aria-disabled") === "true" || !["Enter", " "].includes(event.key)) return;
      event.preventDefault();
      window.GameFX.play("page");
      handleAction(point);
    });
    root.addEventListener("click", event => {
      const techRow = event.target.closest("[data-tech-select]");
      if (techRow) {
        selectedTechName = techRow.dataset.techSelect;
        render();
        return;
      }
      const bagRow = event.target.closest("[data-bag-select]");
      if (bagRow) {
        selectedItemId = bagRow.dataset.bagSelect;
        render();
        content.querySelector('[data-bag-select="' + CSS.escape(selectedItemId) + '"]')?.focus({ preventScroll: true });
        return;
      }
      const select = event.target.closest("[data-select-item]") ||
        (!event.target.closest("button") && event.target.closest("[data-preview-item]"));
      if (select) {
        const id = select.dataset.selectItem || select.dataset.previewItem;
        selectedItemId = selectedItemId === id ? null : id;
        updatePreview();
        return;
      }
      const btn = event.target.closest("button, [data-acupoint]");
      if (!btn || btn.disabled || btn.getAttribute("aria-disabled") === "true") return;
      window.GameFX.play("page");
      const shouldRender = handleAction(btn);
      if (shouldRender) render();
    });
    window.GameState.subscribe(() => {
      if (root.classList.contains("is-active") && document.getElementById("gameScroll").open) {
        render();
        syncTabVisibility();
      }
    });
    render();
    syncTabVisibility();
  }

  function syncLockedTabs() {
    document.querySelectorAll("#gameScroll [data-tab]").forEach(btn => {
      const lock = tabLock(btn.dataset.tab);
      const locked = !!(lock.gated && !lock.unlocked);
      btn.classList.toggle("is-feature-locked", locked);
      if (lock.gated) btn.title = locked ? ("「" + lock.label + "」" + lock.lockText) : lock.label;
      let mark = btn.querySelector(".tab-lock-mark");
      if (locked && !mark) {
        mark = node("span", "tab-lock-mark");
        mark.innerHTML = icon("lock");
        mark.setAttribute("aria-hidden", "true");
        btn.append(mark);
      } else if (!locked && mark) {
        mark.remove();
      }
    });
  }

  function syncTabVisibility() {
    syncLockedTabs();
    const guide = window.GameStoryDirector && window.GameStoryDirector.getProgressiveGuide
      ? window.GameStoryDirector.getProgressiveGuide(window.GameState?.get())
      : null;
    const collapsed = guide && Array.isArray(guide.collapsedTabs) ? guide.collapsedTabs : [];
    if (collapsed.includes(tab)) showAllTabs = true;
    const containers = [root?.querySelector(".panel-tabs"), document.querySelector("#gameScroll .scroll-top-tabs")].filter(Boolean);
    containers.forEach(box => {
      box.querySelectorAll("button[data-tab]").forEach(btn => {
        const lock = tabLock(btn.dataset.tab);
        const hidden = !showAllTabs && collapsed.includes(btn.dataset.tab) && !(lock.gated && !lock.unlocked);
        btn.style.display = hidden ? "none" : "";
      });
      const toggle = box.querySelector("[data-toggle-more-tabs]");
      if (toggle) {
        toggle.style.display = collapsed.length ? "" : "none";
        toggle.textContent = showAllTabs ? "收起 ▴" : ("更多 (" + collapsed.length + ") ▾");
      }
    });
  }

  function onEnter(opts = {}) {
    if (Object.hasOwn(tabs, opts.tab)) {
      tab = opts.tab;
      announceLockedTab(tab);
    }
    if (opts.memberId && window.GameState?.get().partyIds?.includes(opts.memberId)) {
      memberId = opts.memberId;
    }
    render();
    syncTabVisibility();
  }

  window.GameCodex = { init, onEnter, render };
})();
