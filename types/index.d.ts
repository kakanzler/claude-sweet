/** The steps the latest report left, and whether its reply is still the last. */
export type Pinned = { steps: string[]; isInLastReply: boolean }

declare module 'claude-code' {
  interface PluginState {
    sweet: { pinned: Pinned | null }
  }
}
