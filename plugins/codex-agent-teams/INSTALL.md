# 安装 Codex Agent Teams

当前版本为 1.0.0，需要 Node.js 22+ 和 Codex 客户端提供的 `codex` CLI，源码构建另需 npm。源码位于 `agent-teams-workbench/plugins/codex-agent-teams/`，与 DSH 插件分别维护。

在已有源码目录执行：

```sh
npm ci
npm run lint
npm run build
npm test
npm run package
```

打包生成 `release/codex-agent-teams/` 本地 marketplace 和 `dist/codex-agent-teams-1.0.0.zip`。发布包已包含运行依赖，不需要为解压包执行 npm 安装。源码依赖、构建产物及本机观测数据不入库。

## 首次安装

打包成功后，仍在源码目录执行：

```sh
codex plugin marketplace add "$PWD/release/codex-agent-teams" &&
codex plugin add codex-agent-teams@codex-agent-teams-local
```

## 更新已安装插件

先按上面的更新流程拉取并重新打包，再在源码目录执行卸载和安装。旧观测数据保留：

```sh
codex plugin remove codex-agent-teams@codex-agent-teams-local
codex plugin marketplace remove codex-agent-teams-local
codex plugin marketplace add "$PWD/release/codex-agent-teams" &&
codex plugin add codex-agent-teams@codex-agent-teams-local
```

如果终端找不到 `codex`，将命令中的 `codex` 替换为本机客户端实际提供的 CLI 绝对路径；本机旧版客户端示例为 `/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex`，其他 Mac 须以实际安装位置为准。

使用 ZIP 时，无需 npm 安装或构建：解压后进入其中的 `codex-agent-teams/`，首次注册用 `codex plugin marketplace add "$PWD"`，再执行上述 `plugin add`。更新时先执行上述两条卸载命令，再注册解压目录并安装。注册后保留该目录位置。

更新后确认安装缓存中的版本为 1.0.0。先关闭旧工作台并重新打开；旧 MCP 进程或已打开的 iframe 不会因磁盘安装包更新自动替换，仍看到旧界面时需重新加载插件或由你重启客户端。安装操作不自动信任 Hooks，也不自动重启客户端。

## 复验

1. 从当前对话重新打开工作台，应直接看到三维办公室、小鸟、猫及悬浮控件；不再出现旧的两行工具栏和自建发送输入框。
2. 宿主支持时默认请求全屏；Codex 自身的悬浮 Composer 仍由客户端提供。
3. 已有子 Agent 应显示真实昵称与观测状态。无需为查看创建新成员，不运行插件建卡或登记流程。
4. 点击成员应打开本地执行浮层，标题右侧只保留关闭按钮，不显示子 Agent 对话图标；关闭或 Escape 返回当前场景，主对话保持不变。
5. 点击任务板、咖啡机或任务入口，进入统一的用户任务面板；检查任务摘录、原话、拆分派发、确认计划、结果与通信的层级和展开。无法明确归属的记录应保留待关联；引用只添加上下文，不自动发送。
6. 在主控原生输入中要求给指定子 Agent 追加任务，由主控使用原生协作工具。空闲成员需要新一轮执行时使用 `followup_task`。
7. 宿主密文如实显示不可恢复；无 WebGL 时显示不可用提示和可访问的成员／任务／通讯入口。

## 性能复验

在几个已有对话分别打开工作台，然后切换到其中一个。离开的工作台应立即停止查询和动画，持续隐藏30秒后释放三维场景；切回后读取新快照并恢复视角与选中成员。仅失去键盘焦点但仍可见时不暂停。关闭工作台不应停止子 Agent。实际客户端如何通知隐藏和卸载，须在客户端验证；隔离宿主的性能按钮不进入发布工作台。
