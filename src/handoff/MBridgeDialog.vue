<!--
  MBridgeDialog — a small modal around `MBridgePanel`: `role="dialog"` `aria-modal="true"` named by the panel's heading,
  focus goes in when it opens (the selected tab) and comes back to what had it when it closes, Tab stays inside, Escape and a
  press on the backdrop close it. It closes by itself when a bridge opens (`closeOnOpen`).

  Props   modelValue (v-model: open)  bridge  linkBase  texts  tab (v-model)  nearbyVisible (v-model)  closeOnOpen (default true)
          code (v-model, the join code, see `MBridgePanel`)  nearby (boolean | 'auto', default 'auto', see `MBridgePanel`)
          teleport (to the body, default false: it is fixed anyway)
  Emits   update:modelValue  update:tab  update:nearbyVisible  update:code  opened ({ id, name, user? })  close
  Slots   qr ({ code, link }), passed to the panel
  The backdrop is `position: fixed`, over everything (`--mh-dialog-z`, 60). The request cards of `MBridgeRequests` sit above
  it by default (`--mh-requests-z`), and stay usable while the dialog is open: a press on a card is not a press on the
  backdrop (nothing closes), and while it is open the Tab loop is the dialog's controls followed by the buttons of the
  request cards, wherever the cards are in the page (`.mhb-requests [data-request]`); the focus never leaves that loop.
  Answering a request does not close the dialog; it closes by itself only when the bridge opens (`closeOnOpen`).
-->
<template>
  <Teleport to="body" :disabled="!teleport">
    <Transition name="mhb-dialog">
      <div v-if="modelValue" class="mhb-backdrop" @pointerdown.self="close">
        <div ref="box" class="mhb-dialog" role="dialog" aria-modal="true" :aria-labelledby="headingId" tabindex="-1" @keydown="onKey">
          <MBridgePanel
            v-model:tab="tab"
            v-model:nearby-visible="nearbyVisible"
            v-model:code="code"
            :nearby="nearby"
            :bridge="bridge"
            :link-base="linkBase"
            :texts="texts"
            :heading-id="headingId"
            closable
            @opened="onOpened"
            @close="close"
          >
            <template v-if="$slots.qr" #qr="slotProps"><slot name="qr" v-bind="slotProps" /></template>
          </MBridgePanel>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, onScopeDispose, ref, useId, watch } from 'vue'
import { MBRIDGE_REQUEST_SELECTOR } from './bridge-label'
import MBridgePanel from './MBridgePanel.vue'
import type { MBridgeTexts } from './bridge-texts'
import type { BridgeLike } from './bridge-types'

const props = withDefaults(
  defineProps<{ modelValue?: boolean; bridge?: BridgeLike | null; linkBase?: string; texts?: Partial<MBridgeTexts>; closeOnOpen?: boolean; teleport?: boolean; nearby?: boolean | 'auto' }>(),
  { modelValue: false, bridge: null, linkBase: undefined, texts: undefined, closeOnOpen: true, teleport: false, nearby: 'auto' },
)
const emit = defineEmits<{ 'update:modelValue': [open: boolean]; opened: [peer: { id: string; name: string; user?: string }]; close: [] }>()
const tab = defineModel<'receive' | 'join'>('tab', { default: 'receive' })
const nearbyVisible = defineModel<boolean>('nearbyVisible', { default: false })
const code = defineModel<string>('code', { default: '' })

const headingId = `${useId()}-title`
const box = ref<HTMLElement | null>(null)
let returnTo: HTMLElement | null = null

function close() {
  emit('update:modelValue', false)
  emit('close')
}
function onOpened(peer: { id: string; name: string; user?: string }) {
  emit('opened', peer)
  if (props.closeOnOpen) close()
}
const STOPS = 'button:not([tabindex="-1"]), input:not([tabindex="-1"]), [href], [tabindex]:not([tabindex="-1"])'
const usable = (list: Iterable<HTMLElement>) => [...list].filter((el) => !(el as HTMLButtonElement).disabled)
/** What Tab goes through: the dialog's controls, then the buttons of the request cards (they sit outside the dialog). */
const loop = () => [
  ...usable(box.value?.querySelectorAll<HTMLElement>(STOPS) ?? []),
  ...usable(document.querySelectorAll<HTMLElement>(`${MBRIDGE_REQUEST_SELECTOR} button`)),
]
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  e.stopPropagation()
  e.preventDefault()
  close()
}
// Tab is read at the document so that it also sees the focus inside a request card (outside the dialog's element). The
// loop is walked here, not left to the browser: the cards may sit before or after the dialog in the page.
function onTab(e: KeyboardEvent) {
  if (e.key !== 'Tab' || e.defaultPrevented) return
  const list = loop()
  e.preventDefault()
  if (!list.length) return
  const step = e.shiftKey ? -1 : 1
  let at = list.indexOf(document.activeElement as HTMLElement)
  if (at < 0) at = e.shiftKey ? 0 : -1
  // a stop that does not take the focus (hidden by the app's own slot content, say) is stepped over, never a dead end
  for (let tries = 0; tries < list.length; tries++) {
    at = (at + step + list.length) % list.length
    const el = list[at]!
    el.focus()
    if (document.activeElement === el) return
  }
}

watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      returnTo = document.activeElement as HTMLElement | null
      await nextTick()
      ;(box.value?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]') ?? box.value)?.focus()
    } else {
      returnTo?.focus?.()
      returnTo = null
    }
  },
)
watch(
  () => props.modelValue,
  (open, _old, onCleanup) => {
    if (!open) return
    document.addEventListener('keydown', onTab)
    onCleanup(() => document.removeEventListener('keydown', onTab))
  },
  { immediate: true },
)
onScopeDispose(() => { returnTo = null })
</script>

<style>
.mhb-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--mh-dialog-z, 60);
  display: grid;
  place-items: center;
  padding: max(12px, env(safe-area-inset-top, 0px)) 12px;
  background: color-mix(in srgb, #000 40%, transparent);
}
.mhb-dialog {
  width: min(440px, 100%);
  max-height: 100%;
  overflow: auto;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: 22px;
  corner-shape: squircle;
  background: var(--card, #fff);
  box-shadow: var(--glass-shadow, 0 12px 40px rgb(0 0 0 / 28%));
  outline: none;
}
.mhb-dialog-enter-active,
.mhb-dialog-leave-active {
  transition: opacity 0.18s ease;
}
.mhb-dialog-enter-from,
.mhb-dialog-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .mhb-dialog-enter-active,
  .mhb-dialog-leave-active {
    transition: opacity 0.08s linear;
  }
}
</style>
