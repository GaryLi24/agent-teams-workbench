# 任务链路目标与验收清单

用户目标：完成“任务 → 负责人 → 交流 → 结果 → 验收”链路，以及工作台界面和功能验收。0.1.20只完成部分展示与组件检查，原来的完成报告不成立。本清单补回原目标漏列内容，不将其解释成新增需求。

负责人：主控。当前项目没有Git仓库；只修改本目录，不安装插件、信任Hooks、修改客户端或其他项目。

| 工作项 | 实现与检查 | 尚未完成的验收 |
| --- | --- | --- |
| 任务与责任 | 保留任务目标、约束、状态与精确负责人；运行结束与任务完成分开 | 实际客户端任务详情视觉 |
| 任务通讯归属 | 原文登记显式workId，检查工作存在及负责人参与；原生消息身份与正文不可覆盖；明文和登记原文均能携带关联；修复界面work:前缀误配 | 安装后真实Agent逐次登记、送达与回复；不猜测历史消息 |
| 任务结果与证据 | 独立result、resultEvidence、evidenceRefs；引用精确通讯ID、文件或验证记录；通讯引用必须属于当前任务且可点击阅读 | 真实项目交付物和验证报告逐项核对；文件或检查引用不自动证明成功 |
| 独立验收 | pending／passed／failed／not_applicable；主控登记结论、证据，服务保存登记人、时间及版本；通过要求完成、无阻断、有结果和明确证据；实质修改清除旧验收；目标或负责人等变更不挪用旧结果 | 安装后完整任务从派发到真实结果复核；主控登记不等于用户确认 |
| 工作台界面 | 原有紧凑浮层、蓝色避障通信线和当前会话绑定保留；组件覆盖新详情和通讯引用操作 | Computer Use的实际Codex渲染、放大、hover、浮层视角、飞行和布局验收 |

验收依据：tests/communications.test.mjs、tests/work.test.mjs、tests/mcp.test.mjs、tests/ui-interaction.test.mjs。使用临时隔离数据，无真实Agent代发消息；这是存储、组件和协议检查，不是实际宿主或模型行为验收。

真实桌面阻断：Computer Use调用cua.getApp('com.openai.codex')返回“Computer Use is not allowed to use the app 'com.openai.codex' for safety reasons.” 不经其他入口绕过。Chrome浏览器清单还报告“unsupported Codex auth method: apikey”；旧APSAT桥17841故障只说明该浏览器路径不可用。

整体目标保持未完成。拿到最终版本的真实桌面证据及完整任务行为证据后才能关闭；安装成功、测试通过或填写passed均不能代替实际验收。
