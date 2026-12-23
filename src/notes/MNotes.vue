<!--
  MNotes: the layer of sticky notes over an app: the floating notes, and the pinned ones of the page shown (a note pinned
  with no page is always there). Each is an `MNote`; the layer takes no click outside them, stands above the content and
  under the handoff notices.

  A note that arrives through a screen edge slides in from that edge; otherwise it fades in and grows a little, like one
  made here. A note replaced by a reply shows a short ring. A note that leaves slides towards the edge it was dragged to,
  else fades. The notes already there when the layer appears (the store's) fade in. The last one touched is in front. Under reduced motion nothing moves: it only fades.

  Props   notes (a `createNotes` instance of `gesture-os/handoff`, or anything shaped like one)
          page (the page the app shows; a pinned note is shown on its own page)
          handoff (the app's handoff: the Send button then follows the screens, and dims when there is none; without it the
          screens are read when the menu opens)
          spatial (the screen-edge controller: a note can then be dragged to a neighbour; its `size()` must be this layer's)
          host (an element or a getter: the layer is drawn inside it, absolute; it must be positioned. Default: the window)
          reduced (force the reduced-motion version)  texts  handoffTexts
  Events  received, sent, refused (the ones of the notes)
  Expose  add(init?) (makes a note and focuses its text; null at the limit)  focus(id)
  Style   `--mnote-z`, and the ones of `MNote` (`--mnote-w`, `--mnote-h`, `--mnote-tint`)
-->
<template>
  <Teleport :to="hostEl ?? 'body'" :disabled="!hostEl">
    <div ref="layer" class="mn-notes" :class="{ 'mn-notes--hosted': !!hostEl }">
      <TransitionGroup :css="false" appear @appear="onAppear" @enter="onEnter" @leave="onLeave">
        <div
          v-for="n in shown"
          :key="n.id"
          class="mn-notes__slot"
          v-bind="{ 'data-id': n.id, 'data-halo': halos.has(n.id) ? '' : undefined }"
          :style="{ '--mn-x': n.at.x, '--mn-y': n.at.y, zIndex: order.get(n.id) ?? 0 }"
          @pointerdown.capture="front(n.id)"
          @focusin="front(n.id)"
        >
          <MNote
            :note="n"
            :notes="notes"
            :page="page"
            :targets="handoff ? targets : null"
            :spatial="spatial"
            :bounds="bounds"
            :texts="texts"
            :handoff-texts="handoffTexts"
          />
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useReducedMotion } from '../handoff/motion'
import type { HandoffSpatialLike } from '../handoff/spatial-types'
import type { MHandoffTexts } from '../handoff/texts'
import MNote from './MNote.vue'
import type { MNotesTexts } from './texts'
import type { NoteLike, NoteReceivedLike, NoteRefusedLike, NoteSentLike, NotesLike } from './types'
import { useNotes, type NotesTargetsSource } from './use'

const props = withDefaults(
  defineProps<{
    notes: NotesLike
    page?: string | null
    handoff?: NotesTargetsSource | null
    spatial?: HandoffSpatialLike | null
    host?: HTMLElement | null | (() => HTMLElement | null | undefined)
    reduced?: boolean
    texts?: Partial<MNotesTexts>
    handoffTexts?: Partial<MHandoffTexts>
  }>(),
  { page: null, handoff: null, spatial: null, host: undefined, reduced: undefined, texts: undefined, handoffTexts: undefined },
)
const emit = defineEmits<{ received: [e: NoteReceivedLike]; sent: [e: NoteSentLike]; refused: [e: NoteRefusedLike] }>()

const reducedMotion = useReducedMotion(() => props.reduced)
const { list, targets } = useNotes(() => props.notes, () => props.handoff)
const shown = computed(() => list.value.filter((n) => !n.pinned || n.page === null || n.page === props.page))

const layer = ref<HTMLElement | null>(null)
const bounds = () => layer.value?.getBoundingClientRect() ?? null
const hostEl = shallowRef<HTMLElement | null>(null)
const readHost = () => { hostEl.value = (typeof props.host === 'function' ? props.host() : props.host) ?? null }
onMounted(readHost)
watch(() => props.host, readHost, { flush: 'post' })

// ---- the last one touched is in front ----
const order = reactive(new Map<string, number>())
let top = 0
const front = (id: string) => { if (order.get(id) !== top || top === 0) order.set(id, ++top) }
watch(list, (next, before) => {
  const known = new Set((before ?? []).map((n) => n.id))
  if (before) for (const n of next) if (!known.has(n.id)) front(n.id)
}, { flush: 'sync' })

// ---- what arrives ----
const via = new Map<string, NonNullable<NoteReceivedLike['via']>>()
const halos = reactive(new Set<string>())
const haloTimers = new Map<string, ReturnType<typeof setTimeout>>()
watch(
  () => props.notes,
  (notes, _old, onCleanup) => {
    const offs = [
      notes.on('received', (e) => {
        front(e.note.id)
        if (e.updated) {
          halos.add(e.note.id)
          clearTimeout(haloTimers.get(e.note.id))
          haloTimers.set(e.note.id, setTimeout(() => halos.delete(e.note.id), 1400))
        } else if (e.via) via.set(e.note.id, e.via)
        emit('received', e)
      }),
      notes.on('sent', (e) => emit('sent', e)),
      notes.on('refused', (e) => emit('refused', e)),
    ]
    onCleanup(() => offs.forEach((off) => off()))
  },
  { immediate: true, flush: 'sync' },
)
onBeforeUnmount(() => haloTimers.forEach((timer) => clearTimeout(timer)))

// ---- in and out ----
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
/** The translation that puts a note just outside the layer, beyond `edge`. */
function beyond(el: HTMLElement, edge: string): [number, number] {
  const host = layer.value
  if (edge === 'left') return [-(el.offsetLeft + el.offsetWidth), 0]
  if (edge === 'right') return [(host?.clientWidth ?? 0) - el.offsetLeft, 0]
  if (edge === 'top') return [0, -(el.offsetTop + el.offsetHeight)]
  return [0, (host?.clientHeight ?? 0) - el.offsetTop]
}
function play(el: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions, done: () => void) {
  if (typeof el.animate !== 'function') { done(); return }
  let anim: Animation
  try { anim = el.animate(frames, options) } catch (err) { console.error(err); done(); return }
  anim.onfinish = () => done()
  anim.oncancel = () => done()
}
/** The notes already held when the layer mounts: they only fade in, nothing under reduced motion. */
function onAppear(node: Element, done: () => void) {
  if (reducedMotion.value) { done(); return }
  const el = node as HTMLElement
  const easing = getComputedStyle(el).getPropertyValue('--ease-default').trim() || 'ease'
  play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing }, done)
}
function onEnter(node: Element, done: () => void) {
  const el = node as HTMLElement
  const through = via.get(el.dataset.id!)
  via.delete(el.dataset.id!)
  if (reducedMotion.value) { play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 150 }, done); return }
  if (through) {
    const [x, y] = beyond(el, through.edge)
    play(el, [{ translate: `${x}px ${y}px`, opacity: 0.4 }, { translate: '0 0', opacity: 1 }], { duration: 450, easing: EASE }, done)
    return
  }
  play(el, [{ scale: 0.92, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 240, easing: EASE }, done)
}
function onLeave(node: Element, done: () => void) {
  const el = node as HTMLElement
  el.style.pointerEvents = 'none'
  const edge = el.querySelector<HTMLElement>('[data-leave]')?.dataset.leave
  if (reducedMotion.value) { play(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' }, done); return }
  if (edge) {
    const [x, y] = beyond(el, edge)
    play(el, [{ translate: '0 0', opacity: 1 }, { translate: `${x}px ${y}px`, opacity: 0.4 }], { duration: 320, easing: 'cubic-bezier(0.5, 0, 0.85, 0.5)', fill: 'forwards' }, done)
    return
  }
  play(el, [{ scale: 1, opacity: 1 }, { scale: 0.94, opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' }, done)
}

// ---- for the app ----
async function focus(id: string) {
  front(id)
  await nextTick()
  const slot = [...(layer.value?.querySelectorAll<HTMLElement>('.mn-notes__slot') ?? [])].find((el) => el.dataset.id === id)
  slot?.querySelector('textarea')?.focus({ preventScroll: true })
}
function add(init?: Parameters<NotesLike['create']>[0]): NoteLike | null {
  const note = props.notes.create(init)
  if (note) void focus(note.id)
  return note
}
defineExpose({ add, focus })
</script>

<style>
.mn-notes {
  position: fixed;
  inset: 0;
  z-index: var(--mnote-z, calc(var(--mh-z, 40) - 1));
  overflow: hidden;
  pointer-events: none;
}
.mn-notes--hosted {
  position: absolute;
}
/* the top-left corner is at the note's share of the layer, the note kept whole inside */
.mn-notes__slot {
  position: absolute;
  left: clamp(0px, calc(var(--mn-x, 0) * 100%), calc(100% - var(--mnote-w, 220px)));
  top: clamp(0px, calc(var(--mn-y, 0) * 100%), calc(100% - var(--mnote-h, 220px)));
  border-radius: var(--mnote-radius, 16px);
  pointer-events: auto;
}
.mn-notes__slot[data-halo]::after {
  position: absolute;
  inset: -3px;
  border: 3px solid var(--primary, #3d6be5);
  border-radius: calc(var(--mnote-radius, 16px) + 3px);
  corner-shape: squircle;
  content: '';
  opacity: 0;
  pointer-events: none;
  animation: mn-halo 1.4s ease-out;
}
@keyframes mn-halo {
  15%,
  55% {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .mn-notes__slot[data-halo]::after {
    opacity: 1;
    animation: none;
  }
}
</style>
