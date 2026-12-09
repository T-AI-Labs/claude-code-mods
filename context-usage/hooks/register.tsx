import { atom, read, update } from 'claude-code'
import type {
  Color,
  Elements,
  EngineInterface,
  Register,
  SessionContextUsage,
} from 'claude-code'

import type { Compaction, ContextFill, Reading, UsageWindow } from '../types'

const AUTO = 'auto'
const OFF = 'off'
const SIZES = [200_000, 400_000, 600_000, 800_000, 1_000_000]
const READING_KEY = 'reading'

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

// Shared with cache-meter, context-meter and usage-limits so the gauges of all rows line up.
const LABEL_WIDTH = 7
const SEGMENTS = 5
const PERCENT_WIDTH = 4
const DETAIL_WIDTH = 10

type Tags = Pick<Elements['terminal'], 'Box' | 'Text'>
type Layout = { hasGauge: boolean; hasDetails: boolean; isUsageAbove: boolean }

const DESKTOP_BUTTON_ROWS = 2

type Cell = {
  label: string
  percent: number | null
  tone: Color | undefined
  detail: string
}

const context = atom({ plugin: 'context-usage', key: 'context' } as const, null)
const compaction = atom({ plugin: 'context-usage', key: 'compaction' } as const, null)
// Kept apart from the context fill, which a compaction can leave without a reading.
const modelWindow = atom({ plugin: 'context-usage', key: 'model' } as const, 0)
const windows = atom({ plugin: 'context-usage', key: 'windows' } as const, [])
const now = atom({ plugin: 'context-usage', key: 'now' } as const, 0)

const toFill = (live: SessionContextUsage): ContextFill | null =>
  live.percent === undefined || live.tokens === undefined
    ? null
    : { percent: live.percent, tokens: live.tokens, window: live.window }

const tokens = (count: number) => {
  const thousands = Math.round(count / 1000)

  if (count < 1000) {
    return String(count)
  }

  return thousands < 1000
    ? `${thousands}k`
    : `${Number((count / 1_000_000).toFixed(1))}M`
}

const contextTone = (percent: number, limit: number): Color | undefined =>
  percent >= limit ? 'error' : percent >= limit - 15 ? 'warning' : undefined

// The window /autocompact set is the one the context is measured against, as /context measures it.
const roomOf = (fill: ContextFill, held: Compaction | null) => held?.window ?? fill.window

const limitOf = (held: Compaction | null) =>
  held === null || held.threshold === null ? 100 : Math.round((held.threshold / held.window) * 100)

const sizeLabel = (size: number) => (size >= 1_000_000 ? `${size / 1_000_000}M` : `${size / 1000}k`)

const optionsOf = (model: number, held: Compaction | null) => {
  const sizes = SIZES.filter(size => size <= model)
  const custom = held !== null && held.choice !== AUTO && held.choice !== OFF ? Number(held.choice) : undefined

  return [
    ...(held?.choice === OFF ? [{ value: OFF, label: 'Off' }] : []),
    { value: AUTO, label: 'Default' },
    ...[...new Set([...sizes, ...(custom === undefined ? [] : [custom])])]
      .sort((a, b) => a - b)
      .map(size => ({ value: String(size), label: sizeLabel(size) })),
  ]
}

const usageTone = (percent: number): Color | undefined =>
  percent >= 90 ? 'error' : percent >= 75 ? 'warning' : undefined

const labelOf = (kind: string) => LABELS[kind] ?? kind.replaceAll('_', ' ')

const rankOf = (kind: string) => {
  const rank = ORDER.indexOf(kind)

  return rank === -1 ? ORDER.length : rank
}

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
        tone: usageTone(one.percentUsed),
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
      <Box minWidth={LABEL_WIDTH} marginRight={1} flexShrink={0}>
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

const runCommand = ($: EngineInterface, command: string, args?: string) =>
  $.command
    .run({ command, args })
    .catch(() => $.ui.toast(`context-usage: /${command} could not run`))

const readCompaction = async ($: EngineInterface) => {
  const { breakdown } = (await $.session.usage({ breakdown: 'summary' })).context

  // An older Claude Code answers without a breakdown; the row then measures against the model's window.
  if (breakdown === undefined) {
    return
  }

  const isSet = breakdown.autocompactSource === 'settings' || breakdown.autocompactSource === 'env'
  await update($, compaction, () => ({
    window: breakdown.rawMaxTokens,
    threshold: breakdown.isAutoCompactEnabled ? (breakdown.autoCompactThreshold ?? null) : null,
    choice: !breakdown.isAutoCompactEnabled ? OFF : isSet ? String(breakdown.rawMaxTokens) : AUTO,
  }))
}

const choose = async ($: EngineInterface, choice: string) => {
  if (choice === OFF || choice === (await read($, compaction))?.choice) {
    return
  }

  await runCommand($, 'autocompact', choice === AUTO ? AUTO : sizeLabel(Number(choice)))
  // The mod's own command.run does not pass through its own command.run hook.
  await readCompaction($).catch(() => undefined)
}

const cycle = async ($: EngineInterface, model: number) => {
  const held = await read($, compaction)
  const values = optionsOf(model, held)
    .map(one => one.value)
    .filter(value => value !== OFF)
  const at = values.indexOf(held?.choice ?? AUTO)

  await choose($, values[(at + 1) % values.length] ?? AUTO)
}

const restoreContext = async ($: EngineInterface) => {
  await readCompaction($).catch(() => undefined)

  // The engine has no reading before the first response of a session, so an empty one counts as nothing sent yet.
  const usage = await $.session.usage()
  await update($, modelWindow, () => usage.context.window)
  await update(
    $,
    context,
    () => toFill(usage.context) ?? { percent: 0, tokens: 0, window: usage.context.window },
  )
}

const restoreUsage = async ($: EngineInterface) => {
  const at = await $.clock.now()
  const stored = (await $.store.get(READING_KEY)) as Reading | undefined
  await update($, now, () => at)

  if (stored !== undefined) {
    await update($, windows, () => stored.windows)
  }
}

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

const refreshUsage = async ($: EngineInterface, list?: readonly UsageWindow[]) => {
  // The engine has no reading before the first response of a session.
  if (list !== undefined && list.length === 0) {
    return restoreUsage($)
  }

  const at = await $.clock.now()
  const stored = (await $.store.get(READING_KEY)) as Reading | undefined
  await update($, now, () => at)

  // Without a measurement this only takes in what other sessions stored since.
  if (list === undefined) {
    await update($, windows, held => merge(held, stored?.windows ?? []))

    return
  }

  // A measurement can leave a window out, which then keeps its last reading.
  const merged = merge(list, stored?.windows ?? [])
  await update($, windows, () => merged)
  await $.store.set(READING_KEY, { windows: merged })
}

export const register: Register = (on, options) => {
  const layout: Layout = {
    hasGauge: options.display !== 'text',
    hasDetails: options.details !== false,
    isUsageAbove: options.usagePosition === 'above',
  }

  on('session.start', async ($, e, next) => {
    await restoreContext($)
    const usage = await $.session.usage()
    await refreshUsage($, usage.rateLimits)

    $.clock.every(MINUTE, () => void refreshUsage($))

    return next(e)
  })

  // A /clear wipes every plugin's state after session.end and raises no session.start, only this.
  on('classic.SessionStart', async ($, e, next) => {
    if (e.source === 'clear') {
      await restoreContext($).catch(() => undefined)
      await restoreUsage($).catch(() => undefined)
    }

    return next(e)
  })

  on('session.end', async ($, e, next) => {
    if (e.reason === 'clear') {
      await update($, context, () => null)
    }

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await refreshUsage($, e.rateLimits)

    if (e.changed.includes('context')) {
      await update($, context, () => toFill(e.context))
      await update($, modelWindow, () => e.context.window)
      // The window can change without /autocompact: another model, or a default the account sends later.
      await readCompaction($).catch(() => undefined)
    }

    return next(e)
  })

  on('command.run', { command: 'autocompact' }, async ($, e, next) => {
    const ran = await next(e)
    await readCompaction($).catch(() => undefined)

    return ran
  })

  on('session.compact', async ($, e, next) => {
    const compacted = await next(e)
    const isLive = e.agentId === undefined && e.trigger !== 'precompute'

    if (isLive && compacted.skip === undefined) {
      const after = compacted.tokensAfter
      await update($, context, held =>
        held === null || after === undefined
          ? null
          : {
              tokens: after,
              window: held.window,
              percent: Math.round((after / held.window) * 100),
            },
      )
    }

    return compacted
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const below = await next(e)

    if (e.props.hasSurvey) {
      return below
    }

    const { Box, Button, Text } = $.ui.resolve(e)
    const fill = await read($, context)
    const held = await read($, compaction)
    const list = await read($, windows)
    const at = await read($, now)
    const model = await read($, modelWindow)
    const options = optionsOf(model, held)
    const choice = held?.choice ?? AUTO
    let picker

    // Without the breakdown the pick could not be read back, so the row offers none.
    if (held === null) {
      picker = null
    } else if (e.surface === 'mobile') {
      // The mobile surface draws no Select.
      picker = (
        <Button
          key="autocompact"
          label={`Auto ${options.find(one => one.value === choice)?.label ?? 'Default'}`}
          onPress={() => void cycle($, model)}
        />
      )
    } else {
      const { Select } = $.ui.resolve(e)
      picker = (
        <Select
          key="autocompact"
          label="Auto"
          options={options}
          value={choice}
          onSelect={value => void choose($, value)}
        />
      )
    }

    const room = fill === null ? null : roomOf(fill, held)
    const percent = fill === null || room === null ? null : Math.round((fill.tokens / room) * 100)

    const contextRow = (
      <Box
        key="context"
        flexDirection="row"
        flexWrap="wrap"
        alignItems="center"
        // The desktop's native Button is taller than one text row and spills onto the row below.
        minHeight={e.surface === 'desktop' ? DESKTOP_BUTTON_ROWS : undefined}
      >
        {meter({ Box, Text }, layout, {
          label: 'Context',
          percent,
          tone: contextTone(percent ?? 0, limitOf(held)),
          detail: fill === null || room === null ? '' : `(${tokens(fill.tokens)}/${tokens(room)})`,
        })}
        <Box flexDirection="row" gap={1} flexShrink={0}>
          {picker}
          <Button key="compact" label="Compact" onPress={() => void runCommand($, 'compact')} />
          <Button key="clear" label="Clear" onPress={() => void runCommand($, 'clear')} />
        </Box>
      </Box>
    )
    const usageRow = (
      <Box key="usage" flexDirection="row" flexWrap="wrap">
        {cellsOf(list, at).map(one => meter({ Box, Text }, layout, one))}
      </Box>
    )

    return (
      <Box flexDirection="column">
        {layout.isUsageAbove ? [usageRow, contextRow] : [contextRow, usageRow]}
        {below}
      </Box>
    )
  })
}
