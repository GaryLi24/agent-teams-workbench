# Agent Teams 开源架构对照与本轮取舍（0.1.22）

日期：2026-10-14。读取公开上游文本和本地源码，没有安装或运行社区项目。上游主分支会变化，本文记录本次读取时的内容。

## 结论

社区项目并非都无法与 worker 通信。OMX、CAO、OpenRig 等可以通过各自控制面、mailbox、终端或 runtime adapter 协调它们托管的 worker；这不等于能从 Codex MCP Apps 界面任意控制当前 Codex 原生子 Agent。

当前插件应继续使用 Codex 原生协作工具执行委派，由公开 Hooks、转录观测和插件记录提供展示依据。最适合本轮借鉴的是事实投影、通讯完整性、证据缺口和操作定位。用户可判断“缺什么、找谁、下一步做什么”，同时保留真实执行与登记状态的区别。

## 一手资料与对照

| 项目 | 本次读取的主要资料 | 实现思路 | 当前插件的借鉴与边界 |
| --- | --- | --- | --- |
| OMX / oh-my-codex | [仓库](https://github.com/Yeachan-Heo/oh-my-codex)、[team工作流](https://github.com/Yeachan-Heo/oh-my-codex/blob/main/skills/team/SKILL.md)、[worker工作流](https://github.com/Yeachan-Heo/oh-my-codex/blob/main/skills/worker/SKILL.md)、[state.ts](https://github.com/Yeachan-Heo/oh-my-codex/blob/main/src/team/state.ts) | 主要面向CLI/tmux团队；状态模块划分tasks、mailbox、dispatch，任务claim/lease与消息通知/投递记录分别处理 | 借鉴稳定任务ID、精确负责人、消息与任务关联；mailbox和租约依赖其运行时，不能把它们当作当前原生子线程已具备的公开能力 |
| AWS Labs CAO | [MCP Apps架构](https://github.com/awslabs/cli-agent-orchestrator/blob/main/docs/mcp-apps.md)、[CODEBASE](https://github.com/awslabs/cli-agent-orchestrator/blob/main/CODEBASE.md) | 自有Backplane控制worker；MCP Apps通过snapshot和RFC-6902 patch展示；有有界事件缓冲与重挂载补历史路径 | 借鉴展示与控制分开、缺口可恢复；本轮保留现有轮询和快照，不为小范围需求引入SSE/新服务。其pause/resume文档明确尚无Backplane route，不视为已实现能力 |
| Agent Orchestrator | [架构](https://github.com/OrchestratorInc/agent-orchestrator/blob/main/docs/architecture.md) | OBSERVE → UPDATE durable facts → DERIVE display status；会话、Hook活动、PR/CI等事实决定展示状态 | 借鉴“展示状态由事实计算”，不因模型说完成或成员本轮结束就验收；分支/worktree/PR/CI管理不属于当前插件现有能力 |
| OpenRig | [Rig Spec](https://github.com/mvschwarz/openrig/blob/main/docs/reference/rig-spec.md)、[仓库](https://github.com/mvschwarz/openrig) | 自有seat/runtime模型；关系有delegates_to、spawned_by、can_observe、collaborates_with、escalates_to；不同边的启动顺序语义不同 | 借鉴关系类型明确、观测关系不等于控制权限；不把父子线/通讯线当成发送入口，不搬入daemon/tmux/配置写入 |
| LoopX | [状态交互模型](https://github.com/loopx-project/loopx/blob/main/docs/state-interaction-model.md)、[仓库](https://github.com/loopx-project/loopx) | goal与事件持久化；dashboard是事实投影，区分task claims、evidence、lease、恢复和用户判断 | 借鉴把机器状态翻译为用户需判断的问题、优先展示关注项；不把读取恢复资料、消息出现或结果写入当成验收/授权 |

OMX并非只有提示词：其state.ts确实导入task claim、mailbox、dispatch等实现。它的CLI/tmux worker控制能力与Codex App插件的公开合同需要分别判断，不能直接宣称两者等价兼容。

## 与当前实现比较

| 关注点 | 0.1.21已有能力 | 本轮0.1.22落点 |
| --- | --- | --- |
| 原生运行与持久登记 | `src/events.mjs`、`transcripts.mjs`、`project.mjs`处理观测；`work.mjs`单独保存最新插件工作记录 | 关注项消费现有workGap/stale/任务字段，不增设运行时或根据自然语言推状态 |
| 通讯可读性 | `communications.mjs`按精确消息ID、本人、目标、工具绑定登记原文；明文优先、不可覆盖；可关联workId | 明确正文来源/完整性和筛选；密文、截断与只有调用事实分别展示 |
| 任务证据 | 支持message/file/verification引用及结果说明；任务级关联与负责人最近通讯分开 | 缺失消息保留原ID并提示；可读证据也标明观测或发送者登记来源 |
| 结果与验收 | 独立result和acceptance；实质修改清除旧验收，特定目标变化清旧结果 | 将结果待验收作为关注项，可定位具体任务，避免结果被历史卡片淹没 |
| 快照与恢复 | 有界恢复资料、显式恢复确认；工作台每2500ms轮询明确绑定的根团队 | 本轮保持现有刷新方式；关注投影不改业务记录、不切换根团队 |

“有revision”不等于完整任务历史：当前work.mjs只保存每项工作的最新记录。本轮不声称提供不可变任务事件账本，也不补造过去的承接、验收或送达历史。

## 本轮正式范围

1. 通讯正文状态：已观测、发送者登记、宿主密文、截断、仅调用事实；来源、完整性与调用结果独立表达。
2. 通讯筛选：全部、需补正文、可读正文、仅调用事实、未关联任务；过滤空态有明确清除入口。
3. 工具栏紧凑关注入口：正文缺口、运行未登记、结果待独立验收、已有过期观测、缺失消息证据；稳定去重并可定位。
4. 任务证据来源与缺口展示；原文补登仍要求发送者保留真实原文、精确匹配调用，不能用摘要或任务卡补造正文。

## 后续候选，未纳入本轮

- **承接确认**：需要owner、所承接revision、来源及时间等独立事实，不根据成员回复语气推断。
- **依赖与交接协议**：需要显式依赖ID、写入边界和交接证据；先解决数据合同，再考虑提示，不自动重派。
- **任务历史**：可评估追加式事件或版本历史；需要并发、恢复、保留期限与迁移设计，不在本轮局部UI改造中顺手加入。
- **增量快照**：仅在事件量或延迟有实测依据时评估CAO式patch/backfill机制。
- **成员直聊/投递回执/后台恢复**：必须有宿主公开合同与相应授权。外部项目有这些能力不代表当前插件可通过私有管道复制。

## 验证边界

本文是一手文档及源码对照，不是社区项目运行评测。0.1.22基础检查、打包检查、真实模型协作和Codex桌面验收分别记录；社区worker通信成功也不能证明当前宿主消息已送达。
