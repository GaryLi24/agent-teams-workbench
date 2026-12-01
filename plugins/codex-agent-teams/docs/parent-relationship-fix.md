# 灰色反向回绕线修复（待统一打包）

用户提供会话 `01a13ead-4e13-73c1-bdeb-6ae63f6d80e0` 的截图。正常灰色实线表示主控与子成员的父子关系，彩色实线表示成员与任务的归属，蓝色虚线表示通信。

## 根因及修正

只读重放该会话的 Hook 与已关联转录，确认 Singer 转录中的 `log:01a13eae-2102-7112-9a27-ab9be17890db:88` 是 `agent.activity / interacted`，目标为主控。`src/project.mjs` 原先对所有 agent.activity 无条件执行 `目标.parentId = 事件所在会话`，把通信目标误当成新建子成员。主控因此被错误标记为 Singer 的子节点，同时 Singer 仍为主控的子节点，形成双向关系。反向灰线从 Singer 右端绕回主控左端，部分路径与 Singer 的任务归属线重叠。

修正后，仅 started 活动可补充尚未登记的子成员关系，并排除当前根主控；interacted 和 completed 不再改写关系。明确的 metadata 和子生命周期 Hook 关联保持有效。真实通信和执行状态继续按原事件消费，不修改历史事件、原生会话或任务状态。也避免错误父节点导致主控总结被投影成向 Singer 回传的 agent_result。

## 验证

- 状态、通信和路线相关 22 项测试通过，类型、语法和 JSON 检查通过：`outputs/parent-relationship-tests.log`、`outputs/parent-relationship-lint.log`。
- 新增回归覆盖子成员回报主控、同级通信、完成观测不改写关系、真实回报保留、主控总结不产生虚假回传，以及真实嵌套子成员关联。
- 同一真实会话只读重放后，主控 parentId 为 null，Singer 与 Aristotle 的 parentId 均为主控：`outputs/parent-relationship-facts.json`。
- 1280×720 隔离桌面预览确认反向回绕线消失；两条正常父子灰线、三条任务归属线与蓝色通信虚线保留。截图：`docs/ui-evidence-parent-relationship/team-dark.png`。

未构建或安装新版，未改个人 marketplace、原生会话、其他业务项目或重启客户端；真实客户端更新后待验收，按用户要求与队列修改统一打包。
