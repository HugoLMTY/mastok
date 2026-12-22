<!--
  MBridgeRequests — the screen that was asked: one card per screen that asks to be linked to this one, "{name} demande à
  se relier à cet écran", with "Accepter" and "Refuser". Most recent first; a card goes away when answered, declined by
  the other side's cancel, or expired (`expired` event). Nothing is received before the acceptance (that is the library's
  rule, the card is where the person gives it).
  When the relay vouches for the asker's account (`from.user`), the person's name is the main line ("{user} demande à se
  relier à cet écran", `requestTextUser`) and the screen's name the secondary one ("Depuis {name}", `requestFromScreen`);
  without `user` the card is the one above.

  Semantics: each card is `role="alertdialog"` named by its sentence, but nothing takes the focus, so a drag in progress
  is not interrupted: the buttons are reachable by Tab, and Escape with the focus inside a card declines it. A visually
  hidden `role="status"` line reads out each new request (polite). While an `MBridgeDialog` is open, its Tab loop goes on
  through the buttons of the cards (see there), so a keyboard user reaches Accepter / Refuser. Texts follow the library language; `{name}` is
  the asker's screen, `{user}` the account holder's name (the `*User` texts).

  Props   bridge  placement ('top' | 'bottom', default 'top')  max (cards shown, default 3; the rest wait behind)  texts
          teleport (`string | false`, default false: a selector or element to render into, e.g. 'body')
  Absolutely positioned in the nearest positioned ancestor, inside the safe area (`--mh-edge`). Above `MBridgeDialog` by
  default: `z-index: var(--mh-requests-z, calc(var(--mh-dialog-z, 60) + 10))`. When an ancestor makes a stacking context
  that keeps the cards under the dialog, give `teleport="body"`: the cards are then `position: fixed` in the safe area.
-->
<template>
  <Teleport :to="teleport || 'body'" :disabled="!teleport">
    <div class="mhb-requests" :class="[`mhb-requests--${placement}`, { 'mhb-requests--fixed': !!teleport }]" v-bind="{ ...NOAIR, ...$attrs }">
      <p class="mhb-requests__live" role="status" aria-live="polite" aria-atomic="true">{{ announced }}</p>
      <TransitionGroup name="mhb-card" tag="div" class="mhb-requests__list">
        <div
          v-for="r in shown"
          :key="r.id"
          class="mhb-card"
          role="alertdialog"
          :aria-labelledby="`${uid}-${r.id}`"
          :aria-describedby="screenOf(r) ? `${uid}-${r.id}-screen` : undefined"
          v-bind="{ 'data-request': r.id }"
          @keydown.esc.stop="answer(r.id, false)"
        >
          <span class="mhb-card__icon" aria-hidden="true"><MBridgeIcon name="link" :size="18" /></span>
          <div class="mhb-card__body">
            <p :id="`${uid}-${r.id}`" class="mhb-card__text">{{ sentence(r) }}</p>
            <p v-if="screenOf(r)" :id="`${uid}-${r.id}-screen`" class="mhb-card__screen" v-bind="{ 'data-screen': '' }">{{ fillText(t.requestFromScreen, { name: r.from.name, user: r.from.user ?? '' }) }}</p>
          </div>
          <div class="mhb-card__actions">
            <button type="button" class="mhb-card__btn mhb-card__btn--yes" :disabled="pending.has(r.id)" @click="answer(r.id, true)" v-bind="{ 'data-accept': '' }">{{ t.accept }}</button>
            <button type="button" class="mhb-card__btn" :disabled="pending.has(r.id)" @click="answer(r.id, false)" v-bind="{ 'data-decline': '' }">{{ t.decline }}</button>
          </div>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import { MBridgeIcon } from './bridge-icons'
import { fillText, useMBridgeTexts, type MBridgeTexts } from './bridge-texts'
import { bridgeLabel, bridgeScreen } from './bridge-label'
import type { BridgeLike, BridgeRequestLike } from './bridge-types'
import { useBridge } from './use-bridge'
import { NOAIR } from './use'

defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{ bridge?: BridgeLike | null; placement?: 'top' | 'bottom'; max?: number; texts?: Partial<MBridgeTexts>; teleport?: string | false }>(),
  { bridge: null, placement: 'top', max: 3, texts: undefined, teleport: false },
)

const uid = useId()
const t = useMBridgeTexts(() => props.texts)
const b = useBridge(() => props.bridge)
const shown = computed(() => b.requests.value.slice(0, Math.max(1, props.max)))
const pending = reactive(new Set<string>())

/** The sentence of a request: the holder's name first when the relay vouches for it. */
const sentence = (r: BridgeRequestLike) =>
  r.from.user && bridgeLabel(r.from) !== r.from.name
    ? fillText(t.value.requestTextUser, { user: bridgeLabel(r.from), name: r.from.name })
    : fillText(t.value.requestText, { name: r.from.name })
const screenOf = (r: BridgeRequestLike) => bridgeScreen(r.from)

// each new request is read out; the ones already waiting when this appears are not
const announced = ref('')
const seen = new Set(b.requests.value.map((r) => r.id))
watch(
  () => b.requests.value,
  (list) => {
    const fresh = list.filter((r) => !seen.has(r.id))
    for (const r of list) seen.add(r.id)
    if (fresh.length) announced.value = fresh.map((r) => [sentence(r), screenOf(r) && fillText(t.value.requestFromScreen, { name: r.from.name, user: r.from.user ?? '' })].filter(Boolean).join('. ')).join('. ')
  },
)

async function answer(id: string, yes: boolean) {
  if (pending.has(id)) return
  pending.add(id)
  try {
    await (yes ? b.accept(id) : b.decline(id))
  } finally {
    pending.delete(id)
  }
}
</script>

<style>
.mhb-requests {
  --mhb-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  position: absolute;
  left: 50%;
  z-index: var(--mh-requests-z, calc(var(--mh-dialog-z, 60) + 10));
  width: min(420px, calc(100% - 2 * var(--mh-edge, 12px)));
  transform: translateX(-50%);
  pointer-events: none;
}
.mhb-requests--fixed {
  position: fixed;
}
.mhb-requests__live {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.mhb-requests--top {
  top: calc(var(--mh-edge, 12px) + env(safe-area-inset-top, 0px));
}
.mhb-requests--bottom {
  bottom: calc(var(--mh-edge, 12px) + env(safe-area-inset-bottom, 0px));
}
.mhb-requests__list {
  display: grid;
  gap: 8px;
}
.mhb-requests--bottom .mhb-requests__list {
  align-content: end;
}
.mhb-card {
  box-sizing: border-box;
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 8px 10px;
  padding: 12px 14px;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: 18px;
  corner-shape: squircle;
  background: color-mix(in srgb, var(--card, #fff) 94%, transparent);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  box-shadow: var(--glass-shadow, 0 6px 22px rgb(0 0 0 / 18%));
  color: var(--foreground, #18181b);
  font-size: 14px;
  pointer-events: auto;
}
.mhb-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--mh-fill, var(--primary, #3d6be5)) 16%, transparent);
  color: var(--foreground, #18181b);
}
.mhb-card__body {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.mhb-card__text {
  margin: 0;
  font-weight: 600;
  line-height: 1.3;
}
.mhb-card__screen {
  margin: 0;
  overflow: hidden;
  color: var(--muted-foreground, #71717a);
  font-size: 13px;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mhb-card__actions {
  display: flex;
  grid-column: 1 / -1;
  gap: 8px;
  justify-content: flex-end;
}
.mhb-card__btn {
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
.mhb-card__btn--yes {
  border-color: transparent;
  background: var(--mh-fill, var(--primary, #3d6be5));
  color: var(--mh-ink, var(--primary-foreground, #fff));
}
.mhb-card__btn:disabled {
  opacity: 0.55;
  cursor: default;
}
.mhb-card__btn:focus-visible {
  outline: 2px solid var(--ring, #3d6be5);
  outline-offset: 2px;
}
.mhb-card-enter-active,
.mhb-card-leave-active {
  transition: opacity 0.2s ease, translate 0.24s var(--mhb-ease);
}
.mhb-card-leave-active {
  position: absolute;
  width: 100%;
}
.mhb-card-move {
  transition: translate 0.24s var(--mhb-ease);
}
.mhb-card-enter-from,
.mhb-card-leave-to {
  opacity: 0;
  translate: 0 -8px;
}
.mhb-requests--bottom .mhb-card-enter-from,
.mhb-requests--bottom .mhb-card-leave-to {
  translate: 0 8px;
}
@media (prefers-reduced-motion: reduce) {
  .mhb-card-enter-active,
  .mhb-card-leave-active,
  .mhb-card-move {
    transition: opacity 0.1s linear;
  }
  .mhb-card-enter-from,
  .mhb-card-leave-to,
  .mhb-requests--bottom .mhb-card-enter-from,
  .mhb-requests--bottom .mhb-card-leave-to {
    translate: none;
  }
}
</style>
