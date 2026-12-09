export type ContextFill = { percent: number; tokens: number; window: number }

export type Compaction = { window: number; threshold: number | null; choice: string }

declare module 'claude-code' {
  interface PluginState {
    'context-meter': {
      context: ContextFill | null
      compaction: Compaction | null
      model: number
    }
  }
}
