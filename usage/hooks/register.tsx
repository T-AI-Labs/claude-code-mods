import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Reading, UsageWindow } from '../types'

const NAMES: Record<string, string> = { five_hour: '5-hour', seven_day: 'Weekly' }
const KINDS = Object.keys(NAMES)
const MINUTE = 60_000
const STORE_KEY = 'reading'
const SEGMENTS = 3
// Blank braille cells are not whitespace, so nothing trims them; a run this wide takes a line of the hover to itself.
const LINE = '\u2800'.repeat(24)
const COLORS = ['rgb(70, 167, 88)', 'rgb(226, 163, 54)', 'rgb(229, 72, 77)']

const reading = atom({ plugin: 'usage', key: 'reading' } as const, {
  windows: [],
  measuredAt: 0,
})

const usedOf = (one: UsageWindow, at: number) => {
  // A window past its reset has started over, but the engine reports that only with the next response.
  const hasReset = one.resetsAt !== undefined && Date.parse(one.resetsAt) <= at

  return hasReset ? 0 : Math.max(0, Math.min(100, Math.round(one.percentUsed)))
}

type Show = 'left' | 'used'

const untilOf = (resetsAt: string | undefined, at: number) => {
  const minutes = resetsAt === undefined ? 0 : Math.ceil((Date.parse(resetsAt) - at) / MINUTE)

  if (minutes <= 0) {
    return undefined
  }

  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)

  return days > 0 ? `${days}d ${hours}h` : hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`
}

// Every session writes the same store, so the newest measurement of any of them wins.
const refresh = async ($: EngineInterface, windows?: readonly UsageWindow[]) => {
  const at = await $.clock.now()
  const stored = (await $.store.get(STORE_KEY)) as Reading | undefined
  const hasMeasure = windows !== undefined && windows.length > 0
  let shown: Reading = { windows: [], measuredAt: 0 }

  await update($, reading, held => {
    const newest = stored !== undefined && stored.measuredAt > held.measuredAt ? stored : held

    // A measurement can leave a window out, which then keeps its last reading.
    shown = hasMeasure
      ? {
          windows: [...windows, ...newest.windows.filter(one => !windows.some(fresh => fresh.kind === one.kind))],
          measuredAt: at,
        }
      : newest

    return shown
  })

  if (hasMeasure) {
    await $.store.set(STORE_KEY, shown)
  }

  // A window can reset with nothing written, and only a redraw shows it.
  $.ui.invalidate('ui.render')
}

export const register: Register = (on, options) => {
  const show: Show = options.show === 'left' ? 'left' : 'used'

  on('session.start', async ($, e, next) => {
    const usage = await $.session.usage()
    await refresh($, usage.rateLimits)

    $.clock.every(MINUTE, () => void refresh($))

    return next(e)
  })

  // A /clear wipes every plugin's state after session.end and raises no session.start, only this.
  on('classic.SessionStart', async ($, e, next) => {
    if (e.source === 'clear') {
      await refresh($).catch(() => undefined)
    }

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await refresh($, e.rateLimits)

    return next(e)
  })

  // The footer's mode labels take a tree with colors, which the status line does not.
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    const engine = await next(e)
    const { windows } = await read($, reading)
    const at = await $.clock.now()
    const meters = KINDS.flatMap(kind => {
      const one = windows.find(held => held.kind === kind)

      return one === undefined ? [] : [{ kind, used: usedOf(one, at), until: untilOf(one.resetsAt, at) }]
    })

    if (meters.length === 0) {
      return engine
    }

    const { Box, Text } = $.ui.resolve(e)
    const about = meters
      .map(({ kind, used, until }) => `${LINE} ${NAMES[kind]}: ${used}%${until === undefined ? '' : `, resets in ${until}`}`)
      .join(' ')

    return (
      <Box gap={2} alignItems="center">
        {meters.map(({ kind, used }) => {
          const filled = Math.min(SEGMENTS, Math.ceil((used * SEGMENTS) / 100))

          return (
            <Box key={kind} gap={1} alignItems="center">
              <Text>
                <Text color={COLORS[filled - 1]}>{'▰'.repeat(filled)}</Text>
                <Text dimColor>{'▱'.repeat(SEGMENTS - filled)}</Text>
              </Text>
              {used === 100 ? (
                <Text color={COLORS[SEGMENTS - 1]}>{show === 'used' ? 100 : 0}%</Text>
              ) : (
                <Text dimColor>{show === 'used' ? used : 100 - used}%</Text>
              )}
            </Box>
          )
        })}
        {engine}
        {e.surface === 'desktop' && (
          // The desktop footer cuts what overflows its width and shows the whole text on hover; the zero-width space lets it break before the first run.
          <Text dimColor>
            {'\u200b'}
            {about}
          </Text>
        )}
      </Box>
    )
  })
}
