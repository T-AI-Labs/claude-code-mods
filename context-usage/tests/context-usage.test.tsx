import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

const TYPED = {
  origin: { kind: 'composer' },
  presentation: { isFullscreen: false, columns: 120 },
} as const
const SURFACES = ['terminal', 'desktop'] as const
const NOW = Date.parse('2026-10-12T10:00:00Z')
const BAND = {
  plugin: 'context-usage',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const
const LIMITS = [
  { kind: 'seven_day', percentUsed: 18.4, resetsAt: '2026-10-15T14:00:00Z' },
  { kind: 'five_hour', percentUsed: 42, resetsAt: '2026-10-12T12:13:00Z' },
]

const measured = (percent: number, model = 200_000) => ({
  context: { tokens: percent * (model / 100), window: model, percent },
  rateLimits: LIMITS,
  changed: ['context' as const, 'rateLimits' as const],
})

// A Map stands for the store file every session shares: the test writes to it as another session would.
const share = (on: On, stored: Record<string, unknown> | Map<string, unknown>) => {
  if (!(stored instanceof Map)) {
    return mock.store(on, stored)
  }

  on('store.get', ($, e) => ({ value: stored.get(e.key) }))
  on('store.set', ($, e) => {
    stored.set(e.key, e.value)

    return { value: undefined }
  })
}

type Window = { size: number; source: 'auto' | 'model-default' | 'settings'; isOn?: boolean }

const breakdown = (held: Window) => ({
  categories: [],
  totalTokens: 0,
  maxTokens: held.size,
  rawMaxTokens: held.size,
  autocompactSource: held.source,
  percentage: 0,
  gridRows: [],
  model: 'claude-opus-5-5',
  memoryFiles: [],
  mcpTools: [],
  agents: [],
  ...(held.isOn === false ? {} : { autoCompactThreshold: Math.round(held.size * 0.967) }),
  isAutoCompactEnabled: held.isOn !== false,
  apiUsage: null,
})

const SIZE = /^(\d+(?:\.\d+)?)([kM])$/

// What /autocompact leaves behind: auto falls back to the model's default, a size is saved to the settings.
const autocompact = (args: string, fallback: Window): Window => {
  const size = SIZE.exec(args)

  return size === null
    ? fallback
    : { size: Number(size[1]) * (size[2] === 'M' ? 1_000_000 : 1000), source: 'settings' }
}

type Setup = { model?: number; window?: Window | null }

const world = (
  on: On,
  stored: Record<string, unknown> | Map<string, unknown> = {},
  { model = 200_000, window = { size: model, source: 'auto' } }: Setup = {},
) => {
  const commands: string[] = []
  const clock = mock.clock(on, { now: NOW })
  const fallback = window
  let held = window
  share(on, stored)
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.usage', ($, e) => ({
    value: {
      startedAt: 0,
      context: { window: model, ...(e.breakdown !== undefined && held !== null ? { breakdown: breakdown(held) } : {}) },
      rateLimits: [],
    },
  }))
  on('classic.SessionStart', () => ({}))
  on('session.measure', ($, e) => ({ changed: e.changed }))
  on('command.run', ($, e) => {
    commands.push([e.command, e.args].filter(Boolean).join(' '))

    if (e.command === 'autocompact' && held !== null && fallback !== null) {
      held = autocompact(e.args, fallback)
    }

    return { text: '' }
  })
  on('ui.render', { component: 'AbovePrompt' }, ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>below</Text>
  })

  return { commands, clock }
}

const labels = async (ui: { findAll: (query: object) => Promise<{ text: string }[]> }) =>
  (await ui.findAll({ type: 'Text', text: /^(Context| 5h|Week)$/ })).map(one =>
    one.text.trim(),
  )

test('shows the context row with its controls and the usage row beneath it', async ($, on) => {
  world(on)
  await $.session.measure(measured(41))

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await labels(ui)).toEqual(['Context', '5h', 'Week'])
    expect(await ui.find({ type: 'Text', text: '41%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '(82k/200k)' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '42%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '(2h 13m)' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '(3d 4h)' })).toBeDefined()
    expect(await ui.find({ type: 'Select', key: 'autocompact' })).toBeDefined()
    expect(await ui.find({ text: /compact/i })).toBeDefined()
    expect(await ui.find({ text: /clear/i })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'below' })).toBeDefined()
    await ui.unmount()
  }
})

test('draws the usage row on top when usagePosition is above', { options: { usagePosition: 'above' } }, async ($, on) => {
  world(on)
  await $.session.measure(measured(41))

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await labels(ui)).toEqual(['5h', 'Week', 'Context'])
    await ui.unmount()
  }
})

test('leaves the figures in parentheses and the gauges out when asked', { options: { display: 'text', details: false } }, async ($, on) => {
  world(on)
  await $.session.measure(measured(41))

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await ui.find({ type: 'Text', text: '41%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^\(/ })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: /[▮▯]/ })).toBeUndefined()
    await ui.unmount()
  }
})

test('shows an empty context and the last usage reading before the first response', async ($, on) => {
  world(on, { reading: { windows: LIMITS } })
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await ui.find({ type: 'Text', text: '0%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '(0/200k)' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '42%' })).toBeDefined()
    await ui.unmount()
  }
})

test('brings the auto-compact window, an empty context and the usage reading back after a /clear', async ($, on) => {
  world(on, { reading: { windows: LIMITS } }, { model: 1_000_000, window: { size: 600_000, source: 'settings' } })
  await $.session.measure(measured(41))
  await $.classic.SessionStart({ source: 'clear' })

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await ui.find({ type: 'Text', text: '0%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '(0/600k)' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '42%' })).toBeDefined()
    expect((await ui.find({ key: 'autocompact' }))?.props.value).toBe('600000')
    await ui.unmount()
  }
})

test('shows 5h and Week without a figure while no limit has a reading', async ($, on) => {
  world(on)

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await labels(ui)).toEqual(['Context', '5h', 'Week'])
    expect(await ui.findAll({ type: 'Text', text: '–' })).toHaveLength(3)
    await ui.unmount()
  }
})

test('keeps a window that has reset since the stored reading, at zero, after a /clear', async ($, on) => {
  const { clock } = world(on, { reading: { windows: LIMITS } })
  await clock.advance(3 * 60 * 60_000)
  await $.classic.SessionStart({ source: 'clear' })

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await labels(ui)).toEqual(['Context', '5h', 'Week'])
    expect(await ui.findAll({ type: 'Text', text: '0%' })).toHaveLength(2)
    expect(await ui.find({ type: 'Text', text: '42%' })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: '18%' })).toBeDefined()
    await ui.unmount()
  }
})

test('measures the context against the auto-compact window Claude Code uses', async ($, on) => {
  world(on, {}, { model: 1_000_000, window: { size: 400_000, source: 'model-default' } })
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
  await $.session.measure(measured(30, 1_000_000))

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await ui.find({ type: 'Text', text: '75%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '(300k/400k)' })).toBeDefined()
    expect((await ui.find({ key: 'autocompact' }))?.props.value).toBe('auto')
    expect((await ui.find({ key: 'autocompact' }))?.props.options).toEqual([
      { value: 'auto', label: 'Default' },
      ...['200k', '400k', '600k', '800k', '1M'].map(label => ({
        value: String(Number.parseFloat(label) * (label.endsWith('M') ? 1_000_000 : 1000)),
        label,
      })),
    ])
    await ui.unmount()
  }
})

test('offers only the sizes that fit the model', async ($, on) => {
  world(on)
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect((await ui.find({ key: 'autocompact' }))?.props.options).toEqual([
    { value: 'auto', label: 'Default' },
    { value: '200000', label: '200k' },
  ])
  await ui.unmount()
})

test('a size picked from the list runs /autocompact and the row measures against it', async ($, on) => {
  const { commands } = world(on, {}, { model: 1_000_000, window: { size: 400_000, source: 'model-default' } })
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
  await $.session.measure(measured(30, 1_000_000))

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })
    await ui.select({ key: 'autocompact', value: '600000' })

    expect((await ui.find({ key: 'autocompact' }))?.props.value).toBe('600000')
    expect(await ui.find({ type: 'Text', text: '(300k/600k)' })).toBeDefined()
    await ui.select({ key: 'autocompact', value: 'auto' })
    expect((await ui.find({ key: 'autocompact' }))?.props.value).toBe('auto')
    expect(await ui.find({ type: 'Text', text: '(300k/400k)' })).toBeDefined()
    await ui.unmount()
  }

  expect(commands).toEqual(['autocompact 600k', 'autocompact auto', 'autocompact 600k', 'autocompact auto'])
})

test('a size set elsewhere shows as that size, also one off the list', async ($, on) => {
  world(on, {}, { model: 1_000_000, window: { size: 500_000, source: 'settings' } })
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const picker = await ui.find({ key: 'autocompact' })

  expect(picker?.props.value).toBe('500000')
  expect(picker?.props.options).toContainEqual({ value: '500000', label: '500k' })
  await ui.unmount()
})

test('reads the window again after the person runs /autocompact', async ($, on) => {
  world(on, {}, { model: 1_000_000, window: { size: 400_000, source: 'model-default' } })
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
  await $.command.run({ ...TYPED, command: 'autocompact', args: '800k' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect((await ui.find({ key: 'autocompact' }))?.props.value).toBe('800000')
  await ui.unmount()
})

test('on mobile the window is a button that steps through the sizes', async ($, on) => {
  const { commands } = world(on, {}, { model: 1_000_000, window: { size: 400_000, source: 'model-default' } })
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'mobile' })

  expect((await ui.find({ key: 'autocompact' }))?.props.label).toBe('Auto Default')

  for (const label of ['200k', '400k', '600k', '800k', '1M', 'Default']) {
    await ui.press({ key: 'autocompact' })
    expect((await ui.find({ key: 'autocompact' }))?.props.label).toBe(`Auto ${label}`)
  }

  expect(commands.at(-1)).toBe('autocompact auto')
  await ui.unmount()
})

test('shows Off while auto-compaction is turned off', async ($, on) => {
  world(on, {}, { model: 1_000_000, window: { size: 1_000_000, source: 'auto', isOn: false } })
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect((await ui.find({ key: 'autocompact' }))?.props.value).toBe('off')
  expect(((await ui.find({ key: 'autocompact' }))?.props.options as unknown[])[0]).toEqual({ value: 'off', label: 'Off' })
  await ui.unmount()
})

test('measures against the model window and offers no window on a Claude Code without the breakdown', async ($, on) => {
  world(on, {}, { model: 1_000_000, window: null })
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
  await $.session.measure(measured(30, 1_000_000))

  for (const surface of [...SURFACES, 'mobile' as const]) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await ui.find({ type: 'Text', text: '(300k/1M)' })).toBeDefined()
    expect(await ui.find({ key: 'autocompact' })).toBeUndefined()
    expect(await ui.find({ key: 'compact' })).toBeDefined()
    await ui.unmount()
  }
})

test('offers every size that fits the model after a compaction that reports no size', async ($, on) => {
  world(on, {}, { model: 1_000_000, window: { size: 400_000, source: 'model-default' } })
  on('session.compact', ($, e) => ({ messages: e.messages }))
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
  await $.session.measure(measured(30, 1_000_000))
  await $.session.compact({ trigger: 'auto', messages: [{ role: 'user', text: 'summary', toolUses: [] }] })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: '–' })).toBeDefined()
  expect(((await ui.find({ key: 'autocompact' }))?.props.options as { label: string }[]).map(one => one.label)).toEqual([
    'Default',
    '200k',
    '400k',
    '600k',
    '800k',
    '1M',
  ])
  await ui.unmount()
})

test('leaves compacting to Claude Code, however full the context gets', async ($, on) => {
  const { commands, clock } = world(on)
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })

  await $.session.measure(measured(99))
  await clock.advance(1000)
  expect(commands).toEqual([])
})

test('Compact and Clear are buttons on every surface', async ($, on) => {
  world(on)

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect((await ui.findAll({ type: 'Button' })).map(one => one.key)).toEqual(['compact', 'clear'])
    expect(await ui.find({ type: 'Markdown' })).toBeUndefined()
    await ui.unmount()
  }
})

test('Compact and Clear run their commands on every surface', async ($, on) => {
  const { commands } = world(on)

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })
    await ui.press({ key: 'compact' })
    await ui.press({ key: 'clear' })
    await ui.unmount()
  }

  expect(commands).toEqual(['compact', 'clear', 'compact', 'clear'])
})

test('keeps the last reading of a window a measurement leaves out, also after a /clear', async ($, on) => {
  world(on)
  await $.session.measure(measured(41))
  await $.session.measure({
    ...measured(41),
    rateLimits: [{ kind: 'five_hour', percentUsed: 47, resetsAt: '2026-10-12T12:13:00Z' }],
  })
  await $.classic.SessionStart({ source: 'clear' })

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await ui.find({ type: 'Text', text: '47%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '18%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '–' })).toBeUndefined()
    await ui.unmount()
  }
})

const MINUTE = 60_000
const FIVE_HOUR = '2026-10-12T12:13:00Z'
const NEXT_FIVE_HOUR = '2026-10-12T17:13:00Z'
const WEEK = '2026-10-15T14:00:00Z'

const limits = (fiveHour: number, resetsAt = FIVE_HOUR) => ({
  context: { tokens: 0, window: 200_000, percent: 0 },
  rateLimits: [{ kind: 'five_hour', percentUsed: fiveHour, resetsAt }],
  changed: ['rateLimits' as const],
})

const usage = async ($: Engine, surface: (typeof SURFACES)[number]) => {
  const ui = await $.ui.mount({ ...BAND, surface })
  const shown = (await ui.findAll({ type: 'Text', text: /^\d+%$/ })).map(one => one.text).slice(1)
  await ui.unmount()

  return shown
}

test('takes in a higher reading another session stored, within a minute and without a turn', async ($, on) => {
  const store = new Map<string, unknown>()
  const { clock } = world(on, store)
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
  await $.session.measure(limits(42))

  store.set('reading', {
    windows: [
      { kind: 'five_hour', percentUsed: 55, resetsAt: FIVE_HOUR },
      { kind: 'seven_day', percentUsed: 30, resetsAt: WEEK },
    ],
  })
  await clock.advance(MINUTE)

  for (const surface of SURFACES) {
    expect(await usage($, surface)).toEqual(['55%', '30%'])
  }
})

test('keeps the higher reading of a window when its own measurement is lower', async ($, on) => {
  const store = new Map<string, unknown>([
    ['reading', { windows: [{ kind: 'five_hour', percentUsed: 55, resetsAt: FIVE_HOUR }] }],
  ])
  world(on, store)
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
  await $.session.measure(limits(42))

  for (const surface of SURFACES) {
    expect(await usage($, surface)).toEqual(['55%'])
  }

  expect(store.get('reading')).toEqual({
    windows: [{ kind: 'five_hour', percentUsed: 55, resetsAt: FIVE_HOUR }],
  })
})

test('a later window wins over a higher reading of the one before it', async ($, on) => {
  const store = new Map<string, unknown>([
    ['reading', { windows: [{ kind: 'five_hour', percentUsed: 80, resetsAt: FIVE_HOUR }] }],
  ])
  const { clock } = world(on, store)
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
  await $.session.measure(limits(5, NEXT_FIVE_HOUR))

  store.set('reading', {
    windows: [{ kind: 'five_hour', percentUsed: 90, resetsAt: FIVE_HOUR }],
  })
  await clock.advance(MINUTE)

  for (const surface of SURFACES) {
    expect(await usage($, surface)).toEqual(['5%'])
  }
})
