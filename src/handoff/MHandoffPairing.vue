<!--
  MHandoffPairing — the card a person sees while two screens are being placed side by side by dragging a view across
  (`HandoffSpatial` pairing of gesture-os): "Placer « Écran B » à droite de cet écran ?", a small plan with both screens
  drawn to scale (this one highlighted, the seam between them), a note when a screen already on the plan would move, a thin
  countdown, and "Accepter" / "Refuser". Either screen can answer, the answer closes the card on both. After an answer the
  card says so for about 2 s ("Écrans placés" / "Placement refusé"); an expiry says nothing and just goes away.
  While my drag has left through an edge with nobody behind it and no proposal is open, a small hint chip near that edge
  says to continue on the other screen (`hint`).

  Semantics: the card is a `role="group"` named by its title; nothing takes the focus (a drag may be going on), the buttons
  are reachable by Tab, and Escape with the focus inside the card declines. A visually hidden `role="status"` line
  announces the proposal, the answer and the hint politely. The plan and the countdown are decorative (`aria-hidden`).
  Under the plan the two names are listed (this screen's with the plan's highlight): two names that only differ by their
  end ("Browser on Machine · 12" / "· 34") keep that end visible, the beginning takes the ellipsis (`splitNames`), the full
  name is the `title` and the text of the element. The plan's own labels keep the end too.

  Props   spatial (anything with `pairing`, `acceptPairing`, `declinePairing`, `on('pairing')`; none of it is required)
          ttl (ms, default 15000)  hint (default true)  placement ('left' | 'right' | 'top' | 'bottom' | 'center', default:
          the edge where the other screen would sit)  texts  reduced
  Emits   accept (id)  decline (id)  end (phase: 'accepted' | 'declined' | 'expired')
  Slot    default: replaces the card and the hint, receives the state of `useHandoffPairing` (refs unwrapped) plus
          `accept` and `decline`
  Absolutely positioned over the nearest positioned ancestor, inside the safe area (`--mh-edge`, `--mh-z`).
-->
<template>
  <div class="mh-pair" :class="[`mh-pair--${place}`, { 'mh-pair--reduced': reduced }]" v-bind="NOAIR">
    <p class="mh-pair__live" role="status" aria-live="polite" aria-atomic="true">{{ announce }}</p>
    <slot v-bind="slotProps">
      <Transition name="mh-pair">
        <section
          v-if="p.proposal.value"
          :key="p.proposal.value.id"
          class="mh-pair__card"
          role="group"
          :aria-labelledby="`${uid}-title`"
          v-bind="{ 'data-pairing': p.proposal.value.id, 'data-side': p.side.value ?? '' }"
          @keydown.esc.stop="decline"
        >
          <p :id="`${uid}-title`" class="mh-pair__title">{{ title }}</p>
          <svg v-if="plan" class="mh-pair__plan" :viewBox="`0 0 ${PLAN_W} ${PLAN_H}`" aria-hidden="true" focusable="false">
            <g v-for="r in plan.rects" :key="r.device" class="mh-pair__screen" :class="{ 'mh-pair__screen--me': r.me }">
              <rect
                class="mh-pair__rect"
                :class="{ 'mh-pair__rect--me': r.me }"
                :x="r.x" :y="r.y" :width="r.w" :height="r.h" rx="3"
                v-bind="{ 'data-device': r.device, 'data-me': r.me ? '' : undefined }"
              />
              <text class="mh-pair__label" :x="r.x + r.w / 2" :y="r.y + r.h / 2" text-anchor="middle" dominant-baseline="central">{{ r.label }}</text>
            </g>
            <line v-if="plan.seam" class="mh-pair__seam" :x1="plan.seam.x1" :y1="plan.seam.y1" :x2="plan.seam.x2" :y2="plan.seam.y2" />
          </svg>
          <ul v-if="plan" class="mh-pair__names" v-bind="{ 'data-names': '' }">
            <li v-for="r in plan.rects" :key="r.device" class="mh-pair__who" :class="{ 'mh-pair__who--me': r.me }" v-bind="{ 'data-who': r.device }">
              <i class="mh-pair__swatch" aria-hidden="true" />
              <MHandoffName class="mh-pair__name" :name="r.name" :all="plan.names" />
            </li>
          </ul>
          <p v-if="moveNote" class="mh-pair__note">{{ moveNote }}</p>
          <div class="mh-pair__time" aria-hidden="true"><i class="mh-pair__bar" :style="{ transform: `scaleX(${p.remaining.value})` }" /></div>
          <div class="mh-pair__actions">
            <button type="button" class="mh-pair__btn mh-pair__btn--yes" @click="accept" v-bind="{ 'data-accept': '' }">{{ t.pairAccept }}</button>
            <button type="button" class="mh-pair__btn" @click="decline" v-bind="{ 'data-decline': '' }">{{ t.pairDecline }}</button>
          </div>
        </section>
        <p v-else-if="p.outcome.value && p.outcome.value !== 'expired'" :key="`o-${p.outcome.value}`" class="mh-pair__done" v-bind="{ 'data-outcome': p.outcome.value }">
          <MHandoffIcon :name="p.outcome.value === 'accepted' ? 'check' : 'x'" :size="16" />
          <span>{{ p.outcome.value === 'accepted' ? t.pairAccepted : t.pairDeclined }}</span>
        </p>
      </Transition>
      <Transition name="mh-pair">
        <p v-if="hintShown && p.exit.value" class="mh-pair__hint" :class="`mh-pair__hint--${p.exit.value.edge}`" :style="{ '--mh-pair-pos': p.exit.value.pos }" v-bind="{ 'data-hint': p.exit.value.edge }">
          {{ t.pairHint }}
        </p>
      </Transition>
    </slot>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { MHandoffIcon } from './icon'
import MHandoffName from './MHandoffName.vue'
import { clipName, splitNames } from './names'
import { useReducedMotion } from './motion'
import { useHandoffPairing } from './pairing'
import type { PairingOutcome, PairingSpatialLike } from './pairing-types'
import type { NameSplit } from './names'
import type { EdgeLike } from './spatial-types'
import { fillName, useMHandoffTexts, type MHandoffTexts } from './texts'
import { NOAIR } from './use'

const props = withDefaults(
  defineProps<{
    spatial?: PairingSpatialLike | null
    ttl?: number
    hint?: boolean
    placement?: EdgeLike | 'center'
    texts?: Partial<MHandoffTexts>
    reduced?: boolean
  }>(),
  { spatial: null, ttl: 15000, hint: true, placement: undefined, texts: undefined, reduced: undefined },
)
const emit = defineEmits<{ (e: 'accept', id: string): void; (e: 'decline', id: string): void; (e: 'end', phase: PairingOutcome): void }>()

const uid = useId()
const t = useMHandoffTexts(() => props.texts)
const reduced = useReducedMotion(() => props.reduced)
const p = useHandoffPairing(() => props.spatial, { ttl: () => props.ttl })

// the edge the card sits at is kept after the answer, so the confirmation stays where the card was
const lastSide = ref<EdgeLike | null>(null)
watch(() => p.side.value, (s) => { if (s) lastSide.value = s }, { immediate: true })
const place = computed(() => props.placement ?? p.side.value ?? lastSide.value ?? p.exit.value?.edge ?? 'center')

watch(() => p.outcome.value, (o) => { if (o) emit('end', o) })

const TITLE: Record<EdgeLike, keyof MHandoffTexts> = { right: 'pairTitleRight', left: 'pairTitleLeft', top: 'pairTitleTop', bottom: 'pairTitleBottom' }
const title = computed(() => (p.proposal.value && p.other.value && p.side.value ? fillName(t.value[TITLE[p.side.value]], p.other.value.name) : ''))
const moveNote = computed(() => {
  const m = p.moved.value
  if (!m) return ''
  return m.device === p.me.value?.device ? t.value.pairMovesSelf : fillName(t.value.pairMovesOther, m.name)
})
const hintShown = computed(() => props.hint && !p.proposal.value)
const announce = computed(() =>
  p.proposal.value
    ? [title.value, moveNote.value].filter(Boolean).join('. ')
    : p.outcome.value === 'accepted' ? t.value.pairAccepted
    : p.outcome.value === 'declined' ? t.value.pairDeclined
    : hintShown.value && p.exit.value ? t.value.pairHint
    : '',
)

function accept() {
  const id = p.proposal.value?.id
  if (id === undefined) return
  p.accept()
  emit('accept', id)
}
function decline() {
  const id = p.proposal.value?.id
  if (id === undefined) return
  p.decline()
  emit('decline', id)
}

// ---- the mini plan: both rectangles to scale in a fixed box
const PLAN_W = 240
const PLAN_H = 96
const PAD = 8
const CHAR = 6.2

const clip = (split: NameSplit, width: number): string => clipName(split, Math.floor((width - 8) / CHAR))

const plan = computed(() => {
  const prop = p.proposal.value
  if (!prop) return null
  const parties = [prop.from, prop.to].filter((x) => prop.rects[x.device])
  if (parties.length === 0) return null
  const rs = parties.map((x) => ({ party: x, r: prop.rects[x.device]! }))
  const x0 = Math.min(...rs.map((o) => o.r.x))
  const y0 = Math.min(...rs.map((o) => o.r.y))
  const bw = Math.max(1, Math.max(...rs.map((o) => o.r.x + o.r.width)) - x0)
  const bh = Math.max(1, Math.max(...rs.map((o) => o.r.y + o.r.height)) - y0)
  const k = Math.min((PLAN_W - 2 * PAD) / bw, (PLAN_H - 2 * PAD) / bh)
  const ox = (PLAN_W - bw * k) / 2
  const oy = (PLAN_H - bh * k) / 2
  const px = (v: number) => ox + (v - x0) * k
  const py = (v: number) => oy + (v - y0) * k
  const names = rs.map(({ party }) => party.name)
  const splits = splitNames(names)
  const rects = rs.map(({ party, r }, i) => {
    const w = r.width * k
    return { device: party.device, name: party.name, me: party.device === p.me.value?.device, x: px(r.x), y: py(r.y), w, h: r.height * k, label: clip(splits[i]!, w) }
  })
  let seam: { x1: number; y1: number; x2: number; y2: number } | null = null
  if (rs.length === 2) {
    const [a, b] = [rs[0]!.r, rs[1]!.r]
    const EPS = 1
    const ys = [Math.max(a.y, b.y), Math.min(a.y + a.height, b.y + b.height)] as const
    const xs = [Math.max(a.x, b.x), Math.min(a.x + a.width, b.x + b.width)] as const
    const vx = Math.abs(a.x + a.width - b.x) <= EPS ? b.x : Math.abs(b.x + b.width - a.x) <= EPS ? a.x : null
    const hy = Math.abs(a.y + a.height - b.y) <= EPS ? b.y : Math.abs(b.y + b.height - a.y) <= EPS ? a.y : null
    if (vx !== null && ys[1] > ys[0]) seam = { x1: px(vx), y1: py(ys[0]), x2: px(vx), y2: py(ys[1]) }
    else if (hy !== null && xs[1] > xs[0]) seam = { x1: px(xs[0]), y1: py(hy), x2: px(xs[1]), y2: py(hy) }
  }
  return { rects, seam, names }
})

const slotProps = computed(() => ({
  proposal: p.proposal.value,
  me: p.me.value,
  other: p.other.value,
  side: p.side.value,
  moved: p.moved.value,
  remaining: p.remaining.value,
  outcome: p.outcome.value,
  exit: p.exit.value,
  accept,
  decline,
}))
</script>

<style>
.mh-pair {
  --mh-pair-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  position: absolute;
  inset: 0;
  z-index: var(--mh-z, 40);
  padding: calc(var(--mh-edge, 12px) + env(safe-area-inset-top, 0px)) calc(var(--mh-edge, 12px) + env(safe-area-inset-right, 0px))
    calc(var(--mh-edge, 12px) + env(safe-area-inset-bottom, 0px)) calc(var(--mh-edge, 12px) + env(safe-area-inset-left, 0px));
  box-sizing: border-box;
  display: grid;
  pointer-events: none;
}
.mh-pair--left { place-items: center start; }
.mh-pair--right { place-items: center end; }
.mh-pair--top { place-items: start center; }
.mh-pair--bottom { place-items: end center; }
.mh-pair--center { place-items: center; }
.mh-pair > * {
  grid-area: 1 / 1;
}
.mh-pair__live {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.mh-pair__card,
.mh-pair__done,
.mh-pair__hint {
  box-sizing: border-box;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  background: color-mix(in srgb, var(--card, #fff) 94%, transparent);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  box-shadow: var(--glass-shadow, 0 6px 22px rgb(0 0 0 / 18%));
  color: var(--foreground, #18181b);
  pointer-events: auto;
}
.mh-pair__card {
  display: grid;
  gap: 10px;
  width: min(var(--mh-pair-w, 300px), 100%);
  padding: 12px 14px 14px;
  border-radius: 18px;
  corner-shape: squircle;
  font-size: 14px;
}
.mh-pair__title {
  margin: 0;
  font-weight: 600;
  line-height: 1.3;
}
.mh-pair__plan {
  display: block;
  width: 100%;
  height: auto;
  max-height: var(--mh-pair-plan-h, 96px);
}
.mh-pair__rect {
  fill: color-mix(in srgb, var(--muted-foreground, #71717a) 14%, transparent);
  stroke: color-mix(in srgb, var(--muted-foreground, #71717a) 60%, transparent);
  stroke-width: 1.25;
}
.mh-pair__rect--me {
  fill: color-mix(in srgb, var(--mh-fill, var(--primary, #3d6be5)) 22%, transparent);
  stroke: var(--mh-fill, var(--primary, #3d6be5));
  stroke-width: 2;
}
.mh-pair__label {
  fill: var(--foreground, #18181b);
  font-size: 11px;
  font-weight: 600;
  pointer-events: none;
}
.mh-pair__seam {
  stroke: var(--mh-ok, var(--chart-2, #16a34a));
  stroke-width: 3;
  stroke-linecap: round;
}
.mh-pair__names {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
}
.mh-pair__who {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.mh-pair__swatch {
  flex: none;
  width: 10px;
  height: 10px;
  border: 1.5px solid color-mix(in srgb, var(--muted-foreground, #71717a) 60%, transparent);
  border-radius: 3px;
  background: color-mix(in srgb, var(--muted-foreground, #71717a) 14%, transparent);
}
.mh-pair__who--me .mh-pair__swatch {
  border-color: var(--mh-fill, var(--primary, #3d6be5));
  background: color-mix(in srgb, var(--mh-fill, var(--primary, #3d6be5)) 22%, transparent);
}
.mh-pair__who--me .mh-pair__name {
  font-weight: 600;
}
.mh-pair__note {
  margin: 0;
  color: var(--muted-foreground, #71717a);
  font-size: 13px;
  line-height: 1.3;
}
.mh-pair__time {
  height: 3px;
  border-radius: 2px;
  background: color-mix(in srgb, var(--border, #d4d4d8) 70%, transparent);
  overflow: hidden;
}
.mh-pair__bar {
  display: block;
  height: 100%;
  background: var(--mh-fill, var(--primary, #3d6be5));
  transform-origin: left center;
  transition: transform 0.12s linear;
}
.mh-pair__actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
.mh-pair__btn {
  flex: 1 1 0;
  min-width: 96px;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--border, #d4d4d8);
  border-radius: 12px;
  background: var(--card, #fff);
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.mh-pair__btn--yes {
  border-color: transparent;
  background: var(--mh-fill, var(--primary, #3d6be5));
  color: var(--mh-ink, var(--primary-foreground, #fff));
}
.mh-pair__btn:focus-visible {
  outline: 2px solid var(--ring, #3d6be5);
  outline-offset: 2px;
}
.mh-pair__done,
.mh-pair__hint {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  margin: 0;
  padding: 10px 16px;
  border-radius: 16px;
  corner-shape: squircle;
  font-size: 14px;
  font-weight: 500;
}
.mh-pair__done svg {
  color: var(--mh-ok, var(--chart-2, #16a34a));
}
.mh-pair__done[data-outcome='declined'] svg {
  color: var(--muted-foreground, #71717a);
}
/* the hint sits at the edge the drag left through, at the 0..1 position along it */
.mh-pair__hint {
  position: absolute;
  pointer-events: none;
  max-width: min(240px, 100%);
  line-height: 1.3;
}
.mh-pair__hint--left,
.mh-pair__hint--right {
  top: clamp(28px, calc(var(--mh-pair-pos, 0.5) * 100%), calc(100% - 28px));
  translate: 0 -50%;
}
.mh-pair__hint--left { left: calc(var(--mh-edge, 12px) + env(safe-area-inset-left, 0px)); }
.mh-pair__hint--right { right: calc(var(--mh-edge, 12px) + env(safe-area-inset-right, 0px)); }
.mh-pair__hint--top,
.mh-pair__hint--bottom {
  left: clamp(124px, calc(var(--mh-pair-pos, 0.5) * 100%), calc(100% - 124px));
  translate: -50% 0;
}
.mh-pair__hint--top { top: calc(var(--mh-edge, 12px) + env(safe-area-inset-top, 0px)); }
.mh-pair__hint--bottom { bottom: calc(var(--mh-edge, 12px) + env(safe-area-inset-bottom, 0px)); }
.mh-pair-enter-active,
.mh-pair-leave-active {
  transition: opacity 0.2s ease, scale 0.24s var(--mh-pair-ease);
}
.mh-pair-enter-from,
.mh-pair-leave-to {
  opacity: 0;
  scale: 0.96;
}
.mh-pair--reduced .mh-pair-enter-active,
.mh-pair--reduced .mh-pair-leave-active {
  transition: opacity 0.1s linear;
}
.mh-pair--reduced .mh-pair-enter-from,
.mh-pair--reduced .mh-pair-leave-to {
  scale: none;
}
.mh-pair--reduced .mh-pair__bar {
  transition: none;
}
@media (prefers-reduced-motion: reduce) {
  .mh-pair-enter-active,
  .mh-pair-leave-active {
    transition: opacity 0.1s linear;
  }
  .mh-pair-enter-from,
  .mh-pair-leave-to {
    scale: none;
  }
  .mh-pair__bar {
    transition: none;
  }
}
</style>
