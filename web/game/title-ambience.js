(function () {
  "use strict";

  function makeInkStamp() {
    var stamp = document.createElement("canvas");
    stamp.width = 512;
    stamp.height = 128;
    var ink = stamp.getContext("2d");
    if (!ink) return null;
    ink.scale(1.8, .8);
    for (var i = 0; i < 23; i++) {
      var x = 59 + Math.random() * 166;
      var y = 64 + Math.sin(i * .6) * 20 + Math.random() * 28;
      var r = 18 + Math.random() * 37;
      var wash = ink.createRadialGradient(x, y, 0, x, y, r);
      wash.addColorStop(0, "rgba(204, 197, 163, .18)");
      wash.addColorStop(.45, "rgba(128, 133, 113, .11)");
      wash.addColorStop(1, "rgba(72, 84, 73, 0)");
      ink.fillStyle = wash;
      ink.fillRect(x - r, y - r, r * 2, r * 2);
    }
    return stamp;
  }

  function createDrift() {
    var clouds = Array.from({ length: 8 }, function (_, i) {
      return {
        x: i / 8, y: .25 + (i % 4) * .20,
        speed: .002 + i % 3 * .0007, alpha: .21 + i % 3 * .055
      };
    });
    var sparks = Array.from({ length: 38 }, function () {
      return { x: Math.random(), y: Math.random(), size: .55 + Math.random() * 1.1, phase: Math.random() * 7 };
    });
    return function (time, width, height, paintCloud, paintSpark) {
      var scaleX = Math.max(.75, width / 1000);
      var scaleY = Math.max(.75, height / 780);
      clouds.forEach(function (cloud, i) {
        var x = ((cloud.x + time * cloud.speed) % 1) * 2.4 - .7;
        var y = cloud.y + Math.sin(time * .12 + i) * .035;
        paintCloud(i, x * width, y * height, scaleX, scaleY, cloud.alpha);
      });
      sparks.forEach(function (spark) {
        var x = ((spark.x + time * .004) % 1) * width;
        var y = (1 + (spark.y - time * (.007 + spark.size * .002)) % 1) % 1 * height;
        var alpha = .12 + (.5 + .5 * Math.sin(time * 1.35 + spark.phase)) * .52;
        paintSpark(x, y, spark.size, alpha);
      });
    };
  }

  function addCanvas(root, canvas) {
    canvas.className = "title-backdrop";
    canvas.setAttribute("aria-hidden", "true");
    root.prepend(canvas);
  }

  function mountPixi(root, stamp, drift) {
    var Pixi = window.PIXI;
    var app;
    var texture;
    function dispose() {
      if (app) app.destroy(true, { children: true });
      texture?.destroy(true);
    }
    try {
      app = new Pixi.Application({
        resizeTo: root, backgroundAlpha: 0, antialias: true,
        resolution: Math.min(1.5, window.devicePixelRatio || 1)
      });
      app.ticker.maxFPS = 30;
      texture = Pixi.Texture.from(stamp);
      var clouds = Array.from({ length: 8 }, function () {
        var sprite = new Pixi.Sprite(texture);
        sprite.anchor.set(.5);
        app.stage.addChild(sprite);
        return sprite;
      });
      var motes = new Pixi.Graphics();
      app.stage.addChild(motes);
      var time = 0;
      app.ticker.add(function (delta) {
        time += Math.min(delta, 4) / 60;
        motes.clear();
        drift(time, app.screen.width, app.screen.height, function (i, x, y, sx, sy, alpha) {
          var sprite = clouds[i];
          sprite.position.set(x, y);
          sprite.scale.set(sx, sy);
          sprite.alpha = alpha;
        }, function (x, y, size, alpha) {
          motes.beginFill(0xc89749, alpha * .18).drawCircle(x, y, size * 2.9).endFill();
          motes.beginFill(0xf7d795, alpha).drawCircle(x, y, size).endFill();
        });
      });
      addCanvas(root, app.view);
      return dispose;
    } catch (err) {
      dispose();
      return null;
    }
  }

  function mountCanvas(root, stamp, drift) {
    var canvas = document.createElement("canvas");
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;
    var frame;
    var last = performance.now();
    var time = 0;
    function draw(now) {
      frame = window.requestAnimationFrame(draw);
      if (now - last < 30) return;
      time += Math.min(now - last, 67) / 1000;
      last = now;
      var width = root.clientWidth;
      var height = root.clientHeight;
      if (!width || !height) return;
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      drift(time, width, height, function (_, x, y, sx, sy, alpha) {
        var w = stamp.width * sx;
        var h = stamp.height * sy;
        ctx.globalAlpha = alpha;
        ctx.drawImage(stamp, x - w / 2, y - h / 2, w, h);
      }, function (x, y, size, alpha) {
        ctx.globalAlpha = alpha * .18;
        ctx.fillStyle = "#c89749";
        ctx.beginPath();
        ctx.arc(x, y, size * 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#f7d795";
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    addCanvas(root, canvas);
    frame = window.requestAnimationFrame(draw);
    return function () {
      window.cancelAnimationFrame(frame);
      canvas.remove();
    };
  }

  function mount(root) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
    var stamp = makeInkStamp();
    if (!stamp) return null;
    var drift = createDrift();
    return (window.PIXI && mountPixi(root, stamp, drift)) || mountCanvas(root, stamp, drift);
  }

  window.GameTitleAmbience = { mount: mount };
})();
