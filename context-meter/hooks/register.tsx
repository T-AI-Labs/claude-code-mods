import { atom, read, update } from 'claude-code'
import type {
  Color,
  Elements,
  EngineInterface,
  Register,
  SessionContextUsage,
} from 'claude-code'

import type { Compaction, ContextFill } from '../types'

const AUTO = 'auto'
const OFF = 'off'
const SIZES = [200_000, 400_000, 600_000, 800_000, 1_000_000]

// Shared with cache-meter, context-meter and usage-limits so the gauges of all rows line up.
const LABEL_WIDTH = 7
const SEGMENTS = 5
const PERCENT_WIDTH = 4
const DETAIL_WIDTH = 10

type Tags = Pick<Elements['terminal'], 'Box' | 'Text'>
type Layout = { hasGauge: boolean; hasDetails: boolean }

const DESKTOP_BUTTON_ROWS = 2

const context = atom({ plugin: 'context-meter', key: 'context' } as const, null)
const compaction = atom({ plugin: 'context-meter', key: 'compaction' } as const, null)
// Kept apart from the context fill, which a compaction can leave without a reading.
const modelWindow = atom({ plugin: 'context-meter', key: 'model' } as const, 0)

const toFill = (live: SessionContextUsage): ContextFill | null =>
  live.percent === undefined || live.tokens === undefined
    ? null
    : { percent: live.percent, tokens: live.tokens, window: live.window }

const restore = async ($: EngineInterface) => {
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

const meter = (
  { Box, Text }: Tags,
  layout: Layout,
  fill: ContextFill | null,
  held: Compaction | null,
) => {
  const room = fill === null ? null : roomOf(fill, held)
  const percent = fill === null || room === null ? null : Math.round((fill.tokens / room) * 100)
  const tone = contextTone(percent ?? 0, limitOf(held))
  const filled =
    percent === null
      ? 0
      : Math.max(0, Math.min(SEGMENTS, Math.round((percent / 100) * SEGMENTS)))

  return (
    <Box flexDirection="row" flexShrink={0}>
      <Box minWidth={LABEL_WIDTH} marginRight={1} flexShrink={0}>
        <Text dimColor>Context</Text>
      </Box>
      {layout.hasGauge && (
        <Box minWidth={SEGMENTS} marginRight={1} flexShrink={0}>
          <Text color={tone}>{'▮'.repeat(filled)}</Text>
          <Text dimColor>{'▯'.repeat(SEGMENTS - filled)}</Text>
        </Box>
      )}
      <Box
        minWidth={PERCENT_WIDTH}
        marginRight={1}
        flexShrink={0}
        justifyContent="flex-end"
      >
        <Text color={percent === null ? 'inactive' : tone}>
          {percent === null ? '–' : `${Math.round(percent)}%`}
        </Text>
      </Box>
      {layout.hasDetails && (
        <Box minWidth={DETAIL_WIDTH} marginRight={1} flexShrink={0}>
          <Text dimColor>
            {fill === null || room === null ? '' : `(${tokens(fill.tokens)}/${tokens(room)})`}
          </Text>
        </Box>
      )}
    </Box>
  )
}

const runCommand = ($: EngineInterface, command: string, args?: string) =>
  $.command
    .run({ command, args })
    .catch(() => $.ui.toast(`context-meter: /${command} could not run`))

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

export const register: Register = (on, options) => {
  const layout: Layout = {
    hasGauge: options.display !== 'text',
    hasDetails: options.details !== false,
  }

  on('session.start', async ($, e, next) => {
    await restore($)

    return next(e)
  })

  // A /clear wipes every plugin's state after session.end and raises no session.start, only this.
  on('classic.SessionStart', async ($, e, next) => {
    if (e.source === 'clear') {
      await restore($).catch(() => undefined)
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

    return (
      <Box flexDirection="column">
        <Box
          flexDirection="row"
          flexWrap="wrap"
          alignItems="center"
          // The desktop's native Button is taller than one text row and spills onto the row below.
          minHeight={e.surface === 'desktop' ? DESKTOP_BUTTON_ROWS : undefined}
        >
          {meter({ Box, Text }, layout, fill, held)}
          <Box flexDirection="row" gap={1} flexShrink={0}>
            {picker}
            <Button key="compact" label="Compact" onPress={() => void runCommand($, 'compact')} />
            <Button key="clear" label="Clear" onPress={() => void runCommand($, 'clear')} />
          </Box>
        </Box>
        {below}
      </Box>
    )
  })
}
