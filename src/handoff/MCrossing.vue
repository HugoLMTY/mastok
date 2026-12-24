<!--
  MCrossing — what is seen of the cursor crossing (experimental: `createCursorCrossing` of `gesture-os/handoff`, read as
  `CrossingLike`): my mouse reaches a screen edge that has a neighbour, then drives a cursor on that screen. One overlay for
  both sides, over the whole viewport (`position: fixed`), or over its positioned parent with `:fixed="false"`.
  `pointer-events: none` everywhere: it never takes a click.

  Receiving side: each guest's cursor is drawn by `MPresenceCursors` (the arrow and the name in their colour), through
  `crossingPresence`, with a 40 ms glide (it is driven live). The guests' `x`, `y` are in viewport px; they are placed
  relative to the overlay, so it works where the overlay does not start at the viewport's corner.

  Sending side, `near`, `ready`, `blocked`, `asking`: a glow on the edge around `edge.pos`, as strong as `edge.progress`, and
  "Vers {name}" (the `edgeTo` text) with an arrow out of the screen, kept clear of the pointer. While the dwell runs (`edge.dwelling`,
  or `edge.against` when the crossing does not say), a line along
  the edge fills over `crossing.dwell`. In `blocked` the label asks for a click and pulses once.

  Sending side, `away`: a pill at the edge the cursor left through says where it is and how to come back (`role="status"`).

  The continuous values (pos, progress) are written as CSS custom properties from the `edge` event: no re-render per move.
  Nothing pops in or out; under reduced motion nothing travels, grows or fills: it all only fades.

  Put it once, above the app (or in a positioned container with `:fixed="false"`).

  Props   crossing (anything shaped like a crossing, or null: nothing is rendered)
          fixed (default true)  cursors  hint  notice (default true: each part can be left out)
          color (any CSS colour for the hint, default the theme's primary)  texts  reduced (force the reduced version)
  Slot    cursor ({ guest }) — instead of a guest's arrow and label. Rendered when a guest appears or changes name or
          colour, not at each move; the pressed state is `data-down` on the `.mp-cursor` around it.
  CSS     --mx-glow (colour), --mx-glow-size (120px), --mx-label-gap (28px: how far the label stands from the pointer),
          --mx-z (70)
-->
<template>
  <div
    v-if="crossing"
    ref="root"
    class="mx-crossing"
    :class="{ 'mx-crossing--fixed': fixed, 'mx-crossing--reduced': reduced }"
    v-bind="NOAIR"
    :style="color ? { '--mx-glow': color } : undefined"
  >
    <Transition name="mx-hint">
      <div
        v-if="hint && aimed"
        :key="aimed.edge"
        :ref="(el) => setHint(el as HTMLElement | null)"
        class="mx-hint"
        :class="`mx-hint--${aimed.edge}`"
        v-bind="{ 'data-edge': aimed.edge, 'data-state': state }"
        aria-hidden="true"
      >
        <div class="mx-glow" />
        <Transition name="mx-line" type="transition">
          <div v-if="aimed.line" class="mx-line" :style="{ '--mx-dwell': `${crossing.dwell}ms` }" />
        </Transition>
        <div class="mx-label">
          <MHandoffIcon class="mx-label__arrow" :name="`arrow-${OUT[aimed.edge]}`" :size="16" />
          <span class="mx-label__text">{{ fillName(state === 'blocked' ? t.crossingClick : t.edgeTo, aimed.name) }}</span>
        </div>
      </div>
    </Transition>

    <div class="mx-status" role="status">
      <Transition name="mx-notice">
        <div v-if="notice && gone" :key="gone.edge" class="mx-notice" :class="`mx-notice--${gone.edge}`" v-bind="{ 'data-edge': gone.edge }">
          <span class="mx-notice__icon"><MHandoffIcon name="mouse-pointer-2" :size="18" /></span>
          <span class="mx-notice__text">
            <span class="mx-notice__main">{{ fillName(t.crossingAway, gone.name) }}</span>
            <span class="mx-notice__back">{{ t.crossingBack }}</span>
          </span>
        </div>
      </Transition>
    </div>

    <MPresenceCursors v-if="view" ref="drawn" :presence="view.presence" :map="place">
      <template v-if="$slots.cursor" #cursor="{ participant }">
        <slot name="cursor" :guest="guestOf(participant.id)!" />
      </template>
    </MPresenceCursors>
  </div>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import MPresenceCursors from '../presence/MPresenceCursors.vue'
import type { CursorMap } from '../presence/types'
import { crossingPresence, type CrossingPresence } from './crossing-presence'
import type { CrossingEdgeLike, CrossingGuestLike, CrossingLike } from './crossing-types'
import { MHandoffIcon } from './icon'
import { useReducedMotion } from './motion'
import type { EdgeLike } from './spatial-types'
import { fillName, useMHandoffTexts, type MHandoffTexts } from './texts'
import { NOAIR } from './use'
import { useCrossing } from './use-crossing'

const props = withDefaults(
  defineProps<{
    crossing?: CrossingLike | null
    fixed?: boolean
    cursors?: boolean
    hint?: boolean
    notice?: boolean
    color?: string
    texts?: Partial<MHandoffTexts>
    reduced?: boolean
  }>(),
  { crossing: null, fixed: true, cursors: true, hint: true, notice: true, reduced: undefined }, // absent: follow the system
)

defineSlots<{ cursor?(props: { guest: CrossingGuestLike }): unknown }>()

/** The arrow of each edge points out of the screen. */
const OUT = { left: 'left', right: 'right', top: 'up', bottom: 'down' } as const

const t = useMHandoffTexts(() => props.texts)
const reduced = useReducedMotion(() => props.reduced)
const { state, edge, away } = useCrossing(() => props.crossing)
const root = shallowRef<HTMLElement | null>(null)

// ---- the hint: what changes rarely is reactive, `pos` and `progress` are written straight to the element

/** The hint's edge, name and whether the dwell line is drawn. The same object while none of them changes. */
const aimed = shallowRef<{ edge: EdgeLike; name: string; line: boolean } | null>(null)
let hintEl: HTMLElement | null = null

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0))
const num = (n: number) => String(Math.round(clamp01(n) * 1000) / 1000)
/** Room the label of a top or bottom edge needs beside the pointer, and a side edge's above it, in px. */
const BESIDE = 280
const ABOVE = 72

function write() {
  const el = hintEl
  const e = edge.value
  if (!el || !e || el.dataset.edge !== e.edge) return
  el.style.setProperty('--mx-pos', num(e.pos))
  el.style.setProperty('--mx-progress', num(e.progress))
  // The label stands above the pointer (side edges) or after it (top, bottom); the other side when there is no room.
  const along = e.edge === 'left' || e.edge === 'right'
  const size = (along ? root.value?.clientHeight : root.value?.clientWidth) ?? 0
  const flip = size > 0 && (along ? clamp01(e.pos) * size < ABOVE : clamp01(e.pos) * size > size - BESIDE)
  el.toggleAttribute('data-flip', flip)
}
function setHint(el: HTMLElement | null) {
  hintEl = el
  write()
}

const hinted = (e: CrossingEdgeLike | null) => (e && state.value !== 'idle' && state.value !== 'away' ? e : null)
watch(
  [edge, state],
  () => {
    const e = hinted(edge.value)
    const now = aimed.value
    if (!e) aimed.value = null
    else {
      // `against` only says the cursor touches the edge: a crossing that knows whether its dwell runs says so.
      const line = e.dwelling ?? e.against
      if (!now || now.edge !== e.edge || now.name !== e.target.name || now.line !== line) {
        aimed.value = { edge: e.edge, name: e.target.name, line }
      }
    }
    write()
  },
  { immediate: true, flush: 'sync' },
)

const gone = computed(() => (state.value === 'away' ? away.value : null))

// ---- the guests

const view = shallowRef<CrossingPresence | null>(null)
watch(
  () => (props.cursors ? props.crossing : null),
  (c, _old, onCleanup) => {
    view.value = c ? crossingPresence(c) : null
    const made = view.value
    if (made) onCleanup(() => made.destroy())
  },
  { immediate: true },
)

/** Viewport px to px of this overlay (the same thing while it covers the viewport). */
const place: CursorMap = (c) => {
  const r = root.value?.getBoundingClientRect()
  return { x: c.x - (r?.left ?? 0), y: c.y - (r?.top ?? 0) }
}
const guestOf = (id: string) => props.crossing?.guests().find((g) => g.id === id)

// The overlay itself can move under a still guest (a scroll, a resize): place the cursors again.
const drawn = shallowRef<InstanceType<typeof MPresenceCursors> | null>(null)
const again = () => drawn.value?.refresh()
if (typeof window !== 'undefined') {
  window.addEventListener('scroll', again, { capture: true, passive: true })
  window.addEventListener('resize', again)
  onScopeDispose(() => {
    window.removeEventListener('scroll', again, { capture: true })
    window.removeEventListener('resize', again)
  })
}
</script>

<style>
.mx-crossing {
  --_c: var(--mx-glow, var(--primary, #3b82f6));
  --_len: min(60cqh, 340px);
  --_gap: var(--mx-label-gap, 28px);
  --mp-glide: 40ms;
  --mp-z: 2;
  position: absolute;
  inset: 0;
  z-index: var(--mx-z, 70);
  container-type: size;
  overflow: hidden;
  pointer-events: none;
}
.mx-crossing--fixed {
  position: fixed;
}
/* A cursor is placed just after its element is made: while it fades in it must not glide there from the corner. */
.mx-crossing .mp-cursor.mp-cursor-enter-active { transition: opacity 0.2s ease; }
.mx-hint,
.mx-status {
  position: absolute;
  inset: 0;
  z-index: 1;
}

/* the glow: a blob on the edge, at --mx-pos along it, as strong as --mx-progress */
.mx-glow {
  position: absolute;
  opacity: calc(0.3 + 0.7 * var(--mx-progress, 0));
  transition: opacity 0.1s linear, scale 0.1s linear;
}
.mx-hint--left .mx-glow,
.mx-hint--right .mx-glow {
  top: 0;
  width: var(--mx-glow-size, 120px);
  height: var(--_len);
  margin-top: calc(var(--_len) / -2);
  translate: 0 calc(var(--mx-pos, 0.5) * 100cqh);
  scale: calc(0.5 + 0.5 * var(--mx-progress, 0)) 1;
  mask-image: linear-gradient(180deg, transparent, #000 30%, #000 70%, transparent);
}
.mx-hint--left .mx-glow {
  left: 0;
  transform-origin: 0 50%;
  background:
    linear-gradient(90deg, var(--_c) 0 3px, transparent 3px),
    radial-gradient(farthest-side at 0 50%, color-mix(in srgb, var(--_c) 88%, transparent), transparent);
}
.mx-hint--right .mx-glow {
  right: 0;
  transform-origin: 100% 50%;
  background:
    linear-gradient(270deg, var(--_c) 0 3px, transparent 3px),
    radial-gradient(farthest-side at 100% 50%, color-mix(in srgb, var(--_c) 88%, transparent), transparent);
}
.mx-hint--top .mx-glow,
.mx-hint--bottom .mx-glow {
  left: 0;
  height: var(--mx-glow-size, 120px);
  width: var(--_len);
  margin-left: calc(var(--_len) / -2);
  translate: calc(var(--mx-pos, 0.5) * 100cqw) 0;
  scale: 1 calc(0.5 + 0.5 * var(--mx-progress, 0));
  mask-image: linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent);
}
.mx-hint--top .mx-glow {
  top: 0;
  transform-origin: 50% 0;
  background:
    linear-gradient(180deg, var(--_c) 0 3px, transparent 3px),
    radial-gradient(farthest-side at 50% 0, color-mix(in srgb, var(--_c) 88%, transparent), transparent);
}
.mx-hint--bottom .mx-glow {
  bottom: 0;
  transform-origin: 50% 100%;
  background:
    linear-gradient(0deg, var(--_c) 0 3px, transparent 3px),
    radial-gradient(farthest-side at 50% 100%, color-mix(in srgb, var(--_c) 88%, transparent), transparent);
}

/* the dwell: a thin line on the edge, filling from its middle */
.mx-line {
  position: absolute;
  background: var(--_c);
  animation: mx-fill-y var(--mx-dwell, 300ms) linear both;
}
.mx-hint--left .mx-line,
.mx-hint--right .mx-line {
  top: 0;
  width: 5px;
  height: var(--_len);
  margin-top: calc(var(--_len) / -2);
  translate: 0 calc(var(--mx-pos, 0.5) * 100cqh);
}
.mx-hint--left .mx-line { left: 0; border-radius: 0 3px 3px 0; }
.mx-hint--right .mx-line { right: 0; border-radius: 3px 0 0 3px; }
.mx-hint--top .mx-line,
.mx-hint--bottom .mx-line {
  left: 0;
  width: var(--_len);
  height: 5px;
  margin-left: calc(var(--_len) / -2);
  translate: calc(var(--mx-pos, 0.5) * 100cqw) 0;
  animation-name: mx-fill-x;
}
.mx-hint--top .mx-line { top: 0; border-radius: 0 0 3px 3px; }
.mx-hint--bottom .mx-line { bottom: 0; border-radius: 3px 3px 0 0; }
/* A dwell that stops (a button pressed) fades the line. `filter`, since the fill's animation holds `scale` and `opacity`. */
.mx-line-leave-active {
  transition: filter 150ms ease;
}
.mx-line-leave-to {
  filter: opacity(0);
}
@keyframes mx-fill-y {
  from { scale: 1 0; }
  to { scale: 1 1; }
}
@keyframes mx-fill-x {
  from { scale: 0 1; }
  to { scale: 1 1; }
}
@keyframes mx-fill-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* the label, just inside the edge and clear of the pointer */
.mx-label {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  max-width: min(300px, calc(100cqw - 28px));
  padding: 6px 12px;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: 14px;
  background: color-mix(in srgb, var(--card, #fff) 92%, transparent);
  box-shadow: var(--glass-shadow, 0 4px 18px rgb(0 0 0 / 14%));
  color: var(--foreground, #18181b);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
}
.mx-label__arrow {
  flex: none;
}
.mx-label__text {
  overflow: hidden;
  text-overflow: ellipsis;
}
.mx-hint--left .mx-label,
.mx-hint--right .mx-label {
  top: 0;
  translate: 0 clamp(8px, calc(var(--mx-pos, 0.5) * 100cqh - var(--_gap) - 100%), calc(100cqh - 100% - 8px));
}
/* no room above the pointer: below it */
.mx-hint--left[data-flip] .mx-label,
.mx-hint--right[data-flip] .mx-label {
  translate: 0 calc(var(--mx-pos, 0.5) * 100cqh + var(--_gap));
}
.mx-hint--left .mx-label { left: 14px; }
.mx-hint--right .mx-label { right: 14px; flex-direction: row-reverse; }
.mx-hint--top .mx-label,
.mx-hint--bottom .mx-label {
  left: 0;
  translate: clamp(8px, calc(var(--mx-pos, 0.5) * 100cqw + var(--_gap)), calc(100cqw - 100% - 8px)) 0;
}
.mx-hint--top[data-flip] .mx-label,
.mx-hint--bottom[data-flip] .mx-label {
  translate: clamp(8px, calc(var(--mx-pos, 0.5) * 100cqw - var(--_gap) - 100%), calc(100cqw - 100% - 8px)) 0;
}
.mx-hint--top .mx-label { top: 14px; }
.mx-hint--bottom .mx-label { bottom: 14px; }
.mx-hint[data-state='blocked'] .mx-label {
  border-color: var(--_c);
  animation: mx-pulse 0.6s ease-in-out 1;
}
@keyframes mx-pulse {
  50% { scale: 1.07; }
}

/* away: a pill at the edge the cursor left through */
.mx-notice {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 10px;
  box-sizing: border-box;
  width: max-content;
  max-width: min(340px, calc(100cqw - 32px));
  padding: 8px 18px 8px 8px;
  border: 1px solid color-mix(in srgb, var(--foreground, #18181b) 14%, transparent);
  border-radius: 24px;
  corner-shape: round;
  background: color-mix(in srgb, var(--card, #fff) 82%, transparent);
  -webkit-backdrop-filter: var(--glass-filter, blur(18px));
  backdrop-filter: var(--glass-filter, blur(18px));
  box-shadow: var(--glass-shadow, 0 8px 24px rgb(0 0 0 / 18%));
  color: var(--foreground, #18181b);
  font-size: 13px;
  line-height: 1.35;
}
.mx-notice--left { left: 16px; top: 50%; translate: 0 -50%; --_from: translateX(-16px); }
.mx-notice--right { right: 16px; top: 50%; translate: 0 -50%; --_from: translateX(16px); }
.mx-notice--top { top: 16px; left: 50%; translate: -50% 0; --_from: translateY(-16px); }
.mx-notice--bottom { bottom: 16px; left: 50%; translate: -50% 0; --_from: translateY(16px); }
.mx-notice__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 999px;
  corner-shape: round;
  background: var(--_c);
  color: var(--primary-foreground, #fff);
}
.mx-notice__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.mx-notice__main {
  font-weight: 600;
  overflow-wrap: anywhere;
}
.mx-notice__back {
  color: var(--muted-foreground, #71717a);
  font-size: 12px;
}
@media (prefers-reduced-transparency: reduce) {
  .mx-notice {
    background: var(--card, #fff);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}

.mx-hint-enter-active,
.mx-hint-leave-active {
  transition: opacity 0.18s linear;
}
.mx-hint-enter-from,
.mx-hint-leave-to {
  opacity: 0;
}
.mx-notice-enter-active,
.mx-notice-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}
.mx-notice-enter-from,
.mx-notice-leave-to {
  opacity: 0;
  transform: var(--_from);
}

/* reduced motion: nothing travels, grows or fills; it all only fades */
.mx-crossing--reduced .mx-glow { scale: none; }
.mx-crossing--reduced .mx-line { animation-name: mx-fill-fade; }
.mx-crossing--reduced .mx-label { animation: none; }
.mx-crossing--reduced .mx-notice-enter-from,
.mx-crossing--reduced .mx-notice-leave-to { transform: none; }
.mx-crossing--reduced .mp-cursor,
.mx-crossing--reduced .mp-cursor-enter-active,
.mx-crossing--reduced .mp-cursor-leave-active { transition: opacity 0.1s linear; }
.mx-crossing--reduced .mp-cursor__arrow { transition: none; }
.mx-crossing--reduced .mp-cursor__label,
.mx-crossing--reduced .mp-bubble { transition: opacity 150ms ease; }
.mx-crossing--reduced .mp-cursor[data-down] .mp-cursor__arrow { transform: none; }
@media (prefers-reduced-motion: reduce) {
  .mx-glow { scale: none !important; }
  .mx-line { animation-name: mx-fill-fade !important; }
  .mx-label { animation: none !important; }
  .mx-notice-enter-from,
  .mx-notice-leave-to { transform: none; }
}
</style>
