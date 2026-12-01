import type { App } from '@modelcontextprotocol/ext-apps'

export type ReferenceHost = Pick<App,'getHostCapabilities'|'updateModelContext'>
type Payload = Parameters<App['updateModelContext']>[0]
type State = {payload:Payload;revision:number}
const states=new WeakMap<ReferenceHost,State>()
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value)
function stateFor(host:ReferenceHost){
 let state=states.get(host)
 if(!state){state={payload:{content:[]},revision:0};states.set(host,state)}
 return state
}

/** 宿主通知是移除／恢复附件的依据；主题和尺寸通知不能清空引用。 */
export function syncReferenceContext(host:ReferenceHost,context:Record<string,unknown>){
 if(!Object.hasOwn(context,'openai/modelContext'))return
 const value=context['openai/modelContext']
 if(value!==null&&!object(value))return
 if(value!==null&&((value.content!==undefined&&!Array.isArray(value.content))||(value.structuredContent!==undefined&&!object(value.structuredContent))))return
 const state=stateFor(host)
 state.payload=value===null?{content:[]}:{...(value.content===undefined?{}:{content:value.content as Payload['content']}),...(value.structuredContent===undefined?{}:{structuredContent:value.structuredContent as Record<string,unknown>})}
 state.revision++
}

/** 每次替换本实例上下文前合并旧项；精确引用在附件正文中，不写入用户草稿。 */
export async function attachReference(host:ReferenceHost|null,reference:string,title:string){
 const capabilities=host?.getHostCapabilities()
 if(!host||!object(capabilities?.updateModelContext?.text)||!object(capabilities?.experimental?.['openai/modelContext']))return 'unsupported' as const
 if(!title.trim())throw new Error('引用名称无效')
 const state=stateFor(host),revision=state.revision
 const content=state.payload.content||[]
 const block={type:'text' as const,text:reference,_meta:{'openai/title':title.trim()}}
 const index=content.findIndex(item=>item.type==='text'&&item.text===reference)
 const next=[...content]
 if(index<0)next.push(block);else next[index]=block
 const payload={...state.payload,content:next}
 await host.updateModelContext(payload)
 // 用户在请求期间移除附件时，以最新宿主通知为准，不在应答后复活旧项。
 if(state.revision===revision){state.payload=payload;state.revision++}
 return 'requested' as const
}
