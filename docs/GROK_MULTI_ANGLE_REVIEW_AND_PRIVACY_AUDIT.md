# 《一世之尊》诸天万界舆图志 · 五视角 Grok 审阅与开源隐私审查总报告

> **审阅范围**：基于当前线上 `main`（`e50ff5c`，含北周长乐皇城独绘图标、`18` 个 4:3 满幅小世界、`19` 张 L2 内图、`265` 位角色 Wiki、`codex_data.js` 典籍库）
> **审阅方法**：自动化正则/Git/EXIF 扫描 + **5 路独立只读 Grok CLI 并发审阅**（架构与 Bug / 产品 UX 与移动端 / 开源安全与隐私 / 全书角色覆盖度 / 正文卷次与跨时期防剧透）。
> **本文档遵守开源脱敏规范**：全篇仅使用仓库相对路径，不含任何本地用户名或绝对路径。

---

## 一、开源隐私与安全合规审查（自动化扫描 + Grok Angle 3）

### 1.1 红线检查结果（已通过 ✅）
| 检查项 | 结果 |
|---|---|
| `data/novel/` 原文目录（Git 索引 + 历史） | **0 处泄露**（已被 `.gitignore` 严格隔离，也未打入 `dist/`） |
| API Key / Token / 私钥 / Cookie（`gho_` / `ghp_` / `sk-` / `AIza` / `PRIVATE KEY`） | **0 处泄露** |
| 图片 EXIF / 元数据（抽检 `og_cover.jpg`、`sw_sunv_xianjie.jpg`、`bespoke_poi_changle.png`） | **0 个 EXIF 标签** |
| 第三方追踪脚本 / 外部 CDN | **0 个**（Leaflet 已本地 vendor 化） |
| 已知 `#/char/` 未知 hash XSS | **已修复**（`web/wiki.js` 已改用 `createElement` + `textContent`） |

### 1.2 待处理隐私与开源合规项（建议一键整改）
| 级别 | 问题 | 涉及位置 | 整改建议 |
|---|---|---|---|
| **P0** | **硬编码本地绝对路径暴露系统用户名** | `scripts/*.py`（如 `build_asset_catalog.py`、`build_v4_world.py` 等 20+ 处）与 `docs/*.md` 中存在 `/Users/<username>/Documents/Repos/...` 及 `file://` 链接 | 脚本统一改用 `Path(__file__).resolve().parent.parent`；文档统一改为仓库相对路径 |
| **P0** | **硬编码个人下载目录压缩包文件名** | `scripts/extract_novel_canon.py:10`（`RAR_PATH = "/Users/<username>/Downloads/..."`） | 改为命令行参数或环境变量 `NOVEL_RAR_PATH` |
| **P1** | **Git 提交历史邮箱可见** | `git log` 作者字段包含个人 Gmail（非隐私 `noreply` 邮箱） | 后续提交可配置 GitHub noreply 邮箱（如需彻底清理历史需重写 commit，公网一般只需后续切换） |
| **P1** | **缺失开源与安全标准文件** | 仓库缺少 `LICENSE`、`SECURITY.md`、`NOTICE`（`web/vendor/leaflet.js` 属 BSD-2-Clause，需署名） | 补充 `LICENSE`（声明代码/文档许可，明确原著 IP 不在授权范围内）、`SECURITY.md` 与 Leaflet 归属说明 |
| **P1** | **README 与旧文档口径冲突** | `README.md` 写“开源”，但 `docs/POSTMORTEM_AND_WORKFLOW.md` 仍写“建议仅公开代码与脱敏产物，`data/novel/` 永不入库” | 统一改为“公开代码与脱敏静态产物，`data/novel/` 永不入库” |
| **P2** | **未转义 `innerHTML` / 内联 `onerror` / `#/arsenal/` 属性注入** | `web/app.js`（11 处 `innerHTML`、精灵 `onerror`）、`web/wiki.js`（14 处 `innerHTML`、`value="${arsenalQuery...}"` 仅转义了双引号） | 引入统一 `escapeHtml()` 工具函数；去掉内联 `onerror`；`safeId` 做正则校验 |
| **P2** | **GitHub Pages 安全加固** | 无 `<meta http-equiv="Content-Security-Policy">`；公网 `?dev=1` 可直接呼出编辑/资产库；`build_dist.py` 对 `missing` 资产只打印不报错、且正则可越出 `assets/` | 补充 meta CSP 与 `referrer` 策略；`build_dist.py` 校验 `resolve().is_relative_to(ASSETS_DIR)` 并在缺图时非零退出 |

---

## 二、五视角 Grok Review 去重问题总表

### P0（核心体验与门禁准确性）
1. **`parsePoiVolume` 错把「番外/解析失败」归入第 1 卷**（`web/app.js:87-96`）：导致 `阴世地藏净土`（番外九）、`西极灵山坠落遗迹`（第1卷/第5卷）等在卷一直接暴露。
   - **修复**：无法解析或 `番外` 返回 `9`（默认隐藏），复合章回取真实主线首现卷。
2. **卷次防剧透门禁存在 6 处绕过口**：
   - `showPoiDetail`、`enterL2`、L2 搜索、`#/poi/`、`#/l2/`、`#/sw/` 深链、以及 `enterSmallWorld` 空回退全部忽略 `activeVolume`；
   - `setVolume` 在 L2 视图下不刷新；
   - 详情页直接倾倒后卷名称、注记、全部 `key_figures`、全部 `era_overrides` 和全部关联神兵；
   - **修复**：抽统一 `isVisibleByVol()` 门禁，同时覆盖 Plane / SW / L2 / 搜索 / 深链 / 寻路 / 详志。
3. **Wiki / Codex 完全不跟地图卷次联动**（`web/wiki.js`）：
   - 孟奇档案开篇即终局（元始道果、彼岸、封神榜、玉虚宫）；编年史/神兵/势力/榜单均无卷次墙；地图跳 Wiki 链接不带 `?vol=`。
   - **修复**：将 `activeVolume` 存入 `localStorage` 与 URL `?vol=`，双页共享进度。
4. **开源合规与本地路径脱敏**（详见第一节 1.2）。

### P1（显著 Bug、状态失同步与跨时期错位）
1. **位面/状态失同步**：
   - `switchPlane` 未清空 `layerNavPath` 与 `layerTraveler`（`web/app.js:301-310, 803-808`），离境后真实界路线与小人仍残留；
   - `highlightFaction` 在 `setVolume` 重绘后丢失高亮类，且强制切回真实界，导致天界/九幽/星海据点无法高亮；
   - 详志 Tab 切换不重渲染（若之前停在寻路/小世界，会残留旧 DOM）；
   - 「沙盒游历出发」读取旧 `routeStrategy / playerRealm` 而非当前下拉值；
   - `renderNavPath` 强行把 hash 改成 `#/plane/real`；
   - 精灵 URL 硬编码 `?v=706`（`web/app.js:444`），与 HTML/JS 版本脱节，可能导致新独绘图标命中旧缓存。
2. **跨时期文案与 `era_overrides` 错位**：
   - `poi_changle` 名称在卷一就写「封天台·飞雁湖」（封天台属卷七）；
   - 诸天星海标题固定写「第三星域 · 彼岸道场与高阶秘境」（`activeVolume < 6` 应去掉「彼岸」）；
   - `era_overrides` 多处超前：`poi_ganzhou`（`era_3` 应 `normal`，被毁在卷七）、`poi_yuxugong`（卷六才显云海玉虚）、`poi_changmendao`（大周新都在卷八）、`poi_guangling`（卷六仍是盟约会场，卷七陷落）、`poi_cangjian`（卷四重创非彻底毁灭）。
3. **Wiki 边界 Bug**：
   - `decodeURIComponent(location.hash)` 未加 `try/catch`，畸形 hash 会中断整页脚本；
   - `#/char/` 模糊回退 `name.includes(key)` 可能命中错误角色；
   - 地图与 Wiki 搜索各自为战（地图搜不到人，Wiki 搜不到地点/神兵/大纲）；
   - `build_dist.py` 缺少缺图退出机制。

### P2（体验打磨、移动端、无障碍与死代码）
1. **移动端与窄屏适配缺口**（Grok Angle 2 重点）：
   - 地图仅有 `@media (max-width: 1420px)` 单一断点，缺少手机端底栏抽屉（bottom sheet）与折叠菜单；
   - Wiki 侧栏固定 `290px`，手机上详情栏极窄；
   - 触屏无 hover/双击：`典籍百科 ▾` 下拉点击直接跳走；L2 精简模式在触屏无名称；关系图谱仅支持鼠标拖拽/滚轮。
2. **可访问性（A11y）与视觉细节**：
   - 多处字号偏小（`9px–10.5px`）、触控热区 `< 44px`；
   - 缺少 `:focus-visible` 焦点环、`aria-label`、`aria-checked`、`aria-selected`、搜索框键盘上下键导航；
   - 状态横幅不会自动消失；`activeVolume` 刷新即重置回卷八；
   - 动画未尊重 `prefers-reduced-motion`；底部 HUD 在 `356px` 抽屉打开时易遮挡。
3. **死代码与资源瘦身**：
   - `renderL2Masterplan`（`web/app.js:696-763`）、`layerSeamlessL2`、`REALM_PORTAL_META.lineColor`、`activeFactionId`（只写不读）均已废弃；
   - `DATA.factions` 匹配用 `hq_poi_id` 而数据存 `hq_poi`；
   - `index.html` 加载了未压缩的 148 KB `leaflet.js`；真实界同时挂载了完整底图 JPEG + WebP 瓦片；
   - `wiki_data.js`（~2.16 MB）首屏同步解析。

---

## 三、全书角色覆盖度审核（Grok Angle 4）

> 当前 Wiki 已收录 **265 位**角色，主角团主干基本完整；主要缺口集中在**彼岸棋局、宗门掌门、轮回任务世界配角**三条线，同时存在一批同人拆条与抽取噪声。

### 3.1 优先建议补录的高价值角色
- **核心 / 彼岸 / 大能**：`如来`（释迦牟尼）、`金皇`（贯通无生老母/西王母）、`九乱天尊`、`无上真佛`、`黑天帝`、`白帝`（补齐五方五帝）、`凤兮`（妖圣本名）、`玄冥鬼帝`（修正与祖巫玄冥的混淆）。
- **宗门世家与榜单高手**：`古尔多`（金帐大汗）、`何七`（东海剑庄庄主，≠ 少庄主何九）、`崔清河`（平津崔氏家主）、`月摩尼光王菩萨`、`雪冷钊`、`蒙南`、`血海罗刹`、`万虫尊者`、`无面天魔`、`血刀头陀`、`碧霞元君`、`柳漱玉`、`唐明月`。
- **轮回任务世界关键角色**：少林/少华山（`心寂`、`朵儿察`、`百变书生`）、天定城（`洛青`）、圣火山（`地尊`、`安国邪`）、大安朝（`陆观`、`魔后`）、兰若/现代（`姥姥`、`南宫冲`）、早期小队（`葛怀恩`、`柯碧君`）。

### 3.2 需合并 / 纠正的重复与别名问题
- **同人拆条（宜合并）**：`魔佛 / 阿难`、`天帝 / 昊天`、`无生老母 / 西王母 / 金皇`、`妖圣 / 妖皇`、`黑帝 / 林风啸`、`赤帝 / 孙楚辞`、`灭天门主（0提及）/ 韩广`。
- **误并别名（宜拆正）**：`何九` 误挂 `何七`；`崔栩` 误挂 `崔清河`；`妖圣` 误挂 `青帝`；`菩提古佛` 误挂 `佛祖`（应补 `准提`）；`阿弥陀佛` 缺 `接引`；`孟奇` 缺 `苏子远 / 元皇 / 雷刀狂僧`。
- **非人物/抽取噪声（宜清理）**：`江东王氏`、`琅琊阮氏`、`凌家`、`雷部`、`周郡`、`宁武`、`卢龙夏`、`陈姓`、`清晰加`、`冲销`、`杜当归`、`白泽妖`、`魔皇爪`（神兵非人名）。

---

## 四、后续最值得做的 4 个高价值方向

1. **【最高回报】全站统一防剧透引擎 + `localStorage` 记忆卷次**：让地图、L2、小世界、寻路、搜索、Wiki、神兵、榜单共享同一个 `activeVolume`，默认阅读者从自己选定的卷次沉浸式探索，绝不提前剧透。
2. **【隐私与合规收尾】一键脱敏脚本路径/文档链接 + 补齐 `LICENSE` / `SECURITY.md` / `NOTICE`**：让公开仓库真正达到规范开源项目水准。
3. **【扩圈体验】手机端响应式布局（Bottom Sheet + 触屏点击友好）**：把桌面的「博物馆舆图」变成微信/手机浏览器里也丝滑可逛的随身百科。
4. **【内容终极打磨】孟奇全书足迹自动回放模式 + 角色名录清洗补齐**（补齐上述 ~30 位关键遗漏角色、清掉 ~13 条噪声与拆条误差）。
