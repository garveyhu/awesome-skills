import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

type Handoff = { verb: string; to: string; title: string }
type Finished = { code: number; text: string }

// 图标表示活的类型，按顺序取第一个匹配的。字符与 assets/icon_font.py 的输出对应
const KINDS: readonly [RegExp, string, string][] = [
  [/测试|验证|回归|\btests?\b/i, '\uEFC0', '⚗'],
  [/文档|说明|手册|周报|readme|\bdocs?\b/i, '\uEFC1', '≡'],
  [/审查|评审|检查|核对|复核|\breview\b/i, '\uEFC2', '◎'],
  [/修复|修正|修|排查|报错|\bbug\b|\bfix\b/i, '\uEFC3', '×'],
  [/设计|样式|界面|配色|\bui\b/i, '\uEFC4', '◈'],
  [/调研|查|找|搜索|统计|分析|对比/, '\uEFC5', '○'],
  [/实现|开发|重构|编写|改|加|写|补/, '\uEFC6', '◇'],
]
const OTHER = ['\uEFC7', '▸'] as const

// 命令位置上的 pi-delegate ask|send，路径前缀可有可无；只在文字里提到的不算
const COMMAND =
  /(?:^|[\n;&|(]\s*)(?:[^\s;&|"'<>]*\/)?pi-delegate\s+(ask|send)\s+(?:"([^"]+)"|'([^']+)'|([^\s"'<|;&]+))([\s\S]*)/

const beat = atom({ plugin: 'pi-delegate-view', key: 'beat' } as const, 0)

function firstLine(text: string): string {
  const line = text.split('\n').find(one => one.trim() !== '') ?? ''
  return line.replace(/^[#>\-*\s]+/, '').replace(/\*\*|`/g, '').replace(/[:：]\s*$/, '').trim()
}

function parse(tool: string, input: unknown): Handoff | undefined {
  if (tool !== 'Bash') return undefined
  const { command, description } = (input ?? {}) as { command?: unknown; description?: unknown }
  if (typeof command !== 'string') return undefined
  const hit = COMMAND.exec(command)
  if (!hit) return undefined
  const to = hit[2] ?? hit[3] ?? hit[4] ?? ''
  const rest = hit[5] ?? ''
  const heredoc = /<<-?\s*(['"]?)(\w+)\1[^\n]*\n([\s\S]*?)\n\s*\2(?:\s|$)/.exec(rest)
  const quoted = /^\s*(?:'([^']+)'|"((?:[^"\\]|\\.)+)")/.exec(rest)
  // 说明通常写成“派 a9 审查脚本（后台等待）”，窗口名和括号里的话前后已有，去掉
  const label = (typeof description === 'string' ? description : '')
    .replace(/[（(][^（()）]*[)）]\s*$/, '')
    .replace(/^(?:重新)?(?:派给|派|让|请|通知|问)\s*/, '')
  const short = (label.startsWith(to) ? label.slice(to.length) : label).replace(/^\s*(?:窗口)?\s*[:：，,]?\s*/, '')
  const title = firstLine(short) || firstLine(heredoc?.[3] ?? quoted?.[1] ?? quoted?.[2] ?? '')
  return { verb: hit[1] ?? 'ask', to, title }
}

function icon(title: string, hasFont: boolean): string {
  const [, font, plain] = KINDS.find(([test]) => test.test(title)) ?? [null, ...OTHER]
  return hasFont ? `${font}  ` : `${plain} ` // 图标字体画满两格，要多留一个空格
}

function answer(output: unknown): { text: string; isBackground: boolean } {
  if (typeof output === 'string') return { text: output, isBackground: false }
  const o = (output ?? {}) as { stdout?: unknown; stderr?: unknown; backgroundTaskId?: unknown }
  const stdout = typeof o.stdout === 'string' ? o.stdout : ''
  const stderr = typeof o.stderr === 'string' ? o.stderr : ''
  return { text: stdout.trim() || stderr, isBackground: o.backgroundTaskId !== undefined }
}

function clean(text: string): string {
  return text
    .replace(/^\s*(?:Error:\s*)?Exit code \d+\s*/, '')
    .replace(/^(?:正在派给|已发往) .*\n?/m, '')
    .replace(/^pi-delegate：/m, '')
}

// 后台派活的答复在输出文件里，结束时末尾有一行退出码；没有这行就是还在跑
function finished(file: string): Finished | undefined {
  const end = /\n?\[exited with code (\d+)\]\s*$/.exec(file)
  return end ? { code: Number(end[1]), text: file.slice(0, end.index) } : undefined
}

const paths = new Map<string, string>()

async function readBackground($: EngineInterface, id: string): Promise<Finished | 'running' | 'unknown'> {
  try {
    let path = paths.get(id)
    if (path === undefined) {
      const uses = (await $.session.messages()).flatMap(row => row.toolUses ?? [])
      path = /written to: (\S+\.output)/.exec(uses.find(use => use.tool_use_id === id)?.text ?? '')?.[1]
      if (path === undefined) return 'unknown'
      paths.set(id, path)
    }
    return finished(await $.fs.read(path)) ?? 'running'
  } catch {
    return 'unknown' // 输出文件是临时的，可能已被清理
  }
}

export const register: Register = (on, options) => {
  const hasFont = options.iconFont === true
  const results = new Map<string, Finished>()
  // 已画成一行的调用，下面的结果块不再重复
  const drawn = new Set<string>()
  // 同一组里紧跟在另一次派活后面的，中间不空行
  const stacked = new Set<string>()
  let isWaiting = false

  on('session.start', ($, e, next) => {
    // 有派活在等时才跳动；跳动也会重读后台结果，答复一到就更新
    $.clock.every(700, () => {
      if (!isWaiting) return
      isWaiting = false
      void update($, beat, n => n + 1)
    })
    return next(e)
  })

  // 折叠组里有派活命令时，把整组展开成单独的行
  on('ui.render', { component: 'ToolGroup' }, ($, e, next) => {
    const isHandoff = e.props.calls.map(call => parse(call.tool, call.input) !== undefined)
    e.props.calls.forEach((call, n) => {
      if (isHandoff[n] && isHandoff[n - 1] && call.tool_use_id) stacked.add(call.tool_use_id)
    })
    return !e.props.isExpanded && isHandoff.includes(true)
      ? next({ ...e, props: { ...e.props, isExpanded: true } })
      : next(e)
  })

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const { tool, input, output, isRunning, isErrored, isInterrupted, tool_use_id: id } = e.props
    const handoff = parse(tool, input)
    if (!handoff) return next(e)

    drawn.add(id)
    const { Box, Text } = $.ui.resolve(e)
    const direct = answer(output)
    const back = direct.isBackground ? (results.get(id) ?? (await readBackground($, id))) : undefined
    if (typeof back === 'object') results.set(id, back)

    const isPending = isRunning || back === 'running'
    const isFailed = isErrored || isInterrupted || (typeof back === 'object' && back.code !== 0)
    const isDim = isPending && (await read($, beat)) % 2 === 1
    if (isPending) isWaiting = true

    const text = clean(typeof back === 'object' ? back.text : direct.isBackground ? '' : direct.text)
    const late = /等了 ([\d.]+) 分钟没有答复/.exec(text)
    const says = isInterrupted
      ? '已中断'
      : isPending
        ? ''
        : back === 'unknown'
          ? '结果见后文'
          : late
            ? `${late[1]} 分钟没有答复，可能还在执行`
            : isFailed || handoff.verb === 'ask'
              ? firstLine(text)
              : ''
    const color = isFailed ? 'error' : isPending ? 'warning' : back === 'unknown' ? 'inactive' : 'success'

    return (
      <Box flexDirection="column" marginTop={stacked.has(id) ? 0 : 1}>
        <Text wrap="truncate-end">
          <Text color={isDim ? 'subtle' : color}>{icon(handoff.title, hasFont)}</Text>
          <Text bold>{handoff.to}</Text>
          <Text color="inactive">  {handoff.title}</Text>
          <Text color={isFailed ? 'error' : 'text'}>{says === '' ? '' : `  ${says}`}</Text>
        </Text>
      </Box>
    )
  })

  on('ui.render', { component: 'ToolResult' }, ($, e, next) => {
    if (!drawn.has(e.props.tool_use_id) || e.props.isExpanded) return next(e)
    const { Box } = $.ui.resolve(e)
    return <Box />
  })
}
