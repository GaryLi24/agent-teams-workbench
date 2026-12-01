# Agent Teams Workbench

给 AI 团队一间小办公室。适用于 **Codex** 与 **DeepSeek Harness（DSH）** 的多 Agent 可视化工作台。

作者：**garyli24** · 两版插件：**1.0.0** · 原创代码与素材：**MIT**

[下载 1.0.0 安装包](https://github.com/GaryLi24/agent-teams-workbench/releases/tag/v1.0.0) · [DSH 官方社区介绍](https://github.com/deepseek-ai/deepseek-harness/discussions/14692)

![Codex 办公室：本地模拟演示](docs/media/codex-states.jpg)

[观看 20 秒本地模拟演示](docs/media/agent-teams-20s.mp4)

## 能做什么

三维办公室把成员、任务与沟通放在一起：运行时打字和光环、等待时的状态提示、失败烟雾、新成员入场、增量通信信封，以及空闲小动作。猫咪会巡视、玩毛线球，窗景随本地时间切换白天、黄昏和夜晚。

任务入口按用户交代的事情展示原话、分工、计划、进展、相关通信和回复。长内容按需展开；来源不明的记录保留待核对。角色动作只是反馈：**成员本轮结束、任务卡完成与用户验收是不同事实。**

截图和视频由当前 1.0.0 源码与合成数据生成，均为本地模拟演示，不代表真实宿主安装、模型调度、队列或审批已验收。

## 两个版本的差异

| | DSH 版 | Codex 版 |
| --- | --- | --- |
| 源码 | `plugins/dsh-agent-teams` | `plugins/codex-agent-teams` |
| 宿主 | **仅 DSH 0.2.3-alpha.2** | 支持插件、Hooks 和 MCP Apps 的 Codex 客户端 |
| 记录来源 | 官方团队运行时、会话投影与任务记录 | 公开 Hooks 与已适配版本的本地转录 |
| 点击成员 | 通过宿主组件查看对应成员对话 | 留在当前工作台查看执行记录 |
| 追加指令 | 宿主成员对话能力 | 在 Codex 原生主输入中交给主控处理 |
| 任务整理 | 有界记录可交给当前配置模型辅助整理 | 按用户原文摘录、原生派发和计划组织；不做跨轮语义归组 |

Codex 当前明确适配的转录版本包含 `0.171.0-alpha.13.2`；其它版本应以工作台观测提示为准。未知、缺失或加密正文不会补造。插件不替代宿主权限、任务执行和人工验收。

## 复制给你的 Agent

### Codex

```text
请安装 GaryLi24/agent-teams-workbench 的 Codex 插件 1.0.0。
先阅读 https://github.com/GaryLi24/agent-teams-workbench 的 README 和
plugins/codex-agent-teams/INSTALL.md，核对客户端支持插件与 MCP Apps。
下载 v1.0.0 Release 的 codex-agent-teams-1.0.0.zip，解压到一个长期保留的目录。
使用本机 Codex CLI 注册解压目录中的 marketplace，安装
codex-agent-teams@codex-agent-teams-local，并回读安装版本。
不要覆盖其它插件或自动信任 Hooks，不要重启正在执行任务的客户端。
如需用户完成信任或重启，说明具体步骤。
```

从 ZIP 安装的命令（在解压后的 `codex-agent-teams` 目录执行）：

```sh
codex plugin marketplace add "$PWD"
codex plugin add codex-agent-teams@codex-agent-teams-local
```

发布包已包含运行依赖；宿主需要可用的 Node.js 22+。找不到 `codex` 时，先定位客户端自带 CLI，不猜安装路径。升级已安装同名插件时先阅读 [详细安装说明](plugins/codex-agent-teams/INSTALL.md)，保留观测数据。

### DSH

```text
请安装 GaryLi24/agent-teams-workbench 的 DSH 插件 1.0.0。
先阅读 https://github.com/GaryLi24/agent-teams-workbench 的 README，
核对我的 DSH 必须为 0.2.3-alpha.2；版本不同就报告不兼容，不放宽门禁。
从 v1.0.0 Release 下载 gary-dsh-agent-teams-1.0.0.tgz。
使用我实际安装的官方 dsh CLI，将该文件添加到 desktop profile，
安装后回读 @gary/dsh-agent-teams 的版本与状态。
不要把双插件源码主仓库直接当作 DSH 安装包；不要重启正在执行任务的客户端。
```

先正常退出 DSH，再自行执行（在已下载安装包的目录中）：

```sh
dsh plugin --profile desktop add ./gary-dsh-agent-teams-1.0.0.tgz
```

本机未设置 `dsh` 命令时，macOS 默认安装位置的完整命令是：

```sh
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" plugin --profile desktop add ./gary-dsh-agent-teams-1.0.0.tgz
```

其它系统或安装位置请先定位实际 CLI。安装成功后重新打开客户端并启用插件。在授权的团队任务里使用 `/agent-teams`；仅安装不会替所有会话开启组队。

## 使用

先给 Agent 一个明确的小任务，例如“请让成员分别实现演示页面和检查交互”，然后打开 Agent Teams 工作台。

- 点击角色或名牌查看成员；任务板和任务入口打开统一阅读窗。
- 观察状态文字与动画，再打开记录核对原因。等待输入不等于执行失败，本轮结束不等于验收。
- DSH 的任务分工和实际执行由官方团队工具负责；辅助提示可能影响模型的协作方式，不保证每轮模型都遵循。
- Codex 的工作台以观测为主，追加指令由主控使用原生协作工具处理。
- 场景隐藏时减少展示资源消耗，不会因此停止后台 Agent。

![DSH 任务详情：本地模拟演示](docs/media/dsh-task-detail.jpg)

## 从源码构建

根目录是双插件开发仓库，**不是可直接安装的 DSH 包**。Node.js 24.22.3 用于 DSH 的构建与检查。

```sh
# DSH：在仓库根目录
npm ci
npm run check:dsh
npm run build:dsh
npm run test:dsh
npm pack --workspace @gary/dsh-agent-teams --ignore-scripts --pack-destination dist

# Codex
cd plugins/codex-agent-teams
npm ci
npm run lint
npm run build
npm test
npm run package
```

DSH 的 `dist/` 首次打包前需执行 `mkdir -p dist` 创建。Codex 的测试含构建入口检查，因此先 build 再 test。源码克隆及依赖安装仅用于开发；普通使用者下载 Release 即可。

## 本地演示

安装上述开发依赖后，在根目录执行：

```sh
node demos/build-codex.mjs
node plugins/dsh-agent-teams/previews/build-office.mjs
node demos/serve.mjs
```

访问 `http://127.0.0.1:4188/codex/` 与 `http://127.0.0.1:4188/dsh/index.html`。演示只绑定本机回环地址，使用合成数据，不连接真实会话。光照预览不会改系统时钟。拍摄 DSH 素材时，可在地址中加 `capture=1` 隐藏辅助控件，或在预览设置中点击“隐藏预览控件”。

## 隐私、许可与反馈

Codex 版在本机读取允许范围内的团队记录，不接入客户端私有管道。DSH 版的辅助整理会把有界的任务与通信材料交给**用户当前配置的模型服务**；它遵循该模型服务的数据处理方式，并非完全离线功能。没有额外的开发者内容上传服务。

公开仓库使用自有 MIT 几何头像；开发版本中从 Codex 客户端提取的头像不随本版分发。第三方依赖的许可仍分别适用，见 [NOTICE.md](NOTICE.md) 和各插件的许可证文件。项目不由 OpenAI 或 DeepSeek 发布或背书。

反馈请附宿主版本、插件版本、复现步骤和脱敏截图。**不要提交个人会话转录、密钥、Cookie、内网地址或企业原始资料。** 安全问题先用仓库私密安全报告渠道处理，参见 [SECURITY.md](SECURITY.md)。

DSH 官方项目通过 `dsh-plugin` GitHub topic 发现社区插件，并提供 GitHub Discussions。第三方目录 `dsh-plugin.org` 与 `deepseekplugins.com` 均为非官方，收录不代表官方认证。当前发布和验证状态见 [发行记录](docs/RELEASE-1.0.0.md)，公开前检查见 [开源检查记录](docs/OPEN_SOURCE_REVIEW.md)。
