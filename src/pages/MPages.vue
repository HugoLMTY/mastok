<!--
  MPages — the track of gesture-os/pages: the pages sit side by side (or one under the other, `axis="y"`) on a track that glides
  (`transform`, `--mpg-ms`, 450 ms) when the current page changes. Every page is drawn by the default slot
  (`{ page, index, active }`): the page picks its component, the track knows nothing of its content. Mastok only draws; the list, the
  current page and the drag belong to the `Pages` controller (`pages` prop, else the one `providePages` gave).
  - **A drag** (`pager`: gesture-os's `attachPager` on the viewport, a finger or a mouse) moves the track with `pages.drag.offset`
    (in pages, positive towards the next one) and the track has no transition while it is pulled; a hand can drive the same controller
    (`beginDrag` / `dragTo` / `endDrag`) and the track follows it the same way.
  - **Off-screen pages** are `inert` and `visibility: hidden` *after* the glide. `keepMounted: false` mounts only the current page
    and its neighbours (the other pages keep their room, empty).
  - **The list changes live**: the track settles with no glide (a page that comes or goes before the shown one only shifts its
    rank); when the shown page itself goes, the page that takes its place fades in where it was, the track does not travel.
  - `cancelDrag()` (exposed) gives up a pointer drag that is pending or on; a hand's drag is ended by whoever drives it.
  - **Reduced motion**: the track does not move, the pages sit on one another and cross-fade.
-->
<template>
  <div
    ref="viewport"
    class="mpg"
    :class="[`mpg--${axis}`, { 'mpg--drag': drag.active, 'mpg--still': still }]"
    :style="ms === undefined ? undefined : { '--mpg-ms': `${ms}ms` }"
  >
    <div class="mpg__track" :style="{ transform }">
      <section
        v-for="(page, i) in list"
        :key="page.id"
        class="mpg__page"
        :class="{ 'mpg__page--shown': isShown(i), 'mpg__page--fade': page.id === fading }"
        :aria-label="page.name || undefined"
        :inert="i !== index"
        v-bind="{ 'data-mpg-page': page.id }"
        :ref="(el) => setSection(page.id, el as HTMLElement | null)"
        @animationend.self="faded(page.id)"
        @animationcancel.self="faded(page.id)"
      >
        <slot v-if="isMounted(i)" :page="page" :index="i" :active="i === index" />
        <template v-for="layer in layersOf(page, i)" :key="layer">
          <MPlaceLayer
            :presence="presence!"
            :space="spaceOf(page.id)"
            :cursors="drawCursors"
            :active="i === index"
            :hide-after="hideAfter"
            :chat="chat"
            :pings="pings"
            @ping-pick="(p) => emit('ping-pick', p)"
          >
            <template v-if="$slots.cursors" #cursors="{ space }"><slot name="cursors" :page="page" :space="space" /></template>
          </MPlaceLayer>
        </template>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowReactive, watch } from 'vue'
import { attachPager, type PagerOptions, type Pages, type PageDef } from 'gesture-os/pages'
import MPlaceLayer from '../presence/MPlaceLayer.vue'
import { placeSpace, useFrontApp, usePlacePointer } from '../presence/place'
import type { CursorChatLike, PingLike, PingsLike, PlacesLike, PresenceLike } from '../presence/types'
import { usePagesState } from './state'

const props = withDefaults(
  defineProps<{
    /** The controller. Default: the one provided by `providePages`. */
    pages?: Pages
    /** Direction of the track. */
    axis?: 'x' | 'y'
    /** `false`: only the current page and its neighbours are mounted. */
    keepMounted?: boolean
    /** Drags on the track change page (`attachPager`); `true`, `false` or its options. */
    pager?: boolean | PagerOptions
    /** Duration of the glide, in ms (CSS: `--mpg-ms`, 450 by default). */
    ms?: number
    /** A gesture-os/presence instance (`PresenceLike`): publishes my pointer from the current page and draws the others' cursors on each page. Without it nothing changes. */
    presence?: PresenceLike | null
    /** `createPlaces()`: says the space of each page (`page:<id>`) and whether an application is in front. */
    places?: PlacesLike | null
    /** Draw the others' cursors. Default: true when `presence` is given. */
    cursors?: boolean
    /** ms: a cursor that has not moved fades out (0, the default of `MPresenceCursors`, keeps it). */
    hideAfter?: number
    /** A cursor chat (`createCursorChat`): bubbles on the cursors, and `MCursorChat` on the current page. */
    chat?: CursorChatLike | null
    /** A pings object (`createPings`): the marks of each page's space. */
    pings?: PingsLike | null
  }>(),
  { pages: undefined, axis: 'x', keepMounted: true, pager: true, ms: undefined, presence: null, places: null, cursors: undefined, hideAfter: undefined, chat: null, pings: null },
)

const emit = defineEmits<{ 'ping-pick': [ping: PingLike] }>()

defineSlots<{
  default(props: { page: PageDef; index: number; active: boolean }): unknown
  /** Replaces the drawing of the others' cursors on a page. */
  cursors(props: { page: PageDef; space: string | undefined }): unknown
}>()

const { pages, list, index, drag, current } = usePagesState(() => props.pages)
const viewport = ref<HTMLElement | null>(null)
const FADE_GUARD_MS = 2000

const isMounted = (i: number): boolean => props.keepMounted || Math.abs(i - index.value) <= 1
// The current page, and while the track is pulled whatever it brings into the viewport (the page left behind stays visible during
// the glide through the CSS delay).
const isShown = (i: number): boolean => i === index.value || (drag.value.active && Math.abs(i - (index.value + drag.value.offset)) < 1)

const transform = computed(() => {
  const at = Math.max(index.value, 0) + (drag.value.active ? drag.value.offset : 0)
  const by = `${-at * 100}%`
  return props.axis === 'x' ? `translate3d(${by}, 0, 0)` : `translate3d(0, ${by}, 0)`
})

// _ the list changes under the track: it settles with no glide. Either the shown page stays and only its rank changed, or it
// went and the page that takes its place fades in where it was (a glide would cross the room the page left empty).
const still = ref(false)
const fading = ref<string | null>(null)
let fadeTimer: ReturnType<typeof setTimeout> | undefined
let settleFrame = 0
watch(
  () => list.value.map((p) => p.id).join('|'),
  async () => {
    still.value = true
    await nextTick()
    cancelAnimationFrame(settleFrame)
    settleFrame = requestAnimationFrame(() => (settleFrame = requestAnimationFrame(() => (still.value = false))))
  },
)
function faded(id: string) {
  if (fading.value !== id) return
  fading.value = null
  clearTimeout(fadeTimer)
}
let offChange = () => {}
watch(
  pages,
  (p) => {
    offChange()
    offChange = p.on('change', (e) => {
      if (e.why !== 'list' || e.current === null) return
      fading.value = e.current
      clearTimeout(fadeTimer)
      fadeTimer = setTimeout(() => (fading.value = null), FADE_GUARD_MS)   // where no animation runs (reduced motion), nothing ends it
    })
  },
  { immediate: true },
)

// _ the drag
let detach = () => {}
function attach() {
  detach()
  detach = () => {}
  const el = viewport.value
  if (!el || props.pager === false) return
  const options = typeof props.pager === 'object' ? props.pager : {}
  detach = attachPager(el, pages.value, { axis: props.axis, ...options })
}
onMounted(attach)
watch([pages, () => props.axis, () => props.pager], attach)
onBeforeUnmount(() => {
  detach()
  offChange()
  clearTimeout(fadeTimer)
  cancelAnimationFrame(settleFrame)
})

/** Gives up the pointer drag that is pending or on (the track goes back to the current page, the click that follows is kept). */
function cancelDrag() {
  attach()
}

// _ the others' cursors, and mine. A page that is mounted draws, in its own box (so they glide with it), a `MPlaceLayer`: the
// others' cursors, the pings and my chat. `layersOf` is empty without `presence`: no node at all, the render is the old one.
const drawCursors = computed(() => !!props.presence && props.cursors !== false)
const spaceOf = (id: string) => placeSpace(props.places, { page: id })
/** One entry per page that draws the layer; empty without `presence` (no node at all). */
const layersOf = (page: PageDef, i: number): string[] => (props.presence && isMounted(i) ? [page.id] : [])
const sections = shallowReactive(new Map<string, HTMLElement>())
function setSection(id: string, el: HTMLElement | null) {
  if (el) sections.set(id, el)
  else sections.delete(id)
}
const front = useFrontApp(() => props.places)
// My pointer is published from the current page only, and not while an application covers it.
usePlacePointer({
  presence: () => props.presence,
  target: () => (current.value === null ? null : sections.get(current.value)),
  space: () => (current.value === null ? undefined : spaceOf(current.value)),
  enabled: () => !!props.presence && front.value === null,
})

defineExpose({ el: viewport, pages, cancelDrag })
</script>

<style>
.mpg {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
.mpg__track {
  display: flex;
  width: 100%;
  height: 100%;
  transition: transform var(--mpg-ms, 450ms) var(--mpg-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
  will-change: transform;
}
.mpg--y .mpg__track {
  flex-direction: column;
}
/* Pulled by a finger or a hand, or settling after a change of the list: no glide. */
.mpg--drag .mpg__track,
.mpg--still .mpg__track {
  transition: none;
}
.mpg__page {
  position: relative;
  flex: 0 0 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  /* Out of the screen, after the glide. */
  visibility: hidden;
  transition: visibility 0s linear var(--mpg-ms, 450ms);
}
.mpg__page--shown {
  visibility: visible;
  transition-delay: 0s;
}
.mpg__page--fade {
  animation: mpg-in calc(var(--mpg-ms, 450ms) * 0.6) var(--mpg-ease, var(--ease-in-out, ease)) both;
}
@keyframes mpg-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

/* No movement: the track stays, the pages lie on one another and cross-fade. */
@media (prefers-reduced-motion: reduce) {
  .mpg__track {
    position: relative;
    transform: none !important;
    transition: none;
  }
  .mpg__page {
    position: absolute;
    inset: 0;
    flex: none;
    opacity: 0;
    transition:
      opacity 200ms linear,
      visibility 0s linear 200ms;
  }
  .mpg__page--shown {
    opacity: 1;
    transition-delay: 0s;
  }
  .mpg__page--fade {
    animation: none;
  }
}
</style>
