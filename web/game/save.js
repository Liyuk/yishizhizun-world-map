(function () {
  "use strict";
  var _r1FallbackSeed = (Date.now() ^ 0x5f3759df) >>> 0;
  function _rngNext() {
    if (typeof window !== "undefined" && window.EngineCore && window.EngineCore.rng) return window.EngineCore.rng.next();
    _r1FallbackSeed = (Math.imul(_r1FallbackSeed, 1664525) + 1013904223) >>> 0;
    return _r1FallbackSeed / 4294967296;
  }

  var CLOUD_BASE = (typeof window !== "undefined" && window.GAME_CLOUD_SAVE_URL) || "";
  var KEY_UID = "ys_uid_v1";
  var KEY_LEGACY = "ys_save_v1";
  var KEY_SAVE = "ys_saves_v2";
  var LABELS = {
    slot_1: "存档一", slot_2: "存档二", slot_3: "存档三",
    slot_4: "存档四", slot_5: "存档五", autosave: "自动存档"
  };
  var SLOT_IDS = Object.keys(LABELS);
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
  var uidRequest = null;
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
    var state = window.GameState.get();
    if (state.scene === "battle") {
      var battle = window.GameBattle?.captureSave();
      if (battle) return migrateState({ ...state, battle: { ...state.battle, resume: battle } });
    }
    return migrateState(state);
  }

  function validState(state) {
    return !!state && typeof state === "object" && !Array.isArray(state);
  }

  function currentSchemaVersion() {
    return (window.EngineCore && window.EngineCore.CURRENT_SAVE_SCHEMA_VERSION) || 3;
  }

  function migrateState(state) {
    if (!validState(state)) return state;
    if (window.EngineCore && typeof window.EngineCore.migrateSavePayload === "function") {
      return window.EngineCore.migrateSavePayload(state);
    }
    var next = clone(state);
    if (!Number.isFinite(Number(next.schemaVersion))) next.schemaVersion = currentSchemaVersion();
    return next;
  }

  function buildMetadata(slotId, state, at, label) {
    var calendar = window.GameCalendar;
    var day = Math.max(1, Math.trunc(Number(state.day)) || 1);
    var remaining = state.shichen == null ? 12 - calendar.DEFAULT_START.shichen : Number(state.shichen);
    var hour = Number.isFinite(remaining) ? Math.min(11, Math.max(0, 12 - Math.trunc(remaining))) : calendar.DEFAULT_START.shichen;
    var date = state.calendar ? calendar.normalize(state.calendar) : calendar.fromTotalShichen((day - 1) * 12 + hour);
    var poi = window.WORLD_DATA?.pois?.find(function (entry) { return entry.id === state.currentPoiId; });
    var hero = window.GameState.getPlayerChar(state);
    var time = new Date(at || Date.now());
    return {
      slotId: slotId, label: slotId === "autosave" ? LABELS.autosave : String(label || LABELS[slotId]),
      portrait: window.GameState.getPortraitUrl(hero), name: hero.name, realm: state.realm || "开窍",
      poiName: poi?.name || "江湖", calendar: date, dateText: calendar.format(date),
      silver: Number(state.silver) || 0, merit: Number(state.merit) || 0,
      savedAt: (Number.isFinite(time.getTime()) ? time : new Date()).toISOString()
    };
  }

  function normalizeBundle(bundle) {
    var schemaVer = currentSchemaVersion();
    var slots = Object.fromEntries(SLOT_IDS.map(function (id) {
      var entry = bundle.slots?.[id];
      if (!validState(entry?.state)) return [id, null];
      var migrated = migrateState(entry.state);
      return [id, {
        schemaVersion: schemaVer,
        metadata: buildMetadata(id, migrated, entry.metadata?.savedAt || bundle.ts, entry.metadata?.label),
        state: migrated
      }];
    }));
    return { version: 2, schemaVersion: schemaVer, uid: bundle.uid || "", rev: Number(bundle.rev) || 0,
      ts: Number(bundle.ts) || Date.now(), legacyMigrated: bundle.legacyMigrated === true, activeSlot: SLOT_IDS.includes(bundle.activeSlot) && slots[bundle.activeSlot] ? bundle.activeSlot : null, slots: slots };
  }

  function convertRecord(record) {
    if (!validState(record)) return null;
    if (record.version === 2 && validState(record.slots)) return normalizeBundle(record);
    if (record.state?.version === 2 && validState(record.state.slots)) {
      return normalizeBundle({ ...record.state, uid: record.uid, rev: record.rev, ts: record.ts });
    }
    if (!validState(record.state)) return null;
    return normalizeBundle({ ...record, activeSlot: "slot_1", slots: { slot_1: { state: record.state } } });
  }

  function persistRecord(record) {
    // A v2 write takes precedence over the legacy record, including after slot deletion.
    record.legacyMigrated = true;
    writeJson(KEY_SAVE, record);
    localRecord = record;
    window.GameTitle?.refresh();
  }

  function readLocalRecord() {
    var stored = convertRecord(readJson(KEY_SAVE));
    if (stored && (stored.legacyMigrated || preferredSlot(stored))) return stored;
    var migrated = convertRecord(readJson(KEY_LEGACY));
    if (!migrated) return stored;
    migrated.legacyMigrated = true;
    try { persistRecord(migrated); } catch (err) {}
    return migrated;
  }

  function getRecord() {
    if (!localRecord) localRecord = readLocalRecord();
    return localRecord;
  }

  function preferredSlot(record) {
    if (!record) return null;
    return record.slots[record.activeSlot] || SLOT_IDS.map(function (id) { return record.slots[id]; })
      .filter(Boolean).sort(function (a, b) { return b.metadata.savedAt.localeCompare(a.metadata.savedAt); })[0] || null;
  }

  function listSlots() {
    var record = getRecord();
    return SLOT_IDS.map(function (id) {
      var entry = record?.slots[id];
      return { slotId: id, label: LABELS[id], occupied: !!entry, ...entry?.metadata };
    });
  }

  function generateLocalUid() {
    var bytes = new Uint8Array(8);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (var i = 0; i < bytes.length; i++) bytes[i] = Math.floor(_rngNext() * 256);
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

  // 云存档后端：仅在页面显式配置 window.GAME_CLOUD_SAVE_URL（如 Cloudflare Worker 地址）时启用。
  // 未配置时（GitHub Pages 等纯静态宿主、本地静态服务）一律纯本地 localStorage，不发任何 /api 请求。
  var CLOUD_MIN_INTERVAL_MS = 60000;
  var cloudTripped = false;
  var lastCloudSyncAt = 0;

  function cloudBase() {
    var base = (typeof window !== "undefined" && window.GAME_CLOUD_SAVE_URL) || CLOUD_BASE || "";
    return typeof base === "string" ? base.replace(/\/+$/, "") : "";
  }

  function cloudConfigured() {
    return !!cloudBase();
  }

  function cloudReachable() {
    return cloudConfigured() && !cloudTripped;
  }

  function tripCloud(status) {
    if (status === 404 || status === 405 || status === 501 || status === 0) cloudTripped = true;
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
    return fetch(cloudBase() + path, {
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
    // UID 一律本地生成，不再向服务端 POST /api/uid。
    if (uid && isValidUid(uid)) return Promise.resolve(uid);
    if (uidRequest) return uidRequest;
    uidRequest = Promise.resolve().then(function () {
      if (!uid) setUid(generateLocalUid());
      return uid;
    }).finally(function () { uidRequest = null; });
    return uidRequest;
  }

  function hasAnySave() {
    return !!preferredSlot(getRecord());
  }

  function getSummary() {
    var record = getRecord();
    var entry = preferredSlot(record);
    if (!entry) return null;
    return { ...entry.metadata, currentPoiId: entry.state.currentPoiId || "poi_shaolin",
      scene: entry.state.scene || "map", uid: record.uid || uid, rev: record.rev, ts: record.ts };
  }

  function getCloudStatus() {
    return cloudStatus;
  }

  function applyState(state) {
    if (!window.GameState || !state || typeof state !== "object" || Array.isArray(state)) return false;
    restoring = true;
    try {
      window.GameState.restore(migrateState(state));
    } finally {
      restoring = false;
    }
    return true;
  }

  function cancelAutoTimer() {
    if (saveTimer) window.clearTimeout(saveTimer);
    saveTimer = 0;
  }

  function restoreEntry(entry) {
    if (!entry) return false;
    cancelAutoTimer();
    window.GameBattle?.onLeave();
    return applyState(entry.state);
  }

  function loadLocal() {
    return restoreEntry(preferredSlot(getRecord()));
  }

  function loadFromSlot(slotId) {
    if (!SLOT_IDS.includes(slotId)) return false;
    var record = getRecord();
    var entry = record?.slots[slotId];
    if (!entry) return false;
    if (record.activeSlot !== slotId && !commitSlots(record.slots, slotId)) return false;
    if (!restoreEntry(entry)) return false;
    document.getElementById("saveLoadDialog")?.close();
    window.GameHUD?.closeEventModal();
    window.GameHUD?.togglePartyDrawer(false);
    window.GameTitle.enterGame(entry.state.scene, true);
    return true;
  }

  function scheduleCloudSync() {
    // 低频节点触发：状态变更不再自动推云端，仅保留兼容入口为空操作。
    return;
  }

  function requestCloudCheckpoint(reason, force) {
    if (!cloudOn() || !cloudReachable() || pendingRemote) return Promise.resolve({ ok: false, skipped: true });
    if (!getRecord()) return Promise.resolve({ ok: false, skipped: true });
    var now = Date.now();
    if (!force && lastCloudSyncAt && now - lastCloudSyncAt < CLOUD_MIN_INTERVAL_MS) {
      return Promise.resolve({ ok: false, skipped: true, throttled: true });
    }
    lastCloudSyncAt = now;
    return syncNow(false);
  }

  function commitSlots(slots, activeSlot, skipCloud) {
    var prev = getRecord();
    var record = { version: 2, schemaVersion: currentSchemaVersion(), uid: uid || prev?.uid || "", rev: (prev?.rev || 0) + 1,
      ts: Date.now(), activeSlot: activeSlot, slots: slots };
    try {
      persistRecord(record);
    } catch (err) {
      return false;
    }
    if (!skipCloud) scheduleCloudSync();
    return record;
  }

  function writeSlot(slotId, label, skipCloud, select) {
    var record = getRecord();
    var state = currentState();
    var at = Date.now();
    var slots = record?.slots || normalizeBundle({}).slots;
    var saved = commitSlots({ ...slots, [slotId]: { schemaVersion: currentSchemaVersion(), metadata: buildMetadata(slotId, state, at, label), state: state } },
      select ? slotId : record?.activeSlot || slotId, skipCloud);
    if (saved && slotId === "autosave") lastSaveAt = at;
    return saved;
  }

  function saveToSlot(slotId, label) {
    if (!SLOT_IDS.includes(slotId) || slotId === "autosave") return false;
    var ok = !!writeSlot(slotId, label, true, true);
    if (ok) requestCloudCheckpoint("manual");
    return ok;
  }

  function saveAuto(skipCloud) {
    cancelAutoTimer();
    return writeSlot("autosave", null, skipCloud, false);
  }

  function deleteSlot(slotId) {
    if (!SLOT_IDS.includes(slotId) || slotId === "autosave") return false;
    var record = getRecord();
    if (!record?.slots[slotId]) return false;
    return !!commitSlots({ ...record.slots, [slotId]: null }, record.activeSlot === slotId ? null : record.activeSlot);
  }

  function writeRemoteToLocal(save) {
    var record = convertRecord(save);
    if (!record) return false;
    persistRecord(record);
    return true;
  }

  function openConflictModal(remote) {
    pendingRemote = remote || pendingRemote;
    setStatus("conflict");
    var body = "<p>云端存档与本地进度不一致。请选择保留哪一份。</p>";
    var summary = preferredSlot(convertRecord(pendingRemote))?.metadata;
    if (summary) {
      var escape = window.GameHUD.escapeHtml;
      body += "<p>云端：" + escape(summary.name) + " · " + escape(summary.realm) + " · 善功 " + summary.merit + "</p>";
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
              if (pendingRemote && writeRemoteToLocal(pendingRemote)) {
                if (armed) {
                  var entry = preferredSlot(getRecord());
                  if (entry) loadFromSlot(entry.metadata.slotId);
                }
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
    if (!cloudReachable()) return Promise.resolve({ ok: false, skipped: true, localOnly: true });
    if (!cloudOn() && !force) return Promise.resolve({ ok: false, skipped: true });
    lastCloudSyncAt = Date.now();
    if (syncing) return Promise.resolve({ ok: false, busy: true });
    var rec = getRecord();
    if (!rec) return Promise.resolve({ ok: false, error: "no_save" });
    syncing = true;
    setStatus("syncing");
    return ensureCloudUid().then(function (currentUid) {
      if (localRecord !== rec) return { superseded: true };

      return request("/api/save/" + encodeURIComponent(currentUid), {
        method: "PUT",
        body: {
          uid: currentUid,
          rev: rec.rev,
          ts: rec.ts,
          summary: preferredSlot(rec)?.metadata || {},
          state: { version: 2, slots: rec.slots, activeSlot: rec.activeSlot },
          force: !!force
        }
      }).then(function (res) { return { ...res, requestedUid: currentUid }; });
    }).then(function (res) {
      syncing = false;
      if (res.superseded || localRecord !== rec || uid !== res.requestedUid) {
        if (!res.superseded && res.ok && res.data?.rev && localRecord?.uid === res.requestedUid && uid === res.requestedUid) {
          localRecord.rev = Math.max(Number(localRecord.rev) || 0, Number(res.data.rev) || 0);
          persistRecord(localRecord);
        }
        if (res.superseded || uid === res.requestedUid) {
          if (cloudStatus === "syncing") setStatus("idle");
          if (localRecord !== rec) scheduleCloudSync();
        }
        return { ok: false, superseded: true };
      }
      if (res.status === 404 || res.status === 405 || res.status === 501) {
        tripCloud(res.status);
        setStatus("idle");
        return { ok: false, status: res.status, skipped: true };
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
        rec.uid = res.data.uid || res.requestedUid;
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
    if (!cloudReachable()) {
      setStatus("idle");
      return Promise.resolve(null);
    }
    setStatus("syncing");
    return request("/api/save/" + encodeURIComponent(id), { method: "GET" }).then(function (res) {
      if (res.status === 405 || res.status === 501) tripCloud(res.status);
      if (!res.ok || !res.data || !res.data.save) {
        setStatus(res.status === 404 || res.status === 405 || res.status === 501 ? "idle" : "offline");
        return null;
      }
      var save = res.data.save;
      if (!writeRemoteToLocal(save)) {
        setStatus("offline");
        return null;
      }
      pendingRemote = null;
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
    return pullCloud(newUid).then(function (save) {
      if (save) setUid(newUid);
      return { ok: true, uid: uid, save: save };
    });
  }

  function exportJson() {
    return JSON.stringify(getRecord() || normalizeBundle({ uid: uid }), null, 2);
  }

  function importJson(jsonStr) {
    var parsed;
    try {
      parsed = typeof jsonStr === "string" ? JSON.parse(jsonStr) : jsonStr;
    } catch (err) {
      return { ok: false, error: "invalid_json" };
    }
    var record = convertRecord(parsed);
    if (!record && validState(parsed) && parsed.protagonistId) record = convertRecord({ state: parsed });
    if (!record) return { ok: false, error: "invalid_state" };
    try { persistRecord(record); } catch (err) { return { ok: false, error: "local_storage" }; }
    if (isValidUid(record.uid)) setUid(record.uid);
    return { ok: true, summary: getSummary() };
  }

  function openSaveLoadModal(mode = "both") {
    var dialog = document.getElementById("saveLoadDialog");
    var esc = window.GameHUD.escapeHtml;
    var icon = window.GameIcons.svg;
    var confirmation = null;
    var feedback = "";
    var heading = mode === "load" ? "读取存档" : mode === "save" ? "保存进度" : "存/读档";
    var dateFormat = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short" });
    function action(id, verb, label, cls = "btn-ink") {
      return `<button type="button" class="${cls}" data-slot="${id}" data-save-action="${verb}">${label}</button>`;
    }

    function render() {
      var scroll = dialog.querySelector(".save-slot-list");
      var top = scroll?.scrollTop || 0;
      dialog.innerHTML = `<header class="title-scroll-head">
        <h2 id="saveLoadHeading">${heading}</h2><button type="button" class="btn-ink" data-save-action="close" autofocus>收卷</button>
        </header><div class="title-scroll-body save-slot-list">${listSlots().map(function (slot) {
          var id = slot.slotId;
          var manual = id !== "autosave";
          var allowed = manual && mode !== "load";
          var pending = confirmation?.id === id ? confirmation.verb : "";
          var info = slot.occupied ? `<img class="save-slot-portrait" src="${esc(slot.portrait)}" alt="">
            <div><strong>${esc(slot.name)} · ${esc(slot.realm)}</strong>
              <div>${esc(slot.poiName)} · ${esc(slot.dateText)}</div>
              <div>${icon("silver")} 银两 ${slot.silver} · ${icon("merit")} 善功 ${slot.merit}</div>
              <time datetime="${slot.savedAt}">${esc(dateFormat.format(new Date(slot.savedAt)))}</time>
            </div>` : '<span class="party-card-sub">暂无记录</span>';
          var buttons = pending ? `<span role="status">${pending === "save" ? "覆盖此存档？" : "删除此存档？"}</span>
            ${action(id, "confirm", "确认", "btn-crimson")}${action(id, "cancel", "取消")}` :
            (allowed ? action(id, "save", "保存", "btn-gold") : "") +
            (slot.occupied && mode !== "save" ? action(id, "load", "读取", mode === "load" ? "btn-gold" : "btn-ink") : "") +
            (slot.occupied && allowed ? action(id, "delete", "删除") : "");
          return `<article class="save-slot"><h3>${esc(slot.label)}</h3>
            <div class="save-slot-info">${info}</div>
            ${buttons ? `<div class="save-slot-actions">${buttons}</div>` : ""}</article>`;
        }).join("")}</div><p class="save-slot-feedback" role="status">${esc(feedback)}</p>`;
      dialog.querySelector(".save-slot-list").scrollTop = top;
    }

    render();
    dialog.onclick = function (event) {
      var button = event.target.closest("[data-save-action]");
      if (event.target === dialog || button?.dataset.saveAction === "close") return dialog.close();
      if (!button) return;
      var id = button.dataset.slot;
      var verb = button.dataset.saveAction;
      var occupied = !!getRecord()?.slots[id];
      var next = verb;
      feedback = "";
      if (verb === "delete" || (verb === "save" && occupied)) {
        confirmation = { id: id, verb: verb };
        next = "confirm";
      } else if (verb === "load") {
        if (loadFromSlot(id)) return;
        feedback = "无法读取存档";
      } else {
        if (verb === "confirm") {
          verb = confirmation?.verb;
          confirmation = null;
        }
        if (verb === "save") feedback = saveToSlot(id) ? "已保存进度" : "无法保存，请检查浏览器存储空间";
        if (verb === "delete") {
          feedback = deleteSlot(id) ? "已删除存档" : "无法删除存档";
          next = "save";
        }
        if (verb === "cancel") {
          next = confirmation?.verb;
          confirmation = null;
        }
        if (next === "confirm") next = verb;
      }
      render();
      Array.from(dialog.querySelectorAll("button")).find(function (control) {
        return control.dataset.slot === id && control.dataset.saveAction === next;
      })?.focus({ preventScroll: true });
    };
    if (!dialog.open) dialog.showModal();
  }

  function resetSave(profile) {
    cancelAutoTimer();
    window.GameBattle?.onLeave();
    restoring = true;
    try {
      window.GameState.initNewGame(profile);
    } finally {
      restoring = false;
    }
    armed = true;
    return writeSlot("autosave", null, false, true);
  }

  function armAutoSave(flag) {
    armed = !!flag;
    if (!armed) cancelAutoTimer();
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
      saveAuto(false);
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
    if (!uid && isValidUid(localRecord?.uid)) setUid(localRecord.uid);
    if (window.GameState && window.GameState.subscribe) {
      window.GameState.subscribe(function () {
        scheduleAutoSave();
      });
    }
    window.addEventListener("pagehide", function () {
      if (armed && saveTimer) saveAuto(true);
    });
    ensureCloudUid();
  }

  window.GameSave = {
    CLOUD_BASE: CLOUD_BASE,
    init: init,
    getUid: getUid,
    setUid: setUid,
    ensureCloudUid: ensureCloudUid,
    hasSave: hasAnySave,
    hasAnySave: hasAnySave,
    listSlots: listSlots,
    saveToSlot: saveToSlot,
    loadFromSlot: loadFromSlot,
    deleteSlot: deleteSlot,
    saveAuto: saveAuto,
    openSaveLoadModal: openSaveLoadModal,
    getSummary: getSummary,
    getCloudStatus: getCloudStatus,
    loadLocal: loadLocal,
    saveLocal: saveAuto,
    syncNow: syncNow,
    requestCloudCheckpoint: requestCloudCheckpoint,
    isCloudConfigured: cloudConfigured,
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
