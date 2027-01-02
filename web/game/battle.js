(function () {
  "use strict";

  // 水墨剪影：男女 × 少/青/中/老，朝右绘制，右侧角色由容器镜像
  const SIL_NODES = {
    child: [[70, 40], [70, 66], [70, 86], [92, 74], [62, 150]],
    youth: [[70, 30], [70, 60], [70, 82], [96, 70], [60, 160]],
    middle: [[70, 30], [70, 60], [70, 84], [98, 70], [60, 160]],
    elder: [[68, 34], [68, 62], [68, 86], [94, 72], [60, 160]]
  };
  const SIL_HAND = { child: [94, 76], youth: [98, 72], middle: [100, 72], elder: [96, 74] };

  function silhouetteKind(f) {
    const ch = f.char || {};
    const text = [f.name, ch.name, ch.faction, ch.realm, (ch.aliases || []).join(" "), String(ch.bio || "").slice(0, 80)].join(" ");
    const female = /女|仙子|姑娘|夫人|娘子|婆婆|尼|庵主|公主|妃|后|母|姬|姝|萝|姑|小姐|郡主|妖女|圣女/.test(
      [f.name, ch.name, (ch.aliases || []).join(" ")].join(" ")) && !/孟奇|和尚/.test(f.name);
    let age = "youth";
    if (/童|小孩|幼|孩童|小沙弥/.test(text)) age = "child";
    else if (/老|翁|婆|祖师|方丈|掌门|真人|前辈|宿老/.test(text)) age = "elder";
    else if (/中年|壮年/.test(text)) age = "middle";
    if (f.id === "player_custom" || ch.id === "player_custom") age = "youth";
    const monk = /僧|和尚|少林|罗汉|头陀|禅师/.test(text) || /少林/.test(ch.faction || "");
    return { key: (female ? "female_" : "male_") + age, female, age, monk: monk && !female };
  }

  function weaponSilhouetteType(weapon) {
    const n = String(weapon?.name || "") + " " + String(weapon?.weaponType || "");
    if (/飞刀|暗器|镖|袖箭|飞蝗|弓|弩|飞刃|金钱|远击|飞针/.test(n)) return "thrown";
    if (/短刃|匕首|短剑|峨眉刺|分水刺|刺$|短刀/.test(n)) return "dagger";
    if (/琴|箫|笛|琵琶|拂尘|扇|钟/.test(n) && !/镇钟棍/.test(n)) return "instrument";
    if (/棍|枪|杖|戟|矛|铲|棒/.test(n)) return "polearm";
    if (/刀/.test(n)) return "blade";
    if (/剑/.test(n)) return "sword";
    return "unarmed";
  }

  function weaponShape(type, hx, hy) {
    const ink = '#0b0b0c';
    const edge = 'rgba(214,196,150,0.55)';
    const g = (inner) => `<g class="ink-weapon" data-weapon-type="${type}" transform="translate(${hx} ${hy})">${inner}</g>`;
    if (type === "blade") return g(`<path d="M -6 3 L 0 -2 L 2 -4" stroke="#3a2a1a" stroke-width="3" stroke-linecap="round"/>
      <path d="M 1 -3 Q 22 -14 48 -40 Q 52 -36 47 -27 Q 28 -8 5 2 Z" fill="${ink}" stroke="${edge}" stroke-width="0.9"/>
      <path d="M -3 -6 L 7 2" stroke="#6b5636" stroke-width="2.4" stroke-linecap="round"/>`);
    if (type === "sword") return g(`<path d="M -7 5 L -1 -1" stroke="#3a2a1a" stroke-width="3" stroke-linecap="round"/>
      <path d="M 0 -2 L 46 -44 L 49 -41 L 4 2 Z" fill="${ink}" stroke="${edge}" stroke-width="0.8"/>
      <path d="M -4 -6 L 6 4" stroke="#7a6440" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M -7 5 Q -12 12 -9 19" stroke="#8e2b22" stroke-width="1.6" fill="none"/>`);
    if (type === "dagger") return g(`<path d="M -4 3 L 0 0" stroke="#3a2a1a" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M 0 -1 Q 12 -8 24 -22 Q 25 -16 18 -9 Q 10 -2 3 3 Z" fill="${ink}" stroke="${edge}" stroke-width="0.8"/>`);
    if (type === "polearm") return g(`<path d="M -16 62 L 22 -70" stroke="${ink}" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M -16 62 L 22 -70" stroke="${edge}" stroke-width="0.7"/>
      <circle cx="20" cy="-64" r="4.5" fill="none" stroke="${edge}" stroke-width="1.4"/>
      <circle cx="15" cy="-56" r="3.6" fill="none" stroke="${edge}" stroke-width="1.2"/>`);
    if (type === "instrument") return g(`<path d="M 2 -2 Q 10 -16 6 -30" stroke="#5a4630" stroke-width="2" fill="none"/>
      <path d="M 4 -30 Q -8 -44 -2 -62 Q 6 -74 16 -66 Q 24 -56 14 -44 Q 8 -38 6 -30 Z" fill="${ink}" stroke="${edge}" stroke-width="0.9"/>
      <path d="M 2 -4 Q 14 2 26 0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`);
    if (type === "thrown") return g(`<path d="M 2 -2 L 16 -12 L 13 -6 L 4 2 Z" fill="${ink}" stroke="${edge}" stroke-width="0.7"/>
      <path d="M 6 4 L 22 -2 L 18 3 L 8 8 Z" fill="${ink}" stroke="${edge}" stroke-width="0.7"/>
      <path d="M -2 -8 L 12 -20 L 10 -14 L 1 -4 Z" fill="${ink}" stroke="${edge}" stroke-width="0.7"/>`);
    return g(`<circle cx="3" cy="-2" r="6" fill="${ink}"/>
      <circle cx="3" cy="-2" r="11" fill="none" stroke="rgba(232,196,120,0.45)" stroke-width="1.4" stroke-dasharray="3 3"/>`);
  }

  function silhouetteBody(kind) {
    const ink = "#0c0a09";
    const rim = "rgba(222,188,122,0.42)";
    const sash = kind.monk ? "#7a3b1e" : kind.female ? "#8c2c26" : "#4a3320";
    const { age, female, monk } = kind;
    const s = age === "child" ? 0.80 : 1;
    const headR = age === "child" ? 11.2 : 9.8;
    const hx = 74, hy = age === "child" ? 41 : 31;
    const [handX, handY] = SIL_HAND[age];
    let hair = "";
    if (monk && age !== "child") {
      hair = `<path d="M ${hx - 5} ${hy - 4} Q ${hx} ${hy - 8} ${hx + 5} ${hy - 4}" stroke="rgba(235,205,148,0.45)" stroke-width="1" fill="none"/>`;
    } else if (female && age === "child") {
      hair = `<circle cx="${hx - 9}" cy="${hy - 5}" r="4.4" fill="${ink}" stroke="${rim}" stroke-width="0.7"/><circle cx="${hx + 7}" cy="${hy - 7}" r="4.0" fill="${ink}" stroke="${rim}" stroke-width="0.7"/>`;
    } else if (female && age === "youth") {
      hair = `<circle cx="${hx - 5}" cy="${hy - 8}" r="5.2" fill="${ink}" stroke="${rim}" stroke-width="0.7"/>
        <path d="M ${hx - 8} ${hy - 6} Q ${hx - 24} ${hy + 12} ${hx - 28} ${hy + 38} Q ${hx - 15} ${hy + 26} ${hx - 9} ${hy + 6} Z" fill="${ink}" stroke="${rim}" stroke-width="0.7"/>
        <path d="M ${hx - 7} ${hy - 8} Q ${hx - 26} ${hy - 2} ${hx - 36} ${hy + 10}" stroke="#9a2f26" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    } else if (female) {
      hair = `<circle cx="${hx - 4}" cy="${hy - 9}" r="5.6" fill="${ink}" stroke="${rim}" stroke-width="0.7"/>
        <path d="M ${hx - 8} ${hy - 4} Q ${hx - 20} ${hy + 8} ${hx - 22} ${hy + 24} Q ${hx - 12} ${hy + 14} ${hx - 8} ${hy + 4} Z" fill="${ink}"/>`;
    } else if (age === "child") {
      hair = `<circle cx="${hx - 6}" cy="${hy - 9}" r="4" fill="${ink}"/><circle cx="${hx + 5}" cy="${hy - 9}" r="3.6" fill="${ink}"/>`;
    } else {
      hair = `<circle cx="${hx - 4}" cy="${hy - 10}" r="4.8" fill="${ink}" stroke="${rim}" stroke-width="0.8"/>
        <path d="M ${hx - 8} ${hy - 9} Q ${hx - 24} ${hy - 2} ${hx - 34} ${hy + 8}" stroke="${ink}" stroke-width="2.8" fill="none" stroke-linecap="round"/>
        <path d="M ${hx - 8} ${hy - 9} Q ${hx - 22} ${hy - 1} ${hx - 30} ${hy + 6}" stroke="${rim}" stroke-width="0.9" fill="none" stroke-linecap="round"/>`;
    }
    const beard = age === "elder" ? `<path d="M ${hx + 3} ${hy + 6} Q ${hx + 9} ${hy + 25} ${hx + 1} ${hy + 32} Q ${hx - 2} ${hy + 18} ${hx} ${hy + 7} Z" fill="${ink}" stroke="${rim}" stroke-width="0.6"/>` : "";
    const robeWidth = female ? 28 : age === "elder" ? 30 : 25;
    return `<g transform="translate(${70 * (1 - s)} ${178 * (1 - s)}) scale(${s})">
      <!-- 墨气微晕 -->
      <ellipse cx="70" cy="96" rx="34" ry="56" fill="rgba(212,175,103,0.06)"/>
      <!-- 后飘衣带 -->
      <path d="M 60 88 Q 38 98 26 118 Q 40 112 56 100 Z" fill="${sash}" opacity="0.88"/>
      <path d="M 58 92 Q 34 108 22 132 Q 38 122 54 106 Z" fill="${ink}" stroke="${rim}" stroke-width="0.7"/>
      <!-- 弓步双腿（后蹬前弓） -->
      <path d="M 64 114 L 46 142 L 36 167 L 48 168 L 57 146 L 70 122 Z" fill="${ink}" stroke="${rim}" stroke-width="0.85" stroke-linejoin="round"/>
      <path d="M 74 114 L 92 138 L 96 167 L 109 167 L 103 134 L 84 112 Z" fill="${ink}" stroke="${rim}" stroke-width="0.85" stroke-linejoin="round"/>
      <!-- 后手护势 -->
      <path d="M 62 56 Q 46 66 44 82 Q 48 86 55 81 Q 56 71 66 64 Z" fill="${ink}" stroke="${rim}" stroke-width="0.8"/>
      <!-- 侧身武侠长袍躯干与飘逸衣摆 -->
      <path d="M 60 50 Q 72 44 84 52 Q 87 72 82 92 Q ${82 + robeWidth * 0.6} 114 ${86 + robeWidth * 0.55} 136 Q 74 132 68 124 Q 58 134 ${58 - robeWidth * 0.65} 138 Q 50 112 58 90 Q 54 70 60 50 Z" fill="${ink}" stroke="${rim}" stroke-width="1.05" stroke-linejoin="round"/>
      <!-- 束腰玉带 -->
      <path d="M 57 88 Q 71 92 83 87" stroke="${sash}" stroke-width="4.2" fill="none" stroke-linecap="round"/>
      <path d="M 58 88 Q 71 91 82 87" stroke="rgba(232,196,120,0.55)" stroke-width="1" fill="none"/>
      <!-- 颈与头 -->
      <path d="M 68 41 L 77 41 L 76 50 L 66 50 Z" fill="${ink}"/>
      <circle cx="${hx}" cy="${hy}" r="${headR}" fill="${ink}" stroke="${rim}" stroke-width="0.9"/>
      ${hair}${beard}
      <!-- 前手持械臂 -->
      <path d="M 78 55 Q 88 64 ${handX} ${handY}" stroke="${ink}" stroke-width="8.5" fill="none" stroke-linecap="round"/>
      <path d="M 78 55 Q 88 64 ${handX} ${handY}" stroke="${rim}" stroke-width="0.9" fill="none" stroke-linecap="round"/>
    </g>`;
  }

  function inkSilhouetteSvg(f, weapon, ko) {
    const kind = (weapon && weapon.kind) || f.wk || "palm";
    const tint = f.side === "left" ? "#c9b385" : "#c8786a";
    if (ko) {
      const droppedWep = kind === "staff"
        ? '<line x1="18" y1="158" x2="108" y2="165" stroke="' + tint + '" stroke-width="3.2" stroke-linecap="round" opacity="0.65"/>'
        : kind === "sword"
          ? '<path d="M22 159 L94 164 L100 162 L94 160 L22 157 Z" fill="' + tint + '" opacity="0.65"/>'
          : kind === "blade"
            ? '<path d="M24 158 Q62 153 96 164 L24 162 Z" fill="' + tint + '" opacity="0.65"/>'
            : kind === "qin"
              ? '<rect x="30" y="156" width="52" height="8" rx="3" fill="' + tint + '" opacity="0.58"/>'
              : "";
      return '<svg viewBox="0 0 120 176" class="fighter-sil is-ko-pose" aria-hidden="true">' +
        '<ellipse cx="62" cy="164" rx="44" ry="8" fill="#050706" opacity="0.72"/>' +
        droppedWep +
        '<g opacity="0.82">' +
        '<path d="M36 158 C34 140 42 126 56 120 L76 116 C88 118 95 130 96 146 L102 158 L78 160 L72 142 L56 146 L52 160 Z" fill="#0f1210" stroke="' + tint + '" stroke-opacity="0.45" stroke-width="1.4"/>' +
        '<path d="M44 126 C40 112 46 98 60 95 C72 93 84 102 86 118 L70 126 L52 128 Z" fill="#131715" stroke="' + tint + '" stroke-opacity="0.48" stroke-width="1.4"/>' +
        '<path d="M52 108 L34 126 L38 148 L48 148 L48 128 L60 116 Z" fill="#101412" stroke="' + tint + '" stroke-opacity="0.38" stroke-width="1.2"/>' +
        '<circle cx="78" cy="96" r="11" fill="#141816" stroke="' + tint + '" stroke-opacity="0.52" stroke-width="1.4"/>' +
        '<path d="M68 88 Q78 82 88 90" fill="none" stroke="' + tint + '" stroke-opacity="0.35" stroke-width="1.2"/>' +
        '</g></svg>';
    }
    const weaponSvg = kind === "sword"
      ? '<line x1="78" y1="84" x2="112" y2="28" stroke="' + tint + '" stroke-width="2.6" stroke-linecap="round"/><line x1="74" y1="80" x2="86" y2="88" stroke="' + tint + '" stroke-width="2.4"/>'
      : kind === "blade"
        ? '<path d="M76 88 Q104 60 112 24 Q99 54 70 84 Z" fill="' + tint + '"/>'
        : kind === "staff"
          ? '<line x1="42" y1="154" x2="108" y2="22" stroke="' + tint + '" stroke-width="3.6" stroke-linecap="round"/>'
          : kind === "qin"
            ? '<rect x="34" y="84" width="54" height="10" rx="4" fill="#191d1a" stroke="' + tint + '" stroke-width="1.8"/>'
            : '<circle cx="88" cy="76" r="6" fill="none" stroke="' + tint + '" stroke-width="1.8" opacity="0.72"/>';
    return '<svg viewBox="0 0 120 176" class="fighter-sil" aria-hidden="true">' +
      '<ellipse cx="60" cy="164" rx="34" ry="7" fill="#050706" opacity="0.62"/>' +
      '<path d="M44 158 L49 116 L60 112 L71 116 L76 158 L66 158 L60 128 L54 158 Z" fill="#101412" stroke="' + tint + '" stroke-opacity="0.45" stroke-width="1.3"/>' +
      '<path d="M40 118 L44 68 C46 58 74 58 76 68 L80 118 Z" fill="#131715" stroke="' + tint + '" stroke-opacity="0.55" stroke-width="1.5"/>' +
      '<path d="M44 74 L26 98 L34 104 L48 86" fill="#101412" stroke="' + tint + '" stroke-opacity="0.42" stroke-width="1.3"/>' +
      '<path d="M74 74 L90 92 L82 98 L70 84" fill="#101412" stroke="' + tint + '" stroke-opacity="0.42" stroke-width="1.3"/>' +
      '<circle cx="60" cy="44" r="12" fill="#141816" stroke="' + tint + '" stroke-opacity="0.6" stroke-width="1.5"/>' +
      weaponSvg + '</svg>';
  }


  const sides = ["left", "right"];
  const bars = [
    ["outer", "外伤", "hp"],
    ["inner", "内伤", "qi"],
    ["guard", "护体", "guard"],
    ["breath", "提气", "qi"],
    ["posture", "架势", "stance"]
  ];
  const skillSlots = [
    ["cuipo1", "battle", "摧破一"],
    ["cuipo2", "spark", "摧破二"],
    ["huti", "shield", "护体"],
    ["qingling", "footwork", "轻灵"],
    ["tiaoxi", "meditate", "调息"]
  ];
  const moveIntents = [
    ["advance", "advance", "逼近"],
    ["hold", "hold", "保持"],
    ["retreat", "retreat", "拉远"]
  ];
  const PART_NAMES = { head: "头", chest: "胸", belly: "腹", hand: "手", foot: "足" };

  let root = null;
  let stage = null;
  let leftSelect = null;
  let rightSelect = null;
  let realmSelect = null;
  let fieldSelect = null;
  let startButton = null;
  let autoToggle = null;
  let pauseBtn = null;
  let timerEl = null;
  let logEl = null;
  let match = null;
  let mode = "free";
  let arenaMode = false;
  let arenaStarted = false;
  let arenaChars = new Map();
  let missionContext = null;
  let settled = false;
  let fxMounted = false;
  let rafId = 0;
  let lastFrameTs = 0;
  let lastSyncTs = 0;
  let lastLog = [];
  let keyBound = false;
  const views = {};
  const interruptUntil = { left: 0, right: 0 };

  const engine = () => window.GameCombatEngine;
  const state = () => window.GameState;
  const fx = () => window.GameFX;
  const icon = (name, cls) => window.GameIcons ? window.GameIcons.svg(name, cls) : "";
  const reducedMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const toast = (msg) => window.GameHUD?.toast(msg);
  const itemOf = (id) => (id && window.GameItems) ? window.GameItems.getItem(id) : null;

  function fmtTime(ms) {
    const total = Math.max(0, ms || 0);
    const min = Math.floor(total / 60000);
    const sec = Math.floor((total % 60000) / 1000);
    const tenth = Math.floor((total % 1000) / 100);
    return String(min).padStart(2, "0") + ":" + String(sec).padStart(2, "0") + "." + tenth;
  }

  function origBadge(flag) {
    return flag ? '<span class="orig-badge">同人原创</span>' : "";
  }

  function topPartsText(weights) {
    if (!weights) return "";
    return Object.entries(weights)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([k]) => PART_NAMES[k] || k)
      .join("/");
  }

  function fighterCard(side) {
    return `<article class="fighter-card is-${side}">
      <div class="fighter-head">
        <span class="fighter-avatar-ring">
          <span class="fighter-fallback-glyph" aria-hidden="true">${icon("user")}</span>
          <img class="fighter-portrait" alt="" onerror="this.style.display='none'">
          <span class="fighter-ring-overlay" aria-hidden="true"></span>
        </span>
        <div class="fighter-meta">
          <strong class="fighter-name"></strong><span class="fighter-sub"></span>
          <span class="fighter-weapon"></span>
        </div>
      </div>
      <div class="fighter-bars">${bars.map(([key, label, glyph]) => `
        <div class="bar-row is-${key}">
          <span>${icon(glyph)}${label}</span>
          <div class="bar-track" role="meter" aria-label="${label}" aria-valuemin="0">
            <i class="bar-trail"></i><i class="bar-fill"></i>
          </div>
          <small class="bar-value"></small>
        </div>`).join("")}</div>
      <div class="rt-bars">
        <div class="rt-bar is-atk" data-rt-atk>
          <span>普攻读条</span>
          <div class="rt-track"><i class="rt-fill"></i></div>
          <small>0%</small>
        </div>
        <div class="rt-bar is-cast" data-rt-cast>
          <span>运功待命</span>
          <div class="rt-track"><i class="rt-fill"></i></div>
          <small>--</small>
        </div>
      </div>
      <div class="fighter-status">
        <div class="stance-orbs">${Array.from({ length: 6 }, () => '<i class="orb"></i>').join("")}</div>
        <span class="fighter-condition"></span>
      </div>
    </article>`;
  }

  function puppet(side) {
    return `<div class="puppet-position is-${side}">
      <div class="puppet-center"><div class="puppet-motion">
        <div class="puppet-flip"><div class="puppet-art"></div>
          <div class="puppet-parts">${engine().PARTS.map(({ id, name }) =>
            `<button type="button" class="part-node" data-part="${id}" aria-label="${name}"></button>`).join("")}</div>
        </div>
      </div></div>
    </div>`;
  }

  function rangeText(weapon) {
    return `${weapon.rangeMin.toFixed(1)}–${weapon.rangeMax.toFixed(1)}丈`;
  }

  function setBar(row, value, max, reset) {
    const track = row.querySelector(".bar-track");
    const fill = track.lastElementChild;
    const trail = track.firstElementChild;
    const v = Math.max(0, Math.round(value));
    const m = Math.max(1, Math.round(max));
    track.setAttribute("aria-valuemax", m);
    track.setAttribute("aria-valuenow", v);
    row.querySelector(".bar-value").textContent = `${v}/${m}`;
    const ratio = Math.min(1, Math.max(0, v / m));
    const previous = Number(track.dataset.ratio ?? ratio);
    if (!reset && Math.abs(previous - ratio) < 0.002) return;
    track.dataset.ratio = ratio;
    fill.style.transform = `scaleX(${ratio})`;
    if (!reset && ratio < previous - 0.02 && window.gsap && !reducedMotion()) {
      const current = Number(window.gsap.getProperty(trail, "scaleX"));
      window.gsap.fromTo(trail, { x: 0, y: 0, scaleX: Math.max(previous, current) }, {
        scaleX: ratio, duration: 0.36, delay: 0.1, overwrite: "auto",
        onComplete: () => window.gsap.set(trail, { x: 0, y: 0 })
      });
    } else if (reset || ratio >= previous) {
      window.gsap?.killTweensOf(trail);
      if (window.gsap) window.gsap.set(trail, { x: 0, y: 0, scaleX: ratio });
      else trail.style.transform = `scaleX(${ratio})`;
    }
  }

  function renderFighter(view, f, reset) {
    const pf = engine().publicFighter(f);
    const weapon = f.weapons[f.wepIdx];
    const img = view.card.querySelector("img");
    const src = state().getPortraitUrl(f.char && f.char.name ? f.char : { name: f.name });
    if (window.GameHDAssets) {
      if (!window.GameHDAssets.same(img.getAttribute("src"), src)) img.src = window.GameHDAssets.resolve(src);
    } else if (img.getAttribute("src") !== src) img.src = src;
    view.card.querySelector(".fighter-name").textContent = f.name;
    view.card.querySelector(".fighter-sub").textContent = f.realmName + " · " + f.camp;
    view.card.querySelector(".fighter-weapon").innerHTML =
      weapon.name + " · " + rangeText(weapon) + origBadge(weapon.isOriginal);

    const conds = [];
    if (pf.defeated) conds.push("落败");
    else {
      if (f.guardBuffMs > 0) conds.push("护体 " + (f.guardBuffMs / 1000).toFixed(1) + "s");
      if (f.footworkBuffMs > 0) conds.push("轻灵 " + (f.footworkBuffMs / 1000).toFixed(1) + "s");
      if (f.sealTimerMs > 0) conds.push("封穴 " + (f.sealTimerMs / 1000).toFixed(1) + "s");
      if (f.stunMs > 0) conds.push("硬直");
      if (f.switchCdMs > 0) conds.push("换兵 " + (f.switchCdMs / 1000).toFixed(1) + "s");
    }
    view.card.querySelector(".fighter-condition").textContent = conds.join(" · ");

    const values = [
      [pf.outerHp, f.maxOuter],
      [pf.innerHp, f.maxInner],
      [f.guard, f.maxGuard],
      [f.qi, 100],
      [f.stance, 100]
    ];
    view.card.querySelectorAll(".bar-row").forEach((row, i) => setBar(row, values[i][0], values[i][1], reset));

    // Real-time Basic Attack bar
    const atkRow = view.card.querySelector("[data-rt-atk]");
    const atkPct = Math.min(100, Math.max(0, f.atkProgress || 0));
    const inWepRange = match.distance >= weapon.rangeMin - 0.05 && match.distance <= weapon.rangeMax + 0.05;
    atkRow.querySelector(".rt-fill").style.transform = `scaleX(${atkPct / 100})`;
    atkRow.querySelector("small").textContent = atkPct >= 99.5 && !inWepRange ? "待距" : Math.round(atkPct) + "%";

    // Real-time Casting bar
    const castRow = view.card.querySelector("[data-rt-cast]");
    const now = performance.now();
    const wasInterrupted = now < interruptUntil[f.side];
    castRow.classList.toggle("is-active", Boolean(f.casting));
    castRow.classList.toggle("is-interrupted", wasInterrupted);
    if (f.casting) {
      const cPct = Math.min(100, Math.max(0, f.casting.progress || 0));
      castRow.querySelector("span").textContent = "运功：" + f.casting.name;
      castRow.querySelector(".rt-fill").style.transform = `scaleX(${cPct / 100})`;
      castRow.querySelector("small").textContent = Math.round(cPct) + "%";
    } else if (wasInterrupted) {
      castRow.querySelector("span").textContent = "破招打断";
      castRow.querySelector(".rt-fill").style.transform = "scaleX(0)";
      castRow.querySelector("small").textContent = "中断";
    } else {
      castRow.querySelector("span").textContent = "运功待命";
      castRow.querySelector(".rt-fill").style.transform = "scaleX(0)";
      castRow.querySelector("small").textContent = "--";
    }

    view.card.querySelectorAll(".orb").forEach((orb, i) => {
      orb.textContent = f.stanceOrbs[i] || "";
      orb.classList.toggle("is-lit", !!f.stanceOrbs[i]);
    });
    view.card.querySelector(".stance-orbs").setAttribute("aria-label", `式珠 ${f.stanceOrbs.length}/6`);

    const ko = pf.defeated;
    const artKey = [ko, f.wepIdx, weapon.name, f.name, f.id].join("|");
    if (reset || view.artKey !== artKey) {
      view.art.innerHTML = inkSilhouetteSvg(f, weapon, ko);
      view.artKey = artKey;
      view.ko = ko;
    }
    view.position.dataset.weaponType = weaponSilhouetteType(weapon);
    view.position.classList.toggle("is-defeated", Boolean(ko));
    view.motion.classList.toggle("is-defeated", Boolean(ko));
    view.art.classList.toggle("is-defeated", Boolean(ko));
    view.motion.classList.toggle("is-guarding", f.guardBuffMs > 0);
    view.motion.classList.toggle("is-recovering", Boolean(f.casting && f.casting.kind === "tiaoxi"));
    view.motion.classList.toggle("is-casting", Boolean(f.casting));
    view.motion.classList.toggle("is-interrupted", wasInterrupted);

    view.nodes.forEach((node, i) => {
      const { id, name } = engine().PARTS[i];
      const w = f.wounds[id];
      const injury = f.parts[id] || 0;
      const kind = silhouetteKind(f);
      const [x, y] = SIL_NODES[kind.age][i];
      const sy = ko ? 160 + (x - 70) * 0.98 : y;
      const sx = ko ? 70 + (160 - y) * 0.98 : x;
      node.style.left = 100 * sx / 140 + "%";
      node.style.top = 100 * sy / 180 + "%";
      const heavy = injury >= 50 || (w.outer / f.maxOuter + w.inner / f.maxInner) >= 0.25;
      const injured = injury > 2 || (w.outer + w.inner) > 0;
      node.dataset.wound = w.sealed > 0 ? "sealed" : heavy ? "heavy" : injured ? "injured" : "healthy";
      const status = w.sealed > 0 ? "封穴" : heavy ? "重伤" : injured ? "受伤" : "完好";
      const detail = `${f.name} · ${name} · ${status}（${Math.round(injury)}%）· 外伤 ${Math.round(w.outer)} / 内伤 ${Math.round(w.inner)}`;
      node.title = detail;
      node.setAttribute("aria-label", detail);
    });
  }

  function rulerPercent(distance) {
    return (Math.min(9, Math.max(1, distance)) - 1) / 8 * 100;
  }

  function renderDistance(distance) {
    const progress = rulerPercent(distance);
    const weapon = match.left.weapons[match.left.wepIdx];
    const ruler = stage.querySelector(".ruler-track");
    ruler.style.setProperty("--marker", progress + "%");
    ruler.style.setProperty("--range-start", rulerPercent(weapon.rangeMin) + "%");
    ruler.style.setProperty("--range-end", rulerPercent(weapon.rangeMax) + "%");
    const inRange = distance >= weapon.rangeMin - 0.05 && distance <= weapon.rangeMax + 0.05;
    ruler.classList.toggle("in-range", inRange);
    stage.querySelector("[data-distance]").textContent = `当前身距 ${distance.toFixed(1)} 丈`;
    stage.querySelector("[data-range]").textContent =
      `${weapon.name} 射程 ${rangeText(weapon)} · ${inRange ? "可出招" : "需调距或换兵"}`;

    const gap = Math.min(36, Math.max(10, 6 + distance * 3.3));
    sides.forEach((side) => {
      const target = 50 + (side === "left" ? -gap : gap);
      views[side].position.style.left = target.toFixed(2) + "%";
    });
  }

  function renderLog() {
    if (match.log.length === lastLog.length && match.log.every((line, i) => line === lastLog[i])) return;
    const follow = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 36;
    lastLog = match.log.slice();
    logEl.replaceChildren(...lastLog.map((line) => {
      const entry = document.createElement("div");
      entry.className = "log-entry";
      entry.textContent = line;
      return entry;
    }));
    if (follow) logEl.scrollTop = logEl.scrollHeight;
  }

  function render({ reset = false } = {}) {
    if (!root || !match) return;
    const ended = match.ended;
    const waitingArena = arenaMode && !arenaStarted;
    const spectate = arenaMode && Boolean(match.aiLeft);
    const controlsLocked = ended || waitingArena || spectate;

    sides.forEach((side) => renderFighter(views[side], match[side], reset));
    renderDistance(engine().currentDistance(match));

    // Timeline HUD
    timerEl.textContent = fmtTime(match.elapsedMs);
    pauseBtn.disabled = ended || waitingArena;
    pauseBtn.setAttribute("aria-pressed", String(Boolean(match.paused)));
    pauseBtn.innerHTML = match.paused
      ? `${icon("play")} 继续`
      : `${icon("pause")} 暂停`;
    const autoBtn = root.querySelector("[data-auto-toggle]");
    if (autoBtn) {
      autoBtn.disabled = ended || waitingArena || arenaMode;
      autoBtn.setAttribute("aria-pressed", String(Boolean(match.aiLeft)));
      autoBtn.classList.toggle("is-active", Boolean(match.aiLeft));
      autoBtn.innerHTML = match.aiLeft ? `${icon("spark")} 宗师代打·开` : `${icon("spark")} 宗师代打`;
    }

    root.querySelectorAll("[data-speed]").forEach((btn) => {
      const val = Number(btn.dataset.speed);
      btn.setAttribute("aria-pressed", String(match.speedMul === val));
      btn.disabled = ended || waitingArena;
    });

    const status = stage.querySelector("[data-round]");
    status.textContent = ended
      ? (match.winner === "draw" ? "平局" : match.endReason === "retreat" ? "收势" : match[match.winner].name + " 胜出")
      : waitingArena ? "候战" : match.paused ? "已暂停" : "交锋中";
    status.title = status.textContent;
    let banner = stage.querySelector("[data-verdict-banner]");
    if (!banner) {
      banner = document.createElement("div");
      banner.className = "battle-verdict-banner";
      banner.setAttribute("data-verdict-banner", "1");
      stage.appendChild(banner);
    }
    if (ended) {
      const winnerName = match.winner === "draw" ? "双雄平手" : (match[match.winner]?.name || "");
      const sealTxt = match.winner === "draw" ? "平局" : match.endReason === "retreat" ? "收势" : "胜负已分";
      const subTxt = mode === "free" && !arenaMode
        ? "点到为止 · 气血已复"
        : match.winner === "draw"
          ? "时限已至 · 各自收招"
          : match.endReason === "retreat"
            ? "鸣金收势 · 退出战圈"
            : winnerName + " 胜出";
      banner.innerHTML = '<span class="verdict-seal">' + window.GameHUD.escapeHtml(sealTxt) + '</span><span class="verdict-main">' + window.GameHUD.escapeHtml(subTxt) + '</span>';
      banner.classList.add("is-visible");
    } else {
      banner.classList.remove("is-visible");
    }

    const left = match.left;
    // Move intent buttons (usable even while paused!)
    root.querySelectorAll("[data-move-intent]").forEach((btn) => {
      const intent = btn.dataset.moveIntent;
      btn.setAttribute("aria-pressed", String(left.moveIntent === intent));
      btn.disabled = controlsLocked;
    });

    // 4+1 Technique slots (usable even while paused!)
    root.querySelectorAll("[data-skill-slot]").forEach((btn) => {
      const slot = btn.dataset.skillSlot;
      const st = engine().skillStatus(match, "left", slot);
      const skill = st.skill;
      btn.disabled = controlsLocked || !st.ready;
      btn.classList.toggle("is-casting-now", Boolean(left.casting && left.casting.slot === slot));
      if (skill) {
        const badge = window.GameItems.originalBadge(skill);
        const meta = skill.kind === "cuipo"
          ? `主攻 ${topPartsText(skill.targetParts)} · 气${skill.qiCost}/势${skill.stanceCost}/式${skill.orbCost}`
          : st.cooldownMs > 0
            ? `回息 ${(st.cooldownMs / 1000).toFixed(1)}s`
            : `气${skill.qiCost}/势${skill.stanceCost}`;
        btn.querySelector("strong").innerHTML =
          icon(skillSlots.find(s => s[0] === slot)?.[1] || "battle") + window.GameHUD.escapeHtml(skill.name);
        btn.querySelector("small").textContent = st.cooldownMs > 0
          ? `回息 ${(st.cooldownMs / 1000).toFixed(1)}s`
          : meta;
        btn.title = [skill.name, badge ? "同人原创" : "", skill.practice == null ? "" : `熟练度 ${skill.practice}%`,
          st.ready ? "可运功" : st.message].filter(Boolean).join(" · ");
      }
    });

    // 3 Weapon switch slots (usable even while paused!)
    root.querySelectorAll("[data-weapon-slot]").forEach((btn, i) => {
      const weapon = left.weapons[i];
      const active = left.wepIdx === i;
      btn.setAttribute("aria-pressed", String(active));
      btn.disabled = controlsLocked || active || left.switchCdMs > 0 || Boolean(left.casting);
      btn.querySelector("strong").innerHTML = weapon.name + origBadge(weapon.isOriginal);
      btn.querySelector("small").textContent =
        rangeText(weapon) + " · " + (weapon.stances ? weapon.stances.slice(0, 3).join("/") : "");
    });

    if (!arenaMode) {
      const slots = state().get().quickSlots || [];
      root.querySelectorAll("[data-quick]").forEach((btn, idx) => {
        const id = slots[idx];
        const item = itemOf(id);
        const qty = id ? state().getItemQty(id) : 0;
        const okPill = item && engine().isRecoveryPill(item);
        btn.classList.toggle("is-empty", !item);
        btn.querySelector("strong").textContent = item ? item.name : "空位";
        if (item && window.GameItems.originalBadge(item)) btn.title = (btn.title ? btn.title + " · " : "") + "同人原创";
        btn.querySelector("small").textContent = !item ? ""
          : !okPill ? "非恢复药"
          : left.pillCdMs > 0 ? `余 ${qty} · 化药 ${(left.pillCdMs / 1000).toFixed(1)}s`
          : `余 ${qty} · 即服`;
        btn.disabled = controlsLocked || !okPill || qty <= 0 || left.pillCdMs > 0;
      });
      const exit = root.querySelector("[data-retreat]");
      exit.disabled = false;
      exit.hidden = mode === "free" && !ended;
      exit.textContent = ended ? "离开战场" : "撤出战斗";
    }

    startButton.textContent = arenaStarted ? "重开" : "开战";
    renderLog();
  }

  function strikeFeedback(target, heavy) {
    if (!target) return;
    const art = target.motion.querySelector(".puppet-art");
    art.classList.remove("is-impact");
    void art.offsetWidth;
    art.classList.add("is-impact");
    if (heavy && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      stage.getAnimations().forEach(animation => {
        if (animation.id === "impact-shake") animation.cancel();
      });
      const shake = stage.animate([
        { translate: "0 0" }, { translate: "4px -2px", offset: .22 },
        { translate: "-3px 1px", offset: .48 }, { translate: "2px 0", offset: .73 }, { translate: "0 0" }
      ], { duration: 140 });
      shake.id = "impact-shake";
    }
  }

  function dispatchEvents(events) {
    if (!events?.length) return;
    for (const ev of events) {
      const from = views[ev.actorSide];
      const to = views[ev.targetSide];
      const opts = {
        ...ev, side: ev.actorSide, fromEl: from?.motion, targetEl: to?.motion,
        partEl: ev.partId ? to?.position.querySelector(`[data-part="${ev.partId}"]`) : null
      };
      const skillStrike = ev.type === "cast_complete" && ev.actorSide !== ev.targetSide;
      if (ev.type === "strike" || skillStrike) {
        const kind = skillStrike ? (ev.innerDmg > ev.outerDmg ? "buddha_light" : "blade_qi") : "slash";
        fx()?.play(kind, {
          ...opts, text: ev.missed ? ev.text : "", kindLabel: ev.missed ? "miss" : "",
          sound: ev.blocked ? "block" : ev.missed || /sword|blade|剑|刀/.test(ev.weaponKind) ? "blade" : "hit",
          onImpact() {
            strikeFeedback(to, skillStrike || ev.isCrit || ev.severity >= .12);
          }
        });
      } else if (ev.type === "interrupt") {
        if (ev.targetSide) interruptUntil[ev.targetSide] = performance.now() + 750;
        fx()?.play("interrupt", { ...opts, text: "破招!", offset: -35 });
      } else if (ev.type === "rebound") {
        fx()?.play("rebound", { ...opts, text: `反震 -${Math.round(ev.damage || 0)}` });
      } else if (ev.type === "seal") {
        fx()?.play("seal", { ...opts, text: "封穴!", offset: -10 });
      } else if (ev.type === "pill" || ev.type === "heal") {
        fx()?.play("heal", {
          ...opts, text: ev.itemName ? `服${ev.itemName}` : "调息回元",
          kindLabel: "heal", targetEl: from?.motion
        });
      } else if (ev.type === "buff") {
        fx()?.play(ev.slot === "qingling" ? "ink_dash" : "guard", {
          ...opts, text: ev.skillName || "运功成势", targetEl: from?.motion
        });
      } else if (ev.type === "boss_mechanic") {
        const mechLabel = ev.mechanic === "guard_break" ? "破防蓄力!" : ev.mechanic === "qi_surge" ? "真气蓄势!" : "煞气内耗!";
        fx()?.play("seal", { ...opts, text: mechLabel, offset: -12, targetEl: to?.motion || from?.motion });
      }
    }
  }

  function syncBattleState() {
    if (!match || arenaMode) return;
    state().set({
      battle: {
        leftId: match.left.id, rightId: match.right.id, realmKey: match.left.realmKey,
        left: engine().publicFighter(match.left), right: engine().publicFighter(match.right),
        log: match.log.slice(), elapsedMs: match.elapsedMs, distance: engine().currentDistance(match), mode
      }
    });
  }

  function writeBackCampaign() {
    if (arenaMode || !match || !state()) return;
    const f = match.left;
    const pf = engine().publicFighter(f);
    if (mode === "free") {
      const s = state().get();
      state().set({ outerHp: s.outerMax, innerHp: s.innerMax });
      if (window.GameHUD?.render) window.GameHUD.render();
      return;
    }
    const s = state().get();
    const outerHp = Math.max(1, Math.min(s.outerMax, Math.round(s.outerMax * (pf.outer / 100))));
    const innerHp = Math.max(1, Math.min(s.innerMax, Math.round(s.innerMax * (pf.inner / 100))));
    const guardHp = Math.max(0, Math.round(pf.guardHp || 0));
    const qi = Math.max(0, Math.min(100, Math.round(pf.qi || 0)));
    const nextBattle = Object.assign({}, s.battle || {}, {
      left: Object.assign({}, (s.battle && s.battle.left) || {}, {
        outerHp: pf.outerHp, maxOuter: pf.maxOuter,
        innerHp: pf.innerHp, maxInner: pf.maxInner,
        guardHp: guardHp, maxGuard: pf.maxGuard,
        qi: qi, parts: Object.assign({}, pf.parts || {})
      })
    });
    state().set({ outerHp: outerHp, innerHp: innerHp, guardHp: guardHp, qi: qi, parts: Object.assign({}, pf.parts || {}), battle: nextBattle });
    if (window.GameHUD?.render) window.GameHUD.render();
  }

  function campaignField(poiId, fieldId) {
    if (fieldId) { const explicit = engine().BATTLEFIELDS.find(f => f.id === fieldId); if (explicit) return explicit; }
    const poi = window.WORLD_DATA?.pois?.find(p => p.id === poiId);
    const key = [poiId, poi?.region_id, poi?.category].join(" ");
    const places = [
      ["shaolin", /shaolin|jingangsi|lankesi|lingshan/],
      ["xijiange", /xijiange|huanzhou/], ["guangling", /guangling|jiangdong/],
      ["hanhai", /hanhai|xiyu|xirong|liushaji/], ["biyou", /biyou|donghai/], ["kunlun", /kunlun|yuxu/],
      ["tianting", /tianting|jiuchongtian/], ["jiuyou", /jiuyou|mo/], ["imperial", /shendu|luoyang|dajin|dazhou/]
    ];
    const hit = places.find(([, re]) => re.test(key));
    return engine().BATTLEFIELDS.find(f => f.id === (hit ? hit[0] : "shaolin")) || engine().BATTLEFIELDS[0];
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function tick(ts) {
    rafId = 0;
    if (!match || match.ended || (arenaMode && !arenaStarted)) return;
    const dt = Math.min(100, Math.max(0, ts - lastFrameTs));
    lastFrameTs = ts;
    if (!match.paused && dt > 0) {
      const res = engine().step(match, dt);
      if (res.events && res.events.length) {
        dispatchEvents(res.events);
        syncBattleState();
        lastSyncTs = ts;
      } else if (ts - lastSyncTs > 500) {
        syncBattleState();
        lastSyncTs = ts;
      }
      render();
      if (match.ended) {
        finishIfNeeded();
        return;
      }
    }
    rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    stopLoop();
    if (!match || match.ended || (arenaMode && !arenaStarted)) return;
    lastFrameTs = performance.now();
    lastSyncTs = lastFrameTs;
    rafId = requestAnimationFrame(tick);
  }

  function setMatch(leftCfg, rightCfg, field, extra = {}) {
    stopLoop();
    settled = false;
    lastLog = [];
    interruptUntil.left = 0;
    interruptUntil.right = 0;
    match = engine().createMatch({
      left: leftCfg,
      right: rightCfg,
      field,
      weather: extra.weather || window.GameWeather?.getCurrent?.() || null,
      paused: Boolean(extra.paused),
      aiLeft: Boolean(extra.aiLeft),
      aiRight: extra.aiRight !== false
    });
    const bg = root.querySelector(".battle-background");
    if (field?.img) bg.src = field.img;
    const MECH_NAMES = { guard_break: "破防蓄力", qi_surge: "真气蓄势", qi_burn: "煞气内耗" };
    const bossMechs = (match.right && Array.isArray(match.right.bossMechanics) && match.right.bossMechanics.length)
      ? match.right.bossMechanics.map(k => MECH_NAMES[k] || k) : [];
    if (bossMechs.length) {
      match.log.push(`【首领机制】${match.right.name} 携「${bossMechs.join(" · ")}」压阵！`);
    }
    if (extra.openingQiBonus > 0) {
      match.log.push(`【战前筹谋】先手蓄势生效，战初真气提至 ${Math.round(match.left.qi)}（+${Math.round(extra.openingQiBonus)}）！`);
    }
    stage.querySelector("[data-field-name]").textContent = field?.name || "演武场";
    const fieldNotes = [field?.note || ""];
    if (bossMechs.length) fieldNotes.push("首领机制：" + bossMechs.join(" / "));
    if (extra.openingQiBonus > 0) fieldNotes.push("战初提气 +" + Math.round(extra.openingQiBonus));
    stage.querySelector("[data-field-bonus]").textContent = fieldNotes.filter(Boolean).join(" · ");
    const wxHost = stage.querySelector("[data-battle-weather-host]");
    if (wxHost) wxHost.innerHTML = window.GameWeather ? window.GameWeather.renderBattleBadge(match.weather) : "";
    syncBattleState();
    render({ reset: true });
    if (!extra.paused && (!arenaMode || arenaStarted)) {
      window.GameAudio.playBgm("bgm_battle_normal");
      startLoop();
    } else if (arenaMode) window.GameAudio.playWorld();
  }

  const FOE_BLACKLIST = /魔佛|元始天尊|灵宝天尊|道德天尊|阿弥陀佛|菩提古佛|陆压|欢喜菩萨|无生老母|霸王|六道轮回之主|青帝|天帝|妖圣|真武大帝|多宝天尊|魔主/;
  const FIXED_FOE_REALM = { "邪派细作": 0, "邪修渡船主": 1, "东市密使": 1, "飞雁湖伏兵": 2, "截道山匪": 0 };
  let lastCampaignOpts = null;
  let sparIntensity = "peer";

  function exactChar(name) {
    return (window.WIKI_DATA?.characters || []).find(c => c && c.name === name) || null;
  }

  function foeAllowed(ch, playerId) {
    if (!ch || ch.id === playerId) return false;
    if (FOE_BLACKLIST.test(ch.name || "")) return false;
    if (/彼岸|造化|传说/.test(String(ch.realm || ""))) return false;
    if (ch.camp === "太古彼岸") return false;
    return true;
  }

  function sectSparRoster(poi, realmIdx) {
    const faction = String(poi?.faction || "");
    const shaolin = poi?.id === "poi_shaolin" || /少林/.test(faction + (poi?.name || ""));
    if (shaolin) {
      if (realmIdx <= 1) return ["真妙", "真德", "真量", "真慧", "真明"];
      if (realmIdx === 2) return ["真永", "玄心", "真常", "真慧"];
      return ["玄悲", "玄苦", "空见", "真永"];
    }
    const key = faction.replace(/[派宗寺阁庵楼庄]$/, "");
    const pool = (window.WIKI_DATA?.characters || []).filter(c =>
      key && String(c.faction || "").includes(key) && foeAllowed(c, state().get().protagonistId) &&
      !/孟奇|苏孟/.test(c.name));
    return pool.map(c => c.name).slice(0, 6);
  }

  function genericFoeName(poi, spar) {
    const sect = poi && (poi.category === "sect" || /少林/.test(poi.name || ""));
    if (spar) return sect ? "本门师兄" : "护院武师";
    return "江湖敌手";
  }

  function resolveCampaignFoe(opts, s) {
    const poiId = opts.poiId || missionContext?.poiId || s.currentPoiId;
    const poi = window.WORLD_DATA?.pois?.find(p => p.id === poiId);
    const playerRealm = engine().realmIndexOf(s.realm);
    const ctxType = missionContext?.type || opts.missionContext?.type || "";
    const spar = mode === "free" || ctxType === "sect_spar";
    let realmIdx;
    if (spar) {
      const intensity = opts.sparIntensity || sparIntensity;
      realmIdx = intensity === "high" ? Math.min(6, playerRealm + 1) : playerRealm;
    } else if (opts.foeName && FIXED_FOE_REALM[opts.foeName] != null) {
      realmIdx = FIXED_FOE_REALM[opts.foeName];
    } else if (opts.boss || ctxType === "quest_boss") {
      realmIdx = 1;
    } else {
      realmIdx = Math.min(playerRealm, 1);
    }

    let chosen = null;
    if (spar) {
      const roster = sectSparRoster(poi, realmIdx).map(exactChar).filter(c => foeAllowed(c, s.protagonistId));
      if (opts.keepFoeId) chosen = roster.find(c => c.id === opts.keepFoeId) || null;
      if (!chosen && roster.length) chosen = roster[Math.floor(Math.random() * roster.length)];
    } else {
      const candidate = opts.rightId ? window.GameState.getChar(opts.rightId) : null;
      if (candidate && foeAllowed(candidate, s.protagonistId) && !opts.foeName) chosen = candidate;
    }
    const rOpt = opts.right || {};
    const bossMechs = Array.isArray(rOpt.bossMechanics) && rOpt.bossMechanics.length
      ? rOpt.bossMechanics.slice()
      : (Array.isArray(opts.bossMechanics) && opts.bossMechanics.length ? opts.bossMechanics.slice() : null);
    const cfg = {
      realmIdx: rOpt.realm != null ? engine().realmIndexOf(rOpt.realm) : realmIdx,
      boss: Boolean(rOpt.boss || opts.boss) && !spar,
      ...(rOpt.weaponKind ? { weaponKind: rOpt.weaponKind } : {}),
      ...(rOpt.weaponName ? { weaponName: rOpt.weaponName } : {}),
      ...(rOpt.maxOuter != null ? { maxOuter: rOpt.maxOuter } : {}),
      ...(rOpt.maxInner != null ? { maxInner: rOpt.maxInner } : {}),
      ...(rOpt.maxGuard != null ? { maxGuard: rOpt.maxGuard } : {}),
      ...(rOpt.qi != null ? { qi: rOpt.qi } : {}),
      ...(rOpt.stance != null ? { stance: rOpt.stance } : {}),
      ...(rOpt.sparScale != null ? { sparScale: rOpt.sparScale } : {}),
      ...(rOpt.skills ? { skills: rOpt.skills } : {}),
      ...(rOpt.techniques ? { techniques: rOpt.techniques } : {}),
      ...(rOpt.computedStats ? { computedStats: rOpt.computedStats } : {}),
      ...(bossMechs && !spar ? { bossMechanics: bossMechs } : {})
    };
    if (chosen) {
      cfg.id = chosen.id;
      cfg.char = chosen;
    } else {
      cfg.id = "foe_local";
      cfg.char = { id: "foe_local", name: rOpt.name || opts.foeName || genericFoeName(poi, spar), faction: poi?.faction || "江湖", camp: "世家江湖" };
      cfg.name = cfg.char.name;
    }
    if (opts.foeName) cfg.name = opts.foeName;
    if (spar && (opts.sparIntensity || sparIntensity) === "high") cfg.sparScale = 1.09;
    else if (spar) cfg.sparScale = 1.03;
    return cfg;
  }

  function startCampaign(opts = {}) {
    const s = state().get();
    const realmIdx = engine().realmIndexOf(s.realm);
    const leftId = s.protagonistId;
    const left = engine().cfgFromGameState("left");
    const baseQi = Number(left.qi ?? left.breath ?? 48);
    if (opts.left && typeof opts.left === "object") {
      ["qi", "breath", "stance", "outer", "inner", "maxOuter", "maxInner", "maxGuard", "sparScale", "parts", "hungry", "orbs"].forEach((k) => {
        if (opts.left[k] !== undefined) left[k] = opts.left[k];
      });
    }
    const openingQiBonus = (opts.left && opts.left.qi != null) ? Math.max(0, Number(opts.left.qi) - baseQi) : 0;
    if (mode === "free") Object.assign(left, { outer: 100, inner: 100, parts: undefined });
    const field = campaignField(opts.poiId || s.currentPoiId, opts.fieldId);
    if (opts.sparIntensity) sparIntensity = opts.sparIntensity;
    const foe = resolveCampaignFoe(opts, s);
    lastCampaignOpts = { ...opts, keepFoeId: foe.id, sparIntensity };
    const leftRealmIdx = (opts.left && opts.left.realmIdx != null)
      ? opts.left.realmIdx
      : (opts.left && opts.left.realm != null ? engine().realmIndexOf(opts.left.realm) : realmIdx);
    setMatch(Object.assign(left, { realmIdx: leftRealmIdx }), foe, field, {
      weather: window.GameWeather?.getCurrent?.() || null,
      openingQiBonus
    });
    if (window.EngineCore && window.EngineCore.plugins) {
      window.EngineCore.plugins.runHook("onBattleStart", { left: match ? match.left : left, right: match ? match.right : foe, field: field, mode: mode, missionContext: missionContext, opts: opts });
    }
  }

  function grantVictoryLoot() {
    const merit = missionContext && missionContext.type === "quest_boss" ? 80 : 36;
    const silver = missionContext && missionContext.type === "quest_boss" ? 24 : 10;
    state().addMerit(merit, "战斗胜利");
    state().addSilver(silver, "战斗缴获");
    const lootId = Math.random() < 0.5 ? "medicine:普通疗伤丹药" : "food:军中干粮";
    state().addItem(lootId, 1, "战斗缴获", { preserve: true });
    if (window.GameFX) window.GameFX.play("merit", { delta: merit, text: "战胜缴获" });
    return { merit, silver, lootId };
  }

  function openQuestSettle(loot) {
    const s = state().get();
    const quest = s.activeQuest;
    const stats = Object.assign({ completed: 0, failed: 0 }, s.questStats || {});
    stats.completed = (Number(stats.completed) || 0) + 1;
    state().set({ questStats: stats, activeQuest: null });
    if (state().setActiveQuest) state().setActiveQuest(null);
    const title = (quest && quest.title) || "六道敕令";
    window.GameHUD.openEventModal({
      badge: "结算",
      title: "六道轮回 · 任务结算",
      body: `<p>敕令「${title}」已了。目标首领伏诛，轮回柱垂光记功。</p>
        <p class="party-card-sub">善功 +${loot.merit} · 银两 +${loot.silver} · 完成敕令 ${stats.completed} 桩</p>`,
      choices: [
        {
          label: "一键回广场",
          tag: "轮回",
          onClick: function () {
            if (window.GameRouter) window.GameRouter.go("hub");
          }
        }
      ]
    });
  }

  function finishIfNeeded() {
    if (!match || !match.ended || settled) return;
    settled = true;
    stopLoop();
    window.GameAudio.playWorld();
    writeBackCampaign();
    render();
    if (window.EngineCore && window.EngineCore.plugins) {
      window.EngineCore.plugins.runHook("onBattleEnd", { winner: match.winner, endReason: match.endReason, mode: mode, missionContext: missionContext, left: match.left, right: match.right });
    }
    if (arenaMode) {
      return;
    }
    if (match.endReason === "retreat") {
      toast(mode === "free" ? "已收势离开演武" : "你抽身撤退，伤势已记入此身");
      return;
    }
    if (match.winner === "draw") {
      toast("时限已到，双方战成平局");
      return;
    }
    if (window.GameAchievements?.recordBattle) {
      window.GameAchievements.recordBattle({
        winner: match.winner,
        mode,
        missionContext,
        leftRealmIdx: match.left.realmIdx,
        rightRealmIdx: match.right.realmIdx,
        viaDoudizhu: Boolean(match._viaDoudizhu)
      });
    }
    if (match.winner === "left") {
      state().set({ combatWins: (Number(state().get().combatWins) || 0) + 1 });
      if (state().syncTalentsAndTraits) state().syncTalentsAndTraits();
      if (missionContext?.type === "visible_foe" && window.GameVisibleFoes?.onBattleEnd) {
        window.GameVisibleFoes.onBattleEnd(missionContext, match, mode);
        return;
      }
      if (mode === "free") {
        if (missionContext?.type === "sect_spar") {
          state().set({ sectContrib: state().get().sectContrib + 10 });
          toast("切磋得胜 · 门派贡献 +10");
        } else toast("演武得胜 · 点到为止，气血已复");
        return;
      }
      if (missionContext && missionContext.type === "small_world_boss" && window.GameMissions?.completeSmallWorld) {
        const curState = state().get();
        const runId = missionContext.runId;
        const activeRun = curState.samsaraActiveRun;
        const settledRuns = curState.samsaraSettledRuns || {};
        const validSwRun = Boolean(runId && !settledRuns[runId] && activeRun && !activeRun.settled && activeRun.runId === runId && activeRun.missionId === missionContext.missionId);
        if (!validSwRun) return;
        const swLoot = grantVictoryLoot();
        window.GameMissions.completeSmallWorld(missionContext.missionId, swLoot, { runId, difficultyId: missionContext.difficultyId });
        return;
      }
      const loot = grantVictoryLoot();
      const quest = state().get().activeQuest;
      if (missionContext && missionContext.type === "taiko_commission_hunt" && window.GameTaiko?.onHuntBattleVictory) {
        window.GameTaiko.onHuntBattleVictory(missionContext);
      }
      if (missionContext && missionContext.type === "taiko_sect_pursuit" && window.GameTaiko?.onPursuitBattleVictory) {
        window.GameTaiko.onPursuitBattleVictory(missionContext);
      }
      if (window.GameTaiko?.tryGrantCombatCurio) window.GameTaiko.tryGrantCombatCurio(missionContext);
      const targetQuestId = missionContext && missionContext.type === "quest_boss"
        ? (missionContext.questId || (quest && quest.id))
        : null;
      if (targetQuestId && window.GameMissions?.completeRealQuest) {
        if (missionContext.consequenceBonusMerit > 0) {
          state().addMerit(missionContext.consequenceBonusMerit, "前因后果额外赏功");
          loot.merit += missionContext.consequenceBonusMerit;
        }
        if (missionContext.consequenceBonusSilver > 0) {
          state().addSilver(missionContext.consequenceBonusSilver, "前因后果额外赏银");
          loot.silver += missionContext.consequenceBonusSilver;
        }
        window.GameMissions.completeRealQuest(targetQuestId, {
          combatLoot: loot,
          summary: missionContext.victorySummary || ("强敌「" + (missionContext.bossName || "目标首领") + "」伏诛，此战已定！"),
          returnPoiId: missionContext.poiId || (quest && quest.poiId)
        });
      } else if (missionContext && missionContext.type === "quest_boss" && quest) {
        const extraMerit = Number(quest.meritReward) || 0;
        const extraSilver = Number(quest.silverReward) || 0;
        if (extraMerit) state().addMerit(extraMerit, "敕令赏格");
        if (extraSilver) state().addSilver(extraSilver, "敕令赏银");
        loot.merit += extraMerit;
        loot.silver += extraSilver;
        openQuestSettle(loot);
      } else toast("战胜！善功 +" + loot.merit + " · 银两 +" + loot.silver);
    } else {
      toast(mode === "free" ? "此局落败，可重整再战" : "此战失利，伤势已写入此身");
    }
  }

  function handlePlayerResult(res) {
    if (!res) return;
    if (!res.ok) {
      if (res.message) toast(res.message);
      return;
    }
    if (res.events && res.events.length) dispatchEvents(res.events);
    syncBattleState();
    render();
    if (match.ended) finishIfNeeded();
  }

  function useQuick(idx) {
    if (arenaMode || !match || match.ended) return;
    const id = (state().get().quickSlots || [])[idx];
    const item = itemOf(id);
    if (!item || state().getItemQty(id) <= 0) return;
    const res = engine().useRecoveryPill(match, "left", item);
    if (res.ok) state().removeItem(id, 1);
    handlePlayerResult(res);
  }

  function updateArenaPool(leftId = leftSelect.value, rightId = rightSelect.value) {
    const realm = Number(realmSelect.value);
    const pool = Array.from(arenaChars.values()).filter((ch) => {
      const { min, max } = engine().inferRealmBounds(ch);
      return realm >= min && realm <= max;
    });
    const preferred = (id, names, avoid) => pool.find(ch => ch.id === id && ch.id !== avoid) ||
      names.map(name => pool.find(ch => ch.name === name && ch.id !== avoid)).find(Boolean) ||
      pool.find(ch => ch.id !== avoid);
    const left = preferred(leftId, ["孟奇"]);
    const right = preferred(rightId, ["顾小桑", "冲和", "陆大先生"], left?.id) || left;
    for (const [select, character] of [[leftSelect, left], [rightSelect, right]]) {
      select.replaceChildren(...pool.map(ch => new Option(ch.name, ch.id)));
      select.value = character?.id || "";
    }
    startButton.disabled = !left || !right;
    autoToggle.disabled = startButton.disabled;
  }

  function setupArena(start) {
    arenaStarted = Boolean(start);
    const left = arenaChars.get(leftSelect.value);
    const right = arenaChars.get(rightSelect.value);
    if (!left || !right) return;
    const realmIdx = Number(realmSelect.value);
    const field = engine().BATTLEFIELDS.find(f => f.id === fieldSelect.value);
    setMatch(
      { char: left, realmIdx },
      { char: right, realmIdx },
      field,
      { paused: !arenaStarted, aiLeft: Boolean(autoToggle.checked), aiRight: true }
    );
  }

  function leaveArena() {
    onLeave();
    document.getElementById("gameRoot").classList.remove("is-arena");
    root.classList.remove("is-active");
    window.GameTitle.open();
  }

  function onKeyDown(e) {
    if (document.getElementById("saveLoadDialog")?.open || document.getElementById("eventModal").classList.contains("is-open")) return;
    if (e.code !== "Space") return;
    if (!root || !root.classList.contains("is-active")) return;
    if (!match || match.ended || (arenaMode && !arenaStarted)) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    e.preventDefault();
    engine().togglePause(match);
    render();
    if (!match.paused && !rafId) startLoop();
  }

  function init() {
    if (root) return;
    root = document.getElementById("scene-battle");
    root.innerHTML = `<div class="battle-shell">
      <div class="battle-scenery" aria-hidden="true">
        <img class="battle-background" alt="">
        <div class="battle-veil"></div>
        <div class="battle-ground"></div>
      </div>
      <section class="battle-selectors" aria-label="诸天竞技场" hidden>
        <h2>${icon("arena")} 诸天竞技场</h2>
        <div class="arena-fields">
          <label>境界段位<select data-realm></select></label>
          <label>左方战将<select data-side="left"></select></label>
          <label>右方战将<select data-side="right"></select></label>
          <label>演武战场<select data-field></select></label>
        </div>
        <div class="arena-buttons">
          <button type="button" class="btn-gold" data-start>开战</button>
          <label class="arena-auto"><input type="checkbox" data-auto> AI 观战</label>
          <button type="button" class="btn-ink" data-arena-return>${icon("back")} 返回主菜单</button>
        </div>
      </section>
      <section class="battle-stage" aria-label="交锋舞台">
        <header class="battle-stage-head">
          <h2 data-field-name></h2>
          <span class="field-bonus">${icon("spark")} <span data-field-bonus></span></span>
          <span data-battle-weather-host></span>
          <div class="battle-timeline" aria-label="实时时间轴控制">
            <button type="button" class="timeline-btn" data-pause-toggle title="空格键切换暂停">${icon("pause")} 暂停</button>
            <button type="button" class="timeline-btn auto-ai-btn" data-auto-toggle aria-pressed="false" title="开启宗师代打自动战斗">${icon("spark")} 宗师代打</button>
            <div class="speed-group" role="group" aria-label="倍速">
              <button type="button" class="speed-btn" data-speed="1" aria-pressed="true">1x</button>
              <button type="button" class="speed-btn" data-speed="1.5" aria-pressed="false">1.5x</button>
              <button type="button" class="speed-btn" data-speed="2" aria-pressed="false">2x</button>
            </div>
            <span class="battle-timer" data-battle-time>00:00.0</span>
          </div>
          <span data-round></span>
        </header>
        <div class="battle-hud-row">${fighterCard("left")}<div class="battle-vs-crest" aria-hidden="true"><span>斗</span></div>${fighterCard("right")}</div>
        <div class="battle-lane">${puppet("left")}${puppet("right")}</div>
        <div class="battle-ruler">
          <div class="ruler-caption"><strong>${icon("distance")} <span data-distance></span></strong><small data-range></small></div>
          <div class="ruler-scale">
            <div class="ruler-track" data-distance-bar><i class="ruler-range"></i><i class="ruler-marker"></i></div>
            <div class="ruler-ticks">${Array.from({ length: 9 }, (_, i) => `<span>${i + 1}.0丈</span>`).join("")}</div>
          </div>
        </div>
        <div id="battleFxLayer" aria-hidden="true"></div>
        <div id="battleFloatLayer" aria-hidden="true"></div>
      </section>
      <div class="battle-bottom">
        <div class="battle-controls">
          <div class="move-bar" role="group" aria-label="步法意图">${moveIntents.map(([intent, glyph, label]) => `
            <button type="button" class="move-btn" data-move-intent="${intent}" aria-pressed="${intent === "hold"}">
              ${icon(glyph)}<span>${label}</span>
            </button>`).join("")}</div>
          <div class="skill-bar">${skillSlots.map(([slot, glyph, label]) => `
            <button type="button" class="skill-btn is-${slot}" data-skill-slot="${slot}">
              <strong>${icon(glyph)}${label}</strong><small>待命</small>
            </button>`).join("")}</div>
          <div class="weapon-bar">${engine().DISTANCE_BANDS.map(({ id, slot }, i) => `
            <button type="button" class="weapon-btn" data-weapon-slot="${i}" data-band="${id}" title="${["近", "中", "远"][i]}兵刃">
              <span class="weapon-band">${icon(slot)}${["近", "中", "远"][i]}</span>
              <strong></strong><small></small>
            </button>`).join("")}</div>
          <div class="quick-bar">${[0, 1, 2, 3].map(i => `
            <button type="button" class="quick-btn" data-quick="${i}">
              ${icon("pill")}<strong></strong><small></small>
            </button>`).join("")}</div>
        </div>
        <section class="combat-log" aria-label="战报竹简">
          <header><strong>${icon("scroll")} 战报竹简</strong>
            <button class="btn-ink" type="button" data-practice-restart hidden>重开切磋</button>
            <button class="btn-ink" type="button" data-retreat>撤出战斗</button>
          </header>
          <div data-entries role="log" tabindex="0"></div>
        </section>
      </div>
    </div>`;

    stage = root.querySelector(".battle-stage");
    leftSelect = root.querySelector('[data-side="left"]');
    rightSelect = root.querySelector('[data-side="right"]');
    realmSelect = root.querySelector("[data-realm]");
    fieldSelect = root.querySelector("[data-field]");
    startButton = root.querySelector("[data-start]");
    autoToggle = root.querySelector("[data-auto]");
    pauseBtn = root.querySelector("[data-pause-toggle]");
    timerEl = root.querySelector("[data-battle-time]");
    logEl = root.querySelector("[data-entries]");

    for (const side of sides) {
      const position = root.querySelector(`.puppet-position.is-${side}`);
      views[side] = {
        position, motion: position.querySelector(".puppet-motion"), art: position.querySelector(".puppet-art"),
        nodes: position.querySelectorAll(".part-node"), card: root.querySelector(`.fighter-card.is-${side}`)
      };
    }

    for (const realm of engine().REALMS) realmSelect.add(new Option(realm.name, realm.id));
    for (const field of engine().BATTLEFIELDS) fieldSelect.add(new Option(field.name, field.id));

    realmSelect.addEventListener("change", () => updateArenaPool());
    root.querySelector(".arena-fields").addEventListener("change", () => {
      autoToggle.checked = false;
      setupArena(false);
    });
    startButton.addEventListener("click", () => setupArena(true));
    autoToggle.addEventListener("change", () => {
      if (match) match.aiLeft = Boolean(autoToggle.checked);
      if (autoToggle.checked && (!arenaStarted || match?.ended)) setupArena(true);
      else render();
    });
    root.querySelector("[data-arena-return]").addEventListener("click", leaveArena);

    const autoBtnEl = root.querySelector("[data-auto-toggle]");
    if (autoBtnEl) {
      autoBtnEl.addEventListener("click", () => {
        if (!match || match.ended || arenaMode) return;
        match.aiLeft = !match.aiLeft;
        match.aiLeftProfile = "optimal";
        if (window.GameHUD?.toast) window.GameHUD.toast(match.aiLeft ? "已开启「宗师代打」托管" : "已切回手动操作");
        render();
      });
    }
    pauseBtn.addEventListener("click", () => {
      if (!match || match.ended || (arenaMode && !arenaStarted)) return;
      engine().togglePause(match);
      render();
      if (!match.paused && !rafId) startLoop();
    });
    root.querySelector(".speed-group").addEventListener("click", ({ target }) => {
      const btn = target.closest("[data-speed]");
      if (!btn || btn.disabled || !match) return;
      engine().setSpeed(match, Number(btn.dataset.speed));
      render();
    });

    root.querySelector(".battle-bottom").addEventListener("click", ({ target }) => {
      const button = target.closest("button");
      if (!button || button.disabled || !match) return;
      const { moveIntent, skillSlot, weaponSlot, quick } = button.dataset;
      if (moveIntent) handlePlayerResult(engine().setMoveIntent(match, "left", moveIntent));
      else if (skillSlot) handlePlayerResult(engine().castSkill(match, "left", skillSlot));
      else if (weaponSlot != null) handlePlayerResult(engine().switchWeapon(match, "left", Number(weaponSlot)));
      else if (quick != null) useQuick(Number(quick));
      else if (button.hasAttribute("data-retreat")) {
        if (match.ended) {
          const s = state().get();
          window.GameRouter.go("map", { poiId: s.currentPoiId, enterL2: s.activeL2Id === s.currentPoiId, openDrawer: true });
        } else handlePlayerResult(engine().retreat(match, "left"));
      }
      else if (button.hasAttribute("data-practice-restart")) {
        startCampaign({ ...(lastCampaignOpts || {}), keepFoeId: match.right.id });
      }
    });

    if (!keyBound) {
      window.addEventListener("keydown", onKeyDown);
      keyBound = true;
    }
  }

  function onLeave() {
    if (window.GameBattleModes) window.GameBattleModes.onLeave();
    stopLoop();
    if (autoToggle) autoToggle.checked = false;
    if (match?.ended && !arenaMode) finishIfNeeded();
    match = null;
    fx()?.clear();
  }

  function onEnter(opts = {}) {
    init();
    onLeave();
    arenaMode = !!opts.arenaMode;
    missionContext = opts.missionContext || null;
    mode = arenaMode ? "free" : opts.mode || ((missionContext || opts.encounter) ? "campaign" : "free");
    document.getElementById("gameRoot").classList.toggle("is-arena", arenaMode);
    root.querySelector(".battle-selectors").hidden = !arenaMode;
    root.querySelector(".quick-bar").hidden = arenaMode;
    root.querySelector("[data-retreat]").hidden = arenaMode || mode === "free";
    root.querySelector("[data-practice-restart]").hidden = arenaMode || mode !== "free";
    if (!fxMounted) {
      fx()?.mount(root.querySelector("#battleFxLayer"), root.querySelector("#battleFloatLayer"));
      fxMounted = true;
    }
    if (arenaMode) {
      arenaChars = new Map((window.WIKI_DATA?.characters || []).map(ch => [ch.id, ch]));
      realmSelect.value = String(engine().realmIndexOf(Number(opts.realmIdx ?? 2)));
      fieldSelect.value = opts.fieldId || "xijiange";
      if (!fieldSelect.value) fieldSelect.value = "xijiange";
      updateArenaPool(opts.leftId || "", opts.rightId || "");
      setupArena(false);
      realmSelect.focus();
    } else if (canResume(opts.resume)) {
      ({ match, mode, missionContext, lastCampaignOpts, sparIntensity } = opts.resume);
      settled = match.ended;
      lastLog = [];
      interruptUntil.left = 0;
      interruptUntil.right = 0;
      const field = match.field;
      if (field?.img) root.querySelector(".battle-background").src = field.img;
      stage.querySelector("[data-field-name]").textContent = field?.name || "演武场";
      stage.querySelector("[data-field-bonus]").textContent = field?.note || "";
      root.querySelector("[data-practice-restart]").hidden = mode !== "free";
      render({ reset: true });
      if (match.ended) window.GameAudio.playWorld();
      else {
        window.GameAudio.playBgm("bgm_battle_normal");
        startLoop();
      }
    } else startCampaign(opts);
    fx()?.resize();
    if (window.GameBattleModes) {
      window.GameBattleModes.afterEnter({ bridge: window.GameBattle && window.GameBattle.modeBridge, arena: arenaMode, resumed: canResume(opts.resume), doudizhuState: opts.resume?.doudizhu || null });
    }
  }

  // 战斗方式桥：外部模式（如斗地主）读写同一场 match，并走同一个结算出口
  function setRatio(f, ratio) {
    const r = Math.max(0, Math.min(1, Number(ratio)));
    f.outerDamage = Math.round(f.maxOuter * (1 - r));
    f.innerDamage = Math.round(f.maxInner * (1 - r));
  }
  const modeBridge = {
    root: () => root,
    getMatch: () => match,
    getMode: () => mode,
    getMissionContext: () => missionContext,
    pauseTaiwu() { stopLoop(); if (match) match.paused = true; },
    applyDamage(res) {
      if (!match || arenaMode) return;
      if (res.playerHpRatio != null) setRatio(match.left, res.playerHpRatio);
      if (res.enemyHpRatio != null) setRatio(match.right, res.enemyHpRatio);
      syncBattleState();
    },
    settleExternal(res) {
      if (!match || arenaMode || !res) return;
      modeBridge.applyDamage(res);
      match.ended = true;
      match.winner = res.retreat ? "right" : res.winner === "right" ? "right" : "left";
      match.endReason = res.retreat ? "retreat" : "defeat";
      match._viaDoudizhu = true;
      match.paused = true;
      settled = false;
      finishIfNeeded();
    }
  };

  function captureSave() {
    if (!match || arenaMode) return null;
    // The duel needs only these character fields after its fighters have been built.
    const toSavedFighter = fighter => {
      const { id, name, portrait, faction, realm, aliases, bio } = fighter.char || {};
      return { ...fighter, char: { id, name, portrait, faction, realm, aliases, bio: bio?.slice(0, 80) } };
    };
    const doudizhu = window.GameDoudizhu?.captureState ? window.GameDoudizhu.captureState() : null;
    return { match: { ...match, left: toSavedFighter(match.left), right: toSavedFighter(match.right) },
      mode, missionContext, lastCampaignOpts, sparIntensity, doudizhu };
  }

  function canResume(saved) {
    return ["free", "campaign"].includes(saved?.mode) &&
      Array.isArray(saved.match?.log) &&
      (saved.match.winner == null || ["left", "right", "draw"].includes(saved.match.winner)) &&
      sides.every(side => saved.match[side]?.weapons?.length === 3 && saved.match[side]?.techniques &&
        saved.match[side]?.parts && saved.match[side]?.wounds);
  }

  function setFighters(leftId, rightId) {
    if (arenaMode) {
      updateArenaPool(leftId, rightId);
      setupArena(false);
    } else startCampaign({ leftId, rightId, realmIdx: match?.left.realmIdx });
  }

  function openArena() {
    window.GameRouter.go("battle", { arenaMode: true });
  }

  window.GameBattle = { modeBridge, captureSave, canResume, init, onEnter, onLeave, render, setFighters, openArena, getActiveMatch: () => match };
})();
