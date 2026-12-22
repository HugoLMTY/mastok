/*
 * The shapes the bridge and placement pieces read of `gesture-os` (the relay's `bridge` and `handoff.spatial`). Declared
 * here, not imported: the package accepts gesture-os `>=0.5.3 <1`, and these exist only in later releases. Any object with
 * these members works, a fake included.
 */

/** Why a bridge call failed. */
export type BridgeReason = 'unknown' | 'rate' | 'closed' | 'own' | 'already' | 'busy' | 'limit' | 'offline' | 'invalid'

export type BridgeCallResult = { ok: true; id: string } | { ok: false; reason: BridgeReason }
export type BridgeOfferResult = { ok: true; code: string; expires: number } | { ok: false; reason: BridgeReason }

/** A screen of another account that wants to be linked to this one, waiting for my answer. */
export interface BridgeRequestLike {
  id: string
  from: {
    name: string
    /** The display name of the account's holder, when the relay vouches for it (absent by default). */
    user?: string
    meta?: Record<string, unknown>
  }
  /** ms epoch. */
  t: number
}
/** A bridged screen. */
export interface BridgePeerLike {
  id: string
  name: string
  /** The display name of the account's holder, when the relay vouches for it (absent by default). */
  user?: string
  kind?: 'bridge' | (string & {})
  meta?: Record<string, unknown>
}
export type BridgeClosedReason = 'closed' | 'left' | 'idle'
/** A screen that turned on "visible nearby". `handle` is opaque. */
export interface BridgeNearbyLike {
  handle: string
  name: string
}

/** What the bridge pieces read of `relayTransport(...).bridge`. */
export interface BridgeLike {
  offer(): Promise<BridgeOfferResult>
  join(code: string): Promise<BridgeCallResult>
  nearby(): Promise<BridgeNearbyLike[]>
  ask(handle: string): Promise<BridgeCallResult>
  accept(id: string): Promise<boolean>
  decline(id: string): Promise<boolean>
  close(peerId: string): Promise<boolean>
  setNearby(on: boolean): void
  /**
   * Whether the relay can do "nearby" (the server may have it switched off). Optional: an older object has no such
   * member and counts as able. The `nearby` event tells when the answer changes.
   */
  canNearby?(): boolean
  requests(): BridgeRequestLike[]
  open(): BridgePeerLike[]
  /**
   * One signature on purpose. The library's `on` is generic over the event name; against several signatures here
   * TypeScript compares it with that name erased, so its callback takes every event at once and no single-event
   * signature accepts it (the real bridge would not fit). `useBridge` narrows by name (`BridgeEventsLike`).
   * An object whose `on` knows fewer event names than `BridgeEventsLike` (no `nearby`) still fits (a method's parameters
   * are compared both ways), and `useBridge` expects it to ignore or reject an event it does not know.
   */
  on(type: keyof BridgeEventsLike, fn: (e: BridgeEventsLike[keyof BridgeEventsLike]) => void): () => void
}
/** What each event of the bridge carries, by name. */
export interface BridgeEventsLike {
  request: { id: string; from: { name: string; user?: string }; t: number }
  opened: { peer: { id: string; name: string; user?: string } }
  closed: { peer: { id: string; name: string; user?: string }; reason: BridgeClosedReason }
  declined: { id: string }
  expired: { id: string }
  /** "Nearby" became (un)available on the relay. Optional in practice: an object that never fires it still works. */
  nearby: { available: boolean }
}

// ---- placement

/** A screen placed on the plan, in approximate millimetres, origin top left, y down. */
export interface PlacedScreenLike {
  x: number
  y: number
  width: number
  height: number
}
export interface ArrangementLike {
  v: 1
  t: number
  screens: Record<string, PlacedScreenLike>
}
/** A device the person knows: placed or not, online or not. */
export interface SpatialScreenLike {
  device: string
  /** The online peer id, null when the device is offline. */
  peer: string | null
  name: string
  placed: PlacedScreenLike | null
  self: boolean
  /** Optional: `phone` | `tablet` | `desktop` | `tv` picks the icon (also read from `meta.form`). */
  form?: string
  meta?: Record<string, unknown>
}
/** What `MHandoffPlacement` reads of `handoff.spatial`. */
export interface SpatialLike {
  arrangement(): ArrangementLike
  place(rect: PlacedScreenLike, device?: string): void
  unplace(device?: string): void
  screens(): SpatialScreenLike[]
  on(type: 'arrangement', fn: (a: ArrangementLike) => void): () => void
  on(type: 'screens', fn: (list: SpatialScreenLike[]) => void): () => void
}
/** The library's pure `snap` (`gesture-os/handoff`). */
export type SnapFn = (a: ArrangementLike, device: string, rect: PlacedScreenLike, opts?: { within?: number }) => PlacedScreenLike
