export type Beat = number

declare module 'claude-code' {
  interface PluginState {
    'pi-delegate-view': { beat: Beat }
  }
}
