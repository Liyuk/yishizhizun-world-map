# 《一世之尊》Web 游戏三层架构规范与专家评审报告

> 角色：独立游戏引擎架构师（乌贼团队技术评审标准）
> 评审基线：`feat/web-game` @ `4da989c`（`feat/arch-review` 分支，只读评审 + 规范 + 自动化校验，未改动游戏运行时）
> 配套门禁：`scripts/check_layers.mjs` + `scripts/layer_baseline.json`（与 `scripts/check_boundaries.mjs` 并行执行）

---

## 1. 一句话评审结论

**三层分层（引擎层 → 能力层 → 游戏表现层）完全合理，切中纯原生零构建 Web 游戏的复杂度上限；但当前代码并非真正的三层，而是「底层干净、中层和顶层糊成一团」的伪三层——`engine/`（9 文件 / 0 违规）已立住，但能力层 21 个文件里有 19 个存在串层，累计 224 处反向依赖/DOM 污染，导致无头引擎被迫平行重写了一套简化规则。**

---

## 2. 全仓代码盘点与三层归属表

本次扫描覆盖 `engine/`、`web/game/`、`tools/mcp/` 共 **43 个 JS/MJS 文件（28,166 行）** 与 **14 个 CSS 文件（9,531 行）**（不含只读原著舆图百科 `web/data.js`、`web/wiki_data.js`、`web/index.html`、`web/wiki.html`）。

### 2.1 三层规模与违规总览

| 分层 | 文件数（JS） | 代码行数（JS） | 另含资产/样式 | 现存违规基线 | 健康度 |
|---|---:|---:|---|---:|---|
| **1. 引擎层（含薄 Server / Headless）** | 9 | 2,644 | — | **0** | 优（零 IP、零 DOM） |
| **2. 能力层（玩法系统与规则）** | 21 | 17,341 | `data/game_*.json` | **224** | 差（19/21 文件串层） |
| **3. 游戏表现层（UI / 渲染 / 音频）** | 13 | 8,181 | 14 CSS（9,531L）+ `game.html` | **8** | 中（4 处越过适配层直调 Vendor，另有业务逻辑渗入） |
| **合计** | **43** | **28,166** | 9,531L CSS | **232** | — |

### 2.2 全文件归属与串层盘点

#### 一、引擎层（`engine`：9 文件，2,644 行，0 违规）

| 当前路径 | 行数 | 职责 | 目标位置 | 备注 |
|---|---:|---|---|---|
| `engine/index.js` | 84 | 引擎统一门面 `EngineCore` | 保持 | 存在 `type="module"` 异步加载竞态（见 P0-1） |
| `engine/core/rng.js` | 143 | 确定性伪随机源 | 保持 | 干净 |
| `engine/core/plugin_host.js` | 147 | 标准化插件钩子宿主 | 保持 | 干净，但业务系统接入率低 |
| `engine/core/signal_bus.js` | 150 | 信号事件总线 | 保持 | 干净，尚未替代反向全局调用 |
| `engine/core/world_sim.js` | 279 | 通用 NPC 游历模拟 | 保持 | 干净 |
| `engine/core/quest_engine.js` | 362 | 4 动作通用任务状态机 | 保持 | 干净 |
| `engine/save/schema.js` | 251 | 存档版本 `schemaVersion: 3` 与迁移链 | 保持 | 干净 |
| `engine/headless/runner.js` | 644 | 纯 Node 无头会话运行器 | 引擎最底层 Runtime | 存在与浏览器玩法逻辑双轨漂移（见 P0-2） |
| `tools/mcp/server.mjs` | 584 | 纯 Node stdio MCP 宿主服务 | 引擎最底层 Host（可保留 `tools/mcp/`） | 归属引擎层薄 Server，见第 4.1 节 |

> 注：当前位于能力层的 `calendar.js`（154L）、`event_engine.js`（202L，剥离 HUD/Router 后）及 `save.js` 的存储驱动部分，本质属于引擎基础设施，列在 R2 阶段下沉。

#### 二、能力层（`capability`：21 文件，17,341 行，224 处违规）

| 当前路径 | 行数 | DOM | Vendor | 反向调表现层 | `Math.random` | 目标位置 |
|---|---:|---:|---:|---:|---:|---|
| `web/game/services.js` | 2,516 | 0 | 0 | **36** | **5** | 拆分至 `web/game/systems/settlement/` + UI 迁出 |
| `web/game/state.js` | 1,835 | 0 | 0 | **2** | 0 | `web/game/systems/state.js`（剥离 12 处反向系统依赖） |
| `web/game/missions.js` | 1,823 | 0 | 0 | **15** | 1 | `web/game/systems/missions.js` |
| `web/game/taiko_systems.js` | 1,568 | **8** | 0 | **10** | 1 | 拆分为 `systems/taiko.js` + `ui/taiko_view.js` |
| `web/game/trade.js` | 1,172 | **7** | 0 | 2 | 1 | 拆分为 `systems/trade.js` + `ui/trade_modal.js` |
| `web/game/combat_engine.js` | 979 | 0 | 0 | 1（`GameDevCheats`） | 1 | `web/game/systems/combat_engine.js`（较干净） |
| `web/game/items.js` | 962 | 0 | 0 | 0 | 1 | `web/game/systems/items.js`（较干净） |
| `web/game/story_director.js` | 894 | 0 | 0 | 1 | 0 | `web/game/systems/story_director.js` |
| `web/game/relations.js` | 870 | **14** | 0 | **4** | **5** | 拆分为 `systems/relations.js` + `ui/relations_view.js` |
| `web/game/save.js` | 702 | **6** | 0 | **15** | 1 | 存储驱动下沉 `engine/save/`，弹窗迁至 `ui/save_modal.js` |
| `web/game/events.js` | 701 | 0 | 0 | **9** | **3** | `web/game/systems/events.js` |
| `web/game/weather.js` | 654 | **16** | 0 | **4** | **7** | 拆分为 `systems/weather.js` + `ui/weather_fx.js` |
| `web/game/talents.js` | 600 | 0 | 0 | 0 | 0 | `web/game/systems/talents.js`（**全仓能力层标杆**） |
| `web/game/achievements.js` | 499 | **13** | 0 | 2 | 0 | 拆分为 `systems/achievements.js` + `ui/achievement_toast.js` |
| `web/game/visible_foes.js` | 494 | 0 | **2（Leaflet）** | **7** | 0 | 拆分为 `systems/visible_foes.js` + 地图图层渲染器 |
| `web/game/doudizhu_rules.js` | 307 | 0 | 0 | 0 | 0 | `web/game/systems/doudizhu_rules.js`（**纯规则标杆**） |
| `web/game/event_engine.js` | 202 | 0 | 0 | 3 | 0 | 去 HUD/Router 后下沉 `engine/core/event_engine.js` |
| `web/game/world_roam.js` | 184 | 1 | 0 | 0 | 0 | `web/game/systems/world_roam.js` |
| `web/game/calendar.js` | 154 | 0 | 0 | 0 | 0 | 下沉 `engine/core/calendar.js` |
| `web/game/battle_modes.js` | 133 | **15** | 0 | 3 | 0 | 拆分为注册表（`systems/`）+ 选择器弹窗（`ui/`） |
| `web/game/game_interiors.js` | 92 | 2 | 0 | 0 | 0 | `web/game/systems/game_interiors.js` |

#### 三、游戏表现层（`presentation`：13 JS 文件 8,181 行 + 14 CSS 9,531 行，8 处违规）

| 当前路径 | 行数 | 直接调用 Vendor | 引用全局数 | 越界问题 | 目标位置 |
|---|---:|---|---:|---|---|
| `web/game/codex.js` | 1,621 | — | 12 | 卷轴巨石，10 页签塞在单文件 | 拆分为 `ui/codex/` 按页签分模块 |
| `web/game/battle.js` | 1,348 | **GSAP（4 处）** | **17** | 混入战后赏银/物品/成就/钩子结算 | 规则迁入 `systems/battle_flow.js`，视图留 `ui/battle_view.js` |
| `web/game/map.js` | 1,049 | Leaflet（核心适配器） | **14** | 混入天气判定与货险触发编排 | 仅保留地图渲染，赶路编排迁 `systems/travel.js` |
| `web/game/title-ambience.js` | 785 | Canvas2D | 0 | 14 处 `Math.random`（纯视觉粒子，可豁免） | `web/game/ui/title_ambience.js` |
| `web/game/title.js` | 666 | **Howler（1 处）** | 11 | 直接调 Howler；开局数值拼装偏重 | `web/game/ui/title.js` |
| `web/game/doudizhu.js` | 584 | — | 6 | 依赖 `GameDevCheats` 与 1 处 `Math.random` | `web/game/ui/doudizhu_view.js` |
| `web/game/hud.js` | 517 | **GSAP（2 处）** | 13 | 把 `GameDevCheats` 挂全局且被战斗反向读 | `web/game/ui/hud.js`（调试抽屉拆为 `ui/dev_drawer.js`） |
| `web/game/hub.js` | 362 | — | 7 | 尚可 | `web/game/ui/hub.js` |
| `web/game/fx.js` | 333 | Pixi + GSAP（适配器） | 2 | 收拢为唯一动画/粒子适配层 | `web/game/ui/adapters/fx_adapter.js` |
| `web/game/ui_controls.js` | 303 | — | 0 | **全仓 UI 层标杆**（0 依赖） | 扩展为 `web/game/ui/components.js` |
| `web/game/audio.js` | 300 | Howler + WebAudio（适配器） | 1 | 直接读 `GameState.get()`，应由外部传入配置 | `web/game/ui/adapters/audio_adapter.js` |
| `web/game/icons.js` | 169 | — | 0 | 干净 | `web/game/ui/icons.js` |
| `web/game/main.js` | 144 | **GSAP（1 处）** | 14 | 转场动画直接调 GSAP，应走 `fx` 适配器 | `web/game/ui/router.js` + 启动入口 |

---

## 3. Top 10 严重架构问题（按严重度排序）

### P0-1：`engine/index.js` 的 ESM 异步加载与同步脚本存在启动竞态
- **证据**：`web/game.html:91` 使用 `<script type="module" src="../engine/index.js?v=1"></script>`，而第 92–123 行全部是普通同步 `<script>`。
- **危害**：HTML 规范规定 `type="module"` 默认等价于 `defer`，它在所有普通 `<script>` 解析执行完毕后才运行。这意味着 `state.js`、`taiko_systems.js`、`world_roam.js`、`save.js` 在顶层 IIFE 初始化时读到的 `window.EngineCore` 恒为 `undefined`，任何在加载期注册钩子或读取 `EngineCore` 的代码都会静默退化，且依赖加载时机极度脆弱。
- **修复**：给浏览器端提供一个极薄的同步包装（或在 `game.html` 中让业务脚本统一在 `DOMContentLoaded` / `EngineBoot.ready()` 中初始化，或将所有脚本统一加 `defer` 保证模块图按声明顺序在 `DOMContentLoaded` 前执行完毕）。

### P0-2：`engine/headless/runner.js` 与浏览器玩法存在「双轨规则漂移」
- **证据**：`engine/headless/runner.js:10-240` 只导入了 `engine/core/*`，完全未加载 `web/game/combat_engine.js`、`trade.js`、`state.js`、`taiko_systems.js`，而是在 `createSession()` 内自行实现了一套简化的战斗、跑商、赶路与事件结算。
- **危害**：AI 通过 `tools/mcp/server.mjs` 跑出的数值、掉率、跑商利润和网页玩家玩到的**不是同一套规则**。虽然共享 `engine/save/schema.js` 存档格式，但 AI 代管玩法越深，两边状态漂移越严重。根因正是能力层混入了 224 处 DOM/表现层依赖，导致 Node 根本无法 `import` 能力层。
- **修复**：R1/R2 清理能力层的 DOM 与表现层调用后，让纯 JS 能力层模块（先从 `talents.js`、`combat_engine.js`、`trade.js` 核心公式开始）同时支持浏览器与 Node ESM 导入，`runner.js` 逐步改为直接驱动同一套能力层规则。

### P0-3：能力层严重反向依赖表现层与 DOM（224 处违规，19/21 文件不纯）
- **证据**：
  - `web/game/services.js:59,184,348,422,426`（36 处直接调 `GameHUD` / `GameRouter` / `GameMap`）
  - `web/game/missions.js:1513,1522,1523,1596,1626`（15 处直接调 `GameHUD` / `GameRouter`）
  - `web/game/weather.js:436,472,532,539`（16 处直接操作 `#scene-map`、`#weatherAtmosphere` Canvas 与 `GameHUD.renderTopbar`）
  - `web/game/battle_modes.js:32,52,57,89,95`（15 处直接创建 DOM 选择弹窗）
  - `web/game/relations.js:37,392,644,746,769`（14 处 DOM + 直接操作 `#gameScroll`）
  - `web/game/achievements.js:198-216,240-241`（13 处直接插 DOM 横幅 + 调 `GameAudio`）
  - `web/game/taiko_systems.js:52,151,294,1119-1393`（10 处调 HUD/Codex/Router + 8 处 DOM）
  - `web/game/visible_foes.js:289,313,370,404,410`（直接调 Leaflet `window.L.marker` + HUD/Audio/Router）
- **危害**：能力层无法独立单测、无法被无头引擎复用、改一次 UI 布局就会炸掉玩法逻辑。
- **修复**：能力层只允许通过 `EngineCore.bus.emit("ui:toast" | "ui:modal" | "scene:go" | "audio:sfx", payload)` 发出意图信号，或返回纯数据描述对象，由表现层订阅渲染。

### P0-4：`web/game/state.js` 反向依赖 12 个玩法系统与 UI，形成上帝环状依赖
- **证据**：`web/game/state.js:316-367,717-724,805,967-997,1112,1170,1215-1218,1375,1460` 直接硬编码调用 `GameTalents`、`GameStoryDirector`、`GameTaiko`、`GameWeather`、`GameTrade`、`GameAudio.play("heal")`（L1170）、`GameHUD.toast`（L1218）。
- **危害**：任何新玩法系统（包括当前并行的 timeline / travel / town）想挂载属性修正、背包校验或状态初始化，都被迫去改 `state.js`，导致所有分支高频冲突且形成双向循环依赖。
- **修复**：在 `state.js` 内只保留通用状态读写与 `EngineCore.plugins` 钩子点（`onStateInit`、`onStatAggregate`、`canAddItem`、`canLearnManual`、`onHeal`），各玩法系统通过插件注册，彻底反转依赖方向。

### P1-5：`web/game/services.js`（2,516 行）超级巨石
- **证据**：`web/game/services.js` 单文件 2,516 行，引用 12 个全局模块，同时承担：据点服务定义、衣食住行锚点、少林 15 座建筑、28 张 L2 建筑交互、卷三至卷八主线/支线推进、弹窗 HTML 拼装与路由跳转。
- **危害**：可读性与可维护性跌破红线，任何主线或据点迭代都在同一个 2,500 行文件里抢修改权。
- **修复**：先按「数据表（建筑/服务配置）」与「动作处理器（纯规则）」剥离，再按领域拆为 `settlement_services.js`、`building_actions.js`、`chapter_services.js`，所有弹窗按钮回调只返回动作 ID，由表现层统一绑定点击。

### P1-6：`web/game/relations.js` 运行时 Monkey-Patching 覆写核心全局方法
- **证据**：`web/game/relations.js:646-668` 覆写 `window.GameHUD.openEventModal`，并在文件末尾拦截修改 `GameServices`、`GameEvents`、`GameMap`。
- **危害**：隐式强依赖 `web/game.html` 中 `<script>` 的最后加载位置（第 123 行）；一旦第二个系统（如 `town` 或 `travel`）也用 monkey-patch 覆写同一个方法，就会形成不可追踪的洋葱调用链。
- **修复**：废除 monkey-patch，在 `EngineCore.plugins` 增加 `onModalBeforeOpen`、`onBuildingActionsBuild`、`onTravelCheck` 标准钩子，让 `relations.js` 正规注册。

### P1-7：表现层承载业务结算与作弊全局倒灌
- **证据**：
  - `web/game/battle.js:865-977` 在 UI 视图层里直接发放战后赏银、物品、触发 `GameAchievements.recordBattle` 和 `onBattleStart/End` 插件钩子，引用多达 17 个全局；
  - `web/game/map.js:214,858-866` 在地图渲染文件里编排天气修正与商货劫道触发；
  - `web/game/hud.js:442-495` 把 `window.GameDevCheats` 定义在 HUD 调试面板里，再由能力层的 `combat_engine.js:609` 和 `doudizhu.js:483` 反向读取。
- **危害**：表现层一改界面逻辑就会漏发奖励或跳过成就；作弊开关属于运行时配置，不应挂在 HUD 上。
- **修复**：把战后结算与赶路编排抽成能力层纯函数 `BattleFlow.resolveResult()` / `TravelFlow.step()`；`GameDevCheats` 下沉到 `EngineCore` 运行时配置或 `state.js` 的 `runtimeFlags`（默认关闭且不写入正式存档）。

### P1-8：图形/音频 Vendor 散落直调，适配边界失守
- **证据**：
  - Leaflet 被 `map.js` 和能力层的 `visible_foes.js:404,410` 直接调用；
  - GSAP 散落在 `fx.js`、`battle.js:313-320`、`hud.js:292-296`、`main.js:90`；
  - Howler 散落在 `audio.js` 和 `title.js:429`；
  - `audio.js:231` 直接读 `GameState.get()` 决定 BGM。
- **危害**：更换动效、静默测试或无头运行时，必须到处加 `if (window.gsap)` / `if (window.L)` 防御代码。
- **修复**：见第 4.2 节薄适配层方案，强制表现层其他文件只能通过 `fx` / `audio` / `map` 适配层访问 Vendor（已纳入 `check_layers.mjs` 的 `pres:vendor-outside-adapter` 规则）。

### P1-9：能力层残留 27 处 `Math.random()`，破坏可复现性
- **证据**：`weather.js`（7 处，L455+）、`relations.js`（5 处，L473+）、`services.js`（5 处，L938+）、`events.js`（3 处，L107+）、`combat_engine.js:142`、`items.js:840`、`missions.js:1442`、`save.js:184`、`taiko_systems.js:1191`、`trade.js:820`。
- **危害**：同一种子下战斗暴击、天气变化、路途事件和关系互动无法复现，属性测试与 Bug 回放价值大打折扣。
- **修复**：统一收口到 `EngineCore.rng`（或按领域派生子流 `rng.fork("combat")`），`check_layers.mjs` 已设为基线只减不增。

### P2-10：存档持久化混写 + UI 组件复用率不足
- **证据**：
  - `web/game/save.js`（702 行）把 `localStorage` 读写、旧档迁移、槽位弹窗 DOM（6 处）与刷新 `GameTitle`/`GameHUD`（15 处）绑死；
  - `web/game/ui_controls.js`（303 行，0 依赖）质量很高，但仅覆盖基础表单控件（下拉/开关/滑条/确认框），`codex.js`（1,621 行）与各系统仍大量手写拼接 `innerHTML` 卡片、页签和弹窗。
- **修复**：`save.js` 拆出纯存储适配器（`StorageDriver`，浏览器用 `localStorage`，Node/MCP 用 `fs`，共用同一套 `SaveManager`）；`ui_controls.js` 渐进扩展 Modal / Drawer / Tabs / Card / Toast 统一原语。

---

## 4. 三大核心架构决策

### 4.1 Server / Headless 归属定论：**归属引擎层最底层（Runtime / Host 子层），不归能力层**

老板提出“最底下有很薄的 server 层，或者 server 也可能算能力层”。架构评审明确裁定：**归属引擎层的最底层（Runtime / Host Adapter）**，理由三条：
1. **零 IP 属性**：`engine/headless/runner.js`（会话调度、时钟、内容包加载）和 `tools/mcp/server.mjs`（stdio JSON-RPC 协议、存档文件读写、工具鉴权）本身不包含任何《一世之尊》规则，换成任何武侠/仙侠内容包都可直接复用。
2. **控制反转方向**：依赖方向必须是「能力层跑在 Runtime 上，而不是 Runtime 被能力层调用」。浏览器（`web/game.html` + `localStorage`）与无头服务端（`runner.js` + `mcp/server.mjs` + `fs`）是对等的两种 **引擎宿主（Host）**，都在最底层提供 I/O、时钟和存档持久化。
3. **防止双轨漂移**：如果把 server 划成能力层，开发者就容易在 `mcp/server.mjs` 或 `runner.js` 里顺手写一套“专给 AI 用的简化玩法规则”（现状已经踩了这个坑）。把 server 钉死在引擎宿主层，就能用自动化门禁禁止它写任何游戏数值规则，逼迫它只调用中间能力层的公开接口。

### 4.2 图形 / 音频 / 输入封装方案：**极薄适配层，拒绝重型抽象**

严守零构建与现有 4 个本地 Vendor（Leaflet / Pixi / GSAP / Howler），**不引入新框架、不做过度设计**：

| 领域 | 是否建适配层 | 具体边界与职责 |
|---|---|---|
| **图形与动效** | **薄封装（合并在表现层 Adapters）** | 不另造一套通用 Canvas/WebGL 引擎（过度设计）。将现有 `fx.js` 收口为唯一 **GSAP + Pixi 动效适配层**（暴露 `tween` / `transition` / `spawnVfx` / `shake`），`battle.js`、`hud.js`、`main.js` 禁止再直接写 `window.gsap`。将 `map.js` 收口为唯一 **Leaflet 地图适配层**，对外提供 `registerMarkerLayer(layerId, provider)`，让 `visible_foes.js` 和未来的 `town` 只传坐标数据对象，不再直接调 `L.marker`。 |
| **音频** | **薄封装（纯事件驱动）** | `audio.js` 收口为唯一 **Howler + WebAudio 适配层**，删除 `title.js:429` 对 `Howler` 的直接调用；删除 `audio.js:231` 对 `GameState.get()` 的反向读取，改为订阅 `EngineCore.bus` 的 `scene:changed` / `audio:sfx` / `audio:bgm` 信号。无头模式下只需不挂载该适配层即可静默运行。 |
| **输入与控件** | **不单建引擎层 Input，收口至 UI 组件库** | 本作是点击/回合/经营向 Web 游戏，没有帧同步手柄/摇杆需求，建 `engine/input/` 属于过度设计。统一将热键（ESC/快捷键）收口在 `main.js` 路由层，将交互控件统一扩展至 `ui_controls.js`（Modal / Tabs / Toast / Drawer / Confirm / CustomSelect）。 |

### 4.3 能力层横向解耦规则

- **禁止横向直调形成环**：能力层模块之间允许**单向读取只读静态目录**（如任何系统都可读 `items.js`、`calendar.js`、`talents.js` 纯查询），但**跨系统联动（如战斗结束触发成就、关系网、杀业、任务进度）必须走 `EngineCore.bus` 或 `EngineCore.plugins` 钩子**。
- **禁止能力层感知 UI**：能力层函数只做两件事——**变更状态** 与 **返回结构化结果 / 发出语义信号**（例如 `{ ok: true, toast: "购入商货", events: [...] }` 或 `bus.emit("ui:toast", ...)`）。由表现层决定用什么弹窗、播什么音效、切什么页面。

---

## 5. 三层依赖规则与目标目录规范

### 5.1 严格依赖方向（只允许自上而下）

```
┌──────────────────────────────────────────────────────────┐
│  3. 游戏表现层 (Presentation / UI)                        │
│     web/game/ui/*  +  *.css  +  web/game.html            │
│     允许调用：能力层公开 API、表现层 Adapters、EngineCore.bus │
│     禁止：直接改写 state 核心数值字段、写战斗/经济公式       │
└───────────────────────────┬──────────────────────────────┘
                            │ 只调公开 API / 订阅 SignalBus
                            ▼
┌──────────────────────────────────────────────────────────┐
│  2. 能力层 (Capability / Systems + Content Data)         │
│     web/game/systems/*  +  data/game_*.json              │
│     允许调用：EngineCore (rng/bus/plugins/quest/sim/save)  │
│     禁止：DOM、localStorage、Leaflet/Pixi/GSAP/Howler、   │
│           任何表现层全局 (GameHUD/Router/Map/Audio...)、  │
│           Math.random()                                  │
└───────────────────────────┬──────────────────────────────┘
                            │ 注册插件 / 派发信号 / 读 RNG
                            ▼
┌──────────────────────────────────────────────────────────┐
│  1. 引擎层 (Engine Core + Thin Server / Headless Host)   │
│     engine/core/*  +  engine/save/*  +  engine/headless/*│
│     +  tools/mcp/server.mjs                              │
│     禁止：《一世之尊》专有名词、引用 web/ 或 data/、       │
│           DOM、Vendor、window.Game*、Math.random()        │
└──────────────────────────────────────────────────────────┘
```

### 5.2 渐进目标目录结构（不搞一次性搬家）

为避免与并行玩法线大面积冲突，采用「**新文件直接落目标目录，老文件按 R1/R2/R3 分批迁入并保留 `game.html` 加载顺序兼容**」的渐进策略：

```
engine/                      # 1. 引擎层（零 IP，可独立复用）
  index.js                   #    门面（修复同步/defer 加载竞态）
  core/                      #    rng, signal_bus, plugin_host, quest_engine, world_sim, (+calendar, event_engine)
  save/                      #    schema.js, (+save_manager.js 存储无关存档管理器)
  headless/                  #    runner.js（改为驱动真实能力层）
tools/mcp/                   #    server.mjs（引擎薄 Server Host）

data/                        # 2a. 游戏专属内容数据（严禁回写 web/data.js & web/wiki_data.js）
  game_*.json

web/game/
  systems/                   # 2b. 能力层（纯 JS，零 DOM，Node/浏览器双栖）
    state.js, items.js, talents.js, combat_engine.js, trade.js,
    missions.js, story_director.js, relations.js, taiko_systems.js,
    achievements.js, weather.js, visible_foes.js, world_roam.js,
    timeline.js, travel.js, town.js ...
  ui/                        # 3. 表现层（仅浏览器）
    adapters/                #    map_adapter.js (Leaflet), fx_adapter.js (Pixi/GSAP), audio_adapter.js (Howler)
    components.js            #    由 ui_controls.js 演进的青烟墨玉组件库
    hud.js, router.js, title.js, hub.js, battle_view.js, codex/* ...
```

---

## 6. 乌贼团队架构评审检查清单（固定工作流标准）

> 按老板要求：**每个大需求开工前**过 A 关，**每轮大任务提交 PR 前**过 B 关。未通过禁止提交 PR。

### A. 大需求开工前（架构思考 5 问）
1. **归属定位**：新增文件分别属于 `engine` / `capability` / `presentation` 哪一层？是否已在设计中拆开「纯规则逻辑」与「UI 渲染」？
2. **数据隔离**：新数据是否全部放在 `data/game_*.json` 或 `assets/game/`？是否 0 触碰舆图百科 7 个受保护文件？
3. **联动方式**：与已有系统联动是否通过 `EngineCore.bus` / `EngineCore.plugins` 钩子？是否避免修改 `state.js` 内部或 monkey-patch 其他模块？
4. **可复现性**：随机逻辑是否全部走 `EngineCore.rng`？存档字段是否向下兼容 `schemaVersion`？
5. **UI 复用**：是否复用 `ui_controls.js` 控件？是否避免了原生 HTML 控件和直接调用 GSAP/Leaflet/Howler？

### B. 大任务提交 PR 前（自动化门禁 + 人工核查）

**第一步：必跑命令（全部 exit 0 才算通过）**
```bash
node scripts/check_boundaries.mjs                 # 1. 引擎零 IP + 舆图百科纯净 + 无 data/novel/
node scripts/check_layers.mjs                     # 2. 三层归属全登记 + 串层违规不高于基线
npx -p typescript tsc -p jsconfig.json --noEmit   # 3. 引擎与脚本类型检查 0 退化
python3 scripts/validate_game_graph.py            # 4. 游戏图谱与数据一致性校验
python3 scripts/build_dist.py                     # 5. 静态打包 0 缺链
```

**第二步：一票否决红线（命中任一条直接打回）**
- 新增 JS 文件未在 `scripts/check_layers.mjs` 的 `LAYER_MAP` 登记；
- 任一文件的分层违规计数高于 `scripts/layer_baseline.json`；
- `engine/` 下出现任何专有名词、DOM API、Vendor 或 `window.Game*`；
- 能力层新代码出现 `document.`、`L.`、`PIXI.`、`gsap.`、`Howl`、`GameHUD`、`GameRouter` 或 `Math.random()`；
- 出现新的运行时 Monkey-Patching（覆写其他模块全局方法）；
- 隐私与版权扫描命中本地绝对路径、密钥或 `data/novel/` 正文。

---

## 7. 分批重构路线（R1 / R2 / R3）

> 原则：**绝不在并行玩法线（`timeline` / `travel` / `town`）合流前动老文件**。所有重构均在三条线合入 `feat/web-game` 并稳定后按批执行，每批独立可验收、不破可玩性。

### R1：止血与底座对齐（三条线合流后立刻执行，风险：低）
- **目标**：消除启动竞态与最危险的反模式，不搬家、不改目录。
- **动作**：
  1. 修复 `web/game.html:91` 的 `<script type="module">` 与同步脚本加载竞态（统一加 `defer` 或同步引擎桥接），确保 `EngineCore` 在所有业务脚本初始化前 100% 就绪。
  2. 将三条新合入分支的新文件全部登记到 `LAYER_MAP`，并确保它们 0 新增违规。
  3. 废除 `relations.js` 的 monkey-patching，改为向 `EngineCore.plugins` 注册标准钩子。
  4. 清理能力层全部 27 处 `Math.random()`，统一替换为 `EngineCore.rng`；将 `GameDevCheats` 从 `hud.js` 移出至运行时配置。
- **验证**：`check_layers.mjs` 基线从 232 降至 ≤ 190；Playwright 1440×900 主流程 + 战斗/跑商模拟 + `test_engine_properties.mjs` 全绿。

### R2：能力层去 DOM 与巨石拆解（R1 稳定后，风险：中）
- **目标**：把能力层 224 处违规清零至 < 30，让能力层真正脱离浏览器 DOM。
- **动作**：
  1. **拆 UI 尾赘**：把 `achievements.js`（横幅）、`weather.js`（Canvas 氛围）、`battle_modes.js`（模式选择器）、`trade.js`（商行弹窗）、`taiko_systems.js`（委托/门派弹窗）、`relations.js`（人脉页签）中的 DOM 渲染抽离到对应 UI 视图文件；`visible_foes.js` 改用 `map.js` 注册图层接口，移除直接调用 `L.marker`。
  2. **反转 `state.js` 依赖**：用 `EngineCore.plugins` 钩子替换 `state.js` 中对 `GameTrade/Taiko/Weather/Audio/HUD` 的 12 处硬编码调用。
  3. **拆 `services.js`（2,516L）**：分离数据表与纯动作函数，全部 `GameHUD`/`GameRouter` 调用改为派发 `EngineCore.bus` 信号。
  4. **下沉引擎基础设施**：`calendar.js`、去 UI 后的 `event_engine.js` 与 `save.js` 存储核心下沉至 `engine/`；`fx.js` / `audio.js` 收口掉表现层剩余 8 处越界 Vendor 调用。
- **验证**：`check_layers.mjs` 违规总计降至 < 30 并更新收紧 `layer_baseline.json`；`build_dist.py` 0 缺链；Playwright 全页签与存档互通实测全绿。

### R3：单轨无头引擎与目录归位（R2 稳定后，风险：中）
- **目标**：彻底消灭「浏览器 vs 无头/MCP」双轨规则漂移，完成物理目录归位。
- **动作**：
  1. 让纯 JS 能力层模块（`state` / `combat_engine` / `trade` / `missions` / `taiko` / `travel` / `town`）支持双端加载，`engine/headless/runner.js` 废弃自研简化规则，改为直接挂载真实能力层运行。
  2. 按目标结构将文件物理迁移至 `web/game/systems/` 与 `web/game/ui/`（含 `ui/adapters/` 与扩展后的 `ui/components.js`），同步更新 `web/game.html` 与 `LAYER_MAP`。
  3. `codex.js`（1,621L）按卷轴页签拆分，`battle.js`（1,348L）抽离结算逻辑至 `systems/battle_flow.js`。
- **验证**：`check_layers.mjs` 全仓 0 违规；`scripts/test_mcp.mjs` 实测 AI 通过 MCP 执行与浏览器完全一致的战斗/跑商/任务规则；全量 Playwright + 静态打包通过。
