/*
 * The shapes `mastok/presence` reads of `gesture-os/presence`. Declared here, not imported: the package accepts gesture-os
 * `>=0.5.3 <1`, and `gesture-os/presence` does not exist before the release that brings it. Any object with these members
 * works, a fake included.
 */

export type PresenceRole = 'full' | 'comment' | 'observer'

/**
 * A pointer on the shared view. `x`, `y` are in the app's unit, usually 0..1 of the view; `z`, when there is one (a finite
 * number), makes it a point in space whose frame `space` names.
 */
export interface CursorLike {
  x: number
  y: number
  z?: number
  down?: boolean
  space?: string
}

export interface ParticipantLike {
  id: string
  /** What the screen says about itself: it can be anything. */
  name: string
  /** The account's display name as the app's server vouches for it (never taken from a screen). See `participantLabel`. */
  user?: string
  /** Any CSS colour (hex, `rgb()`, `hsl()`). */
  color: string
  role: PresenceRole
  owner: boolean
  self: boolean
  cursor: CursorLike | null
  /** The id of the participant this one follows. */
  following: string | null
  /** `own`: same account; `bridge`: another account; `self`: me. */
  kind: 'own' | 'bridge' | 'self' | (string & {})
  meta?: Record<string, unknown>
}

export interface CursorEventLike {
  id: string
  cursor: CursorLike | null
}

/** What the components read of a `gesture-os/presence` instance. */
export interface PresenceLike {
  readonly self: ParticipantLike
  participants(): readonly ParticipantLike[]
  get(id: string): ParticipantLike | undefined
  cursor(c: CursorLike | null): void
  follow(id: string | null): boolean
  setRole(id: string, role: PresenceRole): boolean
  on(type: 'participants', fn: (list: readonly ParticipantLike[]) => void): () => void
  on(type: 'cursor', fn: (e: CursorEventLike) => void): () => void
  on(type: 'follow', fn: (e: { id: string | null }) => void): () => void
  on(type: 'role', fn: (e: { role: PresenceRole }) => void): () => void
  /** About who is let into a session; optional so older and newer objects fit. Nothing in Mastok calls it. */
  refresh?(): void
}

/** The box a cursor is placed in, in CSS px. */
export interface CursorBox {
  width: number
  height: number
}
/**
 * Where a cursor or a ping goes on screen. `dim: true` keeps it at that place but fades it (the point it aims at is hidden
 * behind something, for instance); null hides it.
 */
export interface CursorSpot {
  x: number
  y: number
  dim?: boolean
}
export type CursorMap = (cursor: CursorLike, box: CursorBox) => CursorSpot | null

/**
 * One person's cursor message. `id` is the participant's id; `typing` is true while it is being typed (shown live), false once
 * it was sent (it goes by itself after a few seconds); `at` is its time in ms.
 */
export interface ChatMessageLike {
  id: string
  text: string
  typing: boolean
  at: number
}

/** What the chat components read of a `gesture-os/presence` cursor chat (`createCursorChat({ presence })`). */
export interface CursorChatLike {
  /** My text while I type it, sent live; '' clears it. False when my role may not chat. */
  type(text: string): boolean
  /** Sends what I typed; false when there is nothing to send or I may not. */
  send(text?: string): boolean
  /** My message goes at once. */
  clear(): void
  mine(): ChatMessageLike | null
  /** Everyone's messages, mine included; a new Map at each change. */
  messages(): ReadonlyMap<string, ChatMessageLike>
  get(id: string): ChatMessageLike | undefined
  /** The longest message, in characters. */
  readonly maxLength: number
  /** A message appeared, changed or went (`null`). */
  on(type: 'message', fn: (e: { id: string; message: ChatMessageLike | null }) => void): () => void
}

/** A point of the shared view, as a cursor gives it: `x`, `y` in the app's unit; `z` when it is a point in space; `space` names the frame. */
export interface PingPointLike {
  x: number
  y: number
  z?: number
  space?: string
}

/** One ping. `id` is unique; `from` is the participant who made it; `time` is when it appeared and `until` when it goes, in ms of the library's clock (`Date.now` by default). */
export interface PingLike {
  id: string
  from: string
  at: PingPointLike
  time: number
  until: number
}

/** What the ping components read of a `gesture-os/presence` pings object (`createPings({ presence })`). */
export interface PingsLike {
  /** Makes a ping at `at`, else at my current cursor; null when there is no point, my role may not ping, or it is too soon after the last one. */
  ping(at?: PingPointLike): PingLike | null
  /** Every live ping, mine included, oldest first; a new array at each change. */
  list(): readonly PingLike[]
  /** A ping appeared or changed. */
  on(type: 'ping', fn: (e: { ping: PingLike }) => void): () => void
  /** A ping went (its time ran out, its author removed it or left). */
  on(type: 'gone', fn: (e: { ping: PingLike }) => void): () => void
}

/** Where a screen is: the page shown, the application in front, and the canvases of the app it shows (`Place` of gesture-os). */
export interface PlaceLike {
  page: string | null
  app: string | null
  canvases: readonly string[]
  /** The declared canvas this screen is on, when it says so. */
  at?: string | null
}

/**
 * What the page, app and nav components read of a gesture-os `Places` (`createPlaces({ presence, pages, apps })`): who is
 * where, and the space of each surface (`page:<id>`, `app:<id>`, `canvas:<id>`). Any object with these members works.
 */
export interface PlacesLike {
  /** Mine. */
  place(): PlaceLike
  /** A participant's, null while unknown. */
  placeOf(id: string): PlaceLike | null
  /** Do we show at least one same surface. */
  together(id: string): boolean
  /** The participants that show a surface I show, me first. */
  here(): readonly ParticipantLike[]
  /** The main surface of a place (mine by default): `app:<id>`, else `page:<id>`, else `canvas:<id>`, else ''. */
  space(place?: PlaceLike): string
  /** A place changed (mine or somebody's). */
  on(type: 'place', fn: (e: { id: string; place: PlaceLike }) => void): () => void
  /** The participants who share a surface with me changed. */
  on(type: 'here', fn: (list: readonly ParticipantLike[]) => void): () => void
}

/** What `MPresence` and `MPresenceAvatars` read of a gesture-os `PlaceCanvas` (`places.canvas(id)`). */
export interface PlaceCanvasLike {
  readonly id: string
  /** The space of its cursors: `canvas:<id>`. */
  readonly space: string
  /** Does this screen show it. */
  readonly shown: boolean
  /** Who shows it, me first when I do. */
  here(): readonly ParticipantLike[]
  on(type: 'here', fn: (list: readonly ParticipantLike[]) => void): () => void
  on(type: 'shown', fn: (e: { shown: boolean }) => void): () => void
}
