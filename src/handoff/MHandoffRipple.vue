<!--
  MHandoffRipple — the wave over a view host when a view passes an edge: a ring of light that leaves the point of passage and
  crosses the host, and, where it is cheap enough, a liquid distortion of the content behind it (`distort`).
  It plays on the source when its view leaves (`drop` with a sent result: from the aimed edge and position), and on the
  target when a view arrives (`received`: from `via`, or from the centre when there is none, e.g. a chip send). About 900 ms.
  A note (kind `note`, `mastok/notes`) has its own way in and out: no wave for it (on the source, this needs `handoff`).

  Put it in a positioned container, above the view; it draws in an absolutely positioned layer that clips and ignores the pointer.

  Props   spatial (source)  handoff (target)  distort ('auto' | 'on' | 'off', default 'auto': off under reduced motion,
          and on low-power hints — 4 cores or fewer, a coarse pointer, a data saver; 'on' ignores those hints but never
          reduced motion)  color  duration (ms, 900)  content (the element to distort: the view, never this layer)
          reduced (force the reduced version: a soft wash, no travel, no distortion)
  Expose  play({ edge, pos, ... }) for a ripple on demand
-->
<template>
  <div ref="layer" class="mh-ripple-layer" aria-hidden="true" v-bind="NOAIR" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useReducedMotion, watchSpatialDrag, type DistortMode } from './motion'
import { rippleFrom, type RippleHandle, type RippleOptions } from './ripple'
import type { HandoffSpatialLike, ReceivedEventLike } from './spatial-types'
import { NOAIR } from './use'
import type { HandoffLike } from './types'

const props = withDefaults(
  defineProps<{
    spatial?: HandoffSpatialLike | null
    handoff?: HandoffLike | null
    distort?: DistortMode
    color?: string
    duration?: number
    content?: HTMLElement | null
    reduced?: boolean
  }>(),
  { distort: 'auto', duration: 900, reduced: undefined },
)

const layer = ref<HTMLElement | null>(null)
const reduced = useReducedMotion(() => props.reduced)
const running = new Set<RippleHandle>()

function play(opts: RippleOptions = {}): RippleHandle | null {
  const el = layer.value
  if (!el) return null
  const handle = rippleFrom(el, {
    color: props.color,
    duration: props.duration,
    distort: props.distort,
    reduced: reduced.value,
    content: props.content ?? null,
    ...opts,
  })
  running.add(handle)
  void handle.finished.then(() => running.delete(handle))
  return handle
}
defineExpose({ play })

/** The transfers of notes this screen sent: a `drop` does not say what it carried. `sent` comes just before it. */
const notes = new Set<string>()
watch(
  () => props.spatial,
  (s, _o, onCleanup) => {
    if (!s) return
    const off = watchSpatialDrag(s, {
      end(e) {
        const result = e.drop?.result
        if (result?.ok && notes.delete(result.id)) return
        if (e.kind === 'sent') play({ edge: e.aim?.edge ?? null, pos: e.aim?.pos ?? 0.5 })
      },
    })
    onCleanup(off)
  },
  { immediate: true },
)
watch(
  () => props.handoff,
  (h, _o, onCleanup) => {
    if (!h) return
    onCleanup(h.on('sent', (e) => {
      if (e.kind !== 'note') return
      notes.add(e.id)
      // a note sent from its menu has no drop: only the last ones are of any use
      if (notes.size > 8) notes.delete(notes.values().next().value!)
    }))
    onCleanup(h.on('received', (e) => {
      if (e.kind === 'note') return
      const via = (e as ReceivedEventLike).via
      play(via ? { edge: via.edge, pos: via.pos } : { edge: null })
    }))
  },
  { immediate: true },
)
onBeforeUnmount(() => { for (const r of [...running]) r.cancel() })
</script>

<style>
.mh-ripple-layer {
  position: absolute;
  inset: 0;
  z-index: var(--mh-z, 40);
  overflow: hidden;
  pointer-events: none;
}
</style>
