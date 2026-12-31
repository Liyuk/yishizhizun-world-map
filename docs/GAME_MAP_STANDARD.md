# 《一世之尊》剑网三水准 · 游戏可运行世界舆图标准（v3.1）

为确保地图不仅是“好看的插画”，而是**拿去开发 RPG / MMORPG 也能直接跑起来的世界舆图**，本项目定义并由自动化脚本 [validate_game_graph.py](../scripts/validate_game_graph.py) 强制校验以下五大标准：

## 一、五维拓扑与物理合法性（硬性指标）
1. **真实界强连通（0 孤岛 / 0 死链）**：仅使用 `imperial_road`（官道）、`mountain_trail`（山径）、`river_waterway`（水路）、`sea_route`（海路），从大晋中枢 `神都` 出发必须 **100% 可达真实界全部 11 大区的所有据点**。
2. **诸天全局连通（100% 可达）**：启用 `dimensional_portal`（界门/轮回传送）后，全部 **33 个域界（含九重天、九幽魔域、4 诸天枢纽与 16 个独立小世界）** 均无断链。
3. **海路物理合法**：所有 `sea_route` 航线端点必须是沿海港口或海岛（如琅琊、临海、静波城、望潮石、东海剑庄、长门岛、三霄岛、海眼等），严禁内陆城市直连海路。
4. **跨界边界合法**：真实界与九重天 / 九幽 / 轮回空间 / 小世界之间**仅允许通过 `dimensional_portal` 连接**，禁止陆路、水路或海路直接穿界。
5. **同域防重叠间距**：同一区域内相邻建筑节点需保持合理视觉与点击间距，避免点击热区相互遮挡。

## 二、标准游戏运行时 Schema（[game_nav_export.json](../data/game_nav_export.json)）
- **节点（Node / POI）**：`id`, `name`, `region_id`, `layer`, `building_layer`（`city`/`sect`/`clan`/`ruin`）, `x/y`, `recommended_realm`（境界建议）, `zone_safety`（安全区/江湖中立/险地争夺/绝境禁地）, `has_courier`（是否可作车夫驿站）, `services`（车夫驿站/渡口楼船/客栈/六扇门悬赏/门派传功/界门传送）, `has_interior`。
- **边（Edge / Route）**：`id`, `from`, `to`, `type`, `label`, `distance_li`, `travel_days`, `cost_silver`（车船路费，单位：两银子）, `requirement`（通行要求）, `bidirectional: true`。
- **邻接表（Adjacency List）**：预构建双向加权邻接表，可直接导入 Unity / Unreal / Godot / Web 客户端执行 A* / Dijkstra 实时寻路。

## 三、剑网三式「车夫驿站 · 实时寻路」交互体验
- 任意城池/宗门/建筑支持 `🚩 设为起点`、`🏁 设为终点`；
- 支持三种策略切换：**综合最快**（官道 + 水路 + 海路）、**纯陆路官道**、**含跨界传送**；
- 地图上实时以**高亮朱金流光折线 + 途经驿站序号气泡**呈现可行路线，并给出总里程（里）、耗时（日）、车船费（两银子）、最高风险境界及逐段换乘明细。

## 四、纯地形与独立建筑分层建模
- 所有底图（大总图 584 张 XYZ 瓦片 + 4 张 L2 建筑群空地底图）**纯地形无建筑**；
- 全部 **22 套透明 RGBA 建筑模型**（`assets/v3/sprites/*.png`）独立分层渲染，鼠标可逐座悬停抬升发光与点击。
