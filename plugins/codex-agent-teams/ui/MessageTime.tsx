/** 缺失与越界时间保留缺口，不使用当前时间替代。 */
export function messageTime(at: unknown) {
 const date=typeof at==='number'&&Number.isFinite(at)?new Date(at):null
 if(!date||!Number.isFinite(date.getTime()))return {label:'时间不可用',iso:undefined}
 return {label:date.toLocaleString('zh-CN',{hour12:false}),iso:date.toISOString()}
}
export function MessageTime({at,source}:{at:unknown;source?:string}) {
 const value=messageTime(at)
 return <time dateTime={value.iso} title={`${source==='sender-record'?'原文登记':source==='transcript'?'转录调用开始':'Hook 采集'}时间，非送达时间`}>{value.label}</time>
}
