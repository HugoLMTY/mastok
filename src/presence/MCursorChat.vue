<!--
  MCursorChat — MY cursor message: press `/` with the pointer over the view and a small input opens at the pointer; what is
  typed goes live to everyone (`chat.type`), Enter sends it (it stays a few seconds, then goes), Escape or an empty blur
  takes it back. Other people's messages are `MPresenceCursors`' (its `chat` prop).

  It is an overlay like `MPresenceCursors`: absolutely positioned over the nearest positioned ancestor (`inset: 0`),
  `pointer-events: none`; only the input bubble takes the pointer. It follows the pointer over its parent element (a passive
  `pointermove`), with the cursor labels' offset (+14, +18 px) so it never sits under the pointer, and flips to the left /
  above near the right / bottom edge. Every keydown inside the input stops propagating: the app's own shortcuts never fire
  while typing. After Enter, while the sent message is held, it is drawn as a bubble at the pointer (not interactive).

  The key is listened to on `window` in the capture phase (taken, the app's own key handlers never see it, and Firefox's
  quick find does not open). It opens the input only when: it is `shortcut`, no Ctrl / Meta / Alt, not composing, not repeated, not already handled, the
  target is not editable (input, textarea, select, contenteditable, `role="textbox"`), the pointer is inside the parent, `chat`
  is set and not `disabled`. The input is a native text field of 16 px (iOS Safari zooms below), `maxlength` = `chat.maxLength`,
  `enterkeyhint="send"`.

  Props   chat (a cursor chat, or null)  presence (optional, only for my colour: `presence.self.color`)  shortcut (default
          '/'; false: no key)  disabled  texts
  Methods open(at?: { x, y }) — opens the input (at: px from the overlay's top left; else the last pointer position, else the
          centre)   close() — closes it at once without sending or clearing (the typed text stays live until the chat's own
          timeout; call `chat.clear()` to take it back)
  Reduced motion: a fade only. Nothing pushes the layout.
-->
<template>
  <div ref="root" class="mp-chat">
    <Transition name="mp-chat">
      <div
        v-if="isOpen || sent"
        ref="bubble"
        class="mp-chat__bubble"
        v-bind="{ 'data-open': isOpen ? '' : undefined }"
        :style="{ '--mp-color': color, '--mp-ink': ink }"
      >
        <input
          v-if="isOpen"
          ref="input"
          class="mp-chat__input"
          type="text"
          autocomplete="off"
          autocapitalize="sentences"
          spellcheck="false"
          enterkeyhint="send"
          :maxlength="chat?.maxLength"
          :aria-label="texts.chatLabel"
          :placeholder="texts.chatPlaceholder"
          :value="value"
          @input="onInput"
          @keydown="onInputKey"
          @blur="onBlur"
        />
        <span v-else class="mp-chat__text">{{ sent }}</span>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { readableInk } from './color'
import { useMPresenceTexts, type MPresenceTexts } from './texts'
import type { ChatMessageLike, CursorChatLike, PresenceLike } from './types'

const props = withDefaults(
  defineProps<{ chat?: CursorChatLike | null; presence?: PresenceLike | null; shortcut?: string | false; disabled?: boolean; texts?: Partial<MPresenceTexts> }>(),
  { chat: null, presence: null, shortcut: '/', disabled: false },
)

const texts = useMPresenceTexts(() => props.texts)
const root = ref<HTMLElement | null>(null)
const bubble = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const isOpen = ref(false)
const value = ref('')
const mine = shallowRef<ChatMessageLike | null>(null)

const color = computed(() => props.presence?.self?.color || '#3d6be5')
const ink = computed(() => readableInk(color.value))
/** My sent message, while it is held and the input is closed. */
const sent = computed(() => (!isOpen.value && mine.value && !mine.value.typing && mine.value.text ? mine.value.text : ''))

/** The pointer, in px from the overlay's top left; null until it moved over the parent. Plain data, not reactive. */
let pointer: { x: number; y: number } | null = null
let inside = false
let host: HTMLElement | null = null

function boxOf() {
  const r = root.value?.getBoundingClientRect()
  return { left: r?.left ?? 0, top: r?.top ?? 0, width: root.value?.clientWidth ?? 0, height: root.value?.clientHeight ?? 0 }
}

/** Writes the bubble's transform: the labels' offset from the pointer, flipped near the right and bottom edges, kept inside. */
function place() {
  const el = bubble.value
  const at = pointer
  if (!el || !at) return
  const b = boxOf()
  const w = el.offsetWidth
  const h = el.offsetHeight
  let x = at.x + 14
  let y = at.y + 18
  if (b.width && x + w > b.width) x = at.x - 14 - w
  if (b.height && y + h > b.height) y = at.y - 18 - h
  x = Math.max(0, x)
  y = Math.max(0, y)
  el.style.transform = `translate3d(${x}px, ${y}px, 0)`
}

function onMove(e: PointerEvent) {
  const b = boxOf()
  pointer = { x: e.clientX - b.left, y: e.clientY - b.top }
  inside = true
  if (isOpen.value || sent.value) place()
}
const onLeave = () => { inside = false }

const editable = (t: EventTarget | null): boolean => {
  const el = t as HTMLElement | null
  if (!el || typeof el.tagName !== 'string') return false
  const tag = el.tagName.toLowerCase()
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable === true || el.getAttribute('contenteditable') === '' || el.getAttribute('contenteditable') === 'true' || el.getAttribute('role') === 'textbox'
}

function onWindowKey(e: KeyboardEvent) {
  const key = props.shortcut
  if (key === false || !key || e.key !== key) return
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.repeat || e.defaultPrevented) return
  if (editable(e.target) || !inside || !props.chat || props.disabled) return
  e.preventDefault()
  e.stopPropagation()
  open()
}

async function open(at?: { x: number; y: number }) {
  if (!props.chat || props.disabled) return
  if (at) pointer = { x: at.x, y: at.y }
  else if (!pointer) { const b = boxOf(); pointer = { x: b.width / 2, y: b.height / 2 } }
  value.value = ''
  isOpen.value = true
  await nextTick()
  place()
  input.value?.focus({ preventScroll: true })
}

/** Closes the input. What is typed stays as it is for the chat: `finish` sends or clears first. */
function close() {
  isOpen.value = false
}

/** Sends what is typed, or clears when empty, then closes. */
function finish(send: boolean) {
  if (!isOpen.value) return
  const c = props.chat
  const text = value.value.trim()
  isOpen.value = false
  if (!c) return
  if (send && text) c.send()
  else c.clear()
}

function onInput(e: Event) {
  const v = (e.target as HTMLInputElement).value
  value.value = v
  props.chat?.type(v)
  void nextTick(place)
}

function onInputKey(e: KeyboardEvent) {
  e.stopPropagation()
  if (e.isComposing) return
  if (e.key === 'Enter') {
    e.preventDefault()
    if (value.value.trim()) finish(true)
    else finish(false)
  } else if (e.key === 'Escape') {
    e.preventDefault()
    finish(false)
  }
}

const onBlur = () => finish(true)

watch(
  () => props.chat,
  (c, _old, onCleanup) => {
    if (isOpen.value) isOpen.value = false
    mine.value = c ? c.mine() : null
    if (!c) return
    const off = c.on('message', () => { mine.value = c.mine() })
    onCleanup(off)
  },
  { immediate: true, flush: 'sync' },
)

watch(
  () => props.disabled,
  (d) => { if (d && isOpen.value) { props.chat?.clear(); isOpen.value = false } },
)

watch(sent, (s) => { if (s) void nextTick(place) })

onMounted(() => {
  host = root.value?.parentElement ?? null
  host?.addEventListener('pointermove', onMove, { passive: true })
  host?.addEventListener('pointerleave', onLeave)
  window.addEventListener('keydown', onWindowKey, true)   // capture: the app's own window listeners never see the key
})
onBeforeUnmount(() => {
  host?.removeEventListener('pointermove', onMove)
  host?.removeEventListener('pointerleave', onLeave)
  window.removeEventListener('keydown', onWindowKey, true)
})

defineExpose({ open, close })
</script>

<style>
.mp-chat {
  position: absolute;
  inset: 0;
  z-index: calc(var(--mp-z, 30) + 1);
  overflow: hidden;
  pointer-events: none;
}
.mp-chat__bubble {
  position: absolute;
  top: 0;
  left: 0;
  max-width: 240px;
  padding: 4px 10px;
  border-radius: 12px;
  background: var(--mp-color, #3d6be5);
  box-shadow: 0 1px 4px rgb(0 0 0 / 25%);
  color: var(--mp-ink, #fff);
  font-size: 13px;
  line-height: 1.4;
  transform-origin: 0 0;
}
.mp-chat__bubble[data-open] {
  pointer-events: auto;
}
.mp-chat__input {
  display: block;
  box-sizing: border-box;
  width: 200px;
  max-width: 100%;
  margin: 0;
  padding: 2px 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  /* 16 px: Safari on iOS zooms the page into a smaller field. */
  font-size: 16px;
  outline: none;
}
.mp-chat__input::placeholder {
  color: inherit;
  opacity: 0.65;
}
.mp-chat__text {
  display: -webkit-box;
  overflow: hidden;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  line-clamp: 4;
  white-space: pre-wrap;
}
.mp-chat-enter-active,
.mp-chat-leave-active {
  transition: opacity 150ms ease;
}
.mp-chat-enter-from,
.mp-chat-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .mp-chat-enter-active,
  .mp-chat-leave-active {
    transition: opacity 0.1s linear;
  }
}
</style>
