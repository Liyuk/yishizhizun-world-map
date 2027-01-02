// 一世之尊 · 在线反馈 Cloudflare Worker（纯原生 ES Module，零依赖）
// POST /api/feedback 接收三页反馈，校验后用 GITHUB_TOKEN 自动创建 GitHub Issue。

const SERVICE = "yszz-feedback";
const MAX_BODY_BYTES = 32 * 1024;
const RATE_LIMIT_MAX = 5;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const DEFAULT_ORIGINS = ["https://liyuk.github.io"];
const LOCAL_ORIGIN = /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/;

const TYPES = {
  bug: { label: "Bug 报错", tag: "bug" },
  suggestion: { label: "体验建议", tag: "enhancement" },
  lore: { label: "原著考据勘误", tag: "lore" },
};
const PAGES = { atlas: "舆图", wiki: "百科", game: "游戏" };

// 单实例内存滑动窗口；多实例/多节点下并非全局限流，建议在 Cloudflare 控制台另加 Rate Limiting Rule。
const hits = new Map();

export function _resetRateLimit() {
  hits.clear();
}

function allowedOrigins(env) {
  const extra = String((env && env.ALLOWED_ORIGINS) || "")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  return new Set([...DEFAULT_ORIGINS, ...extra]);
}

function corsOrigin(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return null;
  if (allowedOrigins(env).has(origin) || LOCAL_ORIGIN.test(origin)) return origin;
  return null;
}

function corsHeaders(origin) {
  const h = { Vary: "Origin" };
  if (origin) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "Content-Type";
    h["Access-Control-Max-Age"] = "86400";
  }
  return h;
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...corsHeaders(origin) },
  });
}

function rateLimited(ip, now) {
  const key = ip || "unknown";
  const list = (hits.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (list.length >= RATE_LIMIT_MAX) {
    hits.set(key, list);
    return true;
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) {
    for (const [k, v] of hits) {
      if (!v.some((t) => now - t < RATE_WINDOW_MS)) hits.delete(k);
    }
  }
  return false;
}

function str(v, max) {
  if (v == null) return "";
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s.length > max ? null : s;
}

// 去掉可能的密钥样式串，避免玩家误贴的凭据进入公开 Issue。
function redact(text) {
  return String(text)
    .replace(/\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g, "[已隐藏]")
    .replace(/\b(?:sk|pk)-[A-Za-z0-9_\-]{20,}\b/g, "[已隐藏]");
}

function cleanDiagnostics(diag) {
  if (!diag || typeof diag !== "object" || Array.isArray(diag)) return null;
  const out = {};
  for (const key of ["page", "url", "version", "viewport", "userAgent", "language", "timestamp"]) {
    if (typeof diag[key] === "string") out[key] = redact(diag[key].slice(0, 300));
  }
  if (diag.context && typeof diag.context === "object") {
    try { out.context = JSON.parse(redact(JSON.stringify(diag.context)).slice(0, 4000) || "{}"); } catch (_) { out.context = { note: "上下文过长或无法解析" }; }
  }
  cleanTrace(diag, out);
  if (Array.isArray(diag.recentErrors)) {
    out.recentErrors = diag.recentErrors.slice(-25).map((e) => ({
      time: typeof e?.time === "string" ? e.time.slice(0, 40) : "",
      type: typeof e?.type === "string" ? e.type.slice(0, 40) : "",
      message: typeof e?.message === "string" ? redact(e.message.slice(0, 300)) : "",
    }));
  }
  return out;
}

const DIAG_TRACE_MAX = 15;
function cleanTrace(diag, out) {
  const clean = (v, max) => (typeof v === "string" ? redact(v.slice(0, max)) : "");
  if (Array.isArray(diag.recentActions)) {
    out.recentActions = diag.recentActions.slice(-DIAG_TRACE_MAX).map((a) => ({
      time: clean(a?.time, 40),
      action: clean(a?.action, 40),
    }));
  }
  if (Array.isArray(diag.failedResources)) {
    out.failedResources = diag.failedResources.slice(-DIAG_TRACE_MAX).map((r) => ({
      time: clean(r?.time, 40),
      tag: clean(r?.tag, 12),
      url: clean(r?.url, 160).split(/[?#]/)[0],
      status: typeof r?.status === "number" ? r.status : (r?.status === "network" ? "network" : null),
    }));
  }
}

function fence(text) {
  return String(text).replace(/~~~/g, "~ ~ ~");
}

export function formatIssue(data, meta) {
  const t = TYPES[data.type];
  const pageName = PAGES[data.page] || data.page || "未知页面";
  const title = ("[用户反馈][" + t.label + "][" + pageName + "] " + data.summary).slice(0, 200);
  const lines = [
    "| 项目 | 内容 |",
    "| --- | --- |",
    "| 反馈类型 | " + t.label + " |",
    "| 页面 | " + pageName + " |",
    "| 联系方式 | " + (data.contact ? fence(data.contact) : "（未填写）") + " |",
    "| 提交时间 | " + meta.receivedAt + " |",
    "",
    "### 简述",
    fence(data.summary),
    "",
  ];
  if (data.detail) lines.push("### 详细说明", fence(data.detail), "");
  if (data.diagnostics) {
    lines.push(
      "### 诊断信息",
      "<details><summary>展开页面状态与报错日志</summary>",
      "",
      "~~~json",
      fence(JSON.stringify(data.diagnostics, null, 2)),
      "~~~",
      "</details>",
      ""
    );
  } else {
    lines.push("### 诊断信息", "（玩家选择不附带）", "");
  }
  lines.push("---", "_由在线反馈模块自动创建_");
  return { title, body: lines.join("\n"), labels: ["user-feedback", t.tag] };
}

async function handleFeedback(request, env, origin) {
  const declared = Number(request.headers.get("Content-Length") || 0);
  if (declared > MAX_BODY_BYTES) return json({ ok: false, error: "payload_too_large" }, 413, origin);

  let raw;
  try {
    raw = await request.text();
  } catch (_) {
    return json({ ok: false, error: "bad_request" }, 400, origin);
  }
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return json({ ok: false, error: "payload_too_large" }, 413, origin);

  let body;
  try {
    body = JSON.parse(raw);
  } catch (_) {
    return json({ ok: false, error: "invalid_json" }, 400, origin);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, error: "invalid_json" }, 400, origin);

  // 蜜罐：正常用户看不到该字段，非空视为机器提交，返回假成功但不建 Issue。
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return json({ ok: true, issueNumber: null, issueUrl: "" }, 200, origin);
  }

  const type = typeof body.type === "string" ? body.type : "";
  if (!TYPES[type]) return json({ ok: false, error: "invalid_type" }, 400, origin);
  const summary = str(body.summary, 80);
  if (!summary) return json({ ok: false, error: "invalid_summary" }, 400, origin);
  const detail = str(body.detail, 2000);
  if (detail === null) return json({ ok: false, error: "invalid_detail" }, 400, origin);
  const contact = str(body.contact, 120);
  if (contact === null) return json({ ok: false, error: "invalid_contact" }, 400, origin);
  const page = typeof body.page === "string" && PAGES[body.page] ? body.page : (body.diagnostics && PAGES[body.diagnostics.page] ? body.diagnostics.page : "");

  const ip = request.headers.get("CF-Connecting-IP") || "";
  if (rateLimited(ip, Date.now())) return json({ ok: false, error: "rate_limited" }, 429, origin);

  if (!env || !env.GITHUB_TOKEN) return json({ ok: false, error: "server_not_configured" }, 503, origin);
  const repo = (env.GITHUB_REPO || "Liyuk/yishizhizun-world-map").trim();

  const issue = formatIssue(
    { type, summary: redact(summary), detail: redact(detail), contact: redact(contact), page, diagnostics: cleanDiagnostics(body.diagnostics) },
    { receivedAt: new Date().toISOString() }
  );

  let gh;
  try {
    gh = await fetch("https://api.github.com/repos/" + repo + "/issues", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.GITHUB_TOKEN,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": SERVICE + "-worker",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify(issue),
    });
  } catch (_) {
    return json({ ok: false, error: "github_unreachable" }, 502, origin);
  }
  if (!gh.ok) return json({ ok: false, error: "github_error", status: gh.status }, 502, origin);
  let created = {};
  try { created = await gh.json(); } catch (_) {}
  return json({ ok: true, issueNumber: created.number ?? null, issueUrl: created.html_url || "" }, 201, origin);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = corsOrigin(request, env);
    const hasOrigin = !!request.headers.get("Origin");

    if (request.method === "OPTIONS") {
      if (hasOrigin && !origin) return new Response(null, { status: 403, headers: { Vary: "Origin" } });
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (hasOrigin && !origin) return json({ ok: false, error: "origin_not_allowed" }, 403, null);

    try {
      if (url.pathname === "/api/health" && request.method === "GET") {
        return json({ ok: true, service: SERVICE }, 200, origin);
      }
      if (url.pathname === "/api/feedback") {
        if (request.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405, origin);
        return await handleFeedback(request, env, origin);
      }
      return json({ ok: false, error: "not_found" }, 404, origin);
    } catch (_) {
      return json({ ok: false, error: "internal_error" }, 500, origin);
    }
  },
};
