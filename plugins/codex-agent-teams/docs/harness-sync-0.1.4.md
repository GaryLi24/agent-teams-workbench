# Harness 0.1.49 对照与 Codex 0.1.4

日期：2026-10-12。只修改 `__USER_HOME__/Downloads/codex-agent-teams`。Harness 和 Gary Agent 是只读来源，未修改客户端、个人配置或安装态。

## 来源与迁移原因

用户要求对照当前项目 Agent Teams 0.1.49 最新补齐的优化。基准安装包：

```text
__USER_HOME__/gary-harness-plugins/dist/gary-dsh-agent-teams-0.1.49.tgz
```

包内版本为 0.1.49，SHA-256：`c93cfcd957917dcc922908785ad72af8d2a5b54f381a709380845c2352ebdcf3`。审查包含 index.mjs、context.mjs、TeamCanvas.tsx、VALIDATION.md 和优化计划第23–27节。交付前复核时工作区已变为 0.1.50，因此本轮版本事实以不可变的 0.1.49 包为准，未自动扩大同步范围。

这些变化解决持续团队工作中三类断点：实际委派没有同步登记、历史阅读与实时增量互相干扰，以及压缩后目标／纠正／证据没有稳定恢复入口。Codex 的运行、消息和上下文接口不同，迁移目标是相同的交互与协作结果，不复制 Harness 私有宿主合同。

## 逐项映射

| Harness 来源 | Codex 0.1.4 实现及边界 |
| --- | --- |
| 0.1.44：同负责人任务组折叠、固定高度滚动、返回当前工作 | 原生计划与插件工作记录按负责人分组，局部 340px 滚动；刷新不自动抢位置，关闭详情只在负责人最近运行且仍有进行中记录时返回当前工作。三种视图保持挂载，切换保留画布状态。 |
| 0.1.45：委派与任务登记闭环，完成卡只保留历史负责人 | 新增插件工作记录工具，稳定工作 ID、精确 ownerId、revision 冲突控制；Skill／Hook 要求 Lead 登记后再原生委派，成员维护自己记录。运行却无已确认进行中计划／记录时显示登记缺口。完成卡不显示当前活动边框。这不是原生共享任务 CRUD，也不是强制模型调度器。 |
| 0.1.46：移除独立引导统计，统一官方完整历史 | Codex 版没有独立引导次数统计，无须模拟删除。没有已确认的原生 ChatView 嵌入合同，保留已观测输出／轨迹、独立通讯阅读与原生聊天操作；不声称等价提供完整聊天历史。 |
| 0.1.47：主控先独立工作，无工作时可响应等待 | 迁移到 Skill／Hook 策略：先推进不依赖结果的工作，无其他工作且确实依赖结果才采用宿主原生短时等待，支持时 10–30 秒。Codex 插件没有已确认的 TeamService.waitForChange、Inbox、concludeTurn 同款合同；未增加虚假的队列让轮工具，不改变排队或取消成员。 |
| 0.1.48：最新通讯在上、两行预览、真实时间、逐消息飞行 | 列表最新在上，日期时分秒、紧凑元信息与两行预览，正文独立阅读。按消息 ID 去重，每条增量排队，SVG 使用 begin=indefinite／beginElement。首次历史、隐藏／切视图期间、结果更新与减少动态效果不补播。Codex 时间明确来自转录调用开始／Hook 采集，不冒充 Harness queued 的真实发送或送达时间。 |
| 0.1.49：持续维护工作资料，压缩后有界恢复与确认 | 工作记录保存目标、约束来源、验收、证据、阻断、下一步。公开 SessionStart(source:compact) 后提醒核对，MCP 返回最多 10000 UTF-16 字符的资料、截断与省略标记，模型显式确认最新 compactionId。PreCompact／PostCompact 只观察，读取不确认，旧确认不覆盖新压缩。确认是模型报告核对，不是 Harness runtime-context 呈现回执或业务验收。 |

## 数据与身份

- 七个 MCP 工具；新增 update_team_work、get_team_recovery_context 和 confirm_team_recovery。恢复正文只在 structuredContent 返回，避免重复两份。
- get_current_team_context 的 currentSessionId 来自宿主真实线程元数据，observedTeamSessionId 来自有界 Hook 父子关系，仅是候选根。工作工具要求根 sessionId、当前线程归属及精确负责人；缺元数据、跨团队、成员越权及自身线程误当根均拒绝。历史关系不构成实时成员证明或用户授权。
- work/ 每团队最多 200 条，六个正文领域字段各限 12000 UTF-16 字符，超长拒绝；文件原子写入，revision 防覆盖，mkdir 写锁跨进程互斥。异常遗留锁明确报错，不自动清除。目录 0700、文件 0600，不自动上传或清理。
- 动态用户资料经 MCP 返回，固定 Hook 指引不插值用户正文或提升为开发者权限。完整工作原文按需通过 get_team_snapshot({sessionId,workId}) 读取，不修改原始转录／摘要。
- 恢复只使用已登记事实和最近 12000 条事件／转录；旧纠正、父子关系或压缩标记可能缺失，需定向核对，不能宣称全量恢复。记录变更不会启动、恢复成员或发送消息。

## 公开合同与验证

- [SessionStart](https://learn.chatgpt.com/docs/hooks#sessionstart)：source=compact 在压缩后、下次模型请求前执行，支持 additionalContext；PreCompact／PostCompact 的输出不用于注入动态恢复正文或阻断执行。
- [插件与本地 marketplace](https://developers.openai.com/plugins/build/plugins)、[MCP Apps](https://developers.openai.com/plugins/build/app-quickstart)：沿用已有独立插件／侧面板与技能胶囊入口。
- UI 沿用现有 React Flow、shadcn/ui 基础控件、主题 token 和 Harness MessageEdge 显式 SMIL 原理。本轮 Great UI 组件目录返回 403，未取得新的参考源码，未增加动效依赖。

本地构建、类型／语法检查、隔离工作持久化／身份／恢复预算和 React SSR／消息队列检查见 VALIDATION.md。未安装、信任 Hooks、启用或重启客户端；实际模型持续维护记录、压缩事件投递、原生短等待、画布几何、SVG 动效和视觉效果仍由用户安装验证。
