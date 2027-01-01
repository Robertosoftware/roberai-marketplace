export type Figures = {
  model: string
  context: number
  cost: number | null
  week: number
  month: number
  fiveHour: number | null
  sevenDay: number | null
}

declare module 'claude-code' {
  interface PluginState {
    'usage-bar': { figures: Figures | null }
  }
}
