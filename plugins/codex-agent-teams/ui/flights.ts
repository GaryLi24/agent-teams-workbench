import type { Message } from './types'

export const pairId=(m:Message)=>[m.sender,m.target].sort().join(':')
/** ID 去重覆盖同一快照多条消息；首次历史、隐藏恢复及仅结果变化均不重播。 */
export class MessageTracker {
 private session=''
 private seen=new Set<string>()
 private enabled=false
 private notBefore=0
 collect(session:string,messages:Message[],enabled:boolean,now=0) {
  if(session!==this.session){this.session=session;this.seen=new Set(messages.map(m=>m.id));this.enabled=enabled;this.notBefore=now;return []}
  // 恢复可见时先设时间边界，下一次刷新才读到的隐藏期间消息也不补播。
  if(enabled&&!this.enabled)this.notBefore=now
  this.enabled=enabled
  const fresh=messages.filter(m=>!this.seen.has(m.id)&&m.at>=this.notBefore)
  for(const m of messages)this.seen.add(m.id)
  return enabled?fresh.sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id)):[]
 }
}
