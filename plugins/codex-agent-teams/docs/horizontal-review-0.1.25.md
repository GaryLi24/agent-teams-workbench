# 0.1.25 水平布局独立审查

审查范围：`ui/layout.ts`、`ui/graphMotion.ts`、`ui/main.tsx`、`ui/WorkPlans.tsx`、`ui/WorkGuidance.tsx`，以及 `tests/layout-motion.test.mjs`、`tests/ui-interaction.test.mjs`。本轮只读审查，仅写入本报告；未修改源码、测试、打包产物，也未操作共享页面。

## 结论

重新读取当前磁盘源码后，撤回此前报告中关于 `communicationSides` 参数契约不一致的 P1 判断。当前函数签名确实是 `communicationSides(sourceId: string, targetId: string, nodes: Node[])`，函数内部按 ID 查找节点、枚举四方向端口，并调用 `routeEdge` 比较完整实测节点障碍下的候选路线；`ui/main.tsx` 的调用与此签名一致。主控已反馈 lint 和 37 项测试通过，当前报告不保留该 P1。

当前审查未发现能够仅凭源码明确复现的新增缺陷：

- `teamLayout` 会给负责人、成员和未知负责人任务分别分配稳定的独立任务区域；任务数量通过 `workCounts` 影响行高，未观察到任务卡位置依赖负责人是否已被观测。
- `useGraphMotion` 在会话切换时清空旧位置；轮询更新、成员/任务增删时以当前节点集合生成过渡坐标；拖动、页面不可见和 reduced-motion 状态会关闭过渡。未发现将旧团队位置带入新会话的路径。
- `WorkDeck` 通过稳定的任务 ID 维护卡片顺序，当前工作、手动切换、键盘和滚轮切换共享同一选择逻辑；快速切换会合并到队列尾部，旧前卡通过 `leaving` 状态完成离场。
- `WorkGuidance` 只复制包含 `sessionId`、`workId`、`revision`、`ownerId` 和标题的引导文本，不隐式发送；任务 revision 变化会通过 `WorkDetails` 的 key 重新生成引导内容。未发现异步复制旧任务文本回填到新任务的路径。

## 验收边界

本报告是源码审查交付，成员验收状态应保持 `pending`。未进行新版插件安装、Codex 工作台页面操作或完整测试套件运行；上述未发现项不能替代主控的真实页面验收。
