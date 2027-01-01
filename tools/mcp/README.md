# 《一世之尊》游戏 AI 代管 MCP 服务

纯 Node ESM `stdio` MCP 服务（零 npm 依赖），通过 `engine/headless/runner.js` 加载同一内容包（`data/`），让 AI 代理以正规玩家接口读取状态、查询可行动作并推进流程。

## 特性与边界

- **零第三方依赖**：直接实现换行分隔的 JSON-RPC 2.0 over stdio 最小 MCP 协议（`initialize`、`notifications/initialized`、`ping`、`tools/list`、`tools/call`）。
- **存档互通**：`save` 输出与网页 `localStorage["ys_saves_v2"]` 完全兼容的 `schemaVersion: 3` 存档容器（默认落盘到 `tools/mcp/saves/<slot>.json`，该目录已加入 `.gitignore`）；`load` 可直接导入网页导出的存档 JSON。
- **不开后门**：默认仅注册 12 个正规玩家工具（`get_state`、`list_actions`、`travel`、`choose_event`、`quest`、`trade`、`equip`、`cultivate`、`battle`、`advance_day`、`save`、`load`），全部走引擎条件校验。
- **Dev 模式**：调试工具（如 `dev_give_silver`）仅在环境变量 `YSZZ_MCP_DEV=1` 时注册，默认关闭。
- **安全边界**：绝不访问 `data/novel/`，存档读写严格限制在 `tools/mcp/saves/`（或 `YSZZ_MCP_SAVE_DIR`）内。

## 环境变量（可选）

| 变量 | 说明 | 默认值 |
|---|---|---|
| `YSZZ_CONTENT_DIR` | 内容包目录路径 | `<repo>/data` |
| `YSZZ_MCP_SAVE_DIR` | 存档落盘目录 | `<repo>/tools/mcp/saves` |
| `YSZZ_MCP_SEED` | 确定性随机数种子 | `20270101` |
| `YSZZ_MCP_DEV` | 设为 `1` 时开启 dev 调试工具 | 关闭 |

## 客户端配置示例

将下方 `<repo>` 替换为你的本地仓库路径。

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "yishizhizun-game": {
      "command": "node",
      "args": ["<repo>/tools/mcp/server.mjs"]
    }
  }
}
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "yishizhizun-game": {
      "command": "node",
      "args": ["./tools/mcp/server.mjs"]
    }
  }
}
```

### Grok / 通用 stdio MCP 客户端

```bash
node ./tools/mcp/server.mjs
```

## 回归自测

```bash
node scripts/test_mcp.mjs
```
