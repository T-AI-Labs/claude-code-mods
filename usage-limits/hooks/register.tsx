import { atom, read, update } from 'claude-code'
import type { Color, Elements, EngineInterface, Register } from 'claude-code'

import type { Reading, UsageWindow } from '../types'

const LABELS: Record<string, string> = {
  // Padded so the hours line up with a two-digit window such as 24h.
  five_hour: ' 5h',
  seven_day: 'Week',
  spend_limit: 'Spend',
}
const ORDER = ['five_hour', 'seven_day', 'spend_limit']
const ALWAYS = ['five_hour', 'seven_day']
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const STORE_KEY = 'reading'
const PLUGIN = 'usage-limits'

// Shared with cache-meter, context-meter and usage-limits so the gauges of all rows line up.
const LABEL_WIDTH = 7
const SEGMENTS = 5
const PERCENT_WIDTH = 4
const DETAIL_WIDTH = 10

type Tags = Pick<Elements['terminal'], 'Box' | 'Text'>
type Layout = { hasGauge: boolean; hasDetails: boolean }
type Cell = {
  label: string
  percent: number | null
  tone: Color | undefined
  detail: string
}

const windows = atom({ plugin: 'usage-limits', key: 'windows' } as const, [])
const now = atom({ plugin: 'usage-limits', key: 'now' } as const, 0)

const labelOf = (kind: string) => LABELS[kind] ?? kind.replaceAll('_', ' ')

const rankOf = (kind: string) => {
  const rank = ORDER.indexOf(kind)

  return rank === -1 ? ORDER.length : rank
}

const toneOf = (percent: number): Color | undefined =>
  percent >= 90 ? 'error' : percent >= 75 ? 'warning' : undefined

const span = (duration: number) => {
  const days = Math.floor(duration / DAY)
  const hours = Math.floor((duration % DAY) / HOUR)
  const minutes = Math.max(1, Math.floor((duration % HOUR) / MINUTE))

  if (days > 0) {
    return `${days}d ${hours}h`
  }

  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`
}

const untilReset = (resetsAt: string | undefined, at: number) => {
  const left = resetsAt === undefined ? Number.NaN : Date.parse(resetsAt) - at

  return Number.isNaN(left) ? '' : `(${span(left)})`
}

const hasReset = (one: UsageWindow, at: number) =>
  one.resetsAt !== undefined && Date.parse(one.resetsAt) <= at

// The next window starts no earlier than this one resets, so it resets at least a whole window later.
const SAME_WINDOW = HOUR

const newer = (first: UsageWindow, second: UsageWindow) => {
  const gap = Date.parse(first.resetsAt ?? '') - Date.parse(second.resetsAt ?? '')

  // Without a reset time there is no telling which is newer, so the session's own reading stays.
  if (Number.isNaN(gap)) {
    return first
  }

  if (Math.abs(gap) > SAME_WINDOW) {
    return gap > 0 ? first : second
  }

  return second.percentUsed > first.percentUsed ? second : first
}

// Every session writes the same store, so the readings of all of them meet there.
const merge = (...lists: (readonly UsageWindow[])[]) => {
  const byKind = new Map<string, UsageWindow>()

  for (const one of lists.flat()) {
    const held = byKind.get(one.kind)
    byKind.set(one.kind, held === undefined ? one : newer(held, one))
  }

  return [...byKind.values()].sort((a, b) => rankOf(a.kind) - rankOf(b.kind))
}

const cellsOf = (list: readonly UsageWindow[], at: number): Cell[] =>
  [...new Set([...ALWAYS, ...list.map(one => one.kind)])]
    .sort((a, b) => rankOf(a) - rankOf(b))
    .map(kind => {
      const one = list.find(held => held.kind === kind)

      if (one === undefined) {
        return { label: labelOf(kind), percent: null, tone: undefined, detail: '' }
      }

      // A window past its reset has started over, but the engine reports that only with the next response.
      if (hasReset(one, at)) {
        return { label: labelOf(kind), percent: 0, tone: undefined, detail: '' }
      }

      return {
        label: labelOf(kind),
        percent: one.percentUsed,
        tone: toneOf(one.percentUsed),
        detail: untilReset(one.resetsAt, at),
      }
    })

const meter = ({ Box, Text }: Tags, layout: Layout, one: Cell) => {
  const filled =
    one.percent === null
      ? 0
      : Math.max(
          0,
          Math.min(SEGMENTS, Math.round((one.percent / 100) * SEGMENTS)),
        )

  return (
    <Box flexDirection="row" flexShrink={0}>
      <Box
        minWidth={LABEL_WIDTH}
        marginRight={1}
        flexShrink={0}
      >
        <Text dimColor>{one.label}</Text>
      </Box>
      {layout.hasGauge && (
        <Box minWidth={SEGMENTS} marginRight={1} flexShrink={0}>
          <Text color={one.tone}>{'▮'.repeat(filled)}</Text>
          <Text dimColor>{'▯'.repeat(SEGMENTS - filled)}</Text>
        </Box>
      )}
      <Box
        minWidth={PERCENT_WIDTH}
        marginRight={1}
        flexShrink={0}
        justifyContent="flex-end"
      >
        <Text color={one.percent === null ? 'inactive' : one.tone}>
          {one.percent === null ? '–' : `${Math.round(one.percent)}%`}
        </Text>
      </Box>
      {layout.hasDetails && (
        <Box minWidth={DETAIL_WIDTH} marginRight={1} flexShrink={0}>
          <Text dimColor>{one.detail}</Text>
        </Box>
      )}
    </Box>
  )
}

const restore = async ($: EngineInterface) => {
  const at = await $.clock.now()
  const stored = (await $.store.get(STORE_KEY)) as Reading | undefined
  await update($, now, () => at)

  if (stored !== undefined) {
    await update($, windows, () => stored.windows)
  }
}

const refresh = async ($: EngineInterface, list?: readonly UsageWindow[]) => {
  // The engine has no reading before the first response of a session.
  if (list !== undefined && list.length === 0) {
    return restore($)
  }

  const at = await $.clock.now()
  const stored = (await $.store.get(STORE_KEY)) as Reading | undefined
  await update($, now, () => at)

  // Without a measurement this only takes in what other sessions stored since.
  if (list === undefined) {
    await update($, windows, held => merge(held, stored?.windows ?? []))

    return
  }

  // A measurement can leave a window out, which then keeps its last reading.
  const merged = merge(list, stored?.windows ?? [])
  await update($, windows, () => merged)
  await $.store.set(STORE_KEY, { windows: merged })
}

export const register: Register = (on, options) => {
  const layout: Layout = {
    hasGauge: options.display !== 'text',
    hasDetails: options.details !== false,
  }

  on('session.start', async ($, e, next) => {
    const usage = await $.session.usage()
    await refresh($, usage.rateLimits)

    $.clock.every(MINUTE, () => void refresh($))

    return next(e)
  })

  // A /clear wipes every plugin's state after session.end and raises no session.start, only this.
  on('classic.SessionStart', async ($, e, next) => {
    if (e.source === 'clear') {
      await restore($).catch(() => undefined)
    }

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await refresh($, e.rateLimits)

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const below = await next(e)

    if (e.props.hasSurvey) {
      return below
    }

    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, windows)
    const at = await read($, now)

    // Drawn under the rows beneath it in the chain, so the context row stays on top whatever the install order.
    return (
      <Box flexDirection="column">
        {below}
        <Box flexDirection="row" flexWrap="wrap">
          {cellsOf(list, at).map(one => meter({ Box, Text }, layout, one))}
        </Box>
      </Box>
    )
  })

  // Newer engines ask each plugin for its row alone and stack the rows here, so ours moves to the end.
  on('ui.render', { component: 'AbovePromptList' }, ($, e, next) => {
    const { rows } = e.props
    const own = rows.filter(row => row.plugin === PLUGIN)

    return next({ ...e, props: { ...e.props, rows: [...rows.filter(row => row.plugin !== PLUGIN), ...own] } })
  })
}
