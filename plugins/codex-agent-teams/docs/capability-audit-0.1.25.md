# Agent Teams 能力审计（0.1.25）

日期：2026-10-14。范围：当前插件源码、既有 0.1.22 调研、本地只读 Harness 来源、已安装的 MCP Apps SDK 类型声明和公开 GitHub 一手资料。本轮只做能力核对，不修改 UI、运行时、版本或安装包，不操作共享工作台。

## 结论先行

当前插件已经把 Codex 原生协作的可观测事实投影为成员、通讯、计划、工作记录、证据和独立验收。它没有实现一个拥有自己调度器、mailbox 或子线程输入框的 Agent Teams runtime。

“不能和子 Agent 对话”需要分成两层理解：

1. MCP Apps 标准确实提供 View 向宿主聊天发送 `ui/message` 的能力，但请求参数只有 `role: "user"` 和 `content`，没有目标线程、成员 ID 或子 Agent 路由字段。`updateModelContext` 也只有上下文内容，不是发送到某个成员的通信接口；它通常延迟到下一条用户消息，并且只保留最近一次更新。
2. 因此，当前公开合同不能证明工作台可以把一条面板输入直接送到指定 Codex 子 Agent。当前插件选择使用 Codex 原生主输入框，由主控按原生协作工具委派；这是当前产品边界和技能约束，不应表述为 MCP Apps 宿主绝对禁止发送消息。宿主是否实际支持 `ui/message`、如何处理消息以及是否有未公开的目标路由，仍须以宿主合同和真实页面观察为准。

## 当前插件与版本落点

下表区分核查时点：此前审计针对 0.1.24 源码时记录了旧布局；主控随后在 0.1.25 源码中补上了三栏布局和任务引导，本报告现以当前磁盘源码为准更新结论。

| 能力 | 0.1.21 已有 | 后续版本落点 | 当前证据 | 状态 |
| --- | --- | --- | --- | --- |
| 原生运行观测 | Hooks、转录和项目快照收集成员、调用、计划和通讯事实 | 保持公开观测来源，不根据自然语言猜执行状态 | [`src/project.mjs`](__USER_HOME__/Downloads/codex-agent-teams/src/project.mjs)、[`src/events.mjs`](__USER_HOME__/Downloads/codex-agent-teams/src/events.mjs) | 已有 |
| 工作登记 | `update_team_work` 已写入稳定工作 ID、负责人、目标、约束、结果、证据和独立验收 | 持续协作约束、revision 失效和验收/证据定位进一步收敛 | [`src/work.mjs`](__USER_HOME__/Downloads/codex-agent-teams/src/work.mjs)、[`ui/WorkPlans.tsx`](__USER_HOME__/Downloads/codex-agent-teams/ui/WorkPlans.tsx) | 0.1.21 已有核心能力；不是不可变任务历史 |
| 通讯正文可信度 | 按调用和快照展示通讯事实 | 持续协作中的发送者原文精确绑定、密文/截断/调用事实区分、关注项和证据定位完善 | [`ui/insights.ts`](__USER_HOME__/Downloads/codex-agent-teams/ui/insights.ts)、[`ui/MessageReader.tsx`](__USER_HOME__/Downloads/codex-agent-teams/ui/MessageReader.tsx)、[`docs/community-research-0.1.22.md`](__USER_HOME__/Downloads/codex-agent-teams/docs/community-research-0.1.22.md) | 基础展示已有；0.1.22 完善可信度与定位 |
| 画布 | 成员节点、父子关系、成员所属工作卡、通讯线 | 关注项定位、通讯避障、通信 pair 稳定、独立任务栏和过渡动画 | [`ui/main.tsx`](__USER_HOME__/Downloads/codex-agent-teams/ui/main.tsx)、[`ui/layout.ts`](__USER_HOME__/Downloads/codex-agent-teams/ui/layout.ts)、[`ui/graphMotion.ts`](__USER_HOME__/Downloads/codex-agent-teams/ui/graphMotion.ts) | 0.1.25 当前为主控→成员→任务三栏 |
| 任务先出现、独立任务区 | 0.1.24 核查时没有独立任务节点，工作卡挂在成员下方 | 0.1.25 已将任务按 owner 独立排布，未知 owner 也有任务区域，并用 360ms 坐标过渡保持移动连续；任务先于成员的隔离页面用例已由主控验证连续移动（见交付报告），不伪造真实历史顺序 | [`ui/main.tsx`](__USER_HOME__/Downloads/codex-agent-teams/ui/main.tsx)、[`ui/layout.ts`](__USER_HOME__/Downloads/codex-agent-teams/ui/layout.ts)、[`ui/graphMotion.ts`](__USER_HOME__/Downloads/codex-agent-teams/ui/graphMotion.ts) | 独立区及隔离顺序已验证；宿主待验证 |
| 任务补充引导 | 0.1.24 没有任务级复制引导 | 0.1.25 复制含 `sessionId`、`workId`、`revision`、`ownerId` 和标题的引导，用户回到主会话填写并发送 | [`ui/WorkGuidance.tsx`](__USER_HOME__/Downloads/codex-agent-teams/ui/WorkGuidance.tsx)、[`docs/horizontal-review-0.1.25.md`](__USER_HOME__/Downloads/codex-agent-teams/docs/horizontal-review-0.1.25.md) | 已实现；只复制，不隐式发送 |
| 面板直接发给子 Agent | 没有目标成员输入框或插件直投工具 | 技能明确用户通过主控原生输入框沟通 | [`skills/agent-teams/SKILL.md`](__USER_HOME__/Downloads/codex-agent-teams/skills/agent-teams/SKILL.md)、当前 `ui/main.tsx` 只使用 `requestDisplayMode`/`openLink` | 未实现；宿主路由能力未知 |
| 租约、mailbox、后台调度、可靠送达回执 | 没有 | 明确不从社区项目搬入私有运行时能力 | [`docs/community-research-0.1.22.md`](__USER_HOME__/Downloads/codex-agent-teams/docs/community-research-0.1.22.md) | 未实现 |

当前 `workItems(snapshot)` 的任务 owner 集合独立于 `snapshot.members`；画布先生成成员节点，再为每个 owner（包括未观测负责人）生成独立 `work:<ownerId>` 任务节点。`teamLayout` 将主控、成员和任务放在横向三栏，`useGraphMotion` 对节点坐标使用 360ms 过渡。任务可以先登记并在画布占位，但任务节点仍不是一个独立调度器，也不等于已经创建或启动了原生成员。

## 社区项目：真实可借鉴点

以下不是把项目名称当作能力证明，而是按实际源码或一手文档核对后的架构对照。

| 项目 | 一手实现事实 | 对当前插件的具体借鉴 | 当前落点 |
| --- | --- | --- | --- |
| [oh-my-codex](https://github.com/Yeachan-Heo/oh-my-codex) | [`src/team/state.ts`](https://github.com/Yeachan-Heo/oh-my-codex/blob/main/src/team/state.ts) 将任务状态、claim/lease、mailbox、dispatch 分开持久化；其 team/worker skill 依赖 CLI/tmux 团队运行时 | 稳定 task ID、负责人、任务 claim 与通讯记录分离；可借鉴数据边界 | 当前已有稳定 `workId`、owner、通讯 `messageId` 和 evidenceRefs；没有 mailbox/lease/dispatch runtime |
| [AWS Labs CLI Agent Orchestrator](https://github.com/awslabs/cli-agent-orchestrator) | [MCP Apps 架构](https://github.com/awslabs/cli-agent-orchestrator/blob/main/docs/mcp-apps.md) 将自有 Backplane 控制面和 MCP Apps snapshot/patch 展示分开，并有事件缓冲与重挂载路径 | 展示与执行控制分开；快照重挂载时保留事实和缺口 | 当前已有轮询快照、绑定 session 和不猜送达；没有 CAO Backplane、SSE/patch 或 worker 控制面 |
| [Agent Orchestrator](https://github.com/OrchestratorInc/agent-orchestrator) | [architecture.md](https://github.com/OrchestratorInc/agent-orchestrator/blob/main/docs/architecture.md) 明确 OBSERVE → UPDATE durable facts → DERIVE display status；运行会话由 daemon/worktree/PTY 管理 | 展示状态应由事实投影，模型自述不能直接完成验收；可借鉴事实层和展示层分离 | 当前已有 `project` 快照、工作记录、关注项和独立验收；没有 daemon、PTY、worktree、PR/CI 生命周期 |
| [OpenRig](https://github.com/mvschwarz/openrig) | [RigSpec](https://github.com/mvschwarz/openrig/blob/main/docs/reference/rig-spec.md) 定义 `delegates_to`、`spawned_by`、`can_observe`、`collaborates_with`、`escalates_to` 等关系，并区分启动顺序和权限 | 关系类型要表达语义，观察关系不等于控制权限；任务、成员、通讯边不应混为一种线 | 当前只有父子、owner、通讯三类展示关系，尚未有权限化关系模型 |
| [LoopX](https://github.com/loopx-project/loopx) | [状态交互模型](https://github.com/loopx-project/loopx/blob/main/docs/state-interaction-model.md) 和其现行协议文档将事实、事件回放、恢复和用户判断分开；旧 events.jsonl 实验已明确退休 | 关注项、恢复、证据和用户判断分开；不要把 dashboard 的显示状态当执行状态 | 当前已有 recovery pending、关注项和验收 pending；没有事件账本或完整回放 |

因此此前“社区项目都不能和子 Agent 通信”的说法不准确。上述项目中，OMX、CAO、Agent Orchestrator、OpenRig 都能在自己托管的 runtime/control plane 中协调 worker；它们的通信入口不能迁移为 Codex 原生子 Agent 的公开 API 证据。当前插件借鉴的是事实投影、任务/通讯分离、证据缺口和可恢复展示，尚未借入这些项目的后台调度和成员直投能力。

## 用户实际可以做什么

| 用户动作 | 当前可执行路径 | 工作台能展示什么 | 当前限制 |
| --- | --- | --- | --- |
| 开启团队协作 | 在 Codex 主会话选择 `/agent-teams` 或 `$agent-teams`，附任务发送 | 当前根团队、成员、计划、通讯和工作记录 | 插件不创建原生线程，不替代客户端输入框 |
| 让主控拆分任务 | 在主会话要求主控按角色拆分、登记和委派 | 成员、owner、`workId`、目标、约束、结果、验收 | 拆分和派发由主控原生能力决定；面板不能直接调度 |
| 先登记任务再找成员 | 要求主控先调用 `update_team_work`，再决定是否创建/复用成员 | “计划”视图和画布任务栏可出现负责人 ID 对应的独立工作记录；未知 owner 有占位 | 画布占位不等于已创建或已启动成员，不能靠面板直接调度 |
| 查看多个任务 | 在“计划”视图查看任务栏；同一负责人可用叠卡、方向键、滚轮切换 | 当前工作、历史任务、结果、证据、验收状态 | 任务仍按 owner 分组，任务依赖关系尚未作为独立可视边展示 |
| 运行中补充要求 | 回到 Codex 主输入框告诉主控，明确点名成员或任务 | 通过新通讯/工作记录和 revision 观察是否登记 | `ui/message` 不能证明目标子 Agent；送达、理解和实际执行需分开核对 |
| 完成后继续新任务 | 在主会话要求复用成员并登记新的工作 | 新旧 `workId`、负责人、结果和验收可分开展示 | 是否复用同一原生成员由主控和宿主决定，插件不替用户承接 |
| 阶段结束后恢复 | 用同一 `workId` 明确继续，主控重读约束和证据 | revision、阻断、下一步、验收 pending | 本轮/turn 结束不等于任务完成 |
| 验收和返工 | 主控登记失败、修改指定范围、提交新结果再独立验收 | 失败原因、新证据和验收版本可追溯 | 插件不执行验收，不把结果自动标为通过 |
| 取消或成员不可用 | 用 Codex 原生中断/关闭或重启后重新核对成员列表 | 保留中断、成员不可用和未确认状态 | 没有公开合同证明文件撤销、消息撤回或客户端队列已撤销 |
| 直接给某个子 Agent 发私信 | 当前插件没有指定子Agent直投入口 | 可以查看已观测通讯或发送者登记正文 | 当前插件采用主控原生协作路径；Codex App原生子线程能否直接输入不在本报告确认范围 |

## 任务先于成员和横向任务区

### Harness 一手实现

Harness `TeamCanvas.tsx` 的 `teamGraph` 将 `view.tasks` 过滤后按 owner 分组，先创建 `member:*` 节点，再创建 `task:*` 或 `tasks:*` 节点；任务节点位于独立 `taskColumnX`（成员存在时为 `542`），并通过 `ownership:*` 和 `dependency:*` edge 连接。它已经是“任务与成员分离”的数据模型，虽然当前实现的 reveal 时间仍由成员节点作为 ownership source 推导。

其本地只读来源 [`graph-motion.ts`](__USER_HOME__/gary-harness-plugins/plugins/agent-teams/ui/graph-motion.ts) 中，非成员节点的 start 至少取 `now + 320` 和 ownership source start 加 `360`；这形成“成员先出现，任务随后出现”的进入动画。该文件位于本机 Harness 来源，不是本项目源码，也没有可据此确认的公开 Codex 宿主合同。

### 0.1.24 核查时点与 0.1.25 当前实现

0.1.24 核查时点的旧实现曾是：

1. `teamLayout(members, ..., workOwners)` 以成员层级计算成员位置，并把每个 owner 的工作节点放在该成员下方。
2. `setNodes` 只遍历 `snapshot.members`；每个成员最多追加一个 `work:<memberId>` 节点，工作卡内部再叠放多个任务。
3. `edges` 只建立父子关系、成员到工作卡的 ownership 关系以及成员之间的通讯线，没有任务之间的 dependency edge，也没有独立任务节点 ID。

0.1.25 已完成：

- `teamLayout` 将主控、成员和任务分别放入横向三栏；
- `ui/main.tsx` 以所有 task owner 生成独立任务节点，未知 owner 也能占位；
- `useGraphMotion` 用 360ms 坐标过渡处理轮询、增删和布局移动；
- `WorkGuidance` 只复制精确任务引导，不发送消息、不修改工作记录。

当前仍缺少或尚未证明：

- task-to-task dependency 的可视边；
- 从任务节点反向定位负责人、工作详情和通讯证据的统一交互合同。

0.1.25 的任务节点和坐标过渡仍是展示层能力，不是独立任务 runtime；任务先登记只表示插件记录和画布占位，不能推断成员已创建、已收到或已开始执行。

## MCP Apps 通信合同与当前选择

本地依赖 `node_modules/@modelcontextprotocol/ext-apps/dist/src/spec.types.d.ts` 给出以下公开合同：

- `McpUiMessageRequest.params`：`role: "user"`、`content: ContentBlock[]`；没有 `targetId`、`sessionId` 或 thread 字段。
- `McpUiUpdateModelContextRequest.params`：可选 `content` 或 `structuredContent`；文档说明上下文通常延迟到下一条用户消息，且只保留最近一次更新，不触发 follow-up。
- 宿主能力通过 `hostCapabilities.message` 与 `hostCapabilities.updateModelContext` 表达；能力存在只证明宿主支持该标准方法，不证明它支持子 Agent 目标路由。

一手标准入口：[MCP Apps ext-apps specification](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx)、[App.sendMessage 类型声明](https://github.com/modelcontextprotocol/ext-apps/blob/main/src/app.ts)（仓库可能随版本变化）。当前插件源码未调用 `app.sendMessage` 或 `app.updateModelContext`；技能明确让用户通过 Codex 原生主输入框与主控协作。这是产品选择，不能扩写成宿主禁令。若未来要增加面板发送，应先验证宿主能力、消息进入哪一层会话、失败/取消语义和用户授权，再设计目标选择。

## 建议优先级（本报告不实施）

1. **已实现任务独立展示**：后续若加入blockedBy与任务依赖，先定义可靠数据合同，不猜字段。
2. **已实现横向三栏**：任务依赖边仍未实现，不能用通信边替代。
3. **最后补动画合同**：显式记录 node/edge 的 reveal phase，支持任务先于成员、成员先于任务和并行三种可解释模式；快照轮询、删除和 reduced-motion 必须保持几何稳定。
4. **保持输入边界**：先继续让主控负责实际委派。只有取得目标子 Agent 路由的公开宿主合同后，才评估工作台发送入口；不能用 `ui/message` 的成功返回冒充已送达、已理解或已执行。

## 证据边界

本报告核对了当前源码、本地 Harness 来源、已安装 SDK 类型声明和上述公开 GitHub 文档。没有运行社区项目，没有修改 Harness，没有安装 0.1.25，也没有在宿主页面验证 `ui/message` 的实际路由。关于宿主是否存在未公开的子 Agent 目标能力、用户消息在宿主内部如何排队以及取消后的实际副作用，均保持未知。
