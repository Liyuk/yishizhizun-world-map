/* 舆图与百科共用的大地图背景音乐 */
(function () {
  "use strict";
  const button = document.getElementById("btnAtlasBgm");
  if (!button) return;

  const KEY = "yszz_atlas_bgm_muted";
  const SRC = "../assets/audio/bgm/bgm_map_central.mp3";
  let audio = null;
  let muted = false;
  let storageWritable = true;
  let rendered = null;

  const speaker = '<path d="M11 5 6 9H3v6h3l5 4V5z"/>';
  function icon(detail) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + speaker + detail + '</svg>';
  }
  const iconOn = icon('<path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>');
  const iconOff = icon('<path d="m16 9 5 6M21 9l-5 6"/>');

  function render() {
    if (rendered === muted) return;
    rendered = muted;
    button.innerHTML = (muted ? iconOff : iconOn) + "<span>" + (muted ? "静音" : "乐") + "</span>";
    button.classList.toggle("is-muted", muted);
    button.setAttribute("aria-pressed", String(!muted));
    button.title = muted ? "背景音乐已静音，点击开播" : "背景音乐已开启，点击静音";
  }

  function readPreference() {
    if (!storageWritable) return;
    try {
      muted = window.localStorage.getItem(KEY) === "1";
    } catch (_) {
      // 无法访问本地存储时，沿用当前页面内的偏好。
    }
  }

  function stop() {
    if (audio) audio.pause();
  }

  function play() {
    if (muted) return;
    try {
      if (!audio) {
        audio = new Audio();
        audio.preload = "none";
        audio.loop = true;
        audio.volume = 0.32;
        audio.src = SRC;
      }
      if (!audio.paused && audio.readyState >= 3) return;
      const result = audio.play();
      if (result && typeof result.then === "function") {
        result.then(function () {
          if (muted) stop();
        }).catch(function () {
          // 自动播放被浏览器拦截时，等待下一次用户交互。
        });
      }
    } catch (_) {
      // 等待下一次用户交互后重试。
    }
  }

  function sync() {
    readPreference();
    if (muted) stop();
    render();
  }

  function onInteraction(event) {
    sync();
    if (muted) return;
    if (event.target && button.contains(event.target)) return;
    play();
  }

  button.addEventListener("click", function () {
    sync();
    muted = !muted;
    try {
      window.localStorage.setItem(KEY, muted ? "1" : "0");
      storageWritable = true;
    } catch (_) {
      storageWritable = false;
    }
    render();
    if (muted) stop();
    else play();
  });

  ["pointerdown", "pointerup", "click", "touchend", "keydown"].forEach(function (name) {
    window.addEventListener(name, onInteraction, { capture: true, passive: true });
  });
  window.addEventListener("storage", function (event) {
    if (event.key === KEY || event.key === null) sync();
  });
  window.addEventListener("pageshow", function (event) {
    if (event.persisted) sync();
  });

  readPreference();
  render();
})();
