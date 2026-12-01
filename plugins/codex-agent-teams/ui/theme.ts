import { applyDocumentTheme, applyHostStyleVariables, applyHostFonts, type McpUiHostContext } from '@modelcontextprotocol/ext-apps'

/** 宿主通知是局部更新；尺寸、语言变化不能清除之前收到的主题。 */
export function syncHostTheme(context: McpUiHostContext) {
  if (context.theme === 'dark' || context.theme === 'light') {
    applyDocumentTheme(context.theme)
    document.body.dataset.theme = context.theme
  }
  if (context.styles?.variables) applyHostStyleVariables(context.styles.variables)
  if (context.styles?.css?.fonts) applyHostFonts(context.styles.css.fonts)
  if (context.safeAreaInsets) for (const side of ['top','right','bottom','left'] as const) {
    const value=context.safeAreaInsets[side]
    if(Number.isFinite(value))document.documentElement.style.setProperty(`--host-safe-${side}`,`${Math.max(0,value)}px`)
  }
}
