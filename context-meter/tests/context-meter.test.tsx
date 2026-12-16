import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

const TYPED = {
  origin: { kind: 'composer' },
  presentation: { isFullscreen: false, columns: 120 },
} as const
const SURFACES = ['terminal', 'desktop'] as const
const BAND = {
  plugin: 'context-meter',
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

const measured = (percent: number, model = 200_000) => ({
  context: { tokens: percent * (model / 100), window: model, percent },
  rateLimits: [],
  changed: ['context' as const],
})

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

const world = (on: On, { model = 200_000, window = { size: model, source: 'auto' } }: Setup = {}) => {
  const commands: string[] = []
  const clock = mock.clock(on)
  const fallback = window
  let held = window
  mock.store(on, {})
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

test('shows the context fill with the auto-compact window, Compact and Clear in one row', async ($, on) => {
  world(on)
  await $.session.measure(measured(41))

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await ui.find({ type: 'Text', text: 'Context' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '41%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Cache' })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: '(82k/200k)' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'below' })).toBeDefined()
    expect(await ui.find({ text: /compact/i })).toBeDefined()
    expect(await ui.find({ text: /clear/i })).toBeDefined()
    expect(await ui.find({ type: 'Select', key: 'autocompact' })).toBeDefined()
    await ui.unmount()
  }
})

test('draws five-segment gauges by default', async ($, on) => {
  world(on)
  await $.session.measure(measured(41))

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await ui.find({ type: 'Text', text: /^▮{2}$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^▯{3}$/ })).toBeDefined()
    await ui.unmount()
  }
})

test('keeps the details and gauges on a narrow band', async ($, on) => {
  world(on)
  await $.session.measure(measured(41))

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({
      ...BAND,
      props: { ...BAND.props, bodyColumns: 60 },
      surface,
    })

    expect(await ui.find({ type: 'Text', text: '(82k/200k)' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^▮{2}$/ })).toBeDefined()
    await ui.unmount()
  }
})

test('shows no gauge when display is text', { options: { display: 'text' } }, async ($, on) => {
  world(on)
  await $.session.measure(measured(41))

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await ui.find({ type: 'Text', text: '41%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /[▮▯]/ })).toBeUndefined()
    await ui.unmount()
  }
})

test('leaves the token counts out when details is off', { options: { details: false } }, async ($, on) => {
  world(on)
  await $.session.measure(measured(41))

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await ui.find({ type: 'Text', text: '41%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '(82k/200k)' })).toBeUndefined()
    await ui.unmount()
  }
})

test('measures the context against the auto-compact window Claude Code uses', async ($, on) => {
  world(on, { model: 1_000_000, window: { size: 400_000, source: 'model-default' } })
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
  const { commands } = world(on, { model: 1_000_000, window: { size: 400_000, source: 'model-default' } })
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
  world(on, { model: 1_000_000, window: { size: 500_000, source: 'settings' } })
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const picker = await ui.find({ key: 'autocompact' })

  expect(picker?.props.value).toBe('500000')
  expect(picker?.props.options).toContainEqual({ value: '500000', label: '500k' })
  await ui.unmount()
})

test('reads the window again after the person runs /autocompact', async ($, on) => {
  world(on, { model: 1_000_000, window: { size: 400_000, source: 'model-default' } })
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
  await $.command.run({ ...TYPED, command: 'autocompact', args: '800k' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect((await ui.find({ key: 'autocompact' }))?.props.value).toBe('800000')
  await ui.unmount()
})

test('on mobile the window is a button that steps through the sizes', async ($, on) => {
  const { commands } = world(on, { model: 1_000_000, window: { size: 400_000, source: 'model-default' } })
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
  world(on, { model: 1_000_000, window: { size: 1_000_000, source: 'auto', isOn: false } })
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect((await ui.find({ key: 'autocompact' }))?.props.value).toBe('off')
  expect(((await ui.find({ key: 'autocompact' }))?.props.options as unknown[])[0]).toEqual({ value: 'off', label: 'Off' })
  await ui.unmount()
})

test('measures against the model window and offers no window on a Claude Code without the breakdown', async ($, on) => {
  world(on, { model: 1_000_000, window: null })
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
  world(on, { model: 1_000_000, window: { size: 400_000, source: 'model-default' } })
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

test('shows an empty context with its auto-compact window after a /clear', async ($, on) => {
  world(on, { model: 1_000_000, window: { size: 600_000, source: 'settings' } })
  await $.session.measure(measured(41))
  await $.classic.SessionStart({ source: 'clear' })

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })

    expect(await ui.find({ type: 'Text', text: '0%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '(0/600k)' })).toBeDefined()
    expect((await ui.find({ key: 'autocompact' }))?.props.value).toBe('600000')
    await ui.unmount()
  }
})
