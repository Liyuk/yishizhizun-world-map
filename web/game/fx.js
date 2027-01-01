(function () {
  "use strict";

  const colors = {
    slash: 0xff9172, blade_qi: 0xffbf81, sword_beam: 0xbceaff, buddha_light: 0xffdb83,
    thunder: 0xd7acff, guard: 0xf9d186, ink_dash: 0x8ca49b, heal: 0x93e3be, seal: 0xf07bc6
  };
  const svgNS = "http://www.w3.org/2000/svg";
  const motion = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let fxHost, floatHost, observer, app;
  let width = 0, height = 0, epoch = 0;
  const effects = new Set();
  const tweens = new Set();

  function audio(name) {
    window.GameAudio?.play(name);
  }

  function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function resize() {
    if (!fxHost) return;
    const w = fxHost.clientWidth;
    const h = fxHost.clientHeight;
    if (!w || !h || (w === width && h === height)) return;
    width = w;
    height = h;
    app?.renderer.resize(w, h);
  }

  function mount(host, floats) {
    if (host === fxHost) return;
    clear();
    observer?.disconnect();
    app?.destroy(true, { children: true });
    app = null;
    fxHost = host;
    floatHost = floats;
    width = height = 0;
    resize();
    observer = new ResizeObserver(resize);
    observer.observe(host);

    for (let i = 0; i < 14; i++) {
      const mote = document.createElement("i");
      mote.className = "battle-mote" + (i % 3 === 0 ? " is-ink" : "");
      mote.style.left = (5 + i * 7 % 90) + "%";
      mote.style.top = (27 + i * 17 % 63) + "%";
      mote.style.animationDelay = (-i * 0.73) + "s";
      host.append(mote);
    }

    if (!window.PIXI?.Application) return;
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
    try {
      const options = { alpha: true, antialias: true, premultipliedAlpha: true };
      const context = canvas.getContext("webgl2", options) || canvas.getContext("webgl", options);
      if (!context) return;
      app = new window.PIXI.Application({
        view: canvas, context, width: width || 1, height: height || 1,
        backgroundAlpha: 0, antialias: true, autoStart: false,
        resolution: Math.min(window.devicePixelRatio || 1, 2), hello: false
      });
      host.append(canvas);
      canvas.addEventListener("webglcontextlost", () => {
        effects.forEach(effect => effect.finish());
        canvas.remove();
        app = null;
      }, { once: true });
    } catch {
      app = null;
      canvas.remove();
    }
  }

  function clear() {
    epoch++;
    tweens.forEach(cancel => cancel());
    effects.forEach(effect => effect.finish());
    floatHost?.replaceChildren();
  }

  function center(el) {
    const host = fxHost.getBoundingClientRect();
    const r = el?.getBoundingClientRect();
    return r && r.width ? { x: r.left - host.left + r.width / 2, y: r.top - host.top + r.height / 2 } :
      { x: width / 2, y: height * 0.64 };
  }

  function animate(el, from, to, options = {}) {
    if (!el || !motion() || !window.gsap) return Promise.resolve();
    return new Promise((resolve) => {
      let tween;
      const finish = () => {
        if (!tweens.delete(cancel)) return;
        window.gsap.set(el, { x: 0, y: 0, ...options.reset });
        resolve();
      };
      const cancel = () => {
        tween?.kill();
        finish();
      };
      tweens.add(cancel);
      const { reset, ...vars } = options;
      tween = window.gsap.fromTo(el, { x: 0, y: 0, ...from }, {
        ...to, ...vars, overwrite: "auto", onComplete: finish, onInterrupt: finish
      });
    });
  }

  function drawFrame(graphics, svg, lines, dots, color, alpha) {
    if (graphics) {
      graphics.clear();
      for (const { points, weight } of lines) {
        graphics.lineStyle(weight, color, alpha);
        graphics.moveTo(points[0].x, points[0].y);
        points.slice(1).forEach(p => graphics.lineTo(p.x, p.y));
      }
      graphics.lineStyle(0);
      graphics.beginFill(color, alpha);
      dots.forEach(p => graphics.drawCircle(p.x, p.y, p.radius));
      graphics.endFill();
      return;
    }
    const tint = "#" + color.toString(16).padStart(6, "0");
    svg.setAttribute("opacity", alpha);
    svg.replaceChildren(...lines.map(({ points, weight }) => {
      const line = document.createElementNS(svgNS, "polyline");
      line.setAttribute("points", points.map(p => p.x + "," + p.y).join(" "));
      line.setAttribute("fill", "none");
      line.setAttribute("stroke", tint);
      line.setAttribute("stroke-linecap", "round");
      line.setAttribute("stroke-width", weight);
      return line;
    }), ...dots.map((p) => {
      const dot = document.createElementNS(svgNS, "circle");
      dot.setAttribute("cx", p.x);
      dot.setAttribute("cy", p.y);
      dot.setAttribute("r", p.radius);
      dot.setAttribute("fill", tint);
      return dot;
    }));
  }

  function burst(kind, from, to) {
    if (!fxHost?.clientWidth) return Promise.resolve();
    const duration = motion() ? 330 : 100;
    const pixi = app;
    const graphics = pixi ? new window.PIXI.Graphics() : null;
    const svg = graphics ? null : document.createElementNS(svgNS, "svg");
    if (graphics) pixi.stage.addChild(graphics);
    else {
      svg.classList.add("fx-vector");
      fxHost.append(svg);
    }
    const particles = Array.from({ length: 18 }, (_, i) => ({
      angle: i * Math.PI * 2 / 18,
      speed: 16 + Math.random() * 45,
      size: 1 + Math.random() * 2.3
    }));
    const color = colors[kind] || colors.slash;
    const ring = ["guard", "buddha_light", "seal", "heal"].includes(kind);
    const beam = ["blade_qi", "sword_beam", "thunder", "ink_dash"].includes(kind);
    const direction = from.x <= to.x ? 1 : -1;
    return new Promise(resolve => {
      let frame;
      let timeout;
      const start = performance.now();
      const effect = {
        finish() {
          if (!effects.delete(effect)) return;
          cancelAnimationFrame(frame);
          clearTimeout(timeout);
          if (graphics) {
            graphics.destroy();
            if (app === pixi && !pixi.renderer.gl.isContextLost()) pixi.render();
          } else svg.remove();
          resolve();
        }
      };
      effects.add(effect);
      function render(now) {
        const t = Math.max(0, (now - start) / duration);
        if (t >= 1) {
          effect.finish();
          return;
        }
        const spread = motion() ? t : 0.35;
        const lines = [];
        if (ring) {
          for (let i = 0; i < 2; i++) {
            const radius = 9 + i * 10 + spread * 39;
            lines.push({
              weight: i ? 1.4 : 2.6,
              points: Array.from({ length: 33 }, (_, j) => ({
                x: to.x + Math.cos(j * Math.PI / 16) * radius,
                y: to.y + Math.sin(j * Math.PI / 16) * radius * 0.76
              }))
            });
          }
        } else if (beam) {
          const fraction = Math.min(1, spread * 3 + 0.15);
          const x = from.x + (to.x - from.x) * fraction;
          const y = from.y + (to.y - from.y) * fraction;
          lines.push({ weight: kind === "sword_beam" ? 3.5 : 5, points: [from, { x, y }] });
          lines.push({ weight: 1.3, points: [{ x: from.x, y: from.y + 8 }, { x, y: y - 5 }] });
        } else {
          lines.push({
            weight: 4.5,
            points: Array.from({ length: 11 }, (_, i) => {
              const p = i / 10;
              return { x: to.x + direction * (-34 + p * 69), y: to.y + 32 - p * 65 - Math.sin(p * Math.PI) * 19 };
            })
          });
        }
        const dots = particles.map(p => ({
          x: to.x + Math.cos(p.angle) * p.speed * spread,
          y: to.y + Math.sin(p.angle) * p.speed * spread,
          radius: p.size * (1 - spread * 0.55)
        }));
        drawFrame(graphics, svg, lines, dots, color, Math.min(1, (1 - t) * 1.45));
        if (graphics) pixi.render();
        frame = requestAnimationFrame(render);
      }
      render(start);
      timeout = setTimeout(effect.finish, duration + 50);
    });
  }

  function popup(opts, fallback = "") {
    if (!floatHost?.clientWidth) return;
    const damage = opts.damage ? `外 ${opts.outerDmg} · 内 ${opts.innerDmg}` : "";
    const text = opts.text || [opts.isCrit ? "破绽" : "", opts.isSeal ? "封穴" : "", damage, fallback].filter(Boolean).join(" · ");
    if (!text) return;
    const pos = center(opts.partEl || opts.targetEl);
    const node = document.createElement("div");
    node.className = "float-dmg " + (opts.isSeal ? "seal" : opts.kindLabel || "outer") + (opts.isCrit ? " is-critical" : "");
    node.textContent = text;
    node.style.left = Math.max(60, Math.min(width - 60, pos.x)) + "px";
    node.style.top = Math.max(34, pos.y - 13) + "px";
    floatHost.append(node);
    if (motion() && window.gsap) {
      void animate(node, { opacity: 1 }, { y: -32, opacity: 0 }, { duration: 0.56 }).then(() => node.remove());
    } else setTimeout(() => node.remove(), 520);
  }

  async function impact(opts) {
    const target = opts.targetEl;
    const node = opts.partEl;
    node?.classList.add("is-hit");
    setTimeout(() => node?.classList.remove("is-hit"), 220);
    popup(opts);
    const recoil = opts.side === "right" ? -8 : 8;
    const shake = animate(target, {}, {
      keyframes: [{ x: recoil, duration: 0.055 }, { x: -recoil * 0.5, duration: 0.05 }, { x: 0, duration: 0.11 }]
    });
    const screen = opts.isCrit ? animate(opts.stageEl, {}, {
      keyframes: [{ x: recoil * 0.45, y: -2, duration: 0.065 }, { x: 0, y: 0, duration: 0.16 }]
    }) : null;
    const seal = opts.isSeal ? burst("seal", center(node), center(node)) : null;
    await Promise.all([shake, screen, seal]);
  }

  async function strike(kind, opts) {
    audio(kind === "thunder" || kind === "buddha_light" ? "thunder" : "slash");
    const current = epoch;
    const from = center(opts.fromEl);
    const to = center(opts.partEl || opts.targetEl);
    const gap = Math.min(26, Math.abs(to.x - from.x) * 0.25);
    const x = opts.side === "right" ? -gap : gap;
    opts.fromEl?.classList.add("is-striking");
    const lunge = animate(opts.fromEl, {}, {
      keyframes: [{ x, duration: 0.075 }, { x, duration: 0.055 }, { x: 0, duration: 0.16 }]
    }).then(() => opts.fromEl?.classList.remove("is-striking"));
    const trail = burst(kind, from, to);
    // Hold the lunge at contact before starting recoil.
    await delay(motion() ? 75 : 0);
    if (current !== epoch) return;
    if (!opts.damage) popup(opts);
    await Promise.all([lunge, trail, opts.damage ? impact(opts) : null]);
  }

  function play(kind, opts = {}) {
    if (kind === "page" || kind === "ui") {
      audio("page");
      return Promise.resolve();
    }
    if (kind === "merit") {
      audio("merit");
      const delta = opts.delta;
      const message = opts.text || (delta == null ? "善功入账" : `善功 ${delta > 0 ? "+" : ""}${delta}`);
      window.GameHUD?.toast(message);
      popup({ ...opts, kindLabel: "heal" }, message);
      return Promise.resolve();
    }
    if (!fxHost?.clientWidth) return Promise.resolve();
    if (kind === "hit") return impact(opts);
    if (["slash", "blade_qi", "sword_beam", "buddha_light", "thunder"].includes(kind)) return strike(kind, opts);

    const point = center(opts.targetEl);
    if (kind === "ink_dash") {
      audio("page");
      const from = { x: point.x + (opts.side === "right" ? 26 : -26), y: point.y + 12 };
      return burst(kind, from, point);
    }
    if (kind === "interrupt") {
      audio("hit");
      popup({ ...opts, kindLabel: "crit" }, opts.text || "破招打断！");
      if (opts.stageEl && window.gsap && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        window.gsap.fromTo(opts.stageEl, { x: -5 }, { x: 0, duration: 0.22, ease: "elastic.out(1, 0.3)", overwrite: "auto" });
      }
      return burst("thunder", point, point);
    }
    if (kind === "rebound") {
      audio("guard");
      popup({ ...opts, kindLabel: "guard" }, opts.text || "护体反震");
      return burst("guard", point, point);
    }
    if (kind === "guard" || kind === "heal") {
      audio("guard");
      popup(opts);
      return burst(kind, point, point);
    }
    popup(opts);
    return Promise.resolve();
  }

  window.GameFX = { mount, resize, clear, play };
})();
