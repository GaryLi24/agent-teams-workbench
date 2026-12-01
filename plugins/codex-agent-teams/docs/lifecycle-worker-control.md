# 版本、打包与中断恢复盘点

日期：2026-10-14

本报告对应 `lifecycle-control-022`，由同一原生成员线程继续完成。只读核对指定源码和文档，仅写入本文件；没有安装、构建、修改共享页面或个人配置。

## 读取过程与中断事实

- 中断前实际完成的读取：工作记录 `lifecycle-control-022` 的目标、约束、验收和 revision 1，以及主控派发的指定文件清单；当时尚未读取指定源码文件。
- 主控随后执行了明确的原生 `interrupt_agent`。快照记录该调用实际返回；主控反馈 `previous_status=running`，随后原生成员列表显示 `interrupted`。
- 主控提供的工作台事实：当前显示“已中断、任务受阻、结果未登记、验收 pending”，并保留原目标和中断原因；截图为 `interrupted-work-blocked.jpg`。这是主控的真实 UI 观察，不是本成员独立操作或独立截图。
- 恢复后读取最新工作记录 revision 3，从原版本/打包合同盘点继续；原工作 ID、ownerId、目标和只读约束均保留，没有创建新工作或继承其他工作的结果。

中断/恢复结论：本次证据支持“显式中断会保留工作记录和验收边界，恢复可沿同一 workId 继续盘点”。它不证明成员已经完成业务任务，也不证明任意取消、换任务或重启后的宿主流程都已通过。

## 版本入口

| 文件 | 位置 | 实际依据 |
| --- | --- | --- |
| `package.json` | `package.json:3` | npm 包版本为 `0.1.22`；`package:13` 指向 `node scripts/package.mjs`；`engines:7` 要求 Node.js 22+ |
| `package-lock.json` | `package-lock.json:3,9` | lock 根版本和根 package 版本均为 `0.1.22` |
| 插件 manifest | `.codex-plugin/plugin.json:3` | 插件版本为 `0.1.22`；`skills:8`、`mcpServers:9`、`hooks:10` 指向随包入口 |
| 事件版本 | `src/events.mjs:3-4` | 插件 `VERSION=0.1.22`，只读转录适配版本为 `0.162.0-alpha.17.2` |
| MCP Apps 版本 | `ui/main.tsx:21` | App 声明版本为 `0.1.22`，公开 display modes 为 `inline`、`fullscreen` |
| 安装说明 | `INSTALL.md:1-3` | 文档标注 Agent Teams 0.1.22，预打包目录不需要 `npm install`，运行环境需要 Node.js 22+ |

## 打包范围与合同

- `scripts/package.mjs:5` 从 `package.json` 读取版本，避免脚本另写版本号。
- `scripts/package.mjs:19-26` 清理并重建 `release/codex-agent-teams`，复制 `.codex-plugin`、`.mcp.json`、`hooks`、`skills`、`assets`、README、许可证、验证文档和 `docs`；再复制 `dist/server.mjs`、`dist/hook.mjs`、`dist/workbench.html`，并生成 `.agents/plugins/marketplace.json`。
- `scripts/package.mjs:27-38` 检查关键入口、manifest 版本一致、28 组原生头像及其 SHA-256/内联资源、自建输入栏残留；不通过则打包失败。
- `scripts/package.mjs:39-43` 生成 `dist/codex-agent-teams-0.1.22.zip`，发布目录和 ZIP 都以 `codex-agent-teams` 为根目录。
- `INSTALL.md:29` 明确 ZIP 不是 marketplace 路径，需解压后注册目录；安装后保留 marketplace 目录。
- `VALIDATION.md:7-13` 记录 lint、定向 UI 检查、MCP 检查和打包 CRC 证据，同时明确这些不等于宿主布局、Hook 捕获或真实模型行为验收；安装、Hooks 信任、个人 marketplace、客户端重启和最终桌面交互仍由用户执行。

## 行为与验收限制

- `src/events.mjs:6-10` 将符合格式的协作参数识别为密文，不解密、不冒充正文；`src/events.mjs:33-50` 仅保存团队工具参数，普通工具不复制命令、文件内容或凭据。
- `src/events.mjs:54-80` 只适配已知转录事件；任务完成、中断、错误和协作工具调用分别映射，未知记录不推导状态。
- `ui/main.tsx:21` 只声明 MCP Apps 公开 display modes；声明不证明客户端一定展示、放大或完成最终视觉布局。
- `INSTALL.md:37-43` 要求用户审核并信任 Hooks，按客户端要求重新加载/重启，并在目标对话中选择并发送 `$agent-teams`；安装不会自动信任 Hooks。
- `INSTALL.md:46-58` 将成员创建、续作、连续追加、压缩恢复、真实通信登记和共享文件交接列为建议实测；消息返回不等于送达，登记原文不等于解密或回复。
- `VALIDATION.md:13` 明确 0.1.22 代码和资源交付不代表此前完整任务链路的真实客户端验收已完成；`VALIDATION.md:37-42` 还记录 Computer Use 被宿主安全策略拒绝，不能以替代入口绕过。

## 当前交付判断

版本入口和打包合同已完成只读核对；本次显式中断、工作保留和同一工作恢复也有主控提供的原生/UI证据。剩余限制是宿主行为限制，不是本次盘点内部阻断：取消/换任务、验收失败返工、成员不可用、重启/压缩全链路和最终桌面视觉仍需独立人工或宿主可用能力验证。不能把本报告或中断恢复证据宣称为完整插件交付通过。

本工作完成仅表示“版本/打包合同盘点和中断恢复事实记录已交付”。独立验收仍由主控登记，不能因为工作记录 `completed` 而自动视为 `acceptanceStatus=passed`。
