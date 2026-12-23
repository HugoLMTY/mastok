<!--
  MBridgeMark — the mark that stays visible while a bridge is open, on both screens, so the person always sees that the
  screen of another account is connected: a pill with the Lucide `link` icon and "Relié à {name}" (or "{n} écrans
  reliés"). When the relay vouches for the other account (`peer.user`), the pill says "Relié à {user}" (`markOneUser`) and
  its `title` is the screen ("Écran : {name}", `markScreen`); the menu and the closing lines name the person first too (the
  screen in the item's `title`). Without `user`, nothing changes. It opens a small menu to close each bridge ("Fermer le pont"). When a bridge ends it says so for a few
  seconds, with the reason: "{name} a fermé le pont", "{name} s'est déconnecté", "Pont fermé après inactivité", and
  "Pont fermé avec {name}" when it was this screen that closed it.

  Props   bridge  texts  duration (ms the closing line stays, default 5000; 0 keeps it)
  The line is `role="status"` (always there, so it is read when it appears). The pill is a button
  (`aria-haspopup="menu"`); in the menu: arrows, Home, End, Escape (the focus returns to the pill), a press outside.
  It is inline (`position: relative`): the app places it where it wants (a header, a corner).
-->
<template>
  <div ref="root" class="mhb-mark" v-bind="NOAIR">
    <button
      v-if="b.open.value.length"
      type="button"
      class="mhb-pill"
      aria-haspopup="menu"
      :aria-expanded="menuOpen"
      :title="pillTitle"
     
      @click="toggle"
      @keydown.down.prevent="openMenu" v-bind="{ 'data-bridge-mark': '' }">
      <MBridgeIcon name="link" :size="16" />
      <span class="mhb-pill__text">{{ label }}</span>
    </button>

    <Transition name="mhb-menu">
      <div v-if="menuOpen && b.open.value.length" ref="menu" class="mhb-menu" role="menu" :aria-label="t.markMenuLabel" @keydown="onMenuKey">
        <button
          v-for="p in b.open.value"
          :key="p.id"
          type="button"
          role="menuitem"
          class="mhb-item"
          tabindex="-1"
          :aria-label="fillText(t.closeBridgeWith, { name: bridgeLabel(p) })"
          :title="bridgeScreen(p) || undefined"
          v-bind="{ 'data-peer': p.id }"
          @click="closeOne(p.id)"
        >
          <MBridgeIcon name="unlink" :size="16" />
          <span class="mhb-item__text">
            <span class="mhb-item__title">{{ t.closeBridge }}</span>
            <span class="mhb-item__name">{{ bridgeLabel(p) }}</span>
          </span>
        </button>
      </div>
    </Transition>

    <div class="mhb-live" role="status" aria-live="polite" aria-atomic="true">
      <Transition name="mhb-line">
        <p v-if="line" :key="line.n" class="mhb-line" v-bind="{ 'data-closed-line': '' }">{{ line.text }}</p>
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { MBridgeIcon } from './bridge-icons'
import { bridgeLabel, bridgeScreen } from './bridge-label'
import { CLOSED_TEXT, fillText, useMBridgeTexts, type MBridgeTexts } from './bridge-texts'
import type { BridgeLike } from './bridge-types'
import { useBridge } from './use-bridge'
import { NOAIR } from './use'

const props = withDefaults(defineProps<{ bridge?: BridgeLike | null; texts?: Partial<MBridgeTexts>; duration?: number }>(), {
  bridge: null,
  texts: undefined,
  duration: 5000,
})

const t = useMBridgeTexts(() => props.texts)
const b = useBridge(() => props.bridge)
const root = ref<HTMLElement | null>(null)
const menu = ref<HTMLElement | null>(null)
const menuOpen = shallowRef(false)

const label = computed(() => {
  const list = b.open.value
  if (list.length !== 1) return fillText(t.value.markMany, { n: list.length })
  const one = list[0]!
  return bridgeScreen(one)
    ? fillText(t.value.markOneUser, { user: bridgeLabel(one), name: one.name })
    : fillText(t.value.markOne, { name: one.name })
})
/** The screen's name, when the pill names its holder. */
const pillTitle = computed(() => {
  const list = b.open.value
  return list.length === 1 && bridgeScreen(list[0]!) ? fillText(t.value.markScreen, { name: list[0]!.name }) : undefined
})

// ---- the closing line
const line = shallowRef<{ n: number; text: string } | null>(null)
let timer: ReturnType<typeof setTimeout> | null = null
watch(b.closure, (c) => {
  if (!c) return
  const who = bridgeLabel(c.peer)
  const text = c.own ? fillText(t.value.closedByMe, { name: who }) : fillText(t.value[CLOSED_TEXT[c.reason]], { name: who })
  if (timer !== null) clearTimeout(timer)
  line.value = { n: c.n, text }
  timer = props.duration > 0 ? setTimeout(() => { timer = null; line.value = null }, props.duration) : null
})
onScopeDispose(() => { if (timer !== null) clearTimeout(timer) })

// ---- the menu
const items = () => [...(menu.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
function openMenu() {
  if (menuOpen.value) return
  menuOpen.value = true
  void nextTick(() => items()[0]?.focus())
}
function closeMenu(restoreFocus = false) {
  if (!menuOpen.value) return
  menuOpen.value = false
  if (restoreFocus) root.value?.querySelector<HTMLElement>('.mhb-pill')?.focus()
}
function toggle() {
  if (menuOpen.value) closeMenu()
  else openMenu()
}
async function closeOne(id: string) {
  const last = b.open.value.length <= 1
  await b.close(id)
  if (last || !b.open.value.length) closeMenu()
  else void nextTick(() => items()[0]?.focus())
}
function onMenuKey(e: KeyboardEvent) {
  const list = items()
  if (!list.length) return
  const at = list.indexOf(document.activeElement as HTMLElement)
  let next = -1
  if (e.key === 'ArrowDown') next = (at + 1) % list.length
  else if (e.key === 'ArrowUp') next = (at <= 0 ? list.length : at) - 1
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = list.length - 1
  else if (e.key === 'Tab') { closeMenu(); return }
  else return
  e.preventDefault()
  list[next]?.focus()
}

watch(menuOpen, (o, _old, onCleanup) => {
  if (!o) return
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    e.stopPropagation()
    closeMenu(root.value?.contains(document.activeElement) ?? false)
  }
  const onPress = (e: Event) => { if (!root.value?.contains(e.target as Node)) closeMenu() }
  document.addEventListener('keydown', onKey)
  document.addEventListener('pointerdown', onPress, true)
  onCleanup(() => {
    document.removeEventListener('keydown', onKey)
    document.removeEventListener('pointerdown', onPress, true)
  })
})
watch(() => b.open.value.length, (n) => { if (!n) menuOpen.value = false })
</script>

<style>
.mhb-mark {
  --mhb-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}
.mhb-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid color-mix(in srgb, var(--mh-fill, var(--primary, #3d6be5)) 45%, var(--border, #d4d4d8));
  border-radius: 999px;
  background: color-mix(in srgb, var(--mh-fill, var(--primary, #3d6be5)) 12%, var(--card, #fff));
  color: var(--foreground, #18181b);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.mhb-pill svg {
  flex: none;
}
.mhb-pill__text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mhb-pill:focus-visible,
.mhb-item:focus-visible {
  outline: 2px solid var(--ring, #3d6be5);
  outline-offset: 2px;
}
.mhb-menu {
  position: absolute;
  top: 48px;
  left: 0;
  z-index: var(--mh-z, 40);
  box-sizing: border-box;
  display: grid;
  gap: 2px;
  min-width: 220px;
  max-width: min(300px, 90vw);
  padding: 6px;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: 16px;
  corner-shape: squircle;
  background: color-mix(in srgb, var(--card, #fff) 94%, transparent);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  box-shadow: var(--glass-shadow, 0 6px 22px rgb(0 0 0 / 18%));
  color: var(--foreground, #18181b);
  font-size: 14px;
}
.mhb-item {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 48px;
  padding: 0 12px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.mhb-item__text {
  display: grid;
  min-width: 0;
}
.mhb-item__title {
  font-weight: 600;
}
.mhb-item__name {
  overflow: hidden;
  color: var(--muted-foreground, #71717a);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
@media (hover: hover) {
  .mhb-item:hover {
    background: color-mix(in srgb, var(--foreground, #18181b) 8%, transparent);
  }
}
.mhb-item[data-gos-air] {
  background: color-mix(in srgb, var(--foreground, #18181b) 8%, transparent);
}
.mhb-live {
  min-height: 0;
}
.mhb-line {
  margin: 0;
  padding: 8px 14px;
  border: 1px solid var(--border, #d4d4d8);
  border-radius: 14px;
  background: var(--card, #fff);
  color: var(--foreground, #18181b);
  font-size: 13px;
  font-weight: 550;
}
.mhb-menu-enter-active,
.mhb-menu-leave-active,
.mhb-line-enter-active,
.mhb-line-leave-active {
  transition: opacity 0.15s ease, translate 0.18s var(--mhb-ease);
}
.mhb-menu-enter-from,
.mhb-menu-leave-to,
.mhb-line-enter-from,
.mhb-line-leave-to {
  opacity: 0;
  translate: 0 -4px;
}
@media (prefers-reduced-motion: reduce) {
  .mhb-menu-enter-active,
  .mhb-menu-leave-active,
  .mhb-line-enter-active,
  .mhb-line-leave-active {
    transition: opacity 0.1s linear;
  }
  .mhb-menu-enter-from,
  .mhb-menu-leave-to,
  .mhb-line-enter-from,
  .mhb-line-leave-to {
    translate: none;
  }
}
</style>
