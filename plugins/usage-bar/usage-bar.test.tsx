import { expect, test } from 'claude-code/testing'

test('status line shows context, spend and limits, and keeps the ledger', async ($, on) => {
  const files = new Map<string, string>()
  const store = new Map<string, { value: unknown; version: number }>()
  const now = new Date(2027, 0, 1, 12).getTime()
  // 2026-12-29 is the same week but the previous month
  files.set('/h/.claude/progress-bar-spend/days/2026-12-29/old', '2\n')

  on('env.get', () => ({ value: '/h' }))
  on('clock.now', () => ({ value: now }))
  on('session.id', () => ({ value: 's1' }))
  on('session.model', () => ({ value: 'claude-sonnet-5-6' }))
  on('fs.exists', (_, e) => ({ value: files.has(e.path) }))
  on('fs.read', (_, e) => ({ value: files.get(e.path) ?? '' }))
  on('fs.write', (_, e) => {
    files.set(e.path, e.text)
    return { value: undefined }
  })
  on('fs.list', (_, e) => {
    const names = new Map<string, string>()
    for (const path of files.keys()) {
      if (!path.startsWith(`${e.path}/`)) continue
      const [head, ...rest] = path.slice(e.path!.length + 1).split('/')
      names.set(head!, rest.length ? 'dir' : 'file')
    }
    return { value: [...names].map(([name, kind]) => ({ name, kind, size: 0, mtimeMs: 0, isLink: false })) }
  })
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.measure({
    context: { window: 200000, percent: 50 },
    rateLimits: [{ kind: 'five_hour', percentUsed: 23 }],
    cost: { usd: 1.23 },
    changed: ['cost'],
  })

  const ui = await $.ui.mount({
    plugin: 'usage-bar',
    component: 'StatusLine',
    requestId: 'status',
    surface: 'terminal',
    props: { text: null, isManaged: false, isWorking: false, maxRows: 5, columns: 120 },
  })
  const text = (await ui.find({ type: 'Text' }))?.text
  expect(text).toBe('Sonnet 5.6 ▓▓▓▓▓░░░░░ 50% · $1.23 · wk $3.23 · mo $1.23 · 5h 23%')
  await ui.unmount()
})
