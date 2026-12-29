export type UsageWindow = {
  kind: string
  percentUsed: number
  resetsAt?: string
}

export type Reading = { windows: UsageWindow[]; measuredAt: number }

declare module 'claude-code' {
  interface PluginState {
    'usage': {
      reading: Reading
    }
  }
}
