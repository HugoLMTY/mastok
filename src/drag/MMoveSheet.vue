<!--
  MMoveSheet — the way to move without dragging ("Move to…"): a sheet that lists the destinations (the flattened tree, with
  depth), greys those the same `accept` function refuses, and ends in a `move` event that you handle exactly like `drop` of
  `MDrag`. A pointer drag is not available to a keyboard or a screen reader: offer this next to it.

  - Keyboard: Up / Down / Home / End move among the destinations that accept (the refused ones are skipped), Enter or Space
    chooses, Escape closes; focus goes into the sheet when it opens and comes back to where it was when it closes.
    A click on a destination that refuses does nothing but say so.
  - Reading: `role="dialog"` with a `listbox` of options (`aria-disabled` on refusals, `aria-activedescendant`); the result
    ("Moved to X", or why not) is written in a polite live region that stays in the page when the sheet is gone.
  - Motion: the backdrop fades, the panel fades and rises a few pixels (~300 ms); reduced motion: a plain fade.
  - Drawn with theme variables (`--card`, `--foreground`, `--muted-foreground`, `--primary`, `--border`, `--ring`).

  Props    open (v-model:open) · destinations · source · accept · item · current · texts · to (teleport target, 'body'; `false` = in place)
  Emits    update:open · move (the destination) · refuse (the destination chosen but refused) · close
  Slot     destination `{ destination, accepted }` (default: icon + label)
-->
<template>
  <span class="mms-live" role="status" aria-live="polite" aria-atomic="true">{{ announcement }}</span>
  <Teleport :to="to === false ? undefined : to" :disabled="to === false">
    <Transition name="mms">
      <div v-if="open" class="mms-root" @keydown="onKey">
        <div class="mms-backdrop" aria-hidden="true" @click="close" />
        <div ref="panel" class="mms-panel" role="dialog" aria-modal="true" :aria-label="heading" tabindex="-1">
          <header class="mms-head">
            <h2 class="mms-title">{{ heading }}</h2>
            <button type="button" class="mms-close" :aria-label="t.close" @click="close">×</button>
          </header>
          <ul class="mms-list" role="listbox" :aria-label="t.destinations" :aria-activedescendant="activeId ? optionId(activeId) : undefined">
            <li
              v-for="d in destinations"
              :id="optionId(d.id)"
              :key="d.id"
              class="mms-option"
              :class="{ 'is-active': d.id === activeId, 'is-refused': !canGo(d), 'is-here': d.id === current }"
              role="option"
              :aria-selected="d.id === activeId"
              :aria-disabled="!canGo(d) || undefined"
              :style="{ '--mms-depth': d.depth }"
              @click="choose(d)"
              @pointermove="hoverOption(d)"
            >
              <slot name="destination" :destination="d" :accepted="canGo(d)">
                <component :is="d.icon" v-if="d.icon" class="mms-icon" :size="18" aria-hidden="true" />
                <span class="mms-label">{{ d.label }}</span>
              </slot>
              <span v-if="d.id === current" class="mms-note">{{ t.here }}</span>
              <span v-else-if="!canGo(d)" class="mms-note">{{ t.refused }}</span>
            </li>
          </ul>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { fillDragText, useMDragTexts, type MDragTexts } from './texts'
import type { MoveDestination } from './types'

const props = withDefaults(
  defineProps<{
    open: boolean
    /** The flattened tree: one line per destination, in reading order. */
    destinations: readonly MoveDestination[]
    /** What moves (the payload given to `v-drag-source`). Passed to `accept`. */
    source?: unknown
    /** The very function given to `MDrag`: `(source, target) => boolean`; the target is the destination's `payload` (else its `id`). */
    accept?: (source: any, target: any) => boolean
    /** Name of what moves, for the title and the announcement. */
    item?: string
    /** The destination where the item already is: shown as "here", not chosen. */
    current?: string
    texts?: Partial<MDragTexts>
    /** Where the sheet is teleported. `false`: drawn in place. */
    to?: string | false
  }>(),
  { source: undefined, accept: undefined, item: undefined, current: undefined, texts: undefined, to: 'body' },
)

const emit = defineEmits<{
  'update:open': [open: boolean]
  move: [destination: MoveDestination]
  refuse: [destination: MoveDestination]
  close: []
}>()

defineSlots<{ destination(props: { destination: MoveDestination; accepted: boolean }): unknown }>()

const t = useMDragTexts(() => props.texts)
const heading = computed(() => (props.item ? fillDragText(t.value.titleItem, { item: props.item }) : t.value.title))

const uid = Math.random().toString(36).slice(2, 8)
const optionId = (id: string) => `mms-${uid}-${id}`

function canGo(d: MoveDestination): boolean {
  if (d.id === props.current) return false
  if (!props.accept) return true
  try {
    return !!props.accept(props.source, d.payload !== undefined ? d.payload : d.id)
  } catch {
    return false
  }
}

const activeId = ref<string | null>(null)
const announcement = ref('')
const panel = ref<HTMLElement | null>(null)
let returnFocus: HTMLElement | null = null
let clearTimer: ReturnType<typeof setTimeout> | undefined

const enabled = () => props.destinations.filter(canGo)

function announce(text: string) {
  // The same text twice must be read twice: empty the region first.
  announcement.value = ''
  nextTick(() => (announcement.value = text))
  clearTimeout(clearTimer)
  clearTimer = setTimeout(() => (announcement.value = ''), 6000)
}

function close() {
  emit('update:open', false)
  emit('close')
}

function choose(d: MoveDestination) {
  if (d.id === props.current) return
  if (!canGo(d)) {
    announce(fillDragText(t.value.notAccepted, { to: d.label, item: props.item }))
    emit('refuse', d)
    return
  }
  emit('move', d)
  announce(fillDragText(props.item ? t.value.movedItem : t.value.moved, { to: d.label, item: props.item }))
  emit('update:open', false)
}

function step(delta: 1 | -1 | 'first' | 'last') {
  const list = enabled()
  if (!list.length) return
  if (delta === 'first') return void (activeId.value = list[0]!.id)
  if (delta === 'last') return void (activeId.value = list[list.length - 1]!.id)
  const i = list.findIndex((d) => d.id === activeId.value)
  const next = i < 0 ? (delta === 1 ? 0 : list.length - 1) : (i + delta + list.length) % list.length
  activeId.value = list[next]!.id
}

function hoverOption(d: MoveDestination) {
  if (canGo(d)) activeId.value = d.id
}

function onKey(e: KeyboardEvent) {
  switch (e.key) {
    case 'ArrowDown': step(1); break
    case 'ArrowUp': step(-1); break
    case 'Home': step('first'); break
    case 'End': step('last'); break
    case 'Enter':
    case ' ': {
      const d = props.destinations.find((x) => x.id === activeId.value)
      if (d) choose(d)
      break
    }
    case 'Escape': close(); break
    default: return
  }
  e.preventDefault()
  e.stopPropagation()
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      returnFocus = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null
      const first = enabled()[0]
      activeId.value = first ? first.id : null
      if (!first) announce(t.value.empty)
      await nextTick()
      panel.value?.focus({ preventScroll: true })
    } else {
      const el = returnFocus
      returnFocus = null
      await nextTick()
      el?.focus?.({ preventScroll: true })
    }
  },
  { immediate: true, flush: 'post' },
)

// While the sheet is open the active line stays in view.
watch(activeId, async (id) => {
  if (!id) return
  await nextTick()
  const el = document.getElementById(optionId(id))
  el?.scrollIntoView?.({ block: 'nearest' })
})

onBeforeUnmount(() => clearTimeout(clearTimer))
</script>

<style>
.mms-live {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
.mms-root {
  position: fixed;
  inset: 0;
  z-index: var(--mms-z, 2000000);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.mms-backdrop {
  position: absolute;
  inset: 0;
  background: rgb(0 0 0 / 0.4);
}
.mms-panel {
  position: relative;
  width: min(100%, var(--mms-width, 440px));
  max-height: min(70vh, 560px);
  display: flex;
  flex-direction: column;
  margin: 0 0 var(--mms-gap, 0px);
  border-radius: var(--radius, 12px) var(--radius, 12px) 0 0;
  background: color-mix(in srgb, var(--card, #1f1f23) 92%, transparent);
  color: var(--foreground, #f4f4f5);
  -webkit-backdrop-filter: blur(24px) saturate(160%);
  backdrop-filter: blur(24px) saturate(160%);
  box-shadow: 0 -12px 40px rgb(0 0 0 / 0.35);
  outline: none;
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
@media (min-width: 640px) {
  .mms-root {
    align-items: center;
  }
  .mms-panel {
    border-radius: var(--radius, 12px);
  }
}
.mms-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px 8px;
}
.mms-title {
  flex: 1;
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}
.mms-close {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--muted-foreground, #a1a1aa);
  font-size: 22px;
  line-height: 1;
  width: 36px;
  height: 36px;
  border-radius: 999px;
  cursor: pointer;
}
.mms-close:hover,
.mms-close[data-gos-air] {
  background: var(--muted, rgb(255 255 255 / 0.08));
}
.mms-close:focus-visible {
  outline: 2px solid var(--ring, #3b82f6);
}
.mms-list {
  list-style: none;
  margin: 0;
  padding: 4px 8px 12px;
  overflow-y: auto;
}
.mms-option {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 6px 12px 6px calc(12px + var(--mms-depth, 0) * 18px);
  border-radius: calc(var(--radius, 12px) - 2px);
  cursor: pointer;
  transition: background-color 120ms ease;
}
.mms-option.is-active {
  background: color-mix(in srgb, var(--primary, #3b82f6) 18%, transparent);
  outline: 2px solid var(--primary, #3b82f6);
  outline-offset: -2px;
}
.mms-option.is-refused,
.mms-option.is-here {
  opacity: 0.45;
  cursor: not-allowed;
  filter: grayscale(1);
}
.mms-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mms-icon {
  flex: none;
  color: var(--muted-foreground, #a1a1aa);
}
.mms-note {
  flex: none;
  font-size: 12px;
  color: var(--muted-foreground, #a1a1aa);
}
/* Opens and closes: the backdrop fades, the panel fades and rises a few pixels. */
.mms-enter-active,
.mms-leave-active {
  transition: opacity var(--mms-ms, 300ms) var(--mms-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mms-enter-active .mms-panel,
.mms-leave-active .mms-panel {
  transition: transform var(--mms-ms, 300ms) var(--mms-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mms-enter-from,
.mms-leave-to {
  opacity: 0;
}
.mms-enter-from .mms-panel,
.mms-leave-to .mms-panel {
  transform: translateY(12px);
}
@media (prefers-reduced-motion: reduce) {
  .mms-enter-active .mms-panel,
  .mms-leave-active .mms-panel {
    transition: none;
  }
  .mms-enter-from .mms-panel,
  .mms-leave-to .mms-panel {
    transform: none;
  }
  .mms-option {
    transition: none;
  }
}
</style>
