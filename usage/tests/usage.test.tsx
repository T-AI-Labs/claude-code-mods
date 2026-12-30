import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

const NOW = Date.parse('2026-10-12T10:00:00Z')
const START = { cwd: '/work', surface: 'desktop', isInteractive: true } as const
const SURFACES = ['terminal', 'desktop'] as const
const GREEN = 'rgb(70, 167, 88)'
const YELLOW = 'rgb(226, 163, 54)'
const RED = 'rgb(229, 72, 77)'
const WINDOWS = [
  { kind: 'seven_day', percentUsed: 18.4, resetsAt: '2026-10-15T14:00:00Z' },
  { kind: 'five_hour', percentUsed: 42, resetsAt: '2026-10-12T12:13:00Z' },
]

const measure = (rateLimits: typeof WINDOWS) => ({
  context: { window: 200_000 },
  rateLimits,
  changed: ['rateLimits' as const],
})

const world = (on: On, stored: Record<string, unknown> = {}) => {
  const clock = mock.clock(on, { now: NOW })
  mock.store(on, stored)
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 200_000 }, rateLimits: [] },
  }))
  on('session.measure', ($, e) => ({ changed: e.changed }))
  on('classic.SessionStart', () => ({}))
  on('ui.render', { component: 'SessionMode' }, ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>focus</Text>
  })

  return clock
}

type Node = { type?: string; props?: Record<string, unknown>; children?: unknown[] }

const colorsIn = (node: unknown): string[] => {
  const { props, children = [] } = (node ?? {}) as Node
  const own = typeof props?.color === 'string' ? [props.color] : []

  return [...own, ...children.flatMap(colorsIn)]
}

const footer = async ($: Engine, surface: (typeof SURFACES)[number]) => {
  const ui = await $.ui.mount({ plugin: 'usage', surface, component: 'SessionMode', props: { modes: [] } })
  const meter = async (kind: string) => {
    const found = await ui.find({ key: kind })

    return found === undefined ? undefined : { text: found.text, colors: colorsIn(found) }
  }

  const about = async () =>
    (await ui.find({ type: 'Text', text: /resets in/ }))?.text.split(/[\s\u200b\u2800]*\u2800[\s\u2800]*/).filter(Boolean)

  return { ui, meter, about }
}

for (const surface of SURFACES) {
  test(`shows three segments and the percentage used of each limit beside the mode labels (${surface})`, async ($, on) => {
    world(on)
    await $.session.measure(measure(WINDOWS))
    const { ui, meter } = await footer($, surface)

    expect(await meter('five_hour')).toEqual({ text: '▰▰▱42%', colors: [YELLOW] })
    expect(await meter('seven_day')).toEqual({ text: '▰▱▱18%', colors: [GREEN] })
    expect(await ui.find({ type: 'Text', text: 'focus' })).toBeDefined()
    await ui.unmount()
  })

  test(`keeps only the mode labels while no limit has a reading (${surface})`, async ($, on) => {
    world(on)
    await $.session.start(START)
    const { ui, meter } = await footer($, surface)

    expect(await meter('five_hour')).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: 'focus' })).toBeDefined()
    await ui.unmount()
  })
}

test('fills all three segments in red and the percentage once a limit is reached', async ($, on) => {
  world(on)
  await $.session.measure(measure([{ kind: 'five_hour', percentUsed: 100, resetsAt: '2026-10-12T12:13:00Z' }]))
  const { ui, meter } = await footer($, 'desktop')

  expect(await meter('five_hour')).toEqual({ text: '▰▰▰100%', colors: [RED, RED] })
  await ui.unmount()
})

test('puts each limit and its reset past the edge of the desktop footer, a line each in its hover', async ($, on) => {
  world(on)
  await $.session.measure(measure(WINDOWS))
  const desktop = await footer($, 'desktop')

  expect(await desktop.about()).toEqual(['5-hour: 42%, resets in 2h 13m', 'Weekly: 18%, resets in 3d 4h'])
  await desktop.ui.unmount()

  const terminal = await footer($, 'terminal')

  expect(await terminal.about()).toBeUndefined()
  await terminal.ui.unmount()
})

test('empties a window once it resets', async ($, on) => {
  const clock = world(on)
  await $.session.start(START)
  await $.session.measure(measure([{ kind: 'five_hour', percentUsed: 93, resetsAt: '2026-10-12T12:13:00Z' }]))
  const { ui, meter } = await footer($, 'desktop')

  expect(await meter('five_hour')).toEqual({ text: '▰▰▰93%', colors: [RED] })

  await clock.advance(3 * 60 * 60_000)

  expect(await meter('five_hour')).toEqual({ text: '▱▱▱0%', colors: [] })
  await ui.unmount()
})

test('keeps a window a measurement leaves out', async ($, on) => {
  world(on)
  await $.session.measure(measure(WINDOWS))
  await $.session.measure(measure([{ kind: 'five_hour', percentUsed: 50, resetsAt: '2026-10-12T12:13:00Z' }]))
  const { ui, meter } = await footer($, 'desktop')

  expect((await meter('five_hour'))?.text).toBe('▰▰▱50%')
  expect((await meter('seven_day'))?.text).toBe('▰▱▱18%')
  await ui.unmount()
})

test('starts with the reading another session stored', async ($, on) => {
  world(on, { reading: { windows: WINDOWS, measuredAt: NOW - 60_000 } })
  await $.session.start(START)
  const { ui, meter } = await footer($, 'desktop')

  expect((await meter('five_hour'))?.text).toBe('▰▰▱42%')
  await ui.unmount()
})

test('shows the percentage left with show set to left', { options: { show: 'left' } }, async ($, on) => {
  world(on)
  await $.session.measure(measure(WINDOWS))
  const { ui, meter } = await footer($, 'desktop')

  expect((await meter('five_hour'))?.text).toBe('▰▰▱58%')
  expect((await meter('seven_day'))?.text).toBe('▰▱▱82%')
  await ui.unmount()
})
