# 0.1.47 DSH 三维办公室适配

本版将此前不符合要求的 HTML/CSS 工位替换为 DSH Agent Teams 0.1.132 的实际 Three.js 场景。保留办公室物件、小鸟、猫、昼夜灯光、状态动作、增量入场、通信信封、缩放及物件入口；移除旧双行导航和自建输入框，改用悬浮信息浮层。任务、计划和执行正文继续遵循 Codex 的真实观测契约，无法等价映射的 DSH 管理动作不移植。

## 数据及能力

- 精确适配 `0.171.0-alpha.13.2`：核对 session_meta、SubAgentActivity、task_started／task_complete 和 response_item 格式，保持文件身份、继承历史过滤及未知版本门槛。
- 本会话真实回放恢复主控、Kepler、Avicenna 三名成员；子成员为本轮结束，非业务验收完成；密文不解密。
- 点击成员先打开本地记录，用户明确点击“打开原生对话”才导航；宿主未声明能力或拒绝时保留本地信息。
- Codex 官方源码 `openai/codex` revision `ab95e048b26593ebcb497e748d6b799961cb39a1`，`codex-rs/core/src/tools/handlers/multi_agents_spec.rs` 的 create_send_message_tool / create_followup_task_tool 确认主控可追加消息，后者可启动空闲成员的新轮次。此为模型协作工具，不是 MCP App 的目标线程发送 API。

## 验证

- lint 通过；84 项测试通过，包括新版转录、线程绑定、原生导航、固定工位、历史不重播、减少动态和未知状态不休闲。
- 内置浏览器隔离宿主，使用本会话真实观测数据：实际 WebGL 场景渲染、3 个成员、成员执行浮层、任务空态、4 条真实通讯、浅深主题、800px 桌面宽度、Escape 焦点恢复、减少动态已检查。
- canvas 与800×720容器尺寸一致，横向无溢出；页面无 textarea／contenteditable 发送输入。
- 本地宿主不是 Codex 实际工作台；客户端内的全屏、Composer 避让、原生线程导航及实时信封／新成员入场仍需实际宿主复验。运动逻辑回归不等价于这些动画的客户端视觉验收。
- 全局 Hook 历史仍有12000条读取上限；本会话通过受限转录恢复成员，未修改个人观测数据。

## 安装

构建、打包后更新已注册的本地 marketplace 插件；不修改 Hook 信任、不重启客户端。旧工作台或 MCP 进程需重新加载才能使用新版。安装终态见本次交付回复。
