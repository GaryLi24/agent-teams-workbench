# 来源与依赖

开源 1.0.0 使用自有 MIT 静态图标；三维角色仍由场景几何生成。状态反馈和工作交互参考GaryLi24的Gary Harness Plugins，原项目只读。图标不作为执行状态或权限证据。

本软件使用下列开源依赖；构建包的 JS 保留了 bundler 可收集的法律注释。完整依赖版本以开发目录 `package-lock.json` 为准：

- React / React DOM（Meta，MIT）
- React Flow / @xyflow/react（xyflow，MIT）
- Radix UI（WorkOS，MIT）；控件结构采用 shadcn/ui 的 Radix + CVA 方式（shadcn，MIT）
- Lucide（ISC）
- class-variance-authority（Apache-2.0）；clsx（MIT）
- Model Context Protocol SDK（MIT）及 ext-apps（Apache-2.0）
- Zod（MIT）
- react-markdown、remark-gfm、remark-breaks 及 unified／micromark／mdast 相关依赖（各自许可随包保留）

半遮挡叠卡交互参考同项目 TeamCanvas.tsx 的任务切换原理；Great UI Scroll Flying Cards 页面用于观察 transform／opacity 的深度反馈，未复制该组件源码或引入 Motion。

开发检查新增 jsdom（MIT），仅用于隔离 DOM 回归，不进入运行时 bundle。发布包内 `assets/licenses/` 保留依赖许可文件。
## 开源版成员图标

1.0.0 使用 garyli24 创建的 MIT 几何图标，替换开发版本中来源于 Codex 客户端的静态头像。公开版本不分发客户端提取资源。图标按成员 ID 稳定映射，不表示执行状态。

0.1.13 的信鸽 SVG、翅膀反馈与线路悬停原理参考 GaryLi24 的 Gary Harness Plugins `plugins/agent-teams/ui/TeamCanvas.tsx` 和 `TeamAction.module.css`，仅适配视觉实现，不复制其宿主投递服务。Great UI 的 Animated Path 页面仅用于参考路径反馈方式，未复制源码或新增 Motion 依赖。

## 0.1.47 三维办公室迁移

`ui/office/` 中的 OfficeScene、OfficeInteraction、OfficeEnvironment、OfficeCat、OfficeTime、布局／取景／运动／通信与角色组件及 CSS，来源于 GaryLi24 的 Gary Harness Plugins `plugins/agent-teams` 0.1.132（读取时仓库 HEAD `a72e73a50df95c2865df525ee62a964bfd43ea7b`，本地来源可能另有未提交改动）。只迁移场景表现，Codex 数据映射、工作台外壳和宿主导航另行适配。原始 MIT 许可保留于 `assets/licenses/dsh-agent-teams-LICENSE`。

新增运行依赖 Three.js 0.180.0（MIT）和 @react-three/fiber 8.18.0（MIT），许可随发布包保留；@types/three 仅用于开发检查。场景在本地程序化生成，不加载远程模型、纹理或 DSH SDK，不包含 DSH 输入框及私有调用管道。

## 0.1.51 DSH 后续视觉修复

运行光环、失败烟雾采样、团队计时纹理组合及窄光晕参考 Gary Harness Plugins Agent Teams 0.1.165（提交4c06c3f，MIT）。仅适配纯视觉与只读时间事实，不复制DSH私有会话、任务写入或投递服务；许可保留于assets/licenses/dsh-agent-teams-LICENSE。
