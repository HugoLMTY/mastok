<!--
  MDrag — the provider of drag and drop (gesture-os/drag, `createDrag`). It wraps the part of the page whose elements can be
  taken; mastok only draws and relays: the press machine, the refusal rule, the ghost and the scroll at the edge are
  gesture-os's. Mark the elements with `v-drag-source="payload"` and `v-drop-target="payload"` (targets may sit anywhere in the
  document, sources must be inside this component); `accept` and the events receive those payloads, not strings.

  - **Keep the nodes.** Never re-create the dragged element during a drag (stable `:key`s, the same node): `data-gos-dragging`
    lives on it. Opening a folder on `open` by toggling a class or a `v-show` is fine; `MFlipGroup` keeps the others gliding.
  - `open` fires once per hover on an accepting target for `openDelayMs` (800, `null` = never); the drag goes on.
  - A drag that ends over no target, or over a refusal, is a cancel (`reason`), never a drop. No drop = nothing to undo.
  - `useDrag()` (below the component) gives the reactive `state` and `canDrop(source, target)`, the same rule `MMoveSheet` greys with.
  - States are drawn by default (see the style block): source faded, target outlined and tinted, refusals greyed, grabbing
    cursor; short transitions, none under `prefers-reduced-motion`. Override with `[data-gos-dragging]`, `[data-gos-over]`, `[data-gos-refused]`.

  Props    accept · holdMs · openDelayMs · ghost · ghostScale · scroll · gestures · multiple · attach · priority · disabled · tag (div)
  Emits    start · over · open · drop · cancel   (an `MDragEvent`) · hold-progress (an `MDragHoldEvent`)
  Slot     default `{ state }`
  Expose   state · canDrop · cancel
-->
<template>
  <component :is="tag" ref="root" class="mdrag" :data-mdrag="state.phase">
    <slot :state="state" />
  </component>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, provide, reactive, ref, shallowRef, watch } from 'vue'
import { createDrag, type Drag, type DragInfo, type DragOverInfo, type DragTargetInfo, type DragCancelInfo } from 'gesture-os/drag'
import type { Gestures } from 'gesture-os'
import { mdragKey, type MDragState } from './context'
import { dragPayload } from './payload'
import type { MDragEvent, MDragHoldEvent } from './types'

const props = withDefaults(
  defineProps<{
    /** May `source` go on `target`? The payloads of the directives. Read at the start of a drag for every target. Default: always. */
    accept?: (source: any, target: any) => boolean
    /** A finger must stay this long on a source before it lifts (ms). Default 400 (the core's). */
    holdMs?: number
    /** Hovering an accepting target this long fires `open`; `null` never. Default 800. */
    openDelayMs?: number | null
    /** The floating copy: `'clone'` (default), a function that gives your own element, or `false`. */
    ghost?: 'clone' | ((source: HTMLElement) => HTMLElement) | false
    ghostScale?: number
    /** Scroll at the edge of a scroller: `false` turns it off. */
    scroll?: { zone?: number; speed?: number } | false
    /** The app's `Gestures` (the press machine is then shared: priorities, a virtual pointer). Default: a private one. */
    gestures?: Gestures
    /** A finger that holds a source gathers others by tapping them. A function (the payloads) says whether `candidate` may join. Default false. */
    multiple?: boolean | ((source: any, candidate: any) => boolean)
    /** Attach the root to the `Gestures` (pointer events, Escape, blur). `false` when something else already feeds it. Default true. */
    attach?: boolean
    /** Priority of the drag's handlers on the `Gestures`. Default 10. */
    priority?: number
    /** No drag starts (a drag in progress is cancelled). */
    disabled?: boolean
    tag?: string
  }>(),
  { accept: undefined, holdMs: undefined, openDelayMs: undefined, ghost: undefined, ghostScale: undefined, scroll: undefined, gestures: undefined, multiple: undefined, attach: undefined, priority: undefined, disabled: false, tag: 'div' },
)

const emit = defineEmits<{
  start: [e: MDragEvent]
  over: [e: MDragEvent]
  open: [e: MDragEvent]
  drop: [e: MDragEvent]
  cancel: [e: MDragEvent]
  'hold-progress': [e: MDragHoldEvent]
}>()

defineSlots<{ default(props: { state: MDragState }): unknown }>()

const root = ref<HTMLElement | null>(null)
const drag = shallowRef<Drag | null>(null)
const state = reactive<MDragState>({ phase: 'idle', source: null, over: null, accepted: false, pointer: null })

const payloadOr = (el: HTMLElement | null | undefined): unknown => (el ? dragPayload(el) : null)

function canDrop(source: unknown, target: unknown): boolean {
  if (!props.accept) return true
  try {
    return !!props.accept(source, target)
  } catch {
    return false
  }
}

const event = (e: DragInfo | DragOverInfo | DragTargetInfo | DragCancelInfo, extra: Partial<MDragEvent> = {}): MDragEvent => {
  const targetEl = ((e as DragTargetInfo).target ?? null) as HTMLElement | null
  return { source: e.data, sourceEl: e.source, sources: e.items ?? [e.data], sourceEls: e.sources ?? [e.source], target: payloadOr(targetEl), targetEl, x: e.x, y: e.y, pointer: e.pointer, ...extra }
}

function reset() {
  state.phase = 'idle'
  state.source = null
  state.over = null
  state.accepted = false
  state.pointer = null
}

/** `ghost` and `multiple` may be functions written inline: the core gets a stable one that calls the prop's current value. */
const ghostOption = () => {
  if (typeof props.ghost !== 'function') return props.ghost
  return (source: HTMLElement): HTMLElement => (props.ghost as (s: HTMLElement) => HTMLElement)(source)
}
const multipleOption = () => {
  if (typeof props.multiple !== 'function') return props.multiple
  return (source: HTMLElement, candidate: HTMLElement): boolean => {
    const may = props.multiple
    if (typeof may !== 'function') return !!may
    try {
      return !!may(dragPayload(source), dragPayload(candidate))
    } catch {
      return false
    }
  }
}

/** An option changed during a drag: the controller is made again once the drag has ended. */
let stale = false

function build() {
  stale = false
  const el = root.value
  if (!el || props.disabled) return
  drag.value = createDrag(el, {
    data: (src) => dragPayload(src),
    accept: (src, dst) => canDrop(dragPayload(src), dragPayload(dst)),
    ...(props.holdMs !== undefined ? { holdMs: props.holdMs } : {}),
    ...(props.openDelayMs !== undefined ? { openDelayMs: props.openDelayMs } : {}),
    ...(props.ghost !== undefined ? { ghost: ghostOption()! } : {}),
    ...(props.ghostScale !== undefined ? { ghostScale: props.ghostScale } : {}),
    ...(props.scroll !== undefined ? { scroll: props.scroll } : {}),
    ...(props.gestures ? { gestures: props.gestures } : {}),
    ...(props.multiple !== undefined ? { multiple: multipleOption()! } : {}),
    ...(props.attach !== undefined ? { attach: props.attach } : {}),
    ...(props.priority !== undefined ? { priority: props.priority } : {}),
    onHoldProgress(e) {
      emit('hold-progress', { source: payloadOr(e.source), sourceEl: e.source, progress: e.progress, phase: e.phase })
    },
    onStart(e) {
      state.phase = 'dragging'
      state.source = e.data
      state.over = null
      state.accepted = false
      state.pointer = e.pointer
      emit('start', event(e))
    },
    onOver(e) {
      state.over = e.target ? payloadOr(e.target as HTMLElement) : null
      state.accepted = !!e.target && e.accepted
      emit('over', event(e, { accepted: state.accepted }))
    },
    onOpen(e) {
      emit('open', event(e, { accepted: true }))
    },
    onDrop(e) {
      const ev = event(e, { accepted: true })
      reset()
      emit('drop', ev)
      rebuildIfStale()
    },
    onCancel(e) {
      const ev = event(e, { reason: e.reason })
      reset()
      emit('cancel', ev)
      rebuildIfStale()
    },
  })
}

function rebuild() {
  destroy()
  build()
}

// Not at once: this runs inside the controller's own callback, and it must still swallow the click that follows the release.
function rebuildIfStale() {
  if (!stale) return
  setTimeout(() => {
    if (stale && state.phase === 'idle') rebuild()
  })
}

function destroy() {
  stale = false
  drag.value?.destroy()
  drag.value = null
  reset()
}

onMounted(build)
onBeforeUnmount(destroy)

// The options are read when the controller is made: a change of their content makes a new one (never during a drag).
// An equal object or a new function written inline in a template is not a change.
watch(
  [
    () => props.holdMs,
    () => props.openDelayMs,
    () => (typeof props.ghost === 'function' ? 'own' : props.ghost),
    () => props.ghostScale,
    () => (props.scroll ? `${props.scroll.zone}/${props.scroll.speed}` : props.scroll),
    () => (typeof props.multiple === 'function' ? 'rule' : props.multiple),
    () => props.attach,
    () => props.priority,
    () => props.gestures,
  ],
  () => {
    if (state.phase === 'dragging') stale = true
    else rebuild()
  },
)
// `disabled` cancels a drag in progress at once.
watch(() => props.disabled, rebuild)

provide(mdragKey, { state, canDrop, cancel: () => drag.value?.cancel(), drag: () => drag.value })

defineExpose({ state, canDrop, cancel: () => drag.value?.cancel() })
</script>

<style>
/* ── Default states of a drag. The attributes are written by gesture-os for the length of a drag and always removed. ── */
.mdrag [data-gos-drag] {
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
  transition: opacity var(--mdrag-ms, 150ms) var(--mdrag-ease, ease);
}
/* The source stays where it is, faded: the copy is the ghost. */
[data-gos-dragging] {
  opacity: 0.35;
}
[data-gos-drop] {
  transition:
    background-color var(--mdrag-ms, 150ms) var(--mdrag-ease, ease),
    outline-color var(--mdrag-ms, 150ms) var(--mdrag-ease, ease),
    opacity var(--mdrag-ms, 150ms) var(--mdrag-ease, ease),
    filter var(--mdrag-ms, 150ms) var(--mdrag-ease, ease),
    transform var(--mdrag-ms, 150ms) var(--mdrag-ease, ease);
}
/* A valid drop: outline (not colour alone), accent ground, a hair larger. */
[data-gos-drop][data-gos-over]:not([data-gos-refused]) {
  outline: 2px solid var(--primary, #3b82f6);
  outline-offset: -2px;
  background-color: color-mix(in srgb, var(--primary, #3b82f6) 14%, transparent);
  transform: scale(1.02);
}
/* The ones that will not do: greyed and desaturated for the length of the drag. */
[data-gos-drag-active] [data-gos-drop][data-gos-refused] {
  opacity: 0.45;
  filter: grayscale(1) saturate(0.4);
}
[data-gos-drag-active] [data-gos-drop][data-gos-refused][data-gos-over] {
  cursor: not-allowed !important;
}
html[data-gos-drag-active],
html[data-gos-drag-active] * {
  cursor: grabbing;
  -webkit-user-select: none;
  user-select: none;
}
html[data-gos-drag-active] [data-gos-drop][data-gos-refused][data-gos-over],
html[data-gos-drag-active] [data-gos-drop][data-gos-refused][data-gos-over] * {
  cursor: not-allowed;
}
[data-gos-ghost] {
  border-radius: var(--radius, 8px);
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.28);
}
@media (prefers-reduced-motion: reduce) {
  .mdrag [data-gos-drag],
  [data-gos-drop] {
    transition: none;
  }
  [data-gos-drop][data-gos-over]:not([data-gos-refused]) {
    transform: none;
  }
}
</style>
