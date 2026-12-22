<!--
  MContextMenu — the context menu of a layout described in JSON (gesture-os/layout, `menus`): what `layout.menu.view()`
  says, drawn as dark (or light) glass panels at the point where the menu was asked, clamped inside the viewport, over
  everything (teleported to the body). Mastok only draws: which entries, their state, the shortcuts and the keyboard
  moves are gesture-os's (`layout.menu.open / activate / openSubmenu / key / close`).

  Draws nothing while no menu is open. A row is an icon column (the item's Lucide icon; a check mark for an active entry
  with none; empty space otherwise, so labels stay aligned), the label and the shortcut (`keyLabel`); a submenu row has a
  chevron and opens its panel to the right (to the left when there is no room) after a short hover or on a tap. An armed
  `confirm` entry shows its active label in the danger colour. Disabled rows are dimmed and do nothing.

  The title has a round swatch before it when `view.swatch`. A `header` entry is a small muted line (`role="presentation"`,
  no hover, no focus, no click). An entry with a `swatch` draws a round dot in place of the icon (a check mark over it
  when active); a `color` tints the icon (`danger`: the label too, in `--destructive`). An `input: 'color'` entry shows a
  dot on its right with an invisible native colour input: a click or Enter opens it, its `change` calls
  `layout.menu.activate(id, { value })`, and a press outside or a blur does not close the menu while the picker is open.
  A `keepOpen` entry leaves the menu open (the view subscription redraws it).

  A `note` entry is a muted explanatory text (`role="note"`, wraps, optional muted icon; no hover, no focus, no click). An
  `input: 'swatches'` row draws its label then a row of round 18 px buttons (`aria-label` = label ?? value, `aria-pressed`
  for the current colour, which has a ring; `view.focusSwatch` shows the keyboard ring); a click calls
  `layout.menu.activate(id, { value })`, the keys (Left / Right / Enter) go to `layout.menu.key` as usual. A submenu with
  `mode: 'inline'` is an accordion: a chevron-down that turns when open, its entries drawn right under it in the same panel
  (indented, recursively); a click toggles it (`layout.menu.openSubmenu`), a hover does not open it (only side submenus do).

  Closes on a press outside, Escape (one level, then the menu), a window blur, a resize or a scroll of the page. While open,
  the keys of the window go to `layout.menu.key()` and are kept from the page when it used them.

  Props    layout (default: the one `provideLayout` gave) · icons · texts
  Emits    close (the menu went away) · open (a menu came up)
  CSS      --mcm-z (2000010) · --mcm-row-h (44px) · --mcm-min-width (220px) · --mcm-max-width (360px) · --mcm-opacity (74%)
           --mcm-filter (blur(24px) saturate(160%)) · --mcm-shadow; theme variables --card --foreground --muted-foreground
           --primary --destructive --ring

  ```vue
  <MLayout /> <MContextMenu :layout="layout" :icons="(name) => lucide[pascalCase(name)]" />
  ```
-->
<template>
  <Teleport to="body">
    <div v-if="menu" ref="root" class="mcm-root" v-bind="{ 'data-mcm-source': menu.source, 'data-mcm-root': '' }">
      <MContextMenuPanel
        v-for="(lv, i) in levels"
        :key="lv.key"
        :entries="lv.entries"
        :level="i"
        :at="i === 0 ? menu.at : undefined"
        :anchor="i === 0 ? undefined : () => anchorRect(lv.parentId)"
        :title="i === 0 ? menu.title : null"
        :swatch="i === 0 ? menu.swatch : null"
        :label="menu.title ?? texts.contextMenu"
        :focus-id="i === levels.length - 1 ? menu.focus : null"
        :focus-swatch="i === levels.length - 1 ? menu.focusSwatch : null"
        :uid="uid"
        :icons="resolver"
        @pick="onPick"
        @hover="onHover"
        @picker-start="pickerOpen = true"
        @picker-end="pickerDone"
        @value="onValue"
      />
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, inject, onScopeDispose, shallowRef, useId, type ShallowRef } from 'vue'
import type { LayoutCore, ItemView, MenuEntry, MenuView } from 'gesture-os/layout'
import { layoutKey } from 'gesture-os/layout/vue'
import MContextMenuPanel from './MContextMenuPanel.vue'
import { useMLayoutIcons, type MLayoutIconResolver } from './icons'
import { useMLayoutTexts, type MLayoutTexts } from './texts'

const props = defineProps<{
  /** The layout (`createLayout`). Default: the one the app provided with `provideLayout`. */
  layout?: LayoutCore
  icons?: MLayoutIconResolver
  texts?: Partial<MLayoutTexts>
}>()
const emit = defineEmits<{ open: []; close: [] }>()

const layout: LayoutCore = props.layout ?? (inject(layoutKey, null) as LayoutCore)
if (!layout) throw new Error('mastok/layout: give MContextMenu a layout (prop) or call provideLayout() in an ancestor')

const HOVER_DELAY = 140
const uid = (useId?.() ?? `m${getCurrentInstance()?.uid ?? 0}`).replace(/[^A-Za-z0-9_-]/g, '')
const texts = useMLayoutTexts(() => props.texts)
const resolverRef = useMLayoutIcons(() => props.icons)
const resolver = computed(() => resolverRef.value)

const menu: ShallowRef<MenuView | null> = shallowRef(layout.menu.view())
const root = shallowRef<HTMLElement | null>(null)

type SubmenuEntry = Extract<MenuEntry, { type: 'submenu' }>
/** A submenu entry by id in a list, looking inside the open accordions too. */
function findSubmenu(list: readonly MenuEntry[], id: string): SubmenuEntry | null {
  for (const e of list) {
    if (e.type !== 'submenu') continue
    if (e.item.id === id) return e
    if (e.mode === 'inline' && e.open && e.entries) { const f = findSubmenu(e.entries, id); if (f) return f }
  }
  return null
}

/** A submenu entry by id in any open level. */
const findAnySubmenu = (id: string): SubmenuEntry | null => {
  for (const lv of levels.value) { const f = findSubmenu(lv.entries, id); if (f) return f }
  return null
}

interface Level { key: string; entries: readonly MenuEntry[]; parentId: string }
/** The open panels: the menu's entries, then the entries of each open submenu on the path. */
const levels = computed<Level[]>(() => {
  const m = menu.value
  if (!m) return []
  const out: Level[] = [{ key: 'root', entries: m.entries, parentId: '' }]
  let entries: readonly MenuEntry[] = m.entries
  for (const id of m.path) {
    const sub = findSubmenu(entries, id)
    if (!sub?.entries) break
    out.push({ key: `sub:${id}`, entries: sub.entries, parentId: id })
    entries = sub.entries
  }
  return out
})

function anchorRect(id: string): DOMRect | null {
  const rows = root.value?.querySelectorAll<HTMLElement>('[data-mcm-id]')
  if (!rows) return null
  for (const r of rows) if (r.dataset.mcmId === id) return r.getBoundingClientRect()
  return null
}

let timer: ReturnType<typeof setTimeout> | undefined
const clearTimer = (): void => { if (timer !== undefined) { clearTimeout(timer); timer = undefined } }

/** A row was used: the layout decides whether the menu closes (`keepOpen` keeps it, and the view subscription redraws). */
function onPick(item: ItemView): void {
  clearTimer()
  const sub = findAnySubmenu(item.id)
  if (sub?.mode === 'inline') { if (item.enabled) layout.menu.openSubmenu(item.id); return }   // an accordion toggles in place
  layout.menu.activate(item.id)
}
/** True while the native colour picker is open: it takes the focus and the pointer, which must not close the menu. */
let pickerOpen = false
let pickerTimer: ReturnType<typeof setTimeout> | undefined
/** The picker is over (change or blur): the menu closes on outside presses again, a tick later. */
function pickerDone(): void {
  if (pickerTimer !== undefined) clearTimeout(pickerTimer)
  pickerTimer = setTimeout(() => { pickerTimer = undefined; pickerOpen = false }, 0)
}
function onValue(item: ItemView, value: string): void {
  clearTimer()
  layout.menu.activate(item.id, { value })
  pickerDone()
}
/** Enter / Space on the focused colour row opens its picker (the layout cannot: it needs the value). */
function openFocusedPicker(): boolean {
  const id = menu.value?.focus
  if (!id) return false
  for (const r of root.value?.querySelectorAll<HTMLElement>('[data-mcm-id]') ?? []) {
    if (r.dataset.mcmId !== id) continue
    const input = r.querySelector<HTMLInputElement>('input[type="color"]')
    if (!input || r.classList.contains('is-disabled')) return false
    pickerOpen = true
    input.click()
    return true
  }
  return false
}
/** A hovered row: a submenu opens after a short delay; any other row closes the levels deeper than its own. */
function onHover(item: ItemView, level: number): void {
  clearTimer()
  if (!item.enabled) return
  const m = menu.value
  if (!m) return
  // only a side submenu opens on hover; an accordion opens on a click or a key
  const sub = findAnySubmenu(item.id)
  const isSub = sub?.mode === 'side'
  if (isSub) {
    if (m.path[level] === item.id) return
    timer = setTimeout(() => { timer = undefined; layout.menu.openSubmenu(item.id) }, HOVER_DELAY)
  } else {
    for (let n = menu.value?.path.length ?? 0; n > level; n--) layout.menu.key('ArrowLeft')
  }
}

const insideMenu = (t: EventTarget | null): boolean => t instanceof Node && !!root.value?.contains(t)
const close = (): void => { clearTimer(); layout.menu.close() }
/** Blur, outside press: ignored while the native picker is open. */
const closeUnlessPicker = (): void => { if (pickerOpen) pickerDone(); else close() }

function onPointerDown(ev: Event): void {
  if (!insideMenu(ev.target)) closeUnlessPicker()
}
function onKeyDown(ev: KeyboardEvent): void {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) { return }
  if (ev.key === 'Tab') { close(); return }
  if ((ev.key === 'Enter' || ev.key === ' ') && openFocusedPicker()) { ev.preventDefault(); ev.stopPropagation(); return }
  if (layout.menu.key(ev.key)) { ev.preventDefault(); ev.stopPropagation() }
}
function onScroll(ev: Event): void {
  if (!insideMenu(ev.target)) close()
}

const listeners: [EventTarget, string, EventListener, AddEventListenerOptions | boolean][] = []
function listen(): void {
  if (listeners.length) return
  const add = (t: EventTarget, type: string, fn: EventListener, o: AddEventListenerOptions | boolean) => { t.addEventListener(type, fn, o); listeners.push([t, type, fn, o]) }
  add(window, 'pointerdown', onPointerDown, true)
  add(window, 'keydown', onKeyDown as EventListener, true)
  add(window, 'blur', closeUnlessPicker, false)
  add(window, 'resize', close, false)
  add(window, 'scroll', onScroll, true)
}
function unlisten(): void {
  for (const [t, type, fn, o] of listeners) t.removeEventListener(type, fn, o)
  listeners.length = 0
}

const off = layout.menu.subscribe((v) => {
  const was = menu.value !== null
  menu.value = v
  if (v && !was) { listen(); emit('open') }
  else if (!v && was) { unlisten(); clearTimer(); pickerOpen = false; emit('close') }
})
if (menu.value) listen()
onScopeDispose(() => { off(); unlisten(); clearTimer(); if (pickerTimer !== undefined) clearTimeout(pickerTimer) })
</script>
