# 任务卡片精简（待统一打包）

本轮按用户截图调整团队画布，沿用现有 Agent 身份色、卡片边线和标题样式。

- `ui/member.tsx`：头像状态标记自身带入 Agent 颜色，使所有使用 Character 的位置一致。
- `ui/style.css`：本轮结束对号使用 Agent 身份色；任务标题与状态同行，状态固定在右上方；进行中和完成状态沿用负责人颜色，异常状态保留语义色。
- `ui/WorkPlans.tsx`：删除卡片上的“插件工作记录”和重复负责人行，卡片仅展示标题、状态、目标摘要；原生计划同样使用标题右侧状态。
- 保留两行标题与两行摘要空间、点击详情、键盘入口和悬停/聚焦时的任务引用按钮。

## 验证

类型、JavaScript 语法与插件 JSON 检查通过（`outputs/task-card-lint.log`）；现有任务状态、叠卡交互、布局和连线 4 项相关测试通过（`outputs/task-card-tests.log`）。测试存在原有 React act 警告，无失败。

隔离预览使用本轮源码 HTML 与 `outputs/task-card-fixture.json`，未连接个人数据写入。桌面 1280×720 下核对浅色、深色最终帧：Singer 与 Aristotle 对号分别跟随各自绿色、青色身份色；卡片状态与标题顶端对齐，重复行消失，标题和摘要仍清晰。点击标签页系统审查卡片能打开完整详情，关闭后焦点返回卡片。保留“待验收”“进度待核对”等实际状态，不把成员本轮结束改写为任务已验收。

最终帧：`docs/ui-evidence-task-cards/team-dark.png`、`docs/ui-evidence-task-cards/team-light.png`。

本轮仅完成源码与隔离桌面验证。遵循用户要求，等待问题队列处理后统一构建、打包；未安装、修改个人 marketplace 或重启客户端，真实 Codex 安装后效果待验收。
