# 《一世之尊》游戏引擎架构方案（ENGINE_ARCHITECTURE）

> 状态：方案稿，待老板审阅。本文只定架构与迁移路线，不改任何运行时代码。
> 基线：\`feat/web-game\` @ \`81f9bf1\`（跑商 / 天气 / 天赋 / 斗地主四条分支合并后）。
> 配套脚手架：\`scripts/check_boundaries.mjs\`（边界校验）、\`jsconfig.json\`（\`tsc\` 严格类型校验）。

---

## 0. 结论速览

1. **引擎与内容分离**：通用引擎放 \`engine/\`，不含任何《一世之尊》专有名词；《一世之尊》是第一个内容包，现有 \`data/\`、\`web/game/\` 中的题材内容逐步归入 \`content/yishizhizun/\`。
2. **舆图百科只读超集**：舆图（\`web/index.html\` + \`web/data.js\`）与百科（\`web/wiki.html\` + \`web/wiki_data.js\`）是原著蒸馏层，100% 遵循原著；游戏是它们的只读超集，游戏新增的据点、L2 内城、机制、同人原创内容只进游戏专属目录，绝不回写。
3. **零构建不变**：运行时仍是原生 \`<script>\` 顺序加载；类型靠 JSDoc + \`// @ts-check\`，只在开发与 CI 跑 \`tsc\`。
4. **五层框架**：插件与调度（Bevy 式钩子）→ 场景与信号（Godot 式 SceneManager + SignalBus）→ 数据驱动与精简任务引擎（RPG Maker MZ 式数据表 + 4 动作任务）→ 叙事与秘境（借鉴 ink 的 JSON 形态，不引运行时；rot.js 暂缓）→ 多剧本与活江湖；战斗模式沿用 \`battle_modes.js\` 契约插拔。
5. **AI 代管 MCP**：\`tools/mcp/\` 纯 Node stdio，无头加载同一套引擎与内容包，与网页共用带版本号和迁移链的存档，只走正规接口，作弊只在 dev 模式开放。
6. **四步迁移**：M0 边界校验 → M1 Core/Signal/Hook → M2 任务与插件迁移 → M3 拆 \`services.js\` + Headless/MCP。每一步结束游戏都必须照常可玩。

---

## 1. 现状摸底

### 1.1 模块规模与加载方式

\`web/game.html\` 以固定顺序加载 4 个 vendor（Leaflet / Howler / GSAP / Pixi）、3 份全局数据（\`data.js\` → \`window.WORLD_DATA\`，\`wiki_data.js\` → \`window.WIKI_DATA\`，\`codex_data.js\` → \`window.CODEX_DATA\`）和 29 个游戏脚本。全部脚本是 IIFE，通过给 \`window.Game*\` 赋值暴露接口。游戏脚本合计约 19,900 行，对 \`window.Game*\` 的引用约 640 处。

| 模块 | 行数 | 职责 | 引用的其他全局模块数 |
|---|---:|---|---:|
| \`services.js\` | 2455 | 据点服务、衣食住行锚点、少林 15 座建筑、28 张 L2 通用建筑交互、卷三至卷八主线与支线推进 | 11 |
| \`state.js\` | 1747 | 全局状态、属性与境界、行囊装备、门派贡献与声望、时辰推进、简易事件订阅 | 9 |
| \`missions.js\` | 1685 | 真实界任务、六道抽卡、任务追踪、抵达与战斗记录、结算 | 6 |
| \`codex.js\` | 1465 | 行囊、功法、人物、任务志等卷轴页 | 11 |
| \`battle.js\` | 1319 | 太吾式战斗、战斗存档、外部模式结算出口 | 14 |
| \`trade.js\` | 1167 | 跑商、行囊格子、行情、小世界商人 | 6 |
| \`map.js\` | 1025 | 大地图、L2 内城、赶路 | 12 |
| \`combat_engine.js\` | 970 | 战斗数值与招式结算 | 5 |
| \`items.js\` | 961 | 物品与功法目录 | 3 |
| \`events.js\` | 700 | 路途事件、六道召唤弹窗 | 11 |
| \`save.js\` | 684 | 5 个手动槽 + 自动存档、云档、旧档迁移 | 7 |
| \`weather.js\` | 653 | 地域天气与战斗/赶路修正 | 4 |
| \`talents.js\` | 599 | 天赋、命格、装备词条 | 0（纯数据与计算，最接近插件形态） |
| \`hud.js\` | 516 | 顶栏、事件弹窗、\`?dev=1\` 调试抽屉 | 14 |
| \`doudizhu.js\` / \`doudizhu_rules.js\` | 496 / 306 | 斗地主模式与规则 | 6 / 0 |
| \`event_engine.js\` | 201 | 事件定义注册、条件匹配、效果结算 | 8 |
| \`battle_modes.js\` | 130 | 战斗模式注册表 | 5 |
| \`main.js\` | 140 | 场景路由 \`GameRouter.go\` | 14 |

### 1.2 耦合痛点

1. **全局强耦合，且有环**。\`state.js\` 反向调用 \`GameWeather\`、\`GameTrade\`、\`GameTalents\`、\`GameMissions\`、\`GameEventEngine\`；\`trade.js\`、\`weather.js\` 又回头读 \`GameState\`。加载顺序因此被写死在 \`game.html\` 里，任何模块都无法单独在 Node 里跑，也就无法做无头测试和 MCP。
2. **没有统一生命周期**。时间推进集中在 \`state.advanceTime()\`，但它直接调用天气推进和行情衰减；赶路在 \`map.js\` 的 \`travelHere()\` 里依次调 \`advanceTime\` → \`GameMissions.arrive\` → 六道召唤 → 路途事件。新系统（成就、关系网、NPC 游历）只能继续往这些函数里塞调用。
3. **状态层已有雏形但不成体系**。\`state.js\` 有 \`subscribe/on/emit\`，已发出 \`time\`、\`shichen\`、\`quest\`、\`inventory\`、\`breakthrough\` 等事件，但订阅者很少，模块之间主要还是直接互调。
4. **\`services.js\` 是内容与流程的大杂烩**（详见 4.2.3）。它本身不直接操作 DOM，而是拼选项列表交给 \`GameHUD.openEventModal\`，所以拆分的难点不在渲染，而在里面硬编码的剧情分支：卷三至卷八的主线推进器直接写在建筑交互函数里，涉及约 37 个剧情任务 id，而 \`missions.js\` 的静态表只有 19 条（真实界 14 + 六道 5）。任务数据分散在两个文件，且大量逻辑靠 \`storyFlags\` 字符串约定串联。
5. **任务模型过窄**。\`missions.js\` 的进度只有「追踪 → 抵达 → 战斗胜利 → 可结算」，目标基本等于「到某据点打赢某人」；没有交付、押运、谈话抉择等目标类型，也没有「已接取」与「可接取」的清晰区分。
6. **场景概念不完整**。\`main.js\` 的 \`scenes = [hub, map, battle, codex]\`，其中 hub、codex 是卷轴浮层；标题页由 \`title.js\` 单独管理；L2 内城是地图场景里的 \`activeL2Id\` 状态；六道广场也是一个据点。缺少统一的场景栈。
7. **随机数不可复现**。16 个文件直接用 \`Math.random()\`（天气 9 处、services 5 处等），无法做确定性回放，MCP 代管和回归测试难以比对。
8. **存档版本只在容器层**。\`save.js\` 的存档包是 \`{ version: 2, uid, rev, slots }\`，槽内状态本身没有独立的 schema 版本；迁移逻辑散在 \`save.js\`（旧档转换）和 \`state.restore()\`（行囊、词条修补）里。
9. **数据直接读原著蒸馏层**。游戏脚本直接读 \`window.WORLD_DATA\`（20 处）、\`window.WIKI_DATA\`（14 处）。这本身符合「只读」，但缺少一层游戏专属覆盖，导致游戏想加据点时容易顺手改原数据。
10. **基线已知问题**：\`python3 scripts/validate_game_graph.py\` 在 \`81f9bf1\` 上即报 \`CHECK2_MULTIVERSE_DISCONNECTED: poi_mw_emeng\`（噩梦世界），与本次架构工作无关，记录备查。

### 1.3 已经做对、应当保留的部分

- \`battle_modes.js\`：模式注册表 \`register({ id, start })\`，外部模式结束后统一走 \`GameBattle.modeBridge.settleExternal(result)\`，再由 \`finishIfNeeded()\` 结算。这就是战斗插拔层的雏形。
- \`event_engine.js\`：事件定义注册 + 条件匹配（据点、地域、境界区间、天数、标记、物品）+ 效果结算（货币、物品、治疗、推进时辰、设标记、练功）。适合作为数据驱动事件的底座。
- \`talents.js\`：不依赖其他游戏全局，数据和计算分离，迁移成插件成本最低。
- \`save.js\`：多槽 + 自动存档 + 云档，保留交互，只补 schema 版本与迁移链。

---

## 2. 开源定位与硬边界

### 2.1 引擎与内容包

目标是把这套网页游戏整理成一个**通用的水墨风开放世界 RPG 网页引擎**，可以承载别的题材。《一世之尊》只是第一个内容包。

\`\`\`
engine/                      通用引擎：内核、信号、钩子、场景、任务、战斗契约、存档、无头运行器
  core/                      Engine、Clock(时辰/日)、Rng(可播种)、Store(状态)、SaveCodec(版本与迁移)
  signal/                    SignalBus（类型化信号）
  plugin/                    PluginHost（生命周期钩子调度）
  scene/                     SceneManager（场景栈）
  quest/                     4 动作任务引擎、委托生成器
  battle/                    战斗模式注册表与统一结算出口（不含具体模式表现）
  narrative/                 事件/对话脚本解释器（JSON）
  world/                     据点图、路网、NPC 日程接口
  headless/                  无 DOM 运行入口（供测试与 MCP）
  schema/                    JSON Schema（内容包数据契约）
content/
  yishizhizun/               《一世之尊》内容包：剧情、任务、势力、职业、文案、游戏专属数据与素材
    pack.json                内容包清单（id、版本、依赖的引擎接口版本、入口剧本）
    scenarios/               多剧本定义
    quests/  events/  npcs/  factions/  professions/
    game_overrides/          游戏专属新增据点、L2、机制数据（只读引用舆图百科，不回写）
    assets/                  游戏专属素材
content/
  sample-minimal/            无 IP 最小样例游戏（拆仓前置条件之一）
tools/
  mcp/                       AI 代管 MCP 服务（纯 Node stdio）
web/                         现有网页：舆图、百科、游戏页面（迁移期保持可玩）
data/                        现有数据；game_*.json 属游戏专属
\`\`\`

迁移期不搬家：\`web/game/\` 继续原地运行，\`engine/\` 先以「旁路内核」方式落地，逐个模块把逻辑搬进去，旧全局改为薄适配层。

**引擎纯净规则**：\`engine/\` 内不得出现《一世之尊》的人名、地名、势力、功法、专有名词，也不得出现内容包 id 前缀（\`poi_\`、\`char_\`、\`fac_\` 等）。境界名称、货币名称、场景名称等题材词汇由内容包以配置注入，引擎只认抽象键（如 \`realmIndex\`）。由 \`scripts/check_boundaries.mjs\` 自动检查。

### 2.2 舆图百科只读超集约束（硬约束）

- 舆图与百科是原著蒸馏层，必须 100% 遵循原著。
- 游戏版本是舆图百科的只读超集。游戏迭代新增的据点、L2 内城、机制、同人原创内容，严格隔离在游戏专属目录：\`content/yishizhizun/game_overrides/\`、\`data/game_*.json\`、\`data/game_db/\`、游戏专属素材目录。
- 游戏运行时对 \`web/data.js\`、\`web/wiki_data.js\` 只读；需要扩展时，在游戏专属覆盖层里以 id 引用原条目并附加字段，或新增带游戏专属 id 前缀的条目。
- 游戏专属新增内容在文案上标注「同人原创」；该标记不得出现在舆图百科核心数据里。
- \`data/novel/\` 严格本地隔离，不提交。
- 自动检查：\`web/data.js\`、\`web/wiki_data.js\` 不得包含「同人原创」或游戏专属新增标记；\`engine/\` 不得反向依赖内容（不得引用 \`content/\`、\`data/\`、\`web/\` 路径）。

### 2.3 拆成独立仓库的触发条件

满足以下 3 条后，再用 \`git subtree split\` 把 \`engine/\` 拆成独立仓库；在此之前引擎与内容同仓迭代，避免过早拆分带来的双仓同步成本。

1. **纯公开接口运行**：《一世之尊》内容包只通过引擎公开接口和内容包清单加载，\`engine/\` 边界校验零命中，游戏不再依赖引擎内部私有实现。
2. **MCP 跑通**：\`tools/mcp/\` 能用同一存档在无头模式下完整代管一局游戏（赶路、事件、任务、交易、战斗、存读档）。
3. **另有一个无 IP 最小样例游戏**：\`content/sample-minimal/\` 不依赖任何《一世之尊》数据即可运行，证明引擎确实与题材解耦。

---

## 3. 技术栈

| 层面 | 选择 | 说明 |
|---|---|---|
| 运行时 | 原生 HTML/CSS/JS + 现有本地 vendor | 零构建，保持 \`<script>\` 顺序加载；引擎内部模块用 IIFE + 单一命名空间 \`window.Engine\` 暴露，迁移完成后逐步收拢 \`window.Game*\` |
| 类型 | JSDoc + 文件头 \`// @ts-check\` | 不引入 TypeScript 源码与编译产物到网页 |
| 校验 | \`tsc -p jsconfig.json --noEmit\` | 开发与 CI 使用；\`declaration + emitDeclarationOnly\` 可输出 \`.d.ts\` 供内容包作者与 MCP 使用 |
| 数据校验 | JSON Schema + Ajv（仅开发/CI/构建期） | 校验内容包 JSON；Ajv 不进入网页运行时，运行时只做轻量字段兜底 |
| 属性测试 | fast-check（仅开发/CI） | 数值防漏洞，见 4.4.3 |
| 脚本 | Node（\`.mjs\`）与 Python 标准库 | 与现有脚本一致，不引入打包器 |

\`jsconfig.json\` 当前只纳入 \`engine/\` 与 \`tools/mcp/\`。旧的 \`web/game/*.js\` 在迁入引擎或补齐 JSDoc 之前不纳入，避免一次性冒出大量历史类型错误阻塞迁移。

---

## 4. 五层框架

### 4.1 插件与调度层（参考 Bevy）

引擎内核负责时间、状态与调度；玩法系统以插件形式挂载。插件只能通过钩子、信号和公开接口读写状态，不直接调用别的插件。

\`\`\`js
// @ts-check
/**
 * @typedef {Object} EnginePlugin
 * @property {string} id
 * @property {string[]} [requires]                      依赖的插件 id，决定初始化顺序
 * @property {(ctx: PluginContext) => void} [setup]     注册信号监听、登记数据
 * @property {(ctx: HookContext) => void} [onTick]       战斗或动画级别的细粒度推进（可选）
 * @property {(ctx: DayContext) => void} [onDayPass]    跨日：天气、行情、委托刷新、NPC 游历
 * @property {(ctx: TravelContext) => void} [onTravel]  赶路一段：耗时、耗粮、路途事件、押运
 * @property {(ctx: PoiContext) => void} [onEnterPoi]   进入据点：抵达类任务、委托板、NPC 聚合
 * @property {(ctx: BattleContext) => void} [onBattleStart]
 * @property {(ctx: BattleResultContext) => void} [onBattleEnd]
 * @property {(ctx: QuestEventContext) => void} [onQuestEvent]  接取、推进、完成、失败、放弃
 * @property {(ctx: PluginContext) => void} [teardown]
 */
\`\`\`

规则：

- **顺序确定**：按 \`requires\` 拓扑排序，同层按注册顺序；同一钩子内插件之间不互相调用。
- **只读上下文 + 受控写入**：钩子拿到的状态是只读视图，修改必须通过 \`ctx.commands\`（如 \`addItem\`、\`setFlag\`、\`advanceTime\`），便于记录日志、回放和存档。
- **可播种随机数**：内核提供 \`Rng\`（种子存进存档），插件不得直接用 \`Math.random()\`。
- **错误隔离**：单个插件钩子抛错只停用该插件并记录，不拖垮主循环。

首批插件与现有代码的对应关系：

| 插件 | 现有实现 | 挂载钩子 |
|---|---|---|
| 天气 | \`weather.js\`（现由 \`state.advanceTime\` 直接调用） | \`onDayPass\`、\`onTravel\`、\`onBattleStart\` |
| 跑商 | \`trade.js\`（行情衰减现由 \`advanceTime\` 直接调用） | \`onDayPass\`、\`onEnterPoi\`、\`onTravel\` |
| 天赋/词条 | \`talents.js\` | \`onBattleStart\`、\`onBattleEnd\`、\`onDayPass\` |
| 成就 | 待做 | \`onQuestEvent\`、\`onBattleEnd\`、\`onEnterPoi\` |
| 关系网 / 悬赏 | 待做 | \`onQuestEvent\`、\`onBattleEnd\`、\`onDayPass\` |
| NPC 世界游历 | 待做 | \`onDayPass\`、\`onEnterPoi\` |
| 明怪切磋 | 待做 | \`onDayPass\`、\`onEnterPoi\` |

### 4.2 场景与信号层（参考 Godot）

#### 4.2.1 SceneManager

统一场景栈：\`Title\` / \`Map\` / \`Interior\` / \`Battle\` / \`Samsara\`。卷轴页（hub、codex、任务志等）作为场景之上的**浮层**，不单独算场景。

| 场景 | 现状 |
|---|---|
| Title | \`title.js\` 自行管理 |
| Map | \`main.js\` 的 \`map\` 场景 |
| Interior | 地图场景中的 \`activeL2Id\`，拆为独立场景但复用地图渲染 |
| Battle | \`battle\` 场景，内部再由战斗模式接管表现 |
| Samsara | 目前是六道广场据点 + 弹窗，保留为据点形态，场景层只负责进入/离开事件 |

场景只负责进入、离开、暂停、恢复；业务逻辑放插件与系统。\`GameRouter.go\` 在迁移期保留为适配层，内部转调 SceneManager。

#### 4.2.2 类型化 SignalBus

\`\`\`js
/**
 * @template {Record<string, unknown>} Events
 */
class SignalBus {
  /** @template {keyof Events} K @param {K} name @param {(payload: Events[K]) => void} fn @returns {() => void} */
  on(name, fn) { /* ... */ return () => {}; }
  /** @template {keyof Events} K @param {K} name @param {Events[K]} payload */
  emit(name, payload) {}
}
\`\`\`

- 信号名与载荷集中定义在一张事件表里（如 \`"time:dayPassed"\`、\`"quest:completed"\`、\`"battle:ended"\`、\`"scene:entered"\`），由 JSDoc \`@typedef\` 约束，拼错名字会在 \`tsc\` 报错。
- 现有 \`state.on/emit\` 作为兼容入口，内部转发到 SignalBus。
- 迁移完成后，模块之间不再通过 \`window.Game*\` 互调；旧全局只保留给尚未迁移的模块和调试。

#### 4.2.3 \`services.js\` 拆解蓝图（2455 行）

| 现有区段 | 大致行号 | 去向 |
|---|---|---|
| 服务定义、伙计文案、据点分级服务表、商店库存 | 1–366 | 服务目录 → 内容包 \`services/\` 数据；库存与价格 → 交易系统（跑商插件） |
| 通用小工具（NPC 包装、折扣、伤势、练功） | 367–430 | 折扣 → 交易系统；练功 → 养成系统；NPC 包装 → 对话表现层 |
| 衣食住行自定义锚点与弹窗 | 431–827 | 锚点数据 → 内容包；交互 → 通用「建筑交互」处理器 + 事件引擎 |
| 少林 15 座建筑交互 | 828–1373 | 建筑 → 服务/事件映射数据；剧情分支 → 任务与事件数据 |
| 28 张 L2 通用建筑交互 + 卷三至卷八主线支线推进器 | 1374–2425 | 通用交互 → 同上；**主线推进器 → 任务引擎 + 叙事脚本数据**（最大一块） |
| 对外导出与建筑分类 | 2426–2455 | 薄适配层 \`GameServices\`，迁移期保持旧调用可用 |

拆分原则：先把**数据**（文案、服务表、锚点、建筑映射）抽成 JSON，再把**剧情分支**改写成任务/事件数据，最后剩下的通用交互处理器只有几百行。每抽一块都跑一遍原有交互回归。

### 4.3 数据驱动与精简任务引擎（参考 RPG Maker MZ）

#### 4.3.1 数据契约

- 内容包的任务、事件、NPC、势力、职业、委托模板都用 JSON 描述，配 JSON Schema。
- Ajv 在开发、CI 和 \`build_dist\` 前校验；校验失败即阻止发布，但不影响网页运行时零构建。
- 数据中引用的 id（据点、人物、物品、任务）必须能在内容包或只读的舆图百科数据中解析到，校验脚本做引用完整性检查。

#### 4.3.2 精简 4 动作任务引擎

网页体验版不做复杂任务系统。底层只有 4 种动作，全部复用现有系统：

| 动作 | 含义 | 复用 |
|---|---|---|
| \`travel\` 跑腿押运 | 抵达据点、送信、押镖护送（可附带货物完整度、期限） | 赶路、\`onTravel\`、\`onEnterPoi\` |
| \`deliver\` 采买交付 | 买到或收集指定物品并交给指定对象 | 跑商、行囊、商店 |
| \`fight\` 交手缉拿 | 击败、切磋或缉拿指定对手，含首领与悬赏 | 战斗模式层统一结算 |
| \`talk\` 谈话抉择 | 与 NPC 对话并作出选择，可分支 | 事件引擎与事件弹窗 |

一个任务是若干**步骤**的有序列表，每步一个动作加条件；一个步骤可以配置多条完成路径（例如押镖遇劫：硬打 \`fight\`、交钱 \`deliver\`、亮身份 \`talk\`），任一路径完成即推进。任务分类：主线、长期任务、城市特色支线、动态委托。

\`\`\`json
{
  "id": "q_example_escort",
  "category": "commission",
  "source": { "kind": "profession", "id": "escort" },
  "accept": { "poi": "<据点id>", "requires": [] },
  "steps": [
    { "action": "travel", "to": "<目标据点id>",
      "escort": { "cargo": "<货物id>", "integrity": 1 },
      "alternatives": [] },
    { "action": "deliver", "item": "<货物id>", "to": "<接收人id>" }
  ],
  "rewards": { "silver": 0, "reputation": {} },
  "timeLimitDays": null,
  "original": true
}
\`\`\`

任务志规则（对应已确认的体验问题）：只显示已接取与已完成的任务；追踪可以取消；未接取、前置未满足的任务不出现在任务志里。

#### 4.3.3 委托生成器

职业与门派是**并列（或）关系**，不是相乘：

\`\`\`
委托池 = 职业模板（按玩家已学职业筛选）
       + 门派模板（按玩家所属门派筛选）
       + 城镇通用模板（任何身份可接）
每个模板 × 当地据点的特产、邻接路网、当地 NPC、境界档位 → 实例化成具体委托
\`\`\`

- 模板只描述动作骨架与参数槽位，例如「押运 {特产} 至 {邻城}」「缉拿 {当地通缉对象}」。
- 实例化时从内容包的世界数据填槽，保证目的地、货物、NPC 都真实存在且路线可达。
- 生成使用可播种随机数，同一天同一据点的委托板可复现。
- 委托按日历刷新，接取后才进入任务志。

### 4.4 叙事与秘境评估

#### 4.4.1 ink / inkjs

**建议：不引入 inkjs 运行时，借鉴 ink 编译后的 JSON 叙事形态，自写一个极小的解释器。**

- 引入 inkjs 的代价：需要额外的 vendor 文件；作者侧要写 \`.ink\` 并用 \`inklecate\` 编译，等于给内容生产加了一道构建步骤，与零构建和纯数据驱动不一致；ink 的存档状态是它自己的运行时状态，需要额外桥接到我们的存档格式。
- 借鉴的部分：把叙事写成「节点 + 选项 + 条件 + 效果 + 跳转」的 JSON，节点条件与效果直接复用 \`event_engine.js\` 已有的条件匹配和效果类型（境界区间、标记、物品、货币、推进时辰、设标记）。
- 解释器只负责「当前节点 → 可选项 → 应用效果 → 下一节点」，表现层继续用现有事件弹窗。
- 如果将来剧情分支复杂到需要 ink 的编织（weave）、隧道、变量运算，再评估引入 ink 编译链，届时仍只在构建期把 \`.ink\` 编译成 JSON，网页运行时不变。

#### 4.4.2 rot.js

**建议：暂缓引入，列为可选 vendor，等六道小世界确实需要程序化秘境时再评估。**

- 现有小世界是手工配置的任务与场景，数量有限，程序化生成不是当前瓶颈。
- 若引入，只用它的地图生成（如地牢、洞穴）和视野/寻路算法，且必须本地 vendor、按需加载；生成结果要做水墨风瓦片映射，否则容易出现画风割裂。
- 生成必须使用引擎可播种随机数，保证同一存档重进秘境布局一致。

#### 4.4.3 fast-check

**建议：作为开发/CI 依赖引入，不进入网页运行时。** 用于数值防漏洞的属性测试：

- 跑商：任意买卖序列后银两不为负；同城买卖不可套利；行囊格子不超上限。
- 战斗：任意合法配装下伤害、气血比例在合理区间；外部模式结算结果与太吾式结算出口一致。
- 存档：任意合法状态经过「保存 → 读取 → 迁移」后等价。
- 任务：任意委托实例的目标可达、奖励非负、不会生成无法完成的组合。
- 时间：跨日钩子执行次数等于实际跨过的天数。

### 4.5 多剧本与活江湖层

#### 4.5.1 多剧本开局

- 内容包声明若干剧本（\`scenarios/\`），每个剧本定义主角身份、起始据点、起始时间线、初始队伍与主线入口。
- 默认剧本：**轮回者**身份进入主角小队；另提供**主角本人剧本**模式。引擎只认剧本数据结构，不关心具体人物。
- 剧本 id 写入存档，读档时按剧本恢复。

#### 4.5.2 主线推进

- 主线由**玩家任务进度**驱动，而不是由日历驱动。主线拆细成可引导的小步骤，每步都能明确告诉玩家下一步去哪、做什么，并保证全链条可通关。
- 主线进度决定「当前主线剧情等级上限」，供 NPC 成长封顶使用。

#### 4.5.3 NPC 世界游历 AI

- 在 \`onDayPass\` 中推进：不在队的队友与原著角色按性格、门派、日程在世界地图上游历、切磋、练功，能力缓慢成长。
- **成长封顶**：任何 NPC 的能力不得超过玩家当前主线进度对应的剧情等级上限；玩家不推主线，NPC 就不会越阶。
- **主线聚合**：玩家推进主线时，该段剧情相关的角色自动移动到剧情据点，保证主线不会因为 NPC 乱跑而卡住。
- 玩家在客栈、茶楼等地点可以偶遇正在游历的角色。
- 地图上的 NPC 渲染与后续「明怪切磋」共用同一套地图人物层。

#### 4.5.4 队伍与职业

- 小世界小队上限 **4 人**（主角 + 3 名队友）。现状代码没有队伍人数上限，需在队伍系统中补上。
- 多职业：**不限制同时激活数量**，只靠升级所需时间与杀业门槛约束（例如杀业过高会被官府类职业除名）。身份（门派/阵营）仍是硬互斥。
- 第一批职业只做 3 个：行商、镖师、捕快。职业差异体现为一条被动加事件中的专属选项，不新增独立小游戏。

### 4.6 战斗模式插拔层

沿用 \`battle_modes.js\` 契约并收进引擎：

\`\`\`js
/**
 * @typedef {Object} BattleMode
 * @property {string} id
 * @property {string} label
 * @property {(ctx: BattleModeContext) => Promise<BattleModeResult | null>} start
 */
/** @typedef {{ winner: "left" | "right" | "draw", playerHpRatio?: number, enemyHpRatio?: number, retreat?: boolean, aborted?: boolean }} BattleModeResult */
\`\`\`

- 所有模式结束后都返回同一结构的 \`BattleModeResult\`，交给统一结算出口（现 \`modeBridge.settleExternal\` → \`finishIfNeeded\`），任务记录、奖励、伤势、\`onBattleEnd\` 钩子只在这一处触发。
- 太吾式是默认模式；斗地主作为注册模式接入；后续新模式只需注册，不改结算。
- 无头模式下，战斗模式可以是「自动结算器」，按同一结果结构返回，供 MCP 与模拟使用。

---

## 5. AI 代管 MCP 服务设计

### 5.1 定位

\`tools/mcp/\`：纯 Node 的 stdio MCP 服务，让 AI 代理能够读取游戏状态、列出可行动作并代为操作。它**不进入网页运行时**，不修改网页代码，只复用 \`engine/headless/\` 与内容包。

### 5.2 运行方式

- 无头运行器在 Node 中加载引擎与内容包，提供一个不依赖 DOM 的表现层替身：弹窗选项变成「待选择列表」，战斗交给自动结算器或逐步决策接口。
- 会话状态保存在内存中，通过 \`save\` / \`load\` 与磁盘存档文件交换。

### 5.3 工具列表

| 工具 | 作用 | 对应引擎接口 |
|---|---|---|
| \`get_state\` | 读取当前状态摘要（位置、时间、境界、行囊、队伍、任务、待选项） | Store 只读视图 |
| \`list_actions\` | 列出当前可执行的动作及参数（可去的据点、可选项、可接任务、可买卖物品） | 各系统的可用动作查询 |
| \`travel\` | 前往指定据点 | 赶路流程（触发 \`onTravel\`、\`onEnterPoi\`） |
| \`choose_event\` | 对待处理的事件或对话选择一个选项 | 事件/叙事解释器 |
| \`quest\` | 接取、追踪、取消追踪、交付、放弃任务 | 任务引擎 |
| \`trade\` | 买入、卖出 | 交易系统 |
| \`equip\` | 装备、卸下物品或功法 | 养成系统 |
| \`cultivate\` | 练功、开窍、突破 | 养成系统 |
| \`battle\` | 发起战斗、选择战斗模式、推进或自动结算 | 战斗模式层统一结算出口 |
| \`save\` | 保存到指定槽位或导出存档 | SaveCodec |
| \`load\` | 从槽位或导入的存档恢复 | SaveCodec + 迁移链 |

### 5.4 存档共用

- 网页与 MCP 使用同一存档格式。在现有 \`{ version, uid, rev, slots }\` 容器之上，给槽内状态增加 \`schemaVersion\` 与 \`scenarioId\`，并建立顺序迁移链 \`migrations[n → n+1]\`。
- 旧存档（无 \`schemaVersion\`）视为版本 0，按迁移链升级；迁移函数是纯函数，可被属性测试覆盖。
- MCP 导出的存档可以直接在网页读入，反之亦然。

### 5.5 不开后门

- MCP 只能调用引擎公开接口，所有动作都经过与玩家点击相同的条件校验（银两、境界、位置、前置任务）。
- 不提供直接改状态、加物品、改境界之类的工具。
- 调试与作弊能力只在 dev 模式开放（对应网页现有的 \`?dev=1\` 调试抽屉），MCP 需显式以 dev 模式启动才注册这类工具，默认关闭。
- MCP 进程只读写指定的存档目录，不访问 \`data/novel/\`。

---

## 6. 分阶段迁移路线图

原则：每个里程碑结束时，现有游戏必须照常可玩；旧全局接口以适配层保留，直到最后一个调用方迁移完成。

| 里程碑 | 内容 | 验收 |
|---|---|---|
| **M0 边界校验** | \`scripts/check_boundaries.mjs\`、\`jsconfig.json\`、本架构文档；确定目录约定与内容包清单格式 | 边界校验通过；\`tsc\` 可执行；游戏运行时零改动 |
| **M1 Core / Signal / Hook** | 建立 \`engine/core\`（Store、Clock、可播种 Rng、SaveCodec）、SignalBus、PluginHost、SceneManager；\`state.js\`、\`main.js\` 通过适配层接入；把 \`advanceTime\` 中对天气、行情的直接调用改为 \`onDayPass\` 钩子；存档补 \`schemaVersion\` 与迁移链 | 全流程试玩无回归；同一 seed 下回放结果一致；旧存档可迁移读取 |
| **M2 任务与插件迁移** | 任务数据从 \`missions.js\` 与 \`services.js\` 抽成 JSON，接入 4 动作任务引擎；任务志只显示已接与已完成、支持取消追踪；天气、跑商、天赋改为插件；委托生成器；内容数据 Schema 校验 | 主线全链条可通关；任务与委托数据通过 Schema；数值模拟结果与迁移前一致 |
| **M3 拆分 services.js + Headless / MCP** | 按 4.2.3 拆解 \`services.js\`；剧情分支改为叙事 JSON；建立 \`engine/headless/\` 与 \`tools/mcp/\`；补无 IP 最小样例游戏 | \`services.js\` 只剩适配层或被删除；MCP 能完整代管一局并与网页互读存档；评估 2.3 的拆仓条件 |

---

## 7. 圆桌对抗评审纪要

评审切片：引擎架构方案本身（目录边界、五层框架、任务引擎、MCP、迁移路线）。

### 第 1 轮：发散对齐

- **制作人**：目标是让重构服务「好玩、做得完」，而不是为了架构漂亮。网页体验版的任务系统必须保持 4 动作的精简度。
- **系统策划**：钩子 + 插件能把天气、跑商、天赋、成就、NPC 游历统一到同一调度上，NPC 游历与主线聚合可以自然挂在 \`onDayPass\` 和主线进度上。
- **文案与世界观**：剧情从 \`services.js\` 抽成数据后，更容易逐条标注「同人原创」、核对原著顺序；但抽数据时不能改写原著人物口吻。

### 第 2 轮：挑刺压测

- **数值策划**：风险一，插件化后天气、天赋、词条修正的叠加顺序如果改变，会悄悄改变已调好的胜率带。规避：M1 只改调用方式不改公式，迁移前后用同一 seed 跑现有模拟脚本比对。风险二，委托生成器可能刷出高收益低风险的最优委托。规避：生成器接入现有跑商收益基准，并用 fast-check 检查奖励上限。
- **主程 / 架构师**：风险一，\`state.js\` 与天气、跑商、天赋之间的环依赖，如果一次性拆会牵动大量调用。规避：先加适配层，逐个插件迁移。风险二，零构建下模块增多会让 \`game.html\` 脚本顺序更脆弱。规避：引擎内部只暴露一个 \`window.Engine\`，插件注册由 PluginHost 按依赖排序，不依赖脚本先后。风险三，存档迁移链若漏版本会损坏玩家存档。规避：迁移函数纯函数化并做「保存 → 读取 → 迁移」等价性测试。
- **挑刺玩家 / QA**：风险一，迁移期间最容易出现「按钮还在但点了没反应」的断头交互，尤其是 \`services.js\` 里的建筑交互。规避：每拆一块就按 28 张 L2 的建筑逐一点检。风险二，MCP 若能绕过校验，会掩盖真实玩家路径的 bug。规避：MCP 只走正规接口，默认不开 dev 工具。
- **UX / 界面交互（按需）**：场景栈引入后，卷轴浮层与场景的返回关系要保持现状，不能因为重构改变玩家的返回路径。
- **美术总监（按需）**：若将来引入 rot.js 生成秘境，必须套用水墨瓦片与「青烟墨玉」风格，否则不做。

### 第 3 轮：制作人拍板

- **做**：M0 边界校验与本文档；M1 的内核、信号、钩子；存档 schema 版本与迁移链。
- **简化**：任务引擎只做 4 动作；叙事只借鉴 ink 的 JSON 形态，自写小解释器。
- **延期**：rot.js 秘境生成；MCP 在无头运行器可用之前不单独开工。
- **砍掉 / 防过度设计边界**：不引入打包器与前端框架；不为插件做热加载、沙箱或版本协商；不做通用脚本语言；不为尚未出现的第二个内容包提前设计编辑器。
- **最大风险**：迁移过程中破坏现有可玩性。总规避方案是「适配层 + 小步迁移 + 每步全流程回归 + 同 seed 模拟比对」。

---

## 8. 配套脚手架

### 8.1 \`scripts/check_boundaries.mjs\`

\`\`\`bash
node scripts/check_boundaries.mjs
node scripts/check_boundaries.mjs --terms-out /tmp/terms.txt   # 导出自动收集的专有名词表，便于人工复核
\`\`\`

检查项：

1. \`engine/\` 下所有文本文件不得出现《一世之尊》专有名词。名词表自动从只读的舆图百科数据（\`web/data.js\`、\`web/wiki_data.js\`）收集：据点、地域、势力、人物名与别名、功法与神兵名，加上作品名与内容包 id 前缀；\`scripts/boundary_allowlist.json\` 可登记确认无 IP 含义的通用词。\`engine/\` 不存在时跳过并提示。
2. \`engine/\` 不得引用 \`content/\`、\`data/\`、\`web/\`。
3. \`web/data.js\`、\`web/wiki_data.js\` 不得包含「同人原创」或游戏专属新增标记。
4. 已被 git 跟踪的文件中不得出现 \`data/novel/\` 下的内容。

### 8.2 \`jsconfig.json\`

\`checkJs: true\`、\`strict: true\`、\`allowJs: true\`，纳入 \`engine/\` 与 \`tools/mcp/\`，用于：

\`\`\`bash
tsc -p jsconfig.json --noEmit                 # 类型校验
tsc -p jsconfig.json --emitDeclarationOnly    # 输出 .d.ts 到 types/（已忽略，不入库）
\`\`\`
