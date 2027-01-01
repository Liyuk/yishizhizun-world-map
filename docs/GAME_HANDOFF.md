# 《一世之尊》网页游戏 · Grok Bot 接力开发文档（Handoff）

> 更新时间：2026-12-31  
> 适用分支：`feat/web-game`  
> 独立工作区（Worktree）：`/Users/kunli/Documents/Repos/yishizhizun-game`  
> 隔离主仓库（**请勿在主仓库直接写游戏代码**）：`/Users/kunli/Documents/Repos/yishizhizun-world-map`（`main` 分支，正在并行跑立绘/地图素材批量生成）

---

## 一、已完成里程碑（Git Commit 记录）

在 `feat/web-game` 分支上，游戏壳与核心玩法闭环已全部跑通并通过浏览器端到端实测（零控制台报错）：

| Commit | 内容 |
|---|---|
| `4c84656` | 混合架构游戏壳（DOM + Leaflet + PixiJS v7 + GSAP + Howler），统一 `/` 跳转与 `#codexOverlay` 暗金卷轴浮层 |
| `17530fa` | **Step B**：Cloudflare Worker + KV 云存档后端（`worker/src/index.js` + `worker/wrangler.jsonc`），已线上部署 |
| `fa1f701` | **Step A**：片头主界面（Title Screen）+ 3 步创角开局 + 浏览器 UID 本地/云端双存档（`save.js`、`title.js`、`title.css`）+ 修复兑换按钮换行 |
| `6465542` | **Step C**：331 条统一道具映射层（`items.js`）+ 7 槽纸娃娃装备栏 + 行囊筛选网格 + 4 格快捷消耗品栏 + 功法 4+1 装配槽与突破盘 |
| `ef97ba4` | **Step D**：真·太吾演武回合内核（`combat_engine.js`）+ 双货币赶路（路网最短路径/时辰/银两/干粮）+ L2 客栈/药铺/商行/首领战服务（`events.js`）+ 任务结算闭环 |

---

## 二、隔离与协作规则（必读）

1. **只改独立 worktree**：所有开发、测试、提交必须在 `/Users/kunli/Documents/Repos/yishizhizun-game`（分支 `feat/web-game`）内进行。
2. **保护原百科站文件**：尽量不要修改 `web/index.html`、`web/wiki.html`、`web/app.js`、`web/wiki.js`、`web/arena.js`、`web/style.css`、`web/wiki.css`、`web/data.js`、`web/wiki_data.js`、`web/codex_data.js`。
3. **同步最新立绘/精灵美术资产**：等主仓库 `main` 的画图批次提交后，在 `yishizhizun-game` 执行：
   ```bash
   cd /Users/kunli/Documents/Repos/yishizhizun-game
   git merge main
   ```
   因游戏代码仅新增 `index.html`、`worker/`、`docs/GAME_HANDOFF.md`、`web/game.html`、`web/game/*` 与 3 个 vendor JS，合并零冲突。
4. **验证底线**：每次改动 JS 后必跑：
   ```bash
   for f in web/game/*.js; do node --check "$f" || exit 1; done
   ```

---

## 三、架构与文件地图

采用 **方案 B 混合架构**：`DOM + CSS`（界面/卷轴/排版）+ `Leaflet L.CRS.Simple`（大地图/L2 内图）+ `PixiJS v7`（透明 WebGL 战斗特效层）+ `GSAP 3.12.5`（转场/受击抖动/冲刺/飘字）+ `Howler.js 2.2.4`（程序化 WAV Blob 音效与循环古琴）。全部依赖本地化在 `web/vendor/`，**零外链运行时依赖**。

### 关键文件清单

| 路径 | 全局对象 | 职责 |
|---|---|---|
| `index.html` | — | 工作区默认入口，跳转至 `web/game.html` |
| `web/game.html` | — | 主页面容器：Title Screen、HUD、四场景、抽屉、弹窗、浮层、脚本加载顺序 |
| `web/game/tokens.css` | — | 宋画卷轴暗金玄墨 Design Tokens |
| `web/game/shell.css` | — | 顶/底 HUD、广场、地图、命格/装备行囊、`#codexOverlay` 样式 |
| `web/game/battle.css` | — | 演武舞台、透明 Pixi 层、双血条/五部位/式珠、技能条与战报竹简 |
| `web/game/title.css` | — | 全屏片头主界面与 3 步创角样式 |
| `web/game/audio.js` | `window.GameAudio` | Howler + 纯 JS 16-bit PCM WAV Blob（`guqin`/`page`/`slash`/`thunder`/`guard`/`merit`） |
| `web/game/fx.js` | `window.GameFX` | 透明 PixiJS v7 特效层（WebGL 不可用自动降级）+ GSAP + Howler 联动总线 |
| `web/game/items.js` | `window.GameItems` | 映射 `CODEX_DATA.arsenal` 共 331 条道具（武器/护甲/秘宝/饰品/面具/丹药/干粮/道具） |
| `web/game/state.js` | `window.GameState` | 响应式全局状态（双货币、行囊、7 槽装备、4 快捷格、功法 4+1、突破、任务统计） |
| `web/game/save.js` | `window.GameSave` | 浏览器 UID（`ys_uid_v1`）、本地档（`ys_save_v1`）、Cloudflare 防抖云同步、冲突处理 |
| `web/game/title.js` | `window.GameTitle` | 片头主界面（继续修行 / 新开一世 / 读档与云同步 / 自由演武与典籍 / 设置） |
| `web/game/hud.js` | `window.GameHUD` | 顶/底栏 HUD、队伍抽屉、卷轴事件弹窗、Toast、典籍/舆图卷轴浮层 |
| `web/game/hub.js` | `window.GameHub` | 六道轮回广场（旋转六道轮盘、3 人小队、任务竹简、善功兑换阁） |
| `web/game/map.js` | `window.GameMap` | Leaflet 真实界（110+ POI + 路网最短路径赶路）与 28 张 L2 内图探索 |
| `web/game/combat_engine.js` | `window.GameCombatEngine` | 无头太吾回合内核（七境倍率、五部位权重、三兵距、6 珠式、护体反震、轻灵闪避、封穴） |
| `web/game/battle.js` | `window.GameBattle` | 演武台 UI、招式/换兵/服药/撤退、调用 `GameFX` 与写回伤势/掉落/结算 |
| `web/game/events.js` | `window.GameEvents` | 路遇随机奇遇 + L2 客栈/药铺/商行/任务首领事件工厂 |
| `web/game/codex.js` | `window.GameCodex` | 命格舱 4 页签：行囊装备 / 功法突破 / 神兵典籍 / 同行小队（3 人） |
| `web/game/main.js` | `window.GameRouter` / `window.Game` | 启动流程、墨幕转场路由、首次交互解锁古琴 BGM |
| `worker/src/index.js` | — | Cloudflare Worker ES Module 云存档 API |
| `worker/wrangler.jsonc` | — | Wrangler 配置（含真实 KV namespace ID 与 observability） |

---

## 四、Cloudflare Worker + KV 云存档信息

- **线上 Worker 地址**：`https://yishizhizun-save.try7loving.workers.dev`
- **Cloudflare Account ID**：`0b1d154227ab1748885e6a189b144e9b`（`try7loving@gmail.com`）
- **Worker 名称**：`yishizhizun-save`
- **KV 绑定名 / 命名空间**：`SAVE_KV` → `yishizhizun_saves`（ID：`3e4be8ae9f99405683117fc367e1dbbb`）
- **单份存档大小上限**：`256 KB`
- **接口说明**：
  - `GET /api/health` → `{ ok: true, service: "yishizhizun-save", ts }`
  - `POST /api/uid` → `crypto.getRandomValues()` 生成 `YS-XXXX-XXXX`，返回 `{ ok: true, uid }`
  - `GET /api/save/:uid` → `{ ok: true, save }` 或 `404`
  - `PUT /api/save/:uid` → 请求体 `{ rev, ts, summary, state, force }`；若 `existing.rev > incomingRev && !force` 返回 `409 { ok: false, conflict: true, remote }`；否则写入 KV 返回 `{ ok: true, uid, rev, ts }`。

### 本地预览与重新部署命令

```bash
# 本地预览（注意避开主仓库占用的 8789 端口）
python3 -m http.server 8790 -d /Users/kunli/Documents/Repos/yishizhizun-game
# 访问：http://127.0.0.1:8790/

# 验证云存档后端健康
curl -sS https://yishizhizun-save.try7loving.workers.dev/api/health

# 若未来修改了 worker/src/index.js（需本机登录 wrangler）
cd /Users/kunli/Documents/Repos/yishizhizun-game/worker && npx wrangler deploy
```

---

## 五、核心扩展约定（不要破坏）

1. **新模块继续用 IIFE 挂 `window.*`**，不要改造成 ES module `import/export`（确保 `game.html` 可直接在任意静态托管打开）。
2. **数据与状态解耦**：不要在 `battle.js` / `map.js` / `hub.js` 里硬编码角色名或静态价格，尽量走 `GameState`、`GameItems`、`WORLD_DATA`、`WIKI_DATA`、`CODEX_DATA`。
3. **演出统一走 `GameFX.play(kind, opts)`**：新增招式/奇遇特效时在 `fx.js` 扩展 `kind`，不要在场景文件里直接 `new PIXI.Graphics`。
4. **存档兼容**：在 `GameState` 新增字段时，务必在 `state.js` 归一化逻辑与 `save.js` 的 `loadLocal()` 中给出默认值，确保老 UID 云存档可平滑升级。
5. **无 `id` 的百科条目**：沿用 `medicine:<name>` / `item:<name>` / `food:<name>` 复合 ID。

---

## 六、下一阶段给 Grok Bot 的 P1 / P2 迭代清单

### P1（显著提升游戏性与耐玩度）
1. **接入更多轮回任务与 8 卷大劫推进**：把 `hub.js` 中 4 条敕令扩展成数据驱动 `web/game/missions.js`（覆盖少林/茂陵/长乐/神都/琅琊/西域/诸天小世界 15–25 条任务，分 1–8 卷逐步解锁，每完成 2–3 条任务推进一卷并改变大地图势力/推荐境界）。
2. **三人小队参战与替补/合击**：当前仅主角个人上阵 `battle.js`，可扩展为 3 人轮战或援护技（队友气血、伤势与装备各自独立）。
3. **深化 28 张 L2 内图与 `WORLD_DATA.pois[].loot` 掉落**：为每张 L2 标注专属首领、隐藏宝箱、门派拜师事件；按 `poi.faction` 与声望解锁折扣/秘籍。
4. **数值平衡与可读性打磨**：校准 7 境倍率与 331 件道具的攻防/回血曲线，补强「封穴 / 破绽 / 变招」的中文提示与战后战利品结算卡。
5. **多存档槽位与每日种子挑战**：基于确定性 PRNG 种子实现「每日轮回试炼」与静态分享码（压缩种子 + 选择）。

### P2（体验与视觉进阶）
1. **PixiJS 特效升级**：为刀/剑/枪/雷/佛印/魔气/冰霜设计差异化粒子与屏幕震动曲线。
2. **移动端响应式与触摸优化**：优化 390px 窄屏下的演武台、paper-doll 装备栏与 L2 抽屉交互。
3. **GitHub Pages 游戏版独立发布**：如需上线公网，在 `scripts/build_dist.py` 中把 `web/game.html`、`web/game/*` 与新 vendor JS 纳入打包列表，再合入 `main`。

---

## 七、可直接复制给 Grok Bot 的启动提示词

```text
请先完整阅读 /Users/kunli/Documents/Repos/yishizhizun-game/docs/GAME_HANDOFF.md，严格遵守工作区隔离规则（仅修改 /Users/kunli/Documents/Repos/yishizhizun-game 分支 feat/web-game，绝对不要改动 /Users/kunli/Documents/Repos/yishizhizun-world-map）。

当前游戏已完成 Title Screen、浏览器 UID + Cloudflare KV 云存档、331 道具映射与 7 槽装备行囊、4+1 功法突破、真·太吾演武内核、双货币赶路与 L2 服务闭环。

请你按 P1 优先级开始下一轮迭代：
1. 新建数据驱动的 web/game/missions.js，把轮回广场任务扩展为 12–16 条覆盖真实界与 L2 内图的多阶段任务，并支持「卷次推进」；
2. 跑通完整的任务结算 → 掉落装入行囊 → 突破境界 → 自动同步 Cloudflare 云存档；
3. 每次修改后运行 node --check web/game/*.js，并用本地服务 http://127.0.0.1:8790/ 做无报错实测后再提交到 feat/web-game。
```
