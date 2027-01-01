(function () {
  "use strict";

  var fxHost = null;
  var floatHost = null;
  var app = null;
  var stage = null;
  var webglOk = false;
  var mounted = false;

  function audioPlay(name) {
    if (window.GameAudio && typeof window.GameAudio.play === "function") {
      window.GameAudio.play(name);
    }
  }

  function wait(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  function withTimeout(promise, ms) {
    return Promise.race([
      Promise.resolve(promise),
      wait(ms)
    ]);
  }

  function gsapReady() {
    return !!(window.gsap && typeof window.gsap.to === "function");
  }

  function tween(target, vars) {
    return new Promise(function (resolve) {
      if (!target || !gsapReady()) {
        resolve();
        return;
      }
      var opts = vars || {};
      var prev = opts.onComplete;
      opts.onComplete = function () {
        if (typeof prev === "function") prev();
        resolve();
      };
      window.gsap.to(target, opts);
      var dur = ((opts.duration || 0.3) + (opts.delay || 0) + 0.08) * 1000;
      if (opts.repeat) dur += (opts.duration || 0.3) * (opts.repeat + 1) * 1000;
      setTimeout(resolve, dur);
    });
  }

  function hostRect() {
    if (!fxHost) return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    return fxHost.getBoundingClientRect();
  }

  function elCenter(el) {
    var hr = hostRect();
    if (!el || typeof el.getBoundingClientRect !== "function") {
      return { x: hr.width * 0.5, y: hr.height * 0.5 };
    }
    var r = el.getBoundingClientRect();
    return {
      x: r.left + r.width * 0.5 - hr.left,
      y: r.top + r.height * 0.5 - hr.top
    };
  }

  function floatCenter(el) {
    var host = floatHost || fxHost;
    if (!host) return { x: 0, y: 0 };
    var hr = host.getBoundingClientRect();
    if (!el || typeof el.getBoundingClientRect !== "function") {
      return { x: hr.width * 0.5, y: hr.height * 0.42 };
    }
    var r = el.getBoundingClientRect();
    return {
      x: r.left + r.width * 0.5 - hr.left,
      y: r.top + r.height * 0.28 - hr.top
    };
  }

  function clearNode(node) {
    if (!node) return;
    if (node.parent) node.parent.removeChild(node);
    if (typeof node.destroy === "function") {
      try {
        node.destroy({ children: true });
      } catch (e) {}
    }
  }

  function spawnFloat(opts) {
    var host = floatHost;
    if (!host) return Promise.resolve();
    var kind = (opts && opts.kindLabel) || "outer";
    if (kind !== "outer" && kind !== "inner" && kind !== "seal" && kind !== "heal") kind = "outer";
    var node = document.createElement("div");
    node.className = "float-dmg " + kind;
    var text = opts && opts.text;
    if (text == null || text === "") {
      if (opts && opts.dmg != null) text = String(opts.dmg);
      else if (opts && opts.delta != null) text = (opts.delta > 0 ? "+" : "") + String(opts.delta);
      else text = "";
    }
    node.textContent = text;
    var pos = floatCenter(opts && (opts.targetEl || opts.toEl));
    node.style.left = pos.x + "px";
    node.style.top = pos.y + "px";
    host.appendChild(node);
    if (gsapReady()) {
      return tween(node, {
        y: -46,
        opacity: 0,
        duration: 0.85,
        ease: "power2.out"
      }).then(function () {
        if (node.parentNode) node.parentNode.removeChild(node);
      });
    }
    return wait(700).then(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    });
  }

  function showToast(msg) {
    if (window.GameHUD && typeof window.GameHUD.toast === "function") {
      window.GameHUD.toast(msg);
      return;
    }
    var host = document.getElementById("gameToastHost");
    if (!host || !msg) return;
    var el = document.createElement("div");
    el.className = "game-toast";
    el.textContent = msg;
    host.appendChild(el);
    if (gsapReady()) {
      window.gsap.fromTo(
        el,
        { y: -8, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.22,
          onComplete: function () {
            window.gsap.to(el, {
              opacity: 0,
              delay: 1.4,
              duration: 0.28,
              onComplete: function () {
                if (el.parentNode) el.parentNode.removeChild(el);
              }
            });
          }
        }
      );
    } else {
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 1800);
    }
  }

  function dashEl(el, dx, duration) {
    if (!el) return Promise.resolve();
    if (!gsapReady()) return wait((duration || 0.28) * 1000);
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        window.gsap.set(el, { clearProps: "transform" });
        resolve();
      }
      window.gsap.timeline({ onComplete: finish })
        .to(el, { x: dx, duration: 0.12, ease: "power2.out" })
        .to(el, { x: 0, duration: duration || 0.22, ease: "power2.inOut" });
      setTimeout(finish, 520);
    });
  }

  function shakeFlash(el) {
    if (!el) return Promise.resolve();
    if (!gsapReady()) return wait(280);
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        window.gsap.set(el, { clearProps: "transform,filter" });
        resolve();
      }
      window.gsap
        .timeline({ onComplete: finish })
        .to(el, { x: 9, duration: 0.04, ease: "power1.inOut" })
        .to(el, { x: -8, duration: 0.04 })
        .to(el, { x: 6, duration: 0.04 })
        .to(el, { x: -4, duration: 0.04 })
        .to(el, { x: 0, duration: 0.05 })
        .to(el, { filter: "brightness(1.55) saturate(1.4) sepia(0.7) hue-rotate(-30deg)", duration: 0.06 }, 0)
        .to(el, { filter: "brightness(1)", duration: 0.18 }, 0.08);
      setTimeout(finish, 420);
    });
  }

  function goldGlow(el) {
    if (!el || !gsapReady()) return Promise.resolve();
    return withTimeout(tween(el, {
      filter: "drop-shadow(0 0 16px rgba(242,213,144,0.95)) brightness(1.25)",
      duration: 0.16,
      yoyo: true,
      repeat: 1,
      onComplete: function () {
        window.gsap.set(el, { clearProps: "filter" });
      }
    }), 480);
  }

  function makeDomBurst(kind, x, y) {
    if (!fxHost) return wait(200);
    var node = document.createElement("div");
    node.setAttribute("aria-hidden", "true");
    var color = "#f2d590";
    if (kind === "slash") color = "#e05344";
    if (kind === "thunder") color = "#b78cff";
    if (kind === "ink_dash") color = "#2a241c";
    if (kind === "guard") color = "#d4af67";
    node.style.cssText =
      "position:absolute;left:" +
      x +
      "px;top:" +
      y +
      "px;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;pointer-events:none;background:" +
      color +
      ";opacity:0.85;box-shadow:0 0 18px " +
      color +
      ";";
    fxHost.appendChild(node);
    if (gsapReady()) {
      return tween(node, { scale: 6, opacity: 0, duration: 0.42, ease: "power2.out" }).then(function () {
        if (node.parentNode) node.parentNode.removeChild(node);
      });
    }
    return wait(280).then(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    });
  }

  function runFrames(durationSec, onFrame, onDone) {
    return new Promise(function (resolve) {
      var t0 = performance.now();
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        try {
          onDone();
        } catch (e) {}
        resolve();
      }
      function step() {
        if (done) return;
        var t = (performance.now() - t0) / 1000;
        try {
          onFrame(t);
        } catch (e) {}
        if (t >= durationSec) finish();
      }
      function raf() {
        step();
        if (!done) requestAnimationFrame(raf);
      }
      requestAnimationFrame(raf);
      if (app && app.ticker && typeof app.ticker.add === "function") {
        var tick = function () {
          step();
          if (done) app.ticker.remove(tick);
        };
        app.ticker.add(tick);
      }
      setTimeout(finish, durationSec * 1000 + 60);
    });
  }

  function pixiSlash(from, to, side) {
    if (!webglOk || !window.PIXI || !stage) {
      return makeDomBurst("slash", to.x, to.y);
    }
    var g = new window.PIXI.Graphics();
    stage.addChild(g);
    var dir = side === "right" ? -1 : 1;
    var particles = [];
    var i;
    for (i = 0; i < 18; i++) {
      var p = new window.PIXI.Graphics();
      p.beginFill(i % 2 ? 0xf2d590 : 0xe05344, 0.95);
      p.drawCircle(0, 0, 1.4 + Math.random() * 2.2);
      p.endFill();
      p.x = to.x;
      p.y = to.y;
      p._vx = dir * (40 + Math.random() * 160) * (Math.random() > 0.3 ? 1 : -0.3);
      p._vy = (Math.random() - 0.5) * 180;
      p._life = 0.28 + Math.random() * 0.22;
      stage.addChild(p);
      particles.push(p);
    }
    return runFrames(
      0.46,
      function (t) {
        g.clear();
        var prog = Math.min(1, t / 0.22);
        var cx = from.x + (to.x - from.x) * prog;
        var cy = from.y + (to.y - from.y) * prog;
        g.lineStyle(7, 0xf2d590, 0.95 * (1 - t / 0.42));
        g.arc(cx, cy, 46 + prog * 18, dir > 0 ? -0.9 : Math.PI - 0.9, dir > 0 ? 0.85 : Math.PI + 0.85);
        g.lineStyle(3, 0xe05344, 0.8 * (1 - t / 0.42));
        g.arc(cx, cy, 34 + prog * 14, dir > 0 ? -0.7 : Math.PI - 0.7, dir > 0 ? 0.7 : Math.PI + 0.7);
        particles.forEach(function (pt) {
          pt.x += pt._vx * 0.016;
          pt.y += pt._vy * 0.016;
          pt.alpha = Math.max(0, 1 - t / pt._life);
        });
      },
      function () {
        clearNode(g);
        particles.forEach(clearNode);
      }
    );
  }

  function lightningPoints(x1, y1, x2, y2, displace, depth) {
    if (depth <= 0) return [[x1, y1], [x2, y2]];
    var mx = (x1 + x2) / 2 + (Math.random() - 0.5) * displace;
    var my = (y1 + y2) / 2 + (Math.random() - 0.5) * displace;
    var left = lightningPoints(x1, y1, mx, my, displace * 0.55, depth - 1);
    var right = lightningPoints(mx, my, x2, y2, displace * 0.55, depth - 1);
    return left.concat(right.slice(1));
  }

  function drawPoly(g, pts) {
    if (!pts.length) return;
    g.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  }

  function pixiThunder(target) {
    if (!webglOk || !window.PIXI || !stage) {
      return makeDomBurst("thunder", target.x, target.y);
    }
    var flash = new window.PIXI.Graphics();
    var bolt = new window.PIXI.Graphics();
    stage.addChild(flash);
    stage.addChild(bolt);
    var hr = hostRect();
    flash.beginFill(0xf4e7ff, 0.28);
    flash.drawRect(0, 0, hr.width, hr.height);
    flash.endFill();
    var main = lightningPoints(target.x + (Math.random() - 0.5) * 40, 8, target.x, target.y, 70, 5);
    var branch = lightningPoints(
      main[Math.floor(main.length * 0.45)][0],
      main[Math.floor(main.length * 0.45)][1],
      target.x + 50 * (Math.random() > 0.5 ? 1 : -1),
      target.y + 30,
      36,
      3
    );
    bolt.lineStyle(4, 0xd7b6ff, 0.95);
    drawPoly(bolt, main);
    bolt.lineStyle(2, 0xf2d590, 0.9);
    drawPoly(bolt, main);
    bolt.lineStyle(2, 0xb78cff, 0.8);
    drawPoly(bolt, branch);
    return runFrames(
      0.42,
      function (t) {
        flash.alpha = Math.max(0, 0.55 - t * 1.6);
        bolt.alpha = Math.max(0, 1 - t / 0.38);
      },
      function () {
        clearNode(flash);
        clearNode(bolt);
      }
    );
  }

  function pixiGuard(target) {
    if (!webglOk || !window.PIXI || !stage) {
      return makeDomBurst("guard", target.x, target.y);
    }
    var rings = [];
    var i;
    for (i = 0; i < 4; i++) {
      var g = new window.PIXI.Graphics();
      g.x = target.x;
      g.y = target.y;
      stage.addChild(g);
      rings.push(g);
    }
    var glow = new window.PIXI.Graphics();
    glow.beginFill(0xf2d590, 0.22);
    glow.drawCircle(target.x, target.y, 28);
    glow.endFill();
    stage.addChild(glow);
    return runFrames(
      0.62,
      function (t) {
        rings.forEach(function (ring, idx) {
          var local = t - idx * 0.08;
          ring.clear();
          if (local < 0) return;
          var r = 16 + local * 150;
          var a = Math.max(0, 0.9 - local * 1.5);
          ring.lineStyle(3, idx % 2 ? 0xf2d590 : 0xd4af67, a);
          ring.drawCircle(0, 0, r);
        });
        glow.alpha = Math.max(0, 0.8 - t * 1.4);
        glow.scale.set(1 + t * 1.6);
      },
      function () {
        rings.forEach(clearNode);
        clearNode(glow);
      }
    );
  }

  function pixiInk(from, to) {
    if (!webglOk || !window.PIXI || !stage) {
      return makeDomBurst("ink_dash", (from.x + to.x) / 2, (from.y + to.y) / 2);
    }
    var blobs = [];
    var i;
    for (i = 0; i < 22; i++) {
      var p = new window.PIXI.Graphics();
      var shade = 0x1a1612 + Math.floor(Math.random() * 20);
      p.beginFill(shade, 0.55 + Math.random() * 0.3);
      p.drawEllipse(0, 0, 4 + Math.random() * 10, 2 + Math.random() * 5);
      p.endFill();
      var u = i / 21;
      p.x = from.x + (to.x - from.x) * u + (Math.random() - 0.5) * 16;
      p.y = from.y + (to.y - from.y) * u + (Math.random() - 0.5) * 16;
      p.rotation = Math.random() * Math.PI;
      p._life = 0.35 + Math.random() * 0.25;
      stage.addChild(p);
      blobs.push(p);
    }
    return runFrames(
      0.55,
      function (t) {
        blobs.forEach(function (b) {
          b.alpha = Math.max(0, 1 - t / b._life);
          b.scale.set(1 + t * 0.8);
        });
      },
      function () {
        blobs.forEach(clearNode);
      }
    );
  }

  function mount(fxHostEl, floatHostEl) {
    fxHost = fxHostEl || null;
    floatHost = floatHostEl || null;
    mounted = true;
    webglOk = false;
    if (app) {
      try {
        app.destroy(true, { children: true, texture: true, baseTexture: true });
      } catch (e) {}
      app = null;
      stage = null;
    }
    if (!fxHost) return;
    if (!window.PIXI || typeof window.PIXI.Application !== "function") return;
    function attachApp(instance) {
      var view = instance.view || instance.canvas;
      if (!view) throw new Error("no canvas");
      view.style.width = "100%";
      view.style.height = "100%";
      view.style.display = "block";
      view.style.pointerEvents = "none";
      fxHost.appendChild(view);
      app = instance;
      stage = instance.stage;
      webglOk = true;
    }
    try {
      attachApp(new window.PIXI.Application({
        backgroundAlpha: 0,
        antialias: true,
        resizeTo: fxHost,
        autoDensity: true,
        resolution: window.devicePixelRatio || 1
      }));
    } catch (err) {
      try {
        attachApp(new window.PIXI.Application({
          backgroundAlpha: 0,
          antialias: true,
          width: fxHost.clientWidth || 640,
          height: fxHost.clientHeight || 360
        }));
      } catch (err2) {
        webglOk = false;
        app = null;
        stage = null;
      }
    }
  }

  function resize() {
    if (!fxHost) return;
    if (app && app.renderer && typeof app.renderer.resize === "function") {
      var w = fxHost.clientWidth || 1;
      var h = fxHost.clientHeight || 1;
      app.renderer.resize(w, h);
    }
  }

  function playSlash(opts) {
    audioPlay("slash");
    var fromEl = opts.fromEl;
    var toEl = opts.toEl || opts.targetEl;
    var side = opts.side === "right" ? "right" : "left";
    var dx = side === "right" ? -56 : 56;
    var from = elCenter(fromEl);
    var to = elCenter(toEl);
    return Promise.all([dashEl(fromEl, dx, 0.22), pixiSlash(from, to, side)]);
  }

  function playThunder(opts) {
    audioPlay("thunder");
    var target = elCenter(opts.targetEl || opts.toEl);
    return pixiThunder(target);
  }

  function playGuard(opts) {
    audioPlay("guard");
    var el = opts.targetEl || opts.toEl || opts.fromEl;
    var target = elCenter(el);
    return Promise.all([pixiGuard(target), goldGlow(el)]);
  }

  function playInkDash(opts) {
    audioPlay("page");
    var fromEl = opts.fromEl;
    var toEl = opts.toEl || opts.targetEl;
    var side = opts.side === "right" ? "right" : "left";
    var dx = side === "right" ? -72 : 72;
    var from = elCenter(fromEl);
    var to = elCenter(toEl || fromEl);
    return Promise.all([dashEl(fromEl, dx, 0.26), pixiInk(from, to)]);
  }

  function playHit(opts) {
    var el = opts.targetEl || opts.toEl;
    return Promise.all([shakeFlash(el), spawnFloat(opts)]);
  }

  function playMerit(opts) {
    audioPlay("merit");
    var delta = opts && opts.delta;
    var msg =
      (opts && opts.text) ||
      (delta != null ? "善功 " + (delta > 0 ? "+" : "") + delta : "善功入账");
    showToast(msg);
    var floatOpts = {
      targetEl: (opts && (opts.targetEl || opts.toEl)) || null,
      kindLabel: "heal",
      text: delta != null ? (delta > 0 ? "+" : "") + delta : msg,
      dmg: delta
    };
    return spawnFloat(floatOpts);
  }

  function playPage() {
    audioPlay("page");
    return wait(120);
  }

  function play(kind, opts) {
    opts = opts || {};
    if (!mounted && document.getElementById("battleFxLayer")) {
      mount(document.getElementById("battleFxLayer"), document.getElementById("battleFloatLayer"));
    }
    var task;
    switch (kind) {
      case "slash":
        task = playSlash(opts);
        break;
      case "thunder":
        task = playThunder(opts);
        break;
      case "guard":
        task = playGuard(opts);
        break;
      case "ink_dash":
        task = playInkDash(opts);
        break;
      case "hit":
        task = playHit(opts);
        break;
      case "merit":
        task = playMerit(opts);
        break;
      case "page":
      case "ui":
        task = playPage();
        break;
      default:
        task = Promise.resolve();
    }
    return withTimeout(task, 1600);
  }

  window.GameFX = {
    mount: mount,
    resize: resize,
    play: play
  };
})();
