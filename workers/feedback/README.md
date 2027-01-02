# 在线反馈 Worker（yszz-feedback）

舆图、百科、游戏三页共用的反馈接口。玩家在页面点「反馈」提交后，Worker 校验并自动在 `Liyuk/yishizhizun-world-map` 创建 GitHub Issue；Worker 不可用时前端自动降级为 GitHub Issue 预填链接。

## 接口

- `GET /api/health`：返回 `{ "ok": true, "service": "yszz-feedback" }`
- `POST /api/feedback`：请求体 `{ type, summary, detail, contact, website, page, diagnostics }`，成功返回 `{ ok, issueNumber, issueUrl }`

防护：CORS 白名单（`https://liyuk.github.io`、本机 `127.0.0.1` / `localhost` 任意端口，可用 `ALLOWED_ORIGINS` 追加）、蜜罐字段、32 KB 体积上限、字段长度校验、按 `CF-Connecting-IP` 每 10 分钟最多 5 次的单实例内存限流。内存限流不跨实例，建议在 Cloudflare 控制台为该 Worker 路由再加一条 Rate Limiting Rule。

## 部署（4 步）

1. 登录：`npx wrangler login`
2. 写入 GitHub 细粒度 PAT（仅目标仓库 `Issues: Read and write`）：在本目录执行 `npx wrangler secret put GITHUB_TOKEN`
3. 部署：`npx wrangler deploy`
4. 把部署得到的 Worker 地址填入 `web/feedback.js` 顶部的 `DEFAULT_WORKER_URL`，重新打包发布。

## 测试

```bash
node workers/feedback/test_worker.mjs
```
