(function () {
  "use strict";

  var SAMPLE_RATE = 22050;
  var NAMES = ["guqin", "page", "slash", "thunder", "guard", "merit"];
  var howls = {};
  var blobUrls = [];
  var muted = false;
  var volume = 0.65;
  var inited = false;
  var bgmUnlocked = false;
  var bgmWanted = false;
  var unlockBound = false;

  function clamp01(v) {
    v = Number(v);
    if (!isFinite(v)) return 0;
    if (v < 0) return 0;
    if (v > 1) return 1;
    return v;
  }

  function writeStr(view, offset, str) {
    for (var i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  }

  function encodeWav(samples, sampleRate) {
    var n = samples.length;
    var buffer = new ArrayBuffer(44 + n * 2);
    var view = new DataView(buffer);
    writeStr(view, 0, "RIFF");
    view.setUint32(4, 36 + n * 2, true);
    writeStr(view, 8, "WAVE");
    writeStr(view, 12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(view, 36, "data");
    view.setUint32(40, n * 2, true);
    var o = 44;
    for (var i = 0; i < n; i++) {
      var s = samples[i];
      if (s > 1) s = 1;
      if (s < -1) s = -1;
      view.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
    return new Blob([buffer], { type: "audio/wav" });
  }

  function makeBuffer(seconds) {
    return new Float32Array(Math.max(1, Math.floor(seconds * SAMPLE_RATE)));
  }

  function addAt(dst, src, startSec, gain) {
    var start = Math.floor(startSec * SAMPLE_RATE);
    var g = gain == null ? 1 : gain;
    for (var i = 0; i < src.length; i++) {
      var j = start + i;
      if (j >= 0 && j < dst.length) dst[j] += src[i] * g;
    }
  }

  function normalize(buf, peak) {
    var max = 0;
    for (var i = 0; i < buf.length; i++) {
      var a = Math.abs(buf[i]);
      if (a > max) max = a;
    }
    if (max < 1e-6) return buf;
    var scale = (peak || 0.86) / max;
    for (var j = 0; j < buf.length; j++) buf[j] *= scale;
    return buf;
  }

  function fadeEdges(buf, fadeSec) {
    var n = Math.min(buf.length, Math.floor(fadeSec * SAMPLE_RATE));
    for (var i = 0; i < n; i++) {
      var w = i / n;
      buf[i] *= w;
      buf[buf.length - 1 - i] *= w;
    }
    return buf;
  }

  function crossfadeLoop(buf, fadeSec) {
    var n = Math.min(Math.floor(buf.length / 3), Math.floor(fadeSec * SAMPLE_RATE));
    if (n < 8) return buf;
    for (var i = 0; i < n; i++) {
      var w = i / n;
      var a = buf[i];
      var b = buf[buf.length - n + i];
      buf[i] = a * w + b * (1 - w);
      buf[buf.length - n + i] = b * (1 - w) + a * w;
    }
    return buf;
  }

  function noiseBurst(seconds, color) {
    var buf = makeBuffer(seconds);
    var last = 0;
    for (var i = 0; i < buf.length; i++) {
      var white = Math.random() * 2 - 1;
      last = last * (color || 0.0) + white * (1 - (color || 0.0));
      buf[i] = last;
    }
    return buf;
  }

  function envExp(buf, attack, decay) {
    var aN = Math.max(1, Math.floor(attack * SAMPLE_RATE));
    var d = decay || 4;
    for (var i = 0; i < buf.length; i++) {
      var t = i / SAMPLE_RATE;
      var att = i < aN ? i / aN : 1;
      buf[i] *= att * Math.exp(-d * t);
    }
    return buf;
  }

  function karplus(freq, seconds, decay) {
    var n = Math.max(1, Math.floor(seconds * SAMPLE_RATE));
    var period = Math.max(2, Math.round(SAMPLE_RATE / freq));
    var ring = new Float32Array(period);
    for (var i = 0; i < period; i++) ring[i] = Math.random() * 2 - 1;
    var out = new Float32Array(n);
    var idx = 0;
    var damp = decay == null ? 0.996 : decay;
    for (var s = 0; s < n; s++) {
      var next = (idx + 1) % period;
      var v = ring[idx];
      out[s] = v;
      ring[idx] = 0.5 * (v + ring[next]) * damp;
      idx = next;
    }
    return out;
  }

  function tone(freq, seconds, harmonics) {
    var buf = makeBuffer(seconds);
    var hs = harmonics || [1];
    for (var i = 0; i < buf.length; i++) {
      var t = i / SAMPLE_RATE;
      var v = 0;
      for (var h = 0; h < hs.length; h++) {
        v += Math.sin(2 * Math.PI * freq * (h + 1) * t) / (h + 1);
      }
      buf[i] = v;
    }
    return buf;
  }

  function synthGuqin() {
    var dur = 10.4;
    var buf = makeBuffer(dur);
    var scale = [196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33];
    var phrase = [
      [0.15, 5, 2.4, 0.42],
      [0.95, 3, 2.1, 0.34],
      [1.85, 7, 2.6, 0.38],
      [2.7, 4, 2.2, 0.3],
      [3.55, 6, 2.5, 0.36],
      [4.5, 2, 2.0, 0.28],
      [5.35, 8, 2.4, 0.33],
      [6.2, 5, 2.3, 0.31],
      [7.05, 1, 2.1, 0.27],
      [7.9, 4, 2.2, 0.3],
      [8.7, 6, 2.0, 0.26],
      [9.35, 3, 1.6, 0.22]
    ];
    for (var i = 0; i < phrase.length; i++) {
      var p = phrase[i];
      var note = karplus(scale[p[1]], p[2], 0.9972);
      envExp(note, 0.004, 1.15);
      addAt(buf, note, p[0], p[3]);
      var over = karplus(scale[p[1]] * 2.003, p[2] * 0.7, 0.994);
      envExp(over, 0.003, 2.2);
      addAt(buf, over, p[0] + 0.01, p[3] * 0.18);
    }
    var drone = tone(98.0, dur, [1, 0.35, 0.12]);
    for (var d = 0; d < drone.length; d++) {
      var wobble = 0.5 + 0.5 * Math.sin((2 * Math.PI * d) / SAMPLE_RATE / 5.2);
      buf[d] += drone[d] * 0.045 * wobble;
    }
    crossfadeLoop(buf, 0.35);
    return normalize(buf, 0.72);
  }

  function synthPage() {
    var buf = makeBuffer(0.28);
    var rustle = noiseBurst(0.28, 0.55);
    envExp(rustle, 0.008, 14);
    addAt(buf, rustle, 0, 0.7);
    var rustle2 = noiseBurst(0.16, 0.35);
    envExp(rustle2, 0.004, 18);
    addAt(buf, rustle2, 0.07, 0.45);
    var tick = tone(1480, 0.05, [1, 0.4]);
    envExp(tick, 0.001, 40);
    addAt(buf, tick, 0.02, 0.12);
    fadeEdges(buf, 0.01);
    return normalize(buf, 0.7);
  }

  function synthSlash() {
    var buf = makeBuffer(0.38);
    var whoosh = noiseBurst(0.22, 0.2);
    for (var i = 0; i < whoosh.length; i++) {
      var t = i / SAMPLE_RATE;
      whoosh[i] *= Math.sin(Math.PI * Math.min(1, t / 0.18)) * Math.exp(-6 * t);
    }
    addAt(buf, whoosh, 0, 0.55);
    var metal = makeBuffer(0.32);
    for (var j = 0; j < metal.length; j++) {
      var tm = j / SAMPLE_RATE;
      var f = 2100 - 1500 * Math.min(1, tm / 0.12);
      metal[j] =
        Math.sin(2 * Math.PI * f * tm) * 0.55 +
        Math.sin(2 * Math.PI * f * 1.47 * tm) * 0.28 +
        Math.sin(2 * Math.PI * 3120 * tm) * 0.12;
      metal[j] *= Math.exp(-9 * tm);
    }
    addAt(buf, metal, 0.05, 0.7);
    var clang = tone(860, 0.22, [1, 1.8, 2.6, 3.9]);
    envExp(clang, 0.001, 16);
    addAt(buf, clang, 0.055, 0.28);
    fadeEdges(buf, 0.008);
    return normalize(buf, 0.88);
  }

  function synthThunder() {
    var buf = makeBuffer(1.05);
    var crack = noiseBurst(0.18, 0.08);
    envExp(crack, 0.001, 18);
    addAt(buf, crack, 0, 0.85);
    var rumble = makeBuffer(1.05);
    var lp = 0;
    for (var i = 0; i < rumble.length; i++) {
      var t = i / SAMPLE_RATE;
      var white = Math.random() * 2 - 1;
      lp = lp * 0.97 + white * 0.03;
      var boom =
        Math.sin(2 * Math.PI * 42 * t) * 0.7 +
        Math.sin(2 * Math.PI * 67 * t) * 0.35 +
        lp * 1.4;
      rumble[i] = boom * Math.exp(-2.4 * t) * (t < 0.02 ? t / 0.02 : 1);
    }
    addAt(buf, rumble, 0.01, 0.9);
    var zap = tone(180, 0.12, [1, 3.2, 5.1]);
    envExp(zap, 0.001, 22);
    addAt(buf, zap, 0, 0.22);
    fadeEdges(buf, 0.02);
    return normalize(buf, 0.9);
  }

  function synthGuard() {
    var buf = makeBuffer(1.35);
    var partials = [
      [196.0, 1.0, 1.6],
      [392.4, 0.55, 2.1],
      [523.8, 0.38, 2.6],
      [784.6, 0.22, 3.2],
      [988.0, 0.16, 3.8],
      [1318.5, 0.1, 4.6]
    ];
    for (var p = 0; p < partials.length; p++) {
      var part = tone(partials[p][0], 1.35, [1]);
      envExp(part, 0.004, partials[p][2]);
      addAt(buf, part, 0, partials[p][1]);
    }
    var strike = noiseBurst(0.04, 0.1);
    envExp(strike, 0.001, 50);
    addAt(buf, strike, 0, 0.18);
    fadeEdges(buf, 0.02);
    return normalize(buf, 0.84);
  }

  function synthMerit() {
    var buf = makeBuffer(0.85);
    var notes = [
      [0.0, 880.0, 0.55, 0.42],
      [0.08, 1174.7, 0.5, 0.34],
      [0.16, 1318.5, 0.55, 0.3],
      [0.26, 1760.0, 0.48, 0.22]
    ];
    for (var i = 0; i < notes.length; i++) {
      var n = notes[i];
      var chime = tone(n[1], n[2], [1, 0.22, 0.08]);
      envExp(chime, 0.003, 4.4);
      addAt(buf, chime, n[0], n[3]);
    }
    fadeEdges(buf, 0.015);
    return normalize(buf, 0.78);
  }

  var SYNTH = {
    guqin: synthGuqin,
    page: synthPage,
    slash: synthSlash,
    thunder: synthThunder,
    guard: synthGuard,
    merit: synthMerit
  };

  function applyHowlState() {
    if (window.Howler) {
      window.Howler.mute(muted);
      window.Howler.volume(volume);
    }
    NAMES.forEach(function (name) {
      var h = howls[name];
      if (!h) return;
      h.mute(muted);
      h.volume(name === "guqin" ? volume * 0.55 : volume);
    });
  }

  function makeHowl(name, url) {
    if (typeof window.Howl !== "function") return null;
    var isBgm = name === "guqin";
    return new window.Howl({
      src: [url],
      format: ["wav"],
      loop: isBgm,
      volume: isBgm ? volume * 0.55 : volume,
      mute: muted,
      preload: true,
      html5: false
    });
  }

  function startBgm() {
    if (muted) return;
    var h = howls.guqin;
    if (!h) return;
    if (!h.playing()) h.play();
  }

  function onFirstGesture() {
    unlockBgm();
  }

  function bindUnlock() {
    if (unlockBound) return;
    unlockBound = true;
    var evs = ["pointerdown", "touchstart", "keydown", "click"];
    evs.forEach(function (ev) {
      document.addEventListener(ev, onFirstGesture, true);
    });
  }

  function unbindUnlock() {
    var evs = ["pointerdown", "touchstart", "keydown", "click"];
    evs.forEach(function (ev) {
      document.removeEventListener(ev, onFirstGesture, true);
    });
    unlockBound = false;
  }

  function init() {
    if (inited) return;
    inited = true;
    NAMES.forEach(function (name) {
      try {
        var samples = SYNTH[name]();
        var blob = encodeWav(samples, SAMPLE_RATE);
        var url = URL.createObjectURL(blob);
        blobUrls.push(url);
        howls[name] = makeHowl(name, url);
      } catch (err) {
        howls[name] = null;
      }
    });
    applyHowlState();
    bindUnlock();
  }

  function play(name) {
    if (!inited) init();
    if (!name || !howls[name]) return;
    if (muted && name !== "guqin") return;
    if (name === "guqin") {
      bgmWanted = true;
      if (!muted) startBgm();
      return;
    }
    howls[name].play();
  }

  function setVolume(v) {
    volume = clamp01(v);
    applyHowlState();
    return volume;
  }

  function toggleMute() {
    muted = !muted;
    applyHowlState();
    if (muted) {
      if (howls.guqin) howls.guqin.pause();
    } else if (bgmWanted || bgmUnlocked) {
      startBgm();
    }
    return muted;
  }

  function unlockBgm() {
    if (!inited) init();
    bgmUnlocked = true;
    bgmWanted = true;
    unbindUnlock();
    if (window.Howler && window.Howler.ctx && window.Howler.ctx.state === "suspended") {
      try {
        window.Howler.ctx.resume();
      } catch (e) {}
    }
    if (!muted) startBgm();
  }

  function isMuted() {
    return muted;
  }

  function getVolume() {
    return volume;
  }

  window.GameAudio = {
    init: init,
    play: play,
    setVolume: setVolume,
    toggleMute: toggleMute,
    unlockBgm: unlockBgm,
    isMuted: isMuted,
    getVolume: getVolume
  };
})();
