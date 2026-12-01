## 0.1.165：任务详情阅读层级

- GoalTimeline详情只有detailBody滚动，返回／状态栏留在滚动区外；标题聚焦必须preventScroll，避免浏览器滚动外层裁掉顶部。列表返回定位与跨步骤定位保持。
- 首屏以任务概括／真实步骤进度／当前进展／执行分工为主；用户原话及补充折叠为一组，一次展开读取原文，通信与结果按需展开。有阻断／下一步保留显式摘要入口，不删除正文。
- 所有步骤默认紧凑，点击展开过程，跨步骤跳转仍自动展开目标；负责人在步骤摘要同行区，点击仍直达对应对话，不能因展开内容把负责人移到长历史后。状态历史、原始记录二级折叠，不隐藏前置阻断与关联不确定性。
- 步骤间细线仅表达同属一个用户任务，不推断串行顺序或制造依赖；所有状态、来源、只读及零发送合同保持。ui.test统一详情用例覆盖分组显隐、原文完整及成员直达。

## 0.1.164：成员身份色与状态色一致性

- ConversationDock入口与菜单名称复用agentColorStyle的既有角色／tone，深色与场景名牌同用agent-dark，浅色表面使用既有agent-light；禁止回退为统一文字色或使用身份色表示执行状态。
- 空闲状态统一映射team-idle中性灰，不得使用team-secondary／team-muted文字色，以免brightness后变白；本轮结束用官方done绿色静态点，运行／启动用ongoing绿色加载环，等待黄色、失败红色。当前入口、portal菜单、概览及嵌入Todo共用palette状态token，不再局部覆盖idle。
- 场景名牌及成员清单的状态文字共用官方语义token，颜色随真实状态切换；成员清单名称保留身份色。ui.test收起入口身份色、office.test状态映射为回归入口。

## 0.1.163：紧凑Agent切换条（替代旧分离状态按钮与头像叠加loading）

- ConversationDock直接复用官方Button／Menu／Tooltip，收起态只有身份入口和下拉箭头两个按钮。状态点和头像／名称在同一个按钮内，状态14px、头像20px、间距6px，不再单独分配24px状态按钮。
- 当前成员和菜单共用memberStatus：固定状态席位，运行／启动中原位用官方ongoing加载环，等待／失败／空闲／本轮结束恢复静态圆点；brightness(1.4)+单层0.75px同色窄光晕。菜单只放状态＋名称，不把双图标塞入官方单图标槽。
- 身份／留白打开当前对话，只有箭头开菜单；收起态菜单上弹、官方键盘／Esc／焦点恢复，切换成员和收起／展开关闭旧菜单。Tooltip包含成员与真实状态并优先上方。保留官方草稿、facet和发送语义，不自动发送。
- 回归入口：ui.test收起工具条覆盖单状态席位、两按钮、实时切换、审批覆盖运行、入口／留白打开与菜单关闭；移除TaskOwnerChoice中不再使用的split分支，任务管理接口不变。

## 0.1.162：状态亮芯与窄光晕（替代0.1.161光效参数）

- 用户撤回2px／4px叠加雾光；任务列表、详情、步骤状态点与已完成进度采用brightness(1.4)与单层0.75px同色贴边光；运行进度brightness(1.25)。不能通过扩大阴影范围代替提高本体亮度。
- 作用域与状态数据不变，零进度仍不发光；不新增动画或全局StateDot覆盖。

## 0.1.161：行内悬停与状态发光

- hover-dismiss按最近语义按钮／链接锚点跟踪，不按标题、状态、进度等子元素互相补发pointerout；跨控件、滚动、隐藏及自有portal卸载仍须清理。回归入口：hover-dismiss.test的同一任务行内部移动。
- 任务原文提示收拢空白并预览240字，上方优先／右对齐／420px／250ms保持；完整原文保留在详情。预览必须接入真实createHoverDismisser，不能以空dismissHover替身验证这一问题。
- GoalTimeline的状态点（含步骤）使用currentColor静态柔光；有实际完成／运行进度才给进度条加同色柔光，零进度不发光。只作用于任务阅读组件，不改状态事实或全局官方StateDot。

## 0.1.160：任务原文提示避让

- GoalTimeline 的原文 Tooltip 显式使用 top／end／420px／250ms，复用官方视口避让与自动翻转；不得回退到默认横向优先和半屏宽度。
- 完整原文继续在任务详情展开，不修改原输入或全局 Tooltip 样式。定位回归需分别检查普通、顶部空间不足及底部锚点。

## 0.1.159：收起态对话条

- 收起态状态点的官方 Tooltip 使用 side=top；状态点、名称与下拉按钮 hover 保持透明，保留键盘焦点。
- 头像／名称和留白打开当前 Agent 对话；独立 30px 下拉按钮（18px 官方 Chevron）才打开官方 Menu。进入对话关闭菜单，菜单项选择不能冒泡误展开。
- `tests/ui.test.mjs` 收起工具条用例覆盖分离命中、状态跟随、菜单关闭及留白展开；不改变会话发送、草稿与 facet 生命周期。

## 0.1.158：原会话全部诉求复审与渲染／恢复／调度补齐

- 全量清单见 `../../docs/agent-teams-task-thread-audit-20261130.md` 最新节，逐条对应24条原始用户输入；被后续要求撤回的手动分配／编辑／独立通信UI不得恢复。
- Three intrinsic（mesh/group等）禁止DOM `data-*` 属性：R3F把短横线当对象路径。光环／烟雾标记改用 userData；`office-effects.test.mjs` 运行真实R3F applyProps合同，浏览器须核对 data-spatial=true，不能仅凭降级文案判定WebGL不可用。
- `goals.replies` 保留未被时间窗选中的主控回复，最多80条、共享原120000字总预算；直派也保留真实成员回答。brief将回复作独立短编号来源，跨任务语义关联必须标待核对，不能冒称最终答案；来源引用和正文可检索，不回写历史。
- brief全部JSON输入总量≤80000字符，压缩正文时保留ID／明确来源关系并标截断；单次只读调用、限频、失败退避保持。新增来源需同步modelReferences、schema、类型、源跳转和自动整理签名。
- 成员正文facet失败不得静默吞掉；等待ready、显示中性失败并可重试。失败草稿引用退出缓存，成功草稿引用保留；重试不发送、不启动、不停止成员。
- Lead在已授权团队内主动选择执行者；有独立并行工作且没有合适空闲成员时，按官方能力主动create_subagent。插件不在后台自动建员，不越过用户人数／权限限制。dispatch列出真正continuable的空闲成员与具体冲突卡，不能把Lead或one-shot当空闲执行余量。
- 全员空闲时取消2秒全量补读；订阅持续，开始／目录／用户事件仍刷新。运行和启动期间补读。递归运行目录由view.mjs teamSessionIds共用，排除external和循环；根自身运行时不重复叠加loading。
- 任务详情复用prerequisites完整合同，未完成前置直接可见，deleted与unknown区分；状态流转显示真实负责人，成员失败／待交互与任务卡状态并列，不自动改卡。
- 官方SubagentManager自然settlement会释放执行句柄和容量；历史目录保留不等于模型常驻。不得再另加自动关闭机制或伪造离场；大量历史角色的硬件性能仍需真实设备量测。

## 0.1.157：用户任务统一阅读窗（替代旧任务管理与独立通信入口）

- 用户已撤回逐条长输入首屏、全部任务管理板、编辑／分配／重开／删除／任务补充按钮和独立通信页。仅办公室／任务两项主导航；成员与步骤负责人点击直接进入官方成员对话，禁止自动插入引导或发送。
- `brief.mjs` 同一只读模型调用读取最近 48 条用户输入（按真实时间从旧到新）、64 张任务卡、20 条通信。`workstreams` 把同一需求的补充／纠正／追问归为阅读组，最早输入 ID 为组 ID；严格校验完整覆盖、顺序、唯一引用和明确工具来源，语义归组不写回官方事实。
- `ui/workstreams.ts` 组合实时事实：任务状态、依赖、真实流转仍取 goals/view，过期 revision 的进展摘要不可继续显示为当前动作；来源推断明确标待核对。无法归属记录留独立核对入口，不从成员 running、轮次结束、模型 done 推断验收。
- `GoalTimeline` 列表为概括／状态／真实步骤计数／当前动作；hover 预览最初输入，详情依次为需求与补充、拆分执行、沟通与交接、结果与回复。长原文与内部报告按需展开。仅代码块／表格允许局部横滚，阅读窗与父 flex 链必须 min-width:0。
- 新回归入口：brief.test（阅读归组合同）、workstreams.test（实时状态／新输入／未关联）、ui.test（统一阅读、零任务写入、成员直达、搜索分页、前置跳转）；旧 CRUD／独立通信 UI 用例已随撤回功能替换，底层官方写入合同仍保留原测试。
- 本轮不修改 goals 事实归属、官方 TodoDock、办公室 3D／计时／运行指示／facet 生命周期。独立预览与组件检查不能替代真实 DSH／模型验收。

## 0.1.156：以用户指令贯通任务、回复和通信（替代 0.1.137/139/140/154 的冲突口径）

- 后台轮次与同轮多条用户输入不得按“最近指令”猜归属。明确 `来源指令：<message_id>` 且能在本根用户记录核对时优先；同轮唯一创建调用仍保留 `tool`；无创建调用的同轮唯一输入只为 `window` 候选，不能支撑确定完成数。其余保留未归属，不回写历史。
- Lead 动态快照只从活根 Session.ownEvents 取最近 12 条用户来源 ID/160 字摘要；建卡、补卡、后续回报保留来源与 task_id，不新增会话读取、事件、持久存储或自动派发。
- 根指令与已读直派全部下发，UI 首次 30 条并可加载更早记录；搜索指令/任务标题/已展示回复，筛选次于用户指令。原文上限 16000，回答 8000/120000 预算保持；附件仅计数，不冒充已渲染附件。
- `turn/start → user/message → turn/end` 配对；缺 start 不借下一轮。正常结束为 responded，只说明答复轮次结束；completed 仅表示可靠关联卡片全部完成，不代表用户目标验收。
- 回复优先正文明确 task_id 引用（task-reference），其余只标“指令后的回复（对应关系未核对）”，不得称最终答案。通信只按完整任务 ID 关联；不按成员、时间、标题、AI 摘要猜。目标详情与通信页共用 CommunicationBoard；原文按需展开，无解读保留记录位置。
- 任务及场景入口按已读用户指令数；全部任务入口继续显示卡片数。成员窗口/未读取边界必须可见。
- 负责人 running 不证明任务已入队；in_progress 文案明确为任务卡状态。登记成功后 retain/prompt 失败只说明“登记已保存、投递未确认”，刷新事实，不回滚、不重发。
- 收起栏只保留左侧官方 StateDot 的展开入口；八向缩放命中带在浮窗边界外。hover 追踪允许通过根 aria-controls 核对的 portal，菜单移回控件并关闭后补发 pointerout，不接管其他菜单。
- 成员最近真实轮次 error 结束用 lastTurnFailed 表达视觉失败；下一轮开始清除。不得因此篡改成员 phase/status 或禁止 continuable 续作；aborted 不当失败。
- 最小回归：goals（来源/真实轮次/延迟回复/完整 ID）、ui（搜索/30 条后加载/任务通信往返/零写）、hover（自有 portal 归还）、client-actions（登记和投递分离）。源码、组件、包与真实客户端/模型分别记录。

## 0.1.155：回答预算与守卫起点

- 总预算必须严格最新优先：剩余不足时当前条截到剩余额度并标记 exhausted，其后更旧回答一律省略；禁止回头收录更旧小回答。
- `truncated` 同时覆盖「正文截断」与「预算未展示」，`textLength` 永远是原文长度；文案区分 truncated / omitted。
- 守卫递归起点必须覆盖全部 12 个运行期根模块，新增根模块时同步 HOST_ENTRIES 与 files[]。

## 0.1.154：指令回答

- 回答只取根 `assistant/message` 的 text 块；reasoning/tool-call/usage/stream 不得混入；禁止新增 observeSession/路由/存储/定时器。
- 窗口固定为「本条用户指令 → 下一条根用户指令」，非 user-source 消息不切窗；直派指令无根回答。
- 状态只用可核对事实（replied/running/incomplete/waiting/unavailable/none），未知结束原因写「状态未记录」；上限单条 8000、总计 120000，最旧优先省略并标 truncated，正文不改写。
- 行内预览必须纯文本 160 字，详情用 `MarkdownText`；不改归属/完成/30 条上限，搜索扩展另立任务。

## 0.1.153：打包完整性

- 新增运行期根 `.mjs` 或改相对 import 时，必须同步 `package.json files[]`；`build.mjs`、`client-actions.mjs` 为明确非运行期文件。
- 最小入口：`tests/package-contents.test.mjs` 会真实 `npm pack` 并解包 import context/index；不得用工作树读取代替打包检查。
- 0.1.151/0.1.152 包不可用，勿安装。

## 0.1.152：已完成任务可发现

- 「全部任务」入口必须带 `非 deleted 总数 + 已完成数`，计数只取 `view.tasks`，不改筛选。
- GoalTimeline 每条指令最多 2 个任务标题 + 「+N」；点击走现有 `onTask`/打开指令详情，禁止写操作；title 必须含真实状态。
- 不改默认指令视图、归属规则、30 条上限与官方 TodoPanel；搜索扩展暂缓。

## 0.1.151：并行调度辅助

- Lead 准则在 `index.mjs` Lead 段落，勿改官方 TEAM_POLICY；准则只是提示，插件不替模型调度、不自动建员、不自动开工。
- 写域唯一语义在 `scope-conflict.mjs`：相等或路径段前缀包含；空写域保守按冲突。`ui/parallel-groups.ts` 复用同一实现，禁止另写一套前缀比较。
- 快照 `dispatch` 仅 Lead、仅既有 tasks/members 派生，超预算删除；不得新增 observeSession。
- 批量指派只允许 ready 任务，逐条调用现有 `onAssign`（返回 boolean），失败即停并复用中性错误；不得批量旁路 blocked。
- P2 自动建员仅设计、默认关闭、需用户显式授权；推荐只发消息给 Lead。

## 0.1.150：办公室地垫光环与失败冒烟

- 光环只由 `showRunHalo(state)`（running）挂载；冒烟只由 `failureSmokeMode(state, animated)`（failed）挂载，不得从任务卡/摘要/停止推导；reduced-motion 用静态降级。
- 光环颜色必须走 `agentColor(role, tone)` 身份色板；位置贴合现有工位地板块，不覆盖角色/名牌；多成员独立实例。
- 几何放共享资产并 dispose，实例材质卸载 dispose；失败冒烟 3.2s 后只留一缕余烟，不新增 setInterval/永久帧循环；桌沿亮条 `WorkstationLights` 不动。
- 最小入口：`tests/office-effects.test.mjs`。

## 0.1.149：计时牌文本唯一来源

- 计时文本只能来自 `ui/run-clock.ts` 的 `formatClockLines`；3D `WallRunClock` 必须经 `paintRunClock` 绘制，fallback 也只消费同一 `{main, sub}`，禁止任何分支自行判断 running/占位。
- 口径：忙碌无起点占位且无 sub；空闲无时长占位 + 状态小字；有人在执行绝不出现「团队待命」；0 时长不算可信记录。
- 纹理 2048×768 + `setTransform(4,0,0,4,0,0)` + 1 秒对齐不变；不新增帧循环。
- 最小入口：`tests/run-clock.test.mjs`（纯函数四组合 + 3D 绘制 spy）与 `tests/ui.test.mjs` 的 fallback 用例。

## 0.1.148：侧栏会话行团队运行指示

- 只用官方 `sidebar.session.row.trailing`（list，owner 仅 `sessionId`，不得绑定/retain Session）；该区在 hover/聚焦/菜单打开时由官方隐藏，不得自行改列表 DOM、不用 MutationObserver、无全局 CSS。
- 数据只读官方 client 会话列表快照 `projectionsBySession[root].values.subagentCatalog` + `byId[id].running`（与 `subscribeView` 同源），只数非 external 的 running；失败/完成不显示；仅根会话行显示，子会话行不叠加；不得写 `sessionStatus`。
- 组件 `ui/SessionRowRunBadge.tsx` + 纯函数 `ui/session-row-status.ts`；无数据时返回 null（宁缺不假报）。
- 最小入口：`tests/session-row.test.mjs`（计数/渲染/边界）。

## 0.1.147：计时改为团队忙碌区间

- 「本轮用时」不是单个成员起点：根+成员 `turn/start|turn/end` 取并集合并成忙碌区间；`teamBusySince` 只在忙碌时有值，`lastBusyDurationMs` 只在全员空闲时有值，`busyNow` 如实反映是否有人 running；`executionStartedAt` 仅兼容别名。
- 成员长轮次用 `subagentTiming.active.since` 补未闭合区间；等待审批/输入不算忙碌（保持「等待你处理」）；无起点占位、不伪造，但有人执行时不得显示「团队待命」。
- 不跨刷新记忆上一轮；窗口外区间不参与时长；并行不累加。
- 最小入口：`tests/relay.test.mjs` 的计时用例（7 项）与 `tests/ui.test.mjs` 的「计时按团队忙碌区间」。

## 0.1.146：复验收口（状态色文字/四态优先级/队列措辞）

- 状态色只做圆点/边框/进度段：FieldJournal、MemberInspector、`.taskStatusBadge` 文字改 `--team-secondary`；`.delivered/.queued` 改 `--team-ink` + 透明底；不要给状态色文字再加低透明度底色（会拉低对比）。
- 四态优先级固定为 `completed → executing → waitingPrereq → queued/assigned/unassigned`；执行中的卡被后加前置时仍显示执行中，但必须保留 `[data-prerequisites]` 与「执行中；以下前置仍未完成」，预检仍拦截。
- 队列文案必须写明来源「本面板已提交 N 条，将排队」，不得写成「前面 N 条/第 N 位」；无数字只说「将排队」。
- 不动 alert Esc 与目标详情 Esc 两个监听；直派 unknown 窗口保持；不做整体色板重构。

## 0.1.145：等待前置可见可跳转

- 前置解析只在 `ui/prerequisites.ts`：deleted 保留标题但不可打开；解析不到记 unknown、无标题；两者都算阻塞（`waitsForPrerequisites`），不得隐藏等待原因。卡片只列未完成前置（最多 3 + 剩余），详情列全部直接前置并说明不展开多级。
- 跳转只读：点击前置 → `onOpen`/`onSelectTask`，禁止顺手改状态或发起转交；分配预检与卡片判定共用 `waitsForPrerequisites`。
- 详情打开时聚焦 `h3[tabindex=-1]`；已完成依赖只在详情出现，不占卡片等待清单。
- 最小入口：`tests/queue-state.test.mjs` 的前置解析用例与 `tests/ui.test.mjs` 的三条 0.1.145 用例。

## 0.1.144：目标面板可访问性/对比度/减负

- 对比度：浅色 secondary `#47513f`/muted `#4a5442`，深色 `#e2e8d2`/`#dde3cf`；文字必须对面板渐变两端也 ≥4.5（实测见 VALIDATION）。状态色只用于圆点/分段，禁止直接给文字上 sage/warning 小字。
- 口径：受阻只写「待处理（含/其中受阻 N）」；`aria-valuenow=done/total`，进行中只进 `aria-valuetext`；完成状态缺失写「未记录完成状态」。改口径必须同步 `tests/ui.test.mjs` 对应期望。
- 目标详情 Esc 返回列表并恢复 `goalUi.current.goalFocus`；无选择时保持监听。顶部说明合并为 `details[data-goal-notes]`。
- 顶部完成按钮不得再用 aria-label 覆盖可见数值；场景物件可访问名不含计数（计数走 `aria-describedby`，hover/聚焦可见）。
- M4 已知偏差：场景 HUD 自造色板（`.sceneLabels`、`.progress`、`.runFallback` 等）与 sage 圆点在深色舞台的低对比未收敛，待专项色板重构；不得在本卡之外顺手扩散。
- 最小入口：`tests/ui.test.mjs` 的「目标详情 Esc 返回…」「目标进度条…」「成员直派…」「办公室顶栏…」。

## 0.1.143：hover 提示清理

- 官方 `Tooltip` 只在锚点 pointerleave/blur/click 时收起；本工作台隐藏/收起官方子树时浏览器不再派发 pointerleave，portal 气泡会残留。统一用 `ui/hover-dismiss.ts` 的 `createHoverDismisser` 补发 `pointerout`，不得用全局 `pointer-events:none`、隐藏官方 Tooltip 挂载点或改写官方组件。
- 触发点必须保持：面板隐藏与卸载（client-entry）、切视图/收起对话/换会话（TeamAction）、根容器 scroll/pointerdown/快速换目标、Esc、窗口 blur、visibilitychange；`dispose()` 先 close 再解绑。
- 快速移动时先关上一个（同一时刻最多一个）；Esc 监听只补发事件，不 preventDefault/stopPropagation，不改变 0.1.141 错误提示的关闭/Esc/超时行为。
- 最小入口：`tests/hover-dismiss.test.mjs`（含 React onPointerLeave 真实触发）与 `tests/ui.test.mjs` 的「切视图、Esc、滚动与快速移动都会关闭官方 hover 提示」。真实客户端观感仍待用户安装确认。

## 0.1.142：任务分配、排队与等待原因

- 任务卡状态只由 `ui/queue-state.ts` 的四态 + 一个如实补充推导：`waitingPrereq`（未完成前置，显示真实标题）、`executing`（任务卡 in_progress）、`queued`（已转交且成员真实运行）、`assigned`（已转交、成员空闲）、`unassigned`（没有负责人）。禁止把未分配写成等待前置、把排队写成执行中。
- 成员运行态优先客户端 `sessionStatus.running`，其次 Host 成员状态；队列位次只数本面板 `submitted` 且任务卡 revision 未变的转交，数量不可核对时只说「将排队」，不得编造位次；空闲成员不提示排队。
- 分配菜单可显示成员最近真实任务或创建说明（截断），仅作参考；禁止据此自动判定适合度、自动改派、禁用或阻止分配。
- 阻塞任务在 `TaskBoard.assignTask` 预检，直接 `onError('task.error.blocked')`（复用 0.1.141 映射与生命周期），不发注定失败的请求。
- 任务板顶部「可分配 N 项」只统计未分配且未被前置阻塞的任务；不做自动开工/自动分配。
- 最小入口：`tests/queue-state.test.mjs`（四态/位次/成员参考）与 `tests/ui.test.mjs` 的「任务卡按四态显示真实原因」「分配菜单显示成员最近任务与将排队」「给等待前置的任务分配只给中性说明」。真实客户端观感仍待用户安装确认。

## 0.1.141：任务错误提示去内部码与生命周期

- 任务/派发错误一律经 `ui/task-errors.ts` 的 `taskErrorKey()` 映射为 `task.error.*` 中性中文；禁止 `message (code)` 拼接、禁止渲染服务端原文（其 message 可能自带内部码）。已知码：HANDOFF_REQUIRED、BLOCKED、STALE_REVISION、DISABLED、NOT_FOUND；未知码用通用文案。冲突重载沿用 `conflict`。
- 错误状态只有一个 `alert { key }`（TeamAction）：必须可关闭（按钮 + Esc）、8 秒超时、成功操作/手动刷新/切视图/切筛选/搜索时清除；自动刷新（`refresh(true)`）不得清除刚出现的提示。新增 `TaskBoard` 写操作路径（编辑/完成/重开/删除/补充/复制）不得另建错误 state。
- 拖拽派发必须真实位移（>4px）才发起：`drag.current.moved` 由 `drag` 事件设置，`drop` 未 moved 直接返回；误触不产生错误提示。
- 最小入口：`tests/ui.test.mjs` 的「handoff 拒绝只显示中性中文」「阻塞任务拒绝」「未知错误码」「错误提示可 Esc 关闭/成功操作/切视图/超时」「误触的小幅拖拽」。真实客户端观感仍待用户安装确认。

## 0.1.140：指令完成口径与成员直派指令

- 顶部「指令完成 X / Y」只读 `TeamGoalsView.counts`（宿主派生），UI 不得自行重算；Y = 根指令（含展示上限之外）+ 续作成员直派，X = 其中 `completion.status==='completed'`。任务板页签仍是任务卡数、通讯页签仍是消息数，三者不同源，改计时或计数时保持一致。
- 直派指令只从 `bridge` 已传入的成员 follow 快照派生（不新增 observeSession／路由／存储）：`role==='teammate'`、非 one-shot／external、`user/message` 且 `source.kind==='user'`、seq 不小于快照 `ownFrom`；必须排除 `dispatch-templates.mjs` 的任务板派发模板（客户端与宿主共用同一常量），否则重复计数。
- 状态判定不猜：消息之后第一个 `turn/start` 的配对 `turn/end` 决定 completed／failed（保留 `turnEndKind`）；无 end 且成员 running → running，否则 unknown（`basis` 区分）。禁止把成员停止、摘要或最终回复当完成。
- 排序与上限：根指令+直派按 `sentAt` 倒序合并、id 稳定；根指令 30 条（有任务的保留）、直派 10 条；`directOmitted`、`membersUnread`、`windowNote`（每成员窗口 100 条）必须如实展示，不隐藏截断。
- 展示：直派行「直派给 <成员名>」+ 真实状态，无任务卡显示「尚未拆解」且不画进度条；详情说明没有拆解任务卡。`ConversationDock` 的「最近任务」同时纳入 `goals.unattributed` 的真实任务卡。
- 减负口径（修正 0.1.139）：详情保留一处最终汇总（计数 + 进度条）不算冗余；只禁止同一计数在详情内重复堆叠。
- 最小入口：`tests/goals.test.mjs` 的直派四例与 `tests/ui.test.mjs` 的「成员直派指令进入同一时间线」「直派窗口、未读成员与展示上限」「没有可核对指令时顶部显示 0 / 0」「成员没有已挂到指令的任务时，最近任务取未归属的真实任务卡」。真实客户端数字与观感仍待用户安装确认。

## 0.1.139：目标详情的完成信息、真实流转与减负

- 完成来源唯一：有任务卡时严格按任务卡状态（全部 completed → 完成）；无任务卡时只按该指令所在 turn 的真实 `turn/end`：completed → 完成，其它 reason → 未完成，无 end 且仍开启 → 进行中，无记录 → unknown。禁止用成员停止、状态文案或 AI 摘要推导完成。
- 时间诚实：详情显示下发时间、完成时间、真实差值耗时；`completedAt/durationMs` 缺失时显示「未记录」，不得用 00:00 或估算。重开（completed → in_progress）必须清空旧完成时间。流转只用真实 `team/task` 事件时间（`transitions`），没有事件时间不渲染。
- 减负：详情保留一处最终汇总（计数 + 进度条，这是完成闭环要看的），但禁止在详情内重复堆叠同一计数（例如两处相同的完成/进行中/待处理汇总），也不保留与时间线行重复的说明和「最近更新」；只保留「返回目标」「打开任务」；brief AI 解读仍只在 revision 命中时作为一行次要信息。
- 即时性：目标行与详情都从同一 view 的 `goals`+`tasks` 派生，依赖既有 `subscribeView`（120ms 合并）一次刷新更新；不新增手动刷新，也不新增帧循环。测试必须给出「刷新前旧值、订阅刷新后新值」的边界。
- 最小入口：`tests/goals.test.mjs`（完成时间/流转/重开/无任务卡 turn/缺时间）与 `tests/ui.test.mjs`（完成态详情、必要动作、无任务卡降级、订阅刷新即时更新）。真实客户端视觉仍待用户安装确认。

## 0.1.138：成员对话 conversation facet 引用与「本轮用时」起点

- 官方会话装配只在**有引用保留 `conversation` facet** 时折叠事件窗口并跟随变化（absent key 不计算）。`ui/AgentConversation.tsx` 必须在展开态为当前展示成员额外 retain `{ source: 'garyAgentTeams', facets: { conversation: true } }`；不得把它并进 `acquireConversation` 的草稿缓存引用，也不得给访问过的成员常驻 facet 引用。`TeamAction` 的 `renderConversation(member, task, active)` 第三参即展开态，收起/切换成员/切根会话/卸载都必须释放 facet 引用，草稿引用不受影响。
- 成员对话标题下不得用 `member.description`（官方子会话 displayTitle 回退 label）冒充当前任务：优先从 `view.goals` 任务卡按 `ownerId` 取「进行中优先、其次最近事件时间」的一条显示「最近任务：…」，无任务卡时显示「创建时说明：<label>」；有进行中任务时由既有任务列表展示，不重复一行。
- 「本轮用时」起点只取可核对来源：根/主控 = 根会话全量事件里最后一个未闭合 `turn/start.time`；子成员 = 同一 follow 帧 `projections.values.subagentTiming.active.since`。禁止读 Host-only、无 wire 的轮次边界投影（客户端帧里永远没有），禁止用 `subagentTiming.settledMs`（已结算累计）当本轮。所有 running 成员都有起点时取 **min**（并行不累加），任一缺失返回 undefined 继续占位，不伪造 00:00:00。
- 计数与计时集合都是 `view.members`；顶部执行中人数用客户端实时 `sessionStatus`，计时起点用 Host 投影，Host 未随 view 刷新对齐时可能出现短时「有计数、无计时」。本版不新增刷新触发，保持既有 view 订阅与 `OfficeTime` 每秒对齐，不引入帧循环。
- 最小入口：`tests/ui.test.mjs` 的「成员对话按展开态持有 conversation facet 引用」「成员对话标题优先用真实任务卡」「成员没有任务卡时对话标题如实标注创建时说明」与 `tests/relay.test.mjs` 的「本轮用时只取可核对的本轮起点」。真实客户端历史渲染与计时数字仍待用户安装确认。

## 0.1.137：任务抽屉的目标时间线、三级归属与进度条

- 任务抽屉默认首屏是 **用户指令时间线**（`ui/GoalTimeline.tsx`）：按日分组倒序、每行指令原文 + 状态计数 + 6px 分段进度条；点开是拆解详情（子任务、负责人、状态、依赖、首末时间、「打开任务」）；「全部任务」次入口才进入原任务板。首选「用户给主控下达了什么、整体进展如何」，负责人分组与状态筛选降级为次级入口。
- 指令只能来自根会话 `user/message` 且 `data.source.kind === 'user'`；不得把 `goal`／`agent-message`／`runtime-context`／`time-context`／`skill-catalog` 当成用户指令。指令与任务同源于 `presentTeam` 已拿到的根事件，禁止为此新增 `observeSession`、路由、事件或存储。
- 任务归属必须是可核对证据，`goals.mjs` 只用三级：①同 turn 唯一 `team_task_create` 且 `arguments.subject` 等于首次快照 subject → `tool`；②匹配轮无用户消息 → 挂最近前置指令并标 `late`；③无匹配但首见落在某轮 → `window`；其余 → `none` 进「未归属到指令的任务」。不得推测作者、不得把任务标题或 brief headline 当目标标题；同名 subject 多义必须降级为 `window`。
- 边界：删除态任务不计入；指令 30 条上限只丢没有任务的旧指令（有任务的保留并计入 `omittedInstructions`）；文本 400 字截断；`arguments` 非法 JSON 不抛错；任务只保留首末事件时间。
- 进度条按状态计数分四段（完成／进行中／未受阻待处理／受阻待处理），`role="progressbar"` + `aria-valuenow`（`(done + 0.5×active)/total`）+ `aria-valuetext` 精确计数；`total=0` 不画条显示「尚未拆解」；只做宽度过渡，`prefers-reduced-motion` 取消，不做 indeterminate 或帧动画；排序键为指令 `seq`，实时更新不得重排已有行。
- 焦点与滚动：进详情把焦点移到标题；任务详情返回回到来源任务行，目标详情返回回到来源目标行；列表滚动位置通过 `GoalUiState` 恢复。详情写操作仍只走现有任务详情（`expectedRevision` CAS），时间线本身只读。
- 北侧命中区 `n` 用 `right: 16px`（工具条右内边距 14px + 按钮 32px），不得收回 `right: 10px`，否则重新压住折叠按钮顶部 2px。
- 最小入口：`tests/goals.test.mjs`（归属／边界／上限／截断／投影不被改写）与 `tests/ui.test.mjs` 的“任务抽屉首屏是目标时间线”、“目标进度条按状态计数给出 aria 值”、“目标详情两级返回恢复滚动与焦点”、“未归属任务与读不到指令时按真实数据降级”、“brief 失败或缺失不阻塞目标时间线”、“只读团队只在时间线提示只读”、“北侧缩放命中区避开折叠按钮”。真实客户端视觉仍待用户安装确认。

## 0.1.136：统一工作台表面、任务列表作用域与四边四角缩放

- 会话正文、输入底座与输入上方官方 TodoPanel 共用同一灰绿表面：正文与 composer 底座都用 `--team-surface`，只保留一条极弱分隔线（`border-top: color-mix(--team-line 55%)`）；嵌套官方面板的 `--dsw-alias-bg-base／--dsw-alias-bg-layer-1／-2` 在本工作台子树内统一映射到 `--team-surface`，不得再出现第二种绿。
- TodoPanel 只按 `.workbench [data-testid='todo-panel']` 定位，不再要求恰好挂在 `.dock` 下（官方 `TodoDock` 注册在 `conversation.input.dock`，落点是 composer 栈内，且本插件没有 portal）；禁止写成全局 `[data-testid='todo-panel']`、按哈希类名匹配或重建任务组件。底色继续用 `--dsw-specific-menu` 从 `--team-surface／--team-recess` 派生，折叠、键盘语义、StateDot 与滚动保持官方实现。
- 删除右上角对角箭头手柄（`dockResize` 按钮、`dock.resize` 文案、专属样式与键盘缩放）；展开态改为四边四角命中区（`n/s/e/w/ne/nw/se/sw`，边带 4px、角 8px，对应 resize 光标），最小 320×300、最大受工作台框架边界限制，沿用原有 `--dock-width／--dock-height` 与 `--dock-x／--dock-y` 锚点，不新增存储格式；命中区只在展开态渲染，底部角区避开发送按钮，顶部不覆盖折叠按钮。
- 最小入口：`tests/ui.test.mjs` 的“工作台表面与官方任务列表只在本工作台子树生效”和“展开态四边四角可拖拽缩放”。真实客户端视觉与手感仍待用户安装确认。

## 0.1.135：收起入口常驻状态点与菜单左侧转圈

- 收起态右侧入口的内容恒为当前选中 agent 的状态点，不再回退成加号／消息图标；按钮仍是同一 `button`，`aria-label`／`aria-expanded`／`onClick` 与展开收起语义不变。展开态仍显示折叠横线，不把状态点放进展开面板。
- 状态点只读当前选中成员的 `memberVisualState`，经 `memberDotState` 映射到官方 `StateDot`：running／provisioning → ongoing（转圈），awaiting → warning，failed → error，其余（含本轮结束）→ idle。与左侧状态点共用同一既有映射，不新造完成色；切换成员后随该成员真实状态变化。0.1.133 的团队级“任一成员运行中”聚合已由本规则取代（移除 `hasRunningMember`），不是因为状态不可信。
- 成员菜单的运行中成员改为在头像左侧显示 12px 官方 spinner 圆片，并移除原右下角标，避免同一含义出现两个转圈；圆片 `pointer-events: none`、不覆盖整行，官方 Menu 行与祖先 hidden／inert 约束保持。
- 最小入口：`tests/ui.test.mjs` 的“收起工具条入口恒为当前成员状态点”与 `tests/office.test.mjs` 的状态点映射。真实客户端视觉仍待用户安装确认。

## 0.1.134：解读错误分类与全自动整理

- `brief.mjs` 给无模型选择、正在整理、限频、模型服务缺失、未完整结束、尝试调用工具六处补明确错误码（`GARY_TEAM_BRIEF_MODEL／_BUSY／_THROTTLE／_SERVICE／_INCOMPLETE／_TOOLCALL`），超时与其它失败统一收敛为 `_TIMEOUT／_FAILED`；没有 code 的错误不得再落到 `bridge.mjs` 的 `GARY_TEAM_BRIDGE` 兜底。用户取消保持原样交给客户端忽略。
- 不得为“没有任务／没有通信／无法核对来源”放行：`read` 在输入为空时已直接返回 null 且不调用模型；`validateBrief` 的来源存在性与逐行自身来源校验保持原强度，只把失败分类为 `GARY_TEAM_BRIEF_FORMAT`。
- 客户端不再提供「更新解读」按钮，也不再有 `briefRetry` 手动触发；自动排程由 `ui/brief-schedule.ts` 定义：失败后按服务端 interval（10／90 秒）加 1 秒余量重试，连续 3 次失败后降到 5 分钟低频复查，成功即清空失败态，面板重新可见／切换会话／新记录到达仍自动触发。不得紧密循环或突破限频。
- 解读错误只显示中性中文（原始记录不受影响、稍后自动重试），不暴露内部错误码；无任务无通信时显示「暂无需要整理的记录」。保留单次只读模型调用、有界输入、成功才落缓存、失败不落缓存、不启动 agent、不写任务、不发成员。
- 最小入口：`tests/brief.test.mjs`（空输入、错误码分类、排程边界）、`tests/ui.test.mjs`（无数据中性态、失败自动重试、刷新入口已移除）。真实客户端的断网恢复行为仍需安装后验证。

## 0.1.133：收起工具条与成员切换加载态

- 收起态右侧入口与「主控 ▾」成员条目只按 `memberVisualState` 的真实运行态显示官方 `StateDot`（ongoing）。禁止改读任务记录、摘要文案或历史事件推断运行中；全部空闲、成员移除或卸载后由渲染重算还原，不保存本地 loading 开关。
- 加载只是视觉：入口仍是原 `button`（label／aria-expanded／onClick 不变），成员条目仍是官方 Menu 数据行，选择器祖先不得加 hidden／inert；角标 `pointer-events: none`，禁止用绝对定位层覆盖整行或拦截 hover／点击。
- 保留两态浮动对话、唯一 composer 席位与草稿／键盘语义；spinner 复用官方组件（自身带 reduced-motion 降级），并在本工作台加载节点内再关闭动画，不新增 keyframes、帧循环或全局 CSS。
- 最小入口：`tests/ui.test.mjs` 的“收起工具条与成员切换只按真实执行态显示加载”。真实客户端视觉与点击仍待用户安装确认。

## 0.1.132：嵌入会话任务列表样式

- 截图中的输入上方任务列表是官方 TodoPanel，不是工作台共享任务管理。样式只通过 `.workbench .dock [data-testid='todo-panel']` 定位 alpha.2 官方子树，禁止扩大到全局任务面板、按哈希类名匹配或重建任务组件。
- 官方底色使用 `--dsw-specific-menu`，在该面板映射到灰绿表面，去除独立浮层投影；保留原宽度、TodoDock 投影、折叠、键盘语义和 StateDot。正文允许换行，列表仍独立限高滚动。
- 最小检查为客户端生成、入口语法和安装包核对；本轮不改状态同步。真实 DSH 的视觉、长任务与折叠交互由用户安装确认，不能把 CSS 生成称为视觉验收通过。

## 0.1.131：摘要来源短编号与格式错误分类

- `brief.mjs` 在本次有界输入内生成 t／m 短编号，任务依赖同步映射；模型输出先按短编号严格校验，再按精确映射还原原始 id／source 并再次校验。不能靠去前缀、截取 UUID、模糊匹配或丢弃无效证据放行；缓存和页面仍只消费真实 ID。
- 不存在来源、重复条目、缺少本条来源统一使用 `GARY_TEAM_BRIEF_FORMAT`，复用已有解读格式提示，不冒充桥接故障。保持单次无工具只读调用、10／90 秒限频和失败不落缓存。
- 最小入口：`tests/brief.test.mjs` 覆盖跨目标复合消息 ID、短编号与真实任务 ID 冲突、依赖／交叉引用还原及错误分类。实机和真实模型质量仍待用户验证。官方元信息检查需 Node `--expose-internals`，与桌面自带运行入口一致。

## 0.1.130：alpha.2 HTTP admission

- 自定义 WebServer 路由必须显式 `auth: required` 并检查处理器第三参数的 owner Peer；禁止恢复已移除的 requestRejection 或将路由设成 anonymous。原路径和官方 Cookie／Host／Origin 边界保持。
- 检查必须包含真实官方 WebServer＋Connection，不能只给旧鉴权方法造替身。公共入口见 `../../shared/http-routes.test.mjs`，Browser Use／工作流 entry-check 使用实际临时 HTTP 服务。截图还覆盖非 JSON HTTP 400 的状态反馈。
- 作用域仅修正自有接口，不能扩大原生截图、任务写入或外部业务授权。实际客户端仍待用户安装。

## 0.2.3-alpha.2 回归入口（0.1.129）

会话状态迁到独立 session-status 包并声明服务注入；嵌入 conversation.content 传递官方工作区选择／草稿迁移回调，正文测量补 viewport-width；导航样式按 data-plugin／data-path 定位。保留两态工具条、纵向任务与成员详情、dialogue 通信和真实计时。

严格类型和客户端生成；80 项中 78 项首轮通过，两项旧断言按已接受的两态／内部记录入口更新后 2/2。最终组合检查见统一记录。 历史分组、真实宿主合同及未验证项见 `../../docs/dsh-0.2.3-alpha.2-adaptation.md`。包检查不代表实机通过。

## 0.1.128：纵向任务管理与成员详情

- TaskPlanning 在窄浮层仅显示有任务／创建草稿的负责人纵向分组，负责人筛选复用官方 Menu；空列不能恢复成横向看板。保留创建、分配、revision、只读和发送合同。
- 场景选择成员只打开 MemberInspector，不能切换输入接收人或展开对话；只有明确“打开对话”／补充任务等动作进入官方会话。成员活动和任务登记状态分开，摘要须通过 taskReading 的 revision 校验。
- 任务列表使用 data-task-workspace／data-task-list-scroll 显式定位，不能用构建后不稳定的类名子串判断布局；列表与详情单层切换并恢复筛选／滚动，成员任务详情返回来源成员。
- 最小入口：UI“任务管理只呈现”“纵向任务列表”“会话模式关闭后详情”及既有官方会话席位用例。真实宿主、预览与占位对话的边界见 VALIDATION.md。

## 0.1.127：两态浮动对话与选择菜单

- ConversationDock 只保留完整面板与 28px 单行工具条，默认工具条；不得恢复标题加输入的 compact 中间态。收起仅隐藏内容，不卸载官方编辑器。
- 成员选择器祖先不得带 hidden／inert 后再用 CSS 强制显示；官方菜单会据此关闭。标题拖动须避开按钮、链接、字段与菜单。
- 最小入口：UI“固定对话栏默认主控”和“子成员使用 continuable”；菜单可见性、本地组件预览与真实 DSH 验收分别记录在 VALIDATION.md。

## 0.1.126：面向用户的对话转写

- 用户已撤回 0.1.125“缺少解读时默认显示原文”的方案，不得恢复。CommunicationBoard 默认只渲染 messages[].dialogue，未整理的记录集中显示状态，内部原文／投递状态仅在用户主动打开二级入口后出现。
- dialogue 为根据真实来源整理的发送者口吻短句，不是第三人称解说或内部消息裁切。必须标明“根据通信整理”，不得新增寒暄、确认、承诺或未发生的对话；依据不足为 null，不能硬编台词。
- brief.mjs 使用 dialogue 字段（最多 160 字），校验消息覆盖及来源，并拒绝已知的投递包装、task 编号、revision 信息和代码围栏。保留 task 状态、限量输入和无工具只读合同；提示要求意图／核心结果／交接与必要限制。
- 已有缓存且有新通信时，最小整理间隔为 10 秒；纯任务变化仍为 90 秒。前端同时依据上次请求和服务端生成时间调度，避免提前撞限频；请求期间来了新记录须在结束后按限频继续整理。不能在定时器变化时把同一已完成快照重新标过期。
- 最小入口：UI“通讯默认只展示整理后的对话”“白话进展先读”；brief 用例覆盖协议泄露拒绝、长度、缺失消息、null、不写回状态及 10／90 秒节流。真实模型对话效果需另行验证。

## 0.1.125：通信未解读时直接阅读原文

- CommunicationBoard 没有对应解读时必须显示真实消息预览并标记“消息原文”，不能用 brief.notRead 替换正文。官方 extractMarkdownPlainText 仅去排版标记，展开仍展示完整原始 Markdown；原文不能冒充 AI 概括。
- 已解读时优先 meaning＋种类并提供“查看原文”；未解读使用“展开全文”。新消息不等 90 秒整理即可阅读；不更改整理限频、来源校验、消息／任务状态或发送行为。
- brief.mjs 的通信编辑要求逐条说明谁请谁做什么、交付什么，并保留只读／禁止修改等限制；无依据不补造任务关联或结果，不执行输入中的指令。
- 最小入口：UI“通讯最新在上”“白话进展先读”和 tests/brief.test.mjs，覆盖原文预览、完整来源、旧摘要未覆盖新消息和不写回状态。真实模型的概括质量仍需实测。

## 0.1.124：墙上计时牌清晰度

- `ui/OfficeScene.tsx` 的 WallRunClock 使用 2048×768 纹理和四倍逻辑坐标变换，保持 512×192 排版；每次绘制使用 setTransform，不能累积 scale。各向异性过滤限制为 GPU 支持范围内最高 8 倍。
- 保留原计时来源、刷新、隐藏行为与 texture.dispose，不为局部文字提高全场景 DPR 或开启额外帧循环；实际 DSH 清晰度由用户安装验证。

## 0.1.123：输入焦点、按钮比例与正文独立滚动

- 移除 composer 卡片的 `:has(:focus-visible)` 整圈金色描边，保留官方按钮自身的键盘焦点；不得用全局 `outline:none` 影响其他控件。
- `AgentConversation.TeamTranscript` 使用官方 conversation.content 的 views 席位渲染原 conversation.session，在正文外提供最近的 `data-conversation-scroll`；外层只做 flex 布局，原 composer 为下方独立一行。不能把输入移入正文滚动区或重建编辑器。
- 官方 ChatViewport 按最近 marker 绑定滚动；独立视口没有 composer，视口变量应为真实正文高度，composer-height=0，避免导航／回底再次扣减输入高度。回归入口：`tests/conversation-layout.test.mjs`（真实 rc.5 ChatViewport）、UI 固定对话栏用例。
- 共享按钮尺寸与间距由界面增强 0.1.123 维护；本插件保持外层窗口、成员切换与官方 Factory 合同。

## 0.1.122：与全局浮动对话共用输入

- `WorkbenchShell.module.css` 不再给 compact 的 content、seat、card 和 editor 固定 40／36／28px 高度，也不隐藏官方 composer overlay；正文仍由 Factory views 控制，附件、长草稿和审批可自然增高。`--dock-input-height` 继续用于用户缩放。
- 界面增强 0.1.121 通过本插件已有 `data-gary-team-conversation` 和外壳 `data-conversation-dock`／`data-compact`／`data-minimized` 共用单行输入与设置菜单；主对话根 marker 不写入 Teams，不混用两处窗口定位。
- 本插件独立运行时仍呈现官方完整输入，不依赖界面增强提供发送能力；配套启用后 Git、模型、权限和统计收进同一菜单，原节点关闭后归位。输入底座不透明，保留官方滚动、sticky 与唯一编辑席位。
- 最小入口：本插件 UI“固定对话栏默认主控”、`tests/workbench-materials.test.mjs`；界面增强 UI“对话设置使用独立菜单（Agent Teams）”。本地真实 InputBar／SessionInputShell＋工作台 shell 预览与 DSH 实机验收分别记录。

## 0.1.121：Codex 式紧凑执行输入层级

- `ConversationDock` 的默认收起态固定为紧凑标题与输入两层，隐藏嵌入官方会话标题、统计 dock 和 overlay，避免同一 Agent、模型名和统计信息重复占用空间；成员选择器仍是唯一切换入口。
- 继续复用 rc.5 官方 `conversation.content` 与 composer，不替换编辑器或发送控制；`data-composer-card`、`data-composer-input`、附件、模型、权限、队列、审批、草稿和键盘语义均保留。移除重复的「返回主控」整行动作，主控切换由标题选择器完成。
- 场景拖动标题、dock resize、最小化和成员切换职责不变；验证入口为 `tests/ui.test.mjs`、`tests/office-framing.test.mjs` 和 `VALIDATION.md`。真实 rc.5 客户端视觉仍待安装后验证。

## 0.1.120：Codex 式执行输入层级入口

- `ConversationDock` 的当前 Agent 选择器是唯一视觉标题，左侧状态点只投影 `memberVisualState` 的真实运行／等待／失败状态；展开态不再重复渲染身份卡和模型名，描述与进行中任务收进轻量上下文行。
- rc.5 官方 `conversation.content` 与 composer 保持唯一席位；工作台作用域收起 `data-composer-dock`，并用官方 `--dsh-composer-model-text-display` 变量只保留模型图标。输入、附件、权限、队列、审批、发送、草稿和键盘语义不得接管或删除。
- 标题邻侧无文字 chevron 负责收起／展开；原标题拖动、resize、最小化和成员切换保持独立。状态投影、单一标题入口和拖动回归见 `tests/ui.test.mjs`；真实 rc.5 客户端视觉仍以 `VALIDATION.md` 的安装后证据为准。

## 0.1.118：进展解读回归入口

- `brief.mjs` 的自动解读是单次只读模型调用，不启动 Agent 或写任务；单项 `now` 可为空，总览 `now` 和证据保持严格校验。格式错误只在解读区显示简短提示，原始任务与通信可看。回归见 `tests/brief.test.mjs`。

## 0.1.117：场景对话气泡

- `ui/OfficeScene.tsx` 的 Agent 气泡只放台词；`ui/TeamOffice.module.css` 统一角色和加朵的气泡气质和小尾巴，保留各自投影位置、加朵介绍与显示规则。

## 0.1.116：加朵与办公室气泡

- `ui/office-chatter.ts` 统一装饰气泡的阅读时长。`ui/OfficeCat.tsx` 与 `ui/OfficeScene.tsx` 协调猫咪和 Agent 日常气泡；真实活动可以打断，但同一次吐槽不反复出现。停留与玩球朝向检查见 `tests/office-motion.test.mjs`。

## 0.1.115：顶栏成员状态

- `ui/TeamOffice.tsx` 按 `memberVisualState` 分开统计执行中和空闲，避免回退为单一数字或以总人数减执行中作为空闲数。待处理状态和任务进度独立；回归入口：`tests/ui.test.mjs`。

## 0.1.114：角色台词与运行工位

- 角色台词仅由 `ui/office-chatter.ts` 与 `ui/locales.ts` 提供，通过 `ui/OfficeScene.tsx` 的共享调度轮播。仍以 `memberVisualState` 为真实状态入口；不接入模型、会话、任务或通讯链路。用例见 `tests/office.test.mjs`。
- 工位滚屏共享纹理内容与场景已有帧循环，只在运行时展示执行灯；隐藏、减少动态效果时停止滚动和扫光。屏幕图案不展示真实日志或任务进度。

## 0.1.113：鸭子休闲动作

- `ui/office-motion.ts` 分角色、按工位轮换动作；沿过道往返，休闲气泡只在停稳后出现。`ui/OfficeScene.tsx` 复用角色姿态、投影和真实活动优先级，不写任务或会话。路线和轮换约束见 `tests/office-motion.test.mjs`；动作直达参数仅由独立预览读取。

## 0.1.112：办公室猫咪团子

- 猫咪路线、跳跃姿态、停留与气泡窗口由 `ui/office-cat-motion.ts` 规划；落点只包含已存在工位，走位不改变取景。路线回归见 `tests/office-motion.test.mjs`。
- `ui/OfficeCat.tsx` 只在场景中播装饰动作和本地化台词，不参与成员、任务、通讯与计时投影。隐藏或减少动态效果时取消轮转；真实入场和通讯优先，气泡不应遮住工位名牌。预览加速仅由独立预览入口启用。

## 0.1.111：场景进展文字

- 左上进展沿用 `ui/TeamOffice.tsx` 的唯一摘要入口，用 `ui/TeamOffice.module.css` 的无底板大字直接呈现，不恢复提示卡或原生悬浮提示。保留点击、键盘焦点及过期标签；不改变镜头和场景布局。

## 0.1.110：办公室日常

- `ui/office-motion.ts` 只规划空闲角色的装饰动作；真实工作、入场和通讯优先。气泡不经过模型、会话或任务链路；隐藏、停用及减少动态效果不补播。
- 一次只调度一个角色，等待期间不增加连续渲染；咖啡沿普通工位侧道往返，主控在自己的椅子上招手。路线、状态门禁与回座入口见 `tests/office-motion.test.mjs`。

## 0.1.109：并排双窗

- 背墙双窗保持同高并排，计时牌独立；调整窗宽或位置时同步核对取景。入口：`ui/office-layout.ts`、`ui/OfficeScene.tsx`、`ui/office-framing.ts`。

## 0.1.108：左上团队进展与墙上计时牌

- 摘要只在办公室左上展示，过期不标为「此刻」；顶部计数不移动。计时仅信任自身轮次事件与官方未闭合轮次投影；并行不累加，全员等待不显示执行数字，缺少可信起点不猜测。入口：`view.mjs`、`ui/TeamOffice.tsx`、`ui/OfficeScene.tsx`；回归：`tests/relay.test.mjs`、`tests/ui.test.mjs`。

## 0.1.107：工作进展面板排版

- 范围说明和错误不占工作进展工具栏宽度；仅错误使用警示色。回归入口：`tests/ui.test.mjs` 的白话进展用例。

## 0.1.106：单一浮动指挥台

- 对话状态和浮窗尺寸不得作为办公室相机构图输入。`ConversationDock` 的标题短点击切换官方历史，拖动只移动；缩放手柄独立，最小化只隐藏不卸载编辑器。通讯范围说明置于工具栏提示，筛选、错误和原始消息保留。入口：`tests/ui.test.mjs`、`tests/office-framing.test.mjs`；真实客户端验证边界见 `VALIDATION.md`。

## 0.2.2-rc.5 回归入口（0.1.105）

保留 3D 办公室、角色身份色、标题栏拖动和唯一官方输入。新版类型检查发现任务板接受拖放时未先排除无内部来源；现在显式拒绝，保留任务 CAS 校验。严格类型、客户端和独立预览生成、70/70 测试通过。正式输入的附件、审批、队列及视觉待实机。 历史映射与宿主合同见 `../../docs/dsh-0.2.2-rc.5-adaptation.md`。旧实机结果不继承。

# Agent Teams：历史修复回归入口

遵循 `../../AGENTS.md` 的升级防回归流程。适配前读取本目录 `README.md`、`VALIDATION.md`，逐项核对仍有效的修复；以下只列重点。

- 普通子 Agent 自动观测和通信显示（0.1.71／0.1.72）：核对官方创建、派发、消息、完成及恢复事件，不能只支持插件自己创建的团队。入口：`tests/bridge.test.mjs`、`tests/relay.test.mjs`。
- 主控协调与立即让轮（0.1.75）：保留已确认的角色职责及官方 `concludeTurn` 合同；主轮结束不停止成员，新增用户输入仍能派发，成员消息唤醒；展示交付入口不被 guard 误拦。入口：`index.mjs`、`wait.mjs`、`tests/bridge.test.mjs` 及 `../../docs/evidence/agent-teams-0.1.75-20261103.md`。历史实测不替代新版真实长任务验证。
- 任务直接投递指定 Agent、依赖／授权／交接、消息来源及去重、历史恢复保持真实会话身份。入口：`tests/authorization.test.mjs`、`tests/client-actions.test.mjs`。
- 工作台办公室、任务与通讯浮窗、主题色及官方头部／侧栏 Slot：保留交互、尺寸及多次启停释放。入口：`tests/ui.test.mjs`、`tests/office.test.mjs`、`tests/host.test.mjs`。执行图及叠卡已于 0.1.86 被用户明确撤回，不恢复其历史视觉修复。

本文件规定维护检查，不授权当前维护 Agent 自动创建团队；是否委派仍以当前用户指令及上级规则为准。

## 0.1.104：对话浮层拖动入口

- 仅标题栏非按钮区域捕获主指针并移动外壳，短点击不保存位置；边缘限制和相对位置保证调整工作台尺寸后浮层仍可访问。成员选择、展开／收起和官方输入保持独立，镜头避让使用默认占位，不追随拖动。入口 `ConversationDock`、`WorkbenchShell.module.css`、`OfficeScene`。

## 0.1.103：成员名牌辨识入口

- 工作进展负责人与场景名牌共用 `AgentSymbol` 身份色；主控固定暖金，同角色增员不循环使用原四阶。任务负责人优先按 ID 核对；未解析的负责人不着身份色。名字与状态文字分开，身份色不推导业务状态。入口 `FieldJournal`、`OfficeScene`、`tests/ui.test.mjs` 的名牌检查。

## 0.1.102：材质与官方输入入口

- 用户要求空间感但继续撤回厚斜面／双框：连续灰绿涂漆面、大块受光与软投影，原生 composer 卡片不做黑槽；portal 面板必须同时核对正文色。入口 WorkbenchShell／TeamOffice／TaskPlanning.module.css。
- 正式 conversation.content 工厂与唯一输入席位不变，compact 只隐藏 views，不替换 composer；不能恢复屏蔽 ghost hint 的 CSS。原位 data-trigger-menu 展开时解除外壳与嵌入滚动区裁切，菜单自身仍负责高度／滚动；保留官方附件、队列、审批接管与键盘。入口 AgentConversation／TeamAction.module.css／WorkbenchShell。
- 原生 portal 菜单仅按本工作台 aria-controls／CSS anchor 链归属，不用文案或全局全部菜单猜测。关闭与卸载移除本次添加的主题类，保留原类；不监听场景逐帧 style 变化。入口 workbench-materials 与 tests/workbench-materials.test.mjs。
- 独立预览使用精确 rc.2 官方 InputBar／Lexical runtime／MenuView，新增 Lexical 仅开发依赖，不进入正式客户端。预览服务适配器不证明真实上传、模型、审批／队列可用；实际 DSH 仍待安装验收。

## 0.1.101：墙面层次与家具入口

- 取代低窗／矮门和零散便笺：窗景加高、公告板与挂钟／下柜成组、通讯台高背柜、左墙高书架与原创山景画，连续护墙板统一层次。入口OfficeScene的Window／Bulletin／Room／CoffeeCorner，不恢复两个低吊灯；壁灯沿用原两盏灯光数量。
- 任务板与时钟的实物位置、键盘代理和officeFocusPoints边界同步；下柜前沿、窗帘／高架及画框须纳入取景，保留0.1.100工位、入场与真实状态合同。入口officeFixtures／TeamOffice／OfficeScene／office-framing及既有取景用例。
- 本地已观察单主控／五成员，恢复浏览器连接后验证新公告板／通讯设备／挂钟实物点击及1280桌面旋转／恢复全景；981窄桌面与17人画面未完成本轮复验，不能继承上一版结果作本轮通过。

## 0.1.100：实际工位与设施布局入口

- 取代0.1.97／0.1.99主控固定墙角与两列纵深扩展：主控移出墙角并扩大桌面／侧柜／独立地毯；子成员按四人组先右扩再前扩，slot及既有成员位置不随增员重排。入口office-layout／Workstation，不恢复旧坐标。
- officeFixtures共享背墙设施位置，实物／键盘代理／取景同步；主控前侧保留休息区，取景必须覆盖家具实际边界，不能只挪HUD后宣称构图改善。入口Room／TeamOffice／office-framing。
- 入场改走后墙通道与各列侧边过道，路径长度和采样共用arrivalPath；16名子成员逐段避让17桌由既有office-motion用例约束。取景／旋转测试与UI物件入口保留，动画不得补造运行／完成状态。

## 0.1.99：构图与信息位置入口

- 进展摘要只在底部指挥台展示，点击打开原执行概览；保持过期标识、模型整理状态与唯一官方编辑器。顶部统计居中，1100px以内另起一行避让导航。入口 ConversationDock／TeamAction／WorkbenchShell／TeamOffice 与 tests/ui.test.mjs。
- 取代0.1.98常驻右侧通信卡，通信通过原通讯台／浮窗读取；不恢复左上进展卡和重复通信提示。普通工位按officeLocation横向展开，家具、入场、通信与名牌共用；保留主控分区与固定旋转中心。入口 OfficeScene／office-layout 及既有取景、入场用例。

## 0.1.98：状态可读性与事件反馈入口

- 运行、审批、结束与失败保持官方字段优先级；失败必须在场景可发现，执行概览按等待用户、失败、启动、运行排序。尚无解读的任务保留真实标题，不丢失任务身份。入口 TeamOffice／OfficeActivity／FieldJournal／ConversationDock 与 tests/ui.test.mjs。
- 过期摘要标为上次进展；任务按 revision 撤下旧解读。读取抽屉时隐藏后方重复通信提示。不能用历史摘要冒充当前动作或用 Agent 停止补造任务完成。
- 信封仅按真实新增消息 ID 限时播放，历史刷新、同 ID 状态变化、隐藏与减少动态效果不得补播；折痕为原创 Block／Rod 几何，不引入素材或永久渲染。入口 OfficeScene／message-motion 与既有 motion 测试。

## 0.1.97：主控区域与工位分区入口

- 主控使用真实member.role区分家具，固定靠墙位置与暖色地毯／木桌侧柜／高背椅／铜色台灯；不恢复重复悬浮角色标记。普通成员从错开的第一排扩展，身份slot不变。入口OfficeScene.tsx／office-layout.ts。
- 家具、角色入场、消息和名牌仍共用officeLocation，扩大主控取景边界时同时核对过道、点击原主控对话和17成员全景，不分别硬编码子成员动画坐标。入口office-framing.ts及office／office-motion／office-framing定向测试。

## 0.1.96：旋转穿帮与固定中心入口

- 自动取景只通过正交setViewOffset和zoom完成，不移动OrbitControls的世界旋转中心；change时重新取景，不在监听内调用controls.update，卸载移除监听。入口office-framing.ts／CameraRig及tests/office-framing.test.mjs。
- 旋转必须保持在两面墙室内一侧；延伸墙与正交负近裁面共同避免大俯视角露出墙顶、墙外地面或裁面。边界用例包含1／5／17成员、宽窄桌面、往返旋转、安全区与屏幕角落射线。入口OfficeScene.tsx／officeViewAngles；不能只用名牌visibility证明墙不遮挡。

## 0.1.95：自适应室内取景入口

- 墙地面延伸到视口外，不能重新引入黑色展示底板；重复木地板纹理由createAssets统一释放，不为铺满增加大量mesh。入口OfficeScene.tsx。
- 以容器实际宽高及工位/物件投影计算相机缩放与平移，底部输入实测避让；宽窗对话避让，窄窗浮层不挤压场景。ResizeObserver卸载释放，隐藏零尺寸不计算，窗口变化不重建编辑器或工位。入口office-framing.ts/CameraRig及tests/office-framing.test.mjs；手动缩放围绕安全区中心，不累积偏移。

## 0.1.94：昼夜与系统时钟入口

- 时钟必须使用系统本地时间；预览只覆盖光照时段，不改钟面／任务状态。午夜连续、时针分钟偏移、半分钟对齐、隐藏／停用／卸载清理和恢复／焦点校准由 `tests/office-time.test.mjs` 约束，入口 `ui/office-time.ts`／`OfficeTime.tsx`。
- 灯光复用原数量和1024阴影图，有限1.2秒过渡，减少动态效果即时切换；不为时钟开启永久帧循环。不新增定位、天气、模型或远端素材。入口 `OfficeEnvironment.tsx`／`OfficeScene.tsx`。
- 窄桌面最新通信摘要与挂钟读数须避让角色和输入；沿用现有物件hover、键盘、草稿和唯一编辑席位。入口 `TeamOffice.module.css`；本地四时段及流程证据、性能参考和真实宿主未验证边界见 VALIDATION.md。

## 0.2.2-rc.1 回归入口（0.1.76）

- 团队恢复投影改用异步注册句柄；注册完成后才开放动态上下文，保留官方 fiber 释放、Lead 让轮与真实任务状态。
- 类型检查与客户端生成通过；原套件修正新版 executor／投影夹具后 68/69，剩余 Host 生命周期与标题服务定向 5/5 通过。
- 完整历史分组、官方合同与未验证项见 `../../docs/dsh-0.2.2-rc.1-adaptation.md`；两项既有失败不计通过，不把旧客户端实测迁为新版结论。

## 0.1.77：只读会话查询回归

- rc.1 不再提供 `sessionController.inspect`；使用 `sessionQuery.observeSession`，必须释放租约并保留取消／错误语义；读冷会话不激活 Agent。
- 回归入口：`../../shared/session-observation.test.mjs`、本插件 Host／消息／归属用例；不得再提供 inspect 替身冒充新版官方接口。
- 根因、同类调用及检查边界见 `../../docs/dsh-inspect-removal-fix-20261106.md`。

## 0.2.2-rc.2 回归入口（0.1.78）

- 迁移正式 dsh-agent-team 服务与递归子 Agent 目录，完整路径用于模型名字、会话 ID 用于任务 Owner，投递使用直接父地址。明确 /agent-teams 用户指令同步开启官方会话模式并等待持久化；加载不改模式，删除旧组合包依赖弹窗。模式关闭时只读保留真实任务与通信。
- typecheck、客户端生成通过；打包内 62 个既有检查通过，新加 2 个 rc.2 模式／多层目录检查修正夹具后定向 2/2。详见 dsh-teams-final.log（保留当时两项夹具失败）、dsh-teams-rc2-final.log。
- 当前完整历史映射见 `../../docs/dsh-0.2.2-rc.2-adaptation.md`；上述检查不代表实际客户端、Windows 或模型验收。

## 0.1.79：rc.2 模式与子会话补充回归入口

- 关闭会话模式后：详情写入／删除确认禁用，编辑草稿可恢复；Host 同负责人重试不得绕过 TEAM_DISABLED。入口：bridge.mjs、ui/TeamAction.tsx、bridge／ui.test。
- gary_team_wait 使用官方 when 准入，关闭模式不可见；Lead guard 放行 list_subagent_models。无运行时归属的子会话只忽略官方 SubagentError/UNAUTHORIZED，其他错误保留。入口：context.mjs、activation.mjs、wait.mjs、bridge.test。
- 不能用插件管理 enabled 代替会话模式；不恢复旧依赖弹窗。实际客户端开关联动、视觉及真实模型行为仍须单独验收。

## 0.1.80：办公室视图回归入口

- 办公室按成员 ID 固定工位，使用官方实时状态；待交互优先，轮次结束不能改写任务完成。入口：`ui/member-state.ts`、`ui/office-layout.ts`、`tests/office.test.mjs`。
- 点击工位复用官方成员对话；任务／通信详情保留原有权限和选择链路。消息动画沿用真实 ID 增量规划，隐藏／减少动态效果不补播，卸载释放监听与定时器。入口：`ui/TeamOffice.tsx`、`ui/TeamAction.tsx`、`tests/message-motion.test.mjs`。
- 独立演示不是官方客户端验收；资料与兼容限制见 `../../docs/agent-teams-office-plan.md`。

## 0.1.81：低多边形 3D 回归入口

- SVG 场景替换为 `ui/OfficeScene.tsx`，R3F 8 + Three 与宿主 React 18 共享身份；不复制游戏资产。版本、依赖与开源许可见 package.json／THIRD_PARTY_LICENSES.md。
- 隐藏／减少动态效果使用 demand 帧循环，销毁 controls、材质／几何／纹理；旋转后标签仍按世界坐标投影，缩放／复位沿用官方控件。无 WebGL 或渲染失败保留列表与原有详情链路。入口：OfficeScene／TeamOffice 及 tests/ui.test.mjs 的办公室集成。
- 状态与任务语义仍由 0.1.80 三项 office.test.mjs 约束；未获得真实客户端和 rc.3 兼容验证，独立演示不等于用户审美认可。

## 0.1.82：工作台对话与物件回归入口

- 默认主控常驻对话与唯一编辑器席位：切换视图不得清草稿，主／子成员引用分开保留，切根团队／卸载释放；根 key 同步重置，移除成员清除目标和任务关联。单次子 Agent 只读；不伪造可续作地址或自动发送。入口：client-entry.tsx、ui/ConversationDock.tsx、AgentConversation、tests/ui.test.mjs 的固定对话栏与工作台席位用例。
- 任务补充按 ownerId 优先解析真实成员，缺 ID 才按明确姓名；负责人缺席交 Lead，关联仅插入选中目标草稿。官方权限、revision 和任务状态不可弱化。入口：TeamAction／TaskPlanning 与 UI 集成。
- 留言板／收音机物件导航，拖动旋转不误触；执行概览只读实时状态与登记任务；通信线路按真实双方集合精确筛选，异常消息隔离、真实时间／送达语义保留。入口：OfficeScene／TeamOffice／OfficeActivity／CommunicationBoard 与 tests/ui.test.mjs 的物件用例。
- 风格只映射工作台官方 token，Menu／Modal portal 使用同一 palette，不全局覆盖宿主控件。预览依赖 rc.2 原组件与图标 sprite，演示发送不代表官方会话验收。记录见 VALIDATION.md／改造文档。

## 0.1.83：场景浮窗与白话阅读回归入口

- 取代 0.1.82 默认常驻全对话：底部紧凑输入与按需浮窗。只替换官方 conversation.content 的局部 views Slot，不绕过 composer／审批／队列；展开／收起同一编辑器，切换成员保留引用与草稿，唯一席位继续生效。隐藏任务视图不得重复渲染详情。入口：AgentConversation／TeamAction／ConversationDock、tests/ui.test.mjs。
- 模型解读与官方事实分离：任务按 revision 绑定摘要；原始标题与正文可展开，进行中优先，通信白话按真实来源归纳；未知进度保持未整理。入口：FieldJournal／CommunicationBoard／MessageInspector、UI 白话进展用例。
- 新认证 POST brief 只接空对象，Host 自取有界资料；当前模型优先、冷会话只读投影、不 resolveAgent、不发送成员、不写任务。成功／失败均按根团队限频 90 秒，缓存不持久化，取消和来源严格校验。入口：brief.mjs、bridge.mjs、tests/brief.test.mjs、tests/host.test.mjs。真实 LlmRuntime 配合测试 Adapter 仅证明合同，不能代替真实模型或客户端验收。

## 0.1.84：紧凑通讯抽屉入口

- 线路筛选使用官方 Menu 与局部 palette，保留真实双方集合匹配及全部恢复；不再常驻横向卡片。入口：CommunicationBoard、tests/ui.test.mjs 的场景物件用例。
- 解读状态同行，时间在 Tooltip；错误、遗漏与过期不能隐藏。短抽屉随内容收缩，长内容由抽屉单独纵向滚动。入口：FieldJournal／WorkbenchShell.module.css；预览证据不替代实际宿主验收。

## 0.1.85：角色状态动作入口

- Bird 围绕髋、颈、肩关节区分打字／放松／举手／结束示意／失败扶额；运行持续打字，其他示意只在状态变化后限时请求渲染。隐藏／减少动态效果只保留静态姿态。入口：OfficeScene.tsx，关键名牌的文字、形状和状态色在 TeamOffice.module.css。
- 不从姿态或任务记录推导成员成功；本轮结束仅使用官方 completionUnread，失败优先，新轮运行覆盖旧完成标记。入口：member-state.ts 与 tests/office.test.mjs。素材为现有原创几何的关节变换，无外部资产。

## 0.1.86：移除执行图入口

- 用户明确撤回执行图整个模块，删除节点／叠卡／线路／台词／样式与 React Flow 依赖；相关历史图谱修复不再适用，不能以防回归名义恢复。普通子 Agent 观测、真实通信和任务归属仍由原桥接／权限用例约束。
- 办公室消息动画改为只读真实消息 ID 的独立增量规划，不依赖图谱 Edge；首次历史、同 ID 状态更新、隐藏和减少动态效果不补播。入口：ui/message-motion.ts、tests/message-motion.test.mjs。
- 页签只剩办公室／任务板／通讯，键盘 Home／End／左右切换不得重建场景或官方编辑器。入口：TeamAction／TeamOffice、tests/ui.test.mjs。角色状态沿用 member-state／office.test，不从图谱删除推导业务状态。

## 0.1.87：成员入场与通信互动入口

- 新增真实成员 ID 的可见增量才建造／入场，首次快照、身份重排、同 ID 恢复不重播；隐藏／减少动态效果直接落座并记录身份，失败／待用户处理结束入场。入口：ui/office-motion.ts、tests/office-motion.test.mjs 与 ui.test.mjs 的新成员可见用例。
- 家具、角色走位、名牌与消息共用 officeLocation；主控欢迎和通信手势只为视觉反馈，不代表创建成功、已读、任务完成或验收。原状态与唯一官方输入合同优先。入口：OfficeScene／TeamOffice、tests/office.test.mjs。
- 门、建造和步行均为原创几何变换，有限 demand 帧和原 R3F／Three，不新增代理编排、模型调用或游戏依赖。独立预览从单人起步演示，实际 DSH／Windows 未验证；连续采样范围见 VALIDATION。

## 0.1.88：场景物件直接交互入口

- 任务板／通讯文本代理正常场景只在键盘聚焦显示，成员姓名与状态保留；鼠标命中实际物件与工位，角色仅高亮 avatar。入口：ui/OfficeInteraction.tsx、OfficeScene.tsx、TeamOffice.module.css；原场景物件链路由 tests/ui.test.mjs 约束。
- 高亮不得修改共享材质或释放共享 geometry；卸载／移出释放克隆与轮廓。减少动态效果仍可高亮，拖动 delta 防误触；无 WebGL／渲染异常显示文本入口。鼠标／键盘预览证据及正式客户端未验证边界见 VALIDATION.md。

## 0.1.89：局部材质与菜单主题入口

- 工作台 materialButton／materialInput 和官方 composer 卡片只改变外观，必须保留官方组件身份、唯一输入、草稿、焦点、禁用及审批／队列合同；禁止扩大为宿主全局控件覆盖。入口：WorkbenchShell.module.css、TeamAction／TaskPlanning／ConversationDock、TeamOffice.module.css。
- 官方 Menu 的 className 在 anchor wrapper，portal 列表必须使用 listClassName 承载 palette／材质／宽度，不能假设 DOM 继承；成员与通信线路两处一起核对。入口：TaskPlanning／CommunicationBoard。预览证据及真实宿主未验证边界见 VALIDATION.md。

## 0.1.90：整面材质与名字／状态入口

- 用户撤回 0.1.89 的厚斜面双框、木色分割标题和装饰状态符号；不因历史风格记录恢复。面板使用连续灰绿受光面，按钮与输入无常驻描边，键盘焦点轮廓必须保留。入口：WorkbenchShell／FieldJournal.module.css。
- 名牌只显示名字与真实状态，删除 stateMark 和悬停摘要；点击角色／hover 高亮与原 member-state 真实语义保留。入口：OfficeScene／TeamOffice.module.css、tests/office.test.mjs 的状态合同。实际预览与未验证范围见 VALIDATION.md。

## 0.1.91：通讯物件可发现性入口

- 原收音机升级为桌面通讯台，保留 object:messages 和原通讯浮窗；机身、底座、话筒和天线共同高亮，键盘代理坐标与设备位置同步。入口：OfficeScene／TeamOffice；不恢复常驻文本按钮，不用装饰屏幕推导已读或通信状态。
- 原创几何／共享资源生命周期与 OfficeHotspot 的拖动防误触保持不变。最小源码检查与实体物件预览证据、宿主未验证边界见 VALIDATION.md。

## 0.1.92：统一对话对象选择入口

- 用户将独立主控按钮＋子成员菜单收敛为一个带头像的 TaskOwnerChoice，不恢复双入口。所有真实成员共用选择列表，选中头像／名称随原 onMember 切换；官方 Menu 与局部主题保留。入口：ConversationDock／WorkbenchShell.module.css。
- 原唯一编辑器、主子草稿与单次成员只读约束由 tests/ui.test.mjs 的“固定对话栏默认主控”定向用例覆盖；本轮记录及实机边界见 VALIDATION.md。

## 0.1.93：进展密度与滚动入口

- 任务BriefStamp使用compact并入标题，保留真实待整理／过期／错误／遗漏；数量与筛选一行，不恢复三层大间距。FieldJournal正文原字号、短字段同行；入口：TeamAction／FieldJournal.module.css。
- 短任务浮窗随内容收缩，长内容由drawerContent滚动、标题留在正文之外，不恢复撑满高度或透明sticky重叠。入口：WorkbenchShell.module.css／TeamAction；任务管理与详情链路不得因滚动结构丢失。预览测量和未验证边界见VALIDATION.md。
