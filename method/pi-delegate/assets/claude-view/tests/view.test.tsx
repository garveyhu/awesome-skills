import { expect, test } from 'claude-code/testing'

const row = (command: string, more: object = {}, description = '派 a9 审查派活脚本（后台等待）') =>
  ({
    plugin: 'pi-delegate-view',
    component: 'ToolUse',
    requestId: 't1',
    surface: 'terminal',
    props: {
      tool_use_id: 't1',
      tool: 'Bash',
      input: { command, description },
      isRunning: false,
      isErrored: false,
      isInterrupted: false,
      ...more,
    },
  }) as const

const ASK = "cd /x; /a/b/pi-delegate ask a9 --timeout 5 <<'PI_TASK'\n数一下文件\nPI_TASK\n"
const line = async (ui: { find: (q: { type: 'Text' }) => Promise<{ text?: string } | undefined> }) =>
  (await ui.find({ type: 'Text' }))?.text

test('前台派活：一行里有图标、窗口、任务和结论', async $ => {
  const ui = await $.ui.mount(
    row(ASK, { output: { stdout: '**确认 5 个问题**：\n1. 甲', stderr: '正在派给 a9，等答复' } }),
  )
  expect(await line(ui)).toBe('◎ a9  审查派活脚本  确认 5 个问题')
  await ui.unmount()
})

test('装了图标字体', { options: { iconFont: true } }, async $ => {
  const ui = await $.ui.mount(row(ASK, { output: { stdout: '好', stderr: '' } }))
  expect(await line(ui)).toBe('\uEFC2  a9  审查派活脚本  好')
  await ui.unmount()
})

test('没写说明时用任务第一行；前台超时', async $ => {
  const ui = await $.ui.mount(
    row(ASK, {
      isErrored: true,
      output: 'Exit code 2\n正在派给 a9（m，/x），等答复\npi-delegate：等了 5 分钟没有答复。任务可能还在执行',
    }, ''),
  )
  expect(await line(ui)).toBe('▸ a9  数一下文件  5 分钟没有答复，可能还在执行')
  await ui.unmount()
})

test('派发失败时显示原因', async $ => {
  const ui = await $.ui.mount(
    row(ASK, { isErrored: true, output: 'Error: Exit code 1\npi-delegate：没有窗口 a9。在线：5e' }),
  )
  expect(await line(ui)).toBe('◎ a9  审查派活脚本  没有窗口 a9。在线：5e')
  await ui.unmount()
})

for (const [name, file, shown] of [
  ['还在跑', '正在派给 a9，等答复\n', '⚗ a9  补插件测试'],
  ['已答复', '正在派给 a9，等答复\n全部通过\n\n[exited with code 0]\n', '⚗ a9  补插件测试  全部通过'],
  ['超时', '正在派给 a9，等答复\npi-delegate：等了 10 分钟没有答复。任务\n[exited with code 2]\n', '⚗ a9  补插件测试  10 分钟没有答复，可能还在执行'],
] as const) {
  test(`后台派活：${name}`, async ($, on) => {
    on('session.messages', () => ({
      value: [
        {
          role: 'assistant',
          text: '',
          toolUses: [{ tool_use_id: 't1', tool: 'Bash', input: {}, text: 'Output is being written to: /tmp/b1.output. You will' }],
        },
      ],
    }) as never)
    on('fs.read', () => ({ value: file }) as never)
    const ui = await $.ui.mount(
      row('pi-delegate ask a9 "跑测试"', { output: { stdout: '', stderr: '', backgroundTaskId: 'b1' } }, '派 a9 补插件测试'),
    )
    expect(await line(ui)).toBe(shown)
    await ui.unmount()
  })
}

test('其他命令保持原样', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  for (const command of ['ls', 'cat scripts/pi-delegate', 'pi-delegate list', 'echo "pi-delegate ask a9"']) {
    const ui = await $.ui.mount(row(command))
    expect(await line(ui)).toBe('engine')
    await ui.unmount()
  }
})
