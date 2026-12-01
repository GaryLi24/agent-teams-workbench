import React from 'react'
import { createRoot } from 'react-dom/client'
import { AgentSymbol } from '../ui/AgentSymbol.tsx'
import { IconAgentPresetOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import css from '../ui/TeamAction.module.css'
import './header.css'

// 仅预览顶部入口的真实图标和样式；旁边按官方 16px 图标／28px 控件规格展示。
function Header() {
  return <header><strong>Agent Teams｜工作台检查…</strong>
    <button type="button" className={css.trigger} aria-label="打开 Agent Teams 工作台"><AgentSymbol role="team" className={css.triggerPiece} /></button>
    <button className="mode"><IconAgentPresetOutlineRegular size={16} /><span>标准模式</span></button>
  </header>
}
createRoot(document.getElementById('root')!).render(<><section className="dark"><Header /></section><section className="light"><Header /></section></>)
