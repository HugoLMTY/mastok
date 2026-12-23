/*
 * The shapes `mastok/notes` reads of `createNotes` of `gesture-os/handoff`. Declared here, not imported: the package accepts
 * gesture-os `>=0.9.0-rc.7 <1`, and the notes do not exist before the release that brings them. Any object with these
 * members works, the real instance and a fake included.
 */
import type { TargetLike, TransferMode, TransferResultLike } from '../handoff/types'

export type { TargetLike, TransferMode, TransferResultLike }

/** A freehand stroke: x0, y0, x1, y1... in 0..1 of the note's box. */
export type NoteStrokeLike = number[]

export interface NoteLike {
  id: string
  /** Plain text, never HTML. */
  text: string
  strokes: NoteStrokeLike[]
  /** Top-left corner as shares 0..1 of the host. */
  at: { x: number; y: number }
  /** Stuck where it is: not moved, and sending it sends a copy. */
  pinned: boolean
  /** The app's page id it is pinned on (null: not pinned, or no pages). */
  page: string | null
  /** The screen that made it first (null: made here). */
  author: string | null
  /** The screen that sent it here last (null: made here). */
  from: { id: string; name: string } | null
  t: number
}

export type NoteSendResultLike = TransferResultLike & { to: string; note: string }

export type NoteRefusalLike = 'invalid' | 'refused' | 'sender-limit' | 'limit'

export interface NoteReceivedLike {
  note: NoteLike
  from: { id: string; name: string }
  /** The edge it came through, when it did. */
  via?: { edge: 'left' | 'right' | 'top' | 'bottom'; pos: number }
  /** It was already here: its text and strokes were replaced. */
  updated: boolean
}

export interface NoteSentLike {
  note: NoteLike
  to: string
  mode: TransferMode
}

export interface NoteRefusedLike {
  from: { id: string; name: string }
  reason: NoteRefusalLike
}

/** What the components use of a `createNotes` instance. */
export interface NotesLike {
  /** The view registered with the handoff: given to the spatial controller. */
  readonly view: object
  list(): readonly NoteLike[]
  get(id: string): NoteLike | null
  create(init?: { text?: string; at?: { x: number; y: number }; page?: string | null }): NoteLike | null
  edit(id: string, patch: { text?: string }): boolean
  stroke(id: string, points: number[]): boolean
  undoStroke(id: string): boolean
  clearStrokes(id: string): boolean
  move(id: string, at: { x: number; y: number }): boolean
  pin(id: string, page?: string | null): boolean
  unpin(id: string): boolean
  close(id: string): boolean
  targets(): readonly TargetLike[]
  send(id: string, to: string | readonly string[], opts?: { mode?: TransferMode }): Promise<NoteSendResultLike[]>
  reply(id: string, opts?: { mode?: TransferMode }): Promise<NoteSendResultLike>
  aim(id: string | null): TransferMode | null
  snapshot(): unknown
  restore(data: unknown): void
  on(type: 'change', fn: (notes: readonly NoteLike[]) => void): () => void
  on(type: 'received', fn: (e: NoteReceivedLike) => void): () => void
  on(type: 'sent', fn: (e: NoteSentLike) => void): () => void
  on(type: 'refused', fn: (e: NoteRefusedLike) => void): () => void
}

/** What `createNotes({ store })` takes. */
export interface NotesStoreLike {
  load(): unknown
  save(data: unknown): void
}

/** The limits of `createNotes` that the components show or respect before asking. */
export const NOTE_LIMITS = { text: 1000, strokes: 200, points: 4000, notes: 30 } as const
