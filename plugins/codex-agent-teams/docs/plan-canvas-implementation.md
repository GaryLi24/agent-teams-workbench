# 计划页分工看板改造

用户最终选择按子 Agent 纵向分列，拖任务到对应成员区域。此次实现采用成员分列看板，保留任务列表辅助查看，不再增加第二个自由画布。

## 行为

- 默认展示每个子 Agent 的任务列；主控只有实际有任务/草案时才占一列。没有待分配草案时不占用完整待分配列。
- 跨列拖动形成转交草案，卡片保留原始执行状态并显示原负责人 → 拟接手负责人。拖回原负责人可消除单纯转交草案。
- 勾选任务后可批量选择负责人，也可拖动其中一项批量转交。拖动或选择时才出现“交给主 Agent 分配”目标。
- 列头/列尾新增会指定该成员；顶部新增默认交给主 Agent 分配。标题点击就地编辑任务名称、要求、验收条件；新任务要求在卡片可展开查看。
- 未准备请求时支持逐步撤销、撤销单卡及放弃整批。任务列表切换不卸载看板草案。
- 一次“应用安排”逐条幂等准备现有请求，全部准备成功后才汇总一次请求追加原生草稿；固定 send:false。部分失败保留输入和已准备请求，重试复用相同 ID。
- 第一次请求保存后冻结本批内容，避免修改已有幂等请求。收起草案只收起本地投影，不假装撤回已保存请求。
- 主控有 started/applied/rejected 回执后不重复填入本批。已更新回执与真实任务新版本同时出现，才消除已落实投影；新增任务不会留下双份卡片。
- 原生计划、计划请求为底部折叠记录；已结束任务默认收拢，搜索按需展开。

不修改任务执行状态，不停止/派发成员，不自动发送用户消息。新增/转交/编辑必须由用户发送原生草稿后交给主控处理。依赖、资源声明和真实承接接口由团队编排会话独立实现，本看板不猜测这些状态。

## 文件与契约

- ui/PlanBoard.tsx：默认分工看板、列表辅助；旧列表导出 PlanList。
- ui/PlanCanvas.tsx：成员列、原生桌面拖放、多选、就地编辑、草案、回执消除。
- ui/planCanvasModel.ts：已有 create/amend/transfer 请求映射及汇总正文。
- ui/style.css：末尾“分工看板”专属样式，沿用原工作台主题、字号、按钮、成员 Character 和 Radix Select。
- tests/plan-canvas.test.mjs：真实组件及部分失败/幂等/回执验证。
- tests/plan-ui.test.mjs：列表入口改为 PlanList；异步请求验证等待实际状态，消除 act 警告。

不修改 ui/types.ts、ui/WorkPlans.tsx、服务器、Hook、Skill、版本、README/INSTALL/VALIDATION、dist 或 release。请求沿用 prepare_plan_request、acknowledge_plan_request 和 appendDraft，未新增公共接口。编辑名称/要求通过 amend.instructions 表达用户修改意图，不编造服务器 title 更新字段。自动重新分配已有任务同样作为 amend 请求，交给主控核对。

## 验证证据

- npm run lint 通过；日志 outputs/plan-canvas-lint.log。
- 6 项定向测试通过，0 失败、最终无 act 警告；日志 outputs/plan-canvas-tests.log。覆盖看板、原列表、请求持久化与 MCP 权限/版本回执。
- 仅为页面验收使用 esbuild 输出 outputs/plan-canvas-workbench.html，并在 4178 端口隔离预览；没有运行完整 npm run build，没有改发布 dist。
- 浏览器实际操作跨列拖拽、撤销、勾选批量分配、列内新增、标题就地编辑、视图切换保留草案、统一追加隔离宿主草稿、无扩展时保留复制入口、空任务新增、80 条任务搜索。
- 浅/深色实际截图：docs/plan-canvas-evidence/light.png、dark.png、transfer-draft.png。参照原工作台顶部工具栏、原生 Button/Select、Character 和主题 token；任务列宽铺满，卡片轻边界，标题/进展/负责人紧凑排列；草案用虚线和文字箭头表达。
- 桌面窄侧栏检查截图 narrow-desktop.png：实测看板 clientWidth=730、scrollWidth=868，保留可读列宽并横向滚动；未做移动端适配。该截图在最后一次仅收敛上下文分配入口之前，其列宽/横向滚动布局未变化。
- Great UI 官方目录已访问，目录包含浮动菜单/转场等，未找到本次需要的成员列拖放方案。本轮没有新增装饰动效或依赖，使用原生拖放与既有 Radix 浮层反馈。

浏览器历史日志出现两条 MutationObserver.observe 参数异常，调用栈 URL 为空并包含 node:electron/js2c/sandbox_bundle，原始记录见 outputs/plan-canvas-browser-errors.json。后续启用 Runtime.exceptionThrown 监听再重新加载并切换计划，没有新增异常；目前不能仅凭该记录确认归属或宣称全程零浏览器错误。真实 Codex 客户端仍待验证。

## 边界与交接

- 未安装插件、未改个人 marketplace、未信任 Hooks、未重启客户端；未创建或派发真实业务成员任务。
- 隔离测试宿主草稿不证明真实 Codex 草稿支持；主模型处理、转交承接和验收仍待用户安装后验证。
- 未应用草案只保存在当前页面状态；刷新前注册 beforeunload 提醒，不承诺刷新或切换团队后恢复。已准备请求持久化在现有请求存储。
- 原生 HTML 桌面拖放不提供同列自由排序；同列位置没有执行语义，键盘可通过负责人 Select 完成相同分配。
- 0.1.37、0.1.38 固定目录和 ZIP 未改。最终 0.1.39 独立安装目录/ZIP由「1015 团队编排｜实现协作机制」会话统一整合、回归、封包。本文只证明本轮看板源码和隔离验证，不把尚未生成的新包记为已交付。
