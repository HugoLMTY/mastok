<!--
  MHandoffActions — the mode chips: two floating chips, "Copier" (Lucide `copy`) then "Envoyer" (Lucide `send`), shown while
  the handoff is open (`ctl.active`) and there is at least one target. They CHOOSE HOW the next send is made (`ctl.setMode`:
  they replace the Move / Copy switch of the band, see `MHandoffTargets` `modeSwitch`) and NEVER send: the send is still a
  click or a drop on a chip of the band, a screen edge, or the keyboard. Choosing a chip leaves the band open.

  The active chip is the one whose mode is `ctl.mode` (so it also follows Alt held during a drag, and a `setMode` from
  outside): it is drawn filled (`--mh-fill` / `--mh-ink`) and has `data-active` and `aria-checked="true"`. The mode is
  sticky: it stays when the band closes and opens again. A mode that no target can receive (`ctl.modeOf(target, mode)`
  would change it for every target, e.g. `modeFor` forcing a copy) is not offered; when a single chip remains it is drawn
  active whatever `ctl.mode` is (the controller's `modeFor` decides at the send anyway).

  Ways to choose a chip
    - hold: the pointer stays on the chip for `holdMs` (default 700; 0 or false turns it off), both while dragging from the
      handle (`ctl.overAction`) and by a plain hover of a mouse or a pen (`pointerType !== 'touch'`). The chip shows the
      progress (`data-holding`, `--mh-hold: 0..1`): a ring fills clockwise from the top (`--mh-hold-w`, 4px, in
      `--mh-hold-color`, the chip's text colour by default); leaving cancels and the ring drains in 0.45 s; one choice per
      entry. Holding the chip that is already active does nothing (no hold, no ring). A drag can go on from the chip to a
      chip of the band, where the drop sends in the mode just chosen.
    - click or tap: at once. A drop on the chip at the end of a drag: at once (the controller's `end`).
    - keyboard: a radio group (`role="radiogroup"`, real `<button role="radio">`, roving tabindex: the active chip is the
      tab stop). Arrows choose the other chip and move the focus to it; Space and Enter choose the focused one; Escape
      closes the handoff and gives the focus back to the handle. The component never takes the focus by itself (the band does).
  While a send is in progress (`ctl.sending`) the chips are `aria-disabled`: no hold, no click effect.

  With `inline` the chips are a compact segmented control in the flow of their parent (no position of their own,
  `placement` is not used, no label under `data-compact`): `MHandoffBar` draws them that way inside its own pill.
  `order` is the order of the chips (default Copier then Envoyer).

  Props   handoff  drag (a controller to share; else the one provided by `MHandoff`, else one of its own)
          placement ('top' | 'bottom', default 'bottom')  holdMs (700)  inline (false)  order (['copy', 'move'])
          compact (false: with `inline`, icons only; the label stays the accessible name)  texts
  Attributes  `data-gos-no-drag` and `data-gos-no-air`; `data-mh-actions` on the group; each chip has `data-action`
          (`copy` | `move`), `data-active`, `data-holding`, `data-over`; `--mh-hold` (0..1) on a chip being held.
  Place   centred, `--mh-edge-bottom` / `--mh-edge-top` from the edge (each falls back to `--mh-edge`, 12px), plus the safe
          area: an app with a bar along that edge sets the one variable and the band, the chips and the notice follow.
  Stacking  `z-index` is `--mh-z` + 2, above the dragged card (`MHandoffCard`, `--mh-z` + 1): a card passes beneath the chips
          and their labels stay readable (this holds when they share a stacking context).
-->
<template>
  <Transition name="mh-actions" :css="!inline">
    <div
      v-if="ctl && ctl.active && targets.length > 0"
      ref="root"
      class="mh-actions"
      :class="inline ? 'mh-actions--inline' : `mh-actions--${placement}`"
      role="radiogroup"
      :aria-label="t.actionsLabel"
      v-bind="{ ...NOAIR, 'data-mh-actions': '', 'data-compact': inline && compact ? '' : undefined }"
      @keydown="onKey"
    >
      <button
        v-for="a in shown"
        :key="a.mode"
        :ref="(el) => ctl?.registerAction(a.mode, el as HTMLElement | null)"
        type="button"
        role="radio"
        class="mh-action"
        :class="`mh-action--${a.mode}`"
        :aria-checked="active === a.mode ? 'true' : 'false'"
        :title="inline && compact ? a.label : undefined"
        :tabindex="active === a.mode ? 0 : -1"
        :aria-disabled="disabled ? 'true' : undefined"
        :style="dwell.id === a.mode ? { '--mh-hold': String(dwell.progress) } : undefined"
        v-bind="{ 'data-action': a.mode, 'data-active': active === a.mode ? '' : undefined, 'data-holding': dwell.id === a.mode ? '' : undefined, 'data-over': ctl.overAction === a.mode ? '' : undefined }"
        @click="choose(a.mode)"
        @pointerenter="onEnter($event, a.mode)"
        @pointerleave="dwell.leave(a.mode)"
      >
        <span class="mh-action__fill" aria-hidden="true" />
        <MHandoffIcon :name="a.mode === 'copy' ? 'copy' : 'send'" :size="18" />
        <span class="mh-action__label">{{ a.label }}</span>
      </button>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useDwell } from './dwell'
import { MHandoffIcon } from './icon'
import { useReducedMotion } from './motion'
import { useMHandoffTexts, type MHandoffTexts } from './texts'
import { NOAIR, useHandoffPart } from './use'
import type { HandoffDrag } from './drag'
import type { HandoffLike, TransferMode } from './types'

const props = withDefaults(
  defineProps<{ handoff?: HandoffLike | null; drag?: HandoffDrag; placement?: 'top' | 'bottom'; holdMs?: number | false; inline?: boolean; order?: readonly TransferMode[]; compact?: boolean; texts?: Partial<MHandoffTexts> }>(),
  { placement: 'bottom', holdMs: 700, inline: false, order: () => ['copy', 'move'] as const, compact: false },
)

const t = useMHandoffTexts(() => props.texts)
const { drag: ctl, targets } = useHandoffPart(props)
const root = ref<HTMLElement | null>(null)
const reduced = useReducedMotion(() => undefined)

const disabled = computed(() => ctl.value?.sending != null)

/** The chips offered, in `order` (Copier then Envoyer by default), minus a mode that no target can receive (the controller would turn it into the other). */
const shown = computed(() => {
  const d = ctl.value
  const modes = [...new Set(props.order)].filter((m): m is TransferMode => m === 'copy' || m === 'move')
  const all = modes.map((mode) => ({ mode, label: mode === 'copy' ? t.value.actionCopy : t.value.actionMove }))
  return all.filter((a) => !d || targets.value.some((tg) => d.modeOf(tg.id, a.mode) === a.mode))
})
/** The chip drawn active: the controller's mode, or the only chip offered. */
const active = computed<TransferMode | null>(() => {
  if (shown.value.length === 1) return shown.value[0]!.mode
  return ctl.value?.mode ?? null
})

function choose(mode: TransferMode) {
  const d = ctl.value
  if (!d || disabled.value || shown.value.length < 2) return
  d.setMode(mode)
}

const dwell = useDwell({ holdMs: () => props.holdMs, reduced: () => reduced.value, onHold: (mode) => choose(mode as TransferMode) })

/** A hold on the active chip would change nothing: it starts none. */
const holdable = (mode: TransferMode) => !disabled.value && shown.value.length > 1 && mode !== active.value
function onEnter(e: PointerEvent, mode: TransferMode) {
  if (e.pointerType === 'touch' || !ctl.value?.active || !holdable(mode)) return
  dwell.enter(mode)
}
// the drag from the handle: the controller says which chip the pointer is over
watch(
  () => ctl.value?.overAction ?? null,
  (now, before) => {
    if (before) dwell.leave(before)
    if (now && holdable(now)) dwell.enter(now)
  },
)
watch(disabled, (off) => { if (off) dwell.cancel() })
watch(active, (now) => { if (dwell.id !== null && dwell.id === now) dwell.cancel() })
watch(() => ctl.value?.active === true, (on) => { if (!on) dwell.reset() })

const chips = () => [...(root.value?.querySelectorAll<HTMLElement>('.mh-action') ?? [])]
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.preventDefault()
    ctl.value?.cancel()
    document.querySelector<HTMLElement>('[data-mh-handle]')?.focus()
    return
  }
  const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key as 'ArrowRight']
  if (move === undefined) return
  const list = chips()
  const at = list.indexOf(e.target as HTMLElement)
  if (at < 0) return
  const next = list[(at + move + list.length) % list.length]
  e.preventDefault()
  if (!next) return
  next.focus()
  const mode = next.getAttribute('data-action') as TransferMode | null
  if (mode) choose(mode)
}
</script>

<style>
.mh-actions {
  --mh-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  position: absolute;
  left: 50%;
  z-index: calc(var(--mh-z, 40) + 2);
  box-sizing: border-box;
  display: flex;
  gap: var(--mh-gap, 8px);
  max-width: calc(100% - 2 * var(--mh-edge, 12px));
  color: var(--foreground, #18181b);
  font-size: 14px;
  transform: translateX(-50%);
}
.mh-actions--top {
  top: calc(var(--mh-edge-top, var(--mh-edge, 12px)) + env(safe-area-inset-top, 0px));
}
.mh-actions--bottom {
  bottom: calc(var(--mh-edge-bottom, var(--mh-edge, 12px)) + env(safe-area-inset-bottom, 0px));
}
/* inline: a compact segmented control in its parent's flow (the pill of `MHandoffBar`) */
.mh-actions.mh-actions--inline {
  position: static;
  left: auto;
  z-index: auto;
  flex: none;
  gap: 2px;
  max-width: none;
  padding: 3px;
  border-radius: calc(var(--mh-bar-chip-h, 44px) / 2 + 3px);
  background: color-mix(in srgb, var(--foreground, #18181b) 8%, transparent);
  transform: none;
}
.mh-actions--inline .mh-action {
  min-width: var(--mh-bar-chip-h, 44px);
  min-height: var(--mh-bar-chip-h, 44px);
  padding: 0 14px;
  border-color: transparent;
  border-radius: calc(var(--mh-bar-chip-h, 44px) / 2);
  corner-shape: round;
  background: transparent;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  box-shadow: none;
  --mh-hold-w: 3px;
}
.mh-actions--inline .mh-action[data-holding],
.mh-actions--inline .mh-action[data-over] {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--mh-fill, var(--primary, #3d6be5)) 35%, transparent);
  transform: none;
}
.mh-actions--inline .mh-action[data-active] {
  background: var(--mh-fill, var(--primary, #3d6be5));
}
.mh-actions--inline[data-compact] .mh-action {
  padding: 0;
}
.mh-actions--inline[data-compact] .mh-action__label {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.mh-action {
  position: relative;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: var(--mh-action-w, 128px);
  min-height: var(--mh-action-h, 52px);
  padding: 0 20px;
  overflow: hidden;
  border: 1.5px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: var(--mh-action-radius, 26px);
  corner-shape: squircle;
  background: color-mix(in srgb, var(--card, #fff) 88%, transparent);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  box-shadow: var(--glass-shadow, 0 8px 28px rgb(0 0 0 / 18%));
  color: inherit;
  font: inherit;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.18s var(--mh-ease);
}
/* the hold ring: an arc that fills clockwise from the top over a faint track, and drains when the pointer leaves early.
   It takes the chip's own text colour (`--mh-hold-color`), so it reads on any surface, whatever the accent is. */
@property --mh-hold {
  syntax: '<number>';
  inherits: true;
  initial-value: 0;
}
.mh-action__fill {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  padding: var(--mh-hold-w, 4px);
  border-radius: inherit;
  background: conic-gradient(
    from 0deg,
    var(--mh-hold-color, currentColor) calc(var(--mh-hold, 0) * 1turn),
    color-mix(in srgb, var(--mh-hold-color, currentColor) 18%, transparent) 0
  );
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
  opacity: 0;
  pointer-events: none;
  /* leaving early: the ring stays while it drains (the chip's `--mh-hold` goes back to 0 in 0.45s), then fades */
  transition: opacity 0.15s ease 0.45s;
}
.mh-action:not([data-holding]) {
  transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.18s var(--mh-ease), --mh-hold 0.45s ease-out;
}
.mh-action[data-holding] .mh-action__fill {
  opacity: 1;
  transition: opacity 0.1s ease;
}
.mh-action[data-holding],
.mh-action[data-over] {
  border-color: var(--mh-fill, var(--primary, #3d6be5));
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--mh-fill, var(--primary, #3d6be5)) 35%, transparent), var(--glass-shadow, 0 8px 28px rgb(0 0 0 / 18%));
  transform: scale(1.04);
}
/* the active chip (the mode of the controller) is filled */
.mh-action[data-active] {
  border-color: var(--mh-fill, var(--primary, #3d6be5));
  background: var(--mh-fill, var(--primary, #3d6be5));
  color: var(--mh-ink, var(--primary-foreground, #fff));
}
@media (hover: hover) {
  .mh-action:hover:not([aria-disabled='true']):not([data-active]) {
    background: color-mix(in srgb, var(--foreground, #18181b) 8%, var(--card, #fff));
  }
}
.mh-action[data-gos-air]:not([aria-disabled='true']):not([data-active]) {
  background: color-mix(in srgb, var(--foreground, #18181b) 8%, var(--card, #fff));
}
.mh-action:focus-visible {
  outline: 2px solid var(--ring, #3d6be5);
  outline-offset: 2px;
}
.mh-action[aria-disabled='true'] {
  opacity: 0.5;
  cursor: default;
}
.mh-action > svg,
.mh-action > span:not(.mh-action__fill) {
  position: relative;
}

.mh-actions-enter-active,
.mh-actions-leave-active {
  transition: opacity 0.2s ease, translate 0.24s var(--mh-ease, ease);
}
.mh-actions--top.mh-actions-enter-from,
.mh-actions--top.mh-actions-leave-to {
  opacity: 0;
  translate: 0 -10px;
}
.mh-actions--bottom.mh-actions-enter-from,
.mh-actions--bottom.mh-actions-leave-to {
  opacity: 0;
  translate: 0 10px;
}
@media (prefers-reduced-motion: reduce) {
  .mh-actions-enter-active,
  .mh-actions-leave-active {
    transition: none;
  }
  .mh-actions-enter-from,
  .mh-actions-leave-to {
    translate: none !important;
  }
  .mh-action,
  .mh-action:not([data-holding]),
  .mh-action__fill,
  .mh-action[data-holding] .mh-action__fill {
    transition: none;
  }
  .mh-action[data-holding],
  .mh-action[data-over] {
    transform: none;
  }
}
</style>
