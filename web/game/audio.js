(function () {
  "use strict";

  var SAMPLE_RATE = 22050;
  var NAMES = ["page", "slash", "thunder", "guard", "merit"];
  var howls = {};
  var muted = false;
  var volume = 0.65;
  var inited = false;
  const sceneKeys = {
    bgm_title: ["title", "atlas_wiki"],
    bgm_map_central: ["map_central", "travel_default"],
    bgm_sect_orthodox: ["sect_orthodox"],
    bgm_battle_normal: ["battle_normal"]
  };
  const tracks = Object.fromEntries(Object.entries(sceneKeys).map(([key, scenes]) =>
    [key, { file: "../assets/audio/bgm/" + key + ".mp3", loop: true, scenes }]
  ));
  const voices = new Map();
  const gestures = ["pointerdown", "keydown", "click"];
  let wanted, active, pending, frame;
  let unlockBound = false;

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
    page: synthPage,
    slash: synthSlash,
    thunder: synthThunder,
    guard: synthGuard,
    merit: synthMerit
  };

  function applyVolume() {
    window.Howler?.mute(muted);
    window.Howler?.volume(volume);
    for (const { media, gain } of voices.values()) {
      media.muted = muted;
      media.volume = volume * 0.55 * gain;
    }
  }

  function release(voice) {
    voice.media.pause();
    voice.media.removeAttribute("src");
    voice.media.load();
    voices.delete(voice.url);
  }

  function fadeTo(next) {
    cancelAnimationFrame(frame);
    active = next;
    const start = performance.now();
    const fades = [...voices.values()].map(voice => ({ voice, from: voice.gain, to: voice === next ? 1 : 0 }));

    function update(now) {
      const t = clamp01((now - start) / 550);
      for (const { voice, from, to } of fades) voice.gain = from + (to - from) * t;
      applyVolume();
      if (t < 1) frame = requestAnimationFrame(update);
      else for (const { voice, to } of fades) {
        if (!to && voice !== pending) release(voice);
      }
    }

    frame = requestAnimationFrame(update);
  }

  function bindUnlock(bind) {
    if (unlockBound === bind) return;
    unlockBound = bind;
    for (const event of gestures) {
      if (bind) document.addEventListener(event, unlockBgm, true);
      else document.removeEventListener(event, unlockBgm, true);
    }
  }

  function resolveTrack(keyOrScene) {
    return Object.hasOwn(tracks, keyOrScene) ? tracks[keyOrScene] :
      Object.values(tracks).find(track => track.scenes.includes(keyOrScene));
  }

  function startBgm() {
    const track = resolveTrack(wanted);
    if (!track || muted) return;
    const url = new URL(track.file, document.baseURI).href;
    if (pending?.url === url || active?.url === url && !pending && !active.media.paused) return;
    if (pending && pending !== active && !pending.gain) release(pending);
    let voice = voices.get(url);
    if (!voice) {
      const media = new Audio(url);
      voice = { url, media, gain: 0 };
      voices.set(url, voice);
    }

    voice.media.loop = track.loop;
    pending = voice;
    const attempt = voice.media.play();
    attempt.then(() => {
      if (pending !== voice || attempt !== voice.attempt) return;
      pending = null;
      bindUnlock(false);
      fadeTo(voice);
    }).catch(error => {
      if (pending !== voice || attempt !== voice.attempt) return;
      pending = null;
      if (voice !== active && !voice.gain) release(voice);
      if (error.name === "NotAllowedError") bindUnlock(true);
    });
    voice.attempt = attempt;
    applyVolume();
  }

  function playBgm(keyOrScene) {
    if (!resolveTrack(keyOrScene)) return;
    wanted = keyOrScene;
    startBgm();
  }

  function playWorld() {
    const s = window.GameState.get();
    const world = window.WORLD_DATA;
    const poi = world?.pois?.find(entry => entry.id === s.activeL2Id && entry.id === s.currentPoiId);
    const faction = world?.factions?.find(entry => entry.hq_poi === poi?.id);
    playBgm(poi?.category === "sect" && /^正道/.test(faction?.alignment || "") ? "sect_orthodox" : "map_central");
  }

  function unlockBgm() {
    bindUnlock(false);
    startBgm();
  }

  function init() {
    if (inited) return;
    inited = true;
    const settings = window.GameState?.get().audio;
    muted = settings?.muted === true;
    volume = clamp01(settings?.volume ?? volume);
    applyVolume();
    if (!/^https?:$/.test(location.protocol)) return;
    fetch("../assets/audio/manifest.json").then(response => {
      if (!response.ok) return null;
      return response.json();
    }).then(manifest => {
      for (const [key, track] of Object.entries(manifest?.tracks || {})) {
        if (typeof track?.file !== "string" || !track.file) continue;
        const url = new URL(track.file, document.baseURI);
        if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) continue;
        tracks[key] = { file: url.href, loop: track.loop === true, scenes: Array.isArray(track.scenes) ? track.scenes : [] };
      }
      startBgm();
    }).catch(() => {});
  }

  function play(name) {
    if (name === "guqin") return playBgm("title");
    if (resolveTrack(name)) return playBgm(name);
    if (muted || !NAMES.includes(name) || typeof window.Howl !== "function") return;
    if (!howls[name]) {
      const url = URL.createObjectURL(encodeWav(SYNTH[name](), SAMPLE_RATE));
      howls[name] = new window.Howl({ src: [url], format: ["wav"] });
    }
    howls[name].play();
  }

  function setVolume(v) {
    volume = clamp01(v);
    applyVolume();
    return volume;
  }

  function toggleMute() {
    muted = !muted;
    applyVolume();
    if (!muted) startBgm();
    return muted;
  }

  window.GameAudio = {
    init, play, playBgm, playWorld, setVolume, toggleMute, unlockBgm,
    isMuted: () => muted, getVolume: () => volume
  };
})();
