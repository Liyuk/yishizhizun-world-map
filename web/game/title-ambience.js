(function () {
  "use strict";

  var MW = 1600, MH = 900, TAU = Math.PI * 2;
  var SEA_LEFT = .57;

  // Mainland coastline traced on the title map, ending before the river delta.
  // The painted water colors further refine this boundary and exclude islands.
  var COAST = [[85.5,3.5],[84,5.5],[83.8,8.5],[82.5,10],[80.3,11.2],[80.2,13],[80.8,15],[80.8,16.5],[79.5,17.6],[76.5,17.8],[75,19],[74.8,20.2],[72.7,21.5],[72.6,22.8],[73.4,23.8],[73.2,25.5],[74,26.5],[75.5,27.3],[75.6,28.7],[74.5,30.3],[73.5,28],[72.5,29.3],[70,29],[68,30],[70,30.5],[75.5,31],[80,33.5],[82.1,32.3],[82,36.5],[83.5,38.8],[80,40],[77,39.5],[75,39.8],[76,38.3],[74.5,37.6],[71,38.3],[68.8,40],[68.7,42],[66.6,44],[65.6,47.5],[65.8,50],[67.7,54],[69.8,54.8],[70,57.5],[72.5,59.4],[75.5,59.5],[77.8,60.5],[80.5,58.3],[81,59],[80.7,62],[81.3,65],[82.2,65.8],[80,67],[78.8,68],[80,69.7],[76,70.5],[73.6,71.5],[73.2,73.5],[74,74.7],[73,76],[71.5,76.4],[69.5,75.2],[66,75.3],[65.2,73.3],[64,73],[64.5,76],[66.5,76.5],[68,78],[69,80],[71.5,80.2],[72,81.2],[70.5,82.8],[67,84.5],[65.5,86],[66.7,87],[66,88],[62.5,85.5],[62.5,87.5],[63.3,89],[62.5,91],[60,91.5],[59,93],[58.5,96],[58.5,100],[100,100],[100,0],[86,0]];

  var ISLAND = [
    [91.1,44.8],[91.5,43.0],[92.4,41.7],[93.5,41.8],[94.6,42.8],[94.9,44.6],
    [96.4,45.0],[95.7,46.2],[95.6,47.6],[96.9,48.3],[97,49.8],[95.6,50.6],
    [94.7,51.4],[94.3,52.8],[92.6,52.8],[91,51.5],[90,50.3],[88.3,49.8],
    [88.1,48.7],[89.3,47.5],[90.4,46.3],[89.4,45.7],[89.5,45.0]
  ];

  // Shore-hugging curves and the direction toward open water.
  var SHORE = [
    { p:[[82.1,11.3],[81.6,13],[81.7,15],[81.4,16.7],[79.8,18.2]], d:[1.25,.3] },
    { p:[[77.7,19],[75.8,19.8],[75.1,21],[73.9,22.3]], d:[.7,.8] },
    { p:[[74.3,23.8],[74.4,25.5],[76.3,26.8],[76.5,28.7],[77.7,30.2]], d:[1.2,.2] },
    { p:[[83.2,33.5],[83,35.5],[83.2,37.2],[84.3,39]], d:[1.2,0] },
    { p:[[68.8,42.4],[67.5,44.3],[66.6,46.8],[66.7,49.4],[67.5,51.4],[68.6,53.2]], d:[1.25,0] },
    { p:[[71,57.3],[72.7,58.3],[75,58.6],[77.3,59.3],[79,58.2]], d:[.1,-1.3] },
    { p:[[73.8,42.8],[75.8,43.2],[78,42.8],[80,42.1]], d:[0,1.2] },
    { p:[[82.6,60.5],[82.1,62.3],[82.5,64.5],[83.1,66.2],[81.5,68],[81.1,70]], d:[1.2,.2] },
    { p:[[74.6,73.4],[75.3,72.1],[77.4,71.4],[79.4,71.3]], d:[.1,1.3] },
    { p:[[73.3,80.3],[72.8,82.2],[70.7,83.5],[68.7,85],[67.7,87.6]], d:[1.1,.6] },
    { p:[[64.2,90.2],[62.6,91.7],[60.8,92.4]], d:[.5,1] }
  ];

  function randomizer(seed) {
    return function () {
      seed |= 0;
      seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function surface(w, h) {
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function release(c) {
    if (c) { c.width = 0; c.height = 0; }
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smooth(a, b, v) {
    var t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function fract(v) { return v - Math.floor(v); }

  function noise(random, cols, rows) {
    var values = new Float32Array((cols + 1) * (rows + 1));
    for (var i = 0; i < values.length; i++) values[i] = random();
    return function (u, v) {
      var x = clamp(u, 0, .9999) * cols;
      var y = clamp(v, 0, .9999) * rows;
      var ix = Math.floor(x), iy = Math.floor(y);
      var fx = x - ix, fy = y - iy;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      var k = iy * (cols + 1) + ix;
      var a = values[k] + (values[k + 1] - values[k]) * fx;
      var b = values[k + cols + 1] + (values[k + cols + 2] - values[k + cols + 1]) * fx;
      return a + (b - a) * fy;
    };
  }

  // Long, wind-stretched banks with connected lobes and dry-brush wisps.
  function makeCloud(seed, misty) {
    var random = randomizer(seed);
    var w = 512, h = 160;
    var c = surface(w, h);
    var ctx = c.getContext("2d");
    if (!ctx) return null;
    var broad = noise(random, 7, 4);
    var medium = noise(random, 17, 9);
    var fine = noise(random, 29, 32);
    var lobes = [];
    var count = 7;
    for (var i = 0; i < count; i++) {
      var u = .12 + .76 * i / (count - 1) + (random() - .5) * .045;
      var envelope = Math.sin(Math.PI * (i + .5) / count);
      lobes.push({
        x: u,
        y: .54 - envelope * (.04 + random() * .12) + Math.sin(i * 1.4 + seed) * .06,
        rx: .11 + random() * .09,
        ry: .075 + envelope * (.12 + random() * .10) * (misty ? .65 : 1)
      });
    }
    var density = new Float32Array(w * h);
    for (var y = 0; y < h; y++) {
      var v = y / (h - 1);
      for (var x = 0; x < w; x++) {
        var q = x / (w - 1);
        var n1 = broad(q, v), n2 = medium(q, v), n3 = fine(q, v);
        var warpV = v + (n1 - .5) * .22 + (n2 - .5) * .09;
        var warpU = q + (n2 - .5) * .035;
        var field = 0;
        for (var j = 0; j < lobes.length; j++) {
          var l = lobes[j];
          var dx = (warpU - l.x) / l.rx;
          var dy = (warpV - l.y) / l.ry;
          var d2 = dx * dx + dy * dy;
          if (d2 < 8) field += Math.exp(-d2 * 1.35) * .72;
        }
        var streak = Math.exp(-Math.pow((v - .68 - .055 * Math.sin(q * 7 + seed) + (n1 - .5) * .10) / .055, 2));
        field += streak * .22 * Math.sin(Math.PI * q);
        var texture = .56 + n1 * .40 + n2 * .30 + n3 * .20;
        var a = smooth(.08, 1.65, field * texture) * (.72 + .28 * n2);
        var edge = smooth(0, .08, q) * smooth(0, .08, 1 - q) * smooth(0, .10, v) * smooth(0, .10, 1 - v);
        density[y * w + x] = a * edge;
      }
    }
    var data = ctx.createImageData(w, h);
    for (var py = 0; py < h; py++) {
      for (var px = 0; px < w; px++) {
        var index = py * w + px;
        var light = density[index] * (misty ? .52 : .68);
        var shadow = 0;
        if (py >= 12) {
          shadow = (density[(py - 12) * w + px] * 2 +
            density[(py - 6) * w + px]) / 3 * .10;
        }
        var under = shadow * (1 - light);
        var alpha = light + under;
        var k = index * 4;
        if (alpha > 0) {
          data.data[k] = (247 * light + 55 * under) / alpha;
          data.data[k + 1] = (241 * light + 61 * under) / alpha;
          data.data[k + 2] = (218 * light + 49 * under) / alpha;
          data.data[k + 3] = alpha * 255;
        }
      }
    }
    ctx.putImageData(data, 0, 0);
    return c;
  }

  function makeGlow() {
    var c = surface(128, 128);
    var g = c.getContext("2d");
    var grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,218,133,.75)");
    grad.addColorStop(.28, "rgba(244,202,111,.38)");
    grad.addColorStop(.62, "rgba(232,189,102,.12)");
    grad.addColorStop(1, "rgba(232,189,102,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return c;
  }

  function trace(ctx, points, close) {
    ctx.beginPath();
    ctx.moveTo(points[0][0] * 16, points[0][1] * 9);
    for (var i = 1; i < points.length; i++) ctx.lineTo(points[i][0] * 16, points[i][1] * 9);
    if (close) ctx.closePath();
  }

  function makeSeaMask(image) {
    var w = 448, h = 252;
    var c = surface(w, h);
    var g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(image, 0, 0, w, h);
    var pixels = g.getImageData(0, 0, w, h).data;

    var boundary = surface(w, h);
    var bg = boundary.getContext("2d", { willReadFrequently: true });
    bg.scale(w / MW, h / MH);
    bg.fillStyle = "#fff";
    trace(bg, COAST, true);
    bg.fill();
    bg.globalCompositeOperation = "destination-out";
    trace(bg, ISLAND, true);
    bg.fill();
    var limits = bg.getImageData(0, 0, w, h).data;
    release(boundary);

    var allowed = new Uint8Array(w * h);
    for (var i = 0; i < w * h; i++) {
      var r = pixels[i * 4], green = pixels[i * 4 + 1], b = pixels[i * 4 + 2];
      if (limits[i * 4 + 3] > 250 && b - r >= -16 && green - r >= -10) allowed[i] = 1;
    }

    var visited = new Uint8Array(w * h);
    var queue = new Int32Array(w * h);
    function flood(start, state, test) {
      var head = 0, tail = 0;
      queue[tail++] = start;
      visited[start] = state;
      while (head < tail) {
        var p = queue[head++];
        var x = p % w;
        var neighbors = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1,
          p >= w ? p - w : -1, p < w * (h - 1) ? p + w : -1];
        for (var j = 0; j < 4; j++) {
          var n = neighbors[j];
          if (n >= 0 && !visited[n] && test(n)) {
            visited[n] = state;
            queue[tail++] = n;
          }
        }
      }
      return tail;
    }

    var mask = new Uint8Array(w * h);
    var seed = Math.floor(.5 * h) * w + Math.floor(.85 * w);
    if (allowed[seed]) {
      var size = flood(seed, 1, function (n) { return allowed[n]; });
      for (var s = 0; s < size; s++) mask[queue[s]] = 1;
    }

    // Fill tiny gaps caused by the existing pale painted crests, keeping islands.
    visited.fill(0);
    for (var p = 0; p < w * h; p++) {
      if (mask[p] || visited[p]) continue;
      var count = flood(p, 1, function (n) { return !mask[n]; });
      if (count > 100) continue;
      var fillable = true;
      for (var j = 0; j < count; j++) {
        var at = queue[j];
        if (limits[at * 4 + 3] < 250 || at < w || at >= w * (h - 1) || at % w === 0 || at % w === w - 1) {
          fillable = false;
          break;
        }
      }
      if (fillable) for (var f = 0; f < count; f++) mask[queue[f]] = 1;
    }

    // Feather inward so the soft edge never spills across the ink coastline.
    var alpha = new Float32Array(w * h);
    for (var y = 2; y < h - 2; y++) {
      for (var x = 2; x < w - 2; x++) {
        var pos = y * w + x;
        if (!mask[pos]) continue;
        var sum = 0;
        for (var dy = -2; dy <= 2; dy++) {
          for (var dx = -2; dx <= 2; dx++) sum += mask[pos + dy * w + dx];
        }
        alpha[pos] = sum / 25;
      }
    }
    var left = Math.floor(w * SEA_LEFT);
    var result = surface(w - left, h);
    var rg = result.getContext("2d");
    var out = rg.createImageData(w - left, h);
    for (var oy = 0; oy < h; oy++) {
      for (var ox = left; ox < w; ox++) {
        var k = (oy * (w - left) + ox - left) * 4;
        out.data[k] = out.data[k + 1] = out.data[k + 2] = 255;
        out.data[k + 3] = alpha[oy * w + ox] * 255;
      }
    }
    rg.putImageData(out, 0, 0);
    return { canvas: result, left: left / w };
  }

  // Accumulate tapered brush strokes into a few alpha/color batches.
  function makeBrush() {
    var batches = {};
    return {
      add: function (points, color, alpha, width) {
        if (alpha < .008) return;
        var level = Math.max(1, Math.min(40, Math.round(alpha * 40)));
        var key = color + "|" + level + "|" + width;
        var batch = batches[key];
        if (!batch) {
          batch = batches[key] = { path: new Path2D(), color: color, alpha: level / 40, width: width };
        }
        batch.path.moveTo(points[0], points[1]);
        for (var i = 2; i < points.length; i += 2) batch.path.lineTo(points[i], points[i + 1]);
      },
      stroke: function (sample, steps, color, alpha, width) {
        if (alpha < .015) return;
        // Three overlapping portions taper each end of the ink stroke.
        var cuts = [0, .16, .84, 1];
        var weights = [.32, 1, .4];
        for (var part = 0; part < 3; part++) {
          var pts = [];
          var n = Math.max(2, Math.ceil(steps * (cuts[part + 1] - cuts[part])));
          for (var i = 0; i <= n; i++) {
            var u = cuts[part] + (cuts[part + 1] - cuts[part]) * i / n;
            sample(u, pts);
          }
          this.add(pts, color, alpha * weights[part], width);
        }
      },
      flush: function (ctx) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (var key in batches) {
          var b = batches[key];
          ctx.strokeStyle = "rgba(" + b.color + "," + b.alpha + ")";
          ctx.lineWidth = b.width;
          ctx.stroke(b.path);
        }
        batches = {};
      },
      clear: function () { batches = {}; }
    };
  }

  function smoothCurve(points, u, out) {
    var scaled = clamp(u, 0, 1) * (points.length - 1);
    var i = Math.min(points.length - 2, Math.floor(scaled));
    var t = scaled - i;
    var p0 = points[Math.max(0, i - 1)], p1 = points[i];
    var p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
    var values = [];
    for (var k = 0; k < 2; k++) {
      values[k] = .5 * (2 * p1[k] + (-p0[k] + p2[k]) * t +
        (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t +
        (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t);
    }
    out.push(values[0] * 16, values[1] * 9);
  }

  function mount(root) {
    var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return null;
    var canvas = surface(1, 1);
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;

    var sprites = [makeCloud(13, false), makeCloud(37, true), makeCloud(71, false)];
    if (!sprites[0] || !sprites[1] || !sprites[2]) {
      sprites.forEach(release);
      release(canvas);
      return null;
    }
    var glow = makeGlow();
    var sea = surface(1, 1);
    var seaCtx = sea.getContext("2d");
    var mask = null;
    var random = randomizer(108);
    var disposed = false;
    var frame = 0;
    var time = 0;
    var last = performance.now();
    var width = 0, height = 0, dpr = 1;
    var view = { x: 0, y: 0, w: 1, h: 1 };
    var brush = makeBrush();
    var aspect = 1344 / 756;
    var positionX = .57, positionY = .48;

    var clouds = [
      { x: .06, y: .13, w: .34, layer: 0, sprite: 0, alpha: .55 },
      { x: .34, y: .105, w: .30, layer: 0, sprite: 2, alpha: .53 },
      { x: .61, y: .14, w: .29, layer: 0, sprite: 1, alpha: .50 },
      { x: .17, y: .25, w: .39, layer: 1, sprite: 1, alpha: .60 },
      { x: .46, y: .27, w: .37, layer: 1, sprite: 0, alpha: .62 },
      { x: .77, y: .23, w: .31, layer: 1, sprite: 2, alpha: .40 },
      { x: .29, y: .36, w: .46, layer: 2, sprite: 2, alpha: .62 },
      { x: .65, y: .37, w: .32, layer: 2, sprite: 1, alpha: .43 },
      { x: .96, y: .12, w: .35, layer: 0, sprite: 1, alpha: .40 },
      { x: -.08, y: .39, w: .32, layer: 2, sprite: 1, alpha: .45 }
    ];
    var speeds = [.0032, .0052, .0076];

    var waves = [];
    for (var row = 0; row < 20; row++) {
      for (var col = 0; col < 7; col++) {
        waves.push({
          x: 960 + (col + .5 + (row % 2) * .28) * 88 + (random() - .5) * 35,
          y: 65 + row * 41 + (random() - .5) * 22,
          len: 42 + random() * 65,
          phase: random(),
          rate: .055 + random() * .035,
          gold: random() > .64
        });
      }
    }
    var motes = Array.from({ length: 6 }, function (_, i) {
      return { x: .22 + random() * .47, y: .16 + random() * .27, phase: i * 1.7, size: .55 + random() * .5 };
    });

    var flockStart = 1.2;
    var flock = null;
    var riverMask = null;
    var riverW = 0, riverH = 0;

    function spawnFlock(start) {
      var roll = Math.random();
      var count = roll < .22 ? 1 : roll < .62 ? 2 + Math.floor(Math.random() * 2) : 4 + Math.floor(Math.random() * 3);
      var dir = Math.random() < .5 ? 1 : -1;
      var birds = [];
      for (var i = 0; i < count; i++) {
        birds.push({
          dx: -dir * i * (12 + Math.random() * 12) + (Math.random() - .5) * 8,
          dy: (Math.random() - .5) * (count > 1 ? 26 : 0) - i * (Math.random() * 4),
          size: 5.2 + Math.random() * 2.6,
          speed: .85 + Math.random() * .35,
          phase: Math.random() * TAU,
          flapRate: 3.4 + Math.random() * 1.8
        });
      }
      return {
        start: start,
        duration: 7 + Math.random() * 6,
        dir: dir,
        y0: .07 + Math.random() * .16,
        slope: (Math.random() - .5) * .08,
        curve: (Math.random() - .5) * .05,
        birds: birds,
        gap: 4 + Math.random() * 12
      };
    }

    function buildRiverMask(img) {
      var w = img.naturalWidth || 1344, h = img.naturalHeight || 756;
      var c = surface(w, h);
      var g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(img, 0, 0, w, h);
      var data = g.getImageData(0, 0, w, h).data;
      var mask = new Uint8Array(w * h);
      for (var y = 0; y < h; y++) {
        for (var x = 0; x < w; x++) {
          var nx = x / w;
          if (nx > .70 || y / h < .30) continue;
          var i = (y * w + x) * 4;
          var R = data[i], G = data[i + 1], B = data[i + 2];
          if (B >= R + 2 && B >= G - 16 && G >= R - 4 && B > 95 && B < 200 && G - B < 22) mask[y * w + x] = 1;
        }
      }
      riverW = w; riverH = h;
      release(c);
      return mask;
    }

    function riverAt(nx, ny) {
      if (!riverMask) return false;
      var x = Math.round(nx * riverW), y = Math.round(ny * riverH);
      if (x < 1 || y < 1 || x >= riverW - 1 || y >= riverH - 1) return false;
      var hits = 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) hits += riverMask[(y + dy) * riverW + x + dx];
      return riverMask[y * riverW + x] === 1 && hits >= 4;
    }

    function resize() {
      if (disposed) return;
      var w = root.clientWidth, h = root.clientHeight;
      if (!w || !h) return;
      width = w;
      height = h;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      var pw = Math.max(1, Math.round(w * dpr));
      var ph = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== pw) canvas.width = pw;
      if (canvas.height !== ph) canvas.height = ph;

      var style = window.getComputedStyle(root);
      var pos = style.backgroundPosition.split(" ");
      if (pos.length >= 2 && pos[0].endsWith("%") && pos[1].endsWith("%")) {
        positionX = parseFloat(pos[0]) / 100;
        positionY = parseFloat(pos[1]) / 100;
      }
      if (width / height > aspect) {
        view.w = width;
        view.h = width / aspect;
      } else {
        view.h = height;
        view.w = height * aspect;
      }
      view.x = (width - view.w) * positionX;
      view.y = (height - view.h) * positionY;
      var seaScale = Math.min(dpr, 1.5);
      sea.width = Math.max(1, Math.ceil(view.w * (1 - SEA_LEFT) * seaScale));
      sea.height = Math.max(1, Math.ceil(view.h * seaScale));
    }

    var image = new Image();
    var background = window.getComputedStyle(root).backgroundImage;
    var match = /url\(["']?(.*?)["']?\)/.exec(background || "");

    function drawRipple(cx, cy, baseX, baseY, phase, color, strength) {
      for (var ring = 0; ring < 3; ring++) {
        var p = fract(time / 6.8 + phase + ring / 3);
        var rx = baseX + p * baseX * .85;
        var ry = baseY + p * baseY * .85;
        var alpha = Math.pow(Math.sin(Math.PI * p), 1.4) * strength;
        for (var arc = 0; arc < 2; arc++) {
          var start = arc * Math.PI + .12 + ring * .45 + time * .025;
          brush.stroke(function (u, out) {
            var angle = start + u * (Math.PI - .35);
            out.push(cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry);
          }, 18, color, alpha, 1.3);
        }
      }
    }

    function drawSea() {
      if (!mask || !seaCtx) return;
      seaCtx.setTransform(1, 0, 0, 1, 0, 0);
      seaCtx.globalCompositeOperation = "source-over";
      seaCtx.globalAlpha = 1;
      seaCtx.clearRect(0, 0, sea.width, sea.height);
      var sx = sea.width / (MW * (1 - SEA_LEFT));
      var sy = sea.height / MH;
      seaCtx.setTransform(sx, 0, 0, sy, -MW * SEA_LEFT * sx, 0);

      waves.forEach(function (wave) {
        var p = fract(wave.phase + time * wave.rate);
        var fade = Math.sin(Math.PI * p);
        fade = fade * fade;
        var x = wave.x + 24 - p * 48;
        var y = wave.y + Math.sin(time * .48 + wave.phase * TAU) * 2.8;
        var len = wave.len * (.8 + .2 * fade);
        var phase = wave.phase * TAU;
        var amplitude = 2.1 + (wave.y / MH) * 2.4;
        function crest(u, out) {
          out.push(x + (u - .5) * len,
            y + Math.sin(u * TAU * .85 - time * 1.05 + phase) * amplitude -
            Math.sin(u * Math.PI) * 2.5);
        }
        brush.stroke(function (u, out) {
          out.push(x + (u - .5) * len * .9,
            y + 4 + Math.sin(u * TAU * .85 - time * 1.05 + phase) * amplitude);
        }, 8, "43,77,70", .17 * fade, 2);
        brush.stroke(crest, 10, wave.gold ? "232,222,177" : "193,220,201",
          (.40 + .10 * Math.sin(time * 1.2 + phase)) * fade, 1.4);

        if (wave.gold) {
          var glint = Math.pow(.5 + .5 * Math.sin(time * 1.35 + phase * 2), 3);
          brush.stroke(function (u, out) {
            out.push(x + len * .08 + u * len * .25,
              y - 1.5 + Math.sin((u * .25 + .58) * TAU * .85 - time * 1.05 + phase) * amplitude - 1.4);
          }, 4, "246,230,180", .48 * glint * fade, 1.2);
        }
      });

      SHORE.forEach(function (shore, i) {
        for (var j = 0; j < 2; j++) {
          var p = fract(time / 5.8 + i * .173 + j * .5);
          // Each wash rolls in toward the coast, then dissolves into the next.
          var distance = .25 + (1 - p) * 1.65;
          var alpha = Math.sin(Math.PI * p) * .30;
          brush.stroke(function (u, out) {
            var at = out.length;
            smoothCurve(shore.p, u, out);
            var ripple = Math.sin(u * TAU * 1.4 - time * 1.1 + i) * .12;
            out[at] += shore.d[0] * (distance + ripple) * 16;
            out[at + 1] += shore.d[1] * (distance + ripple) * 9;
          }, 16, "231,231,202", alpha, j ? 1 : 1.5);
        }
      });

      drawRipple(.929 * MW, .486 * MH, 65, 33, .10, "226,222,181", .40);
      drawRipple(.830 * MW, .517 * MH, 13, 6, .42, "207,226,207", .43);
      brush.flush(seaCtx);

      // The source mask begins at an exact pixel; match that same left edge.
      seaCtx.setTransform(1, 0, 0, 1, 0, 0);
      seaCtx.globalCompositeOperation = "destination-in";
      if (mask.left === SEA_LEFT) {
        seaCtx.drawImage(mask.canvas, 0, 0, sea.width, sea.height);
      } else {
        seaCtx.drawImage(mask.canvas, (mask.left - SEA_LEFT) * MW * sx, 0,
          (1 - mask.left) * MW * sx, sea.height);
      }
      seaCtx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.drawImage(sea, MW * SEA_LEFT, 0, MW * (1 - SEA_LEFT), MH);
    }

    function drawClouds() {
      clouds.forEach(function (cloud, i) {
        var w = cloud.w * MW;
        var h = w * sprites[cloud.sprite].height / sprites[cloud.sprite].width;
        var margin = cloud.w / 2 + .02;
        var span = 1 + margin * 2;
        var x = fract((cloud.x + margin + time * speeds[cloud.layer]) / span) * span - margin;
        var y = cloud.y + Math.sin(time * .075 + i * 1.3) * .006;
        // Keep the left-hand menu quiet while leaving the mountains visibly misty.
        var menu = .32 + .68 * smooth(.12, .52, x);
        ctx.globalAlpha = cloud.alpha * menu;
        ctx.drawImage(sprites[cloud.sprite], x * MW - w / 2, y * MH - h / 2, w, h);
      });
      ctx.globalAlpha = 1;
    }

    function drawBirds() {
      if (!flock) flock = spawnFlock(flockStart);
      if (time < flock.start) return;
      var elapsed = time - flock.start;
      if (elapsed > flock.duration) {
        flock = spawnFlock(flock.start + flock.duration + flock.gap);
        return;
      }
      var p = elapsed / flock.duration;
      var fade = smooth(0, .12, p) * (1 - smooth(.84, 1, p));
      var dir = flock.dir;
      var leadX = (dir > 0 ? -.05 + p * 1.1 : 1.05 - p * 1.1) * MW;
      var leadY = (flock.y0 + flock.slope * p + Math.sin(p * Math.PI) * flock.curve) * MH;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      flock.birds.forEach(function (bird, i) {
        var local = Math.min(1, p * bird.speed + i * .004);
        var x = leadX + bird.dx + Math.sin(time * .6 + bird.phase) * 1.6;
        var y = leadY + bird.dy + Math.cos(time * .5 + bird.phase) * 1.4 + local * 0;
        var size = bird.size;
        var cycle = (time * bird.flapRate + bird.phase) % TAU;
        var gliding = Math.sin(time * .7 + bird.phase) > .35;
        var flap = gliding ? -.22 : Math.sin(cycle) * .7 - .1;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(dir, 1);
        ctx.strokeStyle = "rgba(48,51,41," + (.6 * fade).toFixed(3) + ")";
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(-size, size * flap);
        ctx.quadraticCurveTo(-size * .48, -size * .65 + size * flap * .35, 0, 0);
        ctx.quadraticCurveTo(size * .45, -size * .55 + size * flap * .3, size, size * (flap - .05));
        ctx.stroke();
        ctx.restore();
      });
    }

    function drawRivers() {
      if (!riverMask) return;
      // 内陆河道：沿河心向东海方向流动的细小波光，仅落在河道像素内
      var lanes = [
        [[.375,.493],[.381,.509],[.393,.541],[.427,.557],[.465,.557],[.489,.573],[.504,.589],[.510,.620],[.517,.636],[.501,.652],[.550,.652],[.597,.668],[.623,.684],[.638,.700],[.649,.716],[.658,.731],[.662,.747],[.677,.763]],
        [[.453,.668],[.472,.651],[.501,.652]],
        [[.573,.683],[.576,.700],[.583,.716],[.596,.747],[.613,.779],[.620,.795],[.654,.811],[.665,.843],[.689,.858]],
        [[.334,.763],[.336,.779],[.314,.795],[.311,.811]]
      ];
      ctx.lineCap = "round";
      lanes.forEach(function (lane, li) {
        for (var k = 0; k < lane.length - 1; k++) {
          var a = lane[k], b = lane[k + 1];
          for (var j = 0; j < 3; j++) {
            var t = fract(time * .11 + k * .23 + j / 3 + li * .37);
            var nx = a[0] + (b[0] - a[0]) * t;
            var ny = a[1] + (b[1] - a[1]) * t;
            if (!riverAt(nx, ny)) continue;
            var ang = Math.atan2((b[1] - a[1]) * MH, (b[0] - a[0]) * MW);
            var len = 5 + 3 * Math.sin(time * 1.3 + k + j);
            var alpha = .22 + .16 * Math.sin(time * 1.7 + k * .8 + j);
            ctx.strokeStyle = "rgba(226,238,226," + Math.max(.05, alpha).toFixed(3) + ")";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(nx * MW - Math.cos(ang) * len / 2, ny * MH - Math.sin(ang) * len / 2);
            ctx.lineTo(nx * MW + Math.cos(ang) * len / 2, ny * MH + Math.sin(ang) * len / 2);
            ctx.stroke();
          }
        }
      });
    }

    function render() {
      if (!width || !height) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var rx = canvas.width / width, ry = canvas.height / height;
      ctx.setTransform(rx * view.w / MW, 0, 0, ry * view.h / MH, rx * view.x, ry * view.y);
      drawSea();

      var breath = .5 + .5 * Math.sin(time * .85);
      ctx.globalAlpha = .16 + breath * .13;
      var gw = 125 + breath * 16;
      ctx.drawImage(glow, .930 * MW - gw / 2, .443 * MH - gw * .48, gw, gw * .96);
      ctx.globalAlpha = .10 + .08 * Math.pow(.5 + .5 * Math.sin(time * 1.3 + 1), 2);
      ctx.drawImage(glow, .934 * MW - 16, .433 * MH - 12, 32, 24);

      drawClouds();
      drawRivers();
      drawBirds();
      ctx.fillStyle = "#f1dfb3";
      motes.forEach(function (m) {
        var x = (m.x + Math.sin(time * .08 + m.phase) * .018) * MW;
        var y = (m.y + Math.cos(time * .065 + m.phase) * .012) * MH;
        ctx.globalAlpha = .08 + .07 * (.5 + .5 * Math.sin(time * .5 + m.phase));
        ctx.beginPath();
        ctx.arc(x, y, m.size, 0, TAU);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    function active() {
      return !disposed && !document.hidden && !motion.matches && root.isConnected;
    }

    function tick(now) {
      frame = 0;
      if (!active()) return;
      time += Math.max(0, Math.min(now - last, 100)) / 1000;
      last = now;
      if (Math.min(2, window.devicePixelRatio || 1) !== dpr) resize();
      render();
      frame = window.requestAnimationFrame(tick);
    }

    function sync() {
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      if (disposed) return;
      if (motion.matches) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      if (active()) {
        last = performance.now();
        frame = window.requestAnimationFrame(tick);
      }
    }

    function onResize() {
      resize();
      if (active()) render();
    }

    canvas.className = "title-backdrop";
    canvas.setAttribute("aria-hidden", "true");
    root.prepend(canvas);
    resize();

    var observer = window.ResizeObserver ? new ResizeObserver(onResize) : null;
    if (observer) observer.observe(root);
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", sync);
    if (motion.addEventListener) motion.addEventListener("change", sync);
    else if (motion.addListener) motion.addListener(sync);

    image.onload = function () {
      if (disposed) return;
      try {
        if (image.naturalWidth && image.naturalHeight) {
          aspect = image.naturalWidth / image.naturalHeight;
          resize();
        }
        mask = makeSeaMask(image);
        try { riverMask = buildRiverMask(image); } catch (err) { riverMask = null; }
      } catch (err) {
        // Without a reliable water mask, retain clouds only.
        mask = null;
      }
      image.onload = image.onerror = null;
    };
    image.onerror = function () {
      image.onload = image.onerror = null;
    };
    if (match) image.src = match[1];
    render();
    sync();

    return function () {
      if (disposed) return;
      disposed = true;
      window.cancelAnimationFrame(frame);
      frame = 0;
      if (observer) observer.disconnect();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", sync);
      if (motion.removeEventListener) motion.removeEventListener("change", sync);
      else if (motion.removeListener) motion.removeListener(sync);
      image.onload = image.onerror = null;
      image.removeAttribute("src");
      canvas.remove();
      sprites.forEach(release);
      sprites = [];
      release(glow);
      release(sea);
      release(canvas);
      if (mask) release(mask.canvas);
      mask = null;
      brush.clear();
    };
  }

  window.GameTitleAmbience = { mount: mount };
})();
