import type { DragCancelReason } from 'gesture-os/drag'

/** What `MDrag` emits. `source` and `target` are the payloads of `v-drag-source` / `v-drop-target`; the elements are beside them. */
export interface MDragEvent {
  /** The payload of the source (`dataset` copy when none was bound). */
  source: unknown
  sourceEl: HTMLElement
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
