<!--
  MNote: one sticky note: its text, the sketch drawn over it, and what can be done with it. Placed by its parent
  (`MNotes`); it draws a `createNotes` instance of `gesture-os/handoff` (or anything shaped like one).

  Header   the drag handle (anywhere outside its buttons), "From {name}" when the note came from another screen, pin or
           unpin, draw (a toggle), close (the note is gone from this screen and its store). A pinned note does not move.
  Body     a plain-text field (never HTML) and, over it, the strokes. While drawing, that layer takes the pointer: points
           are shares 0..1 of the body, at least 0.004 apart, thinned before `notes.stroke` when there are too many.
  Foot     Send (the screens of `notes.targets()`, and "Keep a copy", forced for a pinned note), Reply when the note came
           from another screen, and while drawing: undo the last stroke, erase all.

  Moving   the note follows by `translate`, kept whole inside `bounds`; `notes.move` on release. With `spatial` (the
           screen-edge controller of the handoff) the same drag also aims at the neighbours: `notes.aim`, `spatial.start`
           / `move` / `end`, then `aim(null)`. Escape, a cancelled pointer or a lost focus put the note back.

  Props   note  notes  page (the app's current page, where Pin sticks the note)  targets (the screens, or null when the
          parent cannot follow them: they are then read when the menu opens)  spatial  bounds (`() => DOMRect | null`, the
          box the note stays in, also the one the spatial points are measured in)  texts  handoffTexts
  Style   `--mnote-w`, `--mnote-h` (220px), `--mnote-tint`, `--mnote-radius`
-->
<template>
  <div
    ref="root"
    class="mn-note"
    :class="{ 'mn-note--pinned': note.pinned, 'mn-note--drawing': drawing, 'mn-note--moving': moving }"
    role="group"
    :aria-label="author ? fill(t.noteFromLabel, author) : t.noteLabel"
    tabindex="-1"
    v-bind="{ 'data-gos-no-drag': '', [KEEPS_KEYS]: '' }"
    @pointerdown="takeFocus"
  >
    <div class="mn-note__bar" @pointerdown="onBarDown">
      <span class="mn-note__from">{{ author ? fill(t.from, author) : '' }}</span>
      <button type="button" class="mn-btn mn-note__pin" :aria-pressed="note.pinned" :aria-label="note.pinned ? t.unpin : t.pin" :title="note.pinned ? t.unpin : t.pin" @click="togglePin">
        <MFloatIcon :name="note.pinned ? 'pin-off' : 'pin'" :size="16" />
      </button>
      <button type="button" class="mn-btn mn-note__draw" :aria-pressed="drawing" :aria-label="t.draw" :title="t.draw" @click="drawing = !drawing">
        <MFloatIcon name="pencil" :size="16" />
      </button>
      <button type="button" class="mn-btn mn-note__close" :aria-label="t.close" :title="t.close" @click="notes.close(note.id)">
        <MFloatIcon name="x" :size="16" />
      </button>
    </div>

    <div class="mn-note__body">
      <textarea
        class="mn-note__text"
        :value="note.text"
        :maxlength="NOTE_LIMITS.text"
        :aria-label="t.textLabel"
        @input="onInput"
        @keydown.esc.stop.prevent="leaveText"
      />
      <svg
        ref="ink"
        class="mn-note__ink"
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        role="img"
        :aria-label="t.drawingLabel"
        :aria-hidden="note.strokes.length === 0 && !drawing ? 'true' : undefined"
        @pointerdown="onInkDown"
      >
        <polyline v-for="(s, i) in note.strokes" :key="i" :points="pointsOf(s)" />
        <polyline v-if="live" class="mn-note__live" :points="pointsOf(live)" />
      </svg>
      <div class="mn-note__notice" role="status">
        <Transition name="mn-fade">
          <span v-if="notice" :key="notice">{{ notice }}</span>
        </Transition>
      </div>
    </div>

    <div class="mn-note__foot">
      <span class="mn-reveal mn-note__tools" :class="{ 'mn-reveal--on': drawing }" :inert="!drawing">
        <span class="mn-reveal__in">
          <button type="button" class="mn-btn mn-note__undo" :aria-disabled="note.strokes.length === 0" :aria-label="t.undoStroke" :title="t.undoStroke" @click="notes.undoStroke(note.id)">
            <MFloatIcon name="undo-2" :size="16" />
          </button>
          <button type="button" class="mn-btn mn-note__erase" :aria-disabled="note.strokes.length === 0" :aria-label="t.clearStrokes" :title="t.clearStrokes" @click="notes.clearStrokes(note.id)">
            <MFloatIcon name="eraser" :size="16" />
          </button>
        </span>
      </span>
      <span class="mn-note__gap" />
      <span class="mn-reveal" :class="{ 'mn-reveal--on': !!note.from }" :inert="!note.from">
        <span class="mn-reveal__in">
          <button type="button" class="mn-btn mn-btn--text mn-note__reply" :aria-busy="busy === 'reply'" :aria-label="t.reply" :title="t.reply" @click="reply">
            <i v-if="busy === 'reply'" class="mn-spin" aria-hidden="true" />
            <MFloatIcon v-else name="reply" :size="16" />
            <span v-if="!drawing">{{ t.reply }}</span>
          </button>
        </span>
      </span>
      <button
        ref="sendBtn"
        type="button"
        class="mn-btn mn-btn--text mn-note__send"
        :aria-disabled="none"
        :aria-busy="busy === 'send'"
        aria-haspopup="dialog"
        :aria-expanded="menu"
        :aria-label="none ? t.noTarget : t.sendLabel"
        :title="none ? t.noTarget : t.sendLabel"
        @click="toggleMenu"
      >
        <i v-if="busy === 'send'" class="mn-spin" aria-hidden="true" />
        <MFloatIcon v-else name="send" :size="16" />
        <span v-if="!drawing">{{ none ? t.noTarget : t.send }}</span>
      </button>
    </div>

    <Transition name="mn-menu">
      <div v-if="menu" ref="menuEl" class="mn-note__menu" role="dialog" :aria-label="t.sendLabel" @keydown.esc.stop.prevent="closeMenu(true)">
        <p v-if="listed.length === 0" class="mn-note__empty">{{ t.noTarget }}</p>
        <button v-for="tg in listed" :key="tg.id" type="button" class="mn-btn mn-note__target" v-bind="{ 'data-target': tg.id }" :aria-label="fill(t.sendTo, tg.name)" @click="send(tg)">
          <MHandoffIcon :name="formIcon(tg)" :size="18" />
          <span class="mn-note__name">{{ tg.name }}</span>
          <MHandoffIcon v-if="tg.kind === 'bridge'" name="link" :size="14" />
        </button>
        <label v-if="listed.length > 0" class="mn-note__keep">
          <input type="checkbox" :checked="note.pinned || keep" :disabled="note.pinned" @change="keep = ($event.target as HTMLInputElement).checked" />
          <span>{{ t.keepCopy }}</span>
        </label>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { MFloatIcon } from '../icons'
import { KEEPS_KEYS } from '../keys'
import { MHandoffIcon } from '../handoff/icon'
import { FAIL_TEXT, useMHandoffTexts, type MHandoffTexts } from '../handoff/texts'
import type { HandoffSpatialLike } from '../handoff/spatial-types'
import { useMNotesTexts, type MNotesTexts } from './texts'
import { NOTE_LIMITS, type NoteLike, type NoteSendResultLike, type NotesLike, type TargetLike, type TransferMode } from './types'

const props = withDefaults(
  defineProps<{
    note: NoteLike
    notes: NotesLike
    page?: string | null
    targets?: readonly TargetLike[] | null
    spatial?: HandoffSpatialLike | null
    bounds?: () => DOMRect | null
    texts?: Partial<MNotesTexts>
    handoffTexts?: Partial<MHandoffTexts>
  }>(),
  { page: null, targets: null, spatial: null, bounds: undefined, texts: undefined, handoffTexts: undefined },
)

const t = useMNotesTexts(() => props.texts)
const sendTexts = useMHandoffTexts(() => props.handoffTexts)
const fill = (text: string, name: string) => text.replaceAll('{name}', name)
const author = computed(() => props.note.from?.name || props.note.author)
const root = ref<HTMLElement | null>(null)

// ---- focus ----
/**
 * A press on the note gives it the focus, so the keys of the app under it do not act while it is drawn on or moved. The
 * text field and the buttons take their own; focus already in the note stays (the field while writing). The card, not the
 * field, else: no virtual keyboard comes up for a finger that draws.
 */
function takeFocus(e: PointerEvent) {
  const el = root.value
  if (!el || el.contains(document.activeElement)) return
  if ((e.target as Element).closest('textarea, button, input, label')) return
  el.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
}

// ---- text ----
const onInput = (e: Event) => { props.notes.edit(props.note.id, { text: (e.target as HTMLTextAreaElement).value }) }
const leaveText = () => root.value?.focus({ preventScroll: true })
const togglePin = () => { if (props.note.pinned) props.notes.unpin(props.note.id); else props.notes.pin(props.note.id, props.page) }

// ---- a short line on the note: what did not work, or a copy that left (the note stays, so nothing else shows it) ----
const notice = ref('')
let noticeTimer: ReturnType<typeof setTimeout> | undefined
function say(text: string) {
  clearTimeout(noticeTimer)
  notice.value = text
  noticeTimer = setTimeout(() => { notice.value = '' }, 3500)
}
function failed(r: NoteSendResultLike | { ok: boolean; reason?: string } | null | undefined, name: string) {
  if (!r || r.ok) return
  const reason = (r as { reason?: keyof typeof FAIL_TEXT | 'cancelled' }).reason
  if (!reason || reason === 'cancelled') return
  // the other screen's own reason, when the library gives one (`code`); without it, the text of the transfer's reason
  const code = (r as { code?: unknown }).code
  if (code === 'sender-limit') say(fill(t.value.failSenderLimit, name))
  else if (code === 'limit') say(fill(t.value.failLimit, name))
  else if (code === 'invalid') say(fill(t.value.failInvalid, name))
  else say(fill(sendTexts.value[code === 'refused' ? 'failRefused' : FAIL_TEXT[reason] ?? 'failFailed'], name))
}

/** The end of a send: a copy that arrived says so (the bar's notice says nothing of a note), a failure says why. */
function settled(r: NoteSendResultLike | { ok: boolean; reason?: string; mode?: string } | null | undefined, name: string) {
  if (r?.ok) { if ((r as { mode?: string }).mode === 'copy') say(fill(t.value.copiedTo, name)) }
  else failed(r, name)
}

// ---- the window listeners of a gesture: the pointer may leave the note, and a synthetic one cannot be captured ----
function follow(id: number, h: { move(e: PointerEvent): void; up(e: PointerEvent): void; cancel(): void }): () => void {
  const move = (e: PointerEvent) => { if (e.pointerId === id) h.move(e) }
  const up = (e: PointerEvent) => { if (e.pointerId === id) h.up(e) }
  const cancel = (e: PointerEvent) => { if (e.pointerId === id) h.cancel() }
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') h.cancel() }
  const blur = () => h.cancel()
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', cancel)
  window.addEventListener('keydown', key)
  window.addEventListener('blur', blur)
  return () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', cancel)
    window.removeEventListener('keydown', key)
    window.removeEventListener('blur', blur)
  }
}

// ---- drawing ----
const drawing = ref(false)
const ink = ref<SVGSVGElement | null>(null)
const live = shallowRef<number[] | null>(null)
const SPACING = 0.004
const STROKE_POINTS = 400
let endStroke: (() => void) | null = null

const pointsOf = (s: readonly number[]) => {
  let out = ''
  for (let i = 0; i + 1 < s.length; i += 2) out += `${i ? ' ' : ''}${Math.round(s[i]! * 10000) / 10},${Math.round(s[i + 1]! * 10000) / 10}`
  return out
}
function stopStroke() {
  endStroke?.()
  endStroke = null
  live.value = null
}
function onInkDown(e: PointerEvent) {
  if (!drawing.value || endStroke || (e.pointerType === 'mouse' && e.button !== 0)) return
  const r = ink.value!.getBoundingClientRect()
  if (r.width <= 0 || r.height <= 0) return
  e.preventDefault()
  const share = (v: number) => Math.min(1, Math.max(0, v))
  const at = (ev: PointerEvent): [number, number] => [share((ev.clientX - r.left) / r.width), share((ev.clientY - r.top) / r.height)]
  const points: number[] = [...at(e)]
  const add = (ev: PointerEvent) => {
    const [x, y] = at(ev)
    if (Math.hypot(x - points[points.length - 2]!, y - points[points.length - 1]!) < SPACING) return
    points.push(x, y)
    live.value = [...points]
  }
  live.value = [...points]
  endStroke = follow(e.pointerId, {
    move: add,
    up: (ev) => { add(ev); stopStroke(); commit(points) },
    cancel: stopStroke,
  })
}
/** One point in two, the last one kept, until it fits. */
function thin(points: number[], max: number): number[] {
  let s = points
  while (s.length / 2 > max && s.length > 4) {
    const next: number[] = []
    for (let i = 0; i < s.length - 2; i += 4) next.push(s[i]!, s[i + 1]!)
    next.push(s[s.length - 2]!, s[s.length - 1]!)
    s = next
  }
  return s
}
function commit(points: number[]) {
  // a tap is a dot: a stroke has at least two points
  const whole = points.length === 2 ? [...points, ...points] : points
  const room = NOTE_LIMITS.points - props.note.strokes.reduce((n, s) => n + s.length / 2, 0)
  if (room < 2 || !props.notes.stroke(props.note.id, thin(whole, Math.min(STROKE_POINTS, room)))) say(t.value.drawingFull)
}
watch(drawing, (on) => { if (!on) stopStroke() })

// ---- sending ----
const menu = ref(false)
const menuEl = ref<HTMLElement | null>(null)
const sendBtn = ref<HTMLButtonElement | null>(null)
const keep = ref(false)
const busy = ref<'send' | 'reply' | null>(null)
const listed = shallowRef<readonly TargetLike[]>([])
/** Known to have no screen: only when the parent follows them. */
const none = computed(() => props.targets !== null && props.targets.length === 0)
watch(() => props.targets, (list) => { if (menu.value && list) listed.value = list })

const FORMS = { phone: 'smartphone', tablet: 'tablet', desktop: 'monitor', tv: 'tv' } as const
const formIcon = (tg: TargetLike) => {
  const form = tg.meta?.form
  return typeof form === 'string' && form in FORMS ? FORMS[form as keyof typeof FORMS] : FORMS.desktop
}

const outside = (e: Event) => {
  const at = e.target as Node
  if (!menuEl.value?.contains(at) && !sendBtn.value?.contains(at)) closeMenu()
}
function closeMenu(refocus = false) {
  if (!menu.value) return
  menu.value = false
  document.removeEventListener('pointerdown', outside, true)
  if (refocus) sendBtn.value?.focus()
}
async function toggleMenu() {
  if (menu.value) { closeMenu(); return }
  if (none.value || busy.value) return
  listed.value = props.targets ?? props.notes.targets()
  menu.value = true
  document.addEventListener('pointerdown', outside, true)
  await nextTick()
  menuEl.value?.querySelector<HTMLElement>('button, input')?.focus({ preventScroll: true })
}
async function send(target: TargetLike) {
  if (busy.value) return
  const mode: TransferMode = props.note.pinned || keep.value ? 'copy' : 'move'
  closeMenu(true)
  busy.value = 'send'
  try { settled((await props.notes.send(props.note.id, target.id, { mode }))[0], target.name) }
  catch (err) { console.error(err); failed({ ok: false, reason: 'failed' }, target.name) }
  finally { busy.value = null }
}
async function reply() {
  if (busy.value || !props.note.from) return
  const name = props.note.from.name
  busy.value = 'reply'
  try {
    const r = await props.notes.reply(props.note.id)
    if (!r.ok && r.reason === 'no-target') say(t.value.replyGone)
    else failed(r, name)
  }
  catch (err) { console.error(err); failed({ ok: false, reason: 'failed' }, name) }
  finally { busy.value = null }
}

// ---- moving, and towards a screen edge ----
const moving = ref(false)
const SLOP = 3
/** One edge drag at a time per notes instance: `aim` names a single note until its transfer is over. */
const aiming = dragsByNotes
let endMove: (() => void) | null = null

function onBarDown(e: PointerEvent) {
  if (props.note.pinned || endMove || (e.pointerType === 'mouse' && e.button !== 0)) return
  if ((e.target as Element).closest('button')) return
  const el = root.value!
  const r = el.getBoundingClientRect()
  const host = props.bounds?.() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight)
  const left0 = r.left - host.left, top0 = r.top - host.top
  const x0 = e.clientX, y0 = e.clientY
  let left = left0, top = top0
  let started = false
  /** The spatial drag of this gesture, when there is one. */
  let edge: { spatial: HandoffSpatialLike; off: () => void; aimed: string | null; name: string } | null = null
  const point = (ev: PointerEvent) => ({ x: ev.clientX - host.left, y: ev.clientY - host.top })
  const clamp = (v: number, max: number) => Math.min(Math.max(0, v), Math.max(0, max))

  const stop = () => {
    endMove?.()
    endMove = null
    moving.value = false
    el.style.translate = ''
  }
  const release = (notes: NotesLike) => {
    aiming.delete(notes)
    notes.aim(null)
    // the card of `MHandoffCard` is still leaving
    setTimeout(() => { if (!aiming.has(notes)) document.documentElement.removeAttribute('data-mnote-drag') }, 600)
  }
  const begin = (ev: PointerEvent) => {
    started = true
    moving.value = true
    const spatial = props.spatial
    const notes = props.notes
    if (!spatial || aiming.has(notes)) return
    const mode = notes.aim(props.note.id)
    if (!mode) return
    const state = { spatial, off: () => {}, aimed: null as string | null, name: '' }
    state.off = spatial.on('aim', (a) => {
      state.aimed = a?.edge && a.target ? a.edge : null
      state.name = a?.target?.name ?? state.name
    })
    if (!spatial.start(point(ev), { view: notes.view, mode })) { state.off(); notes.aim(null); return }
    aiming.add(notes)
    document.documentElement.setAttribute('data-mnote-drag', '')
    edge = state
  }
  const cancel = () => {
    stop()
    if (!edge) return
    edge.off()
    edge.spatial.cancel()
    edge = null
    release(props.notes)
  }

  const off = follow(e.pointerId, {
    move(ev) {
      if (!started) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) <= SLOP) return
        begin(ev)
      }
      left = clamp(left0 + ev.clientX - x0, host.width - r.width)
      top = clamp(top0 + ev.clientY - y0, host.height - r.height)
      el.style.translate = `${left - left0}px ${top - top0}px`
      edge?.spatial.move(point(ev))
    },
    up(ev) {
      if (!started) { stop(); return }
      const notes = props.notes, id = props.note.id
      if (host.width > 0 && host.height > 0) notes.move(id, { x: left / host.width, y: top / host.height })
      stop()
      if (!edge) return
      const { spatial, off: unwatch, aimed, name } = edge
      edge = null
      unwatch()
      // the note may leave during `end`: how it goes is decided now
      if (aimed) el.dataset.leave = aimed
      spatial.end(point(ev)).then((result) => {
        settled(result, name)
        if (!result?.ok) delete el.dataset.leave
      }, (err) => { console.error(err); delete el.dataset.leave }).finally(() => release(notes))
    },
    cancel,
  })
  endMove = () => { off(); abandon = null }
  abandon = cancel
}
let abandon: (() => void) | null = null

onBeforeUnmount(() => {
  abandon?.()
  stopStroke()
  closeMenu()
  clearTimeout(noticeTimer)
})
</script>

<script lang="ts">
const dragsByNotes = new WeakSet<object>()
</script>

<style>
.mn-note {
  --mn-tint: var(--mnote-tint, color-mix(in srgb, var(--chart-4, #d97706) 28%, var(--card, #fff)));
  --mn-btn: 32px;
  --mn-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: var(--mnote-w, 220px);
  height: var(--mnote-h, 220px);
  border: 1px solid color-mix(in srgb, var(--foreground, #18181b) 14%, transparent);
  border-radius: var(--mnote-radius, 16px);
  corner-shape: squircle;
  background: var(--mn-tint);
  color: var(--foreground, #18181b);
  box-shadow: var(--glass-shadow, 0 10px 28px rgb(0 0 0 / 22%));
  font-size: 14px;
  transition: box-shadow 0.2s ease;
}
.mn-note:focus-visible {
  outline: 2px solid var(--ring, #3d6be5);
  outline-offset: 2px;
}
.mn-note--moving {
  box-shadow: var(--glass-shadow-lifted, 0 18px 40px rgb(0 0 0 / 32%));
}
.mn-note__bar {
  display: flex;
  flex: none;
  align-items: center;
  padding: 2px 2px 0 10px;
  cursor: grab;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.mn-note--pinned .mn-note__bar {
  cursor: default;
}
.mn-note--moving .mn-note__bar {
  cursor: grabbing;
}
.mn-note__from {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mn-btn {
  box-sizing: border-box;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: var(--mn-btn);
  min-height: var(--mn-btn);
  padding: 0;
  border: 0;
  border-radius: 10px;
  corner-shape: squircle;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.15s ease, opacity 0.15s ease;
}
.mn-btn--text {
  padding: 0 8px;
  white-space: nowrap;
}
@media (hover: hover) {
  .mn-btn:hover {
    background: color-mix(in srgb, var(--foreground, #18181b) 9%, transparent);
  }
}
.mn-btn[data-gos-air] {
  background: color-mix(in srgb, var(--foreground, #18181b) 9%, transparent);
}
.mn-btn:active {
  background: color-mix(in srgb, var(--foreground, #18181b) 16%, transparent);
}
.mn-btn[data-gos-air="down"] {
  background: color-mix(in srgb, var(--foreground, #18181b) 16%, transparent);
}
.mn-btn:focus-visible {
  outline: 2px solid var(--ring, #3d6be5);
  outline-offset: -2px;
}
.mn-btn[aria-pressed='true'] {
  background: color-mix(in srgb, var(--foreground, #18181b) 16%, transparent);
}
.mn-btn[aria-disabled='true'] {
  opacity: 0.45;
  cursor: default;
}
.mn-note__body {
  position: relative;
  flex: 1;
  min-height: 0;
}
.mn-note__text {
  box-sizing: border-box;
  display: block;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 4px 10px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  line-height: 1.4;
  resize: none;
  outline: none;
}
.mn-note__text:focus-visible {
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--ring, #3d6be5) 60%, transparent);
}
.mn-note__ink {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-linejoin: round;
  pointer-events: none;
}
.mn-note__ink polyline {
  vector-effect: non-scaling-stroke;
}
.mn-note--drawing .mn-note__ink {
  pointer-events: auto;
  cursor: crosshair;
  touch-action: none;
}
.mn-note__notice {
  position: absolute;
  right: 6px;
  bottom: 4px;
  left: 6px;
  display: flex;
  justify-content: center;
  pointer-events: none;
}
.mn-note__notice span {
  padding: 4px 10px;
  border-radius: 10px;
  corner-shape: squircle;
  background: var(--popover, var(--card, #fff));
  color: var(--popover-foreground, var(--foreground, #18181b));
  box-shadow: var(--glass-shadow, 0 4px 14px rgb(0 0 0 / 18%));
  font-size: 12px;
  text-align: center;
}
.mn-note__foot {
  display: flex;
  flex: none;
  align-items: center;
  padding: 2px 4px 4px;
}
.mn-note__gap {
  flex: 1;
}
/* a button that comes and goes: its room opens and closes with it */
.mn-reveal {
  display: inline-grid;
  grid-template-columns: 0fr;
  opacity: 0;
  visibility: hidden;
  transition: grid-template-columns 0.25s var(--mn-ease), opacity 0.2s ease, visibility 0s 0.25s;
}
.mn-reveal--on {
  grid-template-columns: 1fr;
  opacity: 1;
  visibility: visible;
  transition: grid-template-columns 0.25s var(--mn-ease), opacity 0.2s ease, visibility 0s;
}
.mn-reveal__in {
  display: flex;
  min-width: 0;
  overflow: hidden;
}
.mn-note__menu {
  position: absolute;
  right: 4px;
  bottom: calc(var(--mn-btn) + 8px);
  left: 4px;
  z-index: 2;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  max-height: calc(100% - var(--mn-btn) - 14px);
  overflow-y: auto;
  padding: 4px;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: 14px;
  corner-shape: squircle;
  background: var(--popover, var(--card, #fff));
  color: var(--popover-foreground, var(--foreground, #18181b));
  box-shadow: var(--glass-shadow, 0 8px 24px rgb(0 0 0 / 24%));
}
.mn-note__target {
  justify-content: flex-start;
  gap: 8px;
  width: 100%;
  padding: 0 8px;
}
.mn-note__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mn-note__keep {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  min-height: var(--mn-btn);
  padding: 0 8px;
  border-top: 1px solid color-mix(in srgb, var(--foreground, #18181b) 10%, transparent);
  font-size: 13px;
  cursor: pointer;
}
.mn-note__keep input {
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: var(--primary, #3d6be5);
}
.mn-note__empty {
  margin: 0;
  padding: 8px;
  color: var(--muted-foreground, #71717a);
  font-size: 13px;
  text-align: center;
}
.mn-spin {
  box-sizing: border-box;
  width: 14px;
  height: 14px;
  border: 2px solid color-mix(in srgb, currentColor 30%, transparent);
  border-top-color: currentColor;
  border-radius: 50%;
  corner-shape: round;
  animation: mn-spin 0.8s linear infinite;
}
@keyframes mn-spin {
  to {
    transform: rotate(360deg);
  }
}
@media (pointer: coarse) {
  .mn-note {
    --mn-btn: 44px;
  }
}
.mn-menu-enter-active,
.mn-menu-leave-active,
.mn-fade-enter-active,
.mn-fade-leave-active {
  transition: opacity 0.18s ease, translate 0.22s var(--mn-ease, ease);
}
.mn-menu-enter-from,
.mn-menu-leave-to,
.mn-fade-enter-from,
.mn-fade-leave-to {
  opacity: 0;
  translate: 0 8px;
}
.mn-fade-leave-active {
  position: absolute;
}
/* a note carried to an edge is its own card: the plain one of `MHandoffCard` stays out of the way */
:root[data-mnote-drag] .mh-card {
  visibility: hidden;
}
@media (prefers-reduced-motion: reduce) {
  .mn-note,
  .mn-btn,
  .mn-reveal,
  .mn-reveal--on {
    transition: none;
  }
  .mn-menu-enter-active,
  .mn-menu-leave-active,
  .mn-fade-enter-active,
  .mn-fade-leave-active {
    transition: opacity 0.1s linear;
  }
  .mn-menu-enter-from,
  .mn-menu-leave-to,
  .mn-fade-enter-from,
  .mn-fade-leave-to {
    translate: none;
  }
  .mn-spin {
    animation-duration: 2.4s;
  }
}
</style>
