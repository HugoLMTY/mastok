<!--
  MAppStage — the scene of gesture-os/apps: one host `div` per run of the role (`front` by default) that is not `suspended`, all
  stacked and filling the scene. Mastok only draws; the list, the front run and the states belong to the `Apps` controller (`apps`
  prop, else the one `provideApps` gave).
  - **Two ways to draw an application.** A definition with a `mount` gets its host: `apps.attach(run, el)` once the host is in the
    page, `apps.attach(run, null)` when it goes, and the core calls `mount(el, ctx)`. A definition with no `mount` is drawn by the
    renderer: the host provides the run (`provideAppRun`, so `useAppRun` finds it) and renders the `app` slot `{ run, app, active }`;
    with no slot, the `component` of a `vueApp` with `active` and its `props(run)`. The host also binds a placeholder instance, so a
    run whose component never calls `useAppRun` still leaves `starting`.
  - **A run that is not `active`** is `inert`, fades out with a slight step back (`--ma-ms`, 300 ms) and then goes `visibility: hidden`,
    so it takes no pointer, no focus and no reading. A host that has just been made is drawn faded out for a frame, so its arrival is
    a fade in too. Reduced motion: no movement, a plain fade.
  - **The hosts never move in the DOM.** The core lists the runs the most recent first, a switch would reorder them, and moving a
    canvas or an iframe reloads it: the stage keeps the order in which it first saw each run (the front one is raised by `z-index`).
  - **An application opens from its icon.** When a run becomes `active` (opened, or brought back) and the icon of its application
    (`MAppIcon`: `[data-ma-icon="<id>"]`, its tile) is visible, the scene starts from the tile's rectangle and grows to the stage
    (about 450 ms); when the run leaves the front it shrinks back to the icon (about 380 ms), one curve (`--ease-in-out`) both ways,
    the icon's rectangle read again at each frame (its page may slide). Only `transform`, `clip-path` and `opacity` move: the
    application is neither mounted again nor resized. No visible icon: the plain fade above. Reduced motion: the 200 ms fade.
    A run opened while it was shrinking continues from where it was; another run's shrink is never cut. Only for `role="front"`.
    Props `zoom` (default true; false turns it off) and `zoom-origin` (an element, a `{ left, top, width, height }` rectangle in the
    viewport, or a function of the run giving one or null): another start than the icon. The zoom is exposed as `data-ma-zoom="open|close"`
    on the host while it plays.
  - **The scene observes its own size** and calls `apps.resize()`, so each application learns the box of its host (`ctx.box()`), never
    the window's.
-->
<template>
  <div ref="root" class="ma-stage" :style="ms === undefined ? undefined : { '--ma-ms': `${ms}ms` }">
    <MAppHost
      v-for="run in shown"
      :key="run.run"
      :apps="apps"
      :run="run"
      :app="appOf(run)"
      :draw="draw"
      :settled="settled.has(run.run)"
      @vue:mounted="settle(run.run)"
    />
    <div
      v-for="run in layers"
      :key="run.run"
      class="ma-layer"
      :class="{ 'ma-layer--active': run.state === 'active', 'ma-layer--pre': !settled.has(run.run) }"
      :inert="run.state !== 'active'"
      v-bind="{ 'data-ma-layer': run.run }"
    >
      <MPlaceLayer
        :presence="presence!"
        :space="spaceOf(run)"
        :cursors="drawCursors"
        :active="run.state === 'active'"
        :hide-after="hideAfter"
        :chat="chat"
        :pings="pings"
        @ping-pick="(p) => emit('ping-pick', p)"
      >
        <template v-if="$slots.cursors" #cursors="{ space }"><slot name="cursors" :run="run" :app="appOf(run)" :space="space" /></template>
      </MPlaceLayer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch, watchPostEffect, type VNodeChild } from 'vue'
import type { AppDefinition, AppRole, AppRun, Apps } from 'gesture-os/apps'
import MPlaceLayer from '../presence/MPlaceLayer.vue'
import { placeSpace, usePlacePointer } from '../presence/place'
import { CLOSE_MS, OPEN_MS, findIcon, parseEase, radiusOf, startZoom, clearZoom, type ZoomOrigin, type ZoomRun } from './zoom'
import type { CursorChatLike, PingLike, PingsLike, PlacesLike, PresenceLike } from '../presence/types'
import { MAppHost, drawComponent } from './host'
import { useAppsState } from './state'

const props = withDefaults(
  defineProps<{
    /** The controller. Default: the one provided by `provideApps`. */
    apps?: Apps<any>
    /** Which runs to draw: the front applications (`front`), or the embeds of that role. */
    role?: AppRole
    /** Duration of the fade, in ms (CSS: `--ma-ms`, 300 by default). */
    ms?: number
    /** A gesture-os/presence instance (`PresenceLike`): publishes my pointer from the application in front and draws the others' cursors on each application. Without it nothing changes. */
    presence?: PresenceLike | null
    /** `createPlaces()`: says the space of each application (`app:<id>`). */
    places?: PlacesLike | null
    /** Draw the others' cursors. Default: true when `presence` is given. */
    cursors?: boolean
    /** ms: a cursor that has not moved fades out (0, the default of `MPresenceCursors`, keeps it). */
    hideAfter?: number
    /** A cursor chat (`createCursorChat`): bubbles on the cursors, and `MCursorChat` on the application in front. */
    chat?: CursorChatLike | null
    /** A pings object (`createPings`): the marks of each application's space. */
    pings?: PingsLike | null
    /** An application opens from its icon and shrinks back to it. Default: true. */
    zoom?: boolean
    /** Where the zoom starts instead of the application's icon: an element, a rectangle (viewport px), or a function of the run. */
    zoomOrigin?: ZoomOrigin | ((run: AppRun) => ZoomOrigin | null | undefined) | null
  }>(),
  { apps: undefined, role: 'front', ms: undefined, presence: null, places: null, cursors: undefined, hideAfter: undefined, chat: null, pings: null, zoom: true, zoomOrigin: null },
)

const emit = defineEmits<{ 'ping-pick': [ping: PingLike] }>()

const slots = defineSlots<{
  /** What a run with no `mount` draws. Default: the `component` of a `vueApp`. */
  app(props: { run: AppRun; app: AppDefinition<any, any> | null; active: boolean }): unknown
  /** Replaces the drawing of the others' cursors on an application. */
  cursors(props: { run: AppRun; app: AppDefinition<any, any> | null; space: string | undefined }): unknown
}>()

const { apps, list, runs, embeds } = useAppsState(() => props.apps)
const root = ref<HTMLElement | null>(null)
const appOf = (run: AppRun): AppDefinition<any, any> | null => list.value.find((d) => d.id === run.app) ?? null

// The hosts keep the order in which the stage first saw them (see the header).
const order: string[] = []
const shown = computed<AppRun[]>(() => {
  const all = props.role === 'front' ? runs.value : embeds.value.filter((r) => r.role === props.role)
  const live = all.filter((r) => r.state !== 'suspended')
  const ids = new Set(live.map((r) => r.run))
  for (let i = order.length - 1; i >= 0; i--) if (!ids.has(order[i]!)) order.splice(i, 1)
  for (const r of live) if (!order.includes(r.run)) order.push(r.run)
  const byId = new Map(live.map((r) => [r.run, r]))
  return order.map((id) => byId.get(id)!)
})

const draw = (run: AppRun, app: AppDefinition<any, any> | null, active: boolean): VNodeChild =>
  slots.app ? (slots.app({ run, app, active }) as VNodeChild) : drawComponent(run, app, active)

// A host is drawn faded out until it has been on screen for a frame, so that its arrival is a fade in.
const settled = reactive(new Set<string>())
const frames = new Set<number>()
// A run that leaves is forgotten, so that the same application opened again fades in again.
watch(shown, (now) => {
  const ids = new Set(now.map((r) => r.run))
  for (const id of [...settled]) if (!ids.has(id)) settled.delete(id)
})
function settle(run: string) {
  const a = requestAnimationFrame(() => {
    const b = requestAnimationFrame(() => {
      frames.delete(b)
      settled.add(run)
    })
    frames.add(b)
    frames.delete(a)
  })
  frames.add(a)
}

// _ the others' cursors, and mine (only for the applications in front: `places` knows no other). One layer per run, a sibling of
// its host and never a child: an application that draws into its host with `mount` may clear it. `layers` is empty without `presence`.
const drawCursors = computed(() => !!props.presence && props.cursors !== false)
const layers = computed<AppRun[]>(() => (props.presence && props.role === 'front' ? shown.value : []))
const spaceOf = (run: AppRun) => placeSpace(props.places, { app: run.app })
const frontRun = computed(() => (props.role === 'front' ? (shown.value.find((r) => r.state === 'active') ?? null) : null))
const frontEl = shallowRef<HTMLElement | null>(null)
watchPostEffect(() => {
  const run = frontRun.value
  void shown.value
  frontEl.value = run ? ([...(root.value?.querySelectorAll<HTMLElement>('[data-ma-app]') ?? [])].find((el) => el.dataset.maApp === run.run) ?? null) : null
})
usePlacePointer({
  presence: () => props.presence,
  target: () => frontEl.value,
  space: () => (frontRun.value ? spaceOf(frontRun.value) : undefined),
  enabled: () => !!props.presence && frontRun.value !== null,
})

// _ the zoom from and to the icon
const zooms = new Map<string, ZoomRun>()
const before = new Map<string, string>()
for (const r of shown.value) before.set(r.run, r.state)

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const originOf = (run: AppRun): (() => ZoomOrigin | null) | null => {
  const given = props.zoomOrigin
  const custom = typeof given === 'function' ? given(run) : given
  if (custom) return () => (typeof given === 'function' ? given(run) : given) ?? null
  const scope = (root.value?.getRootNode() as ParentNode | undefined) ?? document
  const tile = findIcon('querySelectorAll' in scope ? scope : document, run.app)
  if (!tile) return null
  const id = run.app
  // The tile may be re-rendered while the zoom runs: look it up again if it left the page.
  let el = tile
  return () => {
    if (!el.isConnected) el = findIcon(scope as ParentNode, id) ?? el
    return el
  }
}
const ease = () => parseEase(root.value ? getComputedStyle(root.value).getPropertyValue('--ease-in-out') : '')

function play(run: AppRun, direction: 'open' | 'close') {
  const stage = root.value
  const el = stage?.querySelector<HTMLElement>(`[data-ma-app="${run.run}"]`)
  if (!stage || !el || reducedMotion()) return
  const origin = originOf(run)
  const running = zooms.get(run.run)
  if (!origin) { if (running) { running.cancel(true); zooms.delete(run.run) } return }
  const from = running ? running.e() : undefined
  running?.cancel()
  const first = origin()
  const radius = first && 'getBoundingClientRect' in first ? radiusOf(first) : 0
  const z = startZoom({ el, stage, origin, radius, direction, from, ms: direction === 'open' ? OPEN_MS : CLOSE_MS, ease: ease() })
  zooms.set(run.run, z)
  void z.done.then((completed) => {
    if (zooms.get(run.run) !== z) return
    zooms.delete(run.run)
    if (!completed) clearZoom(el)
  })
}

watch(
  shown,
  (now) => {
    const prev = new Map(before)
    before.clear()
    for (const r of now) before.set(r.run, r.state)
    if (!props.zoom || props.role !== 'front') return
    for (const r of now) {
      const was = prev.get(r.run)
      if (r.state === 'active' && was !== 'active') play(r, 'open')
      else if (r.state !== 'active' && was === 'active') play(r, 'close')
    }
    for (const id of [...zooms.keys()]) if (!now.some((r) => r.run === id)) { zooms.get(id)?.cancel(); zooms.delete(id) }
  },
  { flush: 'post' },
)

let observer: ResizeObserver | undefined
onMounted(() => {
  if (typeof ResizeObserver === 'undefined' || !root.value) return
  observer = new ResizeObserver(() => apps.value.resize())
  observer.observe(root.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  zooms.forEach((z) => z.cancel())
  zooms.clear()
  frames.forEach((f) => cancelAnimationFrame(f))
})

defineExpose({ el: root, apps })
</script>

<style>
.ma-stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  isolation: isolate;
}
.ma-app {
  position: absolute;
  inset: 0;
  overflow: hidden;
  z-index: 0;
  opacity: 0;
  transform: scale(0.97);
  /* Not active: fades, steps back, then leaves the screen for good (after the fade). */
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity var(--ma-ms, 300ms) var(--ma-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    transform var(--ma-ms, 300ms) var(--ma-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    visibility 0s linear var(--ma-ms, 300ms);
}
.ma-app--active {
  z-index: 1;
  opacity: 1;
  transform: none;
  visibility: visible;
  pointer-events: auto;
  transition-delay: 0s, 0s, 0s;
}
/* Just made: drawn faded out for a frame, then it fades in (the class above takes over). */
.ma-app--pre.ma-app--active {
  opacity: 0;
  transform: scale(0.97);
}
/* The layer of the others' cursors over an application's host: the same box, no pointer, the same fade. */
.ma-layer {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity var(--ma-ms, 300ms) var(--ma-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    visibility 0s linear var(--ma-ms, 300ms);
}
.ma-layer--active {
  z-index: 2;
  opacity: 1;
  visibility: visible;
  transition-delay: 0s, 0s;
}
.ma-layer--pre.ma-layer--active {
  opacity: 0;
}
/* The zoom from the icon: the script sets transform, clip-path and opacity; the class transitions stand aside and the scene is seen. */
.ma-app[data-ma-zoom] {
  z-index: 1;
  visibility: visible;
  transition: none;
  will-change: transform, clip-path, opacity;
}
@media (prefers-reduced-motion: reduce) {
  .ma-layer {
    transition:
      opacity 200ms linear,
      visibility 0s linear 200ms;
  }
  .ma-layer--active,
  .ma-layer--pre.ma-layer--active {
    transition-delay: 0s;
  }
  .ma-app,
  .ma-app--pre.ma-app--active {
    transform: none;
    transition:
      opacity 200ms linear,
      visibility 0s linear 200ms;
  }
  .ma-app--active,
  .ma-app--pre.ma-app--active {
    transition-delay: 0s;
  }
}
</style>
