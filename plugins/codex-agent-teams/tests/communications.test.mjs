import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CommunicationStore } from '../src/communications.mjs'

test('原文绑定原生调用、本人权限、不可覆盖与持久化，登记不改送达状态', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'team-communication-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const store = new CommunicationStore(directory)
  const message = { id: 'root:call-1', sender: 'root', target: 'worker', tool: 'send_message', text: '', unavailableReason: 'encrypted', source: 'hook', at: 1, outcome: '调用已返回 · 送达未确认' }
  const snapshot = { sessionId: 'root', messages: [message] }
  const input = { messageId: message.id, targetId: 'worker', tool: 'send_message', text: '# 原文\n\n准确保留 `代码` 和中文\n第二行' }
  for (const [change, actor] of [[{ messageId: 'root:wrong' }, 'root'], [{}, 'worker'], [{targetId:'other'},'root'], [{tool:'followup_task'},'root'], [{text:' '},'root'], [{text:'字'.repeat(12001)},'root'], [{text:`gAAAAAB${'a'.repeat(100)}=`},'root']]) {
    await assert.rejects(store.record(snapshot, { ...input, ...change }, actor))
  }
  const record = await store.record(snapshot, input, 'root')
  const result = await new CommunicationStore(directory).enrich(snapshot)
  assert.equal(result.messages[0].text, input.text)
  assert.equal(result.messages[0].bodySource, 'sender-record')
  assert.equal(result.messages[0].unavailableReason, undefined)
  assert.equal(result.messages[0].outcome, message.outcome)
  assert.equal(result.messages[0].at, 1, '登记不改变原生调用时间或制造新消息')
  assert.equal((await store.record(snapshot, input, 'root')).at, record.at, '重复登记幂等')
  assert.equal((await stat(store.path('root', message.id))).mode & 0o777, 0o600)
  await assert.rejects(store.record(snapshot, { ...input, text: '另一条正文' }, 'root'), /不能覆盖/)
  for (const changed of [{id:'root:call-2'}, {sender:'worker'}, {target:'other'}, {tool:'spawn_agent'}]) {
    const isolated = await store.enrich({ ...snapshot, messages: [{ ...message, ...changed }] })
    assert.equal(isolated.messages[0].unavailableReason, 'encrypted')
  }
  assert.equal((await store.enrich({ ...snapshot, sessionId: 'other-root' })).messages[0].unavailableReason, 'encrypted')
  const observed = { ...message, text: '直接观测的原文', unavailableReason: undefined }
  assert.equal((await store.enrich({ ...snapshot, messages: [observed] })).messages[0].text, observed.text)
  await assert.rejects(store.record({ ...snapshot, messages: [observed] }, input, 'root'), /不一致/)
  await assert.rejects(store.record({ ...snapshot, messages: [{...message,source:'plugin'}] }, input, 'root'), /原生通信/)
})

test('任务关联随真实通讯原文持久化，错误任务不会被静默绑定', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'team-communication-work-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const store = new CommunicationStore(directory)
  const message = { id: 'root:task-call', sender: 'root', target: 'worker', tool: 'send_message', text: '', unavailableReason: 'encrypted', source: 'hook', at: 1, outcome: '调用已返回' }
  const snapshot = { sessionId: 'root', messages: [message] }
  const input = { messageId: message.id, targetId: 'worker', tool: 'send_message', workId: 'task-1', text: '关联 task-1' }
  const record = await store.record(snapshot, input, 'root')
  assert.equal(record.workId, 'task-1')
  assert.equal((await store.enrich(snapshot)).messages[0].workId, 'task-1')
  const observed = {...message,text:input.text,unavailableReason:undefined}
  const direct = (await store.enrich({...snapshot,messages:[observed]})).messages[0]
  assert.equal(direct.workId,'task-1');assert.equal(direct.bodySource,undefined,'明文观测保持原来源，只补充任务关联')
  await assert.rejects(store.record(snapshot, { ...input, workId: 'task-2' }, 'root'), /不能覆盖/)
})

test('两个进程式存储实例争写同一调用，只能保留一个完整原文', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'team-communication-race-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const snapshot = { sessionId: 'root', messages: [{id:'root:c',sender:'root',target:'a',tool:'spawn_agent',source:'transcript',text:'',unavailableReason:'encrypted'}] }
  const input = {messageId:'root:c',targetId:'a',tool:'spawn_agent',text:'第一份原文'}
  const results = await Promise.allSettled([new CommunicationStore(directory).record(snapshot,input,'root'),new CommunicationStore(directory).record(snapshot,{...input,text:'第二份原文'},'root')])
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
  assert.equal(results.filter(r=>r.status==='rejected').length,1)
  const saved = await new CommunicationStore(directory).read('root','root:c')
  assert.ok(['第一份原文','第二份原文'].includes(saved.text))
})
