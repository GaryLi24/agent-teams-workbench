# Agent Teams Workbench 1.0.0 — a 3D workspace for DSH teams

I made a 3D office for agent teams: execution states are visible, new messages fly between desks, and a cat wanders around while the team works.

The DSH plugin is **1.0.0**, targeting **DSH 0.2.3-alpha.2 only**. It uses the host team runtime, task records and conversation components. Execution, task completion and user acceptance remain separate facts. Bounded task summarization uses the user-configured model service, as disclosed in the README.

Source and installation prompts: https://github.com/GaryLi24/agent-teams-workbench
Release: https://github.com/GaryLi24/agent-teams-workbench/releases/tag/v1.0.0

Download `gary-dsh-agent-teams-1.0.0.tgz`, exit the desktop app, and use the official CLI:

```sh
dsh plugin --profile desktop add ./gary-dsh-agent-teams-1.0.0.tgz
```

The repository includes a separate Codex plugin. Both are MIT, by **garyli24**, respecting each host's capabilities.

Screenshots and the 20-second video use current source with synthetic data. They demonstrate visuals, not real-client installation, approvals, delivery or queue behavior; those checks remain open. Reports with exact versions and redacted steps are welcome.

中文：给 AI 团队一间有工位、昼夜、记事板和猫的小办公室。DSH 版仅兼容 0.2.3-alpha.2，请核对后按 README 安装。演示使用合成资料，没有公开个人会话。
