<!--
  MBridgePanel — the one panel a person opens to connect the screen of ANOTHER account to this one (a bridge, see
  `bridge` in gesture-os's relay). A plain panel: the app puts it in a window, a sheet or `MBridgeDialog`.

  Two tabs. "Recevoir" (be reached): a button gets a code (`bridge.offer()`), shown large and grouped (`ABC 234`) with a
  countdown, a "Nouveau code" button, the `#qr` slot (`{ code, link }`: the app draws the QR with its own library), and the
  switch "Visible à proximité" (`bridge.setNearby`). "Rejoindre" (reach a screen): an input for the code that takes any
  case, spaces, dashes or a pasted link, formats it and joins as soon as it is complete (`bridge.join`); then a waiting
  line until the other screen accepts (`opened`), declines or lets the request expire; below, the screens nearby
  (`bridge.nearby()`, a refresh button, `bridge.ask(handle)`). Every failure is a plain sentence (`REASON_TEXT`).

  Props   bridge (`BridgeLike`)  linkBase (what the QR link starts with; default: this page without its hash)  texts
          tab (v-model, 'receive' | 'join', default 'receive')  nearbyVisible (v-model, the switch)
          closable (a close button in the header; emits `close`)  headingId (id of the heading, for a dialog's label)
          code (v-model, string, default '': the join code, see below)
          nearby (boolean | 'auto', default 'auto': 'auto' shows the "nearby" switch and list only while the relay can do
          it (`bridge.canNearby()`, the `nearby` event; an object without them can), false hides them, true shows them)
  Emits   opened ({ id, name, user? }: a bridge opened, on either side)  close
  Slots   qr ({ code, link })
  Tabs: arrows, Home and End move between them.

  `code` fills the join input: what arrives is cleaned like a typed code (`cleanBridgeCode`, a pasted link gives its code) and
  shown grouped (`ABC 234`); a non-empty code that arrives from outside, at mount or later, switches the tab to "join"; what
  the person types updates the model (the clean code, without the space). It never joins by itself: a link must not open a
  request without a gesture, the person presses "Se relier". A value that cleans to something else is written back cleaned
  (to '' when nothing is left). While a join is waiting the input is locked and an outside value is put back as it was.
  The model is cleared when the bridge opens (the code is spent) and by "Réessayer"; a refusal, an expiry or an error keep it.

  When `nearby` hides the switch and the list, the panel never calls `setNearby` or `nearby()`, and a `nearbyVisible` that was
  true goes back to false (the bridge is not told: it cannot do it).
-->
<template>
  <section class="mhb-panel" :aria-labelledby="headingId" v-bind="NOAIR">
    <header class="mhb-head">
      <h2 :id="headingId" class="mhb-title">{{ t.panelLabel }}</h2>
      <button v-if="closable" type="button" class="mhb-iconbtn" :aria-label="t.close" @click="emit('close')">
        <MBridgeIcon name="x" :size="18" />
      </button>
    </header>

    <div class="mhb-tabs" role="tablist" :aria-label="t.tabsLabel" @keydown="onTabKey">
      <button
        v-for="k in TABS"
        :id="`${uid}-tab-${k}`"
        :key="k"
        type="button"
        role="tab"
        class="mhb-tab"
        :aria-selected="tab === k"
        :aria-controls="`${uid}-panel-${k}`"
        :tabindex="tab === k ? 0 : -1"
        v-bind="{ 'data-tab': k }"
        @click="tab = k"
      >{{ k === 'receive' ? t.tabReceive : t.tabJoin }}</button>
    </div>

    <!-- be reached -->
    <div v-if="tab === 'receive'" :id="`${uid}-panel-receive`" class="mhb-body" role="tabpanel" :aria-labelledby="`${uid}-tab-receive`" v-bind="d({ 'data-panel': 'receive' })">
      <p class="mhb-text">{{ t.receiveIntro }}</p>

      <div v-if="b.code.value" class="mhb-codebox" :class="{ 'mhb-codebox--expired': b.expired.value }">
        <p class="mhb-code" v-bind="{ 'data-code': '' }">
          <span aria-hidden="true" v-bind="{ 'data-code-visible': '' }">{{ groupBridgeCode(b.code.value) }}</span>
          <span class="mhb-sr">{{ t.codeLabel }} : {{ [...b.code.value].join(' ') }}</span>
        </p>
        <p v-if="!b.expired.value" class="mhb-count" role="timer" v-bind="{ 'data-count': '' }">{{ fillText(t.codeExpires, { time: clock(b.remaining.value) }) }}</p>
        <p v-else class="mhb-count mhb-count--expired" role="status" v-bind="{ 'data-count': '' }">{{ t.codeExpired }}</p>
        <div v-if="$slots.qr && !b.expired.value" class="mhb-qr" role="img" :aria-label="t.qrLabel" v-bind="{ 'data-qr': '' }">
          <slot name="qr" :code="b.code.value" :link="link" />
        </div>
      </div>

      <button type="button" class="mhb-btn" :class="{ 'mhb-btn--primary': !b.code.value || b.expired.value }" :disabled="b.offering.value" @click="b.getOffer()" v-bind="{ 'data-get-code': '' }">
        <MBridgeIcon v-if="b.code.value" name="refresh-cw" :size="16" />
        {{ b.code.value ? t.newCode : t.getCode }}
      </button>
      <p v-if="b.offerError.value" class="mhb-error" role="alert" v-bind="{ 'data-offer-error': '' }">{{ t[b.offerError.value] }}</p>

      <div v-if="showNearby" class="mhb-switchrow" v-bind="{ 'data-nearby-row': '' }">
        <button
          :id="`${uid}-nearby`"
          type="button"
          role="switch"
          class="mhb-switch"
          :aria-checked="nearbyVisible"
          :aria-describedby="`${uid}-nearby-hint`"
         
          @click="toggleVisible" v-bind="{ 'data-nearby-switch': '' }"><span class="mhb-switch__knob" aria-hidden="true" /></button>
        <label :for="`${uid}-nearby`" class="mhb-switch__label">{{ t.nearbySwitch }}</label>
      </div>
      <p v-if="showNearby" :id="`${uid}-nearby-hint`" class="mhb-hint">{{ t.nearbyHint }}</p>
    </div>

    <!-- reach a screen -->
    <div v-else :id="`${uid}-panel-join`" class="mhb-body" role="tabpanel" :aria-labelledby="`${uid}-tab-join`" v-bind="d({ 'data-panel': 'join' })">
      <p class="mhb-text">{{ t.joinIntro }}</p>

      <form class="mhb-form" @submit.prevent="submit">
        <label :for="`${uid}-code`" class="mhb-label">{{ t.joinInputLabel }}</label>
        <div class="mhb-row">
          <input
            :id="`${uid}-code`"
            ref="input"
            class="mhb-input"
            type="text"
            :value="typed"
            :placeholder="t.joinPlaceholder"
            :disabled="busy"
            :aria-invalid="b.status.value === 'error' ? 'true' : undefined"
            :aria-describedby="`${uid}-join-status`"
            autocomplete="off"
            autocapitalize="characters"
            autocorrect="off"
            spellcheck="false"
            enterkeyhint="go"
           
            @input="onInput" v-bind="{ 'data-code-input': '' }" />
          <button type="submit" class="mhb-btn mhb-btn--primary" :disabled="busy" v-bind="{ 'data-join-submit': '' }">{{ t.joinSubmit }}</button>
        </div>
      </form>

      <div :id="`${uid}-join-status`" class="mhb-status" role="status" aria-live="polite" v-bind="{ 'data-join-status': '' }">
        <template v-if="b.status.value === 'sending'"><span class="mhb-spin" aria-hidden="true" />{{ t.joinSending }}</template>
        <template v-else-if="b.status.value === 'waiting'">
          <span class="mhb-spin" aria-hidden="true" /><span v-bind="d({ 'data-waiting': '' })">{{ t.joinWaiting }}</span>
          <button type="button" class="mhb-link" @click="b.resetJoin()" v-bind="{ 'data-cancel': '' }">{{ t.joinCancel }}</button>
        </template>
        <template v-else-if="b.status.value === 'opened'">
          <MBridgeIcon name="check" :size="16" /><span v-bind="d({ 'data-opened': '' })">{{ fillText(t.joinOpened, { name: b.openedWith.value ?? '' }) }}</span>
        </template>
        <template v-else-if="b.status.value === 'declined' || b.status.value === 'expired'">
          <MBridgeIcon name="triangle-alert" :size="16" />
          <span v-bind="d({ 'data-result': b.status.value })">{{ b.status.value === 'declined' ? t.joinDeclined : t.joinExpired }}</span>
          <button type="button" class="mhb-link" @click="again" v-bind="{ 'data-again': '' }">{{ t.joinAgain }}</button>
        </template>
        <template v-else-if="b.status.value === 'error' && b.joinError.value">
          <MBridgeIcon name="triangle-alert" :size="16" /><span class="mhb-error-text" v-bind="{ 'data-join-error': '' }">{{ t[b.joinError.value] }}</span>
        </template>
      </div>

      <section v-if="showNearby" class="mhb-nearby" :aria-labelledby="`${uid}-nearby-title`">
        <div class="mhb-row mhb-row--between">
          <h3 :id="`${uid}-nearby-title`" class="mhb-subtitle">{{ t.nearbyTitle }}</h3>
          <button type="button" class="mhb-iconbtn" :aria-label="t.nearbyRefresh" :disabled="b.nearbyLoading.value" @click="b.refreshNearby()" v-bind="{ 'data-refresh': '' }">
            <MBridgeIcon name="refresh-cw" :size="16" />
          </button>
        </div>
        <p v-if="b.nearbyLoading.value" class="mhb-hint" role="status" v-bind="{ 'data-nearby-loading': '' }">{{ t.nearbyLoading }}</p>
        <p v-else-if="b.nearbyError.value" class="mhb-error" role="alert" v-bind="{ 'data-nearby-error': '' }">{{ t[b.nearbyError.value] }}</p>
        <p v-else-if="!b.nearby.value.length" class="mhb-hint" v-bind="{ 'data-nearby-empty': '' }">{{ t.nearbyEmpty }}</p>
        <ul v-else class="mhb-list">
          <li v-for="n in b.nearby.value" :key="n.handle">
            <button type="button" class="mhb-near" :disabled="busy" :aria-label="fillText(t.nearbyAsk, { name: n.name })" v-bind="{ 'data-handle': n.handle }" @click="b.ask(n.handle)">
              <MBridgeIcon name="monitor" :size="18" />
              <span class="mhb-near__name">{{ n.name }}</span>
              <MBridgeIcon name="chevron-right" :size="16" />
            </button>
          </li>
        </ul>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import { bridgeLink, cleanBridgeCode, clock, groupBridgeCode } from './bridge-code'
import { MBridgeIcon } from './bridge-icons'
import { fillText, useMBridgeTexts, type MBridgeTexts } from './bridge-texts'
import type { BridgeLike } from './bridge-types'
import { useBridge } from './use-bridge'
import { NOAIR } from './use'

const TABS = ['receive', 'join'] as const
type Tab = (typeof TABS)[number]

const props = withDefaults(
  defineProps<{
    bridge?: BridgeLike | null
    linkBase?: string
    texts?: Partial<MBridgeTexts>
    closable?: boolean
    headingId?: string
    nearby?: boolean | 'auto'
  }>(),
  { bridge: null, linkBase: undefined, texts: undefined, closable: false, headingId: undefined, nearby: 'auto' },
)
const emit = defineEmits<{ opened: [peer: { id: string; name: string; user?: string }]; close: [] }>()
const tab = defineModel<Tab>('tab', { default: 'receive' })
const nearbyVisible = defineModel<boolean>('nearbyVisible', { default: false })
const code = defineModel<string>('code', { default: '' })

const uid = useId()
const headingId = computed(() => props.headingId ?? `${uid}-title`)
const t = useMBridgeTexts(() => props.texts)
const b = useBridge(() => props.bridge)

const input = ref<HTMLInputElement | null>(null)
const typed = ref('')
const busy = computed(() => b.status.value === 'sending' || b.status.value === 'waiting')

const link = computed(() => {
  const base = props.linkBase ?? (typeof location !== 'undefined' ? location.href : '')
  return b.code.value ? bridgeLink(base, b.code.value) : ''
})

/** "Nearby" (the switch and the list) is shown when asked, or, by default, while the relay can do it. */
const showNearby = computed(() => (props.nearby === 'auto' ? b.nearbyAvailable.value : props.nearby))

// The switch is the model; the bridge is told when it changes, and again when a bridge is given later.
function toggleVisible() {
  nearbyVisible.value = !nearbyVisible.value
}
watch(
  [nearbyVisible, () => props.bridge, showNearby],
  ([on, br, shown]) => {
    if (!shown) {
      // hidden: nothing is asked of the bridge, and the switch cannot stay on
      b.nearbyVisible.value = false
      if (on) nearbyVisible.value = false
      return
    }
    if (br && (on || b.nearbyVisible.value)) b.setNearby(on)
  },
  { immediate: true },
)

// A bridge opened (either side): tell the host.
watch(b.open, (now, before) => {
  const known = new Set(before.map((p) => p.id))
  for (const p of now) if (!known.has(p.id)) emit('opened', { id: p.id, name: p.name, ...(p.user !== undefined ? { user: p.user } : {}) })
})

// The nearby list is read the first time the person looks at it.
let listed = false
watch(
  [tab, () => props.bridge, showNearby],
  ([k, br, shown]) => {
    if (!shown) { listed = false; return }
    if (k !== 'join' || !br) return
    if (!listed) { listed = true; void b.refreshNearby() }
  },
  { immediate: true },
)
watch(() => props.bridge, () => { listed = false })

// The code model: what comes from outside fills the input (and shows the join tab), what is typed goes out.
function fromOutside(raw: string) {
  const clean = cleanBridgeCode(raw ?? '')
  if (busy.value) {
    // a join is on its way with what is shown: the input keeps it
    const kept = cleanBridgeCode(typed.value)
    if (code.value !== kept) code.value = kept
    return
  }
  if (clean !== cleanBridgeCode(typed.value) && b.status.value !== 'idle') b.resetJoin()
  typed.value = groupBridgeCode(clean)
  if (code.value !== clean) code.value = clean
  if (clean) tab.value = 'join'
}
watch(code, (v) => {
  if (v === cleanBridgeCode(typed.value)) return
  fromOutside(v)
})
fromOutside(code.value)
// a bridge that opened spent the code
watch(b.status, (st) => { if (st === 'opened' && (typed.value || code.value)) { typed.value = ''; code.value = '' } })

function onInput(e: Event) {
  const el = e.target as HTMLInputElement
  const clean = cleanBridgeCode(el.value)
  typed.value = groupBridgeCode(clean)
  el.value = typed.value
  code.value = clean
  if (b.status.value !== 'idle' && !busy.value) b.resetJoin()
  if (clean.length === 6) void b.join(clean)
}
function submit() {
  void b.join(typed.value)
}
async function again() {
  b.resetJoin()
  typed.value = ''
  code.value = ''
  await nextTick()
  input.value?.focus()
}

function onTabKey(e: KeyboardEvent) {
  const at = TABS.indexOf(tab.value)
  let next = -1
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (at + 1) % TABS.length
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (at + TABS.length - 1) % TABS.length
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = TABS.length - 1
  else return
  e.preventDefault()
  tab.value = TABS[next]!
  void nextTick(() => document.getElementById(`${uid}-tab-${TABS[next]}`)?.focus())
}

/** Widens an object of `data-*` attributes (a literal of only those is rejected as a weak type). */
const d = (o: Record<string, string>): Record<string, string> => o

defineExpose({ bridge: b })
</script>

<style>
.mhb-panel {
  --mhb-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  box-sizing: border-box;
  display: grid;
  gap: 12px;
  width: 100%;
  padding: 16px;
  color: var(--foreground, #18181b);
  font-size: 14px;
}
.mhb-panel *,
.mhb-panel *::before,
.mhb-panel *::after {
  box-sizing: border-box;
}
.mhb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.mhb-title {
  margin: 0;
  font-size: 16px;
  font-weight: 650;
}
.mhb-subtitle {
  margin: 0;
  font-size: 13px;
  font-weight: 650;
  color: var(--muted-foreground, #71717a);
  text-transform: none;
}
.mhb-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 4px;
  border-radius: 14px;
  background: var(--muted, #f4f4f5);
}
.mhb-tab {
  min-height: 44px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--muted-foreground, #71717a);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.mhb-tab[aria-selected='true'] {
  background: var(--card, #fff);
  color: var(--foreground, #18181b);
  box-shadow: 0 1px 3px rgb(0 0 0 / 12%);
}
.mhb-body {
  display: grid;
  gap: 12px;
}
.mhb-text,
.mhb-hint {
  margin: 0;
  color: var(--muted-foreground, #71717a);
  line-height: 1.4;
}
.mhb-hint {
  font-size: 13px;
}
.mhb-label {
  display: block;
  margin-bottom: 6px;
  font-weight: 600;
}
.mhb-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.mhb-row--between {
  justify-content: space-between;
}
.mhb-codebox {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 16px;
  border: 1px solid var(--border, #d4d4d8);
  border-radius: 16px;
  corner-shape: squircle;
  background: color-mix(in srgb, var(--primary, #3d6be5) 7%, var(--card, #fff));
}
.mhb-code {
  position: relative;
  margin: 0;
  font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
  font-size: var(--mh-code-size, 40px);
  font-weight: 700;
  letter-spacing: 0.12em;
  line-height: 1.1;
  user-select: all;
}
.mhb-codebox--expired .mhb-code {
  opacity: 0.4;
  text-decoration: line-through;
}
.mhb-count {
  margin: 0;
  color: var(--muted-foreground, #71717a);
  font-variant-numeric: tabular-nums;
}
.mhb-count--expired {
  color: var(--mh-bad, var(--destructive, #dc2626));
  font-weight: 600;
}
.mhb-qr {
  display: grid;
  place-items: center;
  padding: 8px;
  border-radius: 12px;
  background: #fff;
}
.mhb-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid var(--border, #d4d4d8);
  border-radius: 12px;
  background: var(--card, #fff);
  color: var(--foreground, #18181b);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.mhb-btn--primary {
  border-color: transparent;
  background: var(--mh-fill, var(--primary, #3d6be5));
  color: var(--mh-ink, var(--primary-foreground, #fff));
}
.mhb-btn:disabled,
.mhb-near:disabled,
.mhb-iconbtn:disabled {
  opacity: 0.55;
  cursor: default;
}
.mhb-iconbtn {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin: -6px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.mhb-link {
  padding: 4px 6px;
  border: 0;
  background: none;
  color: var(--foreground, #18181b);
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  cursor: pointer;
}
.mhb-input {
  flex: 1;
  min-width: 0;
  min-height: 48px;
  padding: 0 14px;
  border: 1px solid var(--border, #d4d4d8);
  border-radius: 12px;
  background: var(--background, #fff);
  color: inherit;
  font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.mhb-input::placeholder {
  color: var(--muted-foreground, #71717a);
  opacity: 0.5;
}
.mhb-input[aria-invalid='true'] {
  border-color: var(--mh-bad, var(--destructive, #dc2626));
}
.mhb-status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-height: 22px;
}
.mhb-error,
.mhb-error-text {
  margin: 0;
  color: var(--mh-bad, var(--destructive, #dc2626));
  font-weight: 550;
}
.mhb-spin {
  width: 14px;
  height: 14px;
  border: 2px solid var(--border, #d4d4d8);
  border-top-color: var(--foreground, #18181b);
  border-radius: 50%;
  animation: mhb-spin 0.9s linear infinite;
}
@keyframes mhb-spin {
  to {
    transform: rotate(360deg);
  }
}
.mhb-switchrow {
  display: flex;
  align-items: center;
  gap: 10px;
}
.mhb-switch {
  position: relative;
  flex: none;
  width: 46px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 14px;
  background: var(--border, #d4d4d8);
  cursor: pointer;
  transition: background 0.18s ease;
}
.mhb-switch[aria-checked='true'] {
  background: var(--mh-fill, var(--primary, #3d6be5));
}
.mhb-switch__knob {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgb(0 0 0 / 30%);
  transition: translate 0.18s var(--mhb-ease);
}
.mhb-switch[aria-checked='true'] .mhb-switch__knob {
  translate: 18px 0;
}
.mhb-switch__label {
  font-weight: 600;
  cursor: pointer;
}
.mhb-nearby {
  display: grid;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--border, #d4d4d8);
}
.mhb-list {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.mhb-near {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 48px;
  padding: 0 12px;
  border: 1px solid var(--border, #d4d4d8);
  border-radius: 12px;
  background: var(--card, #fff);
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.mhb-near__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
@media (hover: hover) {
  .mhb-btn:hover:not(:disabled),
  .mhb-near:hover:not(:disabled),
  .mhb-iconbtn:hover:not(:disabled) {
    background: color-mix(in srgb, var(--foreground, #18181b) 8%, var(--card, #fff));
  }
  .mhb-btn--primary:hover:not(:disabled) {
    background: color-mix(in srgb, var(--mh-fill, var(--primary, #3d6be5)) 88%, #000);
  }
}
.mhb-btn[data-gos-air]:not(:disabled),
.mhb-near[data-gos-air]:not(:disabled),
.mhb-iconbtn[data-gos-air]:not(:disabled) {
  background: color-mix(in srgb, var(--foreground, #18181b) 8%, var(--card, #fff));
}
.mhb-btn--primary[data-gos-air]:not(:disabled) {
  background: color-mix(in srgb, var(--mh-fill, var(--primary, #3d6be5)) 88%, #000);
}
.mhb-panel button:focus-visible,
.mhb-input:focus-visible {
  outline: 2px solid var(--ring, #3d6be5);
  outline-offset: 2px;
}
.mhb-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
@media (prefers-reduced-motion: reduce) {
  .mhb-switch,
  .mhb-switch__knob {
    transition: none;
  }
  .mhb-spin {
    animation-duration: 3s;
  }
}
</style>
