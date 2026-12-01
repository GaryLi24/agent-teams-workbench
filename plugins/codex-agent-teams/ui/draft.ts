import type { App } from '@modelcontextprotocol/ext-apps'

export type DraftHost = Pick<App,'getHostCapabilities'|'sendMessage'>
export function draftReference(kind:'agent'|'task',id:string){
 if(!id||/\s/.test(id))throw new Error('引用 ID 无效')
 return `@${kind}:${id} `
}
/** 只有明确声明扩展的宿主才能收到请求，避免标准 ui/message 直接提交。 */
export async function appendDraft(host:DraftHost|null,reference:string,title?:string){
 const capability=host?.getHostCapabilities()?.experimental?.['openai/message']
 if(!capability||typeof capability!=='object'||Array.isArray(capability))return 'unsupported' as const
 if(title!==undefined&&!title.trim())throw new Error('引用名称无效')
 // 公开扩展将带标题文本作为可整体移除的行内项；实际外观由宿主决定。
 const params={role:'user' as const,content:[{type:'text' as const,text:reference,...(title===undefined?{}:{_meta:{'openai/title':title.trim()}})}],_meta:{'openai/message':{target:'active' as const,send:false}}}
 const result=await host!.sendMessage(params)
 if(result.isError)throw new Error('宿主拒绝填入草稿')
 return 'requested' as const
}
