/** 通过真实官方 executor 执行单条测试调用；不伪造工具结果或会话日志。 */
export async function executeModelToolFixture(ctx, { callId, name, arguments: args, signal, agent, toolSet }) {
  const encoded = JSON.stringify(args)
  if (encoded === undefined) throw new TypeError('测试参数必须可编码为 JSON')
  const batch = await ctx.tools.execute({
    calls: [{ type: 'tool-call', id: callId, name, arguments: encoded }], signal,
    ...(agent === undefined ? {} : { agent }), ...(toolSet === undefined ? {} : { toolSet }),
  })
  if (!batch.results[0]) throw new Error('官方 executor 未返回测试结果')
  return batch.results[0].result
}
