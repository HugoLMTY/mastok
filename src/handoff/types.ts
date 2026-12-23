/*
 * The shapes `mastok/handoff` reads of `gesture-os/handoff` (and of a layout). Declared here, not imported: the package
 * accepts gesture-os `>=0.5.3 <1`, and `gesture-os/handoff` does not exist before the release that brings it. Any object
 * with these members works, a fake included.
 */

export type FailReason =
  | 'no-view'
  | 'no-target'
  | 'refused'
  | 'timeout'
  | 'cancelled'
  | 'unsupported-kind'
  | 'failed'
  | 'too-big'
  | 'busy'

export type TransferMode = 'move' | 'copy'

/** A screen this one can send a view to. */
export interface TargetLike {
  id: string
  name: string
  /** `own`: a screen of the same account or browser; `bridge`: one of another account. */
  kind: 'own' | 'bridge' | (string & {})
  kinds?: string[]
  /** `meta.form` (`phone` | `tablet` | `desktop` | `tv`) picks the chip's icon. */
  meta?: Record<string, unknown>
}

export type TransferResultLike =
  | { ok: true; id: string; mode: TransferMode }
  | { ok: false; id: string | null; reason: FailReason; message?: string
    /** The stable code of the other screen's refusal, when the view reads one (the notes). Absent: unknown. */
    code?: string }

export interface PeerLike {
  id: string
  name: string
  kind: string
}

export interface TransferEventLike {
  id: string
  role: 'source' | 'target'
  mode: TransferMode
  peer: PeerLike
  kind: string
  phase: 'offering' | 'receiving' | 'done' | 'failed' | 'cancelled'
  reason?: FailReason
  /** Free text from the app or the library about a failure; may be technical (an error's message). */
  message?: string
  /** As on the failed result. */
  code?: string
}

/** `received` (on the target) and `sent` (on the source). */
export interface DoneEventLike {
  id: string
  mode: TransferMode
  peer: PeerLike
  kind: string
}

/** What the components read of a `gesture-os/handoff` instance. */
export interface HandoffLike {
  targets(): TargetLike[]
  send(target: string, opts?: { mode?: TransferMode; view?: object }): Promise<TransferResultLike>
  cancel?(id?: string): void
  on(type: 'targets', fn: (targets: TargetLike[]) => void): () => void
  on(type: 'transfer', fn: (e: TransferEventLike) => void): () => void
  on(type: 'received' | 'sent', fn: (e: DoneEventLike) => void): () => void
}

/** The part of a layout `bindLayoutDrag` reads: `on('<item>:drag', handler)`. The real layout of gesture-os fits. */
export interface LayoutDragEventLike {
  phase?: 'start' | 'move' | 'end'
  at?: { x: number; y: number }
  dx?: number
  dy?: number
  id?: string | number
  cancelled?: boolean
  mods?: { alt?: boolean; shift?: boolean; ctrl?: boolean; meta?: boolean }
}
export interface LayoutLike {
  on(trigger: string, handler: (e: LayoutDragEventLike & { item: string }) => boolean | void): () => void
}
