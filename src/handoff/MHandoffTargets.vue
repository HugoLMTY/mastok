<!--
  MHandoffTargets — the band of chips shown while a handoff is open (a drag from the handle, or `toggle`): one chip per
  target, with the icon of its form factor (`target.meta.form`: phone, tablet, desktop, tv), its name, a link mark for a
  `bridge` (a screen of another account; names that only differ by their end keep that end under the ellipsis), and its state (idle, over, sending, done, failed), and a Move / Copy switch.

  Dropping on a chip sends; a click on a chip sends (Alt-click copies). Keyboard: arrows (and Home / End) move between the
  chips, Enter sends, Escape closes. The band is absolutely positioned in the nearest positioned ancestor, top or bottom,
  inside the safe area. It is drawn above the dragged card (`MHandoffCard`): `z-index` is `--mh-z` + 2, the card's is
  `--mh-z` + 1 (this holds when they share a stacking context).

  With `modeSwitch` false the Move / Copy switch is not drawn: `MHandoffActions` (the mode chips) replaces it. The chips'
  labels still follow the mode.

  With `inline` the band is a plain flex row in the flow of its parent: no position, no surface of its own, `placement` is
  not used. `MHandoffBar` draws it that way inside its own pill. Everything else is the same (the chips, their states, the
  keyboard, the focus of the first chip when opened without a pointer).

  Props   handoff  drag (a controller to share; else the one provided by `MHandoff`, else one of its own)
          placement ('top' | 'bottom', default 'top')  modeSwitch (true)  inline (false)  texts
  Attributes  `data-gos-no-drag` and `data-gos-no-air`; every chip has `data-target` and `data-state`
  Place   `--mh-edge-top` / `--mh-edge-bottom` from the edge (each falls back to `--mh-edge`, 12px), plus the safe area.
-->
<template>
  <Transition name="mh-band" :css="!inline">
    <div
      v-if="ctl && ctl.active && targets.length > 0"
      ref="band"
      class="mh-band"
      :class="inline ? 'mh-band--inline' : `mh-band--${placement}`"
      role="group"
      :aria-label="t.bandLabel"
      v-bind="{ ...NOAIR, 'data-mh-band': '' }"
      @keydown="onKey"
    >
      <div ref="row" class="mh-band__chips" v-bind="{ 'data-more': more }" @scroll.passive="measure" @wheel="onWheel">
        <button
          v-for="tg in targets"
          :key="tg.id"
          :ref="(el) => ctl?.register(tg.id, el as HTMLElement | null)"
          type="button"
          class="mh-chip"
          :class="`mh-chip--${stateOf(tg.id)}`"
          v-bind="{ 'data-target': tg.id, 'data-state': stateOf(tg.id), 'data-kind': tg.kind, 'data-mode': ctl.modeOf(tg.id) }"
          :aria-label="labelOf(tg)"
          :aria-disabled="ctl.sending !== null && ctl.sending !== tg.id ? 'true' : undefined"
          @click="onChip($event, tg.id)"
        >
          <MHandoffIcon class="mh-chip__form" :name="formIcon(tg)" :size="20" />
          <MHandoffName class="mh-chip__name" :name="tg.name" :all="names" />
          <MHandoffIcon v-if="tg.kind === 'bridge'" class="mh-chip__bridge" name="link" :size="14" />
          <span v-if="tg.kind === 'bridge'" class="mh-sr">{{ t.bridgeMark }}</span>
          <span class="mh-chip__state" aria-hidden="true">
            <MHandoffIcon v-if="stateOf(tg.id) === 'done'" name="check" :size="16" />
            <MHandoffIcon v-else-if="stateOf(tg.id) === 'failed'" name="triangle-alert" :size="16" />
            <i v-else-if="stateOf(tg.id) === 'sending'" class="mh-chip__spin" />
          </span>
        </button>
      </div>

      <div v-if="modeSwitch" class="mh-switch" role="group" :aria-label="t.modeLabel">
        <button type="button" class="mh-switch__opt" :class="{ 'mh-switch__opt--on': ctl.mode === 'move' }" :aria-pressed="ctl.mode === 'move'" @click="ctl.setMode('move')">
          <MHandoffIcon name="arrow-right-left" :size="14" />{{ t.modeMove }}
        </button>
        <button type="button" class="mh-switch__opt" :class="{ 'mh-switch__opt--on': ctl.mode === 'copy' }" :aria-pressed="ctl.mode === 'copy'" @click="ctl.setMode('copy')">
          <MHandoffIcon name="copy" :size="14" />{{ t.modeCopy }}
        </button>
      </div>
      <span class="mh-sr" role="status">{{ status }}</span>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { MHandoffIcon } from './icon'
import MHandoffName from './MHandoffName.vue'
import { fillName, useMHandoffTexts, type MHandoffTexts } from './texts'
import { NOAIR, useHandoffPart } from './use'
import type { HandoffDrag } from './drag'
import type { HandoffLike, TargetLike } from './types'

const props = withDefaults(
  defineProps<{ handoff?: HandoffLike | null; drag?: HandoffDrag; placement?: 'top' | 'bottom'; modeSwitch?: boolean; inline?: boolean; texts?: Partial<MHandoffTexts> }>(),
  { placement: 'top', modeSwitch: true, inline: false },
)

const t = useMHandoffTexts(() => props.texts)
const { drag: ctl, targets } = useHandoffPart(props)
/** The names shown together: two that only differ by their end keep that end under the ellipsis (`splitNames`). */
const names = computed(() => targets.value.map((x) => x.name))
const band = ref<HTMLElement | null>(null)

// ---- a row with more chips than it has room for (a narrow bar): it scrolls, and says so ----
const row = ref<HTMLElement | null>(null)
/** Which ends of the row hide chips: they fade there. */
const more = ref<'none' | 'start' | 'end' | 'both'>('none')
function measure() {
  const el = row.value
  if (!el) { more.value = 'none'; return }
  const max = el.scrollWidth - el.clientWidth
  const x = Math.abs(el.scrollLeft)
  const start = max > 1 && x > 1, end = max > 1 && x < max - 1
  more.value = start && end ? 'both' : start ? 'start' : end ? 'end' : 'none'
}
/** A mouse wheel turns the row: there is no scrollbar and a wheel only scrolls down. */
function onWheel(e: WheelEvent) {
  const el = row.value
  if (!el || el.scrollWidth - el.clientWidth <= 1 || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
  e.preventDefault()
  el.scrollLeft += e.deltaY
  measure()
}
let sizes: ResizeObserver | null = null
watch(row, (el) => {
  sizes?.disconnect()
  sizes = null
  if (el && typeof ResizeObserver !== 'undefined') { sizes = new ResizeObserver(measure); sizes.observe(el) }
  measure()
}, { flush: 'post' })
watch(() => targets.value.length, () => { void nextTick(measure) })

/** During a drag, the pointer held near an end that hides chips turns the row, so every screen can be dropped on. */
const EDGE = 36, STEP = 8, EVERY = 16
let turning: ReturnType<typeof setInterval> | null = null
const stopTurning = () => { if (turning !== null) { clearInterval(turning); turning = null } }
/** Which way the pointer asks the row to turn: 1 towards its end, -1 towards its start, 0 not at all. */
function turnDir(): -1 | 0 | 1 {
  const d = ctl.value, el = row.value, p = d?.point
  if (!d || !el || !p || !d.dragging) return 0
  const r = el.getBoundingClientRect()
  if (p.y < r.top - 12 || p.y > r.bottom + 12) return 0
  const m = more.value
  if ((m === 'end' || m === 'both') && p.x >= r.right - EDGE && p.x <= r.right + 12) return 1
  if ((m === 'start' || m === 'both') && p.x <= r.left + EDGE && p.x >= r.left - 12) return -1
  return 0
}
function turn() {
  const dir = turnDir(), el = row.value, d = ctl.value
  if (dir === 0 || !el || !d || !d.point) { stopTurning(); return }
  el.scrollLeft += dir * STEP
  measure()
  d.move(d.point)                                         // the chip under the pointer changed without the pointer moving
}
watch(
  () => (ctl.value?.dragging ? ctl.value.point : null),
  () => {
    if (turnDir() === 0) stopTurning()
    else if (turning === null) turning = setInterval(turn, EVERY)
  },
)
onBeforeUnmount(() => { stopTurning(); sizes?.disconnect() })

const FORMS = { phone: 'smartphone', tablet: 'tablet', desktop: 'monitor', tv: 'tv' } as const
const formIcon = (tg: TargetLike) => {
  const form = tg.meta?.form
  return typeof form === 'string' && form in FORMS ? FORMS[form as keyof typeof FORMS] : FORMS.desktop
}

type ChipState = 'idle' | 'over' | 'sending' | 'done' | 'failed'
function stateOf(id: string): ChipState {
  const d = ctl.value
  if (!d) return 'idle'
  return d.states[id] ?? (d.over === id ? 'over' : 'idle')
}
// the mode this chip would be sent with (`modeFor` of the controller may force it, whatever the switch says)
const labelOf = (tg: TargetLike) => fillName(ctl.value?.modeOf(tg.id) === 'copy' ? t.value.copyTo : t.value.sendTo, tg.name)
/** What a screen reader hears when a chip changes state. */
const status = computed(() => {
  const d = ctl.value
  if (!d) return ''
  const tg = targets.value.find((x) => d.states[x.id] !== undefined)
  if (!tg) return ''
  const s = d.states[tg.id]
  return `${tg.name}: ${s === 'sending' ? t.value.stateSending : s === 'done' ? t.value.stateDone : t.value.stateFailed}`
})

function onChip(e: MouseEvent, id: string) {
  // Alt-click is a copy, as Alt during a drag
  void ctl.value?.send(id, e.altKey ? 'copy' : undefined)
}

const chips = () => [...(band.value?.querySelectorAll<HTMLElement>('.mh-chip') ?? [])]
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.preventDefault()
    ctl.value?.cancel()
    document.querySelector<HTMLElement>('[data-mh-handle]')?.focus()
    return
  }
  const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key as 'ArrowRight']
  const list = chips()
  const at = list.indexOf(e.target as HTMLElement)
  if (at < 0) return
  if (move !== undefined) list[(at + move + list.length) % list.length]?.focus()
  else if (e.key === 'Home') list[0]?.focus()
  else if (e.key === 'End') list[list.length - 1]?.focus()
  else return
  e.preventDefault()
}

// opened without a pointer (the handle clicked, Enter, a key): the first chip takes the focus. `immediate`: inside
// `MHandoffBar` the band is only mounted once the handoff is open.
watch(
  () => ctl.value?.active === true && ctl.value.dragging === false,
  async (keyboard) => {
    if (!keyboard) return
    await nextTick()
    chips()[0]?.focus()
  },
  { immediate: true },
)
</script>

<style>
.mh-band {
  --mh-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  position: absolute;
  left: 50%;
  z-index: calc(var(--mh-z, 40) + 2);
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: var(--mh-gap, 8px);
  max-width: calc(100% - 2 * var(--mh-edge, 12px));
  padding: 6px;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: var(--mh-radius, 22px);
  corner-shape: squircle;
  background: color-mix(in srgb, var(--card, #fff) 86%, transparent);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  box-shadow: var(--glass-shadow, 0 8px 28px rgb(0 0 0 / 18%));
  color: var(--foreground, #18181b);
  font-size: 14px;
  transform: translateX(-50%);
}
.mh-band--top {
  top: calc(var(--mh-edge-top, var(--mh-edge, 12px)) + env(safe-area-inset-top, 0px));
}
.mh-band--bottom {
  bottom: calc(var(--mh-edge-bottom, var(--mh-edge, 12px)) + env(safe-area-inset-bottom, 0px));
}
/* inline: a row in its parent's flow (the pill of `MHandoffBar`), with no surface of its own */
.mh-band.mh-band--inline {
  position: static;
  left: auto;
  z-index: auto;
  flex: 0 1 auto;
  min-width: 0;
  max-width: none;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: none;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  box-shadow: none;
  transform: none;
}
.mh-band__chips {
  --_fade: 28px;
  display: flex;
  min-width: 0;
  gap: var(--mh-gap, 8px);
  overflow-x: auto;
  scrollbar-width: none;
}
.mh-band__chips::-webkit-scrollbar {
  display: none;
}
/* chips hidden beyond an end: the row fades there */
.mh-band__chips[data-more='end'] {
  -webkit-mask-image: linear-gradient(to right, #000 calc(100% - var(--_fade)), transparent);
  mask-image: linear-gradient(to right, #000 calc(100% - var(--_fade)), transparent);
}
.mh-band__chips[data-more='start'] {
  -webkit-mask-image: linear-gradient(to left, #000 calc(100% - var(--_fade)), transparent);
  mask-image: linear-gradient(to left, #000 calc(100% - var(--_fade)), transparent);
}
.mh-band__chips[data-more='both'] {
  -webkit-mask-image: linear-gradient(to right, transparent, #000 var(--_fade), #000 calc(100% - var(--_fade)), transparent);
  mask-image: linear-gradient(to right, transparent, #000 var(--_fade), #000 calc(100% - var(--_fade)), transparent);
}
/* inline (the pill of `MHandoffBar`): chips give up room before the row scrolls, down to an icon and a few letters */
.mh-band--inline .mh-chip {
  flex: 0 1 auto;
  min-width: min(112px, 100%);
}
.mh-band--inline .mh-chip .mh-chip__name {
  min-width: 0;
}
.mh-band--inline .mh-chip > :not(.mh-chip__name) {
  flex: none;
}

.mh-chip {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  flex: none;
  gap: 8px;
  min-width: 48px;
  min-height: var(--mh-chip-h, 48px);
  padding: 0 14px;
  border: 1.5px solid transparent;
  border-radius: calc(var(--mh-radius, 22px) - 6px);
  corner-shape: squircle;
  background: color-mix(in srgb, var(--foreground, #18181b) 6%, transparent);
  color: inherit;
  font: inherit;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.18s var(--mh-ease);
}
@media (hover: hover) {
  .mh-chip:hover {
    background: color-mix(in srgb, var(--foreground, #18181b) 12%, transparent);
  }
}
.mh-chip[data-gos-air] {
  background: color-mix(in srgb, var(--foreground, #18181b) 12%, transparent);
}
.mh-chip:focus-visible,
.mh-switch__opt:focus-visible {
  outline: 2px solid var(--ring, #3d6be5);
  outline-offset: 2px;
}
.mh-chip[aria-disabled='true'] {
  opacity: 0.5;
  cursor: default;
}
.mh-chip .mh-chip__name {
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 14ch;
}
.mh-chip__bridge {
  opacity: 0.7;
}
.mh-chip__state {
  display: inline-grid;
  place-items: center;
  width: 16px;
  height: 16px;
}
.mh-chip__state:empty {
  display: none;
}
.mh-chip--over {
  background: var(--mh-fill, var(--primary, #3d6be5));
  color: var(--mh-ink, var(--primary-foreground, #fff));
  border-color: var(--mh-fill, var(--primary, #3d6be5));
  transform: scale(1.06);
}
.mh-chip--sending {
  border-color: var(--mh-fill, var(--primary, #3d6be5));
}
.mh-chip--done {
  background: color-mix(in srgb, var(--mh-ok, var(--chart-2, #16a34a)) 22%, transparent);
  border-color: var(--mh-ok, var(--chart-2, #16a34a));
}
.mh-chip--failed {
  background: color-mix(in srgb, var(--mh-bad, var(--destructive, #dc2626)) 16%, transparent);
  border-color: var(--mh-bad, var(--destructive, #dc2626));
}
.mh-chip__spin {
  width: 14px;
  height: 14px;
  box-sizing: border-box;
  border: 2px solid color-mix(in srgb, currentColor 30%, transparent);
  border-top-color: currentColor;
  border-radius: 50%;
  animation: mh-spin 0.8s linear infinite;
}

.mh-switch {
  display: inline-flex;
  flex: none;
  padding: 3px;
  border-radius: 14px;
  corner-shape: squircle;
  background: color-mix(in srgb, var(--foreground, #18181b) 8%, transparent);
}
.mh-switch__opt {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 42px;
  padding: 0 12px;
  border: 0;
  border-radius: 11px;
  corner-shape: squircle;
  background: transparent;
  color: var(--muted-foreground, #71717a);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.mh-switch__opt--on {
  background: var(--card, #fff);
  color: var(--foreground, #18181b);
  box-shadow: 0 1px 3px rgb(0 0 0 / 14%);
}

.mh-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.mh-band-enter-active,
.mh-band-leave-active {
  transition: opacity 0.2s ease, translate 0.24s var(--mh-ease, ease);
}
.mh-band--top.mh-band-enter-from,
.mh-band--top.mh-band-leave-to {
  opacity: 0;
  translate: 0 -10px;
}
.mh-band--bottom.mh-band-enter-from,
.mh-band--bottom.mh-band-leave-to {
  opacity: 0;
  translate: 0 10px;
}

@keyframes mh-spin {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .mh-band-enter-active,
  .mh-band-leave-active {
    transition: opacity 0.1s linear;
  }
  .mh-band-enter-from,
  .mh-band-leave-to {
    translate: none !important;
  }
  .mh-chip,
  .mh-switch__opt {
    transition: none;
  }
  .mh-chip--over {
    transform: none;
  }
  .mh-chip__spin {
    animation-duration: 2.4s;
  }
}
</style>
