<!--
  MHandoffEdges — the four edge glows of a view host, drawn on BOTH sides of a spatial handoff (a view dragged to a screen
  edge, `HandoffSpatialLike`).

  Source: while a drag is on, an edge that has an ONLINE placed neighbour shows a faint resting mark over the span that
  touches it, so the person sees where to go. When the card is in the zone of such an edge, a glow swells on it around
  `aim.pos` with an intensity from `aim.progress`, and a label ("Vers {name}") sits just inside the edge.
  Target: on `incoming`, my edge glows at `incoming.pos` and the incoming card (the thumbnail, else a plain card; the
  sender's name; a copy badge) peeks in, proportionally to `incoming.progress`.

  The continuous values (pos, progress) are written as CSS custom properties straight from the events: no re-render per
  pointer move. Only what changes rarely (the aimed edge, its name, the incoming card) is reactive. Everything moves with
  transform and opacity. Under reduced motion nothing travels or grows: the glow and the card only fade.

  The pointer over a chip of the `MHandoff` band above, over a mode chip (`MHandoffActions`), or over the pill or the
  handle of an `MHandoffBar`, means the bar wins: the edges do not aim then.

  Put it in a positioned container (absolutely positioned, `pointer-events: none`), above the view.

  Props   spatial (anything shaped like a HandoffSpatial)  color (any CSS colour, default the theme's primary)  texts
          drag (the chips controller, else the one provided by `MHandoff`)  reduced (force the reduced version)
  CSS     --mh-glow (colour), --mh-glow-size (120px), --mh-in-w (132px), --mh-label-gap (84px: how far the label
          stands from the pointer, the card's half height and a margin), --mh-z (40)
-->
<template>
  <div
    class="mh-edges"
    :class="{ 'mh-edges--reduced': reduced }"
    v-bind="{ ...NOAIR, 'data-drag': active ? '' : null }"
    :style="color ? { '--mh-glow': color } : undefined"
    aria-hidden="true"
  >
    <div v-for="e in EDGES" :key="e" class="mh-edge" :class="`mh-edge--${e}`" v-bind="{ 'data-edge': e }" :ref="(el) => setEdge(e, el as HTMLElement | null)">
      <span v-for="(m, i) in marks[e]" :key="i" class="mh-edge__mark" :style="{ '--mh-from': m.from, '--mh-to': m.to }" />
      <div class="mh-glow" :class="{ 'is-on': aimEdge === e }" />
      <div class="mh-edge__label" :class="{ 'is-on': aimEdge === e }">{{ aimEdge === e ? label : '' }}</div>
      <div class="mh-glow mh-glow--in" :class="{ 'is-on': incoming?.edge === e }" :ref="(el) => setIn(e, el as HTMLElement | null)" />
    </div>
    <div
      class="mh-in"
      v-bind="{ 'data-on': incoming ? '' : null, 'data-edge': incoming?.edge ?? 'left', 'data-mode': incoming?.mode ?? 'move' }"
      ref="inCard"
    >
      <div class="mh-in__card">
        <img v-if="incoming?.image" class="mh-in__img" :src="incoming.image" alt="" draggable="false" />
        <span v-else class="mh-in__face" />
        <span v-if="incoming?.mode === 'copy'" class="mh-in__badge"><MHandoffIcon name="copy" :size="14" /></span>
      </div>
      <p class="mh-in__name">{{ incomingLabel }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { MHandoffIcon } from './icon'
import { injectHandoffDrag, type HandoffDrag } from './drag'
import { useReducedMotion } from './motion'
import { fillName, useMHandoffTexts, type MHandoffTexts } from './texts'
import { NOAIR } from './use'
import type { AimLike, EdgeLike, HandoffSpatialLike, IncomingLike } from './spatial-types'

const props = withDefaults(
  defineProps<{ spatial?: HandoffSpatialLike | null; color?: string; texts?: Partial<MHandoffTexts>; drag?: HandoffDrag; reduced?: boolean }>(),
  { reduced: undefined },   // absent means "follow the system", not false
)

const EDGES: EdgeLike[] = ['left', 'right', 'top', 'bottom']
const t = useMHandoffTexts(() => props.texts)
const reduced = useReducedMotion(() => props.reduced)
const injected = injectHandoffDrag()
const chipsRef = computed(() => props.drag ?? injected)   // follows the prop
/** The pointer is over a chip of the band, a mode chip, or the bar itself (`drag.onSurface`): the bar wins, the edges do not aim. */
const onChip = () => (chipsRef.value?.over ?? null) !== null || (chipsRef.value?.overAction ?? null) !== null || chipsRef.value?.onSurface === true

const active = ref(false)                       // a drag is on (the resting marks show)
const aimEdge = ref<EdgeLike | null>(null)
const aimName = ref('')
const marks = ref<Record<EdgeLike, { from: number; to: number }[]>>({ left: [], right: [], top: [], bottom: [] })
const incoming = ref<{ id: string; edge: EdgeLike; name: string; image: string | null; mode: 'move' | 'copy'; note: boolean } | null>(null)
const inCard = ref<HTMLElement | null>(null)

const label = computed(() => fillName(t.value.edgeTo, aimName.value))
const incomingLabel = computed(() => {
  const inc = incoming.value
  if (!inc) return ''
  const copy = inc.mode === 'copy'
  const text = inc.note ? (copy ? t.value.incomingNoteCopy : t.value.incomingNoteMove) : copy ? t.value.incomingCopy : t.value.incomingMove
  return fillName(text, inc.name)
})

// the elements the continuous values are written on
const edgeEls: Partial<Record<EdgeLike, HTMLElement>> = {}
const inEls: Partial<Record<EdgeLike, HTMLElement>> = {}
const setEdge = (e: EdgeLike, el: HTMLElement | null) => { if (el) edgeEls[e] = el; else delete edgeEls[e] }
const setIn = (e: EdgeLike, el: HTMLElement | null) => { if (el) inEls[e] = el; else delete inEls[e] }
const num = (n: number) => String(Math.round(n * 1000) / 1000)
const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0))
const write = (el: HTMLElement | null | undefined, pos: number, progress: number) => {
  if (!el) return
  el.style.setProperty('--mh-pos', num(clamp01(pos)))
  el.style.setProperty('--mh-progress', num(clamp01(progress)))
}

let lastAim: AimLike | null = null
function applyAim(aim: AimLike | null) {
  if (!aim) { active.value = false; aimEdge.value = null; marks.value = { left: [], right: [], top: [], bottom: [] }; return }
  const edge = aim.edge && aim.target && !onChip() ? aim.edge : null
  if (edge && aim.target) { aimName.value = aim.target.name; write(edgeEls[edge], aim.pos, aim.progress) }
  aimEdge.value = edge
}
function onAim(aim: AimLike | null) {
  lastAim = aim
  if (aim && !active.value) {
    active.value = true
    const next: Record<EdgeLike, { from: number; to: number }[]> = { left: [], right: [], top: [], bottom: [] }
    for (const n of props.spatial?.neighbours() ?? []) if (n.peer !== null) next[n.edge].push({ from: n.from, to: n.to })
    marks.value = next
  }
  applyAim(aim)
}
function onIncoming(inc: IncomingLike | null) {
  if (!inc) { incoming.value = null; return }
  const cur = incoming.value
  const note = inc.kind === 'note'
  if (!cur || cur.id !== inc.id || cur.edge !== inc.edge || cur.name !== inc.from.name || cur.image !== inc.image || cur.mode !== inc.mode || cur.note !== note) {
    incoming.value = { id: inc.id, edge: inc.edge, name: inc.from.name, image: inc.image, mode: inc.mode, note }
  }
  write(inEls[inc.edge], inc.pos, inc.progress)
  write(inCard.value, inc.pos, inc.progress)
}

watch(
  () => props.spatial,
  (s, _o, onCleanup) => {
    if (!s) return
    const offs = [s.on('aim', onAim), s.on('incoming', onIncoming)]
    onCleanup(() => { offs.forEach((off) => off()); lastAim = null; active.value = false; aimEdge.value = null; incoming.value = null })
  },
  { immediate: true },
)
watch(onChip, () => { if (lastAim) applyAim(lastAim) })
onBeforeUnmount(() => { lastAim = null })
</script>

<style>
.mh-edges {
  --mh-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --_c: var(--mh-glow, var(--primary, #3b82f6));
  --_len: min(60cqh, 340px);
  --_in-h: calc(var(--mh-in-w, 132px) * 0.75 + 32px);
  position: absolute;
  inset: 0;
  z-index: var(--mh-z, 40);
  container-type: size;
  overflow: hidden;
  pointer-events: none;
}
.mh-edge {
  position: absolute;
  inset: 0;
}

/* resting marks: where a screen is, while a drag is on */
.mh-edge__mark {
  position: absolute;
  border-radius: 3px;
  background: var(--_c);
  opacity: 0;
  transition: opacity 0.2s ease;
}
.mh-edges[data-drag] .mh-edge__mark {
  opacity: 0.42;
}
.mh-edge--left .mh-edge__mark,
.mh-edge--right .mh-edge__mark {
  top: calc(var(--mh-from) * 100%);
  height: max(28px, calc((var(--mh-to) - var(--mh-from)) * 100%));
  width: 3px;
}
.mh-edge--left .mh-edge__mark { left: 0; border-radius: 0 3px 3px 0; }
.mh-edge--right .mh-edge__mark { right: 0; border-radius: 3px 0 0 3px; }
.mh-edge--top .mh-edge__mark,
.mh-edge--bottom .mh-edge__mark {
  left: calc(var(--mh-from) * 100%);
  width: max(28px, calc((var(--mh-to) - var(--mh-from)) * 100%));
  height: 3px;
}
.mh-edge--top .mh-edge__mark { top: 0; border-radius: 0 0 3px 3px; }
.mh-edge--bottom .mh-edge__mark { bottom: 0; border-radius: 3px 3px 0 0; }

/* the glow: a blob on the edge, at --mh-pos along it, as strong as --mh-progress */
.mh-glow {
  position: absolute;
  opacity: 0;
  will-change: transform, opacity;
  transition: opacity 0.16s linear;
  --_p: var(--mh-progress, 0);
}
.mh-glow.is-on {
  opacity: calc(0.3 + 0.7 * var(--_p));
}
.mh-edge--left .mh-glow,
.mh-edge--right .mh-glow {
  top: 0;
  width: var(--mh-glow-size, 120px);
  height: var(--_len);
  margin-top: calc(var(--_len) / -2);
  translate: 0 calc(var(--mh-pos, 0.5) * 100cqh);
  scale: calc(0.5 + 0.5 * var(--_p)) 1;
  mask-image: linear-gradient(180deg, transparent, #000 30%, #000 70%, transparent);
}
.mh-edge--left .mh-glow {
  left: 0;
  transform-origin: 0 50%;
  background:
    linear-gradient(90deg, var(--_c) 0 3px, transparent 3px),
    radial-gradient(farthest-side at 0 50%, color-mix(in srgb, var(--_c) 88%, transparent), transparent);
}
.mh-edge--right .mh-glow {
  right: 0;
  transform-origin: 100% 50%;
  background:
    linear-gradient(270deg, var(--_c) 0 3px, transparent 3px),
    radial-gradient(farthest-side at 100% 50%, color-mix(in srgb, var(--_c) 88%, transparent), transparent);
}
.mh-edge--top .mh-glow,
.mh-edge--bottom .mh-glow {
  left: 0;
  height: var(--mh-glow-size, 120px);
  width: var(--_len);
  margin-left: calc(var(--_len) / -2);
  translate: calc(var(--mh-pos, 0.5) * 100cqw) 0;
  scale: 1 calc(0.5 + 0.5 * var(--_p));
  mask-image: linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent);
}
.mh-edge--top .mh-glow {
  top: 0;
  transform-origin: 50% 0;
  background:
    linear-gradient(180deg, var(--_c) 0 3px, transparent 3px),
    radial-gradient(farthest-side at 50% 0, color-mix(in srgb, var(--_c) 88%, transparent), transparent);
}
.mh-edge--bottom .mh-glow {
  bottom: 0;
  transform-origin: 50% 100%;
  background:
    linear-gradient(0deg, var(--_c) 0 3px, transparent 3px),
    radial-gradient(farthest-side at 50% 100%, color-mix(in srgb, var(--_c) 88%, transparent), transparent);
}
@supports not (width: 1cqw) {
  .mh-edge--left .mh-glow, .mh-edge--right .mh-glow { translate: none; top: calc(var(--mh-pos, 0.5) * 100%); }
  .mh-edge--top .mh-glow, .mh-edge--bottom .mh-glow { translate: none; left: calc(var(--mh-pos, 0.5) * 100%); }
}

/* the label of the aimed screen, just inside the edge */
.mh-edge__label {
  position: absolute;
  max-width: min(180px, 60cqw);
  padding: 6px 12px;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: 14px;
  background: color-mix(in srgb, var(--card, #fff) 90%, transparent);
  box-shadow: var(--glass-shadow, 0 4px 18px rgb(0 0 0 / 14%));
  color: var(--foreground, #18181b);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0;
  transition: opacity 0.16s linear;
}
.mh-edge__label.is-on {
  opacity: 1;
}
.mh-edge--left .mh-edge__label,
.mh-edge--right .mh-edge__label {
  top: 0;
  /* above the card under the pointer (it is centred on the pointer and drawn over the label) */
  translate: 0 calc(clamp(24px, var(--mh-pos, 0.5) * 100cqh - var(--mh-label-gap, 84px), 100cqh - 24px) - 50%);
}
.mh-edge--left .mh-edge__label { left: 14px; }
.mh-edge--right .mh-edge__label { right: 14px; }
.mh-edge--top .mh-edge__label,
.mh-edge--bottom .mh-edge__label {
  left: 0;
  /* beside the card under the pointer */
  translate: clamp(14px, calc(var(--mh-pos, 0.5) * 100cqw + var(--mh-label-gap, 84px)), calc(100cqw - 194px)) 0;
}
.mh-edge--top .mh-edge__label { top: 14px; }
.mh-edge--bottom .mh-edge__label { bottom: 14px; }

/* the incoming card: peeks in from my edge, in proportion to the progress */
.mh-in {
  --_k: calc(var(--mh-progress, 0) * 0.92 - 1);
  position: absolute;
  width: var(--mh-in-w, 132px);
  display: flex;
  flex-direction: column;
  margin: 0;
  opacity: 0;
  will-change: transform, opacity;
  transition: opacity 0.18s linear, transform 0.09s linear;
}
.mh-in[data-on] {
  opacity: 1;
}
.mh-in[data-edge='left'] {
  left: 0;
  top: 0;
  transform: translate(calc(var(--_k) * 100%), calc(clamp(var(--_in-h) / 2, var(--mh-pos, 0.5) * 100cqh, 100cqh - var(--_in-h) / 2) - 50%));
}
.mh-in[data-edge='right'] {
  right: 0;
  top: 0;
  transform: translate(calc(var(--_k) * -100%), calc(clamp(var(--_in-h) / 2, var(--mh-pos, 0.5) * 100cqh, 100cqh - var(--_in-h) / 2) - 50%));
}
.mh-in[data-edge='top'] {
  top: 0;
  left: 0;
  transform: translate(calc(clamp(var(--mh-in-w, 132px) / 2, var(--mh-pos, 0.5) * 100cqw, 100cqw - var(--mh-in-w, 132px) / 2) - 50%), calc(var(--_k) * 100%));
}
.mh-in[data-edge='bottom'] {
  bottom: 0;
  left: 0;
  transform: translate(calc(clamp(var(--mh-in-w, 132px) / 2, var(--mh-pos, 0.5) * 100cqw, 100cqw - var(--mh-in-w, 132px) / 2) - 50%), calc(var(--_k) * -100%));
}
.mh-in__card {
  position: relative;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: 14px;
  corner-shape: squircle;
  background: var(--card, #fff);
  box-shadow: var(--glass-shadow, 0 6px 22px rgb(0 0 0 / 22%));
}
.mh-in__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.mh-in__face {
  position: absolute;
  inset: 10px;
  border-radius: 8px;
  background:
    linear-gradient(var(--muted, #e4e4e7) 0 0) 0 0 / 60% 8px no-repeat,
    linear-gradient(var(--muted, #e4e4e7) 0 0) 0 18px / 100% 8px no-repeat,
    linear-gradient(var(--muted, #e4e4e7) 0 0) 0 34px / 80% 8px no-repeat;
}
.mh-in__badge {
  position: absolute;
  top: 6px;
  right: 6px;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 999px;
  background: var(--_c);
  color: var(--primary-foreground, #fff);
}
.mh-in__name {
  align-self: center;
  width: max-content;
  max-width: 220px;
  margin: 6px 0 0;
  padding: 0 4px;
  overflow: hidden;
  color: var(--foreground, #18181b);
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-shadow: 0 1px 6px color-mix(in srgb, var(--background, #fff) 80%, transparent);
}

/* the name stays on the visible side of the card */
.mh-in[data-edge='left'] .mh-in__name { align-self: flex-start; padding-left: 36px; }
.mh-in[data-edge='right'] .mh-in__name { align-self: flex-end; padding-right: 36px; }

/* reduced motion: nothing travels or grows, the glow and the card only fade */
.mh-edges--reduced .mh-glow { scale: none; transition-duration: 0.1s; }
.mh-edges--reduced .mh-in { --_k: -0.2; opacity: 0; transition: opacity 0.1s linear; }
.mh-edges--reduced .mh-in[data-on] { opacity: var(--mh-progress, 0); }
@media (prefers-reduced-motion: reduce) {
  .mh-glow { scale: none; transition-duration: 0.1s; }
  .mh-in { --_k: -0.2; transition: opacity 0.1s linear; }
  .mh-in[data-on] { opacity: var(--mh-progress, 0); }
}
</style>
