(function () {
  "use strict";

  let muted = false;
  let volume = 0.65;
  let inited = false;
  let context, effectsGain, noiseBuffer;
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

  function createEffects() {
    if (context) return true;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;
    context = new AudioContext();
    effectsGain = context.createGain();
    effectsGain.connect(context.destination);
    effectsGain.gain.value = muted ? 0 : volume;
    noiseBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.32), context.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    return true;
  }

  function envelope(input, start, length, peak, attack) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, Number(peak) || 0.0002), start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    input.connect(gain);
    gain.connect(effectsGain);
    input.start(start);
    input.stop(start + length);
  }

  function tone(start, frequency, length, gain, end = frequency) {
    const osc = context.createOscillator();
    osc.frequency.setValueAtTime(frequency, start);
    if (end !== frequency) osc.frequency.exponentialRampToValueAtTime(end, start + length);
    envelope(osc, start, length, gain, 0.004);
  }

  function rustle(start, length, frequency, gain, attack, end = frequency) {
    const noise = context.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.75;
    filter.frequency.setValueAtTime(frequency, start);
    filter.frequency.exponentialRampToValueAtTime(end, start + length);
    noise.connect(filter);
    const level = context.createGain();
    level.gain.setValueAtTime(0.0001, start);
    level.gain.linearRampToValueAtTime(gain, start + attack);
    level.gain.exponentialRampToValueAtTime(0.0001, start + length);
    filter.connect(level).connect(effectsGain);
    noise.start(start, 0, length);
  }

  function bell(start, fundamental, length, gain) {
    for (const [ratio, decay, level] of [[1, 1, 1], [2.01, .8, .32], [2.74, .58, .19], [4.18, .31, .085]]) {
      tone(start, fundamental * ratio, length * decay, gain * level);
    }
  }

  function pentatonic(start, notes, gain) {
    notes.forEach((frequency, i) => bell(start + i * .09, frequency, .45, gain));
  }

  const synth = {
    hover: (() => {
      let lastAt = 0;
      const notes = [392.0, 440.0, 523.25, 587.33]; // G4 A4 C5 D5 pentatonic
      let step = 0;
      return (t) => {
        const now = performance.now();
        if (now - lastAt < 75) return;
        lastAt = now;
        const f = notes[step++ % notes.length];
        tone(t, f, 0.09, 0.045, f * 0.992);
        tone(t, f * 2, 0.045, 0.015);
      };
    })(),
    click(t) {
      rustle(t, .035, 1650, .075, .002);
      tone(t, 670, .06, .065, 480);
      tone(t + .011, 1300, .039, .03, 920);
    },
    scroll(t) {
      rustle(t, .24, 1100, .12, .044, 430);
      rustle(t + .035, .16, 2300, .045, .022, 850);
    },
    rest(t) { bell(t, 196, 1.7, .20); },
    breakthrough(t) {
      bell(t, 98, 2.3, .24);
      pentatonic(t + .17, [392, 440, 494, 587, 659], .106);
    },
    hit(t) {
      rustle(t, .09, 950, .16, .004, 430);
      tone(t, 145, .17, .23, 52);
    },
    blade(t) {
      rustle(t, .16, 3600, .26, .012, 1050);
      tone(t + .02, 1780, .21, .105, 1320);
      tone(t + .02, 2910, .095, .065, 2660);
    },
    block(t) {
      rustle(t, .06, 3400, .16, .003);
      tone(t, 1580, .29, .15);
      tone(t, 2470, .22, .12);
      tone(t, 3810, .13, .085);
    },
    thunder(t) {
      rustle(t, .27, 2200, .23, .003, 195);
      tone(t, 70, .68, .28, 33);
    },
    merit(t) { pentatonic(t, [587, 659, 784], .105); }
  };
  const effects = {
    ...synth, ui: synth.click, page: synth.scroll, heal: synth.rest,
    slash: synth.blade, guard: synth.block, parry: synth.block
  };

  function applyVolume() {
    if (effectsGain) effectsGain.gain.value = muted ? 0 : volume;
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
    document.addEventListener("pointerdown", unlockEffects, { capture: true, once: true });
    document.addEventListener("keydown", unlockEffects, { capture: true, once: true });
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

  function unlockEffects() {
    if (createEffects() && context.state === "suspended") context.resume().catch(() => {});
  }

  function play(name) {
    if (name === "guqin") return playBgm("title");
    if (resolveTrack(name)) return playBgm(name);
    if (muted || !volume || !Object.hasOwn(effects, name) || !createEffects()) return;
    const sound = () => {
      if (!muted) effects[name](context.currentTime);
    };
    if (context.state === "suspended") context.resume().then(sound).catch(() => {});
    else if (context.state === "running") sound();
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
