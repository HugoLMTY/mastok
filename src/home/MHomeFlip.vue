<!--
  MHomeFlip — the opened tile of gesture-os/home (`home.openTile`, `home.opened`), drawn as a card that leaves its tile, turns
  over and grows in the middle of the home while the rest darkens; its back is the `back` slot. Internal to MHome, which mounts it
  only when it has a `back` slot.
  - **The home decides** which tile is opened and when it closes (page change, tile gone, application in front, idle); this only
    follows its `opened` event. A press on the scrim or on the close button asks `home.closeTile()`; any pointer over the card
    tells `home.touchTile()`.
  - **The move** is measured when it starts (Web Animations, `transform` and `opacity` only): from the tile's rectangle to the
    card and back, half a turn about the vertical axis. Closing measures the tile again (it may have moved); a tile that is gone
    makes the card shrink a little and fade, as its back alone, flat. The tile itself is hidden while its card is out (`lifted`, MHome puts the class).
  - **The front** is the tile drawn again at the tile's size and scaled to the card (the `front` slot replaces it: a picture of a
    canvas that must not exist twice, say), inert, and not drawn once the card has stopped turning. **The back** gets `{ tile, page, active, landscape, close }`; `active` is true
    once the card has stopped turning.
  - **Sizes**: the card is `--mhm-flip-w` × `--mhm-flip-h` (48 × 64 units in portrait, 84 × 50 in landscape, never more than the
    home leaves); `--mhm-flip-radius`, `--mhm-flip-bg`, `--mhm-flip-scrim`, `--mhm-flip-blur`, `--mhm-flip-ms` (650 ms).
  - Reduced motion: no turn and no travel, the back alone fades in the middle.
-->
<template>
  <div
    v-if="target"
    ref="rootEl"
    class="mhm-flip"
    :class="{ 'mhm-flip--landscape': landscape, 'mhm-flip--still': still, 'mhm-flip--open': phase === 'open' }"
    v-bind="{ 'data-gos-no-drag': '' }"
    @pointerdown="touch"
    @pointermove="touch"
  >
    <div ref="scrimEl" class="mhm-flip__scrim" @click="close" />
    <div ref="cardEl" class="mhm-flip__card" role="dialog" aria-modal="true" :aria-label="label">
      <div class="mhm-flip__face mhm-flip__face--front" inert aria-hidden="true">
        <div
          class="mhm-flip__fit"
          :style="{ width: `${from.width}px`, height: `${from.height}px`, transform: `scale(${card.w / (from.width || 1)}, ${card.h / (from.height || 1)})` }"
        >
          <slot name="front" :tile="target.tile" :page="target.page" :cols="target.tile.width" :rows="target.tile.height" />
        </div>
      </div>
      <div class="mhm-flip__face mhm-flip__face--back">
        <slot name="back" :tile="target.tile" :page="target.page" :active="phase === 'open'" :landscape="landscape" :close="close" />
        <button type="button" class="mhm-flip__close" :aria-label="texts.flipClose" @click="close">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import type { Home, HomePage, HomeTile } from 'gesture-os/home'
import { fillHomeText, type MHomeTexts } from './texts'

/** What the card shows: the page and the tile, kept until the card is back in its tile. */
export interface FlipTarget { page: HomePage; tile: HomeTile }
type Phase = 'opening' | 'open' | 'closing'
/** The part of `Home` this reads: absent on a gesture-os older than the opened tile, where nothing ever opens. */
type OpenedHome = Home & {
  opened?: { page: string; tile: HomeTile } | null
  closeTile?: () => boolean
  touchTile?: () => void
}

const props = defineProps<{
  home: Home
  /** The page of the document with this id. */
  pageOf: (id: string) => HomePage | undefined
  /** The element of a tile of the home, `null` when it is not drawn. */
  tileEl: (page: string, tile: string) => HTMLElement | null
  landscape: boolean
  texts: MHomeTexts
  /** The name read out for a tile. Default: its `ref`. */
  tileName?: (tile: HomeTile) => string
}>()

const emit = defineEmits<{
  /** The tile whose card is out (hide it), `null` once it is back. */
  lifted: [target: { page: string; tile: string } | null]
}>()

defineSlots<{
  front(props: { tile: HomeTile; page: HomePage; cols: number; rows: number }): unknown
  back(props: { tile: HomeTile; page: HomePage; active: boolean; landscape: boolean; close: () => void }): unknown
}>()

const target = shallowRef<FlipTarget | null>(null)
const phase = ref<Phase | null>(null)
const still = ref(false)
const from = ref({ left: 0, top: 0, width: 1, height: 1 })
const card = ref({ w: 1, h: 1 })
const rootEl = ref<HTMLElement | null>(null)
const cardEl = ref<HTMLElement | null>(null)
const scrimEl = ref<HTMLElement | null>(null)

const label = computed(() => (target.value ? fillHomeText(props.texts.flip, props.tileName?.(target.value.tile) ?? target.value.tile.ref) : ''))

const CURVE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
const reduced = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const durationOf = (): number => {
  const raw = rootEl.value && typeof getComputedStyle === 'function' ? parseFloat(getComputedStyle(rootEl.value).getPropertyValue('--mhm-flip-ms')) : NaN
  return Number.isFinite(raw) && raw >= 0 ? raw : 650
}
let running: Animation[] = []
let flow = 0
const play = (el: HTMLElement | null, frames: Keyframe[], duration: number): Animation | null =>
  el && typeof el.animate === 'function' ? el.animate(frames, { duration, easing: CURVE, fill: 'forwards' }) : null
const settle = (list: (Animation | null)[]): Promise<unknown> =>
  Promise.all(list.map((a) => (a ? a.finished.catch(() => undefined) : undefined)))
const stopAll = () => {
  for (const a of running) { try { a.cancel() } catch { /* already gone */ } }
  running = []
}

/** From one rectangle to another: the move of the centre and the scale. */
function offsetOf(a: { left: number; top: number; width: number; height: number }, b: { left: number; top: number; width: number; height: number }) {
  return {
    dx: b.left + b.width / 2 - (a.left + a.width / 2),
    dy: b.top + b.height / 2 - (a.top + a.height / 2),
    sx: b.width / (a.width || 1),
    sy: b.height / (a.height || 1),
  }
}
/** The card as it is laid out (its transform left out). */
function cardBox(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  const w = el.offsetWidth || r.width
  const h = el.offsetHeight || r.height
  return { left: r.left + r.width / 2 - w / 2, top: r.top + r.height / 2 - h / 2, width: w, height: h }
}

function clear() {
  flow++
  stopAll()
  target.value = null
  phase.value = null
  emit('lifted', null)
}

async function open(page: string, tile: HomeTile) {
  if (target.value) clear()                      // a card still on its way back: it is put away at once
  const p = props.pageOf(page)
  if (!p) return
  const mine = ++flow
  const el = props.tileEl(page, tile.id)
  const r = el?.getBoundingClientRect()
  from.value = r && r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height } : { left: 0, top: 0, width: 1, height: 1 }
  const seen = !!r && r.width > 0 && r.height > 0
  still.value = reduced() || !seen
  target.value = { page: p, tile }
  phase.value = 'opening'
  await nextTick()
  if (mine !== flow) return
  emit('lifted', { page, tile: tile.id })
  const c = cardEl.value
  if (!c) return
  card.value = { w: c.offsetWidth || 1, h: c.offsetHeight || 1 }
  const ms = durationOf()
  const scrim = play(scrimEl.value, [{ opacity: 0 }, { opacity: 1 }], still.value ? 200 : ms)
  let move: Animation | null
  if (still.value) move = play(c, [{ opacity: 0 }, { opacity: 1 }], 200)
  else {
    const { dx, dy, sx, sy } = offsetOf(cardBox(c), from.value)
    const mid = (Math.max(sx, sy) + 1) / 2 + 0.04
    move = play(
      c,
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy}) rotateY(0deg)` },
        { transform: `translate(${dx * 0.4}px, ${dy * 0.4}px) scale(${mid}) rotateY(90deg)`, offset: 0.5 },
        { transform: 'translate(0, 0) scale(1) rotateY(180deg)' },
      ],
      ms,
    )
  }
  running = [move, scrim].filter((a): a is Animation => a !== null)
  await settle([move, scrim])
  if (mine !== flow) return
  phase.value = 'open'
}

async function shut() {
  const t = target.value
  const c = cardEl.value
  if (!t) return
  if (!c) return clear()
  const mine = ++flow
  for (const a of running) { try { a.finish() } catch { /* already gone */ } }
  phase.value = 'closing'
  const ms = durationOf()
  const el = props.tileEl(t.page.id, t.tile.id)
  const r = el?.getBoundingClientRect()
  const seen = !!r && r.width > 0 && r.height > 0
  const fading = still.value
  // The tile is gone and the card fades where it is. An opacity below 1 flattens the 3D card, and a browser then draws the
  // front, mirrored: the card becomes the flat one first (the back alone, unturned).
  if (!fading && !seen) {
    still.value = true
    await nextTick()
    if (mine !== flow) return
  }
  const scrim = play(scrimEl.value, [{ opacity: 1 }, { opacity: 0 }], fading ? 200 : ms)
  let move: Animation | null
  if (fading) move = play(c, [{ opacity: 1 }, { opacity: 0 }], 200)
  else if (r && seen) {
    const { dx, dy, sx, sy } = offsetOf(cardBox(c), r)
    move = play(
      c,
      [
        { transform: 'translate(0, 0) scale(1) rotateY(180deg)' },
        { transform: `translate(${dx * 0.6}px, ${dy * 0.6}px) scale(${(Math.max(sx, sy) + 1) / 2 + 0.04}) rotateY(90deg)`, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy}) rotateY(0deg)` },
      ],
      ms,
    )
  } else {
    move = play(c, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0.8)', opacity: 0 }], Math.min(300, ms))
  }
  running = [move, scrim].filter((a): a is Animation => a !== null)
  await settle([move, scrim])
  if (mine !== flow) return
  clear()
}

const close = (): void => { (props.home as OpenedHome).closeTile?.() }
const touch = (): void => { (props.home as OpenedHome).touchTile?.() }

let off: (() => void) | null = null
watch(
  () => props.home,
  (home) => {
    off?.()
    if (target.value) clear()
    off = (home.on as (type: string, fn: (e: { opened: { page: string; tile: HomeTile } | null }) => void) => () => void)('opened', (e) => {
      if (e.opened) void open(e.opened.page, e.opened.tile)
      else void shut()
    })
    const now = (home as OpenedHome).opened
    if (now) void open(now.page, now.tile)
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  off?.()
  flow++
  stopAll()
})

defineExpose({ target, phase })
</script>

<style>
.mhm-flip {
  --_flip-u: var(--_u, 8px);
  position: absolute;
  inset: 0;
  z-index: 4;
  display: grid;
  place-items: center;
  perspective: calc(var(--_flip-u) * 160);
  perspective-origin: 50% 50%;
  touch-action: none;
}
.mhm-flip__scrim {
  position: absolute;
  inset: 0;
  background: var(--mhm-flip-scrim, rgb(0 0 0 / 55%));
  -webkit-backdrop-filter: blur(var(--mhm-flip-blur, calc(var(--_flip-u) * 0.6)));
  backdrop-filter: blur(var(--mhm-flip-blur, calc(var(--_flip-u) * 0.6)));
  opacity: 0;
}
.mhm-flip__card {
  position: relative;
  width: var(--mhm-flip-w, min(calc(var(--_flip-u) * 48), 90%));
  height: var(--mhm-flip-h, min(calc(var(--_flip-u) * 64), 80%));
  transform-style: preserve-3d;
  will-change: transform;
}
.mhm-flip--landscape .mhm-flip__card {
  width: var(--mhm-flip-w, min(calc(var(--_flip-u) * 84), 90%));
  height: var(--mhm-flip-h, min(calc(var(--_flip-u) * 50), 82%));
}
.mhm-flip__face {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  overflow: hidden;
  container-type: size;
  border-radius: var(--mhm-flip-radius, calc(var(--_flip-u) * 2.8));
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}
.mhm-flip__face--front {
  /* Not useless: without a transform of its own, Firefox hides the face's box when the card is turned (backface-visibility)
     but still draws what is inside it, mirrored behind the back. */
  transform: rotateY(0deg);
  pointer-events: none;
}
/* At rest the back is read: the front is not drawn at all, whatever a browser does with faces turned away. */
.mhm-flip--open .mhm-flip__face--front {
  visibility: hidden;
}
.mhm-flip__face--back {
  transform: rotateY(180deg);
  background: var(--mhm-flip-bg, var(--card, #fff));
  color: var(--card-foreground, var(--foreground, inherit));
  box-shadow: var(--mhm-flip-shadow, 0 calc(var(--_flip-u) * 1.5) calc(var(--_flip-u) * 5) rgb(0 0 0 / 28%));
}
/* The tile drawn at its own size, then stretched to the card: at the first frame it looks as it did on the page. */
.mhm-flip__fit {
  position: absolute;
  left: 0;
  top: 0;
  container-type: size;
  transform-origin: 0 0;
}
.mhm-flip__close {
  position: absolute;
  top: calc(var(--_flip-u) * 2);
  right: calc(var(--_flip-u) * 2);
  z-index: 2;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: max(44px, calc(var(--_flip-u) * 5));
  height: max(44px, calc(var(--_flip-u) * 5));
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  corner-shape: round;
  background: var(--mhm-flip-close-bg, color-mix(in srgb, currentColor 12%, transparent));
  color: inherit;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.mhm-flip__close svg {
  width: 55%;
  height: 55%;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
}
.mhm-flip__close:hover,
.mhm-flip__close[data-gos-air] {
  background: var(--mhm-flip-close-bg-hover, color-mix(in srgb, currentColor 20%, transparent));
}
.mhm-flip__close:focus-visible {
  outline: 2px solid var(--ring, currentColor);
  outline-offset: 2px;
}
/* Without motion, or closing on a tile that is gone: the back alone, flat, fades in the middle. */
.mhm-flip--still .mhm-flip__card {
  transform-style: flat;
}
.mhm-flip--still .mhm-flip__face--front {
  display: none;
}
.mhm-flip--still .mhm-flip__face--back {
  transform: none;
}
/* The tile whose card is out. */
.mhm-tile--lifted {
  visibility: hidden;
}
</style>
