<!--
  MHandoffNotice — a short line about what a handoff just did, driven by its events: "Envoyé vers {name}" / "Copié vers
  {name}" (the source, `sent`), "Reçu de {name}" (the target, `received`), and, when a send failed, why in plain words (one
  per reason: refused, timeout, unsupported kind…). A cancelled transfer says nothing. The newest replaces the one shown;
  it hides itself after `duration` ms. A transfer of kind `note` (`mastok/notes`) says nothing here: the note tells itself.

  Props   handoff (anything with `on('sent' | 'received' | 'transfer')`)  duration (ms, default 4000; 0 keeps it)
          placement ('top' | 'bottom', default 'bottom')  texts
          explain (`(e: TransferEventLike) => string | null | undefined`: called for a failure this notice would show; a
          non-empty string is shown as is, instead of the reason's text; otherwise the default text)
  The host is `role="status"` (always there, so a screen reader hears the line when it appears); it is absolutely
  positioned in the nearest positioned ancestor, inside the safe area, `--mh-edge-bottom` / `--mh-edge-top` from the edge
  (each falls back to `--mh-edge`, 12px). Its `z-index` is `--mh-z` + 2, above the dragged card (`MHandoffCard`, `--mh-z` + 1),
  so a card passes beneath it (this holds when they share a stacking context).
-->
<template>
  <div class="mh-notice-host" :class="`mh-notice-host--${placement}`" role="status" aria-live="polite" aria-atomic="true" v-bind="NOAIR">
    <Transition name="mh-notice">
      <p v-if="notice" :key="notice.n" class="mh-notice" :class="`mh-notice--${notice.kind}`" v-bind="{ 'data-kind': notice.kind }">
        <MHandoffIcon :name="notice.kind === 'error' ? 'triangle-alert' : notice.kind === 'received' ? 'arrow-right-left' : 'check'" :size="16" />
        <span>{{ notice.text }}</span>
      </p>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { onScopeDispose, ref, watch } from 'vue'
import { MHandoffIcon } from './icon'
import { NOAIR } from './use'
import { FAIL_TEXT, fillName, useMHandoffTexts, type MHandoffTexts } from './texts'
import type { HandoffLike, TransferEventLike } from './types'

const props = withDefaults(
  defineProps<{ handoff?: HandoffLike | null; duration?: number; placement?: 'top' | 'bottom'; texts?: Partial<MHandoffTexts>; explain?: (e: TransferEventLike) => string | null | undefined }>(),
  { handoff: null, duration: 4000, placement: 'bottom' },
)

const t = useMHandoffTexts(() => props.texts)
const notice = ref<{ n: number; kind: 'sent' | 'received' | 'error'; text: string } | null>(null)
let count = 0
let timer: ReturnType<typeof setTimeout> | null = null

function show(kind: 'sent' | 'received' | 'error', text: string) {
  if (timer !== null) clearTimeout(timer)
  notice.value = { n: ++count, kind, text }
  timer = props.duration > 0 ? setTimeout(() => { timer = null; notice.value = null }, props.duration) : null
}
onScopeDispose(() => { if (timer !== null) clearTimeout(timer) })

watch(
  () => props.handoff,
  (h, _old, onCleanup) => {
    if (!h) return
    const offs = [
      // a note (`mastok/notes`) says on itself what became of it
      h.on('sent', (e) => { if (e.kind !== 'note') show('sent', fillName(e.mode === 'copy' ? t.value.copied : t.value.sent, e.peer.name)) }),
      h.on('received', (e) => { if (e.kind !== 'note') show('received', fillName(t.value.received, e.peer.name)) }),
      h.on('transfer', (e) => {
        if (e.kind === 'note') return
        if (e.role !== 'source' || e.phase !== 'failed' || !e.reason || e.reason === 'cancelled') return
        const why = props.explain?.(e)
        show('error', typeof why === 'string' && why ? why : fillName(t.value[FAIL_TEXT[e.reason]], e.peer.name))
      }),
    ]
    onCleanup(() => offs.forEach((off) => off()))
  },
  { immediate: true },
)
</script>

<style>
.mh-notice-host {
  --mh-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  position: absolute;
  left: 50%;
  z-index: calc(var(--mh-z, 40) + 2);
  display: flex;
  justify-content: center;
  max-width: calc(100% - 2 * var(--mh-edge, 12px));
  transform: translateX(-50%);
  pointer-events: none;
  transition: top 0.2s ease, bottom 0.2s ease;
}
/* `--mh-notice-lift`: room left for the action chips while they are shown (`MHandoff` with `actions` sets the class) */
.mh-notice-host--top {
  top: calc(var(--mh-edge-top, var(--mh-edge, 12px)) + env(safe-area-inset-top, 0px));
}
.mh-notice-host--bottom {
  bottom: calc(var(--mh-edge-bottom, var(--mh-edge, 12px)) + env(safe-area-inset-bottom, 0px));
}
.mh-notice-host--lifted.mh-notice-host--top {
  top: calc(var(--mh-edge-top, var(--mh-edge, 12px)) + env(safe-area-inset-top, 0px) + var(--mh-notice-lift, 84px));
}
.mh-notice-host--lifted.mh-notice-host--bottom {
  bottom: calc(var(--mh-edge-bottom, var(--mh-edge, 12px)) + env(safe-area-inset-bottom, 0px) + var(--mh-notice-lift, 84px));
}
.mh-notice {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 10px 16px;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: 16px;
  corner-shape: squircle;
  background: color-mix(in srgb, var(--card, #fff) 90%, transparent);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  box-shadow: var(--glass-shadow, 0 4px 18px rgb(0 0 0 / 14%));
  color: var(--foreground, #18181b);
  font-size: 14px;
  font-weight: 500;
}
.mh-notice--sent svg,
.mh-notice--received svg {
  color: var(--mh-ok, var(--chart-2, #16a34a));
}
.mh-notice--error svg {
  color: var(--mh-bad, var(--destructive, #dc2626));
}
.mh-notice-enter-active,
.mh-notice-leave-active {
  transition: opacity 0.2s ease, translate 0.24s var(--mh-ease, ease);
}
.mh-notice-enter-from,
.mh-notice-leave-to {
  opacity: 0;
  translate: 0 6px;
}
@media (prefers-reduced-motion: reduce) {
  .mh-notice-host {
    transition: none;
  }
  .mh-notice-enter-active,
  .mh-notice-leave-active {
    transition: opacity 0.1s linear;
  }
  .mh-notice-enter-from,
  .mh-notice-leave-to {
    translate: none;
  }
}
</style>
