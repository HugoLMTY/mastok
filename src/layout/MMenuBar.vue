<!--
  MMenuBar — a zone `kind: "menubar"` of a layout described in JSON (gesture-os/layout): a flat bar of text buttons, one per
  `menu` item (its `short` name, else its label). MLayout draws every menubar zone with it; an app can also place it in its
  own header (`<MLayout :menubar="false" />` + `<MMenuBar zone="bar" />`; see docs/layout.md for what the zone then says).

  Mastok only draws. A mouse or finger tap is gesture-os's (each button is registered as its item, so the tap opens the menu
  against the button and a second tap closes it); the menu itself is MContextMenu's. Added here, because only a renderer can:
  - Enter or Space (a `click` with no pointer) and ArrowDown open the menu with its first entry focused (`source: 'key'`);
    while the menu is open the keys are its own (← / → pass to the next menu of the bar, gesture-os's).
  - With no menu open and outside the layout's navigation mode, the bar is one tab stop: ← / → / Home / End move between
    its buttons.
  - With a mouse, while a menu of this bar is open, entering another button opens that one. Never on a bare hover.

  Props    zone (a ZoneView, or a zone id of the layout) · layout (default: the provided one) · texts · density
  CSS      --mmb-h (44px) · --mmb-pad (6px) · --mmb-gap (2px) · --mmb-radius (8px) · --mmb-font (14px); theme variables
           --card --foreground --muted-foreground --ring

  ```vue
  <MLayout :menubar="false" /> <header><MMenuBar zone="bar" /></header> <MContextMenu />
  ```
-->
<template>
  <MLayoutReveal v-if="view" :show="view.visible" class="mmb-wrap" :class="{ 'ml-reveal--top': !bottom }">
    <div
      ref="el"
      class="mmb"
      :class="{ 'mmb--bottom': bottom }"
      role="menubar"
      :aria-label="view.label ?? t.menuBar"
      v-bind="attrs"
      @keydown="onKey"
    >
      <Transition name="mmb-swap" mode="out-in">
        <div :key="signature" class="mmb__row" role="none">
          <MMenuBarItem v-for="item in items" :key="item.id" :item="item" :zone="view.id" :tabbable="item.id === stop" @enter="onEnter" @focus="current = item.id" />
        </div>
      </Transition>
    </div>
  </MLayoutReveal>
</template>

<script setup lang="ts">
import { computed, inject, onScopeDispose, provide, ref, shallowRef, watch } from 'vue'
import type { ItemView, LayoutCore, MenuView, ZoneView } from 'gesture-os/layout'
import { layoutKey } from 'gesture-os/layout/vue'
import { arrangeOf } from './arrange'
import MLayoutReveal from './MLayoutReveal.vue'
import MMenuBarItem from './MMenuBarItem.vue'
import { densityAttr, useMastokDensity, type MastokDensity } from '../density'
import { entriesSignature, itemsOfEntries, useRetainedEntries } from './shared'
import { useMLayoutTexts, type MLayoutTexts } from './texts'

const props = defineProps<{
  /** The `menubar` zone to draw: its view, or its id in the layout. */
  zone: ZoneView | string
  /** The layout (`createLayout`). Default: the one the app provided with `provideLayout`. */
  layout?: LayoutCore
  /** Replaces some texts (`menuBar`). */
  texts?: Partial<MLayoutTexts>
  /** `compact`: the tighter measures of a mouse-driven application. Wins over the app's `createMastok({ density })`. */
  density?: MastokDensity
}>()

const layout: LayoutCore = props.layout ?? (inject(layoutKey, null) as LayoutCore)
if (!layout) throw new Error('mastok/layout: give MMenuBar a layout (prop) or call provideLayout() in an ancestor')
provide(layoutKey, layout)

const t = useMLayoutTexts(() => props.texts)
const density = useMastokDensity(() => props.density)

const layoutView = shallowRef(layout.view())
onScopeDispose(layout.subscribe((v) => { layoutView.value = v }))
const view = computed(() => {
  const z = props.zone
  return typeof z === 'string' ? layoutView.value.zones.find((o) => o.id === z) : z
})
const bottom = computed(() => view.value?.side === 'bottom')
const rows = useRetainedEntries(() => view.value?.entries ?? [])
const items = computed(() => itemsOfEntries(rows.value))
const signature = computed(() => entriesSignature(rows.value))
const attrs = computed(() => ({ 'data-ml-zone': view.value?.id, 'data-mmb': '', 'data-m-density': densityAttr(density.value) }))

// The zone's element, for what it covers of the host (insets, keep-out). A plain core has nothing to register with.
const el = ref<HTMLElement | null>(null)
const register = (layout as { zone?: (el: HTMLElement, id: string) => () => void }).zone
if (register) {
  watch([el, () => view.value?.id], ([element, id], _old, onCleanup) => {
    if (element && id) onCleanup(register.call(layout, element, id))
  }, { flush: 'post', immediate: true })
}

// ---- one tab stop ----
const current = ref<string | null>(null)
const enabled = computed(() => items.value.filter((i) => i.enabled))
const stop = computed(() => (enabled.value.find((i) => i.id === current.value) ?? enabled.value[0])?.id ?? null)
const buttons = (): HTMLElement[] => [...(el.value?.querySelectorAll<HTMLElement>('[data-ml-item]') ?? [])]
const buttonOf = (id: string): HTMLElement | undefined => buttons().find((b) => b.dataset.mlItem === id)

function onKey(ev: KeyboardEvent): void {
  if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey) return
  // the navigation mode walks the zones with these keys; an open menu has them too
  if (layout.view().navigating || layout.menu.view()) return
  const list = enabled.value
  const at = list.findIndex((i) => i.id === (ev.target as HTMLElement).dataset.mlItem)
  if (at < 0) return
  const to = ev.key === 'ArrowRight' ? at + 1 : ev.key === 'ArrowLeft' ? at - 1 : ev.key === 'Home' ? 0 : ev.key === 'End' ? list.length - 1 : null
  if (to === null) return
  ev.preventDefault()
  ev.stopPropagation()
  const next = list[(to + list.length) % list.length]
  if (next) buttonOf(next.id)?.focus()
}

// ---- a menu of this bar is open ----
const menu = shallowRef<MenuView | null>(layout.menu.view())
onScopeDispose(layout.menu.subscribe((v) => { menu.value = v }))
/** The menu open on one of this bar's titles (opened from the bar, or by a key with no zone), else null. */
const ours = (m: MenuView | null): MenuView | null =>
  m && m.item !== null && (m.zone === null || m.zone === view.value?.id) && items.value.some((i) => i.id === m.item) ? m : null

/** ← / → in an open menu move to another title: the DOM focus follows, when it was in the bar. */
watch(() => ours(menu.value)?.item, (id) => {
  if (id && el.value?.contains(document.activeElement)) buttonOf(id)?.focus()
})

function onEnter(item: ItemView, button: HTMLElement): void {
  if (arrangeOf(layout)?.drag.value) return   // the pointer is carrying something, not browsing the menus
  const m = ours(menu.value)
  const zone = view.value?.id
  if (!m || !zone || m.item === item.id || !item.enabled) return
  const r = button.getBoundingClientRect()
  layout.menu.open({
    item: item.id,
    zone,
    anchor: { x: r.left, y: r.top, width: r.width, height: r.height },
    at: { x: r.left, y: r.bottom },
    target: m.target,
    source: 'mouse',
  })
}
</script>

<style>
.mmb {
  pointer-events: auto;
  box-sizing: border-box;
  display: flex;
  align-items: stretch;
  width: 100%;
  height: var(--mmb-h, var(--_mmb-h, 44px));
  padding: 0 var(--mmb-pad, var(--_mmb-pad, 6px));
  border-bottom: 1px solid color-mix(in srgb, var(--foreground) 12%, transparent);
  color: var(--foreground);
  background: color-mix(in srgb, var(--card) 92%, transparent);
  -webkit-backdrop-filter: var(--glass-filter, blur(18px) saturate(160%));
  backdrop-filter: var(--glass-filter, blur(18px) saturate(160%));
  font-size: var(--mmb-font, var(--_mmb-font, 14px));
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
.mmb--bottom {
  border-bottom: 0;
  border-top: 1px solid color-mix(in srgb, var(--foreground) 12%, transparent);
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .mmb {
    background: var(--card);
  }
}
.mmb__row {
  display: flex;
  align-items: stretch;
  gap: var(--mmb-gap, 2px);
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}
/* In an app's own header there is no lane gap to open and close with the bar. */
.mmb-wrap:not(.ml-lane .mmb-wrap) {
  --ml-lane-gap: 0px;
}
.mmb-swap-enter-active,
.mmb-swap-leave-active {
  transition: opacity 0.14s ease;
}
.mmb-swap-enter-from,
.mmb-swap-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .mmb-swap-enter-active,
  .mmb-swap-leave-active {
    transition: none;
  }
}
/* Compact (asked for, a fine pointer only): the app's `--mmb-*` still win, compact only moves the fallbacks. The layout's
   root takes the height too, for the rail and the launcher that stay clear of the bar. */
@media (pointer: fine) {
  .ml[data-m-density='compact'],
  .mmb[data-m-density='compact'] {
    --_mmb-h: 28px;
    --_mmb-pad: 4px;
    --_mmb-radius: 5px;
    --_mmb-font: 12px;
  }
}
</style>
