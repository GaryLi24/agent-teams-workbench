## 1.0.0：任务详情从平铺改为分层阅读

- 触发：用户实装截图中概括、原话、补充、阻断、下一步及步骤堆成同等文字块，难以判断任务走向；返回／状态栏位于正文上方且被裁切。
- 根因：详情全部放在同一个滚动div，focus标题可带动祖先滚动；各数据区均section平铺，原文虽然details但summary仍常驻一段预览，回复及通信正文占用主线空间；状态历史缺少独立显隐。
- 实现：返回与状态留在独立固定栏，detailBody为唯一正文滚动容器；标题focus使用preventScroll。任务概括／时间／进度分层，当前进展用窄侧线区分；原话和补充合组折叠且保留完整来源；阻断与下一步有显式展开入口。步骤用同组细线和状态点组织，所有步骤默认紧凑（多名成员并行时先展示全部分工），点击及跨步骤跳转再展开过程，负责人始终靠近摘要，点击直达对话。回复与通信按需展开，状态历史二级折叠，不推断串行关系、不修改官方任务状态。
- 检查：目标桌面Node v24.22.3下资源／类型／客户端生成与打包整轮149/149通过，0失败、0跳过；默认步骤统一收起后，详情显隐／跨步骤定位两项定向检查通过，最终类型及客户端生成通过。包内22文件与插件目录逐字节核对、解包context／index入口导入通过，兼容目标仍仅0.2.3-alpha.2。
- 独立内置浏览器：1280×720、620px详情宽度，首屏可见任务概括／当前进展及三项完整分工（第三项底部609px，详情底部612px）；默认原话／通信／结果／步骤均收起。原话一次展开可见最初需求与长补充，完成步骤保持收起，步骤／结果／通信可独立展开；负责人按钮实际进入对应developer对话，未发送。深浅主题已查看；状态点无矩形底，沿用原材质、身份色和亮芯。横向溢出为0，详情仅1个正文滚动容器，End滚动167.5px后返回栏top仍131px、浮窗外层scrollTop=0。
- 本轮未安装或重启DSH、未向真实成员发送消息，真实客户端与用户原会话待安装确认。示例内容仅为独立预览，未复制用户会话原文到公开源码。

## 0.1.164：成员颜色一致性

- 触发：实装截图中场景ui-auditor等名称有身份色，切换条／菜单名称却变普通文字色；空闲圆点亮白。
- 根因：菜单label仅传字符串、入口名称未应用agentColorStyle；memberStatus把idle token覆盖为接近白色的team-secondary，brightness(1.4)进一步截白，嵌入Todo另用team-muted覆盖idle。
- 修复：入口与菜单label共用既有角色／tone的agentColorStyle，深色沿用场景agent-dark，浅色菜单使用既有agent-light以适应表面对比；palette统一team-idle灰色，去掉成员与Todo局部idle覆盖。completed映射官方done，维持既有绿色静态效果；等待／失败／运行仍由真实状态及官方组件驱动。顶部运行／空闲／等待圆点同步改为同一语义token及窄光晕，去掉旧大范围脉冲。场景／成员清单状态文字使用同一语义token，名称不随状态变色。
- 验证：目标桌面Node v24.22.3下资源／类型／客户端生成及打包整轮149/149检查通过，0失败、0跳过；最后样式调整后类型／客户端生成通过。既有UI用例覆盖主控金黄、成员菜单身份色及切换后入口同色；office用例覆盖运行／等待／失败／本轮结束／空闲映射。
- 独立内置浏览器使用真实官方Menu／StateDot核对深浅主题、五种状态和成员切换。深色场景／菜单／当前reviewer名称均rgb(255,146,91)；当前／菜单／概览空闲均rgb(130,135,124)，同一brightness(1.4)及0.75px光晕，不再截成白色。浅色身份使用既有light色板、空闲均rgb(107,112,102)。尺寸、两按钮结构和状态席位不变。本轮未安装或重启DSH、未向真实成员发送消息；真实客户端与设备效果待用户实装确认。

## 0.1.163：Agent切换条整体整理

- 用户反馈：收起态状态两侧padding过大，圆点缺少任务面板同样的光效，需要简单清晰的成员切换及真实执行状态。
- 根因：状态单独作为24px按钮，叠加外壳padding、两组间距及身份按钮padding；菜单运行指示叠在头像上，静态成员没有统一状态席位。把状态／头像同时作为官方Menu icon又会挤占16px图标槽，预览发现后已改为菜单仅状态＋名称。
- 实现：ConversationDock直接复用官方Button／Menu，身份入口内一个14px状态位＋20px头像、间隔6px；外壳仅2px水平padding，下拉28px。主控实测收起条112×28px（上一版125×28px），状态距外壳左边8px，无独立24px状态按钮／hover矩形。长名称保留省略，Tooltip含全名和真实状态。
- 当前身份和菜单共用同一memberStatus；运行／启动中官方ongoing加载环原位替换，等待／失败／空闲／本轮结束静态；沿用真实memberVisualState及官方状态映射，局部亮芯1.4＋窄光晕0.75px，不改全局StateDot、不新增动画计时器。减少动态效果继续停官方spinner动画。
- 实际独立内置浏览器：深色入口和清晰菜单、切换reviewer后空闲圆点与打开对应对话；状态对照中的运行／等待审批／失败／空闲／本轮结束各14px状态位及正确颜色；切到designer后awaiting且无loading；浅色菜单与当前成员已查看，菜单项Esc正常关闭并返回箭头。官方Menu容纳单状态图标，无头像挤压名称。
- UI定向28/28与类型检查通过；目标桌面Node v24.22.3下资源检查、TypeScript、客户端生成及打包整轮149/149检查通过，0失败、0跳过。本轮没有安装、重启DSH或向真实成员发送消息，正式客户端显示与真实执行切换待实装确认。

## 0.1.162：状态光效亮度与范围纠正

- 用户实装反馈0.1.161光晕范围大且亮度不足。根因是两层2px／4px drop-shadow叠加扩散，仅加阴影未提高核心亮度。
- 只改GoalTimeline的三条CSS规则：状态点／完成进度brightness=1.4，运行进度=1.25；全部改为单层0.75px原色drop-shadow。尺寸、颜色来源、零进度与状态逻辑不变，无新动画。
- 独立内置浏览器1280×720实际查看深色任务列表、详情、步骤及浅色详情：横线与圆点核心更亮，边缘紧凑，原大范围雾光消失；文字和布局沿原样。实际computed filter确认仅一层0.75px，完成状态保留原sage色来源。
- 无新增测试；目标桌面Node v24.22.3下资源、类型、客户端生成和149/149既有检查通过；包内22文件与工作树逐字节核验、解包入口导入另行核对。真实DSH安装后的设备显示观感仍待用户确认；未安装或重启客户端。

## 0.1.161：首条任务悬停不显示与绿色状态辨识

- 用户反馈：首条任务hover不显示（疑似被遮挡），绿色进度条／状态点在灰绿面板上不明显。
- 已复现的根因：createHoverDismisser按pointer事件最内层target跟踪，标题→状态／进度／留白的移动误发pointerout，取消官方Tooltip显示计时或直接关闭；并非已证实的z-index问题。新增定向回归在旧代码失败（2次误关闭），修复后通过。
- 修复：以最近语义控件为锚点，同一行内部移动不清理；跨按钮、滚动、Esc、隐藏／卸载及自有portal清理保持。原文预览收拢换行到240字，全文和来源不变，继续官方portal／视口避让。
- 发光：列表／详情／步骤中的官方状态点按currentColor叠加静态2px／4px柔光；实际完成／执行进度叠加原token同色柔光，零进度不发光。无新增闪烁／动画／计时器，不改其他插件或官方状态枚举。
- 预览证据：独立内置浏览器1280×720，预览接入真实createHoverDismisser（此前为空实现），第一条注入超过600字多行演示原文；提示420×166px、top=87.5px、side=top、z-index=1100，实际可见。标题→状态→进度移动后仍只有1个提示，点击另一任务后提示0个。深色列表／详情和浅色详情已实际截图观察，同色柔光可辨、文字与布局沿用原样。
- 定向hover-dismiss检查6/6通过，包含旧行为回归、跨控件与自有portal清理；目标桌面Node v24.22.3下资源／类型／客户端生成与149/149打包检查通过，0失败、0跳过；最终22个包文件逐字节核对、解包入口导入另行核验。本轮未安装或重启DSH，用户所用真实会话的悬停与设备视觉效果仍待实装确认。

## 0.1.160：任务原文 Tooltip 横向远离条目

- 触发：任务浮窗靠右，hover长原文提示出现在左侧并横跨办公室区域。
- 根因：GoalTimeline没有指定Tooltip方向／对齐／宽度，沿用官方right优先、50vw宽度；右侧放不下时先翻左。
- 修复：显式top优先、end对齐、maxWidth=420、delayMs=250；复用官方placeTooltip视口边界与翻转，不修改宿主组件／全局样式，不改变原文与点击详情。
- 本地内置浏览器1280×720：实际悬停使用官方组件，提示测得420×46px、side=top，与条目右边缘同为1237px，间距8px；截图观察文字换行且提示保留在任务窗内，沿用官方Tooltip样式。
- 真实官方placeTooltip定向检查：普通／顶部空间不足／底部锚点分别top／bottom／top，边界和右对齐全部通过。翻转为函数合同检查，不冒充真实DSH视觉验收。
- 目标桌面Node v24.22.3下资源、类型、客户端生成与148/148检查通过。0.1.160包22个文件，最终逐字节核对及解包入口导入通过；未安装或重启DSH，真实客户端悬停效果仍待用户确认。

## 0.1.159：收起对话条的拆分触发与上方提示

### 改动

- 收起态 Tooltip 优先从状态点上方显示，减少工具条靠近底部时对内容的遮挡；收起态状态点、Agent 名称和下拉按钮 hover 不再铺出矩形背景。
- Agent 选择器改为拆分触发：头像／名称区域直接打开当前 Agent 对话，只有右侧下拉按钮打开成员菜单；下拉按钮扩大到 30px 命中宽度并使用官方 Chevron 图标。
- 点击名称或收起条留白展开当前成员对话；名称点击同时关闭已打开的菜单。菜单选择不会冒泡误展开，成员菜单仍保留官方 Menu 键盘和关闭行为。

### 验证与边界

- `npm run typecheck` 通过；`tests/ui.test.mjs` 28/28 通过，新增断言覆盖名称打开对话与下拉按钮分离。
- 使用目标桌面 Node v24.22.3 后资源、类型、客户端生成及148/148检查通过；最终留白与菜单关闭调整的收起条定向检查1/1通过，最终类型及客户端生成另行核对。首轮误用本机Node v22导致using语法解析失败，未修改宿主语法以迁就旧运行时。
- 独立内置浏览器1280×720预览确认收起条28px高、下拉命中30px宽／图标18px，名称展开与菜单独立打开；沿用现有灰绿材质和相邻场景控件比例。实际hover／focus提示位置及最终留白点击仅源码／组件检查，视觉未验证；真实DSH安装加载、浅深色及触屏命中待用户安装确认。未安装、重启或向真实成员发送消息。
- 最终本地安装包0.1.159含22个文件；解包入口导入及包内文件逐字节核对通过，不含预览资源。

## 0.1.158：原会话所有有效诉求复审

### 发现并修复

- 3D实际错误：光环mesh的data-run-halo、烟雾group的data-failure-smoke／slot被R3F作为多级属性路径读取，抛出undefined.run并使整个办公室降级。改用Three userData。纠正0.1.157仅凭降级画面判断“WebGL不可用”的结论；本轮浏览器实际可运行3D。
- 回复遗漏：原时间窗仅保留一个候选，延迟结果可能消失。保留额外真实回复，复用现有总预算和读取；加入brief短编号、严格关联、搜索、原文与状态。成员直派也保留自己的实际回复。时间／语义候选不冒充最终答案。
- 来源预算：各窗口相加可能过大，新增80000字符整体预算；缩短正文时保留来源身份和明确关系，设置截断标记，原始页面资料不被改写。
- 对话恢复：正文facet.ready失败曾被吞掉，可能持续呈现思考。现在等待正文引用、显式中性错误／重试，失败草稿引用移出缓存，成功引用及草稿保留。未向成员发送、启动或停止工作。
- 调度：去掉会阻止Lead自主建员的歧义；既有授权内合理复用／创建，具体冲突和可承接成员进入动态快照。提示合同已检查，真实模型遵循另计，不声称算法已替代模型调度。
- 状态／性能：多层目录共用只读遍历、外部／循环排除，根执行不重复spinner，切行清旧状态；全员空闲停止两秒全量补读，事件订阅不关。前置直接可见，保留删除／未知、负责人交接和回复具体结束原因；成员异常与卡片状态并列。浅色场景文字可读性补齐。

### 原会话重放

本机只读解压：1799行记录（1798条带seq事件），24条用户输入，46张非删除任务卡，67条根assistant文本回复。当前goals派生后的候选回答＋额外回复来源集合完整覆盖这67条，其中46条为此前未被窗口选中的回复。18张历史卡片仍缺可靠来源；不回填事实。真实重放的整理输入（不含通信）78924字符，追加通信仍受80000总量约束；回答文字共享120000总预算。

### 验证与边界

- 定向检查已覆盖goals／brief／调度／多层运行／对话失败重试／空闲停止补读；真实R3F applyProps验证效果元数据。
- 独立内置浏览器：3D真实恢复、运行／失败切换保持data-spatial=true，地垫光环可见，计时在页面可见时继续；浅深色、任务详情、前置跳转、延迟回复和原文已查看。1280×720、1440×900以及默认窄嵌入区域已观察，页面和任务窗无横向溢出。场景与面板沿用原灰绿／木质语言；新增信息在步骤与回复原位置展示。
- 截图仅为本地演示，不含原会话隐私；正式包不含预览和原始证据。原始记录、重放脚本和详细证据留本机。
- 官方源码SubagentManager.watchLocalSettlement／finishDisposal释放自然结束实例和容量，目录保留供续作；不新增自动关闭。未量测大量角色的实际设备CPU／GPU／内存，不声称零开销。
- 本轮不安装／重启客户端，不修改官方SDK或原日志。DSH安装加载、真实成员流式历史与真实模型调度／概括质量仍未验收。
- 资源检查、TypeScript、客户端生成与整轮148/148检查通过，0失败、0跳过；首次整轮的正文布局用例因新增未挂载Button引入Node侧SDK barrel缺失anser而失败，改为只适配该未使用控件，仍运行真实官方ChatViewport，随后整轮通过。最终包22文件，解包导入与逐字节核对另作最终检查。

## 0.1.157：统一任务、执行与通信阅读

- 触发：用户实装0.1.156后仍看到逐条长输入、横向滚动、无用管理按钮与独立通信面板，无法理解多个需求的进展。
- 根因：brief只读取内部卡片和消息，没有用户需求及补充版本；UI沿用内部任务CRUD结构。现在同一只读整理加入用户来源，输出严格引用的阅读组；统一任务入口按目标组织需求、拆分执行、沟通和回复。
- 行为：首屏短概括、状态、真实步骤进度和当前动作；原文hover预览与详情展开；任务内状态流转／依赖／负责人，点击成员直达对话；去掉编辑、分配、删除、重开、补充任务入口。未关联记录保留；回复结束／卡片完成／用户验收分开。
- 输入预算：最多48条输入×1600字（回复摘录800字），64张卡×300字标题＋700字描述，20条通信×900字；模型单次只读，保留90秒／新通信10秒节流与退避，不新增会话观测或写入。窗口以外输入仍可原始阅读；不承诺模型一次理解全部历史。
- 覆盖：brief.test新增覆盖、唯一性、顺序、明确来源与短编号还原；workstreams.test覆盖实时状态、新指令、摘要失效、未关联；ui.test以统一阅读合同替换用户已撤回的CRUD／独立通信／长输入首屏检查，保留官方状态、facet／草稿、输入法、计时、缩放和加载生命周期检查。
- 独立浏览器预览：内置浏览器，1440×900和900×800桌面，另观察默认556px宽嵌入区域；浅深主题任务列表和详情、长原文展开、状态流转、通信／回复、成员直达对话已观察。页面与阅读窗 scrollWidth-clientWidth=0。沿用原灰绿浮窗、字体和官方状态点，步骤／通信为分隔线列表，无嵌套管理卡与工具条。
- 预览边界：当前内置浏览器WebGL不可用，办公室使用原有降级界面；本轮没有验证3D效果，没有安装／重启DSH或向真实成员发送消息。模型实际概括和归组质量、原会话实装效果尚待用户验证；不将本地演示当官方验收。
- 资源检查、TypeScript、客户端生成及一轮插件检查139/139通过（0失败、0跳过）；包完整性用例真实打包、解包并导入运行入口。22个包文件；最终文件与版本另经逐字节核对。最终边界修改后类型／客户端生成及7项定向检查通过。测试数减少源于用户撤回的CRUD／独立通信UI合同被新阅读合同替换，不代表删除底层来源、投递或权限回归。

## 2026-11-30：0.1.156 用户指令、任务与通信贯通审查修复

本节替代旧版关于 late/最近指令归属、30/10 条数据截断、turn 完成、时间窗“最终回答”的说明。旧检查数字是历史记录，不能证明这些语义正确。

### 已证实根因与修复

| 触发条件 | 根因 | 当前行为与覆盖位置 |
| --- | --- | --- |
| 用户连续输入，后台轮次再建卡 | priorTo 把新卡挂到最近指令，污染状态和结果 | goals.mjs 去掉跨轮时间猜测；多条同轮输入保持未归属；可核对 description 来源 ID 优先；goals 来源/歧义用例 |
| 成员接受直派，后一轮失败 | 反向查找消息后的 turn/start，与官方写入顺序相反 | 按包含该 user/message 的真实轮次配对；缺 start 保持未知；正常结束仅 responded；goals 真实顺序/后轮隔离/同轮补充用例 |
| 用户讨论派发提示文案 | includes 一句模板就删除整条指令 | dispatch-templates 核对开头、JSON task_id/revision/owner 等完整结构；用户引用仍保留 |
| 多任务交错完成后找答案 | 窗口最后回复被当成最终答案 | 正文明确 task_id 的相关回复优先；时间窗仅标位置证据；仅 text 块，预算和中断语义保留；不声称语义最终答案 |
| 用户要找旧任务、回复或前置 | 数据层硬截断，任务与通信互不相连 | 全部根指令和已读直派下发；30 条分页、搜索和次级筛选；目标详情展示关联任务通信，通信页按任务筛选并返回目标；UI 端到端只读用例 |
| 解读未就绪 | 默认通信没有任何记录行 | 保留来源/时间位置，原文仍按需展开；返回解读视图清除原文展开态；两处消息正文 ID 用 useId 区分 |
| 手动分配 | 负责人 running 被误当该卡入队；登记后投递失败信息丢失 | 不从成员运行推断队列；in_progress 明确为卡片状态；登记后 retain/prompt 失败显示“登记已保存、投递未确认”，不回滚、不重试 |
| 收起栏和缩放 | 右侧重复状态点；边带覆盖控件区域 | 左侧唯一官方 StateDot 展开入口；八向边带移到浮窗边界外；结构/拖动检查通过，真实元素命中未实测 |
| 统计/Git 控件移到设置 portal 后关闭 | 只跟踪根 DOM，漏掉通过 aria-controls 关联的 portal | hover-dismiss 按真实控件关系跟踪自有 portal，控件还原并移除菜单后补发 pointerout；不接管其他菜单；含回归用例 |
| continuable 成员轮次运行错误 | 只有宿主 provisioning failed 才进入失败视觉，普通 error 结束会变 inactive | 只从最近 turn/end.reason=error 派生 lastTurnFailed；新 turn/start 清除；不改变成员可续作身份，不把 aborted 当失败；view/member-state/relay 用例 |

来源引用通过现有 Lead 快照加入最近 12 条真实根用户消息 ID 和短原文；复用活 Session.ownEvents，不新增 observeSession、持久事件、路由、定时器或自动派发。模型是否持续正确填写来源仍未实测。

### 检查与包

- 官方桌面 Node v24.22.3；资源检查、TypeScript、客户端生成、182/182 项检查通过。
- 首轮类型检查发现 NodeList 没有启用 DOM.Iterable，改用 Array.from。首轮测试发现旧断言仍以 0 条占位、旧计数和旧完成语义为准，已按实际需求调整；未放行失败。
- 官方 readPluginMeta 需要 ModuleLoader 的 Node 内部解析器；原 npm test 未提供 --expose-internals，导致元信息检查失败。现测试入口显式使用宿主所需参数，仍调用真实 readPluginMeta 校验双语名称；没有改官方 SDK 或降低断言。
- 包完整性守卫会真实 npm pack、递归核对 12 个运行根模块、解包 import context/index；最终包 @gary/dsh-agent-teams 0.1.156，22 文件。
- 全套通过后补充搜索/筛选/加载范围的返回记忆，并清理不再使用的运行态参数；类型/客户端生成及受影响的 2 项定向检查通过。之后同步文档并重打同一未发布本地包，不重复全套检查；最终另核对包内运行文件与工作树字节一致。

### 证据边界与遗留

- 全量用户消息和可见回复已核对，持久任务/工具/内部回报按问题链交叉核查；原始会话、截图和带身份信息的逐项报告仅保留本机，不复制到公共仓库。
- 历史缺失明确来源的卡片保持未归属；不自动回写旧日志、不按语义猜测，也不由 AI 解读填事实。指令列表是原始用户消息清单，不自动将多条纠正合并为一个业务目标。
- 通信关联只证明正文提到任务，不证明消息只服务一个任务、已执行或已完成；成员最近 100 条窗口以外仍可能缺记录。
- 真实客户端历史正文、计时、菜单、缩放命中、浅深色视觉、场景光环/冒烟、实际模型输出及来源填写均未重新实测。未安装、启停、重启、发布或发送消息到原 DSH 对话。

## 2026-11-30：0.1.155 回答预算边界修复与覆盖补齐

### 预算算法对比
- 旧实现（0.1.154）：`overBudget = budget + clipped > 120000`；命中时本条 `text=''`、`budget` 不增加，后续更旧回答仍按同一逻辑尝试 → 较新被整体省略后，更旧小回答仍可能展示。
- 新实现：维护 `answerBudget` 与 `answerBudgetExhausted`。按 newest → oldest：
  1. 单条先 `slice(0, 8000)`；
  2. 若已 exhausted → `text=''`、`truncated=true`；
  3. 否则 `room = 120000 - answerBudget`；若本条长度 > room → `slice(0, room)`、`truncated=true`、`exhausted=true`；
  4. 累加实际收录长度。
  一旦 exhausted，其后所有更旧回答 text=''、truncated=true、保留 textLength；不再回头寻找能放下的小回答。正文不做正则改写。

### 措辞统一
- 区分两种事实：正文被截断 → `goal.answer.truncated`「回答过长，已截断（原 N 字）」；预算整体未展示 → `goal.answer.omitted`「回答超出展示预算，未展示（原 N 字）」（EN 对应）。
- 行内：无 text 且 truncated 时用 omitted；有部分 text 时用 truncated。详情空分支用 omitted，有正文分支的截断提示用 truncated。

### 新增/补齐测试
- `tests/goals.test.mjs` +3：候选 turn 为 openTurn → `running`；17 条合成（最新 14×8000 + 2000 + 8000 + 3000）断言边界条截到 6000、最旧条省略、且不存在「较新省略而更旧展示」；剩余预算 500 时截到 500、其后 100 字省略。
- `tests/ui.test.mjs` +1：aborted/interrupted/forked/max-tokens/blocked 五种结束原因分别显示「已中止/已中断/已切换分支/达到长度上限/被阻断」，且不把内部 kind 原文暴露；既有 UI 用例断言改为新 omitted 文案。
- `tests/package-contents.test.mjs`：HOST_ENTRIES 从 7 个扩到 12 个运行期根模块（index/activation/authorization/bridge/brief/context/dispatch-templates/goals/members/scope-conflict/view/wait），仍保留 files[] 断言与解包真实 import。

### 检查（桌面 Node v24.22.3）
- typecheck、build、node --check 通过；`node --test tests/*.test.mjs` **175/175 通过**；打包守卫通过；打包核对 version=0.1.155。
- 未验证：真实客户端长回答排版与极窄抽屉观感（与 0.1.154 相同边界）。

## 2026-11-30：0.1.154 任务面板按指令展示回答

### Host（goals.mjs）
- 事件来源：根 `assistant/message` 的 `data.message.content[]` 中 `type:'text'` 的 `block.text`；多块 `join('\n')`、`trim()` 非空才入候选。reasoning/tool-call/usage/stream/message.id 全部忽略。
- 归属窗口：根用户指令（`user/message` 且 `source.kind==='user'`）按 seq 排序，窗口 `(seq_i, seq_next)`，最后一条到日志末尾；取窗口内 seq 最大的候选。`subagent-settled`/`runtime-context` 等非 user-source 消息不切开窗口，跨 turn 的最终回复仍归属原指令。
- 状态：候选 turn 已 completed → `replied`；候选 turn 为当前 openTurn → `running`；turn 结束原因非 completed → `incomplete` 并下推原 `turnEndKind`；无候选且该指令 turn open → `waiting`；无候选且窗口内出现 `compaction/start|end` → `unavailable`；否则 `none`。字段 `text/textLength/truncated/seq/at/turn/turnEndKind`。
- 上限：单条 8,000、总计 120,000；按最新指令优先，较旧回答先截断（text 前 8,000 字）再整体省略（text=''），`truncated=true` 且保留 `textLength`；正文不做正则改写。
- 直派指令不写 `answer`；归属/任务/完成/30 条上限不变；派生只读 events/tasks；未新增 observeSession/路由/存储/定时器。

### 客户端（ui/types.ts、GoalTimeline.tsx、locales）
- 类型新增 `TeamGoalAnswerView`（status + 可选文本/时间/turn/结束原因），`TeamGoalView.answer?`。
- 行内 `[data-goal-answer]`：`extractMarkdownPlainText` → 折叠空白 → 截 160 字 + 省略号，前缀「回答：」；无文本按状态显示等待回复/暂无回答/历史已压缩/过长截断。
- 详情 `[data-goal-answer-detail]`：指令原文之后、完成汇总之前；`MarkdownText` + 现有 markdownLabels 渲染完整回答；空/省略显示「回答过长，未展示（原 N 字）」；`[data-goal-answer-meta]` 给回答时间与中性状态（`goal.answer.end.*` 映射 error/aborted/interrupted/forked/max-tokens/blocked，未知/缺省「状态未记录」）；随后才是完成汇总、进度条与任务清单。
- 详情聚焦 h3、Esc/返回/滚动恢复沿用原实现；预览纯文本、无写操作；搜索扩展不在本卡。

### 检查（桌面 Node v24.22.3）
- `tests/goals.test.mjs` +7：窗口取 seq 最大且非 user 消息不切窗；忽略 reasoning/tool-call/空块与多块换行；跨 turn settled 后归属；waiting/none/unavailable；8 种结束原因 incomplete 保留原 kind；单条 8000 与总预算 120000（最旧省略、最新优先）；直派无 answer 且输入不被修改。
- `tests/ui.test.mjs` +1：预览前缀/去 Markdown/160 截断；等待/暂无/超长省略；详情 Markdown、时间与状态、顺序（回答→完成汇总→进度→任务）、聚焦 h3、中断 `error` 映射「运行出错」、`writes=[]`。
- typecheck、build、node --check 通过；`node --test tests/*.test.mjs` **171/171 通过**；打包守卫通过；打包核对 version=0.1.154。
- 未验证：真实客户端长回答 Markdown 排版、代码块横向滚动、极窄抽屉下预览截断观感；未在真实模型会话中抽样长回答。

## 2026-11-30：0.1.153 修复打包漏文件 + tarball 导入完整性守卫

### 事实（task-39 复验）
- `package.json files[]` 未列 `scope-conflict.mjs`，但 `context.mjs` 静态 import 它；0.1.151/0.1.152 tgz 解包后 `import('./context.mjs')` 报 `ERR_MODULE_NOT_FOUND`，Cordis 加载失败。
- 根因：全部测试只读工作树，打包清单从未进入测试断言；`npm pack` 输出也未人工核对文件列表。

### 修复
- `package.json files[]` 加入 `scope-conflict.mjs`（版本 0.1.153）。
- 根 `.mjs` 与 files[] 对比：`activation/authorization/bridge/brief/context/dispatch-templates/goals/index/members/scope-conflict/view/wait` 均已列出；`build.mjs`（构建脚本）、`client-actions.mjs`（已打进 client.js）为明确非运行期文件，不随包分发。
- 新增 `tests/package-contents.test.mjs`：
  1. `npm pack --json --ignore-scripts --pack-destination <tmp>` 取真实 tarball；
  2. 断言所有运行期根 `.mjs`（除上述两个非运行期文件）都在清单；
  3. 从 index/context/bridge/view/goals/brief/dispatch-templates 递归解析相对 `./*.mjs` import，断言闭包全部在包内（间接依赖也覆盖）；
  4. `tar -xzf` 解到临时目录，链接仓库 hoist 依赖，用当前桌面 Node 真实 `import('./context.mjs')` 与 `import('./index.mjs')`；失败即测试失败。全程不写仓库（临时目录 finally 清理）。

### 检查（桌面 Node v24.22.3）
- typecheck、build、node --check 通过；`node --test tests/*.test.mjs` **163/163 通过**（原 162 + 守卫 1）。
- 0.1.153 打包后解包核对：含 `scope-conflict.mjs`、版本 0.1.153、22 个包内文件、真实 import 成功。
- 0.1.151/0.1.152 的 tgz 仍保留在 `dist/` 仅作历史证据，**均不可用，勿安装**。
- 未验证：用户实际安装后 Cordis 加载（本机未安装/重启客户端）；守卫依赖 npm 与 tar 在本机可用（当前均可用）。

## 2026-11-30：0.1.152 已完成任务可发现

> ⚠️ 该版安装包漏打 `scope-conflict.mjs`，不可用；请使用 0.1.153。

### 事实来源（task-37）
- 默认首屏 GoalTimeline 原只渲染指令文本/计数/进度（`ui/GoalTimeline.tsx`）；任务卡只在指令详情或「全部任务」入口；TaskPlanning 默认 `all`，completed 常驻，不是筛选丢失。
- 「全部任务」按钮原无计数；抽屉页签计数含已完成但首屏看不到卡。

### 实现
- `ui/TeamAction.tsx`：非管理态按钮文案改 `goal.allTasksWithCount`，计数直接取 `view.tasks`：`count = 非 deleted`、`completed = status==='completed'`。点击行为不变。
- `ui/GoalTimeline.tsx`：每条指令行原文下新增 `[data-goal-tasks]`，渲染 `goal.tasks.slice(0,2)`；每个标题 `[data-goal-task]` 是 button，`title = subject · statusText`，点击 `stopPropagation` 后复用 `onTask(id)` 打开任务详情；多于 2 条显示 `[data-goal-task-more]`「+N」（title 列出剩余标题与状态，点击打开该指令详情）。不新增写操作。
- 文案：`goal.allTasksWithCount`、`goal.moreTasks`（中英）；样式 `.rowTasks/.taskTag/.taskMore` 仅局部，`max-width:100%` + ellipsis，窄宽度不破版。
- 未改 goals/view/bridge/归属/默认视图/30 条上限；未改官方 TodoPanel。
- 搜索扩展（匹配指令或任务标题）未做：现有抽屉搜索与目标列表焦点/滚动恢复绑定，扩大匹配会改变列表语义，按任务允许的范围暂缓。

### 检查（桌面 Node v24.22.3）
- 新增 UI 用例：`全部任务 3（含已完成 1）` 计数正确；首屏行内 2 个任务标签 + `+1`；已完成标题与 title 状态；点击标签一次进入详情（`返回任务列表`、真实描述）；全程 `writes=[]`。
- 既有断言按新设计更新：目标行由「不出现任务标题」改为「出现真实 subject、但不出现描述等协议细节」。
- 既有覆盖继续通过：TaskPlanning 已完成卡常驻、未归属分组渲染、30 条指令与省略计数、指令详情子任务标题、滚动恢复。
- typecheck、build、node --check 通过；`node --test tests/*.test.mjs` **162/162 通过**；打包核对 version=0.1.152。
- 未验证：真实抽屉窄宽度/长标题截断与悬浮 title、键盘 Tab 顺序、reduced-motion 下无额外动效（本次无动画）。

## 2026-11-30：0.1.151 并行调度辅助

> ⚠️ 该版安装包漏打 `scope-conflict.mjs`，不可用；请使用 0.1.153。

### P0 事实来源与实现
- 官方写域重叠语义：`node_modules/@deepseek-ai/dsh-agent-team/src/task-view.ts:11-14` —— 规范化路径相等，或一个以 `${另一个}/` 开头（按路径段）。
- `scope-conflict.mjs`：`scopesOverlap` 与上述一致；`tasksConflict` 对任一方空写域返回冲突（无法证明互不重叠）；`writeConflictPairs` 只对 pending/in_progress 两两比较；`dispatchSummary` 输出 `{ready, scope_conflicts, running_members, idle_members}`。
- `context.mjs:117-127`：仅 `membership.role === 'lead'` 时写 `snapshot.dispatch`，超 `CONTEXT_LIMIT` 删除；其他角色无该字段。不新增路由/observeSession/工具调用。
- `index.mjs` Lead 段落新增 6 条可执行准则（就绪、写域串行、成员队列、复用空闲、显式排队、advisory 非锁）；未改官方 TEAM_POLICY。

### P1 实现
- `ui/parallel-groups.ts`：`parallelPlan(view, running)` 用并查集把写域冲突任务连成串行组，输出 `groups/conflicts/ready/reasons/conflictsByTask`；原因优先级 `blocked > scopeConflict > memberRunning > available`；`taskReady` 与官方一致（pending 且所有 blockedBy 已完成）；`batchable` 只取 ready。
- `ui/TaskPlanning.tsx`：头部 `data-parallel-summary`；卡片 `data-parallel-reason="scopeConflict"` 提示重叠任务或未声明写域；ready 卡片原生 checkbox（aria-label）；批量栏选择目标成员、显示「将排队」、按视图顺序 `await onAssign`，失败即停并保留选择；成功后清空。`onAssign` 契约改为 `Promise<boolean>`，`assignTask` 返回真实成功/失败，不改服务器语义。
- 文案中英 `plan.parallelSummary/scopeConflict/scopeUnknown/selectTask/selectedCount/batchTarget/assignSelected/batchAssigning/batchQueue/clearSelection`。

### P2 自动建员：设计（不实现，默认关闭）
- 插件不调用官方 subagent 创建，也不发创建请求。用户显式点「为这些任务创建成员」时，插件只向 Lead 发送一条消息（含任务清单/写域/建议角色），由 Lead 模型在用户授权下调用官方 `subagent`。
- 若未来提供 Host 直建，必须同时满足：用户显式授权且默认关闭；检查并发上限（8）与委派深度；创建后失败/取消要 dispose，不留下半成品；不代替用户确认。
- 风险：成员成本、越权创建、任务重复；因此不作为默认能力。

### 检查（桌面 Node v24.22.3）
- 新增 `tests/parallel-groups.test.mjs` 4 项：官方重叠等价（含 `plugins/agent-teams` 与 `plugins/agent-teams-extra` 不重叠、无写域保守冲突）；分组与组间并行；原因优先级与 ready/批量过滤；dispatch 摘要与 Lead-only 源码约束。
- `tests/ui.test.mjs` 新增 2 项：摘要/仅 ready 多选/批量顺序成功且无自动副作用；首条失败即停、单一中性错误、无内部码、保留选择。测试辅助修正 `queueBoard` fetch 签名（原缺 `options`，assign 分支会抛错）。
- typecheck、build、node --check 通过；`node --test tests/*.test.mjs` **161/161 通过**；打包核对 version=0.1.151。
- 未验证：真实任务板窄宽度/键盘多选与菜单操作、真实 Lead 是否按新准则改变并行行为（提示词遵循需实机）、Host 快照 dispatch 的真实预算挤占情况。

## 2026-11-30：0.1.150 办公室地垫光环 + 失败冒烟（保留桌沿亮条）

### 触发条件与状态来源
- 地垫光环：`showRunHalo(actor.state) === (state === 'running')`，来自既有 `memberVisualState` 汇总的 `AgentVisualState`；空闲/等待/完成/失败均不显示。
- 失败冒烟：`failureSmokeMode(state, animated)` 仅在 `state === 'failed'` 返回 `animated`（正常动效）或 `static`（减少动态效果）；其他状态 `hidden`。不从任务卡/摘要/回复/停止推导。

### 实现
- 新增 `ui/office-effects.ts`：`showRunHalo`、`failureSmokeMode`、`sampleFailureSmoke(ageMs, animated)`（确定性粒子采样）、`sampleHaloPulse`、`SMOKE_PARTICLES=5`、`SMOKE_DURATION_MS=3200`。
- 新增 `ui/AgentSymbol.tsx` `agentColor(role, tone)`：从既有身份色板取真实颜色，光环复用同一套身份色（不新造状态色）。
- `ui/OfficeScene.tsx`：
  - 共享资产增加 `RingGeometry(.55,.7,40)` 与 `IcosahedronGeometry(1,0)`，`art.dispose()` 一并释放。
  - `MatHalo`：位置 `[0,.04,.95]`（现有工位地板块 `[0,.015,.4] size 2.85×.035×2.55` 内），主控 scale 1.25；每实例一个 `MeshBasicMaterial` 并在卸载 dispose；运行中 `sampleHaloPulse` 呼吸（opacity .34–.64，scale ±2%），`animated=false` 时静态。
  - `FailureSmoke`：挂在电脑上方 `[-.27,1.95,-.31]`，5 个共享几何烟团；`sampleFailureSmoke` 控制位置/缩放/透明度，3.2s 后仅 1 缕余烟（opacity .1）；`animated=false` 静态灰烟；挂载时 invalidate，动效期间自我 invalidate，状态恢复即卸载并释放材质。
  - 桌沿亮条 `WorkstationLights` 未改动，仍只在 `actor.state === 'running'` 时渲染，`deskLight` 动画保留。
  - 复用 `frameloop`：运行中本来就是 `always`；失败冒烟仅在 3.2s 内按需 invalidate，无新增 setInterval/永久循环。
- 不改官方组件、不扩全局 CSS、不写任务/消息/声音。

### 检查（桌面 Node v24.22.3）
- 新增 `tests/office-effects.test.mjs` 4 项：光环仅 running；冒烟仅 failed、恢复即 hidden、reduced-motion 静态；渐隐/余烟（时长 2–4s、余烟 ≤.12、常驻 1 缕）；实现约束（桌沿亮条仍在、纯函数挂载、共享几何 dispose、实例材质 dispose、无 setInterval/fetch/updateTask/sendMessage/storage）。
- typecheck 通过；build + node --check 通过；`node --test tests/*.test.mjs` **155/155 通过**；打包核对 version=0.1.150。
- 未验证：真实 WebGL 中光环贴合度/呼吸观感、冒烟尺寸与是否遮挡名牌、reduced-motion 实机效果；jsdom 无 3D，测试覆盖纯函数与源码约束，非像素级验收。

## 2026-11-30：0.1.149 修复 3D 计时牌空闲不显示上一轮总用时（假绿）

### 根因（复验证据）
- `ui/OfficeScene.tsx:404` 计算 `finished` 但 `:425` 绘制只用 `runState`；真实 WebGL 走 `WallRunClock`（`:732`），空闲只显示「团队待命」。
- `RunClockFallback` 分支正确，但只有 `!supported || failed` 才走；`tests/ui.test.mjs` 只覆盖 fallback → 假绿。

### 修法
- 新增 `ui/run-clock.ts`：
  - `formatClockLines({ running, elapsedMs, lastDurationMs, state }) → { main, sub }`：
    忙碌有起点 `{ main: HH:MM:SS }`；忙碌无起点 `{ main: 占位 }`（无 sub，绝不「团队待命」）；空闲且 `lastDurationMs > 0` `{ main: HH:MM:SS, sub: state }`；空闲无可信时长 `{ main: 占位, sub: state }`（不伪造 00:00:00）。
  - `paintRunClock(context, lines, label, running)`：真正绘制 3D 纹理（setTransform(4,0,0,4,0,0)、512×192 逻辑坐标、主行统一等宽 80px、sub 28px）。
  - `RUN_CLOCK_TEXTURE = { width: 2048, height: 768 }`、`RUN_CLOCK_PLACEHOLDER`。
- `ui/OfficeTime.tsx`：`useRunTime` 改为返回毫秒（仍在 1 秒边界唤醒），格式化统一走 `formatClockLines`。
- `ui/OfficeScene.tsx`：`WallRunClock` 使用 `formatClockLines` + `paintRunClock`，canvas 尺寸取常量；`RunClockFallback` 使用同一 `{main, sub}`，`data-office-run-state` 按 running/finished/idle。
- 未动侧栏 badge、其他功能、帧循环；无新增定时器。

### 测试（不再假绿）
- 新增 `tests/run-clock.test.mjs`：
  1. 纯函数四组合（忙碌有/无起点、空闲有/无时长、0 时长不算可信）；
  2. **3D 路径**：用 spy 2D 上下文调用 `paintRunClock`，断言 idle 绘制 `00:02:05` + `团队待命`、running 绘制计时且不含 `团队待命`、idle 无时长绘制占位 + `团队待命`，同时断言 `setTransform(4,0,0,4,0,0)` 与 2048×768 常量。
- 更新 `tests/ui.test.mjs` fallback 用例：空闲无时长占位 + 团队待命；等待审批占位 + 等待你处理，不伪造数字。
- typecheck 通过；build + node --check 通过；`node --test tests/*.test.mjs` **151/151 通过**；打包核对 version=0.1.149。
- 未验证：真实 WebGL 纹理观感与斜视角清晰度（需安装确认）。

## 2026-11-30：0.1.148 侧栏会话行团队运行指示

### 排查结论（DSH 0.2.3-alpha.2，`cordis_inspect` client Slots 实测）
- **存在官方列表项扩展点**：`sidebar.session.row.trailing`（list、root scope）——「Non-interactive icons after the row's time label, before its pin marker」；ownerProps 只有 `{ sessionId }`，catalog 明确「Occupants address their own data by Session id; they must not bind or retain the Session」；行 hover/聚焦/菜单打开时官方隐藏该区，无 hover 设备保留。standardProps 含 `useSessions`/`useSessionStatus` 等，但不允许改写。
- 另有两个相邻但不选的位：`sidebar.session.row.leading`（16px 状态点位，官方状态点占用，替换会 shadow shipped UI）、`sidebar.session.row.hover`（hover 卡，非行内常显）。
- 数据判定：官方 client 侧已持有 `sessions.list` 快照（既有 `client-actions.mjs:44-60` `subscribeView` 同源读取 `projectionsBySession[root].values.subagentCatalog` 与 `byId[id].running`），无需新路由/observeSession/存储；成员失败/完成/外部（mode='external'）running=false，不显示；根会话自身运行由官方行状态负责，本指示只补成员执行。

### 实现
- 新增 `ui/session-row-status.ts` `runningMemberCount(snapshot, rootId)`：遍历子 Agent 目录，排除 external，只数 `byId[id].running === true`。
- 新增 `ui/SessionRowRunBadge.tsx`：经 `ctx.slots.inject('sidebar.session.row.trailing', ...)` 注册（id `gary-agent-teams-team-running`，order 10，locale NS）；`rootSessionId` 解析后仅在根会话行渲染，子成员会话行不叠加；订阅 `ctx.sessions.list`，`runningMemberCount===0` 返回 null；`role="img"` + `aria-label="团队有 N 个成员正在执行"`，圆环 `aria-hidden`。
- 新增 `ui/SessionRowRunBadge.module.css`：12px 行内格、`currentColor` 圆环、`prefers-reduced-motion` 取消旋转；无 `:global`。
- 不修改官方组件/列表 DOM，不用 MutationObserver/全局 CSS，不写 `sessionStatus`，不 retain Session。

### 检查（桌面 Node v24.22.3）
- 新增 `tests/session-row.test.mjs` 3 项：运行计数（空闲/失败/完成 0、running 计数、external 排除、按 root 隔离）；组件渲染（空闲无、成员 running 出现、aria-label 含数量、装饰 aria-hidden、不可聚焦、不拦截点击、全员空闲立即移除、子会话行不叠加）；实现边界（注册官方 slot、无 MutationObserver/document.body/retain、无全局 CSS、无 fixed 覆盖）。
- typecheck 通过；build + node --check 通过；`node --test tests/*.test.mjs` **149/149 通过**；打包核对 version=0.1.148。
- 未验证：真实 DSH 侧栏的视觉尺寸与 hover/键盘下官方隐藏时序、虚拟列表下每行挂载/卸载、冷会话（未 retain）是否总有 `subagentCatalog` 投影；如果快照缺失则不显示（宁缺不假报）。

## 2026-11-30：0.1.147「本轮用时」团队忙碌区间

### 现状核查（0.1.146，改前）
- `view.mjs:52-69` `executionStart()`：`running = members.filter(status==='running')`；任一 running 成员缺可信起点立即 `return undefined`；否则取所有起点的 **min**。根用「最后一个未闭合 turn/start」，成员用 `subagentTiming.active.since`。
- `ui/TeamOffice.tsx:126`：`runStartedAt={running ? view.executionStartedAt : undefined} running={running > 0}`；`running` 来自成员视觉状态（含主控）。
- `ui/OfficeScene.tsx:401/438`（WallRunClock / RunClockFallback）：running 且无起点时显示 `– –:– –:– –` 占位；非 running 时只显示 `runState`（「团队待命」），没有上一轮时长。
- 结论：三条怀疑均成立——①任一 running 缺起点时整体不显示数字（有人跑却不显示）；②最早成员结束后 min 跳变，计时看似重置；③全员停下后只有「团队待命」，没有上一轮总用时。

### 改法
- `view.mjs` 新增 `turnIntervals()` / `ownEvents()` / `mergeBusyPeriods()`，由根事件（`inspection.events` 自身部分）与各成员 follow 快照（`ownFrom` 之后的 `turn/start|turn/end`）取并集；成员 running 且 `subagentTiming.active.since` 可用时补一条未闭合区间（覆盖起点落在 100 条窗口外的长轮次）。
- 输出：`teamBusySince`（当前忙碌区间起点，仅 busyNow）、`lastBusyDurationMs`（最近一段已完成区间 end−start，仅全员空闲）、`busyNow`（members 中是否有人 running）；`executionStartedAt` 保留为 `teamBusySince` 的兼容别名。
- `ui/TeamOffice.tsx`：`busy = running > 0 || (busyNow && waiting===0)`（等待审批/输入不算执行，保留「等待你处理」）；忙碌传 `teamBusySince`，空闲传 `lastBusyDurationMs`。
- `ui/OfficeScene.tsx`：WallRunClock 与 RunClockFallback 在空闲且有可信时长时显示 `HH:MM:SS` + 小字「团队待命」；无起点仍占位；纹理/1 秒对齐不变。
- 边界：不跨刷新记忆上一轮；若某段忙碌区间的起点或终点落在拉取窗口外（成员 100 条消息窗口，且无 `subagentTiming` 可核对），该段不参与「上一轮总用时」，宁可占位；根会话自身事件按 `inspection.events` 全量（继承前缀已切掉）。

### 检查（桌面 Node v24.22.3）
- `tests/relay.test.mjs` 重写计时用例 7 项：仅主控、仅子成员（长轮次 since）、两成员重叠（最早结束不重置）、并行取最早、全员空闲上一轮总用时、无事件时 busyNow=true 但起点/时长留空、不再读 turnBoundary。
- `tests/ui.test.mjs` 更新计时牌用例：忙碌连续计时、等待审批显示「等待你处理」、空闲显示 `00:02:05` + 「团队待命」、有执行但无起点占位且不显示「团队待命」。
- typecheck 通过；build + node --check 通过；`node --test tests/*.test.mjs` **146/146 通过**；打包核对 version=0.1.147。
- 未验证：真实 DSH 的 3D 纹理与无 WebGL 计时牌视觉、真实并行轮次的区间合并时序（单测用构造事件）；成员长轮次的 end 若落在窗口外，上一轮时长会占位（已登记边界）。

## 2026-11-30：0.1.146 状态色文字收敛 + 四态优先级 + 队列措辞

### E13 状态色文字收敛（逐选择器，改后实测）
背景口径同 0.1.144：浅色面板渐变最浅端 `#bfcaaa` / surface `#d4dcc3`；深色渐变最深端 `#59674a` / surface `#3b4833`。

| 选择器 | 原文字色 | 现文字色 | 浅色实测 | 深色实测 |
| --- | --- | --- | --- | --- |
| `FieldJournal.module.css` `.entry > header strong` | `--team-sage` | `--team-secondary` + sage 圆点 | 4.87 / 5.89 | 4.82 / 7.73 |
| 同上 `.entry[data-status='pending'] > header strong` | `--team-warning` | `--team-secondary` + warning 圆点 | 4.87 / 5.89 | 4.82 / 7.73 |
| 同上 `.reading [data-kind='blocker'] dd` | `--team-warning` | `--team-secondary` | 4.87 / 5.89 | 4.82 / 7.73 |
| 同上 `.dependency` | `--team-warning` | `--team-secondary` + warning 圆点 | 4.87 / 5.89 | 4.82 / 7.73 |
| `MemberInspector.module.css` `.task > p` | `--team-warning` | `--team-secondary` + warning 圆点 | 4.87 / 5.89 | 4.82 / 7.73 |
| `TeamAction.module.css` `.taskStatusBadge[data-status='in_progress'→completed']` | business/success | `--team-secondary` + 状态色圆点 | 4.87 / 5.89 | 4.82 / 7.73 |
| 同上 `.delivered, .queued` | success/warn + 10% 色底 | `--team-ink` + 状态色圆点（底色改透明） | 7.59 / 9.19 | 4.96 / 7.96 |

说明：`delivered/queued` 原 10% 状态色底会把文字对比度再压低（浅 4.40/4.37、深渐变端 4.24/4.22），因此改为透明底 + 状态色圆点，文字用 ink 达标。同文件其余状态色用法：error 文字（删除确认/错误提示）属错误语义不在本卡；`.warning` 用官方 `--dsw-alias-state-warn-label`（文本语义 token）保留；trigger 图标/`--task-state-color` 圆点/边框不在文字范围。

### 四态优先级
`ui/queue-state.ts` 判定顺序改为 `completed → executing → waitingPrereq → queued/assigned/unassigned`。执行中的卡不被后加前置改写；`ui/TaskPlanning.tsx` 的前置清单改为独立于状态的 `blockedNow`，执行中仍显示 `[data-prerequisites]` 并加「执行中；以下前置仍未完成」；分配预检（`waitsForPrerequisites`）不变，仍拦截且不发请求。

### 队列措辞
`plan.queueAhead` 改为「本面板已提交 {count} 条，将排队」（EN "Queued behind {count} submitted here"），数字来源仍是 `queuedCount(submitted, view, owner)`；`queueHint` 无可核对数量时仍返回 `plan.queueBehind`（「将排队」）。

### 检查（桌面 Node v24.22.3）
- UI +2：执行中 + 未完成前置（显示执行中、保留阻塞清单、不可再派发、零请求）；队列提示不含「前面/第 N 位」。
- 纯函数 +2：`assignmentState` 执行态优先；`zh['plan.queueAhead']` 含「本面板已提交」且不含「前面」。
- typecheck 通过；build + node --check 通过；`node --test tests/*.test.mjs` **146/146 通过**；打包核对 version=0.1.146。
- 未验证：真实浅/深色下圆点与文字的视觉平衡、hover 态；未做整体色板重构，其余自造色偏差仍登记为待专项收敛。

## 2026-11-30：0.1.145 等待前置可见可跳转

- 数据来源：只用 `view.tasks` 与任务卡 `blockedBy`，不新增接口/存储；新增纯函数 `ui/prerequisites.ts`：
  - `prerequisites()`：按 ID 解析，命中返回真实 subject/status/ownerName；`status==='deleted'` 记 deleted（保留标题、不可打开）；解析不到记 unknown（无标题、不可打开）。
  - `openPrerequisites()`：卡片/等待说明只取非 completed（未完成）的前置。
  - `waitsForPrerequisites()`：deleted/unknown 也算阻塞（它们永远到不了 completed），防止查不到任务卡时把等待原因隐藏。
- 判定修正：`ui/queue-state.ts` 的 `assignmentState()` 改用 `waitsForPrerequisites`；删除不再使用的 `unmetPrerequisites`。`ui/TeamAction.tsx` 的分配预检也改用同一判定，解析不到前置时同样只给 `task.error.blocked` 中性提示、不发请求。
- 卡片（`ui/TaskPlanning.tsx`）：等待状态改「等待前置任务（N 项未完成）」；下方 `[data-prerequisites]` 逐条列真实前置，最多 3 条 + 「还有 N 条未显示」；标题按钮带 `title` 与 `aria-label="查看任务：<subject>"`，点击 `onOpen` 打开详情；已删除/未知前置不可点。
- 详情（`ui/TeamAction.tsx`）：`[data-task-prerequisites]` 列出全部直接前置（含已完成，真实状态+负责人），可打开；附「只列直接前置任务…不展开多级依赖」说明；打开详情时聚焦 `h3[tabindex=-1]`，键盘用户不掉回 body。
- 文案：`plan.waitingPrereq` 带 count；新增 `plan.prereqDeleted/prereqUnknown/prereqMissing/prereqMore/task.blockedByNote` 中英。
- 未改动：四态其他分支、0.1.141 alert 关闭/Esc/8 秒、0.1.143 hover 清理；不做自动开工/改派/解除依赖。

### 检查（桌面 Node v24.22.3）
- 新增 `tests/ui.test.mjs` 3 项：单条前置（标题/状态/负责人/跳转/焦点/无写操作）、多条与已完成前置（3 条 + 剩余提示、已完成不占位）、已删除/解析不到（等待原因不隐藏、如实标注、预检中性提示、详情清单与说明）。
- `tests/queue-state.test.mjs` +1：前置解析纯函数（已完成不算等待、deleted/unknown 仍阻塞且不编造标题、详情保留已完成状态）。
- typecheck 通过；`node build.mjs` + `node --check client.js/index.mjs` 通过；`node --test tests/*.test.mjs` **143/143 通过**。
- 未验证：真实窄浮窗下标题省略号与 hover 看全、触屏点击、读屏对「前置不可见」的实际播报。

## 2026-11-30：0.1.144 目标面板可访问性/对比度/减负（M1–M8、L1–L8）

### 对比度实测（WCAG 2.x，文字/背景）

浅色：面板渐变最浅端 `#bfcaaa`、surface `#d4dcc3`、base `#e3e3d4`、raised `#d9dcc8`。
- `--team-secondary` `#47513f`：渐变端 **4.87**、surface **5.89**、base **6.44**、raised **5.97**（原 `#53604b`：3.90 / 4.72）。
- `--team-muted` `#4a5442`：渐变端 **4.64**、surface **5.62**、base **6.14**、raised **5.69**（原 `#64705a`：3.98 / 3.70）。
- 徽标文字改 `--team-ink`：`#293426` 对 raised **9.31**。

深色：面板渐变最深端 `#59674a`、surface `#3b4833`、base `#303c2b`、raised `#4b5a40`。
- `--team-secondary` `#e2e8d2`：渐变端 **4.82**、surface **7.73**、raised **5.89**（原 `#c6ccb5`：3.67 / 5.88）。
- `--team-muted` `#dde3cf`：渐变端 **4.61**、surface **7.39**、raised **5.63**（原 `#a8b096`：3.04 / 4.31）。
- 徽标文字改 `--team-ink`：`#ece9d6` 对 raised **6.06**。

M3 状态色：`.live`、`[data-confidence='tool'|'late'|'window']`、`.blocked` 的文字改 `--team-secondary`/`--team-ink`；sage/warning 只保留圆点与进度段（sage 文字原 4.15、warning 原 4.16，不达 AA）。

### 逐项
- M1 修：`ui/TeamOffice.tsx` 顶部完成按钮删除 `aria-label`，可见「指令完成 X / Y」即读屏名称（原 `office.completionLabel` 键随之删除）。
- M2 修：`ui/WorkbenchShell.module.css` 四个 token 见上表；在面板渐变两端均 ≥4.5。
- M3 修：`ui/GoalTimeline.module.css` 状态文字回落后仅圆点/分段带色。
- M4 部分修：`TeamOffice.module.css` `.summary/.taskCount`：`#aad897` → `var(--team-sage)`，`#ede2ba`/`#ede2ba40` → `var(--team-wood)`；**已知偏差**：场景 HUD 其余暖色/绿系（`.sceneLabels` 的 `#c7dda9/#f0d394/#f0baa0`、`.progress`、`.runFallback`、`.crewList` 等）与浅色下 sage 圆点在深色舞台上的低对比（2.43，装饰性）未收敛，待专项色板重构。
- M5 修：详情子任务合并为「已完成 · 14:20」；完成状态缺失显示「未记录完成状态」；未完成只保留状态，不再追加「尚未完成」同义句。
- M6 修：`ui/TeamAction.tsx` Esc 优先从目标详情返回列表（`goalUi.current.goalFocus` 恢复来源行焦点），否则清任务/活动选择；无选择时也注册监听（原提前 return 导致详情内 Esc 无效）。
- M7 修：`GoalTimeline.module.css` `.progressEmpty` 改 `height:auto;min-height:6px;line-height:1.4`，文案不再溢出 6px 盒。
- M8 修：`.rowTop` 加 `flex-wrap`，`.badge` 加 `max-width:100%/overflow:hidden/ellipsis/nowrap`，`rowState` 保持 `flex:none`。
- L1 修：场景物件 `aria-label` 只保留「任务板/通讯台」，计数移入 `aria-describedby` 的 `office-object-count-*`，仅在 hover/聚焦显示；页签与筛选/列计数保留。
- L2 修：`Counts` 与详情 `finalCountsBlocked` 改为「待处理（含/其中受阻 N）」，无受阻时保持原口径；不再出现两套受阻数字。
- L3 修：`aria-valuenow = done/total`（混合夹具 1/4 = 25），进行中只在 `aria-valuetext`。
- L4 修：时间线空态与详情空轮次说明统一 `role="status"`。
- L5 修：unknown 显示「未记录完成状态」（列表与详情一致），不写「尚未完成」。
- L6 修：`ui/ConversationDock.tsx` 最近任务行先 `taskReading(...).title`，读不到再回落 `latest.subject`。
- L7 修：顶部 6 条说明合并为 `<details data-goal-notes><summary>统计口径</summary>`，默认收起。
- L8 修：删除 `.detailBar time`、行级 `data-current` 及其 CSS；同步删除失效文案键 `goal.taskUnfinished`/`goal.blockedCount`/`goal.taskCompleted`/`office.completionLabel`。

### 检查（桌面 Node v24.22.3）
- typecheck 通过；`node build.mjs` + `node --check client.js/index.mjs` 通过；`node --test tests/*.test.mjs` **139/139 通过**（更新 L3 期望 25、L5 unknown 文案、运行中详情文案与按钮可访问名；新增「Esc 返回 + 受阻口径 + 完成状态合并 + 统计口径展开」用例）。
- 未验证：真实浅/深色视觉效果、窄浮窗实际折行与截断、`:focus-visible` 下物件计数的读屏播报；M4 已知偏差仍需专项色板收敛。

## 2026-11-30：0.1.143 hover 提示不消失与叠加

- 提示来源：截图中的文案来自官方 `@deepseek-ai/dsh-client-ui-primitives` 的 `Tooltip`（`portal` 渲染到 `document.body`，`role="tooltip"`），不是插件自建。工作台自身的 Tooltip 也都来自同一组件。
- 根因（文件:行号）：官方 `Tooltip` 只在锚点 `onPointerLeave`／`onBlur`／click 时 `withdraw()`（primitive 实现 `Tooltip` 函数内）。本工作台在切视图/收起对话/换会话时隐藏或重排官方子树（如 `ui/TeamAction.module.css:1135` 的 `visibility:hidden`、面板 `hidden`、dock 收起），锚点变不可见后浏览器不再派发 `pointerleave`；气泡是 portal 独立节点，锚点不卸载就不会被移除，于是留在场景上，多次悬停后叠加。
- 修复：新增 `ui/hover-dismiss.ts` 的 `createHoverDismisser(root)`：在根容器内跟踪最后悬停元素；`close()` 向它补发一次 `pointerout`（`relatedTarget=documentElement`），React 据此触发官方 Tooltip 的 `onPointerLeave`。触发点：`client-entry` 的工作台容器挂载时创建，面板 `visible=false` 与卸载时关闭；`ui/TeamAction.tsx` 在切视图（mode/managing）、收起对话、换会话时关闭；根容器捕获 `scroll`、`pointerdown`、`pointerover` 快速换目标、文档 Esc、窗口 blur、`visibilitychange=hidden` 时关闭；`dispose()` 先关闭再解绑。
- 约束核对：没有全局 `pointer-events:none`、没有隐藏/改写官方 Tooltip 挂载点、没有改官方组件；只补发浏览器事件并清理自己的监听。键盘焦点顺序、`aria-describedby` 语义不变。
- 同类检查：菜单 portal 的主题类只在 `ui/workbench-materials.ts` 的 `observer` 清理函数里移除（`menu.classList.remove(palette)`），未发现强制可见的样式；0.1.141 的错误提示保持关闭按钮/Esc/8 秒超时，新的 Esc 监听只补发 pointerout、不 `preventDefault`/`stopPropagation`，不改变其行为。
- 检查（桌面 Node v24.22.3）：typecheck 通过；`node build.mjs` + `node --check client.js/index.mjs` 通过；`node --test tests/*.test.mjs` **138/138 通过**（新增 `tests/hover-dismiss.test.mjs` 4 项：close 补发一次、快速切换先关上一个、滚动/Esc/pointerdown/卸载清理、React `onPointerLeave` 真实触发；新增 UI 用例 1 项：切视图/Esc/滚动/快速移动关闭且不改键盘与读屏语义）。
- 验证边界：jsdom 能证明补发事件会触发 React `onPointerLeave`，但真实 DSH 中官方统计栏提示、portal 定位与多显示器/失焦时序**未实机验证**；需用户安装后按截图场景复测。

## 2026-11-30：0.1.142 分配、排队与等待原因可见

- 现状核对（真实来源）：分配=向成员 continuable 会话 `binding.session.prompt([...], 'queue')`（`client-actions.mjs:78-92`），官方按会话串行执行，成员已有在途轮次时新任务进入官方 queue；依赖由 `blockedBy` 表达，未完成时服务端拒绝（`TEAM_TASK_BLOCKED`）。插件只做展示与预检，不改变官方队列/依赖语义。
- 四态判定（`ui/queue-state.ts` 纯函数）：`waitingPrereq` = 有未完成前置；`executing` = 任务卡 `in_progress`；`queued` = 已转交且成员真实运行；`assigned` = 已转交但成员空闲（如实标「等待成员开始」，不冒充排队）；`unassigned` = 没有负责人。成员运行态优先取客户端官方 `sessionStatus.running`，其次 Host 成员状态。
- 队列位次来源：只数「本面板已提交（`submitted`）且任务卡 revision 未变」的转交；数量 >0 时显示「前面 N 条」，否则只说「将排队」，不编造第几位；空闲成员不显示排队提示。菜单项 label 附带成员最近真实任务（进行中优先、其次最近 `updatedAt`）或创建说明（截断 14 字），仅帮助判断，不禁用、不阻止。
- 任务板顶部新增「可分配 N 项」：只统计 `unassigned` 且未被前置阻塞的任务；不做自动开工、自动分配或改派。
- 阻塞任务预检：`TaskBoard.assignTask` 在发请求前检查未完成前置，直接复用 0.1.141 的 `onError('task.error.blocked')`（中性文案、可关闭、Esc、8 秒超时），不发送注定失败的转交、也不常驻。
- 检查（桌面 Node v24.22.3）：typecheck 通过；`node build.mjs` + `node --check client.js/index.mjs` 通过；`node --test tests/*.test.mjs` **133/133 通过**（新增 `tests/queue-state.test.mjs` 3 项纯函数 + `tests/ui.test.mjs` 3 项：四态互不错标且不自动开工、菜单成员参考与「将排队」但可分配、等待前置中性提示不发请求且可关闭）。
- 验证边界：真实客户端菜单宽度/长 label 折行、四态徽标观感、触屏拖拽**未验证**；真实成员队列的实际排队数量只有本面板提交且 revision 未变的部分可核对，别处提交的转交不计数（界面只显示「将排队」）。未安装、重启或发布。

## 2026-11-30：0.1.141 任务错误提示去内部码与生命周期收敛

- 根因（错误渲染）：`ui/TeamAction.tsx` 旧 `failureText()` 直接返回 `${error.message} (${error.code})`，转交被拒时把 `TEAM_TASK_HANDOFF_REQUIRED` 拼进界面；`TaskBoard.assignTask` 与 `settleTask` 都走它，`requestDelete`/剪贴板失败则用 `String(reason)`，同样可能带码。
- 根因（永不消失）：错误分别存在 TeamAction 的 `error: string` 与 TaskBoard 的 `copyError` 两个 state；只有下一次成功操作或 refresh 才清其中一部分，没有关闭按钮、没有超时；0.1.140 合并成单一 alert 后，`assignTask` finally 的 `reloadView()`（非静默 refresh）又会立刻清掉刚出现的提示。
- 修复（映射）：新增 `ui/task-errors.ts`：按结构化 code 或文本里出现的已知码（`TEAM_TASK_HANDOFF_REQUIRED`、`TEAM_TASK_BLOCKED`、`TEAM_TASK_STALE_REVISION`、`TEAM_DISABLED`、`TEAM_TASK_NOT_FOUND`）映射到 `task.error.*` 中性中文，其余一律 `task.error.generic`；**不再拼接 `(CODE)`、不再渲染服务端原文**。冲突重载路径沿用既有 `conflict` 文案。
- 修复（生命周期）：TeamAction 统一为 `alert { key, id }`；关闭按钮（`aria-label="关闭提示"`）、Esc、8 秒超时；成功操作、手动「刷新 Team」（非静默 refresh）、切换视图/面板/筛选/搜索清空；自动刷新（`reloadView` 改为 `refresh(true)`）不清空，避免刚出现的错误被自己吞掉。同一任务的一次 revision 刷新不会重置提示（`selectionKey` 只比较类型+id）。
- 修复（误触）：`TaskPlanning` 拖拽记录起点坐标与 `moved`，`drop` 只接受真实位移（>4px）的拖动；误触拖动不调用 `onAssign`、不产生错误。后端拒绝才走提示。
- 复用：任务详情编辑/完成/重开/删除/补充与剪贴板复制失败都改为同一 alert，不再有第二套错误 UI。
- 检查（桌面 Node v24.22.3）：typecheck 通过；`node build.mjs` + `node --check client.js/index.mjs` 通过；`node --test tests/*.test.mjs` **127/127 通过**（新增 5 项：handoff 中性+可关闭、blocked 带码文本不泄露、未知码通用文案、Esc/刷新/切视图/8 秒超时生命周期、误触阈值与真实拖动）。
- 验证边界：真实客户端的提示位置/宽度、Esc 与超时手感、与官方 Tooltip 的层叠**未验证**；真实拖拽在触控板/触屏下的阈值手感未实测。未安装、重启或发布。

## 2026-11-30：0.1.140 指令完成口径与成员直派指令

- 顶部口径（单一事实源）：`TeamGoalsView.counts = { instructions, completed }` 由宿主在 `goals.mjs` 派生，UI 只用不重算。`instructions` = 根会话可读用户指令数（含 30 条展示上限之外的）+ 续作成员直派指令数；`completed` = 两者中 `completion.status === 'completed'` 的条数。顶部「指令完成 X / Y」直接读该计数；任务板页签仍数非 deleted 任务卡，通讯页签仍数消息，三者不同源。Tooltip 说明口径。
- 直派指令来源与过滤：`bridge.view` 已把成员 follow 快照传入 `presentTeam`（`bridge.mjs:55`），`presentGoals(rootId, tasks, events, observations, members)` 复用同一批快照，不新增 observeSession／路由／存储。只看 `role==='teammate'`、非 one-shot／external 的成员；`user/message` 且 `source.kind==='user'`；按快照 `ownFrom` 去掉继承前缀；**排除任务板派发模板**（`dispatch-templates.mjs` 的两条固定文案，客户端派发与宿主过滤共用同一常量，避免文案漂移）；goal／agent-message／runtime-context 等等自然排除。
- 状态判定：在该消息之后找第一个 `turn/start` 与其配对 `turn/end`；有 end 时 `reason.kind==='completed'` → completed，其余 → failed 并保留 `turnEndKind`；无 end 且成员 `status==='running'` → running，否则 → unknown（`basis` 区分 turn／none）。不做业务结论翻译，界面只映射中性原因文案。
- 排序与上限：根指令与直派按 `sentAt` 倒序合并，key 为 id（稳定不重排）；根指令沿用 30 条（有任务的旧指令保留，`omittedInstructions`）；直派最近 10 条（`directOmitted`）；成员快照 `hasMore` → `windowNote`（说明「每成员仅读取最近 100 条」）；`membersUnread` 统计没有快照的续作成员。
- 展示：直派行带「直派给 <成员名>」徽标与真实状态，没有任务卡时显示「尚未拆解」、不画进度条；详情显示成员与「没有拆解任务卡」，完成时间/耗时沿用 0.1.139 的真实时间规则。窗口／未读／省略说明列在时间线顶部。
- 复验两点（随本版）：`ConversationDock` 的「最近任务」同时纳入 `goals.unattributed` 中的真实任务卡（仍按 ownerId、进行中优先、其次最近 updatedAt）；`AGENTS.md` 0.1.139 的减负条目改为「详情保留一处最终汇总（计数 + 进度条），只禁止同一计数重复堆叠」，与用户要的完成闭环一致。
- 检查（桌面自带 Node v24.22.3）：`npm run typecheck` 通过；`node build.mjs` + `node --check client.js`／`index.mjs` 通过；`node --test tests/*.test.mjs` **122/122 通过**（新增 4 项宿主直派用例、3 项 UI 用例，另有顶栏用例改为三数字不同源断言）。宿主用例覆盖直派计入/排序/失败 reason/running/unknown、模板排除、10 条上限、窗口标记、未读成员、根指令上限外仍计入总数、输入不被改写；UI 用例覆盖顶部 `counts`、直派徽标与无进度条、窗口/未读/省略说明、0/0、未归属任务卡进入「最近任务」。
- 验证边界：真实客户端顶部数字、直派行与浅深色**未验证**；真实成员的记录窗口与 `hasMore` 行为只按快照合同构造用例，未在真实长会话上观测。未安装、重启或发布。

## 2026-11-30：0.1.139 目标详情的完成信息、真实流转与减负

- 需求与口径：目标详情补齐「已完成」信息，并以任务卡状态为唯一完成来源。`goals.mjs` 在原有 `firstSeenAt/updatedAt` 之外新增：每个任务来自 `team/task` 事件的状态流转 `transitions`（去重连续同状态，最多 12 步）与当前 completed 连续段的 `completedAt`（重开清空）；goal 级 `completion`：有任务卡时全 completed → `completed`（`completedAt` 取各任务 `completedAt` 最大值），否则 `running/pending`；无任务卡时只按该指令 `turn` 的真实 `turn/end` 判定（`completed` → 完成，其它 reason → `failed`，无 end 且仍开启 → `running`，无记录 → `unknown`）。缺可信时间时 `completedAt/durationMs` 不输出，界面显示「未记录」，不用 0 或估算值。
- 派生边界：仍是同一次 `presentTeam` 根事件扫描，不新增 observeSession、路由、事件或存储；删除态任务不进入当前行；未归属任务不伪造归属。`completionOf` 与流转逻辑集中在 `goals.mjs`，UI 只消费。
- UI（`ui/GoalTimeline.tsx`）：详情头部显示下发时间、完成时间、`耗时 {duration}`（真实差值，秒/分/小时中性格式；缺失显示「未记录」）；完成态最终计数只保留一行并与行内进度条同源；子任务显示负责人、状态、首次登记、完成时间（缺失显示「完成时间未记录」）、依赖已解除／未解除（真实标题）；真实流转以 `data-goal-flow` 一行展示；无任务卡显示「未拆解任务」+ 按 turn 的中性说明；删除与行重复的计数说明和「最近更新」，只保留返回目标/打开任务；brief AI 解读仍按 `taskReading` 的 revision 命中才渲染。
- 即时性与准确性：目标行与详情都读同一 view 的 `goals`+`tasks`，任务完成/重开/revision 变化由既有 `subscribeView`（120ms 合并窗口）触发一次 view 拉取后同步更新；测试明确「刷新前保持旧值、订阅刷新一次后变为完成」，不隐藏这一拍延迟，也不依赖手动「刷新 Team」。
- 检查（桌面自带 Node v24.22.3）：`tsc -p tsconfig.json` 通过；`node build.mjs` 生成客户端；`node --test tests/*.test.mjs` **114/114 通过**（新增 goals 3 项：完成时间/流转/重开、无任务卡 turn 判定、缺下发时间不计算耗时；新增 UI 3 项：完成态详情与必要动作、无任务卡/缺时间降级、订阅刷新即时更新；调整旧详情依赖断言为「依赖未解除：…」）。安装包 0.1.139 重新生成并核对版本与资源。
- 验证边界：真实 DSH 中的时间格式、详情排版与浅深色观感未验证；真实团队完成后由 `subscribeView` 触发的那一次刷新在真实客户端上的延迟量未实测。源码、用例与打包通过不等于实机验收。未安装、重启或发布。

## 2026-11-30：0.1.138 成员对话正文装配与本轮用时起点

- 成员对话空正文（task-15）：官方 `conversation` facet 合同要求「任一引用保留 conversation 时才折叠事件窗口并跟随变化；absent key 不计算」（`dsh-client-ui-conversation/lib/types/client/conversation/assembly.d.ts:17-36`）。旧实现只为草稿 `retain(target, { source })`（`client-entry.tsx`），retained=false 时 `BoundConversation` 释放 feed 并发布空结果，所以正文永远空、也不跟随 live。修复：`ui/AgentConversation.tsx` 在**展开态**为当前展示成员额外 `retain(..., { source: 'garyAgentTeams', facets: { conversation: true } })`，`ready` 失败只释放不重复报错；`TeamAction` 把 `!conversationMinimized` 作为 `active` 传给 `renderConversation`，收起即释放、展开重新获取。引用生命周期：切换成员（dock body `key=member.id` 重挂载）、收起对话、切根会话（Panel 重挂载）、卸载都会触发 cleanup 释放；草稿引用（`acquireConversation` 的缓存引用）不释放，只有 Panel 卸载时统一释放。同一成员重复展开复用草稿引用、只新建一个在用 facet 引用。
- 描述语义（task-15 次因）：官方子会话 displayTitle 回退创建 label，`member.description` 不能当当前任务。`ui/ConversationDock.tsx` 改为从 `view.goals` 的真实任务卡按 `ownerId` 选「进行中优先、其次最近事件时间」的一条显示「最近任务：…」；没有任务卡时显示「创建时说明：<label>」；有进行中任务时由既有任务列表展示，不再重复一行。README 的「完整官方对话历史」表述同步改为「展开时按需装配、收起释放」。
- 本轮用时（task-17）：`view.mjs` 的 `executionStart` 删除 `turnBoundary?.openTurnStartSeq` 读取（该投影 Host-only、无 wire，`follow()` 的开场投影来自 `sessionProjections.snapshot()`，永不出现）。新规则：根/主控取根会话全量事件里最后一个没有配对 `turn/end` 的 `turn/start.time`；子成员取同一帧 `projections.values.subagentTiming.active.since`（`dsh-subagent` projection 用 `event.time`，毫秒；`settledMs` 是已结算累计，不用）；所有 running 成员都必须有可信起点，返回 **min**（并行不累加），任一缺失返回 undefined 继续占位。刷新仍由既有 view 订阅与 `OfficeTime` 每秒对齐驱动，没有新增帧循环或定时器。
- 计数与计时的口径差异（记录现状）：顶部「执行中 N 人」用客户端官方 `sessionStatus` 经 `memberVisualState` 计算（更实时）；计时起点由 Host 投影派生，集合同为 `view.members` 中 `status==='running'` 的成员。两者在 Host 状态尚未随一次 view 刷新对齐时，可能出现「执行中 N 人」而计时短时占位；本版不为此新增刷新触发，保持原有刷新时机。
- 检查（桌面自带 Node v24.22.3）：`npm run typecheck` 通过；`node build.mjs` + `node build.mjs` 产物 `node --check client.js`/`index.mjs` 通过；`node --test tests/*.test.mjs` **108/108 通过**。新增用例：facet 引用声明 `{ conversation: true }` 且 target 为 continuable 地址、收起只释放 facet（草稿 releaseCount 不变）、重新展开不重复 retain 草稿、切换成员释放旧 facet、切换成员后主控 facet 在用；对话标题优先真实任务卡、无任务卡时标注创建时说明；计时用例改为真实帧形状（`subagentTiming.active.since`）并覆盖根未闭合 turn、并行取最早、全员等待、无起点占位、长轮次窗口外仍显示、`settledMs` 不参与、源码不再读 `turnBoundary`。原 relay 计时用例的 `turnBoundary` 手工写入已删除。
- 验证边界：真实客户端中的子成员历史渲染、滚动与实时增长、计时牌数字与浅深色**未验证**；Host 侧 `subagentTiming` 在真实子会话里的取值只按官方合同与帧形状核对，未在运行中的真实成员上观测。源码、用例与打包通过不等于视觉验收。未安装、重启或发布。

## 2026-11-30：0.1.137 目标时间线与进度条（含北侧 2px 修复）

- 数据事实（只读复核）：官方 `agentTeam` 投影只有 `enabled／tasks／failure`，**没有**用户指令（`dsh-agent-team/lib/types/types.d.ts:76-83`）；真实指令只能读根会话 `user/message` 事件（`data` 为完整 `UserMessage`：`content` 块 + `source`），必须按 `source.kind === 'user'` 过滤——本会话真实日志 92 条 `user/message` 中只有 7 条是用户输入，其余是成员消息、`goal` 自动续跑、`runtime-context／time-context／skill-catalog`。`observeSession` 返回完整连续事件（`observation.d.ts:1-45`），`readWindowMax=50` 只作用于分页 read/search；客户端 `eventSource` 是有界窗口（`client/contract/events.d.ts`），老指令可能不在窗口内，因此必须在服务端随 `view` 派生下发。
- 归属（`goals.mjs`，随 `presentTeam` 用同一份根事件扫描，不新增 observeSession／路由／事件／存储）：任务快照没有来源字段（`types.d.ts:48-72`），可用证据只有 `team/task`（version 2，整份快照，带 `seq/time`）与 `tool/call`（`name/arguments/turn`，`dsh-session/types.d.ts:368-374`）。规则：同 turn 唯一 `team_task_create` 且 `arguments.subject` 与首次快照 subject 完全相等 → `tool`（本会话真实日志 10/11 命中）；匹配到但该轮没有用户消息 → 挂最近前置指令并标 `late`（本会话 1/11，task-10 在 turn 12 创建而 turn 12 无用户消息）；无匹配但首次出现落在某轮内 → `window`；落在所有 turn 外 → `none`（未归属分组）。`arguments` 非法 JSON 只跳过，不抛错；删除态任务不计入；60 秒级别不重排（排序键为指令 `seq`）。
- 上限与裁剪：指令最多 30 条，但**有任务的更早指令会保留**，被丢掉的只是没有任务的旧指令（`omittedInstructions` 计数），避免任务被截断丢失；文本截到 400 字并记录 `textLength／truncated`；任务只保留首次／最近事件时间，不保留 43 条历史 revision。
- UI（`ui/GoalTimeline.tsx` + `.module.css`）：任务抽屉默认首屏是时间线（按日分组、组内倒序、新指令只从顶部插入且 key 为指令 id）；行内 6px 分段进度条按 `completed／in_progress／pending(未受阻)／pending(受阻)` 计数分宽，`role="progressbar"` + `aria-valuemin/min-max/valuenow`（`round((done + 0.5×active) / total × 100)`）+ `aria-valuetext` 精确计数；`total = 0` 不画条，显示「尚未拆解」。宽度过渡 `.32s`，`prefers-reduced-motion` 下取消；无帧动画、无 indeterminate。详情接口复用现有任务详情（`expectedRevision` CAS 与只读约束不变）；进详情把焦点移到标题，任务详情返回后焦点回到来源任务行，目标详情返回后回到来源目标行；列表滚动位置记在 `GoalUiState` 并在返回时恢复。「全部任务」次入口进入原任务板，任务板所有能力与断言原样保留。
- 诚实标注：目标标题只用用户原文（附件指令显示「（这条指令包含 N 个附件，无文字）」，空指令显示「（空指令）」）；归属徽标「主控登记／在后续追问轮登记／按时间窗口归组／无法归属」；存在弱归属时列表顶部给时间窗说明；读不到指令时显示「无法读取你的指令记录，以下按任务登记时间列出」并按登记时间列出未归属任务，不编造标题。AI 解读只在 `taskReading` revision 命中时作为子任务次要行（带「AI 解读」标签），任务标题仍用真实 subject，过期／失败不渲染。
- 北侧命中区：`.dockEdge[data-dock-resize='n']` 从 `right: 10px` 收窄到 `right: 16px`。工具条 `padding: 2px 14px 2px 8px`、折叠按钮宽 32px，因此命中区右端位于按钮右缘 14px 之外 2px，不再压住按钮顶部 2px。
- 检查（桌面自带 Node v24.22.3）：`npm run typecheck` 通过；`node build.mjs` 与 `node --check client.js`／`index.mjs` 通过；`node --test tests/*.test.mjs` **105/105 通过**（原 89 + `tests/goals.test.mjs` 8 项 + `tests/ui.test.mjs` 8 项）。新增宿主用例覆盖同轮两个任务、同轮同名 subject 歧义、追问轮 `late`、成员后台 `none`、无指令降级、删除态与 legacy 版本报错且不改写投影、30 条上限只丢无任务指令、超长截断与非法 JSON；新增 UI 用例覆盖首屏时间线／全部任务切换与滚动保留、进度条四个边界与 aria、详情两级返回与焦点、未归属与无指令降级、brief 失败不阻塞、只读与 reduced-motion、北侧命中区。既有“任务管理”入口断言更新为「全部任务」，白话进展用例迁移到目标详情（断言更新，未删除）。
- 验证边界：真实客户端的行高、进度条与灰绿表面协调、键盘手感、浅深色未验证；真实日志里成员后台创建任务（本机样本 0 例）、同名 subject 歧义（0 例）只有构造用例；冷会话 UI 未实测。源码、用例与打包通过不等于视觉验收。未安装、重启或发布。

## 2026-11-30：0.1.136 表面统一与四边四角缩放

- 现象与根因（需求 A）：截图中的黑色任务列表是官方 TodoPanel，使用 `background: var(--dsw-specific-menu)`；0.1.132 已为该面板映射灰绿 token，但**本机 DSH 桌面配置实际安装的仍是 0.1.130**（`~/.dsh/profiles/desktop/node_modules/@gary/dsh-agent-teams/package.json` = 0.1.130，`grep -c todo-panel client.css` = 0），所以规则从未进入用户客户端，不是选择器写错。静态复核官方 alpha.2 实现：`TodoDock` 注册在 `conversation.input.dock`，随 `composerStack` 内联渲染在 `ConversationRoot` 中，没有 portal，天然位于 `.dock` 之内；为保证展开态与收起态、以及未来挂载点变化都命中，作用域改为 `.workbench [data-testid='todo-panel']`（仍是工作台子树，非全局）。
- 配色（需求 A）：新增 `.dock .dockContent／.conversationBody` 与 `[data-gary-team-conversation]／[data-conversation-content]` 的 `--team-surface` 表面，并在该子树内把 `--dsw-alias-bg-base／--dsw-alias-bg-layer-1／-2` 统一映射到 `--team-surface`；输入底座同色并只加 `border-top: color-mix(--team-line 55%)` 的极弱分隔线；任务列表底色仍由 `--dsw-specific-menu`（`color-mix(team-surface 76%, team-recess)`）派生。没有新增第二种绿，也没有全局覆盖。
- 缩放（需求 B）：删除 `dockResize` 按钮、`dock.resize` 中英文案、`.dockResize` 样式与键盘箭头缩放；`dockResize` 被 8 个 `data-dock-resize` 命中区替代（边 4px／角 8px，`ns/ew/nesw/nwse` 光标）。`resizeTo` 按边或角组合计算 left/top/width/height，最小 320×300，最大受框架边界（`frameWidth/Height` 与 `dockEdge/dockTop`）约束，仍写回原有 `--dock-width／--dock-height／--dock-x／--dock-y`，无新存储。命中区仅在展开态渲染，顶边不覆盖折叠按钮、底角避开发送按钮；标题拖动、成员选择、输入与发送继续走各自事件。
- 检查（桌面自带 Node v24.22.3）：`npm run typecheck` 通过；`node build.mjs` + `node --check client.js/index.mjs` 通过；`node --test tests/*.test.mjs` **89/89 通过**。新增用例：①“工作台表面与官方任务列表只在本工作台子树生效”（源级 token 断言：`--dsw-alias-bg-layer-1: var(--team-surface)`、输入底座同色＋弱分隔线、无 `.dockResize`／`dock.resize`、无全局 todo 选择器；DOM 断言：夹具把模拟的官方 TodoPanel 放在 composer 栈内，展开／收起都仍属同一 dock 子树）；②“展开态四边四角可拖拽缩放”（8 个命中区顺序、四条边、四个角、最小 320×300、最大 808×408、零位移不改变尺寸、`data-dock-dragging` 结束后清除、缩放后仍能收起／展开）。既有对话栏用例的旧手柄选择器更新为 `[data-dock-resize="ne"]`，不再引用被删除的按钮。
- 验证边界：真实客户端的最终配色观感（浅色／深色）、八向拖拽手感、角区与发送按钮的实际间距均**未验证**；源码、用例与打包通过不等于视觉验收。未安装、重启或发布。

## 2026-11-30：0.1.135 收起入口常驻状态点，菜单转圈移到头像左侧

- 触发：用户第三轮截图反馈，对 0.1.133 加载态的修订——收起工具条右侧仍是「+」图标，运行中也没有跟随当前选中 agent。
- 改动：`ui/member-state.ts` 新增 `memberDotState`（running／provisioning → 官方 `StateDot` ongoing，awaiting → warning，failed → error，其余 → idle），并移除已由本规则取代的 `hasRunningMember`；`ui/ConversationDock.tsx` 收起态入口内容恒为 `<StateDot>`（`data-dock-entry-state` 暴露真实视觉状态，`data-dock-loading` 仅运行中），按钮节点、`aria-label`、`aria-expanded`、`onClick` 全部保留；成员菜单的运行中 spinner 从右下角标改为头像左侧 12px 圆片（`data-choice-loading`，`pointer-events: none`）；`ui/WorkbenchShell.module.css` 更新定位与 reduced-motion 选择器，不新增 keyframes／帧循环／全局选择器。
- 取舍：同一含义的转圈只保留菜单里的一处（头像左侧），角标移除；展开态入口仍显示折叠横线，不把状态点放进面板，避免打开面板后按钮含义混乱。
- 检查（桌面 Node v24.22.3）：`npm run typecheck` 通过；`node build.mjs` + `node --check client.js/index.mjs` 通过；`node --test tests/*.test.mjs` **87/87 通过**（`tests/ui.test.mjs` 覆盖入口内容只有一个状态点、主控运行中转圈、仍选主控时不显示子成员状态、切换子成员后跟随、空闲还原、展开／收起点击、菜单左侧转圈且只有一个、点击条目仍切换；`tests/office.test.mjs` 覆盖状态点映射）。安装包 0.1.135 重新生成并核对包内版本与资源。
- 验证边界：真实客户端的圆片尺寸、与头像的贴合、浅深色对比、展开面板观感未验证；源码、用例与打包通过不等于视觉验收。未安装、重启或发布。

## 2026-11-30：0.1.134 解读错误分类与自动续排

- 根因对照：用户截图中的「摘要缺少本条原始来源（GARY_TEAM_BRIDGE）」来自 `brief.mjs` 校验链第 4 步（要求模型返回的每一行 id 存在且 evidence 含自身 `task:<id>`／`message:<id>`）。输入侧 `briefInput` 为每条记录强制带 source，所以“创建了子 agent 但没任务没通信”本身不会触发；真实原因是模型输出未严格回填，且当时安装的 0.1.130 没有错误码，被 `bridge.mjs` 的 `failure()` 兜底成 `GARY_TEAM_BRIDGE`。0.1.131 已把该分支改为 `GARY_TEAM_BRIEF_FORMAT`，本次补齐其余六处无码抛出点。未放宽任何来源校验。
- 后端改动（`brief.mjs`）：无模型选择、正在整理、限频、模型服务缺失、摘要未完整结束、试图调用工具六处分别使用 `GARY_TEAM_BRIEF_MODEL／_BUSY／_THROTTLE／_SERVICE／_INCOMPLETE／_TOOLCALL`；超时／中断与其他未知失败经 `classifyBriefError` 收敛为 `_TIMEOUT／_FAILED`，用户取消保持原样交给客户端忽略。`GARY_TEAM_BRIEF_FORMAT` 仍是格式与来源问题唯一分类。
- 前端改动：`ui/FieldJournal.tsx` 的 `BriefStamp` 删除刷新按钮（含 aria-label、禁用态与专属样式），`ui/TeamAction.tsx` 删除 `briefRetry`／`briefClock` 手动触发，改为一个自动排程 effect；`ui/brief-schedule.ts` 定义退避（失败后 interval＋1 秒、连续 3 次失败后 5 分钟低频复查、下限 11 秒），单会话单在途请求。错误文案改为中性中文并移除红字错误态；无任务无通信显示「暂无需要整理的记录」；通讯抽屉使用中性提示样式。
- 证据与边界：`tests/brief.test.mjs` 5 项覆盖空输入不请求模型、六类错误码、`classifyBriefError` 分类与取消透传、来源校验强度、排程边界；`tests/ui.test.mjs` 30 项覆盖无数据中性面板、失败后自动重试两次并成功、成功态按窗口复查、刷新入口已移除（原「更新解读」断言改为“必须不存在”）、「刷新 Team」入口保留。全套 86/86 通过（Node v24.22.3）。真实客户端断网恢复、5 分钟低频复查与真实模型输出质量未验证；未安装、重启或发布。

## 2026-11-30：0.1.133 收起工具条与成员切换加载态

- 触发：用户 2026-11-30 两张截图反馈——工作台收起成 28px 单行工具条后，有成员正在执行时右侧入口仍显示静态消息图标，「主控 ▾」下拉里的运行中成员也没有加载提示。
- 状态来源：`ui/member-state.ts` 新增 `hasRunningMember`，逐个成员调用既有 `memberVisualState`，只把 `running` 计入；不读任务记录、摘要文案或历史事件。加载态在每次渲染时由 props 重算，成员被移除、全部空闲或组件卸载即还原，不保存本地开关。
- 改动位置与逻辑：`ui/ConversationDock.tsx` 用 `hasRunningMember` 决定收起态入口渲染官方 `StateDot state="ongoing"`（空闲仍是 `IconNewChatOutlineMedium`）；成员菜单图标改为「头像 + 运行中角标」，角标同样复用官方 `StateDot`。加载节点带 `data-dock-loading`／`data-choice-loading`，入口按钮带 `data-dock-busy`。`ui/WorkbenchShell.module.css` 只新增 4 条模块类：角标定位、角标底色描边、两处 spinner 的 sage 配色，以及本工作台加载节点内的 reduced-motion 收口。
- 可点击性与官方 Menu 合同：入口仍是原 `button`，`aria-label`／`aria-expanded`／`onClick` 未改；成员条目仍是官方 `Menu` 数据行，loading 是图标内的 12px 角标且 `pointer-events: none`，没有覆盖整行的绝对定位层，也没有给选择器祖先加 hidden／inert，Menu 的可见性、关闭与键盘走位保持原实现。
- 动效与降级：spinner 来自官方 `StateDot`，其自带 1.5s 循环与 `prefers-reduced-motion` 静态降级；本插件不新增 keyframes 或帧循环，并额外在 `.dockLoading`／`.choiceLoading` 子树内关闭动画，避免动效扩散。
- 检查（Node v22.23.2）：`npm run typecheck` 通过；`node build.mjs` 重新生成 `client.js`／`client.css`，`node --check client.js`、`node --check index.mjs` 通过；`node --test tests/ui.test.mjs` **28/28 通过**，含新增“收起工具条与成员切换只按真实执行态显示加载，点击与切换不回归”（空闲→运行→还原、入口展开、成员切换、菜单条目加载）。生成物核对：`client.css` 含角标定位与 reduced-motion 规则，`client.js` 含 `data-dock-loading`／`data-choice-loading` 与 `state:"ongoing"`。
- 验证边界：未在真实 DSH 客户端安装、截图或操作，加载图标的实际尺寸比例、与头像和行高的对齐、浅深色主题、hover 与减少动态效果下的观感均**未验证**；源码、用例和打包通过不等于视觉验收。本轮未 commit、push、发布，未安装或重启客户端。

## 2026-11-27：0.1.132 嵌入任务列表表面与密度

- 触发与参照：用户截图中嵌入会话的“任务 · 4 已完成”面板为黑灰底，与周围灰绿窗口和输入区不一致。本轮仅优化该官方 TodoPanel，参照相邻工作台浮层、输入区的 team 语义 token。
- 根因：alpha.2 `TodoPanel.module.css` 使用 `--dsw-specific-menu` 作背景；工作台已有映射未覆盖该变量，面板沿用官方深色菜单底色及浮层投影。
- 改动位置：`ui/WorkbenchShell.module.css` 仅以 `.workbench .dock [data-testid='todo-panel']` 定位官方 alpha.2 面板和直接子树。局部映射灰绿表面／滚动条／空闲标记 token，取消独立投影；标题字重 600、计数 12px、正文仍为官方 13px，行高 20px、上下各 2px。保留原面板宽度，长任务换行，列表上限 min(160px, 22vh) 并继续内部滚动。进行中正文强调、已完成弱化，官方状态图形继续保留，折叠按钮有 hover 和可见键盘焦点。
- 验证：客户端生成、入口语法及 diff 检查通过；样式为低影响可逆修改，不新增测试、不运行全量测试。仅重新生成并交付 Agent Teams 0.1.132，包含前一轮摘要修复；没有修改界面增强、官方组件或状态逻辑。
- 验证边界：按本项目最小交付规则，未启动浏览器预览、截图或操作客户端。实际浅深色表面、与周围元素的最终比例和对齐、长任务滚动、键盘焦点及折叠交互均为未验证，待用户安装实测；源码检查不代表视觉验收通过。未安装、重启或发布。

## 2026-11-27：0.1.131 摘要来源引用修复

- 触发：用户截图中 9 条通信未整理，对话区显示“摘要引用了不存在的来源（GARY_TEAM_BRIDGE）”。源码确认该错误只会在模型 evidence 不属于本次输入来源时抛出；未取得当次模型原始回包，不能断言具体写错了哪个 ID。
- 根因与边界：模型原先直接复制真实 ID，relay 消息 ID 又是“目标会话 ID:消息 ID”的复合值，来源还需加 message 前缀；提示要求引用原值，但没有确定性短编号映射。来源校验本身应当保留；另外三种语义校验缺少格式错误码，导致页面落到通用桥接错误展示。
- 改动：模型输入任务／消息改为本次窗口内 t1／m1 等编号与 task:t1／message:m1 来源，任务依赖同步映射；输出先严格校验编号、证据与逐条消息覆盖，再精确还原真实 ID 和来源并复核。内存缓存格式升级为 dialogue-v2，页面／sourceTasks／sourceMessages 仍是原始 ID。未知来源、重复项、漏来源均归类为 GARY_TEAM_BRIEF_FORMAT，复用现有提示。无自动纠错调用、无模糊匹配、无原文台词补位或状态写入。
- 覆盖：扩充既有 brief 用例，包含同一消息的不同投递目标、真实任务编号与短编号重名、依赖与跨记录证据还原、不修改原始输入、未知来源拒绝且不缓存；原有 10／90 秒限频、取消、冷会话只读和无工具合同仍通过。
- 检查：使用本机 Node 24.22.3；资源检查、严格类型、客户端生成通过。打包所需的一轮 80 项检查中 79 项通过，元信息读取失败；官方解析器需要 Node 暴露内部模块，按桌面启动器同样的 `--expose-internals` 定向重跑该项 1/1 通过，未重复整套测试。摘要 2/2 通过。此次只改 Host 逻辑，客户端生成检查后保留原已跟踪入口，避免带入无关生成差异。
- 实际客户端与真实模型：未验证。未连接当次会话、重放真实模型请求、安装／启用／重启客户端或发布插件源；短编号降低复制难度，不承诺模型必定返回有效摘要。原始通信和任务继续只读保留。

## 2026-11-23：0.1.130 修复 alpha.2 HTTP 路由鉴权

用户安装上一轮 alpha.2 包后，会话详情返回 HTTP 400，截图状态解析空响应失败。根因是旧自定义路由仍调用已移除的 `connection.requestRejection`；官方 WebServer 对处理器异常返回空的 400。上一轮入口／路由替身仍提供旧方法，未覆盖真实 admission。

路由显式声明 `auth: required`，消费第三参数已鉴权 Peer，并在读取会话／设置／图片和操作前限制 `peer.principal.kind === owner`。不重复认证、不改原有 URL，不迁移到匿名或绕过官方 Host／Origin 检查。截图状态先检查 HTTP 成功再解析 JSON。

真实 alpha.2 WebServer＋Connection HTTP 检查覆盖匿名 401、非 owner／跨源 403、owner 200 JSON、SSE／图片认领／关闭清理／停用撤路由；Browser Use 与私人工作流另以其真实打包入口的设置路由验证 401／200。所列受控检查不代表已在用户客户端加载。未安装、重启或发布。

## 2026-11-23：0.1.129 适配 DSH 0.2.3-alpha.2

当前唯一目标 **DSH 0.2.3-alpha.2**，Node.js **^24.22.3 || >=26.13.1**。

会话状态迁到独立 session-status 包并声明服务注入；嵌入 conversation.content 传递官方工作区选择／草稿迁移回调，正文测量补 viewport-width；导航样式按 data-plugin／data-path 定位。保留两态工具条、纵向任务与成员详情、dialogue 通信和真实计时。

严格类型和客户端生成；80 项中 78 项首轮通过，两项旧断言按已接受的两态／内部记录入口更新后 2/2。最终组合检查见统一记录。 仅代表所列源码／受控检查，未安装、升级、启停或重启 DSH；实际客户端、视觉、模型及 Windows 实机待用户安装验证。本轮不发布、不更新插件源。详见 [本轮适配记录](../../docs/dsh-0.2.3-alpha.2-adaptation.md)。

## 2026-11-23：0.1.128 任务管理与成员详情重设计

- 用户确认重新划分入口：工作进展看整体摘要，任务管理纵向管理任务，场景点击成员先看任务详情，再显式打开对话。只调整本插件本地包，不修改前一轮仅审查的计时逻辑。
- 根因：TaskPlanning 使用 grid-auto-flow:column 和至少 260px 的负责人列，包含未分配、Lead 及所有空成员，塞进约 470px 窄浮层后横向溢出；成员选择直接进入对话。现改为非空负责人纵向分组、官方菜单筛选，保留新建和分配；任务详情就地替换列表，返回恢复筛选和滚动。明确工作进展／任务管理切换标题。
- 新 MemberInspector 投影真实活动、职责及所属任务；进行中默认展开，待处理／已完成折叠。进展只消费 revision 匹配的既有解读，不补造任务或完成状态；无任务／未关联工作如实显示。查看成员不改变对话接收人，明确打开才使用原官方会话；任务详情返回来源成员。
- 浮层滚动改用稳定 data marker 和明确高度边界。实际预览发现旧 bottom:auto 的收缩规则与绝对定位列表冲突，已约束任务浮层高度；成员详情仍按内容收缩，上限内独立滚动。正式生成物不依赖 CSS 类名含 taskWorkspace。
- 最小检查：定向 UI 共 7 个不同用例通过，覆盖任务创建／菜单派发／revision、只读切换及编辑草稿、非空分组／负责人筛选、成员任务与同层返回、列表滚动保留、不自动发送，以及原官方会话席位／continuable 引用／草稿。类型检查通过。新夹具等待官方会话引用就绪后再比较编辑器身份，避免异步初始空节点误判。
- 本地内置浏览器 1280×720 使用当前 TeamAction／场景与精确 rc.5 primitives，任务浮层 width=scrollWidth=470px、height=534px，列表高 481px／内容高 1028px，只有内部纵向滚动。搜索 pages 后进入任务再返回仍保留搜索；场景 developer 打开成员详情（470px 宽、408px 高）且对话仍为工具条，任务详情可返回成员，明确打开对话才展开原会话位置。沿用当前灰绿表面、官方字段／按钮／菜单和成员身份色，无空列或横向滚动。
- 完整旧预览入口因本机缺少 Lexical 依赖无法生成；本次定向预览仅将对话输入替换为明确标记的本地占位，正式插件不替换官方输入。场景、任务、详情与菜单使用实际源码和示例数据，不连接真实 DSH／模型／任务。截图 team-task-management-0128.jpg、team-member-details-0128.jpg、并排预览 team-task-member-redesign-0128.jpg 位于 Codex 可视化目录，不进入公共包。
- 重新生成客户端并打包 0.1.128，核对实际入口与所有包内文件；实际 DSH 安装、真实数据／模型、窗口内交互尚待用户验证。未安装、重启或发布服务器源，未创建 Agent 或真实任务／通信。

## 2026-11-23：0.1.127 单行工具条与成员菜单

- 用户确认只保留展开面板和截图中的一行工具条。本轮移除 conversationCollapsed／compact 会话分支；默认最小化为 28px 工具条，展开显示完整正文与原输入，收起不卸载原编辑器。
- 菜单闪烁根因：dockHeaderMain 仍带 hidden，CSS 却强制显示；官方 Menu 的观察器检测到 hidden／inert 祖先后关闭。移除该隐藏属性，保留官方 TaskOwnerChoice／Menu；标题拖动忽略按钮与字段，不捕获选择器交互。
- 编辑席位及 continuable 成员切换定向用例 2/2 通过：两态切换、草稿与编辑器身份、非隐藏选择器、展开态拖动／缩放、引用复用与释放。修正 continuable 夹具：brief 请求独立返回 null，图片提示断言限定在对话内，不误认标题状态点；此前该夹具返回团队数据给 brief 导致定向运行挂起，中断后修正重跑通过。
- 严格类型检查通过。本地内置浏览器使用当前 ConversationDock 与真实官方菜单／输入组件：工具条高度 28px、无 data-compact，展开高度约 446px；模拟旧版 hidden 冲突会立即关菜单，修复后菜单保持展开并成功选择 dev。工具条选择器无 hidden／inert 祖先。截图 team-minimal-toolbar-menu.jpg 位于本次 Codex 可视化目录，不进入公共包。
- 本地预览采用受控数据与服务，不是正式 DSH 实机；实际宿主交互、附件／发送仍待用户安装验证。本轮只重新生成并交付 Agent Teams 包，未安装、升级或重启客户端，未发布服务器插件源。

## 2026-11-23：0.1.126 默认展示“对话内容”，撤回原文补位

- 用户指出 0.1.125 仍把 Agent dev sent a message、task-1、revision 和长报告直接塞进气泡。上轮用原文补位只解决了空占位，未满足用户要阅读简短对话的目标；本轮明确撤回该默认行为。
- 语义合同：messages[].dialogue 转写为真实发送者口吻的一两句对话，提取请求、核心结论、交接与必要限制；不得新增未发生的寒暄、收到确认、承诺、结果或来回。每条须有原消息来源，最多 160 字；没有充分文字依据为 null。来源任务名称可以辅助理解，但须有对应证据。默认卡片标明“根据通信整理”，不冒充逐字原话。
- 展示：默认仅渲染有效 dialogue，未整理／依据不足的记录集中显示状态；不再用原文或技术元数据填气泡。默认隐藏“已写入会话”等内部投递状态。头部“内部记录”和逐条查看入口保留完整原文、来源与投递信息，用户主动进入后才展示，可返回对话。
- 生成与刷新：使用新 dialogue-v1 缓存键，严格检查来源及覆盖全部本次输入消息，拒绝已知 sent a message／task 编号／revision／代码围栏泄露。现有缓存有新通信时采用 10 秒最小间隔，纯任务变化保留 90 秒；不增加输入窗口或取消只读／单请求门禁。前端用服务端生成时间与请求时间共同调度，避免生成耗时造成提前请求；请求期间增加了新快照则结束后继续整理。快照签名独立保存，防止调度重排把新结果误标过期。
- 最小检查：UI 2/2（默认不暴露协议原文、二级入口及全文、返回对话、已有转写、未转写新消息不冒充对话、任务状态不被改写）；brief 2/2（真实 rc.5 模型运行时＋受控适配器、来源／覆盖／长度／null、技术协议拒绝、10 秒新通信与 90 秒任务节流、取消和失败不落缓存）；严格类型检查通过。用例不是实际模型转写质量验收。
- 本地内置浏览器使用当前真实 CommunicationBoard 与官方组件，加三条含投递包装／修订号的示例消息和人工预设对话。观察默认 3 个 dialogue 气泡、0 个 original 气泡，没有协议标记；整理中没有原文，内部记录入口显示技术原文，返回后恢复短对话。截图 team-dialogue-view.jpg 保存于 Codex 可视化目录，不提交；示例和预设台词不代表用户真实消息或实际模型输出。
- 重新生成客户端、语法／资源／diff 检查与 0.1.126 包核对；保留此前输入和计时牌修复。未安装、重启 DSH，未创建成员、发送通信或更改任务。真实 DSH、真实模型的对话质量及消息到达后的实际延迟仍待用户安装确认。

## 2026-11-23：0.1.125 通信正文不再被“尚未整理”替换

- 用户三条 lead→子 Agent 通信截图都只显示“这项记录尚未整理”。源码确认 CommunicationBoard 在缺少对应 brief.messages 条目时主动用 brief.notRead 替换真实正文；解读限频 90 秒，新记录或遗漏条目可能一直只有占位。本轮未读取用户这三条实际原文，不从任务标题推断通信内容。
- 尚未解读时直接显示带“消息原文”标记的纯文本预览（官方解析去排版语法、合并空行），可“展开全文”；已有解读优先白话 meaning＋请求／进展等种类，可“查看原文”。展开使用完整原始 Markdown；原文不会被标成 AI 解读，官方时间、顺序、过滤和投递状态不变。
- 通信编辑提示明确逐条覆盖输入消息，说明谁请谁做什么、需要交付什么，保留只读／不改代码等实际限制；没有依据不补造结果或任务关联。未增加模型请求频率，不绕过预算／来源校验／缓存／90 秒限频，不创建成员、不执行消息指令、不改写任务或通信。
- 最小检查：通信及白话进展 UI 2/2，覆盖默认原文、完整展开、已有摘要、旧摘要未覆盖新记录、保留限制和不写回任务；brief 2/2，使用真实 rc.5 模型运行时和受控适配器验证缓存／限频／冷投影／取消／格式失败；严格类型检查通过。这不是实际模型输出质量验收。
- 本地内置浏览器 1280×720：真实当前 CommunicationBoard 与官方 primitives，三条示例指令。等待解读时三条正文立即可读；部分已有解读时仅对应消息显示概括，其余标记原文，展开／收回完整保留来源。示例指令和摘要是夹具，不是用户那三条消息或真实模型输出。截图 team-communications-readable.jpg 保存于 Codex 可视化目录，不提交。
- 重新生成本插件客户端、语法／资源／diff 检查和 0.1.125 包核对；保留工作区同期 0.1.124 计时牌清晰度修复，不覆盖已有包。实际 DSH、用户这三条消息的解读和真实模型概括质量仍待安装验证；未安装、升级或重启客户端，未改变正在执行的任务。

## 2026-11-23：0.1.124 墙上计时牌清晰度

- 触发：用户截图中墙上「本轮用时／团队待命」文字发糊。原 WallRunClock 仅用 512×192 CanvasTexture，斜视角采样使用默认各向异性级别。
- 修改：纹理提升为 2048×768，每次绘制 setTransform(4, 0, 0, 4, 0, 0)，维持原逻辑排版、字号、颜色和实物尺寸；各向异性过滤取 min(8, GPU 最大支持值)。纹理仍仅创建一次、按原计时和状态更新，卸载释放；未提高全场景 DPR 或增加帧循环。
- 检查：Agent Teams 严格类型、客户端生成、生成物语法、全仓资源和 diff 空白检查通过；以 npm pack 生成 0.1.124，交付前核对包内版本、必要入口及文件与维护目录一致。未为局部采样改动新增测试或运行全套回归。
- 边界：本次未进行浏览器视觉验收、官方 DSH 安装／重启、实机性能及 Windows 验证；清晰度改善的实际视觉结果待用户安装确认。包内包含当前工作区此前的输入／通信改动，本次仅追加计时牌精度调整。

## 2026-11-23：0.1.123 输入细节与正文独立滚动

- 用户截图指出：聚焦有整圈金色框，发送按钮过大、与设置间距大，正文滚动条延伸到输入右侧。焦点来自工作台整卡 `:has(:focus-visible)`，尺寸／间距来自官方 34px primary、12px 组间距；滚动条来自官方正文与 composer 共用的 scrollBody。
- 移除整卡焦点框，保留按钮键盘焦点。配套界面增强将两处浮动输入的设置／发送统一为 28px，组间距 4px，发送图标 14px，取消发送的垂直位移。
- 通过官方 Factory views 扩展提供 TeamTranscript：原 conversation.session 在独立正文滚动区内，原输入留在外层 flex 布局下方，外层 overflow hidden。官方 ChatViewport 自动绑定最近的内层 marker，历史、自动跟随及导航继续由官方处理；输入组件不移动、不重建。正文视口发布真实高度并设 composer-height=0，避免回底／导航重复预留输入高度。
- 新增真实 rc.5 ChatViewport 定向用例：绑定到独立正文、composer 为 null、视口变量更新、原草稿和编辑器保留。原固定对话栏用例增加“正文滚动区不包含输入”的断言。严格类型检查通过；首次检查遇到临时依赖 React 19 类型与项目 React 18 类型冲突，已仅修复本机依赖解析后通过，未改依赖版本契约。
- 本地内置浏览器 1280×720，真实 InputBar／SessionInputShell、当前 ConversationDock／TeamTranscript 和生成的 EnhancedBar，加受控服务与正文：输入聚焦且 focus-visible 时卡片 outline-style=none；卡片高 36px，设置与发送 28×28、垂直对齐、间距 4px；正文视口底部 y=668 恰好等于输入底座顶部，正文 scrollTop=360、外层 scrollTop=0。无横向溢出，输入仍清晰。截图位于 Codex 可视化目录 `team-input-details.jpg`，不进入公共包。
- 边界：定向夹具不是正式 DSH；真实模型流式输出／长历史续页、上传、审批与实机键盘尚待安装验证。本轮未安装或重启 DSH，未执行完整客户端构建或全场景回归。
- 本轮最小检查通过：主对话 dock 12/12、共享菜单与生命周期 3/3、Teams 编辑席位 1/1、真实 ChatViewport 1/1，共 17/17；Teams 严格类型、两插件生成／语法／资源／diff 检查通过。两个 0.1.123 包重新生成并核对文件。

## 2026-11-23：0.1.122 全局共享的紧凑浮动输入

- 用户截图中 compact 输入被裁切，展开态 Git、权限、模型、统计仍占多行。根因是本插件 40px 底座／36px 卡片／28px 文本的硬限制与界面增强 Git 行同时存在，且本插件浮窗未接入全局浮动菜单。
- 移除固定高度、grid 和 overlay 隐藏规则；保留唯一官方 conversation.content、输入实例、成员切换、拖动、resize、最小化、附件／队列／审批／发送。输入底座使用不透明表面，退出／停用时保持原合同。
- 配套界面增强 0.1.121 使用已有 Teams marker 复用全局单行输入与官方 MenuSurface；Git、模型、权限及统计进入菜单，关闭后原节点归位。菜单通过真实 aria-controls 接入工作台材质归属，不新增一套控件／发送器。本插件单独启用仍容纳官方完整输入。
- 本地 Codex 内置浏览器 1280×720 定向预览：真实 rc.5 InputBar／SessionInputShell、当前 ConversationDock 与两套 CSS、生成后的 EnhancedBar；外层视图和服务为夹具，不连接 DSH。无附件时浮窗 74px（标题 28、输入底座 46），plus／设置／发送位于卡片内且中心命中正确；展开正文后底座仍 46px，scrollTop=198 时不透字，无横向溢出，草稿保留。菜单包含原 Git 和统计，继承灰绿主题。布局附件夹具上置并自然增高，不代表真实上传。
- 证据：Codex 可视化目录 `team-floating-input-menu.jpg`（本地组件夹具，不随公共包提交）。最小检查：本插件编辑席位／拖动／切换用例 1/1、材质归属 2/2；配套界面增强菜单 2/2、生命周期 1/1、主对话 dock 12/12，合计 18/18。两插件重新生成客户端，语法／资源／diff 检查通过并重新打包核对。真实 DSH、上传／发送、审批、浅色主题及 Windows 仍待用户安装验证；未安装或重启客户端。
- 当前工作区缺少已声明的 fiber 且根 three 版本不同；本轮仅在本机工作区恢复 @react-three/fiber 8.18.0／three 0.180.0 的构建解析，临时依赖不进入源码或运行时路径，不修改知识宇宙的依赖。

## 2026-11-20：0.1.121 紧凑执行输入层级

- **根因**：compact 状态仍保留嵌入官方会话标题，且官方 composer 默认编辑区、统计 dock 和上下留白同时参与高度，导致输入区域明显大于 Codex 全屏侧栏。
- **改动**：`ConversationDock.tsx` 移除重复的「返回主控」整行按钮；`WorkbenchShell.module.css` 在场景作用域内把 compact dock 固定为 68px，拆成 28px 标题栏与 40px 输入控制带，隐藏嵌入标题、统计 dock、overlay 和模型文字，输入保持官方节点与操作。
- **验证边界**：仅改变布局和样式，不接管官方编辑器、附件、模型、权限、队列、审批、草稿、键盘或发送；真实 rc.5 客户端视觉、拖动和输入链路待用户安装验证。

## 2026-11-20：0.1.120 Codex 式执行输入层级

- **实现**：`ConversationDock.tsx` 将当前 Agent 选择器作为唯一视觉标题；状态点读取 `memberVisualState`，不使用静态 loading 装饰。展开态移除重复的身份卡、模型名，描述和进行中任务收进轻量上下文行。
- **rc.5 依赖**：继续复用 `conversation.content` 官方 slot；`data-composer-dock` 仅通过作用域 CSS 默认收起，`data-composer-seat`、`data-composer-card`、`data-composer-input` 仍保留，官方编辑、附件、模型、权限、队列、审批和发送语义不接管。
- **交互**：标题旁的 Agent 选择器负责切换，邻侧无文字 chevron 负责收起／展开；原标题拖动、面板 resize、最小化和草稿保持不变。标题拖动不触发收起。
- **定向检查**：`npm run build:client --workspace @gary/dsh-agent-teams`、`node --check plugins/agent-teams/client.js`、`git diff --check` 通过；完整测试受当前工作区断开的 `@deepseek-ai` 软链接阻塞，未计为通过。官方客户端视觉和真实 rc.5 输入行为仍待用户安装后验证。

## 2026-11-20：0.1.119 紧凑对话标题

实现：对话浮层标题左侧的成员选择器现在同时承担当前 Agent 标题和切换入口；移除重复的 `指挥台 + Agent` 标题组合、右侧成员选择器、标题 Tooltip 及底部「发送给 {name}」行。可续作子 Agent 的「返回主控」动作移到标题栏。紧凑模式隐藏 rc.5 官方 `[data-composer-dock]` 统计行，并保留官方输入卡片、附件、模型选择、队列、审批接管与发送语义。

代码检查：已完成 `git diff --check`；当前工作区缺少可解析的 rc.5 本地 SDK 链接，`npm run typecheck` 与 `node --test tests/ui.test.mjs` 被依赖缺失阻断，未将阻断误报为通过。需在 SDK 恢复后运行 `npm run check:pack --workspace @gary/dsh-agent-teams`，再核对最新安装包。

## 2026-11-19：0.1.118 修复进展解读

重启后打开有历史任务的工作台会自动解读。模型给已完成且无后续活动的任务返回 `now: null` 时，旧版把单项值强制当作字符串，导致整份解读校验失败，并把内部字段错误直接显示在页面。新版本明确允许单项缺少当前进展，不生成空行或虚构动作；总览和来源仍严格校验。无法解析或结构不符时显示可重试的解读提示，原始记录和官方状态不变。

`tests/brief.test.mjs` 使用 rc.5 模型运行时及测试适配器覆盖进行中／已完成混合任务、通信和来源保留、不写回官方状态、格式错误不落缓存。重启后使用真实模型的复验待安装完成后进行。

## 2026-11-19：0.1.117 场景对话气泡

旧 Agent 气泡带「办公室日常」或「角色随口说」标题，像状态提示。移除两个中英文标题入口，统一气泡正文、圆角描边、尾巴与阴影，保留加朵介绍、台词停留与真实活动优先级。桌面预览入口为 `?scene=work`、`?scene=cat`；不等同于 DSH 实机验收。

## 2026-11-19：0.1.116 加朵与办公室气泡

旧版猫咪气泡可能在尚未读完时被新日常动作遮掉，并在动作结束后短暂重现；工作台词与短休闲台词也只有数秒。现在共用 7 秒阅读窗口，猫咪说话时推迟新日常动作，真实入场或通信仍可打断且不会重新弹出当前句。靠近上缘时保留文案空间；毛线球动作向当前视角侧转。隐藏和减少动态效果继续停用装饰台词。

`tests/office-motion.test.mjs` 检查落稳后完整的阅读窗口、休闲停留和多角度下的玩球朝向；`?scene=cat` 为独立预览，不代表真实客户端已验收。

## 2026-11-19：0.1.115 顶栏成员状态

旧顶栏按优先级复用同一个数字，混合状态下「4 团队执行中」难以分辨人数含义。新版常显执行中与空闲人数（包括零）；未运行、空闲与已结束本轮计为空闲，等待用户、准备中和失败单列，不影响独立的任务完成计数。保留执行概览、任务板与墙上计时。

`tests/ui.test.mjs` 覆盖四执行一空闲、任务板入口、实时审批不计入空闲及全员失败。独立预览为演示数据；真实 DSH 客户端尚未安装验证。

## 2026-11-19：0.1.114 角色台词与运行工位

**触发与实现**：原工位只有打字姿势；新增运行屏幕向上滚动、键盘局部随动和桌沿扫光。纹理只生成一次，更新采样偏移，不逐帧绘制纹理，不另开逐帧循环。纯本地角色台词按真实视觉状态选用运行或空闲句，和休闲动作共用一个调度器，真实入场或通信打断台词，减少动态效果时仅保留静态工位反馈。没有模型调用、网络请求或会话写入。

**验证边界**：`tests/office.test.mjs` 核对状态门槛、成员轮换与双语角色文案。独立预览 `?scene=work` 可核对多工位、运行／空闲角色台词和静态灯；运行与空闲截图保存在 `dist/agent-teams-office-preview/workstation-*-0.1.114.png`。未安装或重启客户端，未做实机性能基准。

## 2026-11-19：0.1.113 鸭子休闲动作

**触发与实现**：旧版普通成员偏向喝咖啡，主控只会转椅招手。`ui/office-motion.ts` 将主控／子 Agent 分开轮换，并按工位保存各自的动作序号；`ui/OfficeScene.tsx` 复用原步态、工位和气泡，新增看板、窗边、沙发和工位旁的停留、动作及道具。入场、相关成员的真实通讯和非空闲状态优先；隐藏或减少动态效果时不播休闲动作。中英文气泡不写会话、任务或通讯；团子在鸭子表演期间仍活动，但不同时说话。

**验证边界**：`tests/office-motion.test.mjs` 覆盖主控与四成员交替、每只鸭子轮完本角色动作、不合格成员排除，以及 16 个普通工位和主控路线逐帧避让桌面与侧柜、停稳后发言、回座及道具收起。独立预览截图位于 `dist/agent-teams-office-preview/office-leisure-*-0.1.113.png`；未在 DSH 客户端安装验证。

## 2026-11-19：0.1.112 办公室猫咪团子

**触发与实现**：增加原创橘猫几何、步态、跳跃、趴卧与拨毛线球；路线连接沙发、主控桌、已有普通工位及咖啡角，每轮各类地点至多一次。中英文地点台词只进场景跟随气泡，不写会话、消息或任务；真实入场、通讯和喝咖啡动作优先，隐藏或减少动态效果时不续播。

**覆盖与边界**：`tests/office-motion.test.mjs` 逐步抽样往返轨迹、桌面避让和到达后台词生命周期。独立预览 `?scene=cat` 的 Chrome Playwright 截图与画布像素检查覆盖 1440×1000 的玩球、主控桌、普通工位、沙发、咖啡角与减少动态效果；两处桌面气泡与对应名牌不重叠。390×844 额外检查画布非空、首句气泡不出屏，不代表整个工作台移动端适配。证据在 `dist/agent-teams-office-preview/office-cat-*-0.1.112.png`。未安装或重启 DSH，实机尚待验收。

## 2026-11-19：0.1.111 场景进展文字

**触发与修复**：左上进展原有底板、竖边线、投影和悬浮提示，视觉上像独立提示卡。去掉这些样式，将摘要正文以 20–22px 的大字直接显示在场景上；摘要链接、键盘焦点、过期标签和相机布局保持不变。

**验证边界**：Chrome 桌面独立预览打开通讯面板后，左上摘要仍独立可读，不覆盖顶部计数或右侧通讯。截图见 `dist/agent-teams-office-preview/office-progress-text-0.1.111.png`。点击入口与过期语义由 `tests/ui.test.mjs` 的白话进展用例覆盖；未安装或重启 DSH。

## 2026-11-19：0.1.110 办公室日常

**触发与修复**：原角色长期按工作朝向坐在桌前。空闲时改为侧坐；随机选一位成员走侧道去咖啡机端杯再回座、在工位伸懒腰，或由主控滑动转椅向镜头招手。短气泡标明「办公室日常」，不调用模型、不写入真实通讯或任务。真实运行、审批、失败、入场和相关通讯优先；隐藏或减少动态效果时不补播，等待期间不新增连续渲染。

**覆盖与边界**：`tests/office-motion.test.mjs` 覆盖空闲门禁、真动作优先、抑制动画及 16 个普通工位往返路线避开桌面，检查端杯、气泡和回座。独立 Chrome 桌面预览 `?scene=break` 观察到空闲侧坐、成员在咖啡机前端杯和「来杯咖啡」气泡，双窗、进展、计时牌及浮动指挥台的位置保留。截图见 `dist/agent-teams-office-preview/office-coffee-0.1.110.png`。这不是 DSH 客户端实机验收，未安装或重启客户端。

## 2026-11-19：0.1.109 并排双窗

**触发与调整**：两扇窗分隔在背墙两端，用户希望恢复并排布局。两扇窗统一缩窄后置于门左侧，保留各自的窗框和短帘；计时牌移入原右窗区域，不改计时逻辑。渲染与取景共用窗户位置和宽度参数。

**验证边界**：复用 `tests/office-framing.test.mjs` 核对全景取景；Chrome 桌面预览确认双窗保留窄缝、未碰门框，计时牌与公告板和通讯台分开。证据见 `dist/agent-teams-office-preview/paired-windows-0.1.109.png`。官方客户端安装后仍需复验，未安装或重启。

## 2026-11-19：0.1.108 左上进展与墙上计时牌

**触发与根因**：团队摘要原来放在指挥台，被折叠或最小化时难以找到；官方会话状态只有运行标记，没有团队轮次起点。摘要移回办公室左上且保留过期文案。计时牌使用 rc.5 冷读快照自己的 `turn/start`、`turn/end` 及 `turnBoundary.openTurnStartSeq`，只合并与当前执行相接的轮次；忽略继承历史，不跨空档，不按任务状态或打开页面的时间计时。计时只更新数字牌，不刷新接口或重排相机。

**验证边界**：`tests/relay.test.mjs` 覆盖并行交接、会话自身事件边界、截断和停止；`tests/ui.test.mjs` 覆盖摘要入口与过期、无 WebGL 读数和审批等待。Chrome 桌面独立预览确认左上摘要、顶部计数和背墙数字牌同时可见，数字牌不遮挡挂钟与公告板。DSH 实机仍待验证，不安装或重启客户端。

## 2026-11-19：0.1.107 工作进展面板排版

有部分任务或通讯未纳入解读时，原工具栏中的范围段落抢占标题与按钮宽度，且与错误共用红色样式。标题、解读控制和任务管理留在工具栏，窄窗允许操作组整组换行；范围说明与真实错误独立于工具栏，只有后者使用警示色。`tests/ui.test.mjs` 的白话进展用例覆盖非零截断数与头部结构；不涉及解读契约、任务状态或通讯行为。客户端安装后仍需复验，本轮不安装或重启。

## 2026-11-19：0.1.106 浮动指挥台与通讯

**触发与根因**：对话展开改用靠右大面板，场景又在尺寸观察器中读取面板高度和宽度作为避让量，导致镜头缩放或偏移；通讯标题、筛选、解读和范围说明分占数行。

**修复**：镜头安全区只随场景视口变化，不再读取对话浮窗。指挥台和历史共用官方编辑器；标题短按、移动、缩放及最小化是独立操作。通讯标题行承载筛选和刷新，范围说明可在提示中查看，错误和消息原文入口不变。

**验证边界**：`tests/ui.test.mjs` 定向覆盖手势互斥、主控／成员草稿、最小化恢复同一编辑器及通讯筛选；`tests/office-framing.test.mjs` 覆盖取景安全区。Chrome 桌面独立预览检查了历史展开、浮窗移动与调宽高前后镜头不动。真实 DSH 安装、附件、审批、发送和模型未验证；未安装或重启客户端。

## 2026-11-19：0.1.105 适配 DSH 0.2.2-rc.5

保留 3D 办公室、角色身份色、标题栏拖动和唯一官方输入。新版类型检查发现任务板接受拖放时未先排除无内部来源；现在显式拒绝，保留任务 CAS 校验。严格类型、客户端和独立预览生成、70/70 测试通过。正式输入的附件、审批、队列及视觉待实机。

精确兼容门禁和包内入口已核对；验证分组见 [rc.5 适配记录](../../docs/dsh-0.2.2-rc.5-adaptation.md)。未安装、启停、重启或发布。旧验证仅供历史参考。

## 2026-11-19：0.1.104 输入框标题栏拖动

**触发与根因**：对话浮层由 CSS 固定锚定，标题栏没有移动操作。仅非按钮区域接收主指针按住拖动，位移不足 4px 不移动；移出标题栏仍由捕获的指针控制，释放或取消后结束。位置按工作台可移动范围计算，保留顶部导航空间；不重建官方编辑器。镜头保留默认输入占位，不跟随浮层位置变化。

**验证**：类型、客户端生成、语法检查及 3 项既有定向测试通过。Chrome 1766×1144 与 981×853 本地预览观察单击不动、拖动方向与距离、边缘限制及缩窗后仍能拖动；紧凑、展开态拖动中镜头各自不变，选择成员菜单、展开／收起及同一草稿正常。证据在 `dist/agent-teams-office-preview/drag-0.1.104/`。真实 DSH 与 Windows 未实测，未安装或重启客户端。

## 2026-11-19：0.1.103 成员名牌辨识

**触发与根因**：工作进展将负责人当作低权重辅助文字，场景名字也未使用身份色；现有调色在每个角色第 5 人时开始循环。复用原成员色阶扩展配色，场景名字为 13px 粗体配深色底板，进展负责人为 14px 粗体配同色色点。主控固定暖金；任务状态及场景状态保持独立，不从颜色推导状态。

**验证**：类型、正式客户端生成与语法检查通过。2 项定向 UI 检查覆盖真实归属优先、缺失 ID 不冒认、增员／重排不改已有颜色及原任务阅读流程。Chrome 1766×1144 独立预览核对深浅主题的任务负责人与场景名字颜色一致；17 人场景的 17 个名牌颜色各异、在视口内且演示名字未截断。证据在 `dist/agent-teams-office-preview/names-0.1.103/`，不提交原始证据。正式 DSH 与 Windows 未实测，未安装或重启客户端。

## 2026-11-19：0.1.102 材质与官方输入完整性

**触发与根因**：用户指出面板平、输入难看，要求复用 DSH 原生功能。正式插件已经通过 conversation.content 工厂复用原生会话，但独立预览使用简化 textarea；旧外壳的深色输入凹槽、硬底投影、compact 背景覆盖与外扩 focus ring 造成割裂／双框。另有三处功能／主题风险：CSS 强制隐藏指令 ghost hint；compact 固定高度与 overflow 裁切原位候选；原生 portal 菜单／弹窗在工作台外丢失主题继承。

**改动**：灰绿涂漆连续受光与柔和投影贯穿浮窗／按钮／名牌／原生输入；木色主操作。移除 inset 凹槽和硬底边，composer 仅保留单层 1px 焦点提示；修复 compact 材质覆盖。保留官方工厂、local views 与唯一输入席位，恢复原生 hint；解除过小的 42%／280px 高度上限，保留长文字自身滚动与原生工具栏换行；data-trigger-menu 开启时只解除外壳裁切。原生 portal 菜单按实际 aria-controls／CSS anchor 链获得局部 palette，卸载恢复且不影响无关菜单；不观察场景逐帧 style。弹窗正文显式继承同一材质的文字语义色。

**合同核对**：精确 0.2.2-rc.2 的 ConversationContent 将 conversation.input.dock、conversation.composer.bar 和 conversation.composer 接管链放在同一 composer seat，compact 只覆盖 views；InputBar 保留附件校验、官方键盘、IME、命令／引用、权限／模型／plan、context、stop／send。插件本轮不改这些事件、Slot 或 Host 请求，参数 ghost hint 由官方处理组合输入。本地预览直接打入官方 InputBar／DraftEditorRuntime／MenuView，新增 Lexical 0.49.0 仅开发依赖，正式 client 仍从宿主获取官方组件，没有打入预览／Lexical。

**检查**：正式 typecheck、build:client、node --check 与 diff 检查；既有 ui.test 23/23（Slot／草稿／唯一席位等插件合同，使用测试工厂，不等同真实宿主）；菜单归属 2/2（aria-controls／CSS anchor、嵌套、无关菜单隔离及释放）。首次类型检查发现 NodeList 非迭代配置，改为 Array.from 后通过。资源与安装包记录随最终交付核验。

**桌面预览**：1280×720 实际观察原生输入、五成员混合状态、展开／收起、Enter 本地发送、主／子独立草稿及切换任务／通讯；原生命令候选超出紧凑输入区仍可见。确认弹窗首轮发现深色正文黑字，显式 palette 文字色修复后复查。最终截图及尺寸观察保存在 dist/agent-teams-office-preview/materials-0.1.102/，不提交原始证据。

**边界**：预览模型／权限菜单为官方通用 Menu 承载本地选项，真实模型选择、文件上传、引用解析、审批／队列、运行中停止／插话及子会话权限，只有源码合同核对，尚未在官方 DSH 实机验证；不能声称全功能实际验收通过。未安装、升级、重启 DSH，Windows 未验证；本轮也不扩大为场景动画、17 成员或全业务回归。

## 2026-11-19：0.1.101 墙面层次与场景细节

触发：墙面物件零散、低矮，房间缺少完整室内层次。根因是窗门、公告板和柜子高度接近、彼此独立，丰富程度不足。

改动：窗门加高，窗景增加短帘／窗格／窗沿绿植；公告板扩展为三张规整纸页，与挂钟、下柜成组；通讯区使用高背板／搁架，左墙补高书架与原创几何山景画，连续护墙板与顶部细线统一层次。两个壁灯取代两个吊灯，灯光数量、阴影贴图规格和昼夜逻辑不变；新增静态几何，不引入依赖或外部素材。任务／挂钟键盘代理与设施实际边界同步，取景包含下柜前沿。主控区、成员布局、入场路径与真实状态合同保留。

本地预览：1700×1043与恢复后的1280×720观察单主控／五成员混合状态，墙面分区、窗门高度、画框、高书架和设备柜正常呈现，宽敞主控区与四个子工位清楚可见。执行概览打开／更新演示解读／关闭已验证。浏览器连接中断后已恢复本地服务并重新验证：点击实际公告板打开任务浮窗，点击通讯设备打开通讯浮窗，点击挂钟展开日期并用Escape收起；五人旋转后全部工位仍在画面内，恢复全景正常。证据dist/agent-teams-office-preview/walls-0.1.101/包含single-1280.jpg、five-1280.jpg、rotated-1280.jpg、final.jpg与observations.json；before.png仅供修改前对照。981窄桌面和17人画面未完成本轮复验，旧版证据不作为本轮通过。

代码检查：类型检查、正式client／独立预览生成、取景与旋转数学用例2/2通过；本插件及shared共86文件无LFS指针，git diff --check通过。浏览器与数学检查分别记录，不代表真实DSH行为。安装包19文件已与源码逐字节核对，版本0.1.101与精确rc.2门禁正确；摘要另存dist核验JSON。真实DSH加载／发送／审批／模型与Windows未验证；未安装、启用、重启、提交或发布。

## 2026-11-19：0.1.100 实际家具布局与主控空间

触发：用户指出0.1.99只移动HUD，没有解决工位和墙面物件集中左上角，主控仍挤在墙角。根因是固定两列纵深扩展、主控紧贴左后角，以及沿短墙段堆放的设施；自动取景按整体高度拟合后，宽屏两侧空间进一步闲置。0.1.99的界面信息收敛保留，本轮直接更改房间实际坐标与家具尺度。

实现：主控移到(-2.2,.4)，桌面宽3.05→4.05、地毯3.5×2.8→4.8×3.9，侧柜加长并保留高背椅／台灯／木色。子工位按四人两排分组，第一组位于x=3.6／8.4、z=-.3／3.75，后续先右扩再前扩；成员slot固定，增员不重排。公告板移至背墙中央，窗户、挂钟、通讯柜横向分布，休息区独立留在主控前侧。officeFixtures作为实物、DOM键盘代理与取景共享位置，修正此前设施位置分散硬编码；不新增依赖、素材、常驻面板或模型调用。

取景分别计算设施实际边界而非整个后墙空盒，覆盖扩大的主控地毯与侧柜，保留正交setViewOffset、旋转限制和输入避让。入场沿后墙横向通道进入各列侧边过道，再从椅子侧面落座；实际路径长度同时用于时长与采样，不横穿其他列桌面。状态／任务／通信来源、权限、官方编辑器和草稿合同不变，动画不写运行状态。

检查：精确rc.2类型检查、正式client及独立预览生成通过。既有office／office-motion／office-framing共9项和UI23项合计32项通过；取景覆盖宽窄、多人数、安全区及旋转边界，入场原用例扩充为16名子成员逐段采样并避让17张实际桌面。首次取景测试因测试相机仍引用已移除depth变量失败，修正为以实际焦点包围盒中心lookAt后9项通过。未重复全插件或全仓测试，没有构建完整Harness。

本地IAB：1700×1043查看单主控和五成员混合状态，主控从角落移出并明显宽于普通工位，四个子成员位于中部和右侧，墙面设备横向展开；17成员扩展为四列四排，可见全部成员。1280×720验证五人／17人和旋转，981×853检查五人默认构图、统计避让；无页面横向溢出，单canvas与textarea。实际点击新位置的公告板打开任务、右侧收音机打开通讯、加宽主控侧柜打开原lead对话；恢复全景及窗口后保留五人预览。证据dist/agent-teams-office-preview/space-0.1.100/包含single、five-wide、five-1280、five-981、seventeen-1280、expanded、rotated-1280及observations.json。以上只代表本地演示，用户对最终空间感仍以实际观看为准。

边界：未安装、重启、中断DSH，真实宿主／发送／审批／队列／模型与Windows未验证。精确DSH0.2.2-rc.2不变；不提交、推送或发布。资源仅定向检查本插件与shared，其他插件既有LFS缺失不扩大处理。

## 2026-11-19：0.1.99 构图与信息收敛

触发：用户反馈所有内容堆在左上角。根因是标题、统计、进展卡层叠，靠左的主控及公告板进一步集中视觉重心；五人成员工位横距偏紧，默认镜头较侧。

调整：将进展卡并入底部指挥台的一行摘要，点击仍打开完整执行概览，保留未整理、整理中与过期语义；删除常驻右侧通信卡，原场景通讯台／通讯浮窗保留。统计改17px数字、顶部居中，1100px以内另起一行避让导航。普通工位首列x=.35、列间距3.9；默认镜头更正面。主控位置、角色身份、唯一官方编辑器、草稿、权限与真实状态连接不变，家具／消息／入场／名牌仍共用officeLocation。

最小检查：精确rc.2 TypeScript通过；既有office-framing、office-motion与ui合计29项通过，覆盖自动取景／旋转边界、入场及草稿／浮窗／状态内容。正式client与独立预览生成通过，没有重复全套或构建完整Harness。UI过期摘要断言跟随新的指挥台位置，没有新增镜像测试。

本地IAB 1280×720与981×853桌面：查看单主控、五成员混合运行／等待／失败／结束、17成员全景及空地拖动旋转；底部摘要打开原概览，演示更新后文字保留，展开收起对话草稿不丢。实际点击Canvas公告板打开任务，通讯台打开通信，关闭后回到场景；单canvas／textarea，无页面横向溢出。窄桌面统计另起一行，正常窗口居中。恢复临时视口、清空本轮演示草稿，保留五成员预览。证据dist/agent-teams-office-preview/balance-0.1.99/含调整前画面、多人／窄窗口／对话截图和observations.json。单人仍保留靠墙主控与其右侧通讯设备，不将主控搬到普通工位。

边界：全部浏览器数据为独立演示，不连接DSH；真实宿主、发送、审批、队列、模型及Windows未验证。本次仅本地改造与打包，未安装、重启、中断、提交或发布。全仓资源检查的其他插件LFS缺失沿用0.1.98记录，本次仅扫描agent-teams与shared资源，不改无关插件。

## 2026-11-19：0.1.98 本轮自测与优化

触发：用户要求覆盖画面、交互、内容、动画及真实状态连接自测，适度增强趣味性。本轮保留独立主控区、全景、昼夜、任务和通信实物入口、唯一官方输入、权限、队列和精确 rc.2 门禁。

发现与修复：①全体失败曾显示团队待命，运行中团队也不直接展示失败数；改为真实状态计数并优先展示待用户／失败成员。②缺少 AI 解读时任务只叫“某某的任务”，无法辨认；改为真实标题，解读存在且 revision 匹配时优先白话名称。③新记录到达而模型限频时，旧摘要还叫“此刻”；改标上次整理，旧任务版本摘要失效。④任务／通信／概览浮窗后方露出半截通信提示；阅读时收起重复提示。⑤信封造型与工位屏幕沿用办公室材质，用真实事件提供更明确的反馈；隐藏纳入动画关闭条件。

底层链路核对：官方 subagent 目录→directoryMembers／presentTeam→bridge→TeamAction→memberVisualState→名牌／动作／计数。官方 ui-session 的 running 明确值覆盖 HTTP 快照；pendingInteraction 优先于运行；completionUnread 只表示主视图外观测到的停止未读。failed 来自官方成员阶段／目录诊断，不是任意工具报错；不能从 running=false 或工具失败推断任务失败。任务完成仅用 task.status；通信 queued/delivered/received/recorded 分别取真实日志、收件箱与会话记录，不从信封到达或收信手势推断已读／执行。Host、官方团队与 LlmRuntime 的真实模块配合测试 Adapter 的合同测试不等于真实客户端或真实模型执行。

验证：类型检查、正式 client 与独立预览生成通过；串行执行本插件全套 67 项测试通过，含新增失败可发现／优先级／任务可读性和过期版本摘要回归，已有权限、取消、CAS、Lead 让轮、通信、官方 Host／模型合同、时钟、入场、旋转取景测试保留。初次默认并发全套中 UI 进程异常退出且没有断言详情；UI 单独 22 项通过，最终串行全套 67 项通过，进程退出原因未确认，不作为产品通过证据。未运行全仓测试或完整 Harness 构建。

本地 IAB 桌面演示：单主控→增员建造和落座；混合运行／审批／失败／本轮结束；任务完成计数与轮次结束区别；白话任务和通信原文展开；主控及成员草稿分离、切页保留；实际 Canvas 公告板／通讯台点击；阅读时重复提示 display:none；17 名成员、981×853 窄桌面及旋转；减少动态效果时 data-animated=false、17 名牌均在视口；昼夜切换和系统时钟独立。源截图、状态快照及信封连续采样帧位于 dist/agent-teams-office-preview/qa-0.1.98/，验收矩阵见 docs/agent-teams-office-qa-0.1.98.md。素材为既有原创几何，未引入第三方依赖或资产。

边界：以上浏览器数据均为本地演示，不连接 DSH；当前安装中的真实客户端发送、审批、长任务、模型摘要遵循及 Windows 未验证。未安装、重启、中断、提交、推送或发布。

## 2026-11-19：0.1.97 主控办公区辨识与工位分区

触发：用户指出子Agent增多后与主Agent混在一起，询问主控办公桌／区域能否明显区分。根因是主控和普通成员使用完全相同的桌椅地毯，首排处于同一纵深，只有名字／帽子／衣服可区分。

实现：保留主控靠墙位置(-3.65,-1.75)，主控按真实member.role绘制加宽深木桌、低侧柜、暖色独立地毯、铜色台灯、高背扶手椅、文件与小型桌面模型；普通工位第一排从z=-1.75移至.85，形成2.6世界单位的纵深错位和过道，后续按原3.25间距扩展。成员身份与slot分配不变，入场／消息／名牌共用officeLocation；扩大主控包围盒覆盖地毯／侧柜，不独立硬编码动效坐标。原有灯光数量、官方状态、点击／对话／任务合同保留，无新增依赖、贴图、外部资产、模型请求或常驻UI面板。家具为原创既有Block／Rod等组合，按现有场景释放。

最小检查：精确rc.2 TypeScript、正式client与独立预览生成通过；既有office3项、office-motion4项、office-framing2项共9项通过，覆盖工位身份、状态／任务归属、增量入场、到位一致性、宽窄与多成员取景和旋转穿帮。取景用例的深度计算同步新普通成员纵深。未新增镜像测试、重跑全套或完整DSH构建。日志 `/tmp/gary-team-office-research/0.1.97-{types,contracts,client,preview}.log`。

当前内置浏览器1421×877与981×853桌面：查看单主控、五成员和17成员全景／旋转。对照普通浅木桌／灰绿地毯，主控深木L形轮廓与暖色地毯形成独立区域，过道留在首排前；没有为区分角色增加标题条／面板。17成员默认及旋转后均在窗口内，17个名牌visible；窄窗五成员可见，无页面横向溢出，单canvas。实际点击主控侧柜打开lead对话，收起仍为原主控；未发送消息。延续原建造／入场动画，截图不替代连续动作测试，路径由原定向测试约束。当前预览日志未捕获error／warn。最后恢复正常桌面视口、收起对话，保留五成员可交互预览；证据 `dist/agent-teams-office-preview/lead-zone/` 包含6张截图和observations.json。

边界：本轮仅本地演示、类型和定向合同检查；未安装／重启DSH，未验证真实官方输入／审批／队列／模型／消息或Windows。仅精确DSH 0.2.2-rc.2，不扩展兼容；没有提交、推送或发布。实际审美是否满意由用户判断。

## 2026-11-19：0.1.96 旋转遮挡、墙顶穿帮与取景中心

触发：用户要求自行查看当前内置浏览器旋转后的异常画面。先保留当前画面再复现，左墙横穿主控工位，名牌仍悬在墙上。根因：0.1.95仍允许负方位角，延伸墙体可处在相机与成员之间；取景平移相机和controls.target，改变旋转中心，change只invalidate而未重新拟合。进一步检查大俯视角发现近裁面与32高墙顶会露出墙外地板；单独改近裁面仍不能解决墙顶，边界用例也发现17成员时墙长不足。

实现：方位角最小值改为.12，保持从室内侧观察；世界旋转中心取物件和工位包围盒中心，fitOfficeView返回投影窗口偏移，使用setViewOffset让位于输入／对话，不再平移相机与target。change监听按当前朝向重新计算zoom和投影，不调用controls.update，避免重入／累积偏移；卸载释放监听与controls。墙体延伸为400高／长，正交near=-600、far=150，屏幕角落射线不越过墙顶或近裁面。沿用原两面墙与几何／材质，不增加mesh、依赖、资产、模型请求或永久渲染。

最小检查：精确rc.2 TypeScript、正式client与独立预览生成通过。office-framing定向2项通过：原24组桌面／人数／安全区组合，及宽窄桌面×1／5／17成员×方位／俯仰边界及往返、重复计算，覆盖288次旋转拟合；断言安全区、世界相机不被取景移动、墙不遮焦点，四个屏幕角落命中室内表面且不见墙外地板。未重跑无关UI／Host／模型套件或完整客户端构建。日志 `/tmp/gary-team-office-research/0.1.96-{types-final,client,preview-final,framing}.log`。

用户当前内置浏览器1421×877与981×853桌面：单主控原故障角度修复；五成员四个极限角均保留五名角色与名牌，家具比例／灰绿墙面／木地板与原风格一致，俯视不再露出墙外地板。17成员默认全景及右侧俯视均看到全部工位，17个名牌visible，无横向溢出；人数多时工位自然缩小。宽窗展开对话旋转仍避让，窄桌面旋转后五人可见；同一草稿跨展开／收起、旋转与resize保留，单canvas／单textarea。实际canvas点击公告板和通讯台打开原抽屉；放大、旋转与恢复全景正常，未误开成员面板。最终清空本轮演示草稿、恢复临时视口、收起浮窗并保留五成员预览。当前日志中未捕获error／warn。证据 `dist/agent-teams-office-preview/rotation/`：修复前截图、最终边界／17人／对话／窄桌面截图及observations.json。

边界：全景容纳不等于任意手动放大后仍显示全员；窄窗口展开对话仍按既有规则浮层覆盖。全部浏览器数据为本地演示，未连接DSH；真实客户端、官方审批／队列／模型／发送及Windows未验证。保留精确DSH 0.2.2-rc.2门禁；未安装、重启、中断、提交、推送或发布。

## 2026-11-18：0.1.95 场景铺满与容器自适应取景

触发与根因：用户指出场景周围大片黑色空白，希望办公室铺满插件并随可视窗口适配。旧场景是固定宽度的独立底板，外层地面近黑色；相机使用15×12经验值缩放，未按工位和物件真实投影范围计算，也未测量输入遮挡。仅采用cover会裁掉成员和交互物件。

实现：原木地板与灰绿墙体延伸到视口外，去掉岛状底板及外围黑地面；一张原创Canvas重复纹理替代逐块地板，颜色及木板节奏沿用原场景，不增加外部资产或依赖，纹理随createAssets释放。office-framing将工位、任务板、通讯台和后墙物件投影范围拟合到容器安全区，不拉伸模型。R3F容器尺寸变化重算，ResizeObserver测量真实对话输入尺寸，卸载disconnect；零尺寸不算。宽窗展开对话让位，低于1280px时使用浮层覆盖而不挤成小模型。手动缩放围绕安全区中心，旋转朝向在resize时保留，恢复全景按当前窗口重算。进展提示上移24px，避免占用lead名牌的点击区域。昼夜、时钟、角色、任务/通信、权限和唯一官方编辑器合同不变。

最小检查：TypeScript、正式客户端与独立预览生成、git diff --check通过。新增一项真实数学边界测试，覆盖4组桌面宽高×4种人数及宽窗对话避让共24种取景组合，断言所有焦点位于安全区、至少一个方向贴合安全边界、重复计算不漂移及手动放大中心稳定；既有办公室/草稿/物件UI定向3项通过，合计4项，不重复全套。日志 `/tmp/gary-team-office-research/0.1.95-{types,framing,ui,client,preview}.log`。

Chrome桌面1680×838、981×853、1366×650：画布与可视区域宽高一致，单canvas，收起对话的默认全景中五名成员名牌均可见，无页面横向溢出；墙地面连续覆盖整个窗口，家具和角色保持原比例/灰绿木色风格，默认全景保留工位和主要物件。窄窗对话按需覆盖，宽窗对话左侧可见全部工位；输入草稿经展开/收起和多次resize保留，最终清空本轮演示草稿。实际canvas命中公告板/通讯台并打开对应抽屉；放大及拖动旋转改变投影，恢复全景后画面正常。证据 `dist/agent-teams-office-preview/adaptive/` 中5张截图与observations.json。临时视口已恢复，保留可交互预览。

边界：本轮仅本地演示和数学/组件定向检查，未执行真实DSH侧栏开合、实际官方输入/审批/模型/发送或Windows验证，也未重跑昼夜/全员状态/性能回归。素材仍为原创几何和程序化纹理，不增加持续渲染。仅精确DSH 0.2.2-rc.2；未安装、重启、中断、提交、推送或发布。

## 2026-11-18：0.1.94 昼夜与系统挂钟、流程自测

触发：用户要求按当前时间展示窗外昼夜、场景内放真实系统挂钟，并明确授权设置目标、完整自测及修复发现的问题。本轮以既有原创低多边形办公室、灰绿哑光家具和暖灯为基础，不引入素材、依赖、天气、定位或新增模型请求。Great UI 目录本轮HTTP 200，没有适用的3D光照组件，继续使用现有Three／R3F。

实现：office-time按本地作息连续插值day／dusk／lamp，午夜连续；OfficeEnvironment复用原灯光数量及单张1024阴影图，仅时段变化补最多1.2秒帧，减少动态效果即时切换。OfficeTime每30秒边界校准，隐藏／停用暂停，恢复／focus重读，卸载清理；不为时钟开启永久帧循环。原创墙钟含12刻度及真实时分针，时针包含分钟，点击／键盘打开24小时日期时间，Escape／外点击关闭。演示四时段只覆盖光照，钟面始终使用系统时间；正式任务／通信／输入合同未改变。

修复：首轮夜间过暗，增加柔和半球／方向补光，保留夜色窗外与暖灯；此前状态巡检发现981px宽度通信摘要遮住tester，移到右上空白；挂钟读数向左偏移，实测与通信摘要矩形交集为0。独立预览压缩消除生产分支DCE问题；场景切换时旧摘要标记“有新记录待整理”，不再无标记展示。后两项仅独立预览逻辑，不改真实模型或Host。

检查：TypeScript、正式客户端与独立预览生成成功。office／office-motion／message-motion原有9项、新时间3项、UI定向5项最终共17项通过；覆盖全天／午夜连续、本地时针、半分钟对齐、隐藏／停用／恢复／focus／卸载、预览不改时间、唯一编辑器、草稿、物件链路、原文和增量入场。首轮时间测试浮点严格相等失败，改1e-12容差后仅定向重跑3项通过，失败日志保留。日志 `/tmp/gary-team-office-research/0.1.94-{contracts,time-recheck,ui,types-delivery,client,preview-delivery}.log`。没有全仓测试或完整DSH构建。

官方Chrome桌面1680×838及981×853：四时段实际截图；钟面不跟演示时段走；挂钟鼠标／Enter打开、Escape／外点击关闭。十场景巡检包含单主控、并行、启动、等待审批、任务完成、本轮结束、失败、17成员、空团队及状态混合，均检查单canvas／clock与页面无横向溢出；17人仅语义核对，不宣称全部角色视觉验收。夜间新增成员146帧约4.37秒，39帧抽样GIF展示工位展开、进门、过道走位和落座。三次演示通信覆盖主控→开发、开发→主控、设计→开发，计数3→6，更新解读与原文可见。主子草稿经收起／展开、任务和通讯切换保留；实际公告板／收音机点击打开对应抽屉，相机放大与恢复。任务创建→developer分派→详情→编辑保存→确认删除，数量2→3→2；完成/失败另由场景投影核对，不添加人工完成入口。减少动态效果切白天即时更新，animated=false；已恢复媒体与正常桌面视口。

静止性能：全员结束场景118.04781秒，ScriptDuration增量0.272096秒、TaskDuration增量0.401499秒，LayoutCount2、RecalcStyleCount11。仅本机独立预览参考，不代表跨机器FPS、实际客户端性能或无内存泄漏。证据 `dist/agent-teams-office-preview/daylight/` 包含四时段拼图、10个截图／GIF、observations.json、idle-metrics.json、report.md及manifest；图集10个图片／GIF均实际加载。`http://127.0.0.1:4186/daylight/` 与可交互预览保留。

边界：全部浏览器数据及通信是本地演示，未连接DSH；实际官方客户端、真实模型解读／审批／队列／发送和Windows未验证。仅精确DSH 0.2.2-rc.2，未扩展rc.3兼容；没有安装、重启、中断、提交、推送或发布。

## 2026-11-18：0.1.93 工作进展密度与滚动

触发：用户圈选工作进展浮窗上方约158px，指出大量空间被浪费。根因：标题／解读状态／任务数量各占一行，叠加stamp与journal的padding、caption默认段落margin；任务浮窗还同时设置top和bottom，单任务也被撑满侧边。通信已有按内容收缩规则，但任务未复用。

实现：任务BriefStamp改用现有compact形式并并入标题工具栏，时间在Tooltip中，仍显示整理中／过期／错误／遗漏信息；不删除这些真实状态。标题行44px，数量与筛选保留一行。FieldJournal去掉顶部padding和caption默认margin，减小条目间距；补充字段以72px标签列＋正文同行呈现，正文14px与标题16px保持。任务浮窗沿用通信的bottom:auto和max-height上限，短内容自然收缩。新增drawerContent作为任务正文的唯一滚动区，标题不参与滚动，避免透明sticky标题与文字重叠；任务管理和详情仍走原路径。没有修改模型、消息、任务状态、权限或官方输入合同。

最小检查：精确rc.2 TypeScript、生产客户端与独立预览生成、git diff --check通过。日志 `/tmp/gary-team-office-research/0.1.93-{types,client,preview}.log`。纯布局改动不新增测试、不跑全仓回归。

Chrome以用户截图对应的桌面981×853观察最终预览，之后恢复正常窗口尺寸。单任务：浮窗高211px、首条任务前79.5px，对照原截图约549px与约158px；clientWidth=scrollWidth=470，无横向溢出。标题、解读、刷新、管理和关闭同一行，数量与筛选为紧凑第二行，连续灰绿材质与场景保持一致。截图 `dist/agent-teams-office-preview/office-progress-compact.jpg`。切并行演示、更新解读、查看所有任务后5条记录完整保留，浮窗上限545px，正文clientHeight501／scrollHeight692，滚到191px可见最后reviewer记录；标题top仍78／height44，正文clientWidth=scrollWidth=455。截图office-progress-scroll.jpg。任务管理仍能显示搜索、新建、状态筛选及真实演示任务；没有执行创建或派发。

仅本地演示，不代表正式DSH、真实模型／摘要错误与遗漏、Windows或全部任务详情实机验收；真实宿主及异常状态视觉仍未验证。保持精确rc.2门禁，未安装、重启、中断、提交或发布。

## 2026-11-18：0.1.92 统一对话对象选择器

触发：用户认可所选 Agent 的头像，要求“主控＋选择成员”收敛为一个 select。原先主控是独立按钮，子成员另用选择器，占用重复入口；只选子成员时当前头像回显也与主控入口分离。

实现：ConversationDock 只保留一个 TaskOwnerChoice，列表使用真实 view.members，主控显示“主控”、其余显示成员名，头像角色／色阶／状态来自原有映射与官方 sessionStatus。回调仍调用原 onMember；复用官方 Menu／Button 和局部材质主题，不增加依赖或自行实现键盘菜单。删除旧 leadRecipient／childRecipient／attentionDot 样式；选择器头像为24px，与紧凑输入栏协调，给长名称保留宽度约束。不自动发送消息，不改变编辑器席位、草稿和不可续作限制。

最小检查：精确 rc.2 TypeScript、生产／预览生成通过；复用“固定对话栏默认主控”用例，更新原主控点击路径为打开选择器再选主控，并断言只有一个接收人入口。定向1/1通过：原编辑器唯一性、主／子草稿恢复、单次成员只读仍成立。日志 `/tmp/gary-team-office-research/0.1.92-{types,client,preview,dock}.log`。不运行全量测试。

Chrome桌面1766×1144：单主控时回显头像＋主控＋下拉标记；切并行演示后同一菜单包含主控及四名成员，当前项有勾选。选择 developer 后头像、名称和对话目标同步，收起后仍使用同一选择入口；Escape关闭菜单并返回选择器焦点，DOM recipientButtons=1。原位置对照底部输入和场景柜体，连续灰绿受光面保持一致，菜单向上避让输入区，无重复按钮和双框。截图 `dist/agent-teams-office-preview/office-recipient-select.jpg`。原切换成员会展开对话的行为保留。

预览仅演示，不能替代实际 DSH 输入／审批／队列和真实模型验证。正式 DSH、Windows、空团队禁用和超长姓名未实机覆盖。仅支持精确 rc.2，未安装、重启、中断、提交或发布。

## 2026-11-18：0.1.91 通讯物件可发现性

触发：用户认可公告板打开任务面板，但询问通信面板能否对应场景物件。根因是既有咖啡柜收音机过小，且与日常摆设混在一起，通信入口用途不明确。

实现：原地将收音机改为桌面通讯台。沿用原创 Block／Rod／Ball 几何和共享哑光材质，放大机身，加入独立底座、话筒、天线、扬声器和发光的静态消息符号；挪开杯子、删除台面小盆栽以留出设备空间。同步键盘代理投影位置。保留 object:messages、OfficeHotspot 高亮／点击及原通讯浮窗，不增加导航按钮、数据请求或依赖。静态屏幕不表示已读、计数或虚构通信事件，成员与任务合同未修改。

最小检查：精确 rc.2 TypeScript、生产客户端和独立预览生成通过，日志 `/tmp/gary-team-office-research/0.1.91-{types,client,preview}.log`。本轮仅设备几何和定位变化，不新增镜像测试，不执行全仓回归。

Chrome 桌面 1766×1144 原位置对照咖啡机、柜体和书架：设备有清晰独立轮廓，底座落在柜面内，话筒和天线可辨认，灰绿与木质环境一致；屏幕只占小面积。鼠标实际命中 canvas 中机身，data-office-highlight 为 object:messages，整台设备提亮；点击后通讯浮窗出现“全部通信／成员之间还没有消息”，关闭并移出恢复，highlight 清空。截图：`dist/agent-teams-office-preview/office-radio-station.jpg`、`office-radio-hover.jpg`、`office-radio-panel.jpg`。未以隐藏文本代理代替实体命中。本轮未重测全部相机角度、键盘与拖动，复用现有交互实现。

预览为演示数据，不能替代官方客户端、真实模型、真实通信和 Windows 验证。精确 rc.2 门禁保留，rc.3 未适配；没有安装、重启或中断 DSH，没有提交、推送或发布。

## 2026-11-18：0.1.90 面板整面材质与简化名牌

触发：用户认可场景材质方向，但指出按钮如有两层边框，面板是“原平面正文＋场景边框”而不统一；并要求名牌只显示 Agent 名字和状态。根因是 0.1.89 同时叠加 5px 斜面外框、内描边、底部投影、木色标题分割和独立正文底色，按钮也同时有边框与 inset 阴影。该视觉方案已被本轮取代，后续不按防回归恢复。

实现：移除厚框／内描边／标题分割；面板、菜单、标题和正文共用整面的柔和灰绿受光材质，用一处底侧投影表达厚度。按钮无边框、仅轻微受光与底影，输入无常驻描边、仅保留内凹及临时 focus outline。任务阅读区以留白代替逐条分隔。使用现有 CSS 和官方 className／token／composer 卡片作用域，不新增依赖、纹理图片或全局控件覆盖；删除已无用途的斜面变量。

名牌删除 stateMark DOM／CSS 及全部播放、完成、失败等符号；不再在 hover 扩展任务摘要。每个名牌只有名字与真实状态两个子元素；状态文字色辅助辨认，aria-label、点击原会话、角色 hover 和真实状态动作不变。任务与通信数据、官方输入席位、权限和派发合同均未修改。

最小检查：精确 rc.2 TypeScript、生产客户端和独立预览生成、git diff --check 通过。日志 `/tmp/gary-team-office-research/0.1.90-{types,client,preview}.log`。这是外观与重复标记删除，不新增镜像测试，不运行全仓测试或完整客户端构建。

Chrome 桌面 1766×1144：单主控对话、任务浮窗与底部紧凑输入已查看。对照场景柜门／墙面的暖灰绿，标题、正文及输入底座现在是连续涂漆面，不再出现木色条和双线框；导航仍用木色强调当前项，正文对比与原字号保留。DOM 测量对话、导航、输入及名牌 border=0px；对话 clientWidth=scrollWidth=470。名牌文本 lead／运行中、children=2、i/svg=0；输入 focus outline solid，输入／清空可切换演示发送的 disabled 状态，未点击发送。截图 `dist/agent-teams-office-preview/office-soft-surface.jpg` 为本轮展开对话证据。任务抽屉与收起后的输入在同一最终预览观察，未另存截图。

预览明确为本地演示，不代表实际官方 composer／审批／队列／模型／发送；真实 DSH、Windows、浅色、减少动态效果及全部角色状态未实机覆盖。精确 DSH 0.2.2-rc.2 门禁保留，rc.3 未适配；没有安装、重启、中断、提交、推送或发布。

## 2026-11-18：0.1.89 工作台材质统一

触发：用户圈选成员名牌、右侧对话面板和顶部导航，要求输入框及全部工作台 UI 具有场景画面的质感。原实现只有颜色映射，薄线边界、平面按钮与家具的厚度和光照不一致。统一使用灰绿涂漆框体、左上亮边／右下暗面、木色标题栏和内凹输入；不在正文叠加纹理。名牌保留姓名、状态符号及状态色，按钮反馈改变阴影／亮度而不位移，裸图标仍保持无外框。紧凑输入与展开对话继续使用原官方编辑器。

实现范围：WorkbenchShell 的局部材质 token／显式 materialButton、materialInput／官方 data-composer-card；TeamOffice 的名牌与镜头工具框体。Button／Input 继续通过官方 className API，Menu 使用 listClassName 将 palette 与材质放入真实 portal 列表（原仅给 anchor wrapper 导致弹出菜单无法继承主题）；Modal 仅自身 palette 作用域。没有使用全局 button／input 选择器、修改 node_modules、增加依赖、图片纹理或业务协议。通信线路菜单宽度也移到列表自身，筛选合同不变。

参考：本轮 Great UI 目录与 aceternity-button 页面 HTTP 200，参考凸面按钮的内阴影与按压反馈原理，使用现有 CSS 实现；不复制组件，不采用其缩放／大圆角／transition all，也不新增动效依赖。斜面颜色来自现有木桌、墙体和柜门；没有外部美术资产。

最小检查：精确 rc.2 类型检查、生产客户端与独立预览生成、git diff --check 通过；日志 `/tmp/gary-team-office-research/0.1.89-{types,client,preview}.log`。本轮是外观及主题作用域调整，未新增镜像测试、执行全仓测试或完整客户端构建。

Chrome 桌面 1766×1144：对比场景左上受光的柜门与桌边，浮窗／标牌同方向亮边与厚度清晰，导航与接收人按钮采用同一材质；木色标题与输入区分层，正文平整可读。核对成员菜单打开／Esc 关闭及返回焦点、输入框键入后发送演示从 disabled 转为可用、展开／收起与切任务保持草稿、任务和通讯浮窗。未点击发送或调用模型；最后清空本轮演示草稿并返回主控。对话宽 470px，clientWidth=scrollWidth=460；页面 scrollWidth=innerWidth=1766，无横向溢出。输入 focus outline solid；导航 hover 有 brightness 反馈，按下 :active 可匹配，按压阴影过渡仅作样式检查，未连续采样。证据 `dist/agent-teams-office-preview/office-material-conversation.jpg` 与 `office-material-tasks.jpg`。本轮捕获的错误仍是 React DevTools installHook 的 production DCE 提示，不能写控制台零错误。

预览对话和输入明确为本地演示，不代表实际官方 composer／审批／队列／发送／模型验收；实际 DSH、Windows、浅色、减少动态效果和全部异步状态未实机覆盖。精确 DSH 0.2.2-rc.2；rc.3 未适配。没有安装、重启、中断、提交、推送或发布。

## 2026-11-18：0.1.88 物件悬停与角色轮廓

触发：用户要求任务板不再叠加按钮，改由物件 hover 提亮表达可点击，角色也用轮廓提示。根因是此前 3D 物件已可点击，但常驻 HTML 按钮重复覆盖画面。新增 OfficeInteraction 中的 OfficeHotspot，任务留言板、通讯收音机与所有成员共用；工位命中范围保留，只高亮角色，不使整张桌子发亮。文本入口在正常场景中收起，仅键盘聚焦显示；无 WebGL 或错误边界降级时可见。

高亮克隆受影响材质，加入少量暖色 emissive，背面 shader 沿视图法线外扩 .025 世界单位形成轮廓。移出时还原材质并释放克隆和轮廓材质，不释放共享 geometry；轮廓不参与 raycast。点击保留 delta <= 4 的旋转防误触；hover 主动 invalidate，减少动态效果不禁用交互。场景光照、状态动作、真实业务状态、官方输入、任务及通讯合同未变；没有新依赖或外部素材。

最小检查：精确 rc.2 TypeScript、生产客户端和独立预览生成通过；既有场景物件、新成员可见与办公室默认集成定向 3/3，通过原任务／通讯链路及官方唯一输入约束。日志 `/tmp/gary-team-office-research/0.1.88-{types,client,preview,ui}.log`。不新增实现镜像测试，不执行全仓测试或完整客户端构建。

Chrome 桌面 1766×1144：常驻任务／通讯物件按钮不可见；实际 canvas 坐标 hover 留言板／小鸟／收音机可命中，对应暖色高亮；移出恢复，小鸟不带亮桌面。点击分别打开工作进展／lead 对话／通讯抽屉；从留言板拖动旋转未打开抽屉。Tab 从 lead 名牌进入任务物件，焦点标签显示、物件高亮，Enter 打开工作进展。焦点时任务标签宽 79.17px／clip none，未聚焦通讯标签宽 1px／clip inset(50%)／pointer none。证据 `dist/agent-teams-office-preview/office-hover-board.jpg` 与 `office-hover-agent.jpg`。捕获的错误仍是 Chrome React DevTools 扩展 installHook 的 production DCE 提示，未观察到新增 shader 错误，不宣称控制台零错误。

预览明确为本地演示，未连接 DSH；各成员／状态／摄像机角度、实际减少动态效果、WebGL 故障、Windows 与官方客户端尚未实机覆盖。精确 DSH 0.2.2-rc.2 门禁不变，rc.3 未适配；未安装、重启、中断、提交、推送或发布。

## 2026-11-18：0.1.87 单人起步与成员入场互动

触发：用户询问单主控初始状态、创建成员时桌子和小人的来处，以及主控和子成员之间是否有互动。原实现仅按成员数组直接挂载工位与角色，通信只有消息飞行。新增 office-motion 增量规划与采样；共享 officeLocation 保持工位、家具、名牌和消息锚点一致。

画面：保留暖灰绿和木色的原创几何；单主控只出现主控工位。新观测到的子成员工位在 650ms 内展开、设备在 300–850ms 落位，角色 650ms 从门口出现并挥手、1100ms 起沿中央过道与座位前方移动，按路径长度以 2.8 世界单位／秒步行，最后 400ms 转身落座。主控 650–1350ms 欢迎；批量新增至多错开 1040ms。门、地板和家具不作为虚构的后端创建进度；角色状态仍取官方投影，入场不阻断点击或输入。

真实增量消息使用同一绝对时钟，发送侧前 750ms 抬手、接收侧最后 750ms 转头，消息沿双方当前角色位置飞行。待交互／失败优先，不能据此声明已读或任务完成。首次历史直接落座，移除再恢复同 ID 不重建；隐藏／减少动态效果清空入场并更新已见身份，恢复不补播。失败或待用户处理直接结束入场。所有短动作按需 invalidate，卸载释放订阅／定时器；不新增模型调用、创建工具或外部依赖。

最小检查：精确 rc.2 类型检查、生产客户端和独立预览生成、git diff --check 通过；UI／办公室／消息／入场定向最终 **31/31**。覆盖历史恢复、新增身份、批量错开、失败／等待优先、隐藏取消、刷新不重播、过道走位、落座与静态位置一致、官方输入唯一席位。首轮出现浮点精度的精确比较失败，改用 1e-9 容差；新 UI 入场用例在 jsdom 默认后台文档中未进入动画，改为明确模拟可见标签后通过。失败日志保留，没有以删除行为断言掩盖失败。最终日志 `/tmp/gary-team-office-research/0.1.87-{types,client,preview,tests-final}.log`；没有执行全仓测试或完整 DSH 构建。

Chrome 桌面 1766×1144：单主控、工位从地面展开、门开合、小鸟挥手、过道步行、转身落座及主控欢迎可见；家具尺度、木色材质与原房间一致，名牌随角色位置投影。最终入场连续 100 帧／3584ms、通信 80 帧／2678ms，证据在 `/tmp/gary-team-office-research/arrival-final/` 与 `signal-frames/`，各含截图和真实时间。发布预览动图各取隔帧并使用共享 96 色 palette，未插入或生成动作帧：`dist/agent-teams-office-preview/office-arrival.gif`、`office-signals.gif`；全景初始截图 `office-solo.jpg`。该样例证明两名成员的代表性动作，不替代所有成员数、摄像机角度、Windows 或实际客户端验收。

Great UI 目录本轮 HTTP 200；目录没有直接适用的 3D 门／家具／行走组件，沿用现有 Three／R3F 与原创几何和关节实现，不复制外部资产。入场时钟和 smoothstep 配方见 office-motion，门及角色关节见 OfficeScene。既有素材许可未变化。

预览数据和摘要均明确为本地演示，未连接 DSH；实际官方成员创建、消息、模型、恢复时序、减少动态效果和 Windows 尚未实机验证。仍仅适配精确 DSH 0.2.2-rc.2，rc.3 未适配；没有安装、重启、中断、提交、推送或发布。

## 2026-11-18：0.1.86 移除执行图模块

触发：用户明确表示执行图模块及内部内容完全不需要。完整删除入口、TeamCanvas／CanvasLabel、节点叠卡、连线与路由、图谱台词、专属 CSS 和 @xyflow/react 依赖及对应许可；删除已撤回功能的专属测试，保留真实状态／任务／通信和官方会话合同。办公室只需要消息 ID 增量，因此独立为 message-motion，不再构造图谱 Edge。

精确 rc.2 TypeScript 检查、生产客户端与独立预览生成通过；UI／办公室状态与归属／消息动画 26/26，通过审批优先、实时停止、轮次结束与失败、唯一编辑器与草稿、三个页签键盘顺序、场景不重建、消息状态更新不重播及隐藏不补播等检查。日志 `/tmp/gary-team-office-research/0.1.86-{types,client,preview,ui}.log`。未运行全仓测试或完整客户端构建。

Chrome 桌面预览确认仅办公室／任务板／通讯三个页签，场景留言板和通讯台分别打开原有抽屉，关闭回到办公室，主控紧凑输入保留。截图 `dist/agent-teams-office-preview/office-without-graph.jpg`。预览为演示数据，未连接 DSH；不代替正式客户端、真实消息、模型或 Windows 验收。仅适配精确 rc.2，未安装或重启 DSH；此前本机只读确认 rc.3，不能绕过版本门禁。


## 2026-11-18：0.1.85 角色状态动作

用户指出运行中的角色像在休息，失败和结束也缺少动作。根因是 Bird 的身体与头部固定侧转，翅膀只在身体两侧小幅摆动，没有接近键盘；头部以脚下为中心旋转，难以表现俯身。现保留原创小鸟几何和材质，改用髋、颈、肩关节：运行面向屏幕、前倾低头、双手交替敲键盘；未运行靠坐；等待交互举手；失败扶额并在切换后短暂摇头；本轮结束抬头挥手。运行／等待／失败／结束分别显示 ▶／!／×／✓ 和原有真实文字、独立状态色。启动中有静态等待姿态与省略号。

连续打字只在 animated 且 running 时执行，其他示意仅状态切换后 1.1 秒内请求 demand 帧，随后保持静态；隐藏、减少动态效果时不摆动，但保留不同姿态和标识。没有新增计时器或外部美术资源。查看官方 Great UI 组件目录返回 HTTP 200，未找到适用的 3D 角色动作；未复制该站组件或声称借用了其角色素材。本轮采用现有 Three／R3F 与原创关节变换，配方在 OfficeScene.tsx 的 birdPoses／Bird 中。

状态合同不变：失败来自成员 failed，等待来自 pendingInteraction，运行覆盖旧 completionUnread；只有停止运行且 completionUnread 才显示“本轮已结束”，不推导任务成功、不写任务状态。既有 office.test.mjs 补充失败／新轮次的优先级断言，3/3 通过。精确 rc.2 类型检查、独立预览与生产客户端生成、git diff --check 通过。日志 `/tmp/gary-team-office-research/0.1.85-{types,preview,client,office}.log`；未运行全量测试或其他插件构建。

Chrome 桌面 1766×1144：五名角色分别为 lead 本轮结束、developer 运行、designer 等待审批、reviewer 未运行、tester 失败，姿态、名牌和计数对应。预览左下角“状态对照”仅使用演示数据，不连 DSH。图像 `dist/agent-teams-office-preview/office-actor-states.jpg`；20 帧连续采样约 664ms，局部打字动图 `office-typing.gif`，原始帧与时间在 `/tmp/gary-team-office-research/actor-motion-frames/`。截图证明静态差异，短采样仅记录打字，不宣称所有过渡、减少动态效果或全部角度已完成动态验收。正式官方客户端、真实状态切换与 Windows 未验证；仅适配精确 rc.2，未安装或重启 DSH。

## 2026-11-18：0.1.84 紧凑通讯抽屉

触发：用户指出通讯抽屉顶部多层区域占用阅读空间，线路卡片产生横向滚动。根因是摘要栏、线路标题、数量、全部按钮、横向卡片和排序说明分别占行，以及消息板与抽屉各自承担滚动。现将筛选、数量和解读状态合并为一行，复用官方 Menu／Button／Tooltip；线路在菜单中按需选择。短通信浮窗随内容收缩，长记录仅由抽屉纵向滚动；解读时间在状态 Tooltip 中保留，错误、遗漏及待更新语义不变。成员对话入口、原文与真实送达状态保留。

最小验证：精确 rc.2 TypeScript 检查、生产客户端和独立预览生成通过；既有场景物件／线路筛选及白话阅读定向 2/2，通过菜单恢复全部时包含 self-message，不把 queued／received 改写为完成。日志：`/tmp/gary-team-office-research/0.1.84-{types,client,preview,ui}.log`。未运行全量测试或其他插件构建。

Chrome 桌面 1766×1144 核对真实官方菜单的筛选、恢复全部、Esc 关闭与焦点返回、原文展开收起。抽屉测量 clientWidth=scrollWidth=464、clientHeight=scrollHeight=477，未发现嵌套滚动区；与原木色按钮和灰绿场景浮层协调，消息正文在一行工具栏后直接出现，无多层卡片与固定空白。证据：`dist/agent-teams-office-preview/office-radio-compact.jpg`，预览仍使用演示数据，不连接 DSH，不代表真实宿主或模型验收。未安装、重启或中断 DSH；兼容范围不变，精确 rc.2。

## 2026-11-18：0.1.83 场景化与白话阅读

触发：用户否定“场景画布周围堆面板”，并指出任务与通信只是原生协议，缺少面向用户的解释。将场景铺满，默认只留 HUD 和底部紧凑输入；任务／通信／对话成为按需浮窗，统一局部灰绿木色风格。默认主控输入无需先点角色，切到成员时沿用唯一编辑席位、官方地址与独立草稿。

紧凑正文通过官方 Factory 第三个参数的局部 views Slot 收起，保留 conversation.content 的审批、input.dock、composer、权限和队列链路；不直接拼装一个发送框。展开／收起不重建编辑器。隐藏任务视图此前会同时生成一份详情，现仅当前视图显示，避免重复关闭操作；组合输入锁在紧凑状态切换时释放。

新增白话模型服务，使用当前模型及 reasoningEffort，只读 Host 有界资料。当前模型选择、真实 rc.2 LlmRuntime 流组装、缓存／90 秒限频、冷投影、取消、未知引用、重复来源和不完整输出均有定向检查。真实状态始终来自官方，摘要不修改任务，不把报告完成变成验收通过。摘要有时间、来源、待更新和范围遗漏；原文可展开。不存在模型或错误时保留真实错误和未整理状态，不伪造成功。

本轮按实际分轮记录：首轮 UI／动作 33 项中 27 通过、6 失败，涉及新任务入口、折叠正文和隐藏控件旧断言；修复隐藏详情重复、组合输入锁和更新用例后继续定向复验。模型真实运行时检查还发现 createUserMessage 必须使用 content/source 对象，已按官方合同修正，不保留字符串替身。最终 Host／摘要／UI／动作 **39/39**；另桥接／Host **15/15**（Host 重复，不相加当全套）。不执行全仓测试。日志均在 `/tmp/gary-team-office-research/0.1.83-*.log`，失败记录保留。

Chrome 默认桌面 1766×1144 的独立预览核对：全景无常驻大侧栏，底部输入直接可用；任务物件打开按进行中排序的白话列表，长协议折叠，报告完成的任务仍为进行中；补充此任务打开 developer，返回主控并收起恢复底部输入；通讯台打开同风格抽屉，解读／分类与原文可切；待审批时运行 4→3、等待用户 0→1。场景、标签、浅木按钮和灰绿浮层形成同一视觉语言。进展抽屉重复标题已移除，正文和状态在场景边上可读。预览使用显式演示摘要与本地对话，不证明真实模型或官方宿主效果。

截图：`office-game-workbench.jpg`、`office-progress-drawer.jpg`、`office-radio-drawer.jpg`，均在 `dist/agent-teams-office-preview/`。Chrome React DevTools 扩展仍有 installHook.js 的 production DCE 提示，不能宣称控制台零错误。

最终精确 rc.2 类型检查与生产客户端生成通过，日志 `0.1.83-final-types.log`、`0.1.83-final-build.log`；Agent Teams 和 shared 无未下载 LFS 指针，语法及 git diff --check 通过。打包只包含本插件运行文件，核对摘要服务、生成客户端／CSS、locale、patch 和许可，不含演示／测试。包摘要记录在改造文档中，避免自引用。

真实模型输出质量／用量、官方客户端历史／输入法／审批／文件／queue／steer 与真实 HTTP 尚未验证；本机只读确认 **0.2.2-rc.3**，本包仍精确限制 **rc.2**，未安装、重启或中断客户端，Windows 未验证。原 0.1.82 常驻面板布局的预览证据不作为本版结论。

## 2026-11-18：0.1.82 整体工作台、对话与物件入口

触发：用户明确要求整个工作台采用已认可的风格，并解决运行中主控对话、成员引导、通信查看和场景物件操作。新增 WorkbenchShell、ConversationDock、CommunicationBoard、OfficeActivity；任务卡、导航、详情、头像和官方浮层使用同一局部配色。只在工作台作用域映射官方语义 token，原官方控件、消息、权限和会话合同保留。

交互合同：默认主控、唯一活动编辑器；切换页签不卸载对话；切换成员／收起保留官方会话引用以保留各自草稿，切根团队或卸载释放。TeamAction 按根会话 key 重置，移除成员后清除目标与任务关联，避免错投到主控。单次子 Agent 仍只读。任务补充 ownerId 优先，缺 ID 才按明确姓名；负责人缺席交 Lead，关联只插入所选目标草稿，不发送。办公室留言板／通讯台分别导航任务和消息，运行／等待计数开执行概览；旋转后的拖动不能触发物件。通信线路仅按真实发送双方的去重排序集合筛选，不混入 self-message；异常正文保留错误并隔离渲染。

最小检查按实际分轮记录：首次 check:pack 类型检查与生产生成通过，测试汇总 64 项、62 通过、2 失败；两项旧夹具／断言修正后定向 2/2。后续 UI 检查旧 aside 断言改为 data-context-panel，并增加默认主控／草稿与物件／实时状态／通信线路两项集成用例，最终 UI 26/26。不能将首轮失败计通过，也不宣称同轮全套 71/71。最终类型检查和生产客户端再次生成通过。原始日志：`/tmp/gary-team-office-research/workbench-check-pack.log`、`workbench-targeted.log`、`workbench-ui-final.log`、`workbench-final-types.log`、`workbench-final-build.log`。

Chrome 1766×1144 完整工作台演示中核对：工位切成员与返回主控保留各自草稿；场景任务板进入列表，详情不遮对话，补充切到 developer；通讯台进入消息页，筛选 designer↔developer 后只剩对应一条；审批时运行 4→3、等待 0→1，执行概览展示对应任务；对话收起／展开可恢复。最终办公室截图 `dist/agent-teams-office-preview/workbench-office.jpg`、通信截图 `workbench-messages.jpg`、任务截图 `workbench-tasks.jpg`。浅木色选中、灰绿背景和小鸟头像贯穿场景／导航／对话／消息，正文与输入保留清楚的区域边界；深色滚动条跟随工作台 color-scheme。只检查桌面代表性路径，不冒充完整视觉回归或用户认可。Chrome React DevTools 扩展记录预览开发包的 dead-code-elimination 提示，来源 installHook.js；没有将其当作正式客户端错误，也不声称控制台零错误。

正式会话历史、输入法、审批、发送／排队、真实 HTTP 成功／错误和多 Agent 模型执行尚未在官方 rc.2 客户端验证。演示对话仅本地回显，预览代码不打入包。Windows、rc.3 兼容未验证；未安装、启用、重启或中断 DSH。打包与资源核对见 `../../docs/agent-teams-office-plan.md`。

## 2026-11-18：0.1.81 低多边形办公室重做

用户否定上一版 SVG 的粗糙效果，并明确以《逃离鸭科夫》式风格化低多边形为方向。本轮替换为斜俯视 3D、哑光块面、暖色局部灯光、原创小鸟职员与办公室家具；没有提取或分发游戏素材。Three.js／React Three Fiber 8 随客户端打包，许可原文见 THIRD_PARTY_LICENSES.md。

成员状态、工位归属、任务与通信仍沿用原有官方数据。点击成员复用原详情入口；运行中轻微打字，隐藏／减少动态效果及无活动时停止连续渲染。支持有限旋转、缩放和复位，释放 controls 与共享几何／材质／纹理。无 WebGL2 或渲染失败时明确显示不可用并保留列表。显示器仅为装饰，不伪造终端输出。

最小检查：本插件 check:pack 一轮类型检查、客户端生成与 69/69 项检查通过；最后收紧帧循环和共享几何释放策略后，类型检查及生产客户端重新生成通过。Chrome 独立预览 1766×1144 核对等待审批、成员详情、本轮结束后任务仍为 1/5、拖动旋转不误开详情、镜头复位与缩放。新版截图 `dist/agent-teams-office-preview/office-lowpoly.jpg`；预览明确使用演示数据，未连接用户会话。日志位置见改造记录。

官方 rc.2 客户端加载／真实会话、rc.3 兼容、Windows 及用户审美认可仍未验证。本机 App 为 rc.3，本包仍精确限制 rc.2；未安装、启用、重启或中断 DSH。原 0.1.80 的记录与截图仅为历史证据。

## 2026-11-18：0.1.80 温暖办公室

用户确认 2.5D 等距办公室，日常使用深色主题。本轮增加原创 SVG 木质工位、暖灯、绿植、会客角和机器人，默认进入办公室；切换／重新打开及换会话的重置逻辑同步更新，避免旧逻辑将入口覆盖回执行图。执行图、任务板、通讯与官方成员会话继续复用原有链路，不改官方团队开关或调度。

办公室与执行图共用 `memberVisualState`：官方待交互优先，实时停止覆盖旧 HTTP 快照，completionUnread 仅显示本轮结束。工位按成员 ID 保持稳定，任务 ownerId 优先、只在缺 ID 时按 ownerName，删除任务不展示。新消息沿用真实 ID 的增量规划，隐藏与减少动态效果时丢弃动画，卸载释放定时器和监听；异常消息正文就地显示既有错误文案，不能拖垮隐藏办公室或外层工作台。

检查：精确 rc.2 SDK 类型检查及客户端生成通过。首轮套件受本机 SDK 缺少官方 peer 包、异常消息预览渲染影响；补齐精确 rc.2 包并修复后定向复验。既有公开迁移后的英文名断言仍含 Gary，已按 manifest 修正；两个执行图用例改为明确切到执行图。新增三个座位／状态／归属检查、一个办公室入口到原有详情的集成检查。最终按用例去重 69 项均有通过结果（首轮及修复后的定向复验，不是同一轮全套 69/69）；各项结果与原始日志边界见 [改造记录](../../docs/agent-teams-office-plan.md)。

独立桌面预览以明确标记的演示数据核对：木色工位、机器人、姓名牌、列表与消息栏比例；姓名牌缩小避免覆盖下一排屏幕；运行 4 名、等待审批 1 名、本轮结束后运行 0 名且任务仍 1/5；成员、任务和消息选择均能打开相应演示详情。截图在本机 `dist/agent-teams-office-preview/office-dark.jpg`。该证据不代表官方组件在实际客户端验收，独立预览不读写用户会话。

本机 App 为 rc.3，本包门禁仍为 rc.2；rc.3 兼容、官方客户端加载／交接、真实数据视觉、Windows 尚未验证。未安装、启用、重启或中断任何 DSH 会话。大型团队房间会扩展并缩小，原字号列表保留精确辨认；只提供缩放／复位，不支持平移漫游。场景所有家具与角色为原创矢量，无外部艺术素材或新增运行依赖。

## 2026-11-12：公开仓库迁移

插件名称与简介同步公开插件源；企业地址和真实验收证据不随包公开。迁移与分发校验见根目录 `docs/public-migration.md`，真实客户端未验收。

## 2026-11-12：0.1.79 补齐 rc.2 会话团队模式适配

关闭官方会话团队模式后，任务详情的编辑、完成、重开、删除及已打开的删除确认同步禁用；未保存编辑草稿保留，重新开启后可继续。Host 对同负责人重试也检查当前模式，避免绕过官方任务写入校验。关闭模式撤下 gary_team_wait 并解除 Lead 职责限制，不删除任务或停止成员。

主控允许调用官方 list_subagent_models 查询可用子模型；无运行时树归属的独立子会话按官方 UNAUTHORIZED 语义跳过团队提示与自动开启，不阻断普通对话。普通子 Agent 续作提示改用新版 send_message 名字／路径合同。源码、打包和受控检查见 [本轮补充记录](../../docs/agent-teams-0.1.79-rc2-audit.md)；真实客户端、视觉和模型仍未验证。目标仍精确为 DSH 0.2.2-rc.2。

最终标准 prepack 已通过：资源检查、TypeScript 类型检查、客户端生成及 65/65 项检查。首轮夹具修正与原始失败记录见补充审查；实际客户端／视觉／模型未验证。

## 2026-11-12：0.1.78 适配 DSH 0.2.2-rc.2

当前唯一适配目标 **DSH 0.2.2-rc.2**，Node.js **>=24.9.0**。迁移正式 dsh-agent-team 服务与递归子 Agent 目录，完整路径用于模型名字、会话 ID 用于任务 Owner，投递使用直接父地址。明确 /agent-teams 用户指令同步开启官方会话模式并等待持久化；加载不改模式，删除旧组合包依赖弹窗。模式关闭时只读保留真实任务与通信。

typecheck、客户端生成通过；打包内 62 个既有检查通过，新加 2 个 rc.2 模式／多层目录检查修正夹具后定向 2/2。详见 dsh-teams-final.log（保留当时两项夹具失败）、dsh-teams-rc2-final.log。源码／合同检查与安装包分别核对；未安装、升级、启用或重启本机 DSH。rc.2 客户端加载、实际交互、浅深色视觉、Windows 实机与真实模型均未验证。完整历史修复映射及最终包校验见 [本轮适配记录](../../docs/dsh-0.2.2-rc.2-adaptation.md)。以下为历史记录。

## 2026-11-06：0.1.77 修复 rc.1 已删除的 inspect 调用

DSH `0.2.2-rc.1` 已删除 `sessionController.inspect`。上一轮适配遗漏了此接口，且既有测试替身仍提供旧方法，掩盖了错误；界面增强查询会话时因此报 `ctx.sessionController.inspect is not a function`，新会话仍会重新触发。同类调用还存在于 Agent Teams 和工作流。

本插件将团队根会话与通信视图读取迁到官方 `sessionQuery.observeSession(id, { signal, projectionMode: 'none' })`，通过 `using` 释放观察租约；显式声明和注入 `sessionQuery`，继续只读、不激活冷 Agent。不是隐藏错误或补造会话信息。

已通过真实 rc.1 Session／QueryEngine 的新会话、已有会话、完成轮次编辑数据、冷会话、取消／失败、租约释放及子 Agent 归属检查；相关 Host、团队消息和工作流打包入口定向检查通过。详情和包校验见 [修复记录](../../docs/dsh-inspect-removal-fix-20261106.md)。本轮只读确认本机 App 已是 rc.1；未安装、重启或进行实际客户端验收。下方为历史记录。

## 2026-11-05：0.1.76 适配 DSH 0.2.2-rc.1

当前版本 **0.1.76**，唯一适配目标 **DSH 0.2.2-rc.1**，Node.js **>=24.9.0**。官方 peer／dev 依赖、兼容声明与已有启动门禁同步升级。

团队恢复投影改用异步注册句柄；注册完成后才开放动态上下文，保留官方 fiber 释放、Lead 让轮与真实任务状态。

类型检查与客户端生成通过；原套件修正新版 executor／投影夹具后 68/69，剩余 Host 生命周期与标题服务定向 5/5 通过。

逐项历史影响、原始检查证据、已知失败及包校验见 [本轮适配记录](../../docs/dsh-0.2.2-rc.1-adaptation.md)。本轮未安装、升级或重启本机 DSH（仍为 0.2.1-rc.5）；新版客户端加载、交互、浅深色视觉及真实模型未验证。请先升级客户端至 rc.1，再退出、安装新包并重开；不要在 rc.5 安装或绕过门禁。以下为历史记录，不代表新版验收。

## 2026-11-03：Agent Teams 0.1.75 主控协调与立即让轮

主 Agent 负责理解指令、派发、依赖与交接协调、结果把关；实现、调查、命令、测试、验收及发布交由成员。已有团队 Lead 的工具 guard 保留协调、材料读取和交付展示入口，普通会话及成员不受影响。`gary_team_wait` 保留旧名但立即调用官方 `concludeTurn`，不计时、不轮询、不停止成员、不改写输入或任务；成员消息与完成通知自动唤醒空闲 Lead。

已获授权在 macOS 的 DSH `0.2.1-rc.5` 安装并重启，使用真实 DeepSeek-V4.1-Flash／High 验证：首次主轮 22.186 秒结束，成员继续实现及完整 120 秒验证；第三次验证仍在运行时，主会话接收新增指令，8.962 秒完成派发并再次释放，新增文件由另一成员完成，原验证继续到成功。三次基线执行均输出 `ACCEPTANCE_PASS`，基线文件哈希未变。主轮结束、成员执行与任务完成保持独立。

标准打包一轮通过资源检查、类型检查、客户端生成和 69 项测试。真实验收发现 `present` 被误拦，已允许主控展示成员文件，并通过职责 guard 定向检查；该补充未重跑长任务。源码／包／安装副本核对，详细时间线与边界见 [验收证据](../../docs/evidence/agent-teams-0.1.75-20261103.md)。组队前的工具行为仍依赖角色提示，运行时 guard 从已有真实团队成员后生效；不承诺模型每轮固定耗时或完整正文进度。Windows、其他模型、长时间复杂业务未验收。

## 2026-11-01：0.1.74 适配 DSH 0.2.1-rc.5

当前版本 **0.1.74**，唯一适配目标 **DSH 0.2.1-rc.5**。升级官方依赖与宿主兼容声明到精确 rc.5，启动门禁同步。核对了 `conversation.session.header.actions` 插槽：rc.5 只调整会话视图 Tab 的 Tooltip 呈现，头部动作插槽的 owner props 未变，工作台入口无需改动。

类型检查、客户端生成与 70 项检查通过。。官方 rc.5 兼容函数接受本包 manifest 并拒绝 rc.3／rc.4。审查与产物清单见 [统一适配记录](../../docs/dsh-0.2.1-rc.5-adaptation.md)。以下保留历史记录。

## 2026-10-26：0.1.73 适配 DSH 0.2.1-rc.3

当前版本 **0.1.73**，唯一适配目标 **DSH 0.2.1-rc.3**。升级官方依赖和宿主兼容声明；有启动／构建版本检查的入口同步更新，继续拒绝其他版本。保留现有功能和官方扩展接口。

标准 prepack 一轮通过：类型检查、客户端生成及 70 项检查；实际 rc.3 TurnNavigator 样式解析通过。

本轮打包检查及资源核对见 [统一适配记录](../../docs/dsh-0.2.1-rc.3-adaptation.md)。尚未安装或重启官方客户端；实际功能、视觉及 Windows 实机待用户验证。以下保留历史记录。

# Agent Teams 工作台验证记录

## 2026-10-21：0.1.72 自动子 Agent 通信漏显示修复

验证结果：类型检查及客户端生成通过；打包首轮 70 项检查中 68 项通过，两项旧夹具仍假定 Host 关闭时不能只读自动子 Agent、客户端会用空通信回退，按新合同修正后两项定向复验通过。源码和生成客户端语法通过。指定会话记录贯穿工作台加载、Host 采集和解析的只读回放得到 2 个成员、1 条 recorded 通信，消息 ID 与主会话 seq 821 一致，两路流均释放；未启动、恢复或发送任何 Agent。最终打包复用这些检查结果，不重复运行全量测试。


指定主会话 `session-f4dd76f0-eef5-4ba2-8b64-47ef64331087`：子会话 seq 390 于 10:26:33 调用 send_message，seq 391 返回 delivered；主会话 seq 806 进入收件箱，seq 821 于 10:27:19 将同一消息写入对话。原版本自动子 Agent 只在客户端补成员，Host 通信观察和名称白名单只含官方 Team 成员，能力关闭回退还直接返回空 messages。

本版先在 Host 合并真实 subagentCatalog 与官方成员，再用同一目录读取最近 100 条消息窗口和完整 inbox；无官方 Team 时只读采集，不激活会话。共享目录过滤排除 external／unknown，一次性子会话使用准确地址模式；子会话自身日志边界、消息去重、窗口截断与读取错误继续保留。移除客户端空消息回退，增加 inbox 事件刷新；创建／编辑／分配仍须原官方 Team 服务和权限。

新增贯穿 createActions.load → TeamBridge.view → presentTeam 的定向回归，覆盖无官方 Team、空 roster、官方成员与自动成员并存、双向消息、收件箱到对话去重、继承记录隔离、one-shot 地址、流释放及不激活 Agent。打包检查和指定会话回放结果见根验证记录。本轮用户明确授权安装插件，重启由用户自行完成；实际 App 的通信列表、计数和连线效果待重启验收。


## 2026-10-20：0.1.71 通用子 Agent 自动观测修复

指定会话 `session-f4dd76f0-eef5-4ba2-8b64-47ef64331087` 的 seq 445 调用官方 `subagent`，seq 446 持久登记可续作子 Agent `67556828-6616-4abe-8d6f-8cc6b534a8f3`；子会话具有自身 descriptor 和完整执行结束记录。父会话没有 `team/*` 事件，属于通用子 Agent，不能要求先创建官方 Team。已安装插件为 0.1.70。

根因：客户端仍用旧 `refreshSubagents`／`subagentsByParent`，而 rc.2 的公开合同为 `refreshProjections`／`projectionsBySession[].values.subagentCatalog`。目录、成员过滤和运行状态均改按当前字段读取；状态订阅比较目录与主控／子 Agent 的真实 `byId[].running`，补齐 `subagent/catalog` 事件刷新。只合并 one-shot／continuable，不把 external／unknown 或已登记官方成员重复纳入；无 Team 时只读回退保留主控真实运行状态。

一轮 `npm run pack:agent-teams` 完成类型检查、客户端生成和 69 项检查（69 通过，0 失败）。定向 UI 检查覆盖无显式组队指令的入口点亮、目录引用不变时停止即熄灭、执行结束后成员仍在画布，以及不 retain／启动成员、不强制打开面板。仅生成本插件，无完整 Harness 构建。最终文档更新后以 `--ignore-scripts` 重装包内容，不重复测试；最终资源核对见根目录记录。

本次未安装、启用或重启 DSH，未修改运行中会话。真实 App 入口、画布视觉与交互仍待用户安装验证；本地 React／JSDOM 检查不代表实际客户端验收。证据见 `docs/evidence/agent-teams-0.1.71-20261020.md`。

以下保留历史记录。

## 2026-10-19：0.1.70 适配 DSH 0.2.1-rc.2

只读目标会话最近 100 条消息窗口与 inbox，最多四路并发并及时释放流；按目标会话和真实 messageId 去重，区分进入收件箱与写入会话。历史未确认消息不自动重发；缺失时间如实显示，窗口截断和读取错误可见。可继续子会话图片交给官方 intake；导航按宿主样式模块身份解析。

类型检查、客户端生成通过；首轮 65 项检查中 63 项通过，另两项为旧兼容错误字段和过时图片拦截断言，更新后定向通过。新增三项 relay／冷安全快照／继承日志边界检查通过，最终再次完成类型和资源检查。最新安装包：`dist/gary-dsh-agent-teams-0.1.70.tgz`，最终包内 manifest、必要资源与源码一致性统一核对。

升级结果以官方管理器实际返回的 applied／restart-required／failed 为准；仅在提示 restart-required 时由用户完全退出并重开。以下旧版记录中的重启要求属于当时宿主合同，不作为新版统一要求。

未安装、启停或重启官方 App；未进行实际 App 功能／视觉、真实模型或 Windows 硬件验收。旧版本验证事实保留，不转移为新版实测结论。
2026-10-15 Agent Teams 0.1.69：任务板默认常驻显示已完成任务，移除“已完成”筛选按钮；所有已归属 Agent 的任务卡，无论待处理、进行中或已完成，都复用对应 Agent 的浅深主题色。新增任务板回归检查覆盖常驻完成卡、按钮移除、负责人标记和主题变量；类型检查、客户端资源生成、65 项测试、17 个包文件及逐字节核对通过。实际客户端视觉待安装验证。

2026-10-15 Agent Teams 0.1.68：通信面板参照 Codex Agent Teams 改为消息时间线气泡。每条消息按发送方角色图标、发送方到接收方路由、正文气泡、时间和真实送达状态组织；Lead 消息右对齐，成员消息左对齐。保留 Markdown 展开、消息状态、时间不可用和详情行为，实际客户端视觉待安装验证。

验证：一轮 prepack 的类型检查、客户端资源生成和 64 项测试通过；新增通信气泡时间线断言覆盖左右方向、Agent 图标、正文气泡和展开行为。随后核对安装包版本、17 个文件及源码逐字节一致。未安装、启用或重启官方客户端，真实桌面视觉待用户安装验证。

## Agent Teams 0.1.67：负责人选项增加 Agent 图标

2026-10-15 Agent Teams 0.1.67：任务负责人下拉选项增加 Agent 图标。Lead 与子 Agent 复用工作台已有角色图形、色阶和官方 Menu 的 icon 插槽，触发按钮同步显示当前负责人图标；暂不分配保持无图标。实际客户端视觉待安装验证。

验证：一轮 prepack 的类型检查、客户端资源生成和 64 项测试通过；新增 UI 适配器断言覆盖负责人选项的 Agent 图标。随后核对安装包版本、17 个文件及源码逐字节一致。未安装、启用或重启官方客户端，真实桌面视觉待用户安装验证。

## Agent Teams 0.1.66：叠卡立体层次与翻页控件

2026-10-15 Agent Teams 0.1.66：优化画布任务叠卡的立体层次和翻页控件。卡片用轻微景深、前后明暗、内侧高光和分层阴影表达深度，保持水平排列和原有悬停／滚轮／键盘切换；顶部页码保留紧凑信息，左右切换改用官方 Chevron 图标和无边框图标按钮，增加语义标签与焦点状态。实际客户端视觉待安装验证。

验证：一轮 prepack 的类型检查、客户端资源生成和 64 项测试通过；新增叠卡断言覆盖官方 Chevron 图标、页码语义标签和景深位移。随后核对安装包版本、17 个文件及源码逐字节一致。未安装、启用或重启官方客户端，真实桌面视觉待用户安装验证。

## Agent Teams 0.1.65：任务直接送到指定 Agent 对话队列

根因：0.1.63／0.1.64 将任务板分配统一发送到 Lead 对话，让主 Agent 再安排，违背用户拖动给指定成员的操作语义。本版取代旧分配链路，保留已有计划面板和连线主题色修复。

- 桥接调用官方 TeamService 登记目标负责人，保留 revision／状态／依赖／成员校验；原负责人仍运行时拒绝直接转交，先完成任务交接。同一负责人重试不重复增加版本。
- 客户端使用返回成员的真实 ID 保留 continuable 子会话，调用该子会话的官方 Session.prompt(queue)，完整任务要求与最新版本随消息发送。只有用户选择 lead 才发送主会话；不再请求主模型重新调度。
- 按真实登记结果归列，发送被接受显示“已发送给目标”，不等同开始执行或完成；同一版本避免重复发送，同时保留转交其他成员的入口。登记成功但发送失败时不回滚、不重复建卡、不自动重发，刷新实际归属并保留原错误。

验证：一轮插件 prepack 的类型检查和客户端资源生成通过，64 项检查中 63 项首轮通过；新增官方服务用例的测试夹具缺少 provisioning 事件，已补齐官方生命周期并定向复查通过，合计 64 项检查通过。随后使用已生成资源封装安装包，不重复执行全套。包内版本、17 个必要文件及当前源码逐字节核对通过。未安装、启用或重启官方客户端，真实成员队列、任务承接和桌面视觉待用户安装验证。

覆盖升级须 Cmd+Q 完全退出 Harness 再打开，依据官方插件管理器“替换已有包后需要重启进程”。旧版已进入主 Agent 队列的请求不会自动清除，请在原队列移除后重新从任务板派发，避免旧安排继续处理。

产物：`dist/gary-dsh-agent-teams-0.1.66.tgz`。

## Agent Teams 0.1.64：实线主题色覆盖与升级重启说明

用户反馈升级后子 Agent 到任务的线仍为灰色。核对 0.1.63 包确认已携带身份色、连线数据和“执行中”图例；但生成 CSS 中 `.react-flow__edge-path` 位于局部 `.storyPath` 后，且在 `@scope` 中，默认 stroke 会覆盖同优先级的局部类；选中规则同样能覆盖旧实现。因此不能仅以“已传入颜色”或“需要重启”解释现象，也不能确认截图实际加载了新版。

修复：复用官方 BaseEdge 的 style API，在实际 path 上内联设置 `stroke: var(--edge-color)`，绕过默认／选中颜色覆盖。箭头改为线内独立 marker，沿用原箭头几何并继承同一主题变量；共享 marker 在当前 Agent 的变量作用域之外，不用于主题箭头。浅深色仍由现有 `--agent-light`／`--agent-dark` 选择；未分配线保持中性，执行中的分派线保持绿色，既有执行中图例不删除。0.1.63 任务看板及此前改动保留。

升级机制证据：目标 rc.2 的 `@deepseek-ai/dsh-plugin-manager/README.zh.md:130` 明确“替换已有包后需要重启进程，以加载新的 JavaScript 模块版本”。用户覆盖安装后需完全退出 DeepSeek Harness 再打开，关闭窗口或刷新任务面板不能证明已加载新版；本轮未操作用户客户端。

检查：一轮 prepack 核对类型、客户端生成和 63 项检查；新增定向组件用例使用真实 React Flow BaseEdge，核对内联 path 颜色、同主题箭头、身份色和独立 marker ID。该检查不是实际客户端视觉证据，真实深浅主题、选中效果及升级重启后视觉仍待用户安装验证。

产物：`dist/gary-dsh-agent-teams-0.1.64.tgz`，打包后核对版本、入口和必要文件。

## Agent Teams 0.1.63：任务创建与分配看板

直接参照 `/path/to/local-source` 的用户操作设计：未分配／Agent 分列、列内新建、拖放与菜单分配。仅修改本项目插件，保留 0.1.62 的执行图连线改动，不写参考工程或原 Gary。

- 创建只需标题和任务要求；默认暂不分配，选 Agent 后“创建并执行”。创建成功再提交执行，后一步失败保留已建任务；切换工作台页签保留未保存创建草稿。
- 卡片展示标题、状态和必要的冲突提示；已完成默认隐藏，完整描述、依赖、写入范围和 ID／版本在详情中查看。保留官方控件和现有 Agent 图标、浅深主题 token；编辑中的依赖与范围折叠。
- 分配先读取官方当前团队核对 taskId／revision／目标成员，再调用根 Session 的公开 `prompt(..., 'queue')`。只由用户点击／拖放触发，不预写 Owner；Lead 读取任务并按原授权协调交接、登记和派发。入队显示“已提交给主 Agent”，真实任务更新后再归列；不是成员开始执行或完成的证明。
- 官方 `ready` 仅对 pending 任务为真，阻塞文案使用真实前置任务是否完成，避免把 in_progress 误判为阻塞。通用子 Agent 仍不参与官方任务分配。

验证：一轮 prepack 的类型检查、客户端生成和 62 项既有及新增检查全部通过；新增 2 项覆盖创建／拖放／页签草稿／提交后保持真实归属，以及根 Lead 队列／旧版本拒绝／目标不可用／原错误透传。首轮新增 autofocus 用例触发 jsdom 的旧浏览器监听兼容报错，已仅补齐测试适配器并定向复查该项通过；不改真实自动聚焦。测试适配器不证明真实 Agent 派发、交接或实际视觉。

未进行浏览器自动化、截图验收或官方客户端安装／启用／重启；桌面布局、真实拖放手感、主 Agent 排队后处理和成员承接仍由用户安装验证。没有新增独立调度器、后台自动执行或移动端范围。

产物：`dist/gary-dsh-agent-teams-0.1.63.tgz`；打包后核对版本、入口、样式和必要文件。

2026-10-15 Agent Teams 0.1.62：执行图中分派线的绿色状态与图例对齐：绿色虚线仅表示目标 Agent 当前运行，普通分派仍使用中性色；新增“执行中”图例。Agent 到任务的归属线读取负责人角色和色阶，使用与 Agent 及任务卡一致的主题色。类型检查及插件打包通过；未安装、启用或重启官方客户端，实际视觉仍待用户验证。

产物：`dist/gary-dsh-agent-teams-0.1.62.tgz`。

2026-10-15 Agent Teams 0.1.61：修复普通会话自动子 Agent 与 Agent Teams 工作台／主 Agent 提示的断链。宿主已经创建通用子 Agent 时，工作台在官方 `agentTeam` 投影不可用的普通会话中回退到只读观测视图；主 Agent 的每轮 SystemPrompt 读取 `subagentCatalog`，提供 continuable／one-shot、运行状态和标签，并要求优先判断可复用子 Agent，避免因工作台可见而重复创建。通用子 Agent 不写入 `team/*`，不伪造官方 roster，任务板和团队通讯在只读视图中保持不可写。

根因：上一版只在客户端工作台成功读取官方 `agentTeam` 投影后合并通用子 Agent；普通会话没有官方 Team 投影时直接返回“团队未启用”，同时主 Agent 只有显式 `/agent-teams` 才得到持续协作提示，因此截图中的官方“2 个子智能体”不会触发插件响应。

新增自动桥接与回退视图定向测试；类型检查、59 项测试及插件打包通过。未安装、启用或重启官方客户端，真实 bug 会话中的 SystemPrompt 组装、入口亮起及自动子 Agent 复用仍待用户安装验证。

产物：`dist/gary-dsh-agent-teams-0.1.61.tgz`。

2026-10-15 Agent Teams 0.1.60：修复工作台与会话自动子 Agent 的数据断链。客户端加载工作台时刷新官方 Session Controller 子 Agent 目录，并将未出现在 `team/member` roster 的真实子会话合并为只读成员；运行入口和执行图可见，任务 Owner 过滤掉这些观测行。一次性子 Agent 显示只读说明，不伪造 continuable 会话。新增 2 项定向测试覆盖目录合并与刷新；类型检查及定向测试通过。

根因：`/pline` 使用通用 `remote.subagents` 创建 `subagent/catalog`／子会话，原工作台只读取 `agentTeams` 服务的 `agentTeam` 投影与 `team/*` 日志，因此官方 Team 只有 Lead 时不会显示自动子 Agent。

本次未安装、启用或重启官方客户端；真实 `/pline` 会话的模型行为、视觉和自动子 Agent 目录刷新仍待用户安装新包后验证。

产物：`dist/gary-dsh-agent-teams-0.1.60.tgz`。

2026-10-14 Agent Teams 0.1.59 修复切换模型后发送失败：gary_team_wait 原先把属性定义表直接注册为参数，严格模型将其识别为非法／null schema。现通过官方 defineTool 编译对象参数和输出 schema，保留 timeout 运行时范围校验；实际模型发送待用户安装验证。

验证：Agent Teams 一轮 prepack 的 TypeScript 检查、客户端生成和 56 项测试全部通过；新增回归断言确认 `gary_team_wait.parameters` 为对象根 JSON Schema，`timeout_ms` 为整数参数，并保留 10000–30000 的运行时边界校验。安装包内 17 个文件、版本和源码逐字节核对通过。未安装、启用或重启官方客户端，切换模型后的真实请求仍待用户验证。

产物：`dist/gary-dsh-agent-teams-0.1.59.tgz`。


2026-10-13：Agent Teams 0.1.58 修正双身份色边框，并按用户澄清调整水平叠卡的间距、阴影与渐隐。

根因：进行中 taskNode 同时绘制 3px border-left 与 3px ::before，两条颜色线相邻。现删除重复 border-left，保留原细边框和唯一身份色伪元素；负责人实际运行时的边框流动效果仍由该伪元素承担，不改变官方状态。

布局：移除 X/Z 轴旋转、translateZ 和容器透视，所有卡片保持水平。后卡层间距从 36px 增至 44px，保留轻微缩放；标题上方保持清晰，下部在靠近前卡遮挡处用 mask 渐隐，随深度轻微降低透明度。分层投影改为单层轻阴影。任务组固定 234px、成员行 248px，数量增长不继续扩展行高；同步固定命中区，保留 0.1.57 的悬停防循环、键盘／滚轮与历史阅读行为。

验证：一轮 prepack 的严格类型检查、客户端资源生成与 56 项测试通过；本地浏览器定向检查通过，没有页面异常。使用既有真实 TeamCanvas／ReactFlow 本地预览，定向检查水平变换矩阵、单一 3px 色条、后卡渐隐、固定区域防连续翻页、选中边框与减少动态效果。最终本地截图：`dist/agent-teams-0.1.58-preview-dark.png`；检查摘要：`dist/agent-teams-0.1.58-preview-report.json`。主题 token 和宿主按钮／图标使用适配器，不连接真实团队，不等于官方客户端验收；本轮未安装、启用或重启客户端。

产物：`dist/gary-dsh-agent-teams-0.1.58.tgz`，保留 0.1.57 及此前功能。


2026-10-13：Agent Teams 0.1.57 处理未运行任务的展示、叠卡白边及悬停反复切换。

状态核对：view.mjs 原样返回官方 projection.tasks，成员运行态来自官方 Agent 状态，画布另以实时 SessionStatus 覆盖旧 HTTP 快照。in_progress 是领取后未完成的登记状态，不能证明负责人此刻执行，也不能证明正在等待。画布卡片及计数现在结合真实负责人状态：运行才显示进行中，其他仍未完成的已领取任务显示「未完成」；负责人区域保留实际等待审批／回答、未运行、本轮结束或失败信息。原任务 status 不变，不自动 complete、release、恢复执行或补造等待原因。任务详情与编辑仍反映官方登记字段。

白边根因：ReactFlow 节点选中样式使用后代选择器，为组内每张 taskNode 同时加上主文字色描边与 1px 外阴影。现限定为节点直接承载的单卡，叠卡保留自身细边和投影，透明命中层不绘制 hover 背景；键盘 focus-visible 提示保留。

悬停根因与改造：0.1.56 把悬停绑在移动的卡片上，仅以时间和位移阈值抑制，无法稳定消除动画换位与鼠标小幅移动引起的反复选择。现将按稳定深度键复用的透明按钮固定在每个标题命中区域，动画卡片单独按任务 ID 复用且 inert／不接收鼠标事件。同一区域只选择一次，移入另一区域或离开再进入才继续，不依赖时间锁。后卡露出 36px 标题区，加透视、X/Z 轴倾斜、深度缩放与分层阴影；沿用身份色。卡组固定 218px、成员行 232px，任务数量增长不继续增加行高，保留滚轮、键盘、点击详情、历史阅读和返回真实执行卡。减少动态效果下立即切换。

参考：实际读取 Great UI Scroll Flying Cards 页面及 registry 源码，参考位移、旋转、缩放与遮挡的组合方式，使用本地 React／CSS 实现；没有复制其大屏页面结构、素材或引入新依赖。

验证：一轮 prepack 的严格类型检查和客户端资源生成通过，测试首轮 55/56 通过；一项旧断言仍从按钮内部查找视觉内容，按新的命中层／视觉层结构修正后该项定向通过。本地真实 TeamCanvas／ReactFlow 的桌面 Chromium 预览针对本次具体疑点检查鼠标停留、同一区域抖动、多区域切换、ReactFlow 选中描边、未完成文案和 reduced motion。浏览器检查通过，未出现页面异常；最终本地截图见 `dist/agent-teams-0.1.57-preview-dark.png`，检查摘要见 `dist/agent-teams-0.1.57-preview-report.json`。预览使用主题 token 样例与宿主按钮／图标适配器，不连接真实团队或模型，不等于官方客户端集成验收；没有安装、启用或重启客户端，截图对应真实会话为何未完成／是否业务阻断仍未确认。

产物：`dist/gary-dsh-agent-teams-0.1.57.tgz`，保留 0.1.56 及此前改造。


2026-10-13：Agent Teams 0.1.56 重做任务组上方叠卡与悬停选择。

实现：当前卡位于前下方，最多两张后方卡向上分别露出标题边缘；所有可见卡片保持完整高度，由真实遮挡形成层级，增加一层轻微阴影。悬停后方卡片会更新当前选择，整组按既有 280ms 曲线滚动到新位置；动画期间阻止再次悬停切换，动画结束后鼠标必须实际移动至少 6px 或重新进入卡组才允许继续，避免静止鼠标反复选中经过的卡片。没有新增悬停打开详情。

边界：保持 190px 任务组高度、连线锚点、轮询时历史阅读、滚轮、方向键及点击详情。关闭历史详情仍只按真实运行负责人和进行中任务返回当前工作。减少动态效果时即时切换。动效目录可访问，未引入第三方动效代码或新依赖，沿用本地叠卡和 CSS transition。

检查：一轮 prepack 的严格类型检查、客户端资源生成与 56 项测试通过；扩展已有叠卡交互回归，覆盖悬停切卡、不打开详情、动画期间防连续翻页、静止鼠标不回跳及移动后继续选择。没有安装、启用或重启官方客户端；实际阴影、遮挡和悬停手感尚待用户安装验证。

产物：`dist/gary-dsh-agent-teams-0.1.56.tgz`，保留 0.1.55 及此前改造。


2026-10-13：Agent Teams 0.1.55 修正成员面板顶部对齐与轮次导航的空间安排。

根因与边界：原状态／上下文是独立于标题网格的灰底标签排，因此贴在图标左边起点且额外占一行。现并入名称行，基线对齐，窄宽度可自然换行到名称列。状态仍来自官方成员数据，不改任务或 Agent 运行状态。

只读核对 rc.2 官方 ui-chat 的 TurnNavigator：items.length < 2 时不渲染，900px 以下由容器查询隐藏。插件此前已局部恢复窄面板显示，本版保留该规则，导航存在时额外预留正文间距，继续使用官方预览、历史加载、点击定位与键盘行为。截图无法单独证明轮次数量；不能把单轮没有横线归为显示故障，也不伪造单轮导航。

检查：本次一轮 prepack 通过，包含严格类型检查、客户端资源生成与 56 项现有测试。测试适配器不证明官方导航的实际渲染或视觉对齐。没有安装、启用或重启官方客户端；实际明暗主题、标题换行和多轮导航视觉尚待用户安装验证。

产物：`dist/gary-dsh-agent-teams-0.1.55.tgz`。保留 0.1.54 及此前协作、截图、输入与通信修复。


2026-10-12：Agent Teams 0.1.54 补齐共享工作区的并行写入、交接、整合和复验规则。

现场与根因：用户截图的第二个问答，将同文件两项修改的整合与“合并提交并发布”绑成同一个选择。上轮已经读取的根会话 seq 6089–6090 对应此问答。原提示只写“共享文件或浏览器操作有冲突时先协调”，缺少具体让出确认、恢复条件、整合与授权分离，不能据此声称运行时具有文件隔离或自动合并能力。

合同核对：rc.2 官方 TeamTaskView 提供 writeScopes、writeScopeWarnings、blockedBy、ready；任务工具支持 edit 与 set_dependencies。范围是 advisory，任务 CAS 仅保护任务记录，不锁源码。没有官方 paused 任务状态。本版仅使用现有任务与消息机制完善模型协作规则，不提供新的自动写入锁，不拦截问答工具或自动批准发布。

实现：共享范围默认单一写入者，独立工作继续并行；Lead 先取得成员已停止具体写入的确认，再允许后续写入，不以消息送达或 Agent 空闲替代确认。整项依赖使用真实任务依赖并保留原关系；阶段交接记在任务描述，不伪造 paused 或提前 complete。后续成员恢复前重读最新内容，整合者保留双方有效 diff 并验证全部受影响任务。共享 Git 暂存／提交、安装依赖及浏览器操作同样需要内部协调。兼容代码整合由团队完成；真正的业务要求冲突才问用户业务取舍，提交／发布遵循其已有授权和范围。

检查：扩展既有真实 Cordis／SystemPrompt 提示装配检查，验证主／子角色得到具体让出、恢复、复验及授权分离规则，同时保留普通会话隔离。打包所需一轮 prepack 已通过：严格类型检查、客户端 bundle 和 56 项测试通过。此检查不执行真实模型并行写文件，不证明零冲突或自动合并成功；实际暂停交接、代码整合和回归仍待用户在官方客户端使用验证。没有修改业务项目、发送团队消息或操作客户端插件开关。

产物：`dist/gary-dsh-agent-teams-0.1.54.tgz`（包内版本、客户端标记与 17 项资源逐文件核对），保留 0.1.53 后续任务分工与 0.1.52 通信详情修复。


2026-10-12：Agent Teams 0.1.53 修正用户向子 Agent 追加页面修复后，Lead 再次让用户选择执行者的协作规则。

现场证据：只读核对用户指定的既有会话与 hall-dev 子会话。子会话真实 user 来源消息报告全部群组分页仍有双请求及回退第一页（子会话 seq 3228）；成员沿用此前验收分工，要求用户再次明确授权改代码（seq 3312）。根会话随后以“新缺陷、不在验收范围”为由调用 ask_user_question，请用户选择 Lead 或 hall-dev 修复（根会话 seq 6089–6090）。这是历史分工与后续用户请求的优先关系处理错误，不是用户需要操作的 Agent Teams 步骤。

实现：在现有逐轮动态身份提示中区分用户任务授权、内部职责与具体操作授权。旧验收任务和职责名称不构成永久限制；Lead 负责内部执行者选择，不能仅为“谁来修”调用 ask_user_question。成员报告包含来源会话／消息、承接或交接状态；知会后核对任务登记继续执行，确实转交则等待内部交接，避免重复改同一文件。用户明确只读或禁止修改、受保护范围、提交／发布／业务写入审批仍保留；转述不能扩大授权，真实需求／权限缺口才定向澄清。

检查：扩展既有真实 Cordis／SystemPrompt／TeamService 检查，核对 Lead 与 Teammate 的实际提示装配、后续轮持续生效及普通会话隔离，同时保留明确只读与转述不创造授权的约束。打包所需一轮 prepack 已通过：严格类型检查、客户端 bundle 与 56 项测试通过。这类检查证明规则注入，不证明模型未来每次都按规则判断；官方客户端的新任务调度与实际模型行为仍待用户安装验证。没有发送消息到正在运行的业务会话，没有更改业务项目或其会话记录。

产物：`dist/gary-dsh-agent-teams-0.1.53.tgz`（包内版本与 17 项资源逐文件核对）。保留 0.1.52 通信详情异常隔离及此前所有改造。


2026-10-12：Agent Teams 0.1.52 处理点击通信线路后整个工作台空白的渲染失败路径。

已确认源码风险：通信详情与列表直接对 sentAt 调用 toISOString，缺失或无效时间会抛 RangeError；工作台外层卸载时释放布局租约，会恢复中间主对话。当前持久会话中的真实发送时间完整，未取得用户本次点击的客户端异常栈，不能断言现场一定由缺失时间引起，也不能认定重启或新对话是修复条件。

实现：统一使用 MessageTime，合法时间保持真实日志时间；缺失／越界时间显示「时间不可用」，不替换为当前时间。MessageInspector 内局部错误边界保留原始错误与控制台诊断，外层关闭按钮、工作台及画布保持挂载；关闭重开可重新渲染详情。不吞成成功结果、不改团队任务或消息日志。视觉沿用已有详情样式及官方正文组件。

验证：一项定向回归已通过，覆盖真实面板消息选择入口、合法时间、缺失／NaN／越界时间、异常详情隔离、关闭重开及布局保留。打包所需一轮 prepack 已通过：严格类型检查、客户端 bundle 和 56 项现有／新增测试通过。最终官方客户端点击、实际视觉与本次现场错误栈仍未验证。

产物：`dist/gary-dsh-agent-teams-0.1.52.tgz`（包内版本、客户端标记和 17 项资源逐文件核对）。保留 0.1.51 快捷截图接入、组合输入稳定及之前的压缩恢复、叠卡和通信增量动画。


2026-10-12：Agent Teams 0.1.51 / 快捷截图 0.2.2 支持工作台子 Agent 截图，并稳定中文输入法组合阶段的编辑区高度。

根因与边界：快捷截图主动跳过全部 subagent；当前 rc.2 的 SubagentPromptRequest、Session.prompt 和 Host.prompt 实际支持 image，普通 file 仍被拒绝。改为允许 continuable 子会话，仍复用官方 createDrafts／addAttachments／sendSession 与截图桥，不自动发送。工作台增加可见面板标记，面板显示时主会话不得抢收；隐藏、关闭、失焦及图片读取期间切换仍拒绝回填。原生快捷键与捕获程序未改，左右 Option 是同时按下一次。

官方编辑器在组合输入期间隐藏尾部提示，窄容器中存在提示换行导致高度变化的路径。本版只在嵌入面板持续移除该尾部提示，并在 compositionstart 固定编辑区当前高度，compositionend 后一帧恢复原样式；失焦及卸载同步恢复。不改候选文字、Lexical 内容、输入法事件、queue／steer 或模型设置。具体原生输入法与客户端视觉尚未实测。

最小检查：截图插件 12 项检查通过，覆盖子 Agent 自身草稿、主会话不抢收、面板切换拒绝旧目标、限制和提交锁定。工作台组合输入定向组件检查通过，覆盖高度锁定、候选提交、正文保留、失焦和卸载恢复；jsdom 不能证明系统候选窗或真实高度观感。工作台本轮 prepack 的类型检查、客户端生成及 55 项检查全部通过。未安装、启用或重启官方客户端。

产物：`dist/gary-dsh-agent-teams-0.1.51.tgz`、`dist/gary-dsh-screenshot-0.2.2.tgz`。两包版本、锁文件及包内资源交付前逐文件核对；工作台继续包含上下文压缩恢复、通讯增量动画与半遮挡任务叠卡。


2026-10-12：0.1.50 重做任务组呈现。移除展开／收起状态及按钮，固定负责人行高；任务卡按宠物插件标题叠卡的关系半遮挡显示，前景卡完整展示，后方卡露出标题和边缘。滚轮、方向键、左右按钮切换前景卡；后方卡首次点击切换，前景卡再次点击打开详情。保留真实任务顺序、当前运行卡自动回焦、历史详情关闭后的当前工作定位与 reduced-motion。

验证：类型检查及任务组定向 UI 检查通过，覆盖叠卡不改画布行高、滚轮阻止画布缩放、前景切换、后方卡点击、历史返回和视图切换。实际官方客户端的遮挡尺寸、滚轮手感、主题和视觉层级仍待用户安装验证。

产物：待本轮 prepack 后核对。


2026-10-12：0.1.49 增强上下文压缩恢复。固定协作规则与官方动态团队事实分开；任务描述维护目标、约束来源、验收、证据、阻断和下一步，快照保留原文并显式说明截断／省略，最多 10000 个 UTF-16 字符。官方 host-only 投影读取成功 compaction/end，并通过 rc.2 runtime-context 快照和未中断模型回复识别一次呈现；诊断组装不消费，失败压缩不触发，重载从日志恢复。

只使用官方 TeamService、SystemPrompt.context／variable 和 SessionProjectionRegistry，不自行修改历史任务或日志，不启动／恢复成员、不自动发消息、不重派任务。静态规则要求模型持续维护任务描述及压缩后核对，不能由提示存在或检查通过断言真实模型已执行。历史未登记的用户纠正／约束仍可能缺失；资料不提升为系统权限。

最小检查：打包内类型检查、客户端生成及一轮 54 项检查全部通过。扩展真实 rc.2 SystemPrompt／SessionProjectionRegistry／Session／TeamService 检查，覆盖原文、模板字符、角色隔离、字符预算和省略、空错误压缩、重复压缩、诊断不消费、未中断回复回执及重载回放。代码复核补充动态上下文撤回、fork 继承边界和冷回放后，压缩恢复一项定向复验通过；未重复全套检查。Agent／持久层使用有界适配器，未调用真实模型或替代官方摘要器。实际官方客户端连续多次自动压缩、成员持续执行、任务记录维护与恢复核对尚待用户安装验证；未安装、启用或重启官方客户端。

产物：`dist/gary-dsh-agent-teams-0.1.49.tgz`。确认版本、锁文件、客户端版本标记及包内 17 个资源；context.mjs 与 wait.mjs 均在包内。保留此前 0.1.48 通讯列表和动画改动。


2026-10-12：0.1.48 优化通讯密度与增量动画。列表改为最新在上并标注排序；发送时间取真实 team/message/queued 的 SessionEvent.time，送达不改时间。折叠预览合并空行、最多两行，展开保留完整官方 Markdown；移除重复气泡外框、方向错位及底部展开行，缩短收发关系占用。详情同步显示发送时间。

根因：画布原先仅保留每对 Agent 的最新消息，同一快照多条增量可能遗漏；SVG 默认 begin=0s 相对文档时钟，后续动态插入可能错过动画。现在每路径保存真实消息 ID、按观测顺序排队，每条各飞一次；使用 begin=indefinite 与 beginElement 显式启动运动／透明度。重复快照或送达不重播，首次历史、隐藏恢复和减少动态效果不补播。复用已有正式事件订阅与刷新，不将动画作为消息送达证据。

验证：真实 Session／TeamService 的发送时间保持与增量动画定向检查通过；通讯列表组件检查通过。jsdom 不测量 React Flow Handle，因此独立挂载真实 MessageEdge 核对 SVG 显式启动合同，不宣称画布几何或视觉通过。打包所需类型检查、客户端生成与一轮 54 项现有检查全部通过。

产物：`dist/gary-dsh-agent-teams-0.1.48.tgz`。版本／锁文件／客户端标记及包内 17 个资源逐字核对通过。未安装、启用、重载或重启官方客户端；实际通讯列表、后续飞行、主题及连续实时消息仍待用户安装验证。


2026-10-12：0.1.47 优化主 Agent 等待策略：委派后先推进不依赖结果的独立工作；确实依赖成员结果且没有其他工作时，用公开注册工具 gary_team_wait 等待。默认 10 秒、上限 30 秒，通过官方 TeamService.waitForChange 和当前 Lead 的 session/event 响应团队变化及新输入。

插话只让本次等待返回下一步骤；排队仍留在官方 next-turn Inbox，通过公开 ToolRunContext.concludeTurn 让出当前等待轮，供官方驱动器处理下一轮。原始输入、任务、成员执行不改写、不取消、不自动完成。已有队列也能让轮；同时存在插话时优先下一步处理。返回超时、团队变化和无活动成员后，规则要求重新核对任务、结果、阻断和独立工作。仅已有团队的 Lead 被 Tools.guard 引导到可响应等待，子成员及普通会话等待不受影响。停用解除工具／guard并取消在途 waiter。

类型检查、客户端生成及打包内一轮 52 项检查全部通过。新增两项定向检查使用真实 rc.2 Tools、TeamService、Session 与 Cordis，验证插话唤醒、queue保留及官方 concludesTurn 标记、等待前已有输入、其他会话隔离、成员变化、虚拟时间超时、无活动成员、参数约束、用户停止和停用清理。开发中先修正官方输出 JSON Schema 的 required 数组及测试适配器 render 声明，之后上述一轮全部通过。live Inbox／Agent 为有界适配器，未调用真实模型或实际驱动器连续轮执行。

产物：`dist/gary-dsh-agent-teams-0.1.47.tgz`。版本／锁文件／客户端标记、兼容范围及包内 16 个资源逐字核对；wait.mjs 已纳入包资源，HarnessError 的 dsh-llm peer 固定为 rc.2。未安装、启用、重载或重启官方客户端；主 Agent 是否先推进独立工作仍是模型按规则判断，真实客户端持续输入、queue下一轮启动、自动分工和后续结果收集待用户安装验证，不能由工具合同检查宣称验收完成。

2026-10-12：0.1.46 移除主／子 Agent 面板独立引导记录、画布引导次数角标及无消费者统计读取。完整历史仍由官方 conversation.content → ChatView 在对应 SessionProvider 内呈现，保留历史分页、预览、定位及 Composer；不删除用户消息、旧提示或待执行队列。

只读核对 rc.2 官方 ChatView 与 TurnNavigator：回合导航在至少两个已知回合时渲染，官方 CSS 在容器 900px 以下隐藏，而现有成员面板上限 720px。仅在 embeddedConversation 内对已核对 nav.eGxaPq_frame 恢复 display:block，保留官方组件样式和行为；固定目标仍为 0.2.0-rc.2，后续版本需重新核对该选择器。常规会话不受此局部规则影响。

最小检查：类型检查、客户端生成通过；打包内一轮 50 项检查中 49 项通过，1 项嵌入会话检查仍用错误的节点选择器，改为真实 member:lead 图标后定向复验通过。维护既有检查确认移除入口、普通图标点击可打开、关闭保留引用、关联任务仅写草稿，以及根投影读取不扫描子历史、不写日志或启动 Agent。没有新增完整历史系统或额外测试套件。

产物：`dist/gary-dsh-agent-teams-0.1.46.tgz`。包内 15 个资源、版本／锁文件／客户端标记逐文件核对。组件适配器不代表官方客户端历史分页或视觉验收；未安装、启用、重载或重启官方客户端。实际窄面板导航位置、预览、回合切换和历史加载待用户安装验证。

2026-10-12：0.1.45 修正后续委派与任务登记脱节：每轮提示附上官方任务快照，Lead 委派前 reassign，成员承接前核对并 claim；明确静态盘点也属于任务承接，旧 completed 卡不能代表新工作。已完成卡不再显示负责人的当前运行状态；运行成员没有关联的进行中任务时显示登记缺口。

只读核对 session-9d0fcf11-fef5-45b7-a4d8-ff64f45bf04e 的最新持久日志与官方 rc.2 任务服务：Lead seq 3827／3834 分别将 task-10／task-8 发给 newbiz-dev／hall-dev，未要求 claim；两位成员继续工作但没有对这两卡调用 task_update。task-8／10 最新仍为 revision 1、pending、无 owner；efficiency-dev 的 task-9 则为 revision 3、in_progress、有正确 owner。工作台显示的是官方任务记录；不是任务移动动画或刷新遗漏。send_message 与任务更新是独立合同，reassign 会登记负责人并置为 in_progress，但不会启动成员。

本版仅改插件提示与画布展示，不解析通讯文本自动分配、不写历史任务、不恢复成员或发送业务会话消息。提示快照使用官方 listTasks 并保留 revision／ownerName／ready／blockedBy；动态提示读取保持只读。历史未登记任务需 Lead／成员在后续提示组装时核对并通过官方工具补登记，安装或重载本身不自动改变其归属。角色规则是模型指引，实际执行仍须用户真实会话验收。

类型检查、客户端生成及打包所需一轮 50 项检查全部通过；扩展真实 SystemPrompt／TeamService 检查以验证官方登记后主／子任务快照更新、读取不写日志或启动会话。新增 1 项 UI 检查核对消息不伪造归属、已完成卡不显示当前运行、缺口提示、真实任务更新后新卡归位及实时停止。组件适配器不代表官方客户端视觉验收，实际运行调度、历史登记补齐、主题及动效未验证。

产物：`dist/gary-dsh-agent-teams-0.1.45.tgz`。版本、锁文件、客户端标记及包内 15 个资源逐文件核对；未安装、重载或重启官方客户端。


2026-10-12｜0.1.44：同一负责人多任务默认叠层折叠，展开后固定高度局部滚动；新增任务不再无限拉长画布。查看已完成任务期间保留阅读位置，关闭详情仅在负责人实际运行且仍有进行中任务时平滑返回当前工作。跨组依赖聚合，组内依赖保留在详情；切换视图保留画布。

沿用现有任务卡、官方 Button 与主题 token。动效参考 Great UI Accordion 的高度展开／收起关系，以现有 CSS 和 React Flow 节点插值实现，没有新增动效依赖；支持减少动态效果。检查过程中修正任务 ID 品牌类型和测试页签名称／数量查找；最终类型检查、客户端生成及 49 项检查全部通过。新增两项检查覆盖任务组数量、依赖映射、局部滚动、重复历史返回、实时停止、视图切换及折叠键盘焦点；jsdom／组件适配器不能证明官方客户端真实几何、焦点与视觉。未安装、启用、重载或重启官方客户端，实际滚动、展开动效、主题与桌面位置恢复仍待用户安装验收。

产物：`dist/gary-dsh-agent-teams-0.1.44.tgz`；版本、锁文件及客户端标记一致，包内 15 个资源逐文件核对。未宣称官方客户端验收通过。


2026-10-12：根据用户确认的持续团队流程，将原统一静态组队提示改为 rc.2 官方 SystemPrompt.section 动态 text(context)。每次组装读取真实 agentTeams.membership 与 listMembers，主 Agent 有官方成员后注入持续统筹、每轮分工评估、复用成员、主动验证与结果复核职责；团队子 Agent 注入补充处理、职责内新增报告、超出范围向 Lead 交接及承接确认规则。共用规则要求归并细碎任务、区分发送／送达／承接／完成、部分验证不自动结清，并核对浏览器目标、原快照动作及真实请求证据；工具实际受阻才请求用户最小协助。

没有改浏览器工具、官方运行时、业务项目规则、原用户 queue／steer 或历史会话。官方团队消息仍按其原生即时交付／steer 合同处理，未额外自动转发全部输入。角色规则是模型提示，不能当作确定性调度器，也不能保证每轮都分派。

最小代码检查：入口与生成客户端 JavaScript 语法通过；打包 prepack 所需类型检查、客户端生成及一轮 47 项检查全部通过。新增 1 项既有文件内的集成检查，使用真实 rc.2 SystemPrompt 与 TeamService 核对首次无成员、创建成员后的后续组装、主／子身份隔离、其他普通会话及非团队子任务隔离、团队停用即时撤回、插件卸载清理、不写日志／不启动会话；保留其他插件提示。该检查证明注入与隔离，不证明 LLM 实际协作行为。版本、锁文件、客户端标记及包内 15 个资源与本地源码／生成文件交付核对。

未安装、启用、重载或重启官方客户端，未给用户指定的其他会话发送消息。真实验收待用户安装：同团队连续新任务由 Lead 主动判断分工；验证成员复用；子成员职责内新增同步、超范围报告及 Lead 确认交接；部分验证与真实阻断处理；普通会话与用户输入排队／插话保持。不存在真实模型行为验收通过的结论。

产物：`dist/gary-dsh-agent-teams-0.1.44.tgz`。

# Agent Teams 工作台 0.1.42 验证记录

2026-10-12：按用户通讯详情截图优化阅读层级。正文去掉整块灰底和嵌套内边距，以轻分隔线与收发关系区分；13px 调为官方 14px 字体、1.8 行距，最大正文宽度 680px，段落／列表间距增加、标题分级。原始软换行在段落与纯文本列表项中保留；官方硬换行的 br + 换行字符只呈现一次，块列表避免额外空行。嵌套编号在外侧缩进，长行内代码／URL 换行，代码块与表格继续局部滚动。收发关系可自然折行，消息 ID 默认折叠。继续使用官方 MarkdownText，不改原文、通讯或任务／Agent 状态。

参照为用户截图、当前消息面板与 rc.2 官方 Markdown DOM／主题 token；仅修改通讯详情作用域样式，无新增依赖、动效或测试。类型检查、客户端生成及打包所需一轮 46 项检查全部通过；随后将硬换行规则扩展至强调文本内的 br，并重新生成客户端，未重复无关检查。客户端 JavaScript 语法、版本／锁文件／标记及包内 15 个资源交付核对。未安装、重载或重启官方客户端；真实明暗主题、软／硬换行、列表、长链接及滚动视觉仍待用户安装验证，不能将适配器检查当作官方 Markdown 视觉验收。

产物：`dist/gary-dsh-agent-teams-0.1.42.tgz`。

# Agent Teams 工作台 0.1.41 验证记录

2026-10-12：根据用户截图反馈，删除 Agent 名称旁全部常驻状态文字和对号／暂停／感叹号等重复符号，清理相关样式、动画及未使用图标导入。保留角色主体表情、动作、工作短线、短暂气泡以及 title／aria-label 详细状态。任务卡继续独立显示任务状态，负责人活动边框保持。

排查发现 Agent 视觉状态还根据名下任务全部完成、全团队完成及任务依赖推断，已解除这层关联。运行和待交互沿用官方会话实时事实，准备／失败来自成员事实，无运行时待命；官方 completionUnread 仅表示主视图外观察到本轮停止后的未读提醒，不能当作任务成功。该提醒仅触发本轮结束角色反馈，提示改为“本轮已结束”，主／子 Agent 中英气泡改为本轮结束／待命语句，不宣称任务完成。没有新增动效或依赖，保留隐藏暂停和减少动态效果。

类型和客户端生成通过；prepack 一轮 46 项中 45 项直接通过，唯一失败为既有用例仍假设任务完成后立即有完成气泡。移除该过时断言，保留独立会话结束、任务完成不影响 Agent、颜色、节点与删除等检查，仅定向补跑该项通过，未重复全量检查。原有气泡错峰／轮换检查在首轮通过。客户端 JavaScript 语法、版本、锁文件及包内 15 个资源交付核对。未安装或重启官方客户端，实际角色反馈、缩放、主题及气泡视觉待用户安装验证。

产物：`dist/gary-dsh-agent-teams-0.1.41.tgz`。

# Agent Teams 工作台 0.1.40 验证记录

2026-10-12：按用户反馈将任务 in_progress 的“已领取”恢复为“进行中”，英文恢复 In progress，统计恢复“进行中任务”；底层任务状态不变，不恢复无真实比例的进度条。仅进行中且负责人实时状态为 running 时，任务卡原有左侧身份色边框以纵向短亮段流动；待交互、停止、失败或完成后停止。负责人文字同步复用角色实时状态及待交互优先级，避免旧 HTTP 快照误报运行。

边框表达负责人活动，官方未提供具体任务执行定位，不能把一个负责人多张任务的流动解释成全部同时执行。支持隐藏画布暂停和 prefers-reduced-motion 静态显示。继续沿用此前 Great UI Terminal Loader 持续活动反馈原则，使用现有 CSS，无新增依赖。

类型、客户端生成及 prepack 所需一轮 46 项检查通过；增强既有实时状态检查验证边框随运行／待交互／实时停止切换，未新增测试文件。客户端语法、版本、锁文件及包内 15 个资源交付核对。未安装或重启官方客户端，实际主题与边框流动效果待用户安装验证。

产物：`dist/gary-dsh-agent-teams-0.1.40.tgz`。

# Agent Teams 工作台 0.1.39 验证记录

2026-10-12：按用户截图反馈，仅移除画布成员名称旁的“运行中”状态文字与占位。运行仍通过角色主体动作、侧边短线和底部工作节奏表达，图标 title／aria-label 保留运行说明。其他状态及统计保持，未改真实状态判定。

类型、客户端生成和 prepack 一轮 46 项检查通过；未新增测试。客户端 JavaScript 语法、版本、锁文件及包内 15 个资源交付核对。未安装或重启官方客户端，实际桌面视觉仍待用户升级验证。

产物：`dist/gary-dsh-agent-teams-0.1.39.tgz`。

# Agent Teams 工作台 0.1.38 验证记录

2026-10-12：依据用户截图中蓝色运行角标／绿色完成圆章与金黄主控、橙色审核成员不协调的反馈，删除右下角全部彩色圆章。运行使用角色两侧节奏短线、角色原动作与底部三段短线；准备中为底部三点。主体成员图标 42px → 48px、主控 52px → 58px，保持节点与连线锚点；等待／完成／阻塞／失败符号融入状态文字行，保留原有表情、一次完成反馈与常驻状态。未运行降低图标强调度。

成员根节点沿用已有身份色变量，名称、状态和动态标记同源，浅色主题文字混入主文字色以增强对比度，暗色沿用原身份色；消息聚焦改用下划线，失败文字保留错误色。减少动态效果保留静态短线／符号，隐藏画布继续暂停。官方实时状态、待交互优先级及任务语义未改。已查阅 Great UI Terminal Loader 页面，参考持续工作指示原则，以现有 CSS／SVG 实现，未新增依赖。

类型、客户端生成和打包所需一轮 46 项检查全部通过；既有实时状态用例适配失败符号与文字同行断言。浅色文字对比度样式收敛后仅重新生成客户端资源，未重复全量检查。客户端语法、包内 15 个资源、版本与锁文件交付核对。未安装或重启官方客户端；桌面实际缩放、浅深主题、动效辨识度及视觉协调仍待用户安装验证，不声明视觉验收通过。

产物：`dist/gary-dsh-agent-teams-0.1.38.tgz`。

# Agent Teams 工作台 0.1.37 验证记录

2026-10-12：针对用户红框中的输入框下方区域，将现有引导记录入口移至顶部成员状态旁，收起时同行、空间不足自然换行；展开仍使用官方 DisclosureRow 和原历史记录／错误信息，最多 140px 内滚动。删除底部独立记录行的占位和 12px 上边距，顶部状态区间距由 14px 减至 8px。只保留官方紧凑的性能信息行，不重造 Composer 或覆盖其控件外观。

参照用户截图及 rc.2 官方 InputBar、StatsPills、DisclosureRow 源码和公开 props。类型检查、客户端资源生成与 prepack 所需一轮 46 项检查全部通过；JavaScript 语法、包内 15 个资源、版本与锁文件交付核对。未新增测试、未安装或重启官方客户端；真实桌面视觉、记录展开和滚动效果待用户安装验证，不声明视觉验收通过。

产物：`dist/gary-dsh-agent-teams-0.1.37.tgz`。

# Agent Teams 工作台 0.1.36 验证记录

2026-10-12：按用户红框反馈压缩顶部标题与视图标签栏，由 62px＋40px 改为 36px＋36px，总高 102px → 72px。减少边距及标签栏留白，保留字号、30px 按钮点击区域、目标省略和原有切换行为；仅工作台直属错误提示位置改为 80px，其他面板提示不变。

类型复核、客户端资源生成及 JavaScript 语法核对通过。打包前 prepack 已执行一轮，完整测试输出未回收，不据此声明测试通过；本次未新增测试。交付核对包内必要文件、版本、锁文件及生成样式。未安装、重启或操作官方客户端，实际高度和视觉仍待用户安装验证。

产物：`dist/gary-dsh-agent-teams-0.1.36.tgz`。

# Agent Teams 工作台 0.1.35 验证记录

2026-10-12：用户反馈 task-5 显示进行中但负责人会话已待命。截图中任务卡负责人和会话面板都显示“未运行”，正文明确保留 task-5 in_progress、未 complete/release；没有点击面板停止执行的证据。只读检查本机 `.dsh/profiles/desktop/node_modules/@gary/dsh-agent-teams/package.json` 为 0.1.32，client.js 不含 useSessionStatus；安装资源尚未包含 0.1.34 的实时反馈。该记录证明磁盘安装状态，不等同于已读取客户端内存模块版本。没有安装、启用、重载或重启客户端。

官方 rc.2 TeamService 的 claim／reassign 将任务设为 in_progress 并保存 owner，complete／release 才关闭／释放；成员运行状态独立读取 live Agent。工作台可见时每两秒补充读取并订阅团队事件；会话展示只保留引用，不调用停止。因而历史未关闭任务重载／重启后仍在，不需要新对话绕开。

本次将 in_progress 的显示统一改为“已领取”／Claimed、统计改为“已领取任务”，适用于画布、任务板、详情与筛选；移除仅因 in_progress 产生的常驻任务光晕，保留身份色和任务真实状态。不自动完成、释放或重开 task-5，不把待命误报成官方审批暂停。本版包含之前全部布局和实时状态优化。

严格类型、客户端生成及打包所需一轮 46 项检查通过；增强既有真实 TeamService 检查，验证已领取任务的 Agent 转 idle 后仍为 in_progress，重建桥接保留 owner 和任务状态、不启动 Agent。客户端语法、包内 15 个资源与版本逐字节核对。官方客户端升级生效、历史团队的实时状态及视觉仍待用户安装新包验证；未操作真实业务任务或运行会话。

产物：`dist/gary-dsh-agent-teams-0.1.35.tgz`。历史记录如下。

# Agent Teams 工作台 0.1.34 验证记录

2026-10-12：针对用户截图中主 Agent 执行不明显，按 GaryUI 沿用现有角色造型、固定身份色、20px 状态角标和官方语义色；执行中增加三段工作条，加强原角色动作与笔画；名称旁常驻状态文字。等待审批／用户回答／方案确认显示暂停角标与准确文字，角色停止工作动作；准备中、依赖阻塞、失败和完成保持可区分的标记，完成只播放单次对号反馈，不恢复已移除的运行光圈。

状态合同：使用公开 useSessionStatus 的 running／pendingInteraction，已核对官方 rc.2 approval、question、plan-review 交互域。待交互优先于 running 和旧任务完成；running=false 立即清除 HTTP 旧运行快照的工作状态，分派线同源判定。新出现的待交互成员立即显现，不被入场动画延迟；等待交互不播放趣味忙碌气泡。不推测自然语言确认句、不启动冷会话、不自行提交审批。官方未发布待交互事实时，仅按已知运行／任务事实呈现。

动效参考已查阅 Great UI 组件目录与 Terminal Loader 页面，参考持续工作指示与状态切换的原则，以现有 CSS/SVG 实现；未复制组件源码、引入新依赖或修改身份配色。保持画布隐藏暂停和 prefers-reduced-motion，减少动态效果时保留工作条／暂停／完成等静态符号与状态文字。

最小检查：初次类型检查发现默认状态分支被类型收窄，已改为明确的 inactive；之后严格类型、客户端生成及 prepack 所需一轮 46 项检查全部通过。新增一项真实 React 画布检查覆盖运行标记、审批／回答／方案确认／未知域、无需 HTTP 刷新的恢复与停止、旧任务完成不覆盖审批、节点身份保持和失败标记；其余既有检查通过。客户端 JavaScript 语法、包内 15 个资源、锁文件与版本逐字节核对。未安装或重启官方客户端，实际明暗主题、缩放后的动画辨识度、文字空间和等待交互表现仍待用户升级验收。

产物：`dist/gary-dsh-agent-teams-0.1.34.tgz`。此前工作台布局与会话能力记录如下。

# Agent Teams 工作台 0.1.33 验证记录

2026-10-12：根据用户安装 0.1.32 后的中间空白区域反馈，改为 Teams 停靠标签可见时隐藏正常对话列、工作台占据导航之外的内容区。关闭成员面板仍停留工作台；切走、隐藏、关闭标签或卸载面板时恢复正常布局。浮动面板不占内容区。

复用官方标签条、main.conversation 槽位、会话 Factory 和原导航；rc.2 未提供保留导航的独占模式，本次仅在当前官方三列容器添加本插件标记和作用域布局规则，依赖已核对的 rc.2 data 属性与 inline 首列 px 宽度，不宣称其他版本兼容。不改写官方列宽、展开模式或发送偏好；导航变更由受控观察同步，清理时删除自有属性／变量。工作台与成员面板共享一次槽位覆盖并计数释放，解决唯一 Lexical 编辑席位问题；不调用 Agent prompt／cancel。

打包检查：严格类型和客户端资源生成通过；prepack 一轮 45 项中 43 项通过，两项失败暴露重复槽位注册和挂载时序问题，已修正为共享覆盖。修正及移除无用返回回调／文案后，重新生成资源，相关三项定向检查通过，未重复全量测试。新安装包 15 个资源、版本和锁文件在交付前逐字节核对。实际官方客户端的完整宽度、标签恢复、窗口拖动及输入焦点仍待用户升级验证；未安装或重启官方客户端。

产物：`dist/gary-dsh-agent-teams-0.1.33.tgz`。此前 0.1.32 的任务、会话、持续协作及子会话附件限制保持，历史记录如下。

# Agent Teams 工作台 0.1.32 验证记录

2026-10-12。唯一目标仍为官方 DeepSeek Harness 0.2.0-rc.2。按用户确认执行整体优化；使用 GaryUI，参照官方会话 Factory、Composer、Menu、Input、Checkbox、Button、MarkdownText 与 Modal，不维护第二份会话编辑器。

## 本次代码与合同

- 删除授权模块的逐轮 guard 及注册，保留组队指令候选／入口识别；系统说明要求相关后续工作延续既有团队，复用成员、补充归并、独立交付建卡。官方的显式用户组队政策继续生效。这不是前端自动调度保证。
- 新增 AgentConversation：公开 SessionReference／SessionProvider＋conversation.content 装配，正文／工具过程／Composer／QueueDock 都由官方提供。与左侧同一会话时临时 shadow main.conversation 让出编辑席位，关闭恢复。已访问会话引用按根团队缓存，同团队下拉切换复用，换根会话或卸载释放；不调用 prompt／cancel，不终止 Agent。
- 原客户端 guideMember 固定 steer 路径已删除；官方默认 busyEnter=queue，保留用户已有偏好和原插话、停止语义。历史引导读取保持原来源，新消息只在官方会话记录。
- rc.2 子会话 Composer 禁用附件 intake，公开 input face 不暴露完整创建／序列化链路；没有复制私有实现或绕过该边界。根会话保留官方附件入口；子会话图片／文件尚不支持，面板拦截粘贴和拖入并显示实际限制，防止根会话的 document drop 监听误收。
- 任务循环进度、状态脉冲与仅由 in_progress 驱动的活跃归属线已删除；卡片显示负责人真实状态，统计标为“进行中任务”。任务状态不随 Agent 停止自动完成。
- 任务列表、详情、表单重做；容器查询控制列表／详情和单栏返回，画布实例不因开任务详情重建。标题搜索、状态／负责人筛选、完成折叠、Markdown、依赖标题跳转／可搜索复选、范围换行／复制、元信息折叠。补充任务将 ID／标题插入负责人或 Lead 的可见草稿，不自动发送。
- 编辑 CAS 使用原始 revision；冲突保草稿，显式采用最新 revision 后才重试，退出编辑保留任务草稿。官方 edit 与 set_dependencies 仍为两次 CAS，部分成功不回滚或伪装原子保存。负责人在详情独立分配，新任务保存后再分配。删除优先可选 garyFeedback.confirm，无提供者时官方 Modal；取消及提供者卸载不执行删除。

## 最小检查与实际限制

严格类型、插件客户端资源生成通过。打包所需既有检查执行一轮：首轮 43 项中 42 项通过，唯一失败为新增取消请求夹具缺少 sessions.binding，修正夹具后该文件 3 项定向复验通过；未重复全量检查。后续涉及的 UI 文件 11 项定向复验通过；追加一项子会话地址／附件拒绝／同团队缓存／换根释放检查通过。未构建原 Gary 或完整 Harness。

React／SlotCore 合同检查核对：嵌入 Factory 名称与参数、根会话唯一席位注册及恢复、关闭保留引用、continuable 子地址、同团队切换复用、换根释放、历史引导展示、任务关联不发送、CAS 冲突保留草稿及显式新版本重试。官方 Button／Modal／Composer／Markdown 使用适配器，**不能作为官方客户端真实渲染、队列执行、焦点或视觉验收证据**。guard 不再注册与持续协作系统指引由真实 Cordis 生命周期检查核对，模型实际分派仍待用户会话验证。

0.1.32 包交付前核对版本、全部资源与本地源文件内容；产物 `dist/gary-dsh-agent-teams-0.1.32.tgz`。本次未安装、启用、升级或重启官方客户端，未触发真实项目流水线，未修改只读 Gary 工程。待用户安装验证：真实消息／工具过程、queue／steer／停止、唯一编辑器交接、草稿／根会话图片、宽窄容器阅读与编辑、明暗主题、团队后续轮分派。子会话图片是明确未实现项，不计为待验收已实现能力。

# 历史：Agent Teams 工作台 0.1.31 验证记录

2026-10-10，0.1.31：补齐用户引导记录，沿用 GaryUI 的紧凑元信息、真实状态与官方 DisclosureRow。成员图标旁为 32px 最小宽／24px 高的编辑图标与次数，避开右下角完成标记，不增加通讯线；成员面板及任务详情展示时间、完整原文与状态，默认折叠，标记点击直接展开。长记录局部滚动，使用官方浅深主题 token，不新增动效。

合同核对：rc.2 官方 Session.prompt 的第四参数保留根会话请求标识，但 addressed 分支重新生成随机 ID；子成员改用同一官方 remote.subagents.prompt 并显式注入 remote.subagents，仍先持有 addressed 会话、等待 ready，保留所有官方地址／权限／steer／错误／取消语义。独立请求 ID 通过真实 user 来源 rpcId 持久记录，正文不加标记。读取使用 sessionController.inspect，不 resolveAgent；排除 inheritedEventCount 前的事件。Inbox 插入代表已接受，user/message 代表已纳入执行，取消 splice 代表执行前撤销；不表示任务完成。读取异常逐成员返回，不吞掉或破坏团队视图。旧版来源无法准确区分，不自动回填。

定向检查已覆盖主控／子成员的标识、官方拒绝及取消、真实 Session 日志接受／执行／撤销与去重、重建桥接恢复、普通聊天／合成上下文／继承历史排除、日志失败隔离；真实 React 画布检查覆盖次数标记、点击展开、普通入口折叠、完整原文、发送失败保留输入、成功后刷新次数与接受状态。初轮新增测试的成员事件缺少 provisioning 起步、面板测试覆盖层与输入事件适配不完整，修正测试夹具后相关新增检查通过。jsdom 的官方 DisclosureRow 使用合同适配器，不能代替真实客户端折叠、鼠标命中或视觉验收。未安装、启用或重启官方 App，实际官方日志持久化、浅深主题与布局待用户安装验证。

产物与最终检查：严格类型、11 项本次涉及的定向检查、桥接／客户端语法及客户端资源生成通过；新包 15 个文件、版本与本地资源逐字节核对。产物 `dist/gary-dsh-agent-teams-0.1.31.tgz`。未执行完整 Harness 构建或全量测试，未做浏览器／官方客户端视觉验收，未修改旧 Gary 工程。

2026-10-10，0.1.30：新增 message-routing，使用当前插值／拖动节点位置计算通讯路由。主控相关分支共用独立蓝色主干，按稳定连线 ID 仅由一条边绘制；支线不重复描绘共用段，信封放在对应成员侧。通讯锚点为成员顶部 16px／主控 20px，与既有分派口 31px／38px 错开。短透明背景描边分隔偶发交叉，沿用官方浅深背景及通讯主题色。空隙收窄时从图标上方绕行；子成员互发分配稳定左侧通道，超过 6 条时收起常驻路径、保留信封，悬停或聚焦再展开。任意密集手动布局不保证零交叉。

信封增加 28×24 点击范围，支线保留独立命中区域，共用主干不冒充某一条具体消息。悬停实际角色图标／名称、支线或信封，以及键盘聚焦时突出相关完整路径及双方名称；无关连线降低强调，透明成员外框仍让出鼠标。Enter／空格查看真实消息，隐藏清理聚焦。最新回复复用双方分支、保持信封在成员侧，箭头／完整路径／单次信鸽按真实发送方向；历史不重播，常驻线路无循环动效。

严格类型检查、3 项路由检查、5 项既有流程／消息动效检查及 1 项增强 React 画布检查通过；路由检查覆盖三条分支共享一条主干、信封位置、反向回复、拖动绕行、删除与密集互发，React 检查覆盖实际角色悬停、双方聚焦、移出恢复及原节点身份。客户端生成、JavaScript 语法及新包 15 个文件逐字节／版本核对通过。GaryUI 用于现有角色比例、语义色、空间分配与键盘交互，沿用既有一次性路径动效，无新增依赖。未做浏览器／官方客户端视觉验收，未安装或重启客户端；实际浅深主题、交叉处层级、鼠标命中与动态路径效果待用户验证。产物 `dist/gary-dsh-agent-teams-0.1.30.tgz`。

2026-10-10，0.1.29：用户两张截图中的顶部入口均可见，但未见可辨识的运行反馈。已安装 0.1.28 客户端资源与本地一致；只读核对官方 App rc.2 的 agent-team 槽位默认优先级为 0，本插件 -10 可覆盖，未发现名称／优先级不匹配。旧动画仅在两档灰色间变化且透明度始终为 1，现改为官方主题强调色和 55%／100% 不透明度的 3 秒呼吸，保持 16px 图标与 28px 热区；减少动态效果保留静态强调色。未改运行判定、引导及消息静态方案，尚无组件实际卸载或崩溃证据。

严格类型检查及一项既有顶部入口 React 定向检查通过，覆盖普通主控不误亮、明确组队起步、子 Agent 独立执行、全部等待、能力关闭、隐藏恢复及旧响应隔离；客户端资源生成、JavaScript 语法及新包 15 个文件逐字节／版本核对通过。GaryUI 用于同区域比例、官方浅深语义色及减少动态效果，沿用既有呼吸实现，无新增依赖。未做浏览器／官方客户端动态视觉验收，未安装或重启客户端；实际呼吸强度和是否仍出现运行反馈中断待用户安装验证。产物 `dist/gary-dsh-agent-teams-0.1.29.tgz`。

2026-10-10，0.1.28：删除消息常驻虚线流动、周期亮光的 SVG／CSS 及信封呼吸；常驻信封只在没有 flightId 时显示。新消息保留原 2.4 秒单次信鸽、扑翼和尾迹，既有生命周期到期清理后显示静态信封；queued 只用透明度区分，不增加移动。不改变真实消息状态、点击查看及其他任务／成员动画。

严格类型检查、五项既有流程／消息动效定向检查通过；客户端资源生成、JavaScript 语法及新包 15 个资源／版本核对通过。生成资源确认无常驻消息流动／亮光／信封呼吸规则，保留单次信鸽与尾迹。GaryUI 用于遵循有界动效及减少动态效果要求，保留原官方浅深主题色。本次未做浏览器或官方客户端视觉验收，未安装或重启客户端；实际效果待用户升级确认。产物 `dist/gary-dsh-agent-teams-0.1.28.tgz`。

2026-10-10，0.1.27：趣味气泡复用 agentColorStyle 的浅深身份色与固定色阶；气泡背景、边框及小尾巴使用同一组变量。浅色背景为 10% 身份色混合官方背景，深色为 16%；文字始终使用官方主文字 token，不将金黄或薄荷色直接用于浅色正文。保留原尺寸、位置、阴影、pointer-events:none、3.2 秒动画及话术调度，只改气泡视觉。

严格类型检查、客户端资源生成、JavaScript 语法及新包 15 个资源／版本核对通过；包内规则核对浅深色选择、尾巴共用背景边框与主文字色。未新增测试或执行全量回归。GaryUI 用于复用身份色与保持文字层级，官方组件／业务接口无新增变更。本次未做浏览器或官方客户端视觉验收，未安装或重启客户端，实际浅深主题的颜色辨识度及阅读效果待用户升级确认。产物 `dist/gary-dsh-agent-teams-0.1.27.tgz`。

2026-10-10，0.1.26：按用户确认，将画布任务卡的归属颜色与负责 Agent 统一。AgentSymbol 导出共用色板变量函数，任务节点使用已固定的角色／色阶，CSS 按浅深主题选择同一颜色；竖线、运行边框及原有强调、进度条、全部状态文字和折角使用任务归属色。主控保持金黄，未分配或无法确认身份时保持原默认配色；改派更新，解除分配移除旧颜色。保留状态文字、进度动效、节点布局、依赖／消息线及 Agent 的绿色完成对号，不更改任务数据。

严格类型检查与一项既有真实 React 画布定向检查通过，新增断言覆盖未分配默认色、执行及完成保留准确浅深色阶、同类成员改派、主控金黄、解除分配清理旧颜色与任务节点保持；jsdom 检查的是实际组件变量和更新，不代表浏览器最终颜色验收。客户端生成、语法及新包 15 个资源／版本核对通过，产物 `dist/gary-dsh-agent-teams-0.1.26.tgz`。GaryUI 用于复用图标身份与保持文字／状态层级。本次未做浏览器或官方客户端视觉验收，未安装或重启客户端，实际浅深主题颜色与周围元素协调待用户升级确认。

2026-10-10，0.1.25：消息线新增两层短亮段（轻柔光晕与主题高对比核心），复用同一 getSmoothStepPath，pathLength=1 归一化沿发送方到接收方移动；5.5 秒周期中约 2.6 秒滑行后淡出、停顿。连线 ID 固定错峰，不新增计时器；节点拖动更新路径。SVG 装饰 pointer-events:none、aria-hidden，BaseEdge 点击及中间信封保持；新消息信鸽逻辑不变。亮光仅强调通讯方向，不表示重新发送。沿用画布隐藏暂停，减少动态效果隐藏亮光。

严格类型检查、客户端资源生成、JavaScript 语法与包内 15 个资源／版本核对通过；本次未新增测试或执行全量回归。GaryUI 用于主题色、有限光晕与减少动态效果，参考 Great UI Animated Path 的路径动效方向，以现有 SVG/CSS 实现，无新增依赖。本次未做浏览器逐帧或官方客户端视觉验收，未安装或重启客户端；实际亮光强度、错峰及路径效果待用户升级验证。产物 `dist/gary-dsh-agent-teams-0.1.25.tgz`。

2026-10-10，0.1.24：按用户截图反馈，仅调整消息详情关系区 CSS：去掉等宽两栏及标签／名称强制分行，改为自然宽度的紧凑横排；图标从 28×32px 调整为 24×24px，上下间距从 22／24px 收至 10／12px，方向箭头取消绝对定位。保留标签 12px、名称 13px、完整长名称换行与现有角色身份，正文和固定信息不变。GaryUI 用于空间分配与局部比例协调。

客户端资源生成、JavaScript 语法及新包 15 个文件与本地内容／版本核对通过；纯样式调整未增加测试或执行全量回归。产物 `dist/gary-dsh-agent-teams-0.1.24.tgz`。本次未做浏览器或官方客户端视觉验收，未安装或重启客户端，实际紧凑程度与长名称排版待用户升级验证。

2026-10-10，0.1.23：顶部入口按当前对话真实 running 成员进行 3 秒主题色呼吸提亮，等待／结束／读取失败静态；减少动态效果静态高亮。保留 16px 图标、28px 热区，不增光圈、缩放或旋转。官方投影给所有根会话补 lead，因此仅主控时还须本轮明确组队指令；已有成员、任务或通讯按真实投影判断。入口通过既有只读接口独立监听事件并每 2 秒补读，120ms 合批，不依赖工作台展开，不激活冷会话；切换、隐藏、卸载清理状态及请求。

严格类型检查与一项入口定向 React 检查通过，覆盖普通主控不误亮、明确组队起步、子成员独立执行、全部等待、官方能力关闭、隐藏恢复及旧会话迟到响应隔离。仅生成本插件客户端，语法与新包 15 个资源／版本核对通过；产物 `dist/gary-dsh-agent-teams-0.1.23.tgz`。GaryUI 用于保持入口比例、主题 token 和减少动态效果；查阅 Great UI 按钮动效目录后沿用当前 CSS，无新增依赖。本次未做浏览器视觉验收，未安装或重启官方客户端；实际浅深主题亮度与呼吸节奏待用户升级验证。

2026-10-10，0.1.22：按用户要求增强蓝色消息线：新增小信鸽携信、扑翼及跟随线路展开，新观测消息沿真实发送方到接收方飞行一次 2.4 秒；右向／左向镜像，图标保持直立。常驻线路为圆头短虚线缓慢流动，加中间小信封及轻微透明度呼吸，待送达流动稍快；移除原 queued 无限循环传输圆点。动画只反馈新消息被观测，不表示实际网络耗时或将已送达改成发送中。图标／尾迹不截获鼠标，BaseEdge 点击区域保留，详情语义不变。

类型检查、五项流程／消息动效定向检查和一项真实 React 画布检查通过，覆盖历史不重播、新消息一次飞行、状态及位置刷新不重启、反向消息接替、隐藏／减少动态效果丢弃及删除清理。仅生成插件客户端，语法与新包 15 个资源／版本核对通过；产物 `dist/gary-dsh-agent-teams-0.1.22.tgz`。GaryUI 用于现有线性图标比例、真实状态边界和减少动态效果，参考 Great UI Animated Path 的路径描绘原理，以现有 SVG/CSS 实现，没有复制组件或增加依赖。本次未做浏览器逐帧视觉验收，未安装或重启官方客户端；实际信鸽造型、飞行节奏、路径拖动及常驻视觉待用户升级验证。

2026-10-10，0.1.21：用户截图反馈 hover 蓝色消息线却显示主控「点击引导」。源码确认成员整块透明外框由 React Flow 设置 pointer-events:auto，且提示绑定 memberNode:hover；扩展名称容器也使用全宽命中。现成员外框始终 pointer-events:none，仅已显现图标及按实际文字收缩的名称恢复交互；提示仅由两处 hover 或键盘节点／名称聚焦触发。溢出职责保留滚动且使用 nodrag，成员点击仅接受图标／名称，职责不打开引导；等待阶段不提前启用。沿用 GaryUI 的局部命中、焦点及原样式，不改变节点几何、连线锚点或动效。

严格类型检查及一项真实 React 画布定向检查通过，覆盖外框 pointer-events:none、职责点击不打开引导、图标点击仍打开引导，保留既有画布及状态检查。jsdom 不做真实鼠标命中或 :hover 布局，不能代替浏览器／官方客户端连线穿透验收。本次未做浏览器视觉验收，未安装或重启官方客户端；实际消息线 hover／点击、名称和图标拖动待用户升级验证。仅生成本插件客户端，语法及新包 15 个资源／版本核对通过；产物 `dist/gary-dsh-agent-teams-0.1.21.tgz`。

2026-10-10，0.1.20：用户截图中的消息详情把整条正文作为 plain text 段落呈现，发送双方仅名称箭头，状态和技术 ID 常驻在正文下面，阅读层级不明确。现将详情独立为 MessageInspector，顶部双方标注发送／接收并复用固定角色造型及色阶，送达状态单独展示；消息正文使用 rc.2 官方 MarkdownText，不摘要、不改写，增加正文行距和段落／列表间距。ID 通过官方 DisclosureRow 默认折叠，新消息按 ID 重挂以复位。未知成员使用已有身份或通用造型，不猜测职责。GaryUI 用于消息身份、正文和技术信息的层级及局部密度，沿用官方浅深 token 和组件，没有新增依赖或额外动效。

严格类型检查、一项既有真实面板／通讯定向检查及一次实际 MessageInspector 静态渲染接入检查通过；后者核对消息原文完整传给 Markdown、双方标签及固定图标色阶、技术 ID 默认不可见和未知成员通用图标。静态检查的官方 Markdown／DisclosureRow 使用测试适配器，只证明参数与接入，不扩称为官方实际排版或折叠交互验收。仅生成本插件客户端，语法与新包 15 个资源／版本核对通过；产物 `dist/gary-dsh-agent-teams-0.1.20.tgz`。本次未做浏览器视觉验收，未安装或重启官方客户端，实际长消息排版与交互待用户升级验证。

2026-10-10，0.1.19：用户实测反馈最初主控与任务间距过远，短任务可能完成后才说话，等待成员缺少周期台词。根因是任务列始终预留队友位置、全局单条气泡串行，以及周期候选和计时器均仅覆盖 running，inactive 未进入等待话术池。现无队友时任务列从 x=542 收至 x=292，队友出现后复用原插值展开；气泡每约 6 秒公平轮换，最多两名以 700ms 错峰，新开工成员优先、等待及完成定时发言，inactive 使用待命台词。每句仍 3.2 秒，历史终态首次打开不立即重播，失败不周期重复。非常短暂且尚未被官方快照观测的运行状态仍不会补造开工台词。

六项气泡定向检查及一项真实 React 画布检查通过，覆盖短任务不等待主控整句结束、两条上限及错峰、等待／完成独立计时、公平轮换、终态替换、隐藏清理与原话术池完整轮换；图模型核对主控位置不变、队友出现后任务列展开 250。严格类型检查、客户端生成、语法及新包 15 个资源／版本核对通过。GaryUI 用于沿用现有气泡及位置插值，未增加依赖或改动图标、配色和状态动画。产物 `dist/gary-dsh-agent-teams-0.1.19.tgz`；本次未做浏览器视觉验收，未安装或重启官方客户端，实际间距及多气泡节奏待用户升级验证。

2026-10-10，0.1.18：成员 hover 提示改为「点击引导」，从绝对定位改为职责下方的独立一行；名称及职责取消省略号，按相邻节点和视口边界计算可用宽度，溢出时单句往返滚动、两端停留。任务卡片长标题同样滚动。ResizeObserver 跟随文字和宽度变化；减少动态效果时保留手动横向滚动。只扩展文字区域，不改变节点本体和连线锚点；不承诺人为将节点本体重叠时仍可完全避让。

严格类型检查及一项既有真实 React 画布检查通过，新增断言确认成员提示为「点击引导」。本地实际 TeamCanvas 预览中，成员名称在 220px 可用宽度下完整显示、职责溢出时动画运行；拖近任务节点后可用宽度缩为 56px，名称自动切换滚动，移回后恢复完整展示。职责与提示实测相隔 4px，没有互相遮挡。GaryUI 用于既有字体、间距、键盘和减少动态效果；参考 Great UI 的裁切区域与线性位移原理，以现有 CSS 实现，未引入依赖。

仅生成本插件客户端，核对新包版本及全部 15 个资源内容；安装包为 `dist/gary-dsh-agent-teams-0.1.18.tgz`。预览数据不进入安装包；本地组件预览不等于官方客户端验收，未安装或重启官方客户端，实际使用待用户升级验证。

2026-10-10，0.1.17：用户实测截图确认浅色图标偏沉、主控偏棕金，并追加暗色同类色阶不要深色。原浅色主控使用 #946800，七类角色含深褐与灰化档；暗色主控基础色已为 #F6C453，但悬停整图标降为 88% 不透明度会削弱亮度，截图具体像素也受缩放及抗锯齿影响，不认定为主题选择错误。现主控浅深均用 #F6C453，删除该悬停压暗规则，浅色 28 档全部提亮，暗色六类角色替换深／灰档，暗色开发绿保持已确认版本。遵循 GaryUI，以现有造型、角色色系和用户确认设计为参照；未改状态动画、尺寸或气泡。

严格类型检查通过；使用实际 AgentSymbol 的 React 静态渲染核对七类 28 档浅深变量、主控多状态固定金黄与 tone=0、预览同步及 hover 规则。浅色各档相对亮度均高于上一版，暗色 28 档在 #222222 背景最小图形对比度 5.47:1；主控保持用户确认的金黄色，不将该数值扩称为主控或正文对比度。仅生成本插件客户端并核对包内 15 个文件版本和内容，最新包 `dist/gary-dsh-agent-teams-0.1.17.tgz`。原图标预览 HTML 已同步新配色；本次未做浏览器视觉验收、安装或重启官方客户端，实际浅深主题效果待用户升级确认。

2026-10-10，0.1.16：按用户确认丰富趣味台词，28 池各十条中文及英文，共各 280 条。主控所有状态采用独立统筹口吻；其余七种角色开工／忙碌有各自身份话术，其余状态通用。按成员与话术池分别轮换，完整十条后才重复；身份与首次发言时间确定起句，状态轮询不消耗顺序，移除成员清理游标。沿用 GaryUI 的短文案及既有局部呈现；未改气泡 CSS、尺寸、频率或流程动画，不新增模型请求。

严格类型检查、五项气泡定向检查及一项真实 React 画布接入检查通过，覆盖中英文池各十条且无重复、八角色开工／忙碌专属、主控七类状态专属、多成员完整轮换、开工与忙碌顺序独立、终态与生命周期及单句渲染。首次接入检查暴露既有测试适配器仅编译单个 locale 文件而不解析新增词库 import，改为合并本地词库后该项通过；生产客户端本来即使用 bundle。仅生成本插件客户端、核对 15 个包内文件版本及内容，最新包 `dist/gary-dsh-agent-teams-0.1.16.tgz`。未进行本次浏览器视觉验收，未安装或重启官方客户端；实际换句及长短台词在现有气泡内的效果待用户升级验证。

2026-10-10，0.1.15：用户确认保留现有动画并新增角色趣味气泡。复用实际成员视觉状态，主控及八种角色有开工台词，忙碌时低频打气，完成／失败／阻塞及时切换；每条 3.2 秒、全画布单条错峰，历史终态不重播，隐藏及移除清理。气泡为无点击、无朗读的装饰性台词，真实状态和成员点击保持原语义；不写日志、通讯或模型上下文。沿用官方浅深 token；GaryUI 用于局部比例、轻量浮层与 reduced motion，参考 Great UI Floating Menu 的透明度／缩放反馈原理，用现有 CSS 实现，未引入依赖或复制组件。

严格类型检查通过；三项气泡调度定向检查及既有真实 React 面板／画布接入检查通过，覆盖轮询不重播、显现前不发声、忙碌低频、终态替换、历史抑制、隐藏清理、多人错峰及画布实例保持。客户端资源生成及新包 15 个文件版本／内容核对通过，最新包 `dist/gary-dsh-agent-teams-0.1.15.tgz`。本次未做浏览器视觉验收，未安装或重启官方客户端；浅深实际布局、缩放时气泡位置与完整运行节奏待用户安装验证。

2026-10-10，0.1.14：按用户实测反馈调整开发造型（含 checker）的四档绿色，以翠绿、叶绿、薄荷绿、青绿区分成员，去掉明显压暗和发灰的身份色。GaryUI 用于区分身份颜色与真实执行状态；保留原角色判定、状态表情、动作和完成对号，其他七种角色色系及图标尺寸不变。

类型检查通过；图形颜色在白底对比度为 4.97／4.29／3.89／4.44，在 #222222 暗底为 8.01／9.92／11.00／8.44，均超过图形 3:1 门槛。本地预览复用实际 TeamCanvas、AgentSymbol 与身份分配逻辑，已查看暗色画布四档绿色及 DOM 色值；演示数据不进入安装包。本次仅生成插件客户端并核对包内版本与资源，最新包 `dist/gary-dsh-agent-teams-0.1.14.tgz`。未安装或重启官方客户端，真实主题及执行效果待用户升级验证。

2026-10-10，0.1.13：用户截图反馈顶部入口图标明显大于相邻模式图标。根因为入口独立使用 24px 图标／32px 按钮；只在 trigger／triggerPiece 修改为 16px 图标、28px 按钮，SVG 不收缩并居中，实际描边 1px，继承官方语义色。参考 rc.2 官方 primitives 的 16px 默认图标、1px Regular 描边及相邻选择器 28px 控件规格。GaryUI 用于同区域尺寸、线宽和对齐一致；不改画布图标或运行逻辑。仅做类型、插件资源生成与包内资源核对，本地工具栏预览与官方客户端实测分开记录；未安装或重启官方客户端。最新包 `dist/gary-dsh-agent-teams-0.1.13.tgz`。

本地浅／深工具栏并排使用实际 AgentSymbol 和入口 CSS、官方 IconAgentPresetOutlineRegular 源码；DOM 实测双方 SVG 均为 16×16、按钮均为 28px 高，已查看最终截图。预览首次尝试导入整个官方 primitives 时缺少其余控件的依赖，改为仅提取只读官方图标实现用于预览，不新增依赖或改动宿主。该预览不包含真实官方 Header 的完整样式环境，因此实际客户端缩放与最终比例仍由用户升级确认。

2026-10-10，0.1.12：补齐整体增量流程编排。主控启动／新增拓扑反馈、分支先绘制、同批成员错峰显现、对应任务展开、真实状态表情衔接；批量成员数量增加不会线性积压，总显现约 1.3 秒内。新快照保留已有时间窗，完成／失败立即结束等待，删除清理，归属变化只重绘变化连线。布局插值保留进行中的轨迹，阶段切换和状态刷新不重置 440ms 移动；连线锚点移到角色本体旁，隐藏成员锚点圆点。首次历史加载、隐藏后恢复和重挂页签直接显示当前状态；减少动态效果直接更新。隐藏取消时间窗调度并暂停 CSS 动画。

已核对 rc.2 SessionBinding.eventSource 与 team/* v2 持久事件合同：仅订阅已保留根会话，team/* 或真实用户消息触发 120ms 合批读取；请求期间通知保留 dirty 标记并补读。2 秒轮询仍补充 live Agents 状态，不宣称全部推送，不激活冷会话。隐藏／切换／卸载释放订阅、计时器与旧请求。

检查：严格类型检查、仅本插件客户端资源生成通过。15 项定向检查通过（3 项编排时序、4 项客户端行为、8 项面板／生命周期），涵盖批量上限、重复抑制、增量接续、快速终态、历史／隐藏／减少动态效果、重分配、实际 DOM 等待与完成打断；后续轨迹调整后仅重跑受影响的画布用例。没有执行完整 Harness 构建或全量测试。

本地浏览器使用实际 TeamCanvas、AgentSymbol 与编排代码，演示数据和官方图标适配器仅位于不打包的 previews/。已查看完成画面、实际连线与绿色对号，并操作失败反馈；初轮预览遗漏身份缓存参数导致空白，修正后无新增运行错误，React Flow 仍有既有 attribution 提示。动态逐帧视觉及官方客户端真实事件／性能／主题效果尚待用户安装验证，本地演示不是官方客户端验收。GaryUI 用于描线顺序、状态及时性、键盘与减少动态效果；参考 Great UI Animated Path 的分段绘制原理，使用现有 CSS／React Flow 实现，没有复制组件或增加运行依赖。

最新安装包：`dist/gary-dsh-agent-teams-0.1.12.tgz`；打包时核对版本及全部必要资源，不包含预览、测试或 node_modules。未安装、启用或重启官方 App，旧 Gary 工程保持只读。

2026-10-10，0.1.11：按用户确认接入八角色线性表情图标及色系，同类成员固定造型并分配四档色阶；主控固定金黄。待命呼吸／眨眼、忙碌专注及角色工作动作、完成笑眼舒展、失败摇头低落；完成保留右下角绿色对号。顶部入口改为团队分支图标，任务归属、通讯及成员详情使用同一身份配色。移除旧运行光圈，保留官方 inactive／running／provisioning／failed 的真实状态与任务完成／阻塞推导；没有新增运行时状态或权限。

画布去除详情开关的 ReactFlow 重建 key；主控位置固定，未分配任务连接主控，多任务按归属留出行高，删除任务从图中移除。节点位置按真实目标坐标插值 440ms，连线跟随节点，新增节点渐显和连线描绘；只在布局／尺寸改变时平滑适配视野，用户拖动／缩放／平移后保留视角，适配按钮恢复自动适配。状态轮询仍为面板可见时每 2 秒，不模拟未观测事件。prefers-reduced-motion 下停止角色、节点和连线动效并即时更新布局，隐藏 SVG 通讯运动信号。

检查：严格类型检查及本插件客户端资源生成通过；原有 25 项测试通过。新增一项定向回归验证未分配连接、刷新后同类造型与不同色阶、成员和画布 DOM 身份、完成对号、打开任务详情不重建以及删除任务清理；初轮发现 jsdom 不计算 Handle 几何与测试按钮名称不匹配，修正测试适配后该用例单独通过。jsdom 不证明真实连线路径和动画帧；动态设计预览仅验证图标设计，不证明官方客户端兼容。未执行完整 Harness 构建，未安装、启用或重启官方客户端；真实连续执行、缩放／拖动、浅深主题及实际性能仍待用户安装验收。

日期：2026-10-09。唯一适配目标：官方 DeepSeek Harness 0.2.0-rc.2。

0.1.10：用户反馈更新其他插件后工作台整体布局和样式丢失。只读核对官方 App rc.2 的 dsh-client-modules/lib/client.js：claimStyles 将所有未标记 data-plugin 的 style 归给正在物化的插件，removeOwnedStyles 在插件替换时按该标记删除。团队样式原先只标记 data-gary-agent-teams，存在被其他插件认领并误删的确定路径；现于 append 前增加本插件 data-plugin 与 data-plugin-css。新增定向回归覆盖官方认领/清理规则、其他插件替换不删除团队样式及团队自身卸载清理。当前电脑锁屏，未读取现场 DOM，因此不将截图中的现场删除过程认定为已直接观测；官方客户端实际恢复效果待用户升级验证。

0.1.9：按用户澄清，改为客户端全局一次引导，仅首次在任意对话真正发送 `/agent-teams` 后在该对话图标处提示；取消安装时提前提示和逐对话提示。不再写入对话提示记录，沿用旧版全局已了解标记，关闭或打开工作台后所有对话不再提示。依赖互斥、Escape 和焦点保持沿用现有实现，真实客户端仍待用户升级验证。

0.1.8：新增首次启用与每对话首次发送 `/agent-teams` 的顶部图标引导，入口打开和关闭记录在本客户端 localStorage，官方依赖弹窗未结束时不显示；同一轮提示合并，不自动打开面板、不抢输入焦点。只订阅已保留会话的正式 SessionBinding.eventSource，不读取草稿，不额外激活会话，历史消息与队友消息不触发。入口 Tooltip 明确为「打开 Agent Teams 工作台」。GaryUI 用于键盘 Escape、焦点保持及视口翻转/避让；不改变官方主题。新增一项聚焦测试覆盖依赖互斥、真实用户指令、重复抑制、对话隔离及已打开记录；官方客户端位置、布局和存储持久化仍待用户升级验证。

0.1.7：用户最终确认与官方「Agent Teams」一致，唯一指令改为 `/agent-teams`，移除 `/agents-team`。候选、授权识别、模型提示、测试及当前说明同步更新；显示名仍为「Agent Teams 工作台」。官方客户端候选及组队仍待用户升级验收。

0.1.6：按用户确认，候选、授权识别和模型提示只保留 `/agents-team`，移除 `/agent-teams` 别名；插件显示名保持「Agent Teams 工作台」。只读核对官方 App rc.2 的 agent-team-profile/locale/en.json，官方英文名称为「Agent Teams」。已有候选及授权测试同步为唯一入口和拒绝旧别名；实际客户端候选仍待用户升级验收。

0.1.5：用户升级 0.1.4 后仍看到同一错误。只读确认安装目录已包含 `ctx.get`，官方包的 Cordis 同样支持该 API；本轮未取得真实状态请求的调用栈，未将报错来源认定为旧版本或缓存。确认流程改为只使用正式 `listBundles/setBundleEnabled/listPlugins`，取消对本插件状态桥接的前置依赖；组合包开关和精确 entryId 的 enabled/active 运行态分别核对。新增一项定向回归：旧状态 fetch 即使报同样注入错误，确认也不调用它，仍能执行官方开启流程；其他 entryId 的 active 实例不能冒充目标已加载。实际官方客户端点击仍待升级验收。

0.1.4 修复用户截图确认的状态检查失败：插件 fiber 未 inject `agentTeams`，直接属性访问被 Cordis 拒绝，确认动作因此在调用启用接口之前中断。状态和任务写入改用正式 `ctx.get('agentTeams')`，只读取 active 实现，不把可选团队声明为强制依赖。已有真实 Cordis 生命周期测试补充在插件 fiber 注册的 HTTP 路由内请求 status，核对服务关闭→开启→再次关闭，覆盖此前普通对象/根 Context 未覆盖的注入检查。实际官方客户端升级后的确认动作仍待用户验证。

0.1.3 按用户确认更名为「Agent Teams 工作台」，英文显示名为「Gary Agent Teams Workspace」。插件元信息、界面入口、依赖提示和文档同步，包名及双指令保留，依赖确认与启用逻辑未变。本次仅执行打包脚本所需的一轮检查并核对包内版本、名称及资源；实际显示由用户安装验证。

0.1.1 将中文元信息、面板入口和指令候选分组名统一为「团队控制台」，英文显示名统一为「Gary Team Console」；包名和双指令保留。未新增自动开启官方插件、启用时主动提示或指令前依赖检查。

0.1.2 新增启用后的全局依赖确认弹窗。`shell.overlay` 为 rc.2 正式扩展槽；官方 App rc.2 发布代码与 npm 类型确认 `remote.pluginManager.listBundles/setBundleEnabled` 可管理内置可选组合包。检查只读，用户确认后仅开启 `@deepseek-ai/dsh-experimental-agent-team-profile`。启用后回读真实团队服务；原始错误、应用失败、被覆盖和需要重启状态分别保留，不自动重启。取消不写入；提交期间禁止重复点击和关闭；卸载取消未提交的等待。

## 代码与合同

- 只读来源：Gary Agent f59a64637bceb97c81c9422a5e26c2add04b1570 的 TeamAction、TeamCanvas、ChessPiece 和主题样式。没有复制完整客户端、.agents 或旧 rc.1 profile。
- 官方 App 的 rc.2 发布包与 npm 类型接口交叉核对。适配了新版图标导出、Client Sessions.using/addressed 子会话、sidebar 注册以及 TEAM_TASK_STALE_REVISION 错误码。
- rc.2 缺少旧 remote.agentTeams 的展示与任务写入端点，因此插件采用公开 SessionController/TeamService 和认证 HTTP 桥接。不访问私有 mailbox/journal，不直接追加生产日志，不绕过版本检查。
- 交互沿用官方 --dsw token 和字体；GaryUI 用于焦点、12px 下限、危险操作确认、原组件 Tooltip、键盘页签和 reduced motion。

## 自动验证

- 严格 TypeScript 客户端类型检查通过，使用实际 rc.2 发布类型；未用旧 Remote 声明或虚构图标兼容。
- 本插件客户端 bundle 生成通过，React、React DOM、JSX runtime 及官方 primitives 使用宿主模块身份；React Flow 打入插件，CSS 随启停 effect 加载/释放。
- 25 项聚焦测试：原有团队合同、生命周期与依赖确认测试、旧状态桥接错误不阻断官方启用、入口引导，以及跨插件样式归属回归。依赖启用 Remote 使用契约适配器，不能替代真实官方 App 的开关验收。
- 官方 evaluatePluginCompatibility 允许 rc.2、拒绝 rc.3，未使用 exemption；readPluginMeta 读取中文「Agent Teams 工作台」和英文「Gary Agent Teams Workspace」。
- 安装包包含 15 个必要文件：Host 实现、依赖确认逻辑、客户端 JS/CSS、patch、双语元信息、文档及第三方许可证；不含测试、node_modules 或旧 Gary 运行时路径。包内文件与本次本地文件逐一比对。
- TeamService 测试使用真实官方服务、Session 和投影；Agent 注册表、持久层与 Client 行为使用测试适配器。React 面板和 React Flow 在 jsdom 挂载，宿主图标/Tooltip/Markdown 使用适配器。以上不能替代官方 App 和真实模型验收。
- 在内置浏览器桌面视口验证真实 DependencyDialog 的本地预览：布局无裁切，初始取消焦点、Tab 和 Escape 取消有效；确认期间按钮禁用，完成后显示成功。确认调用计数从 0 到 1，无浏览器 error/warn。预览使用模拟 Remote 和主题 token，未修改官方插件开关，不能替代宿主集成验收。

## 官方客户端待验收

1. 在 rc.2 安装并启用本包：官方团队关闭时弹出依赖确认；取消保持官方关闭，确认后官方开关变为开启并回读服务。官方已开启时不弹窗。失败可重试，需要重启时显示提示；确认期间禁止重复提交和关闭。打开面板时仍检查实际能力。
2. 开启官方智能体团队后，输入 /agent 仅显示 /agent-teams 一个组队候选；发送只有一条原用户消息。旧 /agents-team 不再授予组队权限；明确自然语言可组队，讨论与否定不可组队。
3. 实际模型创建多个成员，观察棋子、依赖/归属、消息排队和送达。中文/英文、明/暗主题和宽度/全屏均无裁切。
4. 任务所有动作及并发修改冲突；确认删除取消不写入，完成或删除不伪装成成员停止。
5. 引导、导航和中断真实 continuable 队友；关闭、换会话不串结果；无网络/官方停用明确报错。
6. 停用并重新启用「Agent Teams 工作台」，官方按钮恢复且无重复路由/候选/页签/样式；不停止运行中的官方团队。
7. 安装启用不提前提示；首次在任意对话实际发送指令才显示全局一次引导，等待依赖确认结束。关闭或打开工作台后，其他对话与重启后均不再提示，已了解旧版引导的用户升级后不重复提示。选择候选、草稿、历史及队友消息不触发。Escape 保留输入焦点，气泡不越界、不会遮挡输入框；打开动作仍走官方右侧栏。
8. 打开工作台后更新/停用其他插件，确认团队布局、棋子及任务板样式仍在；关闭和重新启用团队插件后样式只加载一份。

本次没有安装、启用、重启官方 App；没有构建或重启旧 Gary；没有真实浏览器视觉或长会话性能验收。不得称实际客户端功能验收完成。
