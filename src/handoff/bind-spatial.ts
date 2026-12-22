import { onScopeDispose, getCurrentScope, toValue, type MaybeRefOrGetter } from 'vue'
import type { HandoffDrag, Point } from './drag'
import type { HandoffSpatialLike } from './spatial-types'
import type { LayoutDragEventLike, LayoutLike } from './types'

/**
 * Feeds the spatial controller (a view dragged to a screen edge) with the same `<item>:drag` stream of a layout handle as
 * `bindLayoutDrag` feeds the band of chips. Coordinates: the layout speaks client px, the controller host-relative ones,
 * so every point is converted with the host's box (`hostRef`: an element, a ref or a getter).
 *
 * One rule, when a `drag` (the controller of the chips band) is given: ONE subscription drives both. The chips band opens
 * with the drag, as it does for `bindLayoutDrag` (it stays the base mechanism). On release, a pointer **over a chip wins**:
 * a target chip sends (`drag.end`), a mode chip (`MHandoffActions`) chooses its mode and the band stays open; either way
 * the spatial drag is cancelled. Anywhere else the band closes without sending and the spatial controller decides
 * (`spatial.end`: sent when released on, or thrown towards, an edge with a screen behind it).
 *
 * Where the bar itself takes the drop (a chip, a mode chip, a surface the controller knows: the pill of `MHandoffBar`, a
 * handle), no screen edge is aimed at, even one the bar is docked against: the spatial controller is given those
 * positions with `aim: false`, and a release on such a surface off the chips sends nothing.
 *
 * The mode: with a `drag`, the spatial controller is given **the controller's mode** (`drag.mode`: the one chosen with the
 * mode chips or the band's switch, `copy` while Alt is held), so a view dropped on an edge is copied or moved exactly as
 * one dropped on a chip would be. Without `drag`, Alt alone decides. The mode at the release wins (Alt pressed only then
 * makes a copy). A cancelled stream, Escape or a lost focus cancels both. Without `drag`, only the spatial controller is
 * fed. Use this INSTEAD of `bindLayoutDrag` for the same item, not next to it. Returns the unsubscribe.
 */
export function bindLayoutSpatial(
  layout: LayoutLike,
  itemId: string,
  spatial: HandoffSpatialLike,
  hostRef: MaybeRefOrGetter<HTMLElement | null | undefined>,
  drag?: HandoffDrag | null,
): () => void {
  let stream: string | number | undefined | null = null   // the id of the stream being followed (null: none)
  let spatialOn = false                                   // spatial.start accepted this stream
  let sentMode: 'copy' | 'move' = 'move'                  // the mode the spatial controller was last given
  let last: Point | null = null
  const toHost = (p: Point): Point => {
    const r = toValue(hostRef)?.getBoundingClientRect()
    return r ? { x: p.x - r.left, y: p.y - r.top } : { x: p.x, y: p.y }
  }
  // read AFTER the controller was fed the same event: its mode is the chosen one, or `copy` while Alt is held
  const mode = (e: LayoutDragEventLike): 'copy' | 'move' => (drag ? drag.mode : e.mods?.alt ? 'copy' : 'move')
  // read AFTER the controller was fed the same event too: the pointer is over something of the bar's
  const owned = () => !!drag && (drag.over !== null || drag.overAction !== null || drag.onSurface)
  const feed = (m: 'copy' | 'move'): { mode: 'copy' | 'move'; aim?: false } => (owned() ? { mode: m, aim: false } : { mode: m })

  const cancelAll = () => {
    const was = stream !== null
    stream = null
    if (spatialOn) spatial.cancel()
    spatialOn = false
    if (was) drag?.cancel()
    unwatch()
  }
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') cancelAll() }
  const onBlur = () => cancelAll()
  function unwatch() {
    if (typeof window === 'undefined') return
    window.removeEventListener('keydown', onKey)
    window.removeEventListener('blur', onBlur)
  }
  const watch = () => {
    if (typeof window === 'undefined') return
    window.addEventListener('keydown', onKey)
    window.addEventListener('blur', onBlur)
  }

  const off = layout.on(`${itemId}:drag`, (e: LayoutDragEventLike) => {
    const phase = e.phase
    if (phase === 'start') {
      if (!e.at) return false
      stream = e.id
      last = { x: e.at.x, y: e.at.y }
      drag?.start(e.at, e.mods)
      sentMode = mode(e)
      spatialOn = spatial.start(toHost(e.at), feed(sentMode))
      if (!spatialOn && !drag) { stream = null; return false }
      watch()
      return true
    }
    if (stream === null || e.id !== stream) return true
    if (phase === 'move') {
      if (!e.at) return true
      last = { x: e.at.x, y: e.at.y }
      drag?.move(e.at, e.mods)                              // first: the edges read `drag.over` when the aim arrives
      if (spatialOn) { sentMode = mode(e); spatial.move(toHost(e.at), feed(sentMode)) }
    } else if (phase === 'end') {
      stream = null
      unwatch()
      if (e.cancelled) {
        if (spatialOn) spatial.cancel()
        spatialOn = false
        drag?.cancel()
        return true
      }
      const at = e.at ?? last ?? undefined
      // a chip under the pointer wins: a target chip sends, a mode chip chooses its mode (the band stays open)
      const onChip = drag && at ? drag.hitTest(at) !== null || drag.hitAction(at) !== null : false
      if (onChip) {
        if (spatialOn) spatial.cancel()
        spatialOn = false
        void drag!.end(at, e.mods)
        return true
      }
      // on the bar but off its chips (a gap, its handle): the person gave up, nothing goes to the edge behind the bar
      if (drag && at && drag.hitSurface(at)) {
        if (spatialOn) spatial.cancel()
        spatialOn = false
        void drag.end(at, e.mods)
        return true
      }
      if (drag) void drag.end(at, e.mods)                 // closes the band: no chip under the pointer, nothing is sent
      if (spatialOn) {
        spatialOn = false
        // the mode at the release wins (`end` takes none): when it is another mode than the last move carried (Alt at the
        // release, or a mode chosen meanwhile), one more move carries it. Only then: a move at the same point would
        // flatten the velocity of a throw.
        if ((drag || e.mods) && at && mode(e) !== sentMode) spatial.move(toHost(at), { mode: mode(e) })
        spatial.end(at ? toHost(at) : undefined).catch(() => {})
      }
    }
    return true
  })
  const dispose = () => { off(); cancelAll() }
  if (getCurrentScope()) onScopeDispose(dispose)
  return dispose
}
