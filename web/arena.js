/* 《一世之尊》人榜对决 · 赛博斗蛐蛐（太吾绘卷式对战模拟）
 * - 复用 WIKI_DATA.characters（272 位原著人物）与 CODEX_DATA.arsenal（神兵/绝学）
 * - 每位角色配备独立 Song-ink SVG 头像立绘置于血条两侧（核心角色专属纹饰 + 阵营/兵刃风格）
 * - 复用动画剪影模型：9 丈身法距离标尺、招式突进、受击震屏、飘字、真元绝学与战报 PNG 导出
 */
(function () {
  "use strict";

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

  const BATTLEFIELDS = [
    { id: "shaolin", name: "莲台山 · 少林广场", bg: "linear-gradient(180deg, #2a2117 0%, #3d2f1e 62%, #1d150e 100%)", bonus: "佛门圣地" },
    { id: "yuxu", name: "昆仑 · 玉虚云海", bg: "linear-gradient(180deg, #1b2838 0%, #2a3d52 60%, #141c26 100%)", bonus: "道门昆仑" },
    { id: "haiyan", name: "东海 · 海眼惊涛", bg: "linear-gradient(180deg, #132533 0%, #1b3b4d 62%, #0c1821 100%)", bonus: "世家江湖" },
    { id: "guangling", name: "江东 · 广陵江畔", bg: "linear-gradient(180deg, #1f2e2b 0%, #2e453f 62%, #141d1a 100%)", bonus: "玉虚主角团" },
    { id: "huangquan", name: "九幽 · 黄泉古岸", bg: "linear-gradient(180deg, #291822 0%, #3d2228 62%, #140c0f 100%)", bonus: "魔门九幽" },
  ];

  const PRESETS = [
    { label: "孟奇 vs 江芷微", a: "孟奇", b: "江芷微", mode: "fair", field: "shaolin" },
    { label: "孟奇 vs 顾小桑", a: "孟奇", b: "顾小桑", mode: "fair", field: "guangling" },
    { label: "高览 vs 韩广", a: "高览", b: "韩广", mode: "peak", field: "huangquan" },
    { label: "元始天尊 vs 魔佛", a: "元始天尊", b: "魔佛", mode: "peak", field: "yuxu" },
    { label: "齐正言 vs 阮玉书", a: "齐正言", b: "阮玉书", mode: "fair", field: "haiyan" },
    { label: "张远山 vs 赵恒", a: "张远山", b: "赵恒", mode: "fair", field: "shaolin" },
  ];

  const WEAPON_ARCHETYPES = {
    blade: { label: "刀法", rangeMin: 1.5, rangeMax: 3.5, atkBonus: 14, moves: ["横斩千秋", "紫电劈空", "惊涛断流", "回身藏锋"] },
    sword: { label: "剑法", rangeMin: 2.0, rangeMax: 4.5, atkBonus: 11, moves: ["青锋直刺", "云烟掠影", "太虚斩虹", "回风落雁"] },
    qin: { label: "琴音", rangeMin: 4.5, rangeMax: 7.5, atkBonus: 9, moves: ["松风破晓", "广陵散音", "寒鸦惊弦", "太古遗响"] },
    staff: { label: "棍拳", rangeMin: 1.0, rangeMax: 2.8, atkBonus: 12, moves: ["大金刚印", "罗汉伏魔", "枯荣一掌", "镇海横扫"] },
    palm: { label: "神通", rangeMin: 3.0, rangeMax: 6.0, atkBonus: 13, moves: ["无相法印", "因果一指", "混沌覆手", "万象归流"] },
  };

  const REALM_POWER = {
    "道果": 100, "彼岸": 95, "人皇": 90, "造化": 84, "传说": 74, "法身": 62, "外景": 48, "开窍": 36, "蓄气": 26,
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
    if (/少林|玄苦|玄悲|金刚|僧|佛|棍|禅|杖/.test(txt) && !/魔佛/.test(ch.name)) return "staff";
    return "palm";
  }

  function inferRealmScore(ch) {
    const r = String(ch.realm || "");
    for (const [k, v] of Object.entries(REALM_POWER)) {
      if (r.includes(k)) return v;
    }
    if (ch.tier === "core") return 82;
    if (ch.tier === "major") return 66;
    if (ch.tier === "supporting") return 48;
    return 38;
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
    if (wk === "blade") {
      weaponDeco = `<path d="M 18 82 L 76 16 L 82 22 L 24 88 Z" fill="#c9d3dc" fill-opacity="0.7" stroke="${accent}" stroke-width="1"/>`;
    } else if (wk === "sword") {
      weaponDeco = `<line x1="78" y1="12" x2="22" y2="86" stroke="#d8ecff" stroke-width="3" stroke-linecap="round"/><line x1="58" y1="54" x2="72" y2="66" stroke="${accent}" stroke-width="3"/>`;
    } else if (wk === "qin") {
      weaponDeco = `<ellipse cx="50" cy="76" rx="34" ry="8" fill="#5e3a20" stroke="${accent}" stroke-width="1.2"/><line x1="22" y1="74" x2="78" y2="74" stroke="#f5e3b5" stroke-width="1"/>`;
    } else if (wk === "staff") {
      weaponDeco = `<circle cx="50" cy="40" r="30" fill="none" stroke="${accent}" stroke-width="1.4" stroke-dasharray="4,3" opacity="0.75"/>`;
    } else {
      weaponDeco = `<circle cx="50" cy="42" r="28" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.6"/><circle cx="50" cy="42" r="22" fill="none" stroke="${accent}" stroke-width="0.8" opacity="0.45"/>`;
    }

    const crownSvg = hasCrown
      ? `<path d="M 35 28 L 41 18 L 50 24 L 59 18 L 65 28 Z" fill="${accent}" stroke="#fff1cc" stroke-width="0.8"/>`
      : (isFemale ? `<path d="M 32 34 Q 50 14 68 34 L 72 68 Q 66 52 50 52 Q 34 52 28 68 Z" fill="${hairColor}"/>` : "");

    const topHair = isMonk
      ? `<circle cx="50" cy="36" r="15" fill="#d9ba93"/>`
      : `<path d="M 34 38 Q 34 18 50 18 Q 66 18 66 38 Q 60 28 50 28 Q 40 28 34 38 Z" fill="${hairColor}"/>
         ${!isFemale ? `<ellipse cx="50" cy="18" rx="7" ry="5" fill="${hairColor}"/>` : ""}`;

    return `<svg viewBox="0 0 100 100" class="ar-portrait-svg${flip ? " is-flip" : ""}" aria-label="${esc(ch.name)}">
      <defs>
        <radialGradient id="${gid}" cx="50%" cy="38%" r="65%">
          <stop offset="0%" stop-color="${theme.bg1}"/>
          <stop offset="100%" stop-color="${theme.bg2}"/>
        </radialGradient>
      </defs>
      <rect width="100" height="100" rx="8" fill="url(#${gid})"/>
      <circle cx="50" cy="44" r="34" fill="${theme.aura}" opacity="0.45"/>
      ${weaponDeco}
      <path d="M 16 100 Q 22 66 50 62 Q 78 66 84 100 Z" fill="${robeColor}" stroke="${accent}" stroke-width="1.2"/>
      <path d="M 38 64 L 50 84 L 62 64" fill="none" stroke="${accent}" stroke-width="2" opacity="0.85"/>
      <rect x="44" y="50" width="12" height="14" rx="4" fill="#d8b594"/>
      <circle cx="50" cy="40" r="15" fill="#e5c7a6"/>
      ${topHair}
      ${crownSvg}
      <circle cx="44" cy="41" r="1.6" fill="#231a14"/>
      <circle cx="56" cy="41" r="1.6" fill="#231a14"/>
      <path d="M 46 48 Q 50 51 54 48" fill="none" stroke="#8c5a44" stroke-width="1.2" stroke-linecap="round"/>
      <rect x="6" y="6" width="20" height="20" rx="3" fill="#8f2319" stroke="${accent}" stroke-width="1"/>
      <text x="16" y="20" text-anchor="middle" fill="#fff4d6" font-size="11" font-weight="800" font-family="serif">${esc(glyph)}</text>
    </svg>`;
  }

  function getFighterSilhouetteSvg(wk, color) {
    const wep = wk === "blade"
      ? `<path d="M 36 42 L 74 22 L 78 27 L 40 48 Z" fill="#e4edf5" stroke="${color}" stroke-width="1.2"/>`
      : wk === "sword"
        ? `<line x1="36" y1="44" x2="82" y2="28" stroke="#e4f4ff" stroke-width="3" stroke-linecap="round"/><line x1="42" y1="38" x2="46" y2="48" stroke="${color}" stroke-width="2.5"/>`
        : wk === "qin"
          ? `<rect x="30" y="42" width="38" height="7" rx="3" fill="#704422" stroke="${color}" stroke-width="1"/>`
          : wk === "staff"
            ? `<line x1="28" y1="18" x2="72" y2="76" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/>`
            : `<circle cx="62" cy="40" r="12" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="3,2"/>`;
    return `<svg viewBox="0 0 90 96" class="ar-sil-svg">
      <circle cx="32" cy="18" r="10" fill="#1b140f" stroke="${color}" stroke-width="1.8"/>
      <path d="M 20 30 Q 32 26 42 32 L 50 74 L 16 74 Z" fill="#1b140f" stroke="${color}" stroke-width="1.8"/>
      <path d="M 24 74 L 18 92 M 40 74 L 48 92" stroke="${color}" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M 34 36 L 52 44" stroke="${color}" stroke-width="4" stroke-linecap="round"/>
      ${wep}
    </svg>`;
  }

  function buildFighter(ch, side, mode, weaponName) {
    const wk = inferWeaponKind(ch);
    const arch = WEAPON_ARCHETYPES[wk];
    const peak = inferRealmScore(ch);
    const power = mode === "fair" ? 60 + Math.round((peak - 60) * 0.14) : peak;
    const weaponBoost = weaponName ? 12 : 0;
    const maxHp = Math.round(900 + power * 18);
    const atk = Math.round(64 + power * 1.45 + arch.atkBonus + weaponBoost);
    const def = Math.round(18 + power * 0.42);
    const spd = Math.round(45 + power * 0.55 + (wk === "sword" || wk === "qin" ? 8 : 0));
    const crit = Math.min(0.38, 0.10 + (ch.tier === "core" ? 0.08 : 0) + (wk === "blade" ? 0.05 : 0));
    const sigs = (ch.signatures && ch.signatures.length) ? ch.signatures.slice(0, 3) : arch.moves.slice(0, 2);
    return {
      side,
      char: ch,
      name: ch.name,
      camp: ch.camp || "世家江湖",
      wk,
      arch,
      weaponName: weaponName || arch.label,
      power,
      maxHp,
      hp: maxHp,
      qi: 20,
      posture: 100,
      atk,
      def,
      spd,
      crit,
      sigs,
      pos: side === "a" ? 2.5 : 7.5,
      buffs: [],
      dmgDealt: 0,
      hitsLanded: 0,
      crits: 0,
      ults: 0,
    };
  }

  window.YSZZ_ARENA = {
    render(container, opts = {}) {
      const WIKI = window.WIKI_DATA;
      const CODEX = window.CODEX_DATA || { arsenal: { weapons: [], manuals: [] } };
      if (!container || !WIKI || !WIKI.characters) return;
      const chars = WIKI.characters;
      const charByName = new Map(chars.map((c) => [c.name, c]));
      const weapons = (CODEX.arsenal && CODEX.arsenal.weapons) || [];

      let nameA = (opts.a && charByName.has(opts.a)) ? opts.a : "孟奇";
      let nameB = (opts.b && charByName.has(opts.b)) ? opts.b : "江芷微";
      if (!charByName.has(nameA)) nameA = chars[0].name;
      if (!charByName.has(nameB)) nameB = chars[1].name;
      let mode = opts.mode === "peak" ? "peak" : "fair";
      let fieldId = BATTLEFIELDS.some((f) => f.id === opts.field) ? opts.field : "shaolin";
      let wepA = "", wepB = "";
      let speed = 1; // 1 | 2 | 4
      let timer = null;
      let running = false;
      let finished = false;
      let turn = 0;
      let stateA = null, stateB = null;
      let logs = [];
      let bannerText = "";

      function stopLoop() {
        if (timer) { clearInterval(timer); timer = null; }
        running = false;
      }

      function initMatch() {
        stopLoop();
        finished = false;
        turn = 0;
        bannerText = "";
        const ca = charByName.get(nameA) || chars[0];
        const cb = charByName.get(nameB) || chars[1];
        stateA = buildFighter(ca, "a", mode, wepA);
        stateB = buildFighter(cb, "b", mode, wepB);
        const bf = BATTLEFIELDS.find((f) => f.id === fieldId);
        if (bf && stateA.camp === bf.bonus) stateA.atk = Math.round(stateA.atk * 1.06);
        if (bf && stateB.camp === bf.bonus) stateB.atk = Math.round(stateB.atk * 1.06);
        logs = [`<div class="ar-log-sys">⚔ 「${esc(stateA.name)}」与「${esc(stateB.name)}」立定于${esc(bf ? bf.name : "演武场")}，身距 ${(stateB.pos - stateA.pos).toFixed(1)} 丈。</div>`];
      }

      function appendLog(html) {
        logs.unshift(html);
        if (logs.length > 48) logs.pop();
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
        setTimeout(() => el.remove(), 950);
      }

      function pulseFighter(side, cls) {
        const el = container.querySelector(side === "a" ? "#arFighterA" : "#arFighterB");
        if (!el) return;
        el.classList.remove(cls);
        void el.offsetWidth;
        el.classList.add(cls);
        setTimeout(() => el.classList.remove(cls), 380);
      }

      function updateHudDom() {
        const setBar = (id, pct) => {
          const el = container.querySelector(id);
          if (el) el.style.width = `${Math.max(0, Math.min(100, pct))}%`;
        };
        const setTxt = (id, txt) => {
          const el = container.querySelector(id);
          if (el) el.textContent = txt;
        };
        setBar("#arHpA", (stateA.hp / stateA.maxHp) * 100);
        setBar("#arQiA", stateA.qi);
        setBar("#arPoA", stateA.posture);
        setTxt("#arHpTxtA", `${stateA.hp}/${stateA.maxHp}`);
        setTxt("#arQiTxtA", `${stateA.qi}/100`);
        setTxt("#arPoTxtA", `${stateA.posture}`);

        setBar("#arHpB", (stateB.hp / stateB.maxHp) * 100);
        setBar("#arQiB", stateB.qi);
        setBar("#arPoB", stateB.posture);
        setTxt("#arHpTxtB", `${stateB.hp}/${stateB.maxHp}`);
        setTxt("#arQiTxtB", `${stateB.qi}/100`);
        setTxt("#arPoTxtB", `${stateB.posture}`);

        const fa = container.querySelector("#arFighterA");
        const fb = container.querySelector("#arFighterB");
        if (fa) fa.style.left = `${(stateA.pos / 10) * 100}%`;
        if (fb) fb.style.left = `${(stateB.pos / 10) * 100}%`;
        const dist = Math.max(1.0, stateB.pos - stateA.pos);
        setTxt("#arDistVal", `身距 ${dist.toFixed(1)} 丈 · 第 ${turn} 回合`);
        const pin = container.querySelector("#arDistSpan");
        if (pin) {
          pin.style.left = `${(stateA.pos / 10) * 100}%`;
          pin.style.width = `${((stateB.pos - stateA.pos) / 10) * 100}%`;
        }
        const bA = container.querySelector("#arBuffA");
        const bB = container.querySelector("#arBuffB");
        if (bA) bA.innerHTML = stateA.buffs.map((b) => `<span class="ar-tag">${esc(b)}</span>`).join("");
        if (bB) bB.innerHTML = stateB.buffs.map((b) => `<span class="ar-tag">${esc(b)}</span>`).join("");
      }

      function showCallout(text) {
        bannerText = text;
        const el = container.querySelector("#arCallout");
        if (!el) return;
        el.textContent = text;
        el.classList.remove("hidden");
        setTimeout(() => { if (el.textContent === text) el.classList.add("hidden"); }, 1100);
      }

      function stepTurn() {
        if (finished) return;
        turn += 1;
        const aActs = (turn % 2 === 1) ? (stateA.spd + Math.random() * 14 >= stateB.spd + Math.random() * 10) : (Math.random() < 0.45);
        const atk = aActs ? stateA : stateB;
        const def = aActs ? stateB : stateA;
        const sideCls = atk.side === "a" ? "side-a" : "side-b";
        const dist = Math.max(1.0, stateB.pos - stateA.pos);
        const ideal = (atk.arch.rangeMin + atk.arch.rangeMax) / 2;

        // Movement adjustment along 9-step Taiwu ruler
        if (dist > atk.arch.rangeMax) {
          const move = Math.min(1.3, dist - ideal);
          if (atk.side === "a") stateA.pos = Math.min(stateB.pos - 1.0, stateA.pos + move);
          else stateB.pos = Math.max(stateA.pos + 1.0, stateB.pos - move);
        } else if (dist < atk.arch.rangeMin) {
          const move = Math.min(1.0, ideal - dist);
          if (atk.side === "a") stateA.pos = Math.max(0.8, stateA.pos - move);
          else stateB.pos = Math.min(9.2, stateB.pos + move);
        }

        const newDist = Math.max(1.0, stateB.pos - stateA.pos);
        const inRange = newDist >= atk.arch.rangeMin - 0.8 && newDist <= atk.arch.rangeMax + 0.9;
        const useUlt = atk.qi >= 100 && inRange;

        if (!inRange) {
          atk.qi = Math.min(100, atk.qi + 16);
          atk.posture = Math.min(100, atk.posture + 12);
          atk.buffs = ["蓄势"];
          appendLog(`<div class="ar-log-row ${sideCls}"><strong>${esc(atk.name)}</strong> 施展轻功提纵，调距至 ${newDist.toFixed(1)} 丈并聚起真元。</div>`);
          spawnFloat(atk.side, "提纵蓄势", "f-buff");
          updateHudDom();
          return;
        }

        const moveName = useUlt
          ? atk.sigs[Math.floor(Math.random() * atk.sigs.length)]
          : atk.arch.moves[Math.floor(Math.random() * atk.arch.moves.length)];

        // Parry / Dodge chance based on posture
        if (!useUlt && Math.random() < (def.posture > 60 ? 0.19 : 0.08)) {
          def.posture = Math.max(0, def.posture - 16);
          def.qi = Math.min(100, def.qi + 10);
          atk.qi = Math.min(100, atk.qi + 14);
          def.buffs = ["化劲"];
          pulseFighter(atk.side, atk.side === "a" ? "anim-lunge-a" : "anim-lunge-b");
          spawnFloat(def.side, "化劲卸力", "f-parry");
          appendLog(`<div class="ar-log-row ${sideCls}"><strong>${esc(atk.name)}</strong> 催动「${esc(moveName)}」，却被 <strong>${esc(def.name)}</strong> 拆招化劲。</div>`);
          updateHudDom();
          return;
        }

        const isCrit = Math.random() < atk.crit + (useUlt ? 0.18 : 0);
        const raw = (atk.atk * (useUlt ? 1.95 : 1.0) - def.def * 0.65) * (0.88 + Math.random() * 0.24);
        const dmg = Math.max(useUlt ? 180 : 52, Math.round(raw * (isCrit ? 1.48 : 1.0)));

        def.hp = Math.max(0, def.hp - dmg);
        def.posture = Math.max(0, def.posture - (useUlt ? 28 : 14));
        def.qi = Math.min(100, def.qi + (useUlt ? 18 : 12));
        atk.dmgDealt += dmg;
        atk.hitsLanded += 1;
        if (isCrit) atk.crits += 1;
        if (useUlt) {
          atk.ults += 1;
          atk.qi = 12;
          atk.buffs = ["破招"];
          def.buffs = ["震慑"];
          showCallout(`✦ ${atk.name} · 【${moveName}】！`);
        } else {
          atk.qi = Math.min(100, atk.qi + 22);
          atk.buffs = isCrit ? ["破绽"] : [];
          def.buffs = def.posture <= 25 ? ["架势崩溃"] : [];
        }

        pulseFighter(atk.side, atk.side === "a" ? "anim-lunge-a" : "anim-lunge-b");
        pulseFighter(def.side, "anim-hit");
        spawnFloat(def.side, `${useUlt ? "绝学 " : ""}-${dmg}${isCrit ? " 暴!" : ""}`, useUlt ? "f-ult" : (isCrit ? "f-crit" : "f-dmg"));
        appendLog(`<div class="ar-log-row ${sideCls}${useUlt ? " is-ult" : ""}"><strong>${esc(atk.name)}</strong> ${useUlt ? "怒喝催动绝学" : "使出"}「${esc(moveName)}」，造成 <b>${dmg}</b> 点伤害${isCrit ? "（暴击）" : ""}。</div>`);
        updateHudDom();

        if (def.hp <= 0 || turn >= 60) {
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
                <h3>${esc(winner.name)} 击败 ${esc(loser.name)}</h3>
                <p>历时 ${turn} 回合 ｜ 造成 ${winner.dmgDealt} 伤害 ｜ 绝学 ${winner.ults} 次 ｜ 暴击 ${winner.crits} 次（娱乐推演，非原著定论）</p>
              </div>
              <div class="ar-vic-actions">
                <button id="arBtnExport" class="ar-btn gold" type="button">导出战报 PNG</button>
                <button id="arBtnShare" class="ar-btn" type="button">复制对决深链</button>
              </div>`;
            const ex = vBox.querySelector("#arBtnExport");
            if (ex) ex.onclick = () => exportReportPng(winner, loser);
            const sh = vBox.querySelector("#arBtnShare");
            if (sh) sh.onclick = () => {
              const url = `${location.origin}${location.pathname}#/arena?a=${encodeURIComponent(nameA)}&b=${encodeURIComponent(nameB)}&mode=${mode}`;
              navigator.clipboard?.writeText(url).catch(() => {});
              sh.textContent = "已复制!";
              setTimeout(() => { sh.textContent = "复制对决深链"; }, 1400);
            };
          }
          const startBtn = container.querySelector("#arBtnStart");
          if (startBtn) startBtn.textContent = "↻ 重新开战";
          appendLog(`<div class="ar-log-sys">🏆 战罢！<strong>${esc(winner.name)}</strong> 略胜一筹，共历 ${turn} 回合。</div>`);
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
        const ms = speed === 4 ? 220 : (speed === 2 ? 440 : 860);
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
        ctx.fillText("《一世之尊》人榜对决 · 演武战报", 480, 92);
        ctx.fillStyle = "#c8b694"; ctx.font = "18px 'Songti SC', serif";
        ctx.fillText(`规则：${mode === "fair" ? "同境公平" : "原著巅峰"}  ｜  历时 ${turn} 回合`, 480, 130);
        ctx.fillStyle = "#f0c869"; ctx.font = "bold 46px 'Songti SC', serif";
        ctx.fillText(`${stateA.name}   VS   ${stateB.name}`, 480, 240);
        ctx.fillStyle = "#8f2319"; ctx.fillRect(360, 276, 240, 52);
        ctx.strokeStyle = "#ffd866"; ctx.lineWidth = 2; ctx.strokeRect(360, 276, 240, 52);
        ctx.fillStyle = "#fff4d6"; ctx.font = "bold 24px 'Songti SC', serif";
        ctx.fillText(`胜者：${winner.name}`, 480, 311);
        ctx.fillStyle = "#e8d6a8"; ctx.font = "19px 'Songti SC', serif";
        ctx.fillText(`${winner.name}：输出 ${winner.dmgDealt} · 绝学 ${winner.ults} · 暴击 ${winner.crits}`, 480, 386);
        ctx.fillStyle = "#b5a383";
        ctx.fillText(`${loser.name}：输出 ${loser.dmgDealt} · 绝学 ${loser.ults} · 暴击 ${loser.crits}`, 480, 422);
        ctx.fillStyle = "#8a7554"; ctx.font = "15px serif";
        ctx.fillText("仅供书迷娱乐推演，非原著定论 · liyuk.github.io/yishizhizun-world-map", 480, 488);
        const a = document.createElement("a");
        a.download = `yszz-arena-${winner.name}.png`;
        a.href = c.toDataURL("image/png");
        a.click();
      }

      function renderAll() {
        const bf = BATTLEFIELDS.find((f) => f.id === fieldId) || BATTLEFIELDS[0];
        const charOpts = chars.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}（${esc(c.camp)}）</option>`).join("");
        const wepOpts = `<option value="">默认本门兵刃</option>` + weapons.slice(0, 36).map((w) => `<option value="${esc(w.name)}">${esc(w.name)}</option>`).join("");

        container.innerHTML = `
          <div class="codex-head" style="margin-bottom:10px;">
            <h1>人榜对决 · 赛博斗蛐蛐（太吾式演武）</h1>
            <p class="codex-sub">复用 272 位角色档案与神兵库，独立宋墨头像立绘挂于血条两侧，按 9 丈身法距离模拟出招、化劲、暴击与绝学。（仅供书迷娱乐推演，非原著定论）</p>
          </div>
          <div class="ar-setup">
            <div class="ar-pick"><span class="ar-dot red"></span><select id="arSelA" aria-label="甲方角色">${charOpts}</select></div>
            <span class="ar-vs">VS</span>
            <div class="ar-pick"><span class="ar-dot blue"></span><select id="arSelB" aria-label="乙方角色">${charOpts}</select></div>
            <select id="arMode" aria-label="战力模式">
              <option value="fair">同境公平（外景斗蛐蛐）</option>
              <option value="peak">原著巅峰实力</option>
            </select>
            <select id="arField" aria-label="战场">${BATTLEFIELDS.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join("")}</select>
            <button id="arBtnRand" class="ar-btn" type="button">🎲 随机斗蛐蛐</button>
          </div>
          <div class="ar-presets">
            ${PRESETS.map((p, i) => `<button class="ar-preset-chip" data-preset="${i}" type="button">${esc(p.label)}</button>`).join("")}
            <select id="arWepA" class="ar-mini-sel" title="甲方神兵">${wepOpts}</select>
            <select id="arWepB" class="ar-mini-sel" title="乙方神兵">${wepOpts}</select>
          </div>

          <div class="ar-stage" style="background:${bf.bg};">
            <div class="ar-hud">
              <div class="ar-fighter-hud side-a">
                <div class="ar-portrait-frame">${getCharPortraitSvg(stateA.char, false)}</div>
                <div class="ar-bars">
                  <div class="ar-f-title"><strong>${esc(stateA.name)}</strong><small>${esc(stateA.weaponName)} · ${esc(stateA.camp)}</small></div>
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
                  <div class="ar-bar hp"><i id="arHpB"></i><span>气血 <em id="arHpTxtB"></em></span></div>
                  <div class="ar-bar qi"><i id="arQiB"></i><span>真元 <em id="arQiTxtB"></em></span></div>
                  <div class="ar-bar po"><i id="arPoB"></i><span>架势 <em id="arPoTxtB"></em></span></div>
                  <div id="arBuffB" class="ar-buffs"></div>
                </div>
                <div class="ar-portrait-frame">${getCharPortraitSvg(stateB.char, true)}</div>
              </div>
            </div>

            <div id="arCallout" class="ar-callout hidden"></div>
            <div class="ar-battle-lane">
              <div id="arVfxLayer" class="ar-vfx-layer"></div>
              <div id="arFighterA" class="ar-fighter side-a" style="left:25%;">${getFighterSilhouetteSvg(stateA.wk, "#e87862")}</div>
              <div id="arFighterB" class="ar-fighter side-b" style="left:75%;">${getFighterSilhouetteSvg(stateB.wk, "#6fc0e8")}</div>
              <div class="ar-ground"></div>
            </div>

            <div class="ar-ruler">
              <div id="arDistSpan" class="ar-ruler-span"></div>
              ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<span>${n}丈</span>`).join("")}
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

        sA.onchange = () => { nameA = sA.value; initMatch(); renderAll(); };
        sB.onchange = () => { nameB = sB.value; initMatch(); renderAll(); };
        sM.onchange = () => { mode = sM.value; initMatch(); renderAll(); };
        sF.onchange = () => { fieldId = sF.value; initMatch(); renderAll(); };
        sWA.onchange = () => { wepA = sWA.value; initMatch(); renderAll(); };
        sWB.onchange = () => { wepB = sWB.value; initMatch(); renderAll(); };

        container.querySelector("#arBtnRand").onclick = () => {
          const i1 = Math.floor(Math.random() * chars.length);
          let i2 = Math.floor(Math.random() * chars.length);
          if (i2 === i1) i2 = (i2 + 1) % chars.length;
          nameA = chars[i1].name; nameB = chars[i2].name; wepA = ""; wepB = "";
          initMatch(); renderAll();
        };
        container.querySelectorAll("[data-preset]").forEach((btn) => {
          btn.onclick = () => {
            const p = PRESETS[Number(btn.dataset.preset)];
            if (!p) return;
            nameA = p.a; nameB = p.b; mode = p.mode; fieldId = p.field; wepA = ""; wepB = "";
            initMatch(); renderAll();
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
