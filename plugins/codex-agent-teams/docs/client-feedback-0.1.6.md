# 0.1.6 客户端反馈修正

日期：2026-10-13。来源是用户安装0.1.5后的截图与四项反馈。只修改下载目录独立项目；Harness 0.1.54为只读视觉参照，未修改客户端、安装态、个人配置或marketplace。

## 逐项处理

| 用户反馈 | 本轮实现 | 验证与边界 |
| --- | --- | --- |
| 深色客户端中的工作台仍为浅色 | 采用SDK标准theme、styles.variables、字体；局部host通知保留已有主题，缺失主题时采用系统配色 | DOM检查及本地AppBridge深浅色切换通过；真实宿主通知仍待升级后验证 |
| 下拉是原生控件 | 改为Radix Select，沿用工作台shadcn基础与宿主语义色，支持Portal、键盘、焦点及碰撞定位 | 无原生select；深色菜单本地可见。没有复用未公开的客户端组件 |
| 点击成员应使用原生对话 | 图标／名称通过标准openLink打开已观测线程深链；删除自建引导输入、图片草稿、发送和中断入口。小信息按钮仅展示只读状态及轨迹 | UUID校验和拒绝链接错误通过定向检查。没有确认支持嵌入完整原生子聊天的公开接口；深链接受、打开的视图及子线程编辑能力待客户端验证 |
| 节点多套外框、通讯不可见 | 成员恢复透明无外框图标／名称布局，保留工作叠卡；通讯默认开启，独立连线锚点、方向箭头及可读详情；修复观测捕获 | 截图对应真实会话恢复4位成员、3条派发和3条本轮输出；本地画布和详情可见，动画不证明送达 |

## 通讯根因与数据合同

`SubagentStart.session_id`为父线程，`transcript_path`可以指向子文件。现在按Hook明确关联的父子ID集合校验首条元信息，不能接受任意第三线程。子文件fork历史中的父session_meta不再覆盖文件身份；严格限定runtime `0.162.0-alpha.17.2`，依据真实`subagent_history_start_ordinal`跳过继承历史，不扩大转录版本兼容范围。

协作工具名称兼容真实观测到的无分隔符`collaborationspawn_agent`形式，仅作用于已知团队工具；缺失output的PostToolUse不提前结清等待转录补充的call。首次spawn结果确认精确路径／线程后形成派发记录，子线程的真实本轮最终输出形成回传记录；同周期重复结束去重，新轮开始清除去重状态。通讯按真实时间排序。

用户截图对应会话为`01a132d7-af24-72e1-9e0c-06c16c2caa2d`。只读取已定位的Hook／转录；重新投影无身份警告，恢复Gibbs、Tesla、Ptolemy原生昵称。派发参数正文是宿主Fernet密文，保留通讯事实但`text`为空，并明确`unavailableReason=encrypted`；不解密、不把密文当任务说明、不提供复制密文入口。列表与详情提示在原生对话查看，子成员真实最终输出仍可阅读。

## 验证与交付

- `npm run lint`与`npm run build`通过。
- `node --test tests/state.test.mjs tests/io.test.mjs tests/ui.test.mjs tests/ui-interaction.test.mjs tests/mcp.test.mjs`共22项通过，覆盖父子路径、继承历史、缺失输出、派发及本轮输出、密文不可读、主题局部通知、Radix菜单、UUID导航及原有详情隔离。
- 本地桌面AppBridge预览使用上述真实观测快照；确认深色菜单、深浅色切换、透明节点、6条通讯及真实输出详情。未测试真实宿主openLink，预览不声明此能力。截图保留在开发目录`outputs/client-feedback-0.1.6-dark.png`，快照与截图不进入发布包。
- Skill quick_validate、安装包版本／必要资源／ZIP完整性核对结果见根目录VALIDATION。

公开依据：[插件接口](https://developers.openai.com/plugins/reference)、[SubagentStart Hooks](https://learn.chatgpt.com/docs/hooks#subagentstart)。只读检查客户端安装资源确认其使用`codex://threads/...`已有线程链接，但这不证明MCP Apps宿主准许该scheme或可嵌入子Agent面板。未调用私有面板管道。

## 用户升级验收

升级后重新打开工作台：检查实际客户端主题变化、会话下拉键盘操作、透明成员与叠卡、通讯开关和详情；点击成员图标／名称，确认能进入对应原生线程并按客户端允许方式对话。如果链接被拒绝，保留工作台显示的错误，不能将其当作已实现原生对话。截图派发正文不可读属于当前宿主加密边界，不报告为缺失消息或可读正文已恢复。
