# 执行面板与上下文引用修复（源码待交付）

本次仅修改源码，不更新已交付的 0.1.43 安装目录、dist、个人插件缓存或客户端。

## 行为

- 点击画布子成员头像、姓名或状态：立即打开执行面板，同时添加精确成员上下文附件。
- 点击当前任务卡主体、计划列表的任务标题或状态：立即打开详情，同时添加任务上下文附件。
- 任务卡恢复悬停／键盘聚焦时的 @ 入口；仅当前卡提供入口，点击只添加引用，不打开详情。
- 任务详情标题栏恢复 @。后方卡片的首次点击仍只将卡片置前。
- 历史任务使用原始 task.id，避免传入画布的 work: 前缀。原生计划使用现存 plan:<agentId> 标识，引用对应成员的当前计划，并非后台独立任务 ID。
- 复用 updateModelContext，合并并去重上下文；不调用 sendMessage，不改写草稿，不自动发送。连续打开不同对象时串行合并，避免丢失引用。宿主失败或不支持附件时仍正常打开详情，并保留引用失败提示。
- 自动定位提醒不会添加引用，只有用户主动点击详情入口才执行。

## 原生界面与性能边界

依据 OpenAI Docs 的 MCP Apps 页面，插件提供自己的 HTML UI resource，通过 iframe 和公开桥接接口与宿主通信。目前未找到将 Codex 原生子智能体执行视图嵌入插件面板的公开接口。不能把普通线程链接当作原生子智能体面板，也不复制客户端私有组件或管道。

现有执行面板是插件自行渲染真实可读记录，不是模型再次生成正文。转录增量缓存、活动数量上限、工具结果按需展开、隐藏页面暂停轮询已存在，本轮未扩展性能重构范围。

对指定三成员旧对话只读测量：3 个文件，共 2,346,560 字节；首次读取 14.12 ms、状态整理 9.20 ms；五次缓存读取与整理合计约 2.3–3.6 ms。此为单进程样本，不包括浏览器渲染、宿主开销，也不是性能上限。详见 outputs/execution-local-cost-20261016.json。

官方来源：
- https://developers.openai.com/plugins/build/app-quickstart
- https://developers.openai.com/plugins/build/chatgpt-ui

## 验证

- npm run lint 通过。
- 定向检查 ui-interaction、ui、reference-context、plan-ui：4/4 通过，涵盖详情与附件并行、精确 ID、重复去重、连续点击、引用按钮隔离、失败／无能力不阻断、列表一致性。
- UI 静态渲染测试保留既有 useLayoutEffect SSR 警告，不影响断言结果。
- 隔离桌面预览：http://127.0.0.1:4177/?draft=supported&fixture=execution，临时 HTML 位于 outputs/reference-preview-20261016.html，不更新发布 dist。
- APSAT Browser Use 返回 fallback_required：JEV HTTP 451，Typesafe is not available in your region，未执行任何浏览器操作。sessionId: [本地会话标识已移除]。
- 视觉与真实 Codex 上下文附件显示仍未验证；组件检查与本地 SDK 合同测试不能替代客户端验收。

## 原生子智能体视图二次核查

用户再次要求优先直接展示原版视图，本次只做公开能力核查，不扩展自绘 UI，也不修改之前恢复的上下文引用行为。

- OpenAI Docs 的 Plugin Extensions 文档中的 deep links 指向插件自己的侧栏应用；不是打开 Codex 原生子智能体视图的契约。
- component bridge reference 的 requestModal 仅接受同一 MCP server 注册的 UI template，或使用当前模板；不能指定宿主原生组件。
- 本项目安装的 MCP Apps SDK 中，openLink 是请求外部 URL，requestDisplayMode 改变本应用的展示模式。McpUiHostCapabilities 未定义原生子智能体视图接口；experimental 允许扩展，但本次没有找到对应的公开扩展契约，不能编造方法名。
- 当前可用 Codex app 工具提供线程导航和文件／浏览器／终端／审查面板打开；未提供子智能体视图类型。此前普通 child-thread 链接已由用户验证未打开目标面板，本次未重复将其作为解决方案。
- 实际尝试通过 Computer Use 获取 Codex 应用，以检查原生界面的公开操作入口。工具直接拒绝：Computer Use is not allowed to use the app 'com.openai.codex' for safety reasons. 未能读取原生界面，也未通过其他通道绕过限制。
- 源码确认：自绘面板读取的是 projectActivities 的有界活动投影，每成员最多 100 条；工具内容经 activityData 提取。它既不是原生视图组件，也不能承诺完整复现宿主的工具分组、展示信息和交互。

结论：仍未找到可实施的原版嵌入／打开契约；原生界面入口检查另受工具限制。不能宣称该功能已实现，也不能据此断言 Codex 的所有版本都永远不支持。本轮没有功能代码改动，没有安装、打包或重启。

补充官方来源：
- https://developers.openai.com/plugins/build/extensions
- https://developers.openai.com/plugins/reference#windowopenai-component-bridge

## 后续实测更新：原版内容链接已确认可打开

此前“未找到原版打开入口”的结论被本次真实客户端验证更新；原生组件嵌入能力仍未确认。

1. 通过 Codex app 的 navigate_to_codex_page，传入现有子线程 01a14246-5564-75e0-bdde-38a5d9e72e1b，工具两次返回 navigated:true；用户确认打开原版执行详情。
2. 用户随后提供截图：内容显示在 Codex 主区域，没有“子智能体”标签栏。此结果证明原版线程内容可导航，不证明内容可嵌入插件面板。
3. 用户点击 codex://threads/01a14246-5564-75e0-bdde-38a5d9e72e1b，并确认打开相同的完整原版内容。先前将普通子线程链接与特定“子智能体”标签页混为一谈，不能再以未出现标签栏判断原版内容无法打开。

源码接入：
- 新增 ui/nativeMember.ts，使用标准 app.openLink 请求精确 codex://threads/<UUID>；检测 openLinks 能力并拒绝非线程 ID。不调用私有宿主接口。
- 点击画布子成员头像、姓名或状态时，先发起上下文附件请求，再请求原版导航；不等待模型执行，不发送消息。
- 原版请求得到宿主成功应答时，不打开自绘面板。缺少能力、宿主 isError 或调用异常时，显示原有本地执行面板与失败提示。
- 原版内容在 Codex 的宿主页面显示；本次没有实现将原生组件放入插件浮层，也不保证宿主使用“子智能体”标签栏。
- 忽略用户已切换成员、计划、通讯、标签或会话后的旧请求应答，避免迟到失败重新弹出过期面板。
- 原生导航与上下文更新由宿主分别处理；已验证请求顺序，尚未在已安装客户端验证页面切换后的附件保留和焦点。

验证：npm run lint 通过；native-member、ui-interaction、reference-context、plan-ui 四项定向测试全部通过。native-member 使用真实 MCP Apps SDK 和隔离 AppBridge，验证自定义协议链接可通过桥接 schema、URL 精确匹配、拒绝和异常回退；不是 Codex 实际 bridge 的运行验收。

交付状态：源码已修改，安装版点击链路待验；未构建发布 dist、未打包、未安装、未重启用户客户端。
