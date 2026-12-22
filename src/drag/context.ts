import { inject, type InjectionKey } from 'vue'
import type { Drag } from 'gesture-os/drag'

/** What an `MDrag` shares with what is drawn under it. Reactive: read it in a template or a `computed`. */
export interface MDragState {
  /** `'dragging'` from the lift to the drop or the cancel. (A finger that is still waiting for its hold is `'idle'`.) */
  phase: 'idle' | 'dragging'
  /** The payload being carried (`null` when idle). */
  source: unknown
  /** The payload of the target under the pointer (`null` over none, and when idle). */
  over: unknown
  /** The target under the pointer takes the source. */
  accepted: boolean
  /** The pointer kind of the drag in progress. */
  pointer: 'mouse' | 'touch' | 'pen' | null
}

export interface MDragContext {
  state: MDragState
  /** The same decision `MDrag` gives the core: `accept(source, target)` of its prop, `true` without one. */
  canDrop(source: unknown, target: unknown): boolean
  /** Cancels the drag in progress. */
  cancel(): void
  /** The core controller (`null` before the mount). */
  drag(): Drag | null
}

export const mdragKey: InjectionKey<MDragContext> = Symbol('mastok.mdrag')

/** The context of the nearest `MDrag` above (`null` without one). */
export function useDrag(): MDragContext | null {
  return inject(mdragKey, null)
}
