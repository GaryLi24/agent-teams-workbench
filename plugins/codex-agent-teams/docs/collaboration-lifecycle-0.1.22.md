# 已安装 0.1.22 协作自测与 0.1.23 修复交付

日期：2026-10-14。主控在真实 Codex 会话、原生协作工具与已展开的 MCP Apps 工作台执行。项目无 Git 仓库；未安装插件、修改个人配置/信任、重启客户端或手工修改观测文件。

## 结论

已完成一条真实闭环：登记工作 → 原生委派 → 成员执行并接收补充 → 文档结果 → 独立验收；同一成员又承接新工作并分阶段继续，以及显式中断、同一任务恢复、提交结果待验收、主控验收和证据更新后重新验收。用户执行中纠正测试方式已实际纳入主控及成员约束，不再要求用户安排测试。

安装版发现两类缺陷：缺精确目标仍提供补登入口；原生相对任务路径未解析而使通信目标为空。两项已源码修复并纳入 0.1.23；新版安装后的真实复验尚未执行。因此当前适合继续受控试用，不宣称可向他人推广的完整生产验收已通过。

## 身份与任务

- 根团队：`01a13822-3ff6-7630-b630-84bb425502ab`。
- 当前验收成员：原生 `/root/lifecycle_tester`，精确 ID `01a138eb-89cd-7743-a6c5-dad1aaa469d2`，工作台昵称 Wegener。
- 重启后历史调研/产品/开发/测试成员不在原生列表；本轮创建新的验收成员，未伪装恢复旧身份。本轮持续复用该成员，最终原生列表仍可核对它。
- 主控独占源码及本报告；成员仅写 `docs/lifecycle-worker-*.md`。成员不操作共享工作台、不安装/build。
- `lifecycle-audit-022`：审计交付，revision 4 主控验收通过。
- `lifecycle-scenarios-022`：独立新工作；阶段一本轮结束而任务进行中；阶段二同工作恢复，revision 3 完成待验收，revision 4 主控验收通过。
- `lifecycle-control-022`：revision 1 进行中 → 2 受阻 → 3 恢复 → 4 完成待验收 → 5 验收通过 → 6 新证据使验收失效 → 7 重新验收通过。上述 passed 只认可各自交付，不代表整个插件通过。

## 场景覆盖

场景设计见 `lifecycle-worker-scenarios.md`。以下“真实”仅覆盖所述操作，不扩展为任意任务的可靠性保证。

| 编号 | 实际覆盖 | 结论与缺口 |
| --- | --- | --- |
| S01 首次拆分 | 新成员创建、工作登记、原生委派和成员产出 | 真实覆盖；原成员不在列表时未冒充恢复 |
| S02 开始工作 | 原生 running、本轮事件、工作记录及实际工作台 | 真实覆盖；不以调用返回推断开始 |
| S03 做完再追加 | 审计验收后，同身份接受独立新 workId | 真实覆盖；旧结果/验收未继承 |
| S04 运行中补充 | 审计时 send_message 增加报告格式，成员最终落实 | 真实覆盖主控补充；不是伪造的用户插话 |
| S05 用户纠正 | 用户实际要求自主按开发者行为设计；更新原任务约束并委派场景工作 | 真实覆盖需求承接与保留原目标；不证明任意宿主队列语义 |
| S06 询问进度 | 恢复盘点期间发送进度查询；成员回报中断前后实际读取范围 | 真实覆盖；没有把旧结果当新进度 |
| S07 阶段结束 | 阶段一本轮结束，工作仍 in_progress，工作台显示明确差异 | 真实覆盖；不是共享源码交接/停写锁的验收 |
| S08 阶段恢复 | canonical followup 同任务阶段二；中断后同身份同 workId 恢复 | 真实覆盖本次恢复，原目标与约束保留 |
| S09 取消/中断 | 明确 interrupt_agent，返回 previous_status=running，列表随后 interrupted | 显式中断及 UI 真实覆盖；永久取消/撤销副作用未验证 |
| S10 高优先换任务 | 场景已设计 | 尚未执行完整“暂停 A → B → 恢复 A” |
| S11 验收失败返工 | 前轮真实 UI 验收 failed → 源码修复；本轮新证据使旧通过回 pending 再验收 | 部分覆盖；新包安装返工复验及成员业务返工仍待完成 |
| S12 本轮与任务分离 | 阶段结束任务进行中、完成后结果待验收分别取证 | 真实覆盖 |
| S13 成员不可用 | 原生列表确认历史成员不在，未向其发送 | 检测及边界真实覆盖；另一成员完整接手未验证 |
| S14 并行 | 之前四角色分工；本轮成员独立文档、主控源码/页面并行 | 有实际分工；重叠源码停写交接/竞态仍待专门验收 |
| S15 刷新 | 前轮真实刷新保持团队绑定，本轮工作/通讯持续更新 | 实际覆盖当前对话；多对话迟到隔离由代码检查覆盖 |
| S16 重启/压缩 | 用户已重启；本轮自然压缩后读取当前身份、原生列表、最新恢复资料并确认 marker | 部分真实覆盖；不等于跨重启保留可运行旧成员或所有恢复链路通过 |

## 精确通信证据

完整精简检查点见 `lifecycle-evidence-0.1.22/observed-checkpoint.json`。下列调用 ID 均以前述根团队加 `:` 构成精确消息 ID；登记前后核对 sender、target、tool 与 workId，且回读正文可读。

| 调用 ID | 工具/工作 | 证据含义 |
| --- | --- | --- |
| `call_bb46f8b700aa43ec9c25ee128f70c077` | spawn_agent / 总验收 | 新成员派发原文已登记 |
| `call_a246140f72f24b58816c330e03be920d` | 相对 followup / 审计 | 成员实际执行；安装版 target 空，原文仍未合法登记 |
| `call_eba3ed9edcb24df48ad23a32e0911e2b` | 相对 send_message / 审计 | 补充最终落实；安装版同样存在目标缺口 |
| `call_bed10f54afd04fc49b77e56f93143630` | canonical followup / 场景 | 用户新要求已传达，原文已关联新工作 |
| `call_9adb098c483843e1b9f8b5b1effdce6e` | canonical followup / 场景 | 阶段二原文已登记，原阶段保留 |
| `call_afb00466a5664155b4f4da21e960f806` | canonical followup / 控制 | 新控制任务已登记，不继承上一任务结果 |
| `call_21f4c609599e46aebc43dc8eeb8b898a` | interrupt_agent / 控制 | 原生显式中断；无正文登记，不冒充停止写入交接 |
| `call_022fbe7f7ad54bfba4ad516e6624687c` | canonical followup / 控制 | 同身份同工作恢复，原文已登记 |
| `call_4a62969e37da487e902d129f4fda5a8f` | send_message / 控制 | 运行中进度询问，原文已登记，最终答复保留实际读取范围 |

原文来源为发送者登记，不是解密证明。空工具返回继续显示“调用已返回 · 送达未确认”；成员实际输出和文件能证明本次执行，不能把登记本身提升为送达/已读合同。

## 两项修复与验证

1. `ui/MessageReader.tsx`：缺团队或精确 target 时隐藏补登入口并保留明确缺口，避免复制空 targetId。有效密文消息的入口与复制回退保持；`tests/ui-interaction.test.mjs`、`tests/ui.test.mjs`包含回归。
2. `src/project.mjs`：原生工具允许 relative task name；以前插件只解析 UUID/canonical path，导致消息存在但 target 为空，通信线与补登关联失败。现在仅按发送线程已观测的路径解析；同名子任务按父路径区分，未知名字/昵称不猜配。`tests/state.test.mjs`覆盖 root relative、两个父路径下同名 worker、未知目标和送达边界。

只读重放本团队真实事件后，两个相对调用及历史 developer 调用均正确解析精确 target；密文与送达未确认保持。证据 `lifecycle-evidence-0.1.22/relative-target-source-replay.json` 是新源码重放，绝非安装版已修复。没有手改个人观测数据或为补录重发消息；两条相对调用的正文登记缺口仍保留到新包安装后处理。

打包前已运行 `npm run lint`，及 state/communications/work/UI 两项共五个文件：26 项通过、0 失败。成员还执行 continuation 两项及 workbench-entry 一项，均通过。最终 0.1.23 当前 dist 检查与归档核对另见根 `VALIDATION.md`，不能用旧资源替代。

## 真实截图

均来自安装版 0.1.22 的 MCP Apps 桌面工作台：

- `lifecycle-evidence-0.1.22/phase-ended-work-active.jpg`：本轮结束，任务仍进行中。
- `lifecycle-evidence-0.1.22/scenarios-accepted.jpg`：同成员新任务独立验收版本 4。
- `lifecycle-evidence-0.1.22/interrupted-work-blocked.jpg`：中断、受阻、原目标和原因保留。
- `lifecycle-evidence-0.1.22/resumed-work-active.jpg`：同任务恢复运行，结果未冒充完成。
- `lifecycle-evidence-0.1.22/control-result-pending.jpg`：结果完成，独立验收仍 pending。
- `lifecycle-evidence-0.1.22/evidence-change-invalidates-acceptance.jpg`：证据变化令旧验收失效。
- `lifecycle-evidence-0.1.22/control-final-accepted.jpg`：重核新证据后验收版本 7。

原前轮界面记录见 `client-tests-0.1.22.md`。本轮仍通过 DOM synthetic clicks 操作，不能替代原生键盘/滚轮、真实鼠标单击或剪贴板成功路径。任务详情沿用现有浮层、间距和正文层级；已观察状态与既有设计一致，未给新增修复界面宣称视觉通过。

## 待验收与下一步

用户自行安装 0.1.23 后关闭旧预览、重新打开本对话工作台，优先复验相对目标关联和缺目标补登入口。再按 `manual-test-0.1.23.md` 完成换任务、验收返工、不可用成员交接和真实输入/浅色等未覆盖操作。无需重做已有证据对应的无关用例；发生新异常时补充相应回归。主控负责续测与统筹，不要求用户设计测试。
