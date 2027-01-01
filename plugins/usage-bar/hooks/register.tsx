import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionUsage } from 'claude-code'

import type { Figures } from '../types'

const figures = atom({ plugin: 'usage-bar', key: 'figures' } as const, null)
const WIDTH = 10

const color = (pct: number) => (pct >= 90 ? 'red' : pct >= 70 ? 'yellow' : 'green')
const clamp = (pct: number) => Math.min(100, Math.max(0, Math.round(pct)))
const bar = (pct: number) => {
  const filled = Math.floor((clamp(pct) * WIDTH + 50) / 100)
  return '▓'.repeat(filled) + '░'.repeat(WIDTH - filled)
}
const usd = (n: number) => `$${n.toFixed(2)}`
const pretty = (id: string) => {
  const m = /claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)/.exec(id)
  if (!m) return id
  return `${m[1]![0]!.toUpperCase()}${m[1]!.slice(1)} ${m[2]}${m[3] ? `.${m[3]}` : ''}`
}
const day = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// Same ledger, same format as the progress-bar plugin, so history carries over:
// days/<date>/<session> is what a session spent that day;
// sessions/<session> is "date base last carry".
async function spend($: EngineInterface, cost: number) {
  const root = `${await $.env.get('HOME')}/.claude/progress-bar-spend`
  const sid = await $.session.id()
  const now = new Date(await $.clock.now())
  const today = day(now)
  const state = `${root}/sessions/${sid}`

  const [date, ...nums] = (await $.fs.exists(state))
    ? (await $.fs.read(state)).trim().split(' ')
    : ['']
  let [base = 0, last = 0, carry = 0] = nums.map(Number)
  if (date !== today) {
    base = date ? last : 0
    carry = 0
  }
  if (cost < last) {
    if (date === today) carry += last - base
    base = 0
  }
  await $.fs.write(state, `${today} ${base} ${cost} ${carry}\n`)
  await $.fs.write(`${root}/days/${today}/${sid}`, `${(carry + cost - base).toFixed(6)}\n`)

  const monday = day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)))
  const first = `${today.slice(0, 8)}01`
  let week = 0
  let month = 0
  for (const dir of await $.fs.list(`${root}/days`)) {
    if (dir.kind !== 'dir' || (dir.name < monday && dir.name < first)) continue
    for (const file of await $.fs.list(`${root}/days/${dir.name}`)) {
      const n = Number(await $.fs.read(`${root}/days/${dir.name}/${file.name}`)) || 0
      if (dir.name >= monday) week += n
      if (dir.name >= first) month += n
    }
  }
  return { week, month }
}

async function refresh($: EngineInterface, usage: Omit<SessionUsage, 'startedAt'>) {
  const cost = usage.cost?.usd ?? null
  const totals = cost === null ? { week: 0, month: 0 } : await spend($, cost)
  const limit = (kind: string) => usage.rateLimits.find(r => r.kind === kind)?.percentUsed ?? null
  const next: Figures = {
    model: pretty(await $.session.model()),
    context: usage.context.percent ?? 0,
    cost,
    ...totals,
    fiveHour: limit('five_hour'),
    sevenDay: limit('seven_day'),
  }
  await update($, figures, () => next)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await refresh($, await $.session.usage())
    return result
  })

  on('session.measure', async ($, e, next) => {
    await refresh($, e)
    return next(e)
  })

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    const f = await read($, figures)
    if (f === null) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const limit = (label: string, pct: number | null) =>
      pct === null ? null : (
        <Text>
          {' · '}
          {label} <Text color={color(pct)}>{Math.round(pct)}%</Text>
        </Text>
      )

    return (
      <Box flexDirection="column">
        {await next(e)}
        <Text wrap="truncate">
          {f.model} <Text color={color(f.context)}>{bar(f.context)}</Text> {clamp(f.context)}%
          {f.cost === null ? '' : ` · ${usd(f.cost)} · wk ${usd(f.week)} · mo ${usd(f.month)}`}
          {limit('5h', f.fiveHour)}
          {limit('7d', f.sevenDay)}
        </Text>
      </Box>
    )
  })

  on('ui.render', { component: 'AgentRow' }, ($, e, next) => {
    const { contextWindowSize: size, tokenCount, label, name, description } = e.props
    if (!size) return next(e)

    const { Text } = $.ui.resolve(e)
    const pct = clamp((tokenCount * 100) / size)
    const words = [label || name, description].filter(Boolean).join(' · ')

    return (
      <Text wrap="truncate">
        <Text color={color(pct)}>{bar(pct)}</Text> {pct}% {words}
      </Text>
    )
  })
}
