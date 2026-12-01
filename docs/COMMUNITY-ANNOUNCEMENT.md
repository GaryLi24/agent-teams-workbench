# DSH 官方社区介绍

发布于 2026-12-01，分类：Show Your Plugins!。

讨论地址：https://github.com/deepseek-ai/deepseek-harness/discussions/14692

## 已发布正文

> 非官方项目，由社区成员独立开发和维护。作者：**garyli24**。本项目不由 DeepSeek 发布或背书。

## 项目地址

源码：https://github.com/GaryLi24/agent-teams-workbench
安装包：https://github.com/GaryLi24/agent-teams-workbench/releases/tag/v1.0.0

## 项目介绍与 DSH 集成

我给多 Agent 团队做了一间三维办公室：运行时在工位打字，等待审批时显示等待状态，失败时有烟雾，新成员从门口入场，新增通信会有信封经过。办公室还有记事板、昼夜、空闲动作，以及一只巡视的猫。

DSH 插件 **1.0.0** 通过官方团队运行时、会话投影和任务记录获取信息，使用宿主成员对话组件查看对应会话。任务阅读窗把用户原话、拆分步骤、负责人、进展、通信和回复放在一起。成员本轮结束、任务卡完成与用户验收分别表达。

**本版仅兼容 DSH 0.2.3-alpha.2**，不会为其它版本放宽兼容检查。仓库还包含独立的 Codex 版本，两个宿主分别适配。

## 安装

从 Release 下载 `gary-dsh-agent-teams-1.0.0.tgz`，用同页的 `SHA256SUMS` 校验。正常退出 DSH 后，通过官方 CLI 安装：

```sh
dsh plugin --profile desktop add ./gary-dsh-agent-teams-1.0.0.tgz
```

重新打开客户端并启用插件；在已有团队授权的会话中使用 `/agent-teams`。README 也提供可直接复制给 Agent 的安装提示词。

## 截图与演示

以下画面来自当前源码的本地合成数据演示，没有使用个人会话；不代表真实客户端安装、审批、投递或队列已验收。

![DSH 成员状态与办公室](https://raw.githubusercontent.com/GaryLi24/agent-teams-workbench/main/docs/media/dsh-states-current.jpg)

![按用户任务阅读进展与分工](https://raw.githubusercontent.com/GaryLi24/agent-teams-workbench/main/docs/media/dsh-task-detail.jpg)

![新增成员入场](https://raw.githubusercontent.com/GaryLi24/agent-teams-workbench/main/docs/media/dsh-arrival.gif)

[观看二十秒演示](https://github.com/GaryLi24/agent-teams-workbench/blob/main/docs/media/agent-teams-20s.mp4)

## 许可、隐私与验证边界

原创代码和自有素材按 MIT 发布，第三方许可分别保留。DSH 辅助整理会将有界的任务与通信材料交给用户当前配置的模型服务；没有额外的开发者内容上传服务。

源码类型检查、客户端生成及完整 149 项测试通过，安装包解包入口已实际导入检查。真实客户端安装加载、流式对话、审批、队列、模型整理效果及 Windows 实机仍需验证。欢迎附准确的宿主／插件版本和脱敏复现步骤反馈。
