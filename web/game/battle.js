(function () {
  "use strict";

  const standingNodes = [[51, 22], [49, 46], [49, 69], [78, 54], [72, 108]];
  const defeatedNodes = [[67, 44], [51, 65], [51, 86], [79, 64], [30, 108]];
  const CAMP_THEME = {
    "玉虚主角团": { accent: "#f0c869", robe: "#243044" },
    "佛门圣地": { accent: "#e8a24a", robe: "#7a441e" },
    "道门昆仑": { accent: "#78c2f0", robe: "#2c4c63" },
    "大晋大周": { accent: "#e07764", robe: "#6b2620" },
    "世家江湖": { accent: "#6bc2a3", robe: "#255246" },
    "魔门九幽": { accent: "#c76b94", robe: "#401d35" },
    "太古彼岸": { accent: "#bca6f7", robe: "#372c5e" },
    "诸天小世界": { accent: "#92c972", robe: "#344f25" },
  };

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
    return `<svg viewBox="0 0 128 124" aria-hidden="true" class="battle-puppet-svg">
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
    return `<svg viewBox="0 0 128 124" aria-hidden="true" class="battle-puppet-svg is-defeated-svg">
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


  const sides = ["left", "right"];
  const bars = [
    ["outer", "外伤", "hp"],
    ["inner", "内伤", "qi"],
    ["guard", "护体", "guard"],
    ["breath", "提气", "qi"],
    ["posture", "架势", "stance"]
  ];
  const skillSlots = [
    ["cuipo1", "battle", "催破一"],
    ["cuipo2", "spark", "催破二"],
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
        <img class="fighter-portrait" alt="">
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
            `<button type="button" class="part-node" data-part="${id}">${name}</button>`).join("")}</div>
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
    if (img.getAttribute("src") !== src) img.src = src;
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
    if (reset || view.ko !== ko) {
      const draw = ko ? getDefeatedPuppetSvg : getArticulatedPuppetSvg;
      view.art.innerHTML = draw(f.char, f.wk, f.side === "left" ? "#e87862" : "#6fc0e8");
      view.ko = ko;
    }
    view.motion.classList.toggle("is-guarding", f.guardBuffMs > 0);
    view.motion.classList.toggle("is-recovering", Boolean(f.casting && f.casting.kind === "tiaoxi"));
    view.motion.classList.toggle("is-casting", Boolean(f.casting));
    view.motion.classList.toggle("is-interrupted", wasInterrupted);

    view.nodes.forEach((node, i) => {
      const { id, name } = engine().PARTS[i];
      const w = f.wounds[id];
      const injury = f.parts[id] || 0;
      const [x, y] = (ko ? defeatedNodes : standingNodes)[i];
      node.style.left = 100 * x / 128 + "%";
      node.style.top = 100 * y / 124 + "%";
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
          icon(skillSlots.find(s => s[0] === slot)?.[1] || "battle") + window.GameHUD.escapeHtml(skill.name) + badge;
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
        btn.querySelector("strong").innerHTML = item ? (item.name + window.GameItems.originalBadge(item)) : "空快捷栏";
        btn.querySelector("small").textContent = !item ? "未装配"
          : !okPill ? "非恢复药"
          : left.pillCdMs > 0 ? `余 ${qty} · 化药 ${(left.pillCdMs / 1000).toFixed(1)}s`
          : `余 ${qty} · 即服`;
        btn.disabled = controlsLocked || !okPill || qty <= 0 || left.pillCdMs > 0;
      });
      root.querySelector("[data-retreat]").disabled = ended;
    }

    startButton.textContent = arenaStarted ? "重开" : "开战";
    renderLog();
  }

  function dispatchEvents(events) {
    if (!events || !events.length) return;
    const scenery = stage.querySelector(".battle-scenery");
    for (const ev of events) {
      const from = views[ev.actorSide];
      const to = views[ev.targetSide];
      if (ev.type === "strike") {
        if (from) {
          from.motion.classList.remove("is-striking");
          void from.motion.offsetWidth;
          from.motion.classList.add("is-striking");
        }
        const fxKind = ev.skillName ? (ev.innerDmg > ev.outerDmg ? "buddha_light" : "blade_qi") : "slash";
        const text = ev.evaded ? "化解" : `-${Math.round(ev.damage || 0)}`;
        fx()?.play(fxKind, {
          ...ev, side: ev.actorSide, text,
          kindLabel: ev.evaded ? "miss" : (ev.innerDmg > ev.outerDmg ? "inner" : "outer"),
          critical: Boolean(ev.critical),
          fromEl: from?.motion, toEl: to?.motion, targetEl: to?.motion,
          partEl: ev.partId ? to?.position.querySelector(`[data-part="${ev.partId}"]`) : null,
          stageEl: scenery
        });
      } else if (ev.type === "interrupt") {
        if (ev.targetSide) interruptUntil[ev.targetSide] = performance.now() + 750;
        fx()?.play("interrupt", {
          ...ev, side: ev.actorSide, text: "破招打断！",
          targetEl: to?.motion, stageEl: scenery
        });
      } else if (ev.type === "rebound") {
        fx()?.play("rebound", {
          ...ev, side: ev.actorSide, text: `反震 -${Math.round(ev.damage || 0)}`,
          targetEl: to?.motion, stageEl: scenery
        });
      } else if (ev.type === "seal") {
        fx()?.play("hit", {
          ...ev, side: ev.actorSide, text: "封穴！", kindLabel: "seal",
          targetEl: to?.motion, stageEl: scenery
        });
      } else if (ev.type === "pill" || (ev.type === "buff" && ev.slot === "tiaoxi")) {
        fx()?.play("heal", {
          ...ev, side: ev.actorSide, text: ev.itemName ? `服${ev.itemName}` : "调息回元",
          kindLabel: "heal", targetEl: from?.motion, stageEl: scenery
        });
      } else if (ev.type === "buff") {
        fx()?.play(ev.slot === "qingling" ? "ink_dash" : "guard", {
          ...ev, side: ev.actorSide, text: ev.skillName || "运功成势",
          targetEl: from?.motion, stageEl: scenery
        });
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
    if (arenaMode || mode === "free" || !match) return;
    const left = engine().publicFighter(match.left);
    // Campaign saves store parts in legacy 0..3 scale
    const legacyParts = {};
    for (const { id } of engine().PARTS) {
      legacyParts[id] = Math.round(((left.parts[id] || 0) / 100) * 3 * 10) / 10;
    }
    state().set({ outerHp: left.outer, innerHp: left.inner, parts: legacyParts });
  }

  function campaignField(poiId) {
    const poi = window.WORLD_DATA?.pois?.find(p => p.id === poiId);
    const key = [poiId, poi?.region_id, poi?.category].join(" ");
    const places = [
      ["shaolin", /shaolin|jingangsi|lankesi|lingshan/],
      ["xijiange", /xijiange|huanzhou/], ["guangling", /guangling|jiangdong/],
      ["hanhai", /hanhai|xiyu|xirong/], ["biyou", /biyou|donghai/], ["kunlun", /kunlun|yuxu/],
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
      paused: Boolean(extra.paused),
      aiLeft: Boolean(extra.aiLeft),
      aiRight: extra.aiRight !== false
    });
    const bg = stage.querySelector(".battle-background");
    if (field?.img) bg.src = field.img;
    stage.querySelector("[data-field-name]").textContent = field?.name || "演武场";
    stage.querySelector("[data-field-bonus]").textContent = field?.note || "";
    syncBattleState();
    render({ reset: true });
    if (!extra.paused && (!arenaMode || arenaStarted)) {
      window.GameAudio.playBgm("bgm_battle_normal");
      startLoop();
    } else if (arenaMode) window.GameAudio.playWorld();
  }

  function startCampaign(opts = {}) {
    const s = state().get();
    const realmIdx = opts.realmIdx != null ? Number(opts.realmIdx) :
      engine().realmIndexOf(opts.realmKey || s.realm);
    const leftId = opts.leftId || (mode === "free" ? s.battle?.leftId : null) || s.protagonistId;
    const rightId = opts.rightId || s.battle?.rightId || s.partyIds[1] || leftId;
    const left = leftId === s.protagonistId ? engine().cfgFromGameState("left") : { id: leftId };
    if (mode === "free") Object.assign(left, { outer: 100, inner: 100, parts: undefined });
    const field = campaignField(opts.poiId || s.currentPoiId);
    setMatch(Object.assign(left, { realmIdx }), { id: rightId, realmIdx, boss: !!opts.boss, name: opts.foeName }, field);
  }

  function grantVictoryLoot() {
    const merit = missionContext && missionContext.type === "quest_boss" ? 80 : 36;
    const silver = missionContext && missionContext.type === "quest_boss" ? 24 : 10;
    state().addMerit(merit, "战斗胜利");
    state().addSilver(silver, "战斗缴获");
    const lootId = Math.random() < 0.5 ? "medicine:普通疗伤丹药" : "food:军中干粮";
    state().addItem(lootId, 1);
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
    if (match.winner === "left") {
      if (mode === "free") {
        if (missionContext?.type === "sect_spar") {
          state().set({ sectContrib: state().get().sectContrib + 10 });
          toast("切磋得胜 · 门派贡献 +10");
        } else toast("演武得胜，点到为止");
        return;
      }
      const loot = grantVictoryLoot();
      const quest = state().get().activeQuest;
      const bossWin = missionContext && missionContext.type === "quest_boss" && quest &&
        (!missionContext.questId || missionContext.questId === quest.id);
      if (bossWin) {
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
        <div class="battle-scenery" aria-hidden="true">
          <img class="battle-background" alt="">
          <div class="battle-veil"></div>
          <div class="battle-ground"></div>
        </div>
        <header class="battle-stage-head">
          <h2 data-field-name></h2>
          <span class="field-bonus">${icon("spark")} <span data-field-bonus></span></span>
          <div class="battle-timeline" aria-label="实时时间轴控制">
            <button type="button" class="timeline-btn" data-pause-toggle title="空格键切换暂停">${icon("pause")} 暂停</button>
            <div class="speed-group" role="group" aria-label="倍速">
              <button type="button" class="speed-btn" data-speed="1" aria-pressed="true">1x</button>
              <button type="button" class="speed-btn" data-speed="1.5" aria-pressed="false">1.5x</button>
              <button type="button" class="speed-btn" data-speed="2" aria-pressed="false">2x</button>
            </div>
            <span class="battle-timer" data-battle-time>00:00.0</span>
          </div>
          <span data-round></span>
        </header>
        <div class="battle-hud-row">${fighterCard("left")}${fighterCard("right")}</div>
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
            <button class="btn-ink" type="button" data-retreat>撤退</button>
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
      else if (button.hasAttribute("data-retreat")) handlePlayerResult(engine().retreat(match, "left"));
      else if (button.hasAttribute("data-practice-restart")) {
        startCampaign({ leftId: match.left.id, rightId: match.right.id, realmIdx: match.left.realmIdx });
      }
    });

    if (!keyBound) {
      window.addEventListener("keydown", onKeyDown);
      keyBound = true;
    }
  }

  function onLeave() {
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
    } else startCampaign(opts);
    fx()?.resize();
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

  window.GameBattle = { init, onEnter, onLeave, render, setFighters, openArena };
})();
