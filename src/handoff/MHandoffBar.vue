<!--
  MHandoffBar — the whole handoff in ONE bar, docked where the app puts it (the end of a nav, a corner): the handle, and,
  while the handoff is open, the screens (the chips of `MHandoffTargets`), a separator and the modes (the chips of
  `MHandoffActions`, Envoyer then Copier) in one pill that opens from the handle. It is the band and the mode chips drawn
  in another place: the same controller, the same rules.

  Everything works with plain clicks or taps, and with a drag:
    - a click on the handle (Enter, Space) opens the bar and it stays open; another click, Escape, or a press anywhere
      outside the bar closes it (`dismiss`);
    - a click on a mode chooses it (the bar stays open), a click on a screen sends in that mode (Alt-click copies);
    - a drag from the handle opens the bar: a release on a screen sends, staying on a mode for `holdMs` chooses it (a ring
      fills), a release anywhere else sends nothing.
  Shown only while there is at least one target, like `MHandoffHandle`.

  In the flow the bar takes the room of its handle only: the pill is drawn over what is beside it (towards `expand`),
  never pushing it. It never gets wider than the room up to the edge of the window (the screens scroll inside it), and
  under `compactBelow` px of room the modes show their icon only.

  Use it under `<MHandoff :band="false">` (which then draws only the notices and provides the controller), or alone with a
  `handoff` or a shared `drag`. With `spatial` (and `host`, the element exposed by `MHandoffSpatial`) a drag from the
  handle also feeds the screen edges, as `bindLayoutSpatial` does for a layout item: see `MHandoffHandle`.

  Props   handoff  drag (a controller to share; else the one provided by `MHandoff`, else one of its own)
          spatial  host (given to the handle)
          expand ('left' | 'right', default 'left': the side the pill opens to; 'left' for a bar docked on the right)
          modes (true: the Envoyer / Copier chips)  order (['move', 'copy'])  holdMs (700; 0 or false: click only)
          dismiss (true: a press outside the bar closes it)  compactBelow (520)  texts
  With `notes` (a `createNotes` instance) a "New note" button (`MNoteButton`) stands beside the handle, on the side the
  pill does not open to; the bar is then there even without a target (the handle still is not).

  Props   notes  noteTexts
  Events  note (the note the button made)
  Slot    icon ({ size }) — the handle's icon, over the default Lucide `grip-horizontal`
  Attributes  `data-mh-bar`, `data-open` while open; `data-gos-no-drag` and `data-gos-no-air`
  Style   `--mh-bar-pad` (4px, around the content of the pill), `--mh-bar-chip-h` (44px), `--mh-bar-border` (the pill's
          border, the fill colour by default), `--mh-handle-size` (48px) and `--mh-handle-w` (the handle's width, its
          size by default: wider makes it a pill), plus the `--mh-*` of the chips. The open bar is at `--mh-z` + 2, above
          the dragged card.
-->
<template>
  <div
    v-if="(ctl && hasTargets) || notes"
    ref="root"
    class="mh-bar"
    :class="[`mh-bar--${expand}`, { 'mh-bar--open': ctl?.active, 'mh-bar--notes': !!notes }]"
    v-bind="{ ...(notes ? {} : NOAIR), 'data-mh-bar': '', 'data-open': ctl?.active ? '' : undefined }"
  >
    <Transition name="mh-bar">
      <div v-if="ctl && hasTargets && ctl.active" ref="shell" class="mh-bar__shell" v-bind="NOAIR" :style="room !== null ? { maxWidth: `${room}px` } : undefined">
        <MHandoffTargets inline :handoff="handoff" :drag="ctl" :mode-switch="false" :texts="texts" />
        <template v-if="modes">
          <span class="mh-bar__sep" aria-hidden="true" />
          <MHandoffActions inline :handoff="handoff" :drag="ctl" :hold-ms="holdMs" :order="order" :compact="compact" :texts="texts" />
        </template>
        <!-- the room the handle takes inside the pill -->
        <span class="mh-bar__seat" aria-hidden="true" />
      </div>
    </Transition>
    <Transition name="mh-bar-handle" :css="!!notes">
      <MHandoffHandle v-if="ctl && hasTargets" :handoff="handoff" :drag="ctl" :spatial="spatial" :host="host" :texts="texts">
        <template #icon="p">
          <slot name="icon" v-bind="p"><MHandoffIcon name="grip-horizontal" :size="p.size" /></slot>
        </template>
      </MHandoffHandle>
    </Transition>
    <MNoteButton v-if="notes" :notes="notes" :texts="noteTexts" @note="emit('note', $event)" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { MHandoffIcon } from './icon'
import MHandoffActions from './MHandoffActions.vue'
import MHandoffHandle from './MHandoffHandle.vue'
import MHandoffTargets from './MHandoffTargets.vue'
import { NOAIR, useHandoffPart } from './use'
import MNoteButton from '../notes/MNoteButton.vue'
import type { MNotesTexts } from '../notes/texts'
import type { NoteLike, NotesLike } from '../notes/types'
import type { HandoffDrag } from './drag'
import type { HandoffSpatialLike } from './spatial-types'
import type { MHandoffTexts } from './texts'
import type { HandoffLike, TransferMode } from './types'

const props = withDefaults(
  defineProps<{
    handoff?: HandoffLike | null
    drag?: HandoffDrag
    spatial?: HandoffSpatialLike | null
    host?: HTMLElement | null | (() => HTMLElement | null | undefined)
    expand?: 'left' | 'right'
    modes?: boolean
    order?: readonly TransferMode[]
    holdMs?: number | false
    dismiss?: boolean
    compactBelow?: number
    texts?: Partial<MHandoffTexts>
    notes?: NotesLike
    noteTexts?: Partial<MNotesTexts>
  }>(),
  { notes: undefined, noteTexts: undefined, handoff: null, expand: 'left', modes: true, order: () => ['move', 'copy'] as const, holdMs: 700, dismiss: true, compactBelow: 520 },
)

const emit = defineEmits<{ note: [note: NoteLike] }>()

const { drag: part, handoff, hasTargets } = useHandoffPart(props)
// the children take a controller or nothing (never null)
const ctl = computed(() => part.value ?? undefined)
const root = ref<HTMLElement | null>(null)
// the pill takes the drop itself: over it (its chips, its gaps) no screen edge is aimed at, even the one it is docked against
const shell = ref<HTMLElement | null>(null)
watch(
  () => [shell.value, ctl.value] as const,
  ([el, drag], _old, onCleanup) => {
    if (!el || !drag) return
    drag.registerSurface(el)
    onCleanup(() => drag.registerSurface(el, false))
  },
  { flush: 'post' },
)

/** px between the handle and the edge of the window the pill opens towards (null: not measured, no limit). */
const room = ref<number | null>(null)
const EDGE = 8
function measure() {
  const el = root.value
  if (!el || typeof window === 'undefined') { room.value = null; return }
  // with the note button the bar is wider than the handle the pill opens from
  const r = ((props.notes && el.querySelector('.mh-handle')) || el).getBoundingClientRect()
  if (r.width <= 0 || r.height <= 0) { room.value = null; return }   // not laid out (or no layout engine)
  room.value = Math.max(0, Math.round(props.expand === 'left' ? r.right - EDGE : window.innerWidth - r.left - EDGE))
}
const compact = computed(() => room.value !== null && room.value < props.compactBelow)

/** A press outside the bar closes it, as a menu does. Never during a drag, never while a view is on its way. */
function onOutside(e: Event) {
  const d = ctl.value
  if (!d || !d.active || d.dragging || d.sending) return
  const at = e.target
  if (at instanceof Node && root.value?.contains(at)) return
  // another handle of the same handoff (a layout item marked `data-mh-handle`) toggles by itself
  if (at instanceof Element && at.closest('[data-mh-handle]')) return
  d.toggle()
}

watch(
  () => ctl.value?.active === true,
  (open, _was, onCleanup) => {
    if (!open || typeof window === 'undefined') return
    measure()
    window.addEventListener('resize', measure)
    if (props.dismiss) document.addEventListener('pointerdown', onOutside, true)
    onCleanup(() => {
      window.removeEventListener('resize', measure)
      document.removeEventListener('pointerdown', onOutside, true)
    })
  },
  { immediate: true, flush: 'post' },
)
</script>

<style>
.mh-bar {
  position: relative;
  display: inline-flex;
  flex: none;
  vertical-align: middle;
}
.mh-bar--open {
  z-index: calc(var(--mh-z, 40) + 2);
}
.mh-bar > .mh-handle {
  position: relative;
  z-index: 1;
}
.mh-bar__shell {
  --mh-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  --mh-bar-edge: calc(var(--mh-bar-pad, 4px) + 1.5px);
  position: absolute;
  top: 50%;
  z-index: 0;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: var(--mh-gap, 8px);
  min-height: calc(var(--mh-handle-size, 48px) + 2 * var(--mh-bar-edge));
  padding: var(--mh-bar-pad, 4px);
  border: 1.5px solid var(--mh-bar-border, color-mix(in srgb, var(--mh-fill, var(--primary, #3d6be5)) 70%, transparent));
  border-radius: 999px;
  background: color-mix(in srgb, var(--card, #fff) 88%, transparent);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  box-shadow: var(--glass-shadow, 0 8px 28px rgb(0 0 0 / 18%));
  color: var(--foreground, #18181b);
  font-size: 14px;
  white-space: nowrap;
  translate: 0 -50%;
}
.mh-bar--left .mh-bar__shell {
  right: calc(-1 * var(--mh-bar-edge));
}
.mh-bar--right .mh-bar__shell {
  left: calc(-1 * var(--mh-bar-edge));
}
/* the note button stands on the side the pill does not open to: the pill stays anchored on the handle */
.mh-bar--notes {
  gap: var(--mh-gap, 8px);
}
.mh-bar--notes.mh-bar--right > .mn-button {
  order: -1;
}
.mh-bar--notes.mh-bar--left .mh-bar__shell {
  right: calc(var(--mh-handle-size, 48px) + var(--mh-gap, 8px) - var(--mh-bar-edge));
}
.mh-bar--notes.mh-bar--right .mh-bar__shell {
  left: calc(var(--mh-handle-size, 48px) + var(--mh-gap, 8px) - var(--mh-bar-edge));
}
/* the handle comes and goes with the screens: its room opens and closes, the button does not jump */
.mh-bar--notes > .mh-bar-handle-enter-active,
.mh-bar--notes > .mh-bar-handle-leave-active {
  overflow: hidden;
  transition: width 0.25s ease, min-width 0.25s ease, margin 0.25s ease, padding 0.25s ease, opacity 0.2s ease;
}
.mh-bar--notes > .mh-bar-handle-enter-from,
.mh-bar--notes > .mh-bar-handle-leave-to {
  width: 0;
  min-width: 0;
  padding-inline: 0;
  border-width: 0;
  opacity: 0;
}
.mh-bar--notes.mh-bar--left > .mh-bar-handle-enter-from,
.mh-bar--notes.mh-bar--left > .mh-bar-handle-leave-to {
  margin-right: calc(-1 * var(--mh-gap, 8px));
}
.mh-bar--notes.mh-bar--right > .mh-bar-handle-enter-from,
.mh-bar--notes.mh-bar--right > .mh-bar-handle-leave-to {
  margin-left: calc(-1 * var(--mh-gap, 8px));
}
@media (prefers-reduced-motion: reduce) {
  .mh-bar--notes > .mh-bar-handle-enter-active,
  .mh-bar--notes > .mh-bar-handle-leave-active {
    transition: opacity 0.1s linear;
  }
}
.mh-bar__seat {
  flex: none;
  width: var(--mh-handle-w, var(--mh-handle-size, 48px));
  height: 1px;
}
.mh-bar--right .mh-bar__seat {
  order: -1;
}
.mh-bar__sep {
  flex: none;
  width: 1.5px;
  height: 24px;
  border-radius: 1px;
  background: color-mix(in srgb, var(--foreground, #18181b) 22%, transparent);
}
.mh-bar__shell .mh-chip {
  min-height: var(--mh-bar-chip-h, 44px);
  border-radius: calc(var(--mh-bar-chip-h, 44px) / 2);
  corner-shape: round;
}

/* the pill opens from the handle: it is uncovered from the handle's side, never scaled (the labels stay sharp) */
.mh-bar-enter-active,
.mh-bar-leave-active {
  transition: clip-path 0.26s var(--mh-ease, ease), opacity 0.18s ease;
}
.mh-bar-enter-to,
.mh-bar-leave-from {
  clip-path: inset(0 0 0 0 round 999px);
}
.mh-bar-enter-from,
.mh-bar-leave-to {
  opacity: 0;
}
.mh-bar--left .mh-bar-enter-from,
.mh-bar--left .mh-bar-leave-to {
  clip-path: inset(0 0 0 100% round 999px);
}
.mh-bar--right .mh-bar-enter-from,
.mh-bar--right .mh-bar-leave-to {
  clip-path: inset(0 100% 0 0 round 999px);
}
@media (prefers-reduced-motion: reduce) {
  .mh-bar-enter-active,
  .mh-bar-leave-active {
    transition: opacity 0.1s linear;
  }
  .mh-bar .mh-bar-enter-from,
  .mh-bar .mh-bar-leave-to,
  .mh-bar .mh-bar-enter-to,
  .mh-bar .mh-bar-leave-from {
    clip-path: none;
  }
}
</style>
