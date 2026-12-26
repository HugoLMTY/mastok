import type { DragCancelReason } from 'gesture-os/drag'

/** What `MDrag` emits. `source` and `target` are the payloads of `v-drag-source` / `v-drop-target`; the elements are beside them. */
export interface MDragEvent {
  /** The payload of the source (`dataset` copy when none was bound). */
  source: unknown
  sourceEl: HTMLElement
  /** Everything dragged: `source` first, then what was added (`multiple`). One entry otherwise. */
  sources: unknown[]
  /** The elements of `sources`. */
  sourceEls: HTMLElement[]
  /** The payload of the target (`null` over none). */
  target: unknown
  targetEl: HTMLElement | null
  /** `over` only: the target under the pointer takes the source. */
  accepted?: boolean
  /** `cancel` only. */
  reason?: DragCancelReason
  /** The pointer, client px. */
  x: number
  y: number
  pointer: 'mouse' | 'touch' | 'pen'
}

/** What `MDrag` emits as `hold-progress` while a finger (or a pen) waits on a source for its hold. */
export interface MDragHoldEvent {
  source: unknown
  sourceEl: HTMLElement
  /** 0 to 1. */
  progress: number
  phase: 'start' | 'move' | 'end'
}

/** A destination of `MMoveSheet`: one line of the flattened tree. */
export interface MoveDestination {
  id: string
  label: string
  /** Indent level (0 = root). */
  depth: number
  icon?: import('vue').Component
  /** What `accept` receives as the target (default: `id`). */
  payload?: unknown
}
