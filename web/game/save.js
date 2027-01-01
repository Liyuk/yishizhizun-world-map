(function () {
  "use strict";

  var CLOUD_BASE = "https://yishizhizun-save.try7loving.workers.dev";
  var KEY_UID = "ys_uid_v1";
  var KEY_SAVE = "ys_save_v1";
  var KEY_CLOUD = "ys_cloud_enabled_v1";
  var UID_CHARSET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  var UID_FORMAT = /^[A-Za-z0-9_-]{6,48}$/;
  var SAVE_THROTTLE_MS = 400;
  var CLOUD_DEBOUNCE_MS = 2500;

  var inited = false;
  var armed = false;
  var restoring = false;
  var uid = "";
  var cloudEnabled = true;
  var cloudStatus = "idle";
  var localRecord = null;
  var pendingRemote = null;
  var saveTimer = 0;
  var cloudTimer = 0;
  var lastSaveAt = 0;
  var syncing = false;
  var statusListeners = [];

  function clone(value) {
    return JSON.parse(JSON.stringify(value == null ? null : value));
  }

  function readJson(key) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  function writeJson(key, value) {
    window.localStorage.setItem(key, JSON.stringify(value));
  }

  function isValidUid(value) {
    return typeof value === "string" && UID_FORMAT.test(value);
  }

  function setStatus(next) {
    if (cloudStatus === next) return;
    cloudStatus = next;
    statusListeners.slice().forEach(function (fn) {
      try { fn(cloudStatus); } catch (err) {}
    });
    if (window.GameTitle && window.GameTitle.refresh) {
      try { window.GameTitle.refresh(); } catch (err) {}
    }
  }

  function toast(msg) {
    if (window.GameHUD && window.GameHUD.toast) window.GameHUD.toast(msg);
  }

  function currentState() {
    if (!window.GameState || !window.GameState.get) return {};
    return clone(window.GameState.get()) || {};
  }

  function charName(id) {
    if (window.GameState && window.GameState.getChar) {
      var ch = window.GameState.getChar(id);
      if (ch && ch.name) return ch.name;
    }
    return "轮回者";
  }

  function buildSummary(state) {
    state = state || currentState();
    return {
      name: charName(state.protagonistId),
      realm: state.realm || "开窍",
      merit: Number(state.merit) || 0,
      origin: state.originLabel || state.origin || "",
      weapon: state.weapon || "",
      scene: state.scene || "map"
    };
  }

  function persistRecord(record) {
    localRecord = record;
    writeJson(KEY_SAVE, record);
  }

  function readLocalRecord() {
    var rec = readJson(KEY_SAVE);
    if (!rec || typeof rec !== "object" || !rec.state || typeof rec.state !== "object") return null;
    return rec;
  }

  function generateLocalUid() {
    var bytes = new Uint8Array(8);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (var i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    var body = "";
    for (var j = 0; j < bytes.length; j++) {
      body += UID_CHARSET[bytes[j] % UID_CHARSET.length];
    }
    return "YS-" + body.slice(0, 4) + "-" + body.slice(4, 8);
  }

  function getUid() {
    return uid || "";
  }

  function setUid(next) {
    next = String(next || "").trim();
    if (!isValidUid(next)) return uid;
    uid = next;
    try { window.localStorage.setItem(KEY_UID, uid); } catch (err) {}
    return uid;
  }

  function cloudOn() {
    return cloudEnabled !== false;
  }

  function setCloudEnabled(on) {
    cloudEnabled = !!on;
    try { window.localStorage.setItem(KEY_CLOUD, cloudEnabled ? "1" : "0"); } catch (err) {}
    if (!cloudEnabled) setStatus("idle");
    return cloudEnabled;
  }

  function isCloudEnabled() {
    return cloudOn();
  }

  function request(path, opts) {
    opts = opts || {};
    return fetch(CLOUD_BASE + path, {
      method: opts.method || "GET",
      headers: opts.body ? { "Content-Type": "application/json" } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { ok: res.ok, status: res.status, data: data };
      });
    });
  }

  function ensureCloudUid() {
    if (uid && isValidUid(uid)) return Promise.resolve(uid);
    return request("/api/uid", { method: "POST" }).then(function (res) {
      if (res.ok && res.data && isValidUid(res.data.uid)) {
        setUid(res.data.uid);
        return uid;
      }
      setUid(generateLocalUid());
      return uid;
    }).catch(function () {
      setUid(generateLocalUid());
      setStatus("offline");
      return uid;
    });
  }

  function hasSave() {
    return !!readLocalRecord();
  }

  function getSummary() {
    var rec = localRecord || readLocalRecord();
    if (!rec) return null;
    var summary = rec.summary && typeof rec.summary === "object" ? rec.summary : buildSummary(rec.state);
    var saved = rec.state || {};
    var calendar = window.GameCalendar;
    var legacyDay = Math.max(1, Math.trunc(Number(saved.day)) || 1);
    var remaining = saved.shichen == null ? 12 - calendar.DEFAULT_START.shichen : Number(saved.shichen);
    var legacyHour = Number.isFinite(remaining) ? Math.min(11, Math.max(0, 12 - Math.trunc(remaining))) : calendar.DEFAULT_START.shichen;
    return {
      calendar: saved.calendar ? calendar.normalize(saved.calendar) : calendar.fromTotalShichen((legacyDay - 1) * 12 + legacyHour),
      currentPoiId: saved.currentPoiId || "poi_shaolin",
      silver: saved.silver == null ? (summary.silver || 0) : saved.silver,
      uid: rec.uid || uid,
      rev: Number(rec.rev) || 0,
      ts: Number(rec.ts) || 0,
      name: summary.name || charName(rec.state && rec.state.protagonistId),
      realm: summary.realm || (rec.state && rec.state.realm) || "开窍",
      merit: summary.merit != null ? summary.merit : (rec.state && rec.state.merit) || 0,
      origin: summary.origin || "",
      weapon: summary.weapon || "",
      scene: summary.scene || (rec.state && rec.state.scene) || "map"
    };
  }

  function getCloudStatus() {
    return cloudStatus;
  }

  function applyState(state, fresh) {
    if (!window.GameState || !state || typeof state !== "object" || Array.isArray(state)) return false;
    restoring = true;
    try {
      window.GameState.restore(clone(state), fresh);
    } finally {
      restoring = false;
    }
    return true;
  }

  function loadLocal() {
    var rec = readLocalRecord();
    if (!rec) return false;
    localRecord = rec;
    if (rec.uid && isValidUid(rec.uid) && !uid) setUid(rec.uid);
    return applyState(rec.state);
  }

  function scheduleCloudSync() {
    if (!cloudOn()) return;
    if (cloudTimer) window.clearTimeout(cloudTimer);
    cloudTimer = window.setTimeout(function () {
      cloudTimer = 0;
      syncNow(false);
    }, CLOUD_DEBOUNCE_MS);
  }

  function saveLocal(skipCloud) {
    var state = currentState();
    var prev = localRecord || readLocalRecord();
    var rec = {
      uid: uid || (prev && prev.uid) || "",
      rev: (prev && Number(prev.rev) ? Number(prev.rev) : 0) + 1,
      ts: Date.now(),
      summary: buildSummary(state),
      state: state
    };
    persistRecord(rec);
    lastSaveAt = rec.ts;
    if (!skipCloud) scheduleCloudSync();
    return rec;
  }

  function writeRemoteToLocal(save) {
    if (!save || typeof save !== "object" || !save.state) return false;
    persistRecord({
      uid: save.uid || uid,
      rev: Number(save.rev) || 1,
      ts: Number(save.ts) || Date.now(),
      summary: save.summary && typeof save.summary === "object" ? save.summary : buildSummary(save.state),
      state: clone(save.state)
    });
    return true;
  }

  function openConflictModal(remote) {
    pendingRemote = remote || pendingRemote;
    setStatus("conflict");
    var body = "<p>云端存档与本地进度不一致。请选择保留哪一份。</p>";
    if (pendingRemote && pendingRemote.summary) {
      var s = pendingRemote.summary;
      body += "<p>云端：" + (s.name || "轮回者") + " · " + (s.realm || "") + " · 善功 " + (s.merit != null ? s.merit : "—") + "</p>";
    }
    if (window.GameHUD && window.GameHUD.openEventModal) {
      window.GameHUD.openEventModal({
        badge: "云档",
        title: "存档冲突",
        body: body,
        choices: [
          {
            label: "保留本地覆盖云端",
            tag: "force",
            onClick: function () { syncNow(true); }
          },
          {
            label: "采用云端存档",
            onClick: function () {
              if (pendingRemote) {
                writeRemoteToLocal(pendingRemote);
                applyState(pendingRemote.state);
                pendingRemote = null;
                setStatus("synced");
                toast("已采用云端存档");
              }
            }
          }
        ]
      });
    }
  }

  function syncNow(force) {
    if (!cloudOn() && !force) return Promise.resolve({ ok: false, skipped: true });
    if (syncing && !force) return Promise.resolve({ ok: false, busy: true });
    var rec = localRecord || readLocalRecord();
    if (!rec) return Promise.resolve({ ok: false, error: "no_save" });
    syncing = true;
    setStatus("syncing");
    return ensureCloudUid().then(function (currentUid) {
      if (localRecord !== rec) return { superseded: true };
      rec.uid = currentUid;
      persistRecord(rec);
      return request("/api/save/" + encodeURIComponent(currentUid), {
        method: "PUT",
        body: {
          uid: currentUid,
          rev: rec.rev,
          ts: rec.ts,
          summary: rec.summary,
          state: rec.state,
          force: !!force
        }
      });
    }).then(function (res) {
      syncing = false;
      if (res.superseded || localRecord !== rec) {
        if (!res.superseded && res.ok && res.data?.rev && localRecord?.uid === rec.uid) {
          localRecord.rev = Math.max(Number(localRecord.rev) || 0, Number(res.data.rev) || 0);
          persistRecord(localRecord);
        }
        if (cloudStatus === "syncing" && uid === rec.uid) setStatus("idle");
        return { ok: false, superseded: true };
      }
      if (res.status === 409 || (res.data && res.data.conflict)) {
        openConflictModal(res.data && res.data.remote);
        return { ok: false, conflict: true, remote: res.data && res.data.remote };
      }
      if (!res.ok) {
        setStatus("offline");
        return { ok: false, status: res.status, error: (res.data && res.data.error) || "sync_failed" };
      }
      if (res.data && res.data.rev) {
        rec.rev = Number(res.data.rev) || rec.rev;
        rec.ts = Number(res.data.ts) || rec.ts;
        rec.uid = res.data.uid || rec.uid;
        persistRecord(rec);
      }
      pendingRemote = null;
      setStatus("synced");
      return { ok: true, rev: rec.rev, ts: rec.ts, uid: rec.uid };
    }).catch(function () {
      syncing = false;
      setStatus("offline");
      return { ok: false, error: "offline" };
    });
  }

  function pullCloud(targetUid) {
    var id = String(targetUid || uid || "").trim();
    if (!isValidUid(id)) return Promise.resolve(null);
    setStatus("syncing");
    return request("/api/save/" + encodeURIComponent(id), { method: "GET" }).then(function (res) {
      if (!res.ok || !res.data || !res.data.save) {
        setStatus(res.status === 404 ? "idle" : "offline");
        return null;
      }
      var save = res.data.save;
      writeRemoteToLocal(save);
      setStatus("synced");
      return save;
    }).catch(function () {
      setStatus("offline");
      return null;
    });
  }

  function switchUid(newUid) {
    newUid = String(newUid || "").trim();
    if (!isValidUid(newUid)) return Promise.resolve({ ok: false, error: "invalid_uid" });
    if (cloudTimer) {
      window.clearTimeout(cloudTimer);
      cloudTimer = 0;
    }
    setUid(newUid);
    return pullCloud(newUid).then(function (save) {
      return { ok: true, uid: uid, save: save };
    });
  }

  function exportJson() {
    var rec = localRecord || readLocalRecord();
    if (!rec) {
      rec = {
        uid: uid,
        rev: 0,
        ts: Date.now(),
        summary: buildSummary(currentState()),
        state: currentState()
      };
    }
    return JSON.stringify(rec, null, 2);
  }

  function importJson(jsonStr) {
    var parsed;
    try {
      parsed = typeof jsonStr === "string" ? JSON.parse(jsonStr) : jsonStr;
    } catch (err) {
      return { ok: false, error: "invalid_json" };
    }
    if (!parsed || typeof parsed !== "object") return { ok: false, error: "invalid_json" };
    var state = parsed.state && typeof parsed.state === "object" ? parsed.state : parsed;
    if (!state || typeof state !== "object" || Array.isArray(state)) return { ok: false, error: "invalid_state" };
    if (parsed.uid && isValidUid(parsed.uid)) setUid(parsed.uid);
    persistRecord({
      uid: uid,
      rev: Number(parsed.rev) || 1,
      ts: Number(parsed.ts) || Date.now(),
      summary: parsed.summary && typeof parsed.summary === "object" ? parsed.summary : buildSummary(state),
      state: clone(state)
    });
    return { ok: true, summary: getSummary() };
  }

  function emptyFighter() {
    return {
      outer: 100,
      inner: 100,
      breath: 60,
      posture: 60,
      orbs: 2,
      parts: { head: 0, chest: 0, belly: 0, hand: 0, foot: 0 },
      guard: false
    };
  }

  function partyFor(protagonistId) {
    var ids = [protagonistId];
    ["char_001", "char_003", "char_004", "char_002"].forEach(function (id) {
      if (ids.length >= 3) return;
      if (ids.indexOf(id) < 0) ids.push(id);
    });
    while (ids.length < 3) ids.push(protagonistId);
    return ids.slice(0, 3);
  }

  function resolveProfile(profile) {
    profile = profile || {};
    var origin = profile.origin || "shaolin";
    var canonId = profile.canonId || profile.protagonistId || "";
    var protagonistId = "char_001";
    var originLabel = "少林杂役";
    var poi = "poi_shaolin";
    if (origin === "clan") {
      protagonistId = "char_003";
      originLabel = "世家子弟";
      poi = "poi_shendu";
    } else if (origin === "wanderer") {
      protagonistId = "char_004";
      originLabel = "散修剑客";
      poi = "poi_maoling";
    } else if (origin === "sect") {
      originLabel = "宗门外门";
    } else if (origin === "canon") {
      protagonistId = canonId || "char_001";
      originLabel = "原著角色直扮";
      poi = "poi_shaolin";
    }
    if (profile.protagonistId) protagonistId = profile.protagonistId;
    return {
      origin: origin,
      originLabel: profile.originLabel || originLabel,
      protagonistId: protagonistId,
      weapon: profile.weapon || "刀",
      currentPoiId: profile.currentPoiId || poi
    };
  }

  function resetSave(profile) {
    var cfg = resolveProfile(profile);
    var prev = window.GameState && window.GameState.get ? window.GameState.get() : {};
    var partyIds = partyFor(cfg.protagonistId);
    var next = {
      scene: "map",
      protagonistId: cfg.protagonistId,
      realm: "开窍",
      outerHp: 100,
      outerMax: 100,
      innerHp: 100,
      innerMax: 100,
      merit: 1200,
      calendar: window.GameCalendar.normalize(window.GameCalendar.DEFAULT_START),
      shichenMax: 12,
      lastSamsaraDay: 0,
      samsaraPromptedDay: 0,
      partyIds: partyIds,
      activeQuest: null,
      currentPoiId: cfg.currentPoiId,
      activeL2Id: null,
      ownedIds: [],
      audio: clone(prev.audio || { muted: false, volume: 0.65 }),
      battle: {
        leftId: partyIds[0],
        rightId: partyIds[1] || partyIds[0],
        realmKey: "xuqi_kaiqiao",
        left: emptyFighter(),
        right: emptyFighter(),
        log: []
      },
      origin: cfg.origin,
      originLabel: cfg.originLabel,
      weapon: cfg.weapon,
      started: true
    };
    applyState(next, true);
    armed = true;
    return saveLocal(false);
  }

  function armAutoSave(flag) {
    armed = !!flag;
    if (!armed && saveTimer) {
      window.clearTimeout(saveTimer);
      saveTimer = 0;
    }
    return armed;
  }

  function isArmed() {
    return armed;
  }

  function scheduleAutoSave() {
    if (!armed || restoring) return;
    var now = Date.now();
    var wait = Math.max(0, SAVE_THROTTLE_MS - (now - lastSaveAt));
    if (saveTimer) return;
    saveTimer = window.setTimeout(function () {
      saveTimer = 0;
      if (!armed || restoring) return;
      saveLocal(false);
    }, wait);
  }

  function onStatus(fn) {
    if (typeof fn !== "function") return function () {};
    statusListeners.push(fn);
    return function () {
      var idx = statusListeners.indexOf(fn);
      if (idx >= 0) statusListeners.splice(idx, 1);
    };
  }

  function init() {
    if (inited) return;
    inited = true;
    try {
      uid = window.localStorage.getItem(KEY_UID) || "";
      if (uid && !isValidUid(uid)) uid = "";
    } catch (err) {
      uid = "";
    }
    try {
      var flag = window.localStorage.getItem(KEY_CLOUD);
      cloudEnabled = flag == null ? true : flag !== "0" && flag !== "false";
    } catch (err) {
      cloudEnabled = true;
    }
    localRecord = readLocalRecord();
    if (window.GameState && window.GameState.subscribe) {
      window.GameState.subscribe(function () {
        scheduleAutoSave();
      });
    }
    ensureCloudUid();
  }

  window.GameSave = {
    CLOUD_BASE: CLOUD_BASE,
    init: init,
    getUid: getUid,
    setUid: setUid,
    ensureCloudUid: ensureCloudUid,
    hasSave: hasSave,
    getSummary: getSummary,
    getCloudStatus: getCloudStatus,
    loadLocal: loadLocal,
    saveLocal: saveLocal,
    syncNow: syncNow,
    pullCloud: pullCloud,
    switchUid: switchUid,
    exportJson: exportJson,
    importJson: importJson,
    resetSave: resetSave,
    armAutoSave: armAutoSave,
    isArmed: isArmed,
    isCloudEnabled: isCloudEnabled,
    setCloudEnabled: setCloudEnabled,
    onStatus: onStatus
  };
})();
