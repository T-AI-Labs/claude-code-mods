import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

const NOW = Date.parse('2026-10-12T10:00:00Z')
const START = { cwd: '/work', surface: 'desktop', isInteractive: true } as const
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
  const lines: (string | undefined)[] = []
  mock.store(on, stored)
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 200_000 }, rateLimits: [] },
  }))
  on('session.measure', ($, e) => ({ changed: e.changed }))
  on('classic.SessionStart', () => ({}))
  on('ui.status', ($, e) => {
    lines.push(e.text)

    return { value: undefined }
  })

  return { clock, last: () => lines.at(-1) }
}

test('shows how much of the 5-hour and weekly limits is used in the status line', async ($, on) => {
  const { last } = world(on)
  await $.session.measure(measure(WINDOWS))

  expect(last()).toBe('🔋 42% (5h) 🔋 18% (7d)')
})

test('clears the status line while no limit has a reading', async ($, on) => {
  const { last } = world(on)
  await $.session.start(START)

  expect(last()).toBeUndefined()
})

test('shows an empty battery when little is left and a full one once the window resets', async ($, on) => {
  const { clock, last } = world(on)
  await $.session.start(START)
  await $.session.measure(measure([{ kind: 'five_hour', percentUsed: 93, resetsAt: '2026-10-12T12:13:00Z' }]))

  expect(last()).toBe('🪫 93% (5h)')

  await clock.advance(3 * 60 * 60_000)

  expect(last()).toBe('🔋 0% (5h)')
})

test('keeps a window a measurement leaves out', async ($, on) => {
  const { last } = world(on)
  await $.session.measure(measure(WINDOWS))
  await $.session.measure(measure([{ kind: 'five_hour', percentUsed: 50, resetsAt: '2026-10-12T12:13:00Z' }]))

  expect(last()).toBe('🔋 50% (5h) 🔋 18% (7d)')
})

test('starts with the reading another session stored', async ($, on) => {
  const { last } = world(on, { reading: { windows: WINDOWS, measuredAt: NOW - 60_000 } })
  await $.session.start(START)

  expect(last()).toBe('🔋 42% (5h) 🔋 18% (7d)')
})

test('shows one battery for the lower limit and both percentages with slash', { options: { style: 'slash' } }, async ($, on) => {
  const { last } = world(on)
  await $.session.measure(measure(WINDOWS))

  expect(last()).toBe('🔋 42% / 18%')

  await $.session.measure(measure([{ kind: 'five_hour', percentUsed: 80, resetsAt: '2026-10-12T12:13:00Z' }]))

  expect(last()).toBe('🪫 80% / 18%')
})

test('shows the percentage left with show set to left', { options: { show: 'left' } }, async ($, on) => {
  const { last } = world(on)
  await $.session.measure(measure(WINDOWS))

  expect(last()).toBe('🔋 58% (5h) 🔋 82% (7d)')

  await $.session.measure(measure([{ kind: 'five_hour', percentUsed: 80, resetsAt: '2026-10-12T12:13:00Z' }]))

  expect(last()).toBe('🪫 20% (5h) 🔋 82% (7d)')
})

test('shows both percentages left with slash', { options: { style: 'slash', show: 'left' } }, async ($, on) => {
  const { last } = world(on)
  await $.session.measure(measure(WINDOWS))

  expect(last()).toBe('🔋 58% / 82%')
})

test('turns red once a limit is reached', async ($, on) => {
  const { last } = world(on)
  await $.session.measure(measure([{ kind: 'five_hour', percentUsed: 100, resetsAt: '2026-10-12T12:13:00Z' }]))

  expect(last()).toBe('🔴 100% (5h)')
})
