# 《一世之尊》诸天万界交互式舆图志 & 角色 Wiki

> 爱潜水的乌贼所著《一世之尊》**非营利同人交互式世界观地图与典籍百科站**。
> 零构建、纯原生 HTML/CSS/JS + Leaflet `L.CRS.Simple` + WebP 瓦片金字塔 + Canvas 力导向关系图谱。

- **在线体验（世界地图）**：<https://liyuk.github.io/yishizhizun-world-map/>
- **在线体验（角色 Wiki / 关系图谱 / 全书大纲）**：<https://liyuk.github.io/yishizhizun-world-map/wiki.html>
- **项目复盘与可复用工作流**：[docs/POSTMORTEM_AND_WORKFLOW.md](docs/POSTMORTEM_AND_WORKFLOW.md)

---

## 核心特性

- **四重界域联动**：真实界（6144×3456 WebP 瓦片金字塔）+ 九重天 + 九幽地府 + 诸天星海（三大星域 `18` 个小世界独立画卷（全量 `1152×864` 4:3 满幅宋画，零拉伸））。
- **完整空间拓扑**：`38` 域界 · `228` 地标 POI · `297` 条官道/山径/江河水路/东海航线/界门路线（通过连通性、海路合法性与环路冗余度自动化校验，`0 errors, 0 warnings`）。
- **28 座精绘 L2 城池/宗门内图（`250` 栋建筑）**：统一宋刻圆框徽章钉（`.l2-pin`），**默认全显**，并支持顶栏一键切换「`标注：全显 / 精简`」（精简态收缩为 `14px` 宋刻色点，悬停 / 选中 / 放大自动展开），**小世界同样适用**。
- **8 卷防剧透进度条**：按阅读进度动态显隐地标、裁剪路线、过滤搜索与编年史。
- **角色 Wiki & 关系图谱**：`515` 位零噪声角色档案（代表功法/神兵、履历概述、分卷阶段档案）、脏标记优化的 Canvas 力导向关系图谱、全书逆向大纲，并与地图双向深链跳转（`#/poi/` · `#/l2/` · `#/sw/` · `#/char/` · `#/graph` · `#/outline`）。
- **零原著正文**：全部地点事件、人物履历与分卷大纲均为结构化元数据与原创梗概，绝不包含小说原文段落。

## 数据规模总览

| 模块 | 规模 |
|---|---|
| 域界 / 地标 / 路线 | `38` 域界 · `228` POI · `297` 条路线 |
| L2 城池/宗门内图 | `28` 张精绘宋画底图 · `250` 栋建筑 |
| 诸天星海小世界 | `18` 个独立小世界（等比原画渲染） |
| 角色 Wiki | `515` 位人物 · `100%` 含功法/履历/分卷阶段档案 |
| 美术资产 | `473` 套在用 RGBA 精灵 · `32` 张在用地形底图 · `22` 张在用小世界画作 |

## 在线反馈

- 舆图和百科通过顶栏「反馈」提交；游戏内点击右上角工具栏的「在线反馈」图标，标题页底部版权说明旁也有「反馈」入口。
- 提交后会公开创建 GitHub Issue，可附带页面状态、近期操作与报错摘要；Cloudflare Worker 未配置或不可用时，自动降级为预填的 GitHub Issue 链接。
- Worker 部署步骤见 [workers/feedback/README.md](workers/feedback/README.md)。

## 本地运行与构建

```bash
# 1. 启动本地静态预览（支持 localhost 自动开启“编辑 / 资产库”开发按钮，公网可加 ?dev=1）
python3 -m http.server 8788
# 打开 http://localhost:8788/web/index.html

# 2. 构建用于 GitHub Pages 的纯净静态目录 dist/（仅含 Python 标准库依赖）
python3 scripts/build_dist.py
```

## 目录结构

```text
yishizhizun-world-map/
├── web/                              # 前端源码与编译后的数据包（data.js / wiki_data.js）
│   ├── index.html                    # 主舆图志入口
│   ├── wiki.html                     # 角色 Wiki / 关系图谱 / 全书大纲入口
│   ├── app.js / style.css            # 地图引擎与宋刻暗金 UI
│   ├── wiki.js / wiki.css            # 角色 Wiki 与力导向图谱
│   └── vendor/                       # Leaflet 本地依赖
├── assets/                           # 运行时引用的手绘底图、精灵、小世界画作与 WebP 瓦片
│   └── og_cover.jpg                  # Open Graph 社交分享封面图（1200×630）
├── data/                             # 结构化考据 JSON（不包含任何小说原文）
├── scripts/
│   └── build_dist.py                 # GitHub Pages 精简静态打包脚本（重写 ../assets/ -> ./assets/）
├── docs/
│   ├── POSTMORTEM_AND_WORKFLOW.md    # 复盘报告、6 阶段可复用工作流与上线指南
│   └── WORLD_BIBLE.md                # 世界观总纲
└── .github/workflows/deploy-pages.yml # GitHub Actions 自动部署 GitHub Pages
```

## 免责声明

- 本项目为 **非营利开源同人学习作品**，仅用于交流世界观可视化、交互式地图与前端工程实践。
- 《一世之尊》原著著作权归作者 **爱潜水的乌贼** 及相关版权方所有。
- 本仓库与部署站点 **不包含任何小说原文内容**（本地索引源目录 `data/novel/` 已通过 `.gitignore` 严格隔离）。
