// 反馈 Worker 单元测试：node workers/feedback/test_worker.mjs
import assert from "node:assert/strict";
import worker, { _resetRateLimit } from "./src/index.js";

const ORIGIN = "https://liyuk.github.io";
const ENV = { GITHUB_TOKEN: "test-token-not-real", GITHUB_REPO: "Liyuk/yishizhizun-world-map", ALLOWED_ORIGINS: ORIGIN };
let passed = 0;
const failures = [];

async function test(name, fn) {
  _resetRateLimit();
  try { await fn(); passed++; console.log("  ok  " + name); }
  catch (err) { failures.push(name); console.error("  FAIL " + name + "\n    " + (err && err.stack || err)); }
}

let ghCalls = [];
function mockGithub(status = 201, payload = { number: 42, html_url: "https://github.com/Liyuk/yishizhizun-world-map/issues/42" }) {
  ghCalls = [];
  globalThis.fetch = async (url, init) => {
    ghCalls.push({ url: String(url), init, body: JSON.parse(init.body) });
    return new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json" } });
  };
}

function post(body, headers = {}) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return new Request("https://worker.example/api/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN, "CF-Connecting-IP": "203.0.113.7", ...headers },
    body: text,
  });
}

const sample = {
  type: "bug",
  summary: "战斗界面按钮点不到",
  detail: "进入切磋后开战按钮被遮挡",
  contact: "someone",
  website: "",
  page: "game",
  diagnostics: { page: "game", url: "https://liyuk.github.io/yishizhizun-world-map/game.html", context: { realm: "开窍" }, recentErrors: [{ time: "t", type: "console.error", message: "boom" }] },
};

await test("health", async () => {
  const res = await worker.fetch(new Request("https://worker.example/api/health", { headers: { Origin: ORIGIN } }), ENV);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, service: "yszz-feedback" });
});

await test("CORS 预检：白名单来源放行", async () => {
  for (const o of [ORIGIN, "http://127.0.0.1:8815", "http://localhost:8000"]) {
    const res = await worker.fetch(new Request("https://worker.example/api/feedback", { method: "OPTIONS", headers: { Origin: o } }), ENV);
    assert.equal(res.status, 204, o);
    assert.equal(res.headers.get("Access-Control-Allow-Origin"), o);
  }
});

await test("CORS：非白名单来源拒绝", async () => {
  mockGithub();
  const pre = await worker.fetch(new Request("https://worker.example/api/feedback", { method: "OPTIONS", headers: { Origin: "https://evil.example" } }), ENV);
  assert.equal(pre.status, 403);
  const res = await worker.fetch(post(sample, { Origin: "https://evil.example" }), ENV);
  assert.equal(res.status, 403);
  assert.equal(ghCalls.length, 0);
});

await test("正常建 Issue 并格式化正文", async () => {
  mockGithub();
  const res = await worker.fetch(post(sample), ENV);
  assert.equal(res.status, 201);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  assert.deepEqual(await res.json(), { ok: true, issueNumber: 42, issueUrl: "https://github.com/Liyuk/yishizhizun-world-map/issues/42" });
  assert.equal(ghCalls.length, 1);
  assert.equal(ghCalls[0].url, "https://api.github.com/repos/Liyuk/yishizhizun-world-map/issues");
  assert.equal(ghCalls[0].init.headers.Authorization, "Bearer test-token-not-real");
  const issue = ghCalls[0].body;
  assert.equal(issue.title, "[用户反馈][Bug 报错][游戏] 战斗界面按钮点不到");
  assert.deepEqual(issue.labels, ["user-feedback", "bug"]);
  assert.match(issue.body, /进入切磋后开战按钮被遮挡/);
  assert.match(issue.body, /<details>/);
  assert.match(issue.body, /boom/);
  assert.match(issue.body, /开窍/);
});

await test("分类标签映射", async () => {
  mockGithub();
  await worker.fetch(post({ ...sample, type: "suggestion" }), ENV);
  await worker.fetch(post({ ...sample, type: "lore", page: "wiki" }), ENV);
  assert.deepEqual(ghCalls[0].body.labels, ["user-feedback", "enhancement"]);
  assert.deepEqual(ghCalls[1].body.labels, ["user-feedback", "lore"]);
  assert.match(ghCalls[1].body.title, /\[原著考据勘误\]\[百科\]/);
});

await test("蜜罐非空：假成功且不建 Issue", async () => {
  mockGithub();
  const res = await worker.fetch(post({ ...sample, website: "http://spam.example" }), ENV);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
  assert.equal(ghCalls.length, 0);
});

await test("超长请求体拦截", async () => {
  mockGithub();
  const big = { ...sample, detail: "x".repeat(40 * 1024) };
  const res = await worker.fetch(post(big), ENV);
  assert.equal(res.status, 413);
  const res2 = await worker.fetch(post(big, { "Content-Length": String(40 * 1024) }), ENV);
  assert.equal(res2.status, 413);
  assert.equal(ghCalls.length, 0);
});

await test("字段校验", async () => {
  mockGithub();
  assert.equal((await worker.fetch(post("{bad json"), ENV)).status, 400);
  assert.equal((await worker.fetch(post({ ...sample, summary: "" }), ENV)).status, 400);
  assert.equal((await worker.fetch(post({ ...sample, summary: "长".repeat(81) }), ENV)).status, 400);
  assert.equal((await worker.fetch(post({ ...sample, type: "other" }), ENV)).status, 400);
  const get = await worker.fetch(new Request("https://worker.example/api/feedback", { headers: { Origin: ORIGIN } }), ENV);
  assert.equal(get.status, 405);
  assert.equal(ghCalls.length, 0);
});

await test("限流：同 IP 每 10 分钟最多 5 次", async () => {
  mockGithub();
  for (let i = 0; i < 5; i++) assert.equal((await worker.fetch(post(sample), ENV)).status, 201);
  const sixth = await worker.fetch(post(sample), ENV);
  assert.equal(sixth.status, 429);
  const other = await worker.fetch(post(sample, { "CF-Connecting-IP": "203.0.113.8" }), ENV);
  assert.equal(other.status, 201);
  assert.equal(ghCalls.length, 6);
});

await test("GitHub 失败：返回清晰错误且不泄露 token", async () => {
  mockGithub(401, { message: "Bad credentials test-token-not-real" });
  const res = await worker.fetch(post(sample), ENV);
  assert.equal(res.status, 502);
  const text = await res.text();
  assert.ok(!text.includes("test-token-not-real"));
  assert.deepEqual(JSON.parse(text), { ok: false, error: "github_error", status: 401 });
});

await test("未配置 GITHUB_TOKEN", async () => {
  mockGithub();
  const res = await worker.fetch(post(sample), { ...ENV, GITHUB_TOKEN: "" });
  assert.equal(res.status, 503);
  assert.equal(ghCalls.length, 0);
});

await test("诊断中的疑似密钥被隐藏", async () => {
  mockGithub();
  const leak = "ghp_" + "a".repeat(36);
  await worker.fetch(post({ ...sample, detail: "token " + leak }), ENV);
  assert.ok(!ghCalls[0].body.body.includes(leak));
});

await test("操作轨迹与失败资源写入 Issue", async () => {
  mockGithub();
  await worker.fetch(post({ ...sample, diagnostics: { ...sample.diagnostics,
    recentActions: [{ time: "t", action: "游戏顶栏 · 卷册" }],
    failedResources: [{ time: "t", tag: "FETCH", url: "/api/uid?token=abc", status: 405 }],
  } }), ENV);
  const body = ghCalls[0].body.body;
  assert.match(body, /游戏顶栏 · 卷册/);
  assert.match(body, /\/api\/uid/);
  assert.match(body, /405/);
  assert.ok(!body.includes("token=abc"));
});

console.log("\n" + passed + " passed, " + failures.length + " failed");
if (failures.length) process.exit(1);
