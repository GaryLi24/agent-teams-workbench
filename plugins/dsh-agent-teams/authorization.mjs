export const TEAM_MARKERS = ['/agent-teams']

/** 只解析正文中的明确指令；代码、引用和路径不是授权来源。 */
export function teamIntent(raw) {
  const text = raw.replace(/```[^]*?```|~~~[^]*?~~~/gu, '').replace(/`[^`]*`/gu, '')
    .replace(/^\s*>.*$/gmu, '').replace(/[“「『"][^”」』"]*[”」』"]/gu, '').trim()
  if (/(?:不要|不使用|不启用|不需要|无需|先别|暂不|请勿|别|禁止).{0,24}(?:组队|团队|创建成员|队友|teammates?|agents?[- ]teams?)/iu.test(text)
    || /(?:do not|don't|never)\s+(?:use|start|create|spawn).{0,24}(?:team|teammate)/iu.test(text)) return false
  const marker = /^\/agent-teams(?=\s|$)|(?:^|\s)\/agent-teams$/u.test(text)
  if (marker) return true
  // 自然语言采取保守的祈使句语法，明确使用团队，而非实现、解释或支持团队功能。
  return /^(?:请|现在|这次|帮我|请帮我|麻烦)?\s*(?:使用|用|启用|开启|启动|组织|组建)(?:一个|一支)?\s*(?:智能体团队|代理团队|agent\s*teams?|agents\s*team)(?:\s|[，,:：]|来|去|完成|处理|执行|帮我|$)/iu.test(text)
    || /^(?:please\s+)?(?:use|start|create)\s+(?:an?\s+)?agent\s+team(?:s)?(?:\s|$)/iu.test(text)
}

