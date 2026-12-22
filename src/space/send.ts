import { getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import {
  connectSpaceHandoff,
  layoutOf,
  spaceWindowView,
  type Space,
  type SpaceHandoffOptions,
  type SpaceWindowContent,
  type SpaceWindowViewLike,
  type SpaceWindowViewOptions,
} from 'gesture-os/space'
import type { ViaLike } from '../handoff/spatial-types'
import type { HandoffLike, TargetLike, TransferEventLike, TransferMode, TransferResultLike } from '../handoff/types'

/** What `useSpaceSend` needs of a `gesture-os/handoff` instance (any object with these members, a fake included). */
export interface SpaceSendHandoffLike extends HandoffLike {
  register(key: object, view: any): () => void
}
/** What `connectSpaceHandoff` needs of a `HandoffSpatial`. */
export type SpaceSendSpatialLike = Parameters<typeof connectSpaceHandoff>[1]

export interface UseSpaceSendOptions {
  /**
   * Where a window received opens (the top left corner, a point of the view). `ctx` is gesture-os's context plus `via` (my edge it came
   * through, 0..1 along it) when it came through one. Default: against that edge, inside the margin; without `via` the page chooses.
   */
  at?: SpaceWindowViewOptions['at']
  /** Refuses a window received: the source keeps it. */
  accept?: SpaceWindowViewOptions['accept']
  /** A point of the page's view → the point `spatial` expects (`connectSpaceHandoff`'s `toSpatial`). */
  toSpatial?: SpaceHandoffOptions['toSpatial']
}

export interface UseSpaceSend {
  /** The handoff view that is registered, null while nothing is wired. */
  view: ShallowRef<SpaceWindowViewLike | null>
  /** The screens a window can be sent to now. */
  targets: ShallowRef<readonly TargetLike[]>
  /** Sends the window `id` to the screen `target`. Resolves with the handoff's result, never rejects for a refusal. */
  sendTo: (id: string, target: string, opts?: { mode?: TransferMode }) => Promise<TransferResultLike>
  /** The id of the window being sent (from here or by a drag to an edge), else null. */
  sending: ShallowRef<string | null>
}

const WINDOW_KIND = 'space:window'
const FALLBACK = { width: 320, height: 240 }

/** The top left corner of a window that came through `via`: against that edge inside the margin, centred on `via.pos` along it, its size taken into account. */
function againstEdge(space: Space, content: SpaceWindowContent, via: ViaLike): { x: number; y: number } {
  const { width: W, height: H } = space.view
  const m = space.profile.margin
  const i = space.insets
  const size = content.size ?? space.apps?.get(content.app)?.sizes?.initial ?? FALLBACK
  const min = { x: i.left + m, y: i.top + m }
  const max = { x: Math.max(min.x, W - i.right - m - size.width), y: Math.max(min.y, H - i.bottom - m - size.height) }
  const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
  const along = { x: clamp(via.pos * W - size.width / 2, min.x, max.x), y: clamp(via.pos * H - size.height / 2, min.y, max.y) }
  if (via.edge === 'left') return { x: min.x, y: along.y }
  if (via.edge === 'right') return { x: max.x, y: along.y }
  if (via.edge === 'top') return { x: along.x, y: min.y }
  return { x: along.x, y: max.y }
}

const failed = (reason: 'no-view' | 'busy'): TransferResultLike => ({ ok: false, id: null, reason })

/**
 * Sends the windows of a free page to other screens (`spaceWindowView` + `connectSpaceHandoff` of `gesture-os/space`): the view is
 * registered with the handoff, so windows are received too, and a window dragged to the edge of the screen goes to the neighbour.
 * `space`, `handoff` (`createHandoff`) and `spatial` (`createHandoffSpatial`, whose `size` is the box of the page) may be refs, getters or
 * plain values. Nothing is wired while one is missing; it is undone with the scope and made again when one of them changes.
 *
 * ```ts
 * const { targets, sendTo, sending } = useSpaceSend(space, handoff, spatial)
 * ```
 */
export function useSpaceSend(
  space: MaybeRefOrGetter<Space | null | undefined>,
  handoff: MaybeRefOrGetter<SpaceSendHandoffLike | null | undefined>,
  spatial: MaybeRefOrGetter<SpaceSendSpatialLike | null | undefined>,
  options: UseSpaceSendOptions = {},
): UseSpaceSend {
  const view = shallowRef<SpaceWindowViewLike | null>(null)
  const targets = shallowRef<readonly TargetLike[]>([])
  const sending = shallowRef<string | null>(null)
  /** The window the view was last told to send (`aim`), by a drag or by `sendTo`. */
  let aimed: string | null = null
  let wired: { space: Space; handoff: SpaceSendHandoffLike; view: SpaceWindowViewLike } | null = null

  const stop = watch(
    () => [toValue(space), toValue(handoff), toValue(spatial)] as const,
    ([s, h, sp], _old, onCleanup) => {
      if (!s || !h || !sp) return
      // The edge a window comes through: gesture-os's `hydrate` context does not carry it, the target's `receiving` event does, just before.
      let via: ViaLike | null = null
      const inner = spaceWindowView(s, {
        at(content, ctx) {
          const through = (ctx as { via?: ViaLike } | null)?.via ?? via
          if (options.at) return options.at(content, through ? { ...(ctx as object), via: through } : ctx)
          return through ? againstEdge(s, content, through) : undefined
        },
        ...(options.accept ? { accept: options.accept } : {}),
      })
      const v: SpaceWindowViewLike = {
        ...inner,
        aim(id) {
          aimed = id
          inner.aim(id)
        },
      }
      let transfer: string | null = null
      const offs = [
        h.on('transfer', (e: TransferEventLike) => {
          if (e.kind !== WINDOW_KIND) return
          if (e.role === 'target') {
            if (e.phase === 'receiving') via = (e as { via?: ViaLike }).via ?? null
            return
          }
          if (e.phase === 'offering') {
            if (aimed === null) return
            transfer = e.id
            sending.value = aimed
          } else if (e.id === transfer) {
            transfer = null
            sending.value = null
          }
        }),
        h.on('targets', (list) => { targets.value = list.filter(takesWindows) }),
      ]
      offs.push(h.register(v, v))
      offs.push(connectSpaceHandoff(s, sp, { view: v, ...(options.toSpatial ? { toSpatial: options.toSpatial } : {}) }))
      targets.value = h.targets().filter(takesWindows)
      wired = { space: s, handoff: h, view: v }
      view.value = v
      onCleanup(() => {
        offs.reverse().forEach((off) => off())
        wired = null
        aimed = null
        view.value = null
        targets.value = []
        sending.value = null
      })
    },
    { immediate: true, flush: 'sync' },
  )
  if (getCurrentScope()) onScopeDispose(stop)

  async function sendTo(id: string, target: string, opts: { mode?: TransferMode } = {}): Promise<TransferResultLike> {
    const w = wired
    // `aim` on a window that is gone would let the view fall back on another one.
    if (!w || !layoutOf(w.space.page, w.space.profile.id).some((e) => e.id === id && e.kind === 'window')) return failed('no-view')
    if (sending.value !== null) return failed('busy')
    w.view.aim(id)
    try {
      return await w.handoff.send(target, opts.mode ? { view: w.view, mode: opts.mode } : { view: w.view })
    } finally {
      if (aimed === id) w.view.aim(null)
    }
  }

  return { view, targets, sendTo, sending }
}

/** A target that would take a window (one that does not say its kinds is left in). */
const takesWindows = (t: TargetLike): boolean => t.kinds === undefined || t.kinds.includes(WINDOW_KIND)
