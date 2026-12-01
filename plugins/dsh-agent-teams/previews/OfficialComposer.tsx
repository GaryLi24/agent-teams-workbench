import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button, Menu } from '@deepseek-ai/dsh-client-ui-primitives'
import { InputBar, type InputBarProps } from '../../../node_modules/@deepseek-ai/dsh-client-ui-conversation/src/client/skeleton/InputBar'
import { MenuView } from '../../../node_modules/@deepseek-ai/dsh-client-ui-input-trigger/src/client/MenuView'
import { zh as menuZh } from '../../../node_modules/@deepseek-ai/dsh-client-ui-input-trigger/src/client/locales'
import { DraftEditorRuntime } from '../../../node_modules/@deepseek-ai/dsh-client-ui-conversation/src/client/input/editor/runtime'
import { zh } from '../../../node_modules/@deepseek-ai/dsh-client-ui-conversation/src/client/locales'
import type { ComposerKeyboard } from '../../../node_modules/@deepseek-ai/dsh-client-ui-conversation/src/client/contract/draft-editor'
import type { InputState } from '../../../node_modules/@deepseek-ai/dsh-client-ui-conversation/src/client/contract/input'
import shell from '../ui/WorkbenchShell.module.css'

const drafts = new Map<string, string>()
const lexicon = new Map()
const translate = ((key: keyof typeof zh) => zh[key] ?? key) as InputBarProps['t']

function PreviewChoice({ label, values }: { label: string; values: string[] }) {
  const [value, setValue] = useState(values[0])
  const [open, setOpen] = useState(false)
  return <Menu className={shell.palette} listClassName={`${shell.palette} ${shell.materialMenu}`} portal open={open}
    items={values.map(name => ({ id: name, label: name }))} selectedId={value} onClose={() => setOpen(false)}
    onSelect={id => { setValue(id); setOpen(false) }}
    anchor={<Button variant="ghost" size="sm" aria-label={`${label}（仅本地演示）`} onClick={() => setOpen(!open)}>{value} ▾</Button>} />
}

// 仅独立预览使用精确 rc.5 的原生输入和 Lexical 编辑器；正式入口仍由宿主工厂提供整个会话。
// 本地适配器只保存草稿／演示消息，不模拟宿主上传、审批、模型调用或真实队列。
export function OfficialComposer({ memberId, onSend }: { memberId: string; onSend: (text: string) => void }) {
  const [draft, setDraft] = useState(drafts.get(memberId) ?? '')
  const [menu, setMenu] = useState(false)
  const [notice, setNotice] = useState<string>()
  const change = useRef<(text: string) => void>(() => {})
  change.current = text => { drafts.set(memberId, text); setDraft(text) }
  const runtime = useMemo(() => {
    const editor = new DraftEditorRuntime({
      onUpdate: () => { editor.refreshProjection(); change.current(editor.projection.clipboardText) },
      quoteLabels: () => ({ remove: '移除引用' }), openReference: () => false,
      lexicon: () => lexicon, resolveLexicon: () => undefined,
    })
    return editor
  }, [memberId])
  useLayoutEffect(() => {
    const dispose = runtime.register()
    runtime.restoreDraft(drafts.get(memberId) ?? '', [])
    return dispose
  }, [runtime, memberId])
  const snapshot: InputState = { draft, draftRev: 0, phase: 'plain', attachmentIds: [], occurrences: [], queue: [] }
  const current = useRef(snapshot); current.current = snapshot
  const send = useRef(onSend); send.current = onSend
  const keyboard = useMemo<ComposerKeyboard>(() => ({
    get snapshot() { return current.current }, editor: runtime.editor,
    submit() {
      runtime.refreshProjection()
      const text = runtime.projection.clipboardText
      if (!text.trim()) return
      send.current(text)
      runtime.restoreDraft('', []); runtime.clearHistory()
    },
    steerQueue() {}, paste: text => runtime.paste(text),
    caretSpan: () => runtime.projection.selection ?? { start: current.current.draft.length, end: current.current.draft.length },
    arbitrate: () => 'pass', space: () => false, dismissPopup: () => setMenu(false), bindFilePicker: () => () => {},
  }), [runtime])
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(undefined), 4500); return () => clearTimeout(timer) }, [notice])
  const menuSnapshot = useMemo(() => ({ open: menu, highlight: null, groups: [{ source: 'command', status: 'ready', items: [
    { name: '/help', label: '演示指令', description: '插入文字，不执行指令' },
    { name: 'file', label: '文件与图片', description: '需要 DSH 宿主' },
  ] }] }), [menu])
  const menuStore = useMemo(() => ({ getSnapshot: () => menuSnapshot, subscribe: () => () => {} }), [menuSnapshot])
  const headers = useMemo(() => { const empty = new Map(); return { getSnapshot: () => empty, subscribe: () => () => {} } }, [])
  const session = { running: false, promptError: null, openState: 'open', pendingSubmissions: [], subagent: null, removed: false }
  const props = {
    sessionId: memberId, variant: 'composer', occurrence: 'embedded', keyboard, t: translate,
    useSession: (select: (state: typeof session) => unknown) => select(session),
    useInput: (select: (state: InputState) => unknown) => select(snapshot),
    inputActions: { pruneAttachments() {} },
    useNotices: (select: (value: unknown) => unknown) => select(notice ? { level: 'info', text: notice } : null),
    useBusyEnter: (select: (value: string) => unknown) => select('queue'),
    useStopShortcut: (select: (value: string[]) => unknown) => select([]),
    useFileUploads: (select: (value: object) => unknown) => select({}),
    useLexicon: (select: (value: Map<unknown, unknown>) => unknown) => select(lexicon),
    useMenuLauncher: (select: (value: unknown) => unknown) => select(menu ? 'command' : null),
    useProjection: (_key: string, select?: (value: undefined) => unknown) => select?.(undefined),
    useAccess: () => true, resolveDraftAttachments: () => [], registerFileIntake: () => () => {},
    toggleCommandMenu: () => setMenu(value => !value),
    renderSlotChain: (_name: string, _input: unknown, options: { fallback?: string }) => options.fallback ?? null,
    renderSlot: (name: string) => {
      if (name === 'conversation.input.permission') return <PreviewChoice label="访问模式" values={['默认权限', '只读', '完全权限']} />
      if (name === 'conversation.input.model') return <PreviewChoice label="模型" values={['演示模型 · High', '演示模型 · Medium']} />
      if (name === 'conversation.composer.dock') return <small>本地演示 · 未连接 DSH</small>
      if (name === 'conversation.input.overlay') return <MenuView menu={menuStore as never} headers={headers}
        t={(key => menuZh[key]) as never} onDismiss={() => setMenu(false)} onCrumb={() => {}} onHover={() => {}}
        onPick={(_source, index) => {
          setMenu(false)
          if (index === 0) runtime.paste('/help ')
          else setNotice('本地预览不连接文件上传服务；正式工作台保留 DSH 原生附件入口。')
        }} />
      return null
    },
  } as unknown as InputBarProps
  return <div className="demo-official-composer" data-conversation-region="composer"><InputBar {...props} /></div>
}
