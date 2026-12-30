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

type View = { style: 'brackets' | 'slash'; show: 'left' | 'used' }

// The status line takes plain text only, so the icon is the one place for color.
const iconOf = (left: number) => (left === 0 ? '🔴' : left <= LOW ? '🪫' : '🔋')

const statusOf = (windows: readonly UsageWindow[], at: number, { style, show }: View) => {
  const lefts = KINDS.flatMap(kind => {
    const one = windows.find(held => held.kind === kind)

    return one === undefined ? [] : [{ label: LABELS[kind], left: leftOf(one, at) }]
  })

  if (lefts.length === 0) {
    return undefined
  }

  const shownOf = (left: number) => `${show === 'used' ? 100 - left : left}%`

  if (style === 'slash') {
    return `${iconOf(Math.min(...lefts.map(one => one.left)))} ${lefts.map(one => shownOf(one.left)).join(' / ')}`
  }

  return lefts.map(one => `${iconOf(one.left)} ${shownOf(one.left)} (${one.label})`).join(' ')
}

// Every session writes the same store, so the newest measurement of any of them wins.
const refresh = async ($: EngineInterface, view: View, windows?: readonly UsageWindow[]) => {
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

  $.ui.status(statusOf(shown.windows, at, view))
}

export const register: Register = (on, options) => {
  const view: View = {
    style: options.style === 'slash' ? 'slash' : 'brackets',
    show: options.show === 'left' ? 'left' : 'used',
  }

  on('session.start', async ($, e, next) => {
    const usage = await $.session.usage()
    await refresh($, view, usage.rateLimits)

    $.clock.every(MINUTE, () => void refresh($, view))

    return next(e)
  })

  // A /clear wipes every plugin's state after session.end and raises no session.start, only this.
  on('classic.SessionStart', async ($, e, next) => {
    if (e.source === 'clear') {
      await refresh($, view).catch(() => undefined)
    }

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await refresh($, view, e.rateLimits)

    return next(e)
  })
}
