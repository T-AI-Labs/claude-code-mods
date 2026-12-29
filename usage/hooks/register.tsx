import { atom, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Reading, UsageWindow } from '../types'

const LABELS: Record<string, string> = { five_hour: '5h', seven_day: '7d' }
const KINDS = Object.keys(LABELS)
const MINUTE = 60_000
const STORE_KEY = 'reading'
const LOW = 25

const reading = atom({ plugin: 'usage', key: 'reading' } as const, {
  windows: [],
  measuredAt: 0,
})

const leftOf = (one: UsageWindow, at: number) => {
  // A window past its reset has started over, but the engine reports that only with the next response.
  const hasReset = one.resetsAt !== undefined && Date.parse(one.resetsAt) <= at

  return hasReset ? 100 : Math.max(0, Math.min(100, Math.round(100 - one.percentUsed)))
}

type Style = 'brackets' | 'slash'

const iconOf = (left: number) => (left <= LOW ? '🪫' : '🔋')

const statusOf = (windows: readonly UsageWindow[], at: number, style: Style) => {
  const lefts = KINDS.flatMap(kind => {
    const one = windows.find(held => held.kind === kind)

    return one === undefined ? [] : [{ label: LABELS[kind], left: leftOf(one, at) }]
  })

  if (lefts.length === 0) {
    return undefined
  }

  if (style === 'slash') {
    return `${iconOf(Math.min(...lefts.map(one => one.left)))} ${lefts.map(one => `${one.left}%`).join(' / ')}`
  }

  return lefts.map(one => `${iconOf(one.left)} ${one.left}% (${one.label})`).join(' ')
}

// Every session writes the same store, so the newest measurement of any of them wins.
const refresh = async ($: EngineInterface, style: Style, windows?: readonly UsageWindow[]) => {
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

  $.ui.status(statusOf(shown.windows, at, style))
}

export const register: Register = (on, options) => {
  const style: Style = options.style === 'slash' ? 'slash' : 'brackets'

  on('session.start', async ($, e, next) => {
    const usage = await $.session.usage()
    await refresh($, style, usage.rateLimits)

    $.clock.every(MINUTE, () => void refresh($, style))

    return next(e)
  })

  // A /clear wipes every plugin's state after session.end and raises no session.start, only this.
  on('classic.SessionStart', async ($, e, next) => {
    if (e.source === 'clear') {
      await refresh($, style).catch(() => undefined)
    }

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await refresh($, style, e.rateLimits)

    return next(e)
  })
}
