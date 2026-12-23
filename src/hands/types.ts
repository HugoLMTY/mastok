import type { HandFrame, HandHandler, HandHandlerOptions, HandRole, HandSource, SourceStatus } from 'gesture-os/hands'

/** What the components read of a `gesture-os/hands` instance (any object with these members works, a fake included). */
export interface HandsLike {
  on(trigger: string, handler: HandHandler, opts?: HandHandlerOptions): () => void
  pose(role: HandRole): {
    pose: string
    score: number
    since: number
    handedness: 'left' | 'right' | null
    x: number
    y: number
    size: number
    pinch: number
    depth: number | null
  } | null
  poses(): { hand: ReturnType<HandsLike['pose']>; offhand: ReturnType<HandsLike['pose']> }
  wall(role: HandRole): {
    engaged: boolean
    x: number
    y: number
    pose: string
    /** `fists`: two fists held (gesture-os 0.9.0-rc.15). */
    hold: { kind: 'thumbsUp' | 'victory' | 'fists'; progress: number } | null
    drag: { by: 'fist' | 'pinch'; axis: 'x' | 'y' | null; offset: number } | null
    pinched: boolean
    pinchHold: number
    /** 0..1 while a fist that grabbed stays still, towards its `grabHold` (gesture-os 0.9.0-rc.15; absent before). */
    grabHold?: number
  } | null
  readonly finder: { active: boolean; x: number; y: number; two: boolean }
  /** `nearest` (gesture-os 0.5.0): the hand nearest the previous main hand; the chip's selector then shows no choice checked. */
  dominant: 'auto' | 'left' | 'right' | 'nearest'
}

/** What the components read of a source (`HandSource`, or a fake with `status`, `error`, `onFrame`, `onStatus`). */
export type SourceLike = Pick<HandSource, 'status' | 'error' | 'onStatus'> & Partial<Pick<HandSource, 'kind' | 'start' | 'stop' | 'onFrame'>>

/**
 * The pointer the viewfinder drives (`createVirtualPointer` or `createAirPointer`): `MHandsAim` listens to its `down` for
 * the click feedback. The optional members are those of an air pointer: with `on`, the viewfinder reads the rest by itself.
 */
export interface PointerLike {
  down(opts?: { mods?: { shift?: boolean } }): void
  /** Something holds the press. */
  readonly isDown?: boolean
  /** What can be pressed under the cursor, or `null`. */
  readonly control?: Element | null
  /** Subscribes, and returns the unsubscribe. */
  on?(type: 'over', fn: (now: { el: Element | null; control: Element | null }) => void): () => void
  on?(type: 'down' | 'up' | 'cancel', fn: () => void): () => void
}

export type { HandFrame, SourceStatus }

/** A short message the app wants shown by the HUD (the action a gesture just did). `at` changes at each message. */
export interface HandsNotice {
  text: string
  /** Name of one of the inline icons (`lightbulb`, `play`, `pause`, `hand`…). */
  icon?: string
  at: number
}

/** A gesture whose drawing `MHandsHud`'s `holdsOff` can switch off one by one (`fists`: the ring of two fists held). `palm` is accepted and hides nothing (the HUD has no palm hold). */
export type HoldsOffGesture = 'fist' | 'pinch' | 'press' | 'thumbsUp' | 'victory' | 'fists' | 'palm'
