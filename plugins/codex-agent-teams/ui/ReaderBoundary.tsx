import { Component, type ErrorInfo, type ReactNode } from 'react'
/** 详情错误只隔离正文；外层关闭操作和画布继续保留。 */
export class ReaderBoundary extends Component<{children:ReactNode},{error:string}> {
 state={error:''}
 static getDerivedStateFromError(error:unknown){return {error:error instanceof Error?error.message:String(error)}}
 componentDidCatch(error:Error,info:ErrorInfo){console.error('Agent Teams 通讯详情渲染异常',error,info.componentStack)}
 render(){return this.state.error?<div className="reader-failure" role="alert"><p>通讯详情渲染异常</p><pre className="message-raw">{this.state.error}</pre><p>可关闭后重新打开；原始通讯未修改。</p></div>:this.props.children}
}
