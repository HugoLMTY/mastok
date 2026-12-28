<!--
  MLayoutArrangements — the saved arrangements of a layout (gesture-os/layout, `createArrangements`): the first ones as
  small text buttons, and a button that opens a glass panel with all of them. Mastok only draws: the app makes the
  `Arrangements`, persists `toJSON()` and binds any keyboard shortcut.

  The tabs are a group of toggle buttons (`aria-pressed`), not a tablist: they switch no panel and have no arrow keys. The
  panel is a non-modal dialog holding a list, not a menu: a row has several actions and there are text fields.

  In the panel a row applies its arrangement; a saved one can be renamed in place (Enter confirms, Escape gives up),
  updated with what is on screen (the active one, once changed) and removed, with a few seconds to undo. Presets can only
  be applied. The panel closes on Escape (the focus goes back to its button), on a press outside and after a choice.

  Props  arrangements · layout (default: the provided one; only for the row below) · marks (true: a row « Ajouter :
         Séparateur · Espace » in the panel while the layout is arranged and has a zone that accepts items) ·
         tabs (3; 0: none) · texts · density
  CSS    --mla-h (36px; compact 26px) · --mla-gap · --mla-radius · --mla-font · --mla-width (300px)

  ```vue
  <MLayoutArrangements :arrangements="arrangements" />
  ```
-->
<template>
  <div ref="root" class="mla" v-bind="{ 'data-m-density': densityAttr(density) }">
    <div v-if="shownTabs.length > 0" class="mla__tabs" role="group" :aria-label="t.arrangements">
      <button
        v-for="a in shownTabs"
        :key="a.id"
        type="button"
        class="mla__tab"
        :class="{ 'is-active': state.active?.id === a.id }"
        :aria-pressed="state.active?.id === a.id ? 'true' : 'false'"
        :aria-label="changed(a.id) ? `${a.name} (${t.arrangementChanged})` : undefined"
        @click="choose(a.id)"
      >
        <span class="mla__name">{{ a.name }}</span>
        <i class="mla__dot" :class="{ 'is-on': changed(a.id) }" aria-hidden="true" />
      </button>
    </div>
    <button ref="opener" type="button" class="mla__open" :aria-label="t.arrangements" :title="t.arrangements" aria-haspopup="dialog" :aria-expanded="open ? 'true' : 'false'" @click="open ? close() : show()">
      <MFloatIcon name="layout-panel-left" :size="16" />
      <template v-if="shownTabs.length === 0 && state.active">
        <span class="mla__name">{{ state.active.name }}</span>
        <i class="mla__dot" :class="{ 'is-on': state.active.changed }" aria-hidden="true" />
      </template>
    </button>

    <Transition name="mla-panel">
      <div v-if="open" ref="panel" class="mla__panel" :class="{ 'mla__panel--start': atStart, 'mla__panel--away': carrying }" role="dialog" :aria-label="t.arrangements">
        <TransitionGroup tag="ul" name="mla-row" class="mla__list">
          <li v-for="row in rows" :key="row.key" class="mla__slot">
            <div class="mla__slot-in">
              <div v-if="row.kind === 'removed'" class="mla__row mla__row--removed" role="status">
                <span class="mla__name">{{ fill(t.arrangementRemoved, { title: row.name }) }}</span>
                <button type="button" class="mla__text mla__undo" @click="undo">{{ t.undo }}</button>
              </div>
              <div v-else-if="row.kind === 'draft'" class="mla__row">
                <button type="button" class="mla__choose mla__choose--draft" @click="choose(null)">{{ t.arrangementDraft }}</button>
              </div>
              <form v-else-if="editing === row.a.id" class="mla__row" @submit.prevent="rename(row.a.id)">
                <input ref="renameField" v-model="draftName" class="mla__field mla__rename" :aria-label="fill(t.arrangementRename, { title: row.a.name })" @blur="editing = null" />
              </form>
              <div v-else class="mla__row" :class="{ 'is-active': state.active?.id === row.a.id }">
                <button type="button" class="mla__choose" :aria-current="state.active?.id === row.a.id ? 'true' : undefined" @click="choose(row.a.id)">
                  <span class="mla__name">{{ row.a.name }}</span>
                  <i class="mla__dot" :class="{ 'is-on': changed(row.a.id) }" aria-hidden="true" />
                  <span v-if="changed(row.a.id)" class="mla__sr">({{ t.arrangementChanged }})</span>
                </button>
                <template v-if="!row.a.preset">
                  <button v-if="changed(row.a.id)" type="button" class="mla__icon mla__update" :aria-label="fill(t.arrangementUpdate, { title: row.a.name })" :title="fill(t.arrangementUpdate, { title: row.a.name })" @click="arrangements.update(row.a.id)">
                    <MFloatIcon name="refresh-cw" :size="14" />
                  </button>
                  <button type="button" class="mla__icon mla__edit" :aria-label="fill(t.arrangementRename, { title: row.a.name })" :title="fill(t.arrangementRename, { title: row.a.name })" @click="startRename(row.a)">
                    <MFloatIcon name="pencil" :size="14" />
                  </button>
                  <button type="button" class="mla__icon mla__remove" :aria-label="fill(t.arrangementRemove, { title: row.a.name })" :title="fill(t.arrangementRemove, { title: row.a.name })" @click="remove(row.a.id)">
                    <MFloatIcon name="x" :size="14" />
                  </button>
                </template>
              </div>
            </div>
          </li>
        </TransitionGroup>
        <div v-if="showMarks" class="mla__marks" role="group" :aria-label="t.addMarks">
          <span class="mla__marks-name">{{ t.addMarks }}</span>
          <MLayoutMark mark="separator" :layout="layout!" :texts="texts" />
          <MLayoutMark mark="spacer" :layout="layout!" :texts="texts" />
        </div>
        <form class="mla__save" @submit.prevent="save">
          <input v-model="newName" class="mla__field mla__new" :placeholder="t.arrangementName" :aria-label="t.arrangementName" />
          <button type="submit" class="mla__text">{{ t.arrangementSave }}</button>
        </form>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, nextTick, onScopeDispose, ref, shallowRef, watch } from 'vue'
import type { Arrangement, Arrangements, LayoutCore } from 'gesture-os/layout'
import { layoutKey } from 'gesture-os/layout/vue'
import { acceptsItems, arrangeOf } from './arrange'
import MLayoutMark from './MLayoutMark.vue'
import { densityAttr, useMastokDensity, type MastokDensity } from '../density'
import { MFloatIcon } from '../icons'
import { fillLayoutText as fill, useMLayoutTexts, type MLayoutTexts } from './texts'

const props = withDefaults(
  defineProps<{
    arrangements: Arrangements
    /** Needed for the row of new separators and spacers. Default: the provided layout. */
    layout?: LayoutCore
    /** `false` leaves out the row that adds separators and spacers. */
    marks?: boolean
    tabs?: number
    texts?: Partial<MLayoutTexts>
    density?: MastokDensity
  }>(),
  { layout: undefined, marks: true, tabs: 3, texts: undefined, density: undefined },
)

/** The row of new separators and spacers: with a layout that is being arranged and has a zone that accepts items. */
const injected = inject(layoutKey, null) as LayoutCore | null
const layout = computed(() => props.layout ?? injected)
const showMarks = computed(() => {
  const l = layout.value
  return props.marks && !!l && !!arrangeOf(l)?.marks && Object.keys(l.spec.zones).some((z) => acceptsItems(l, z))
})
/** A new mark is being dragged out of the panel: it steps aside, the zones may be under it. */
const carrying = computed(() => {
  const d = layout.value ? arrangeOf(layout.value)?.drag.value : null
  return !!d && d.mark !== undefined && d.from === null && d.moved
})

const UNDO_MS = 6000
const t = useMLayoutTexts(() => props.texts)
const density = useMastokDensity(() => props.density)
// What `useArrangements` of gesture-os/layout/vue does, written here: a static import of a name that an older
// gesture-os does not have would break the whole `mastok/layout` entry for applications that use none of this.
const state = shallowRef(props.arrangements.state())
let unsubscribe: (() => void) | undefined
watch(() => props.arrangements, (a) => {
  unsubscribe?.()
  state.value = a.state()
  unsubscribe = a.subscribe((s) => { state.value = s })
}, { immediate: true })
onScopeDispose(() => unsubscribe?.())

/** The first ones; the active one takes the last tab when it is further down. */
const shownTabs = computed<Arrangement[]>(() => {
  const { list, active } = state.value
  const first = list.slice(0, Math.max(0, props.tabs))
  if (first.length > 0 && active && !first.some((a) => a.id === active.id)) {
    const found = list.find((a) => a.id === active.id)
    if (found) first[first.length - 1] = found
  }
  return first
})
const changed = (id: string): boolean => state.value.active?.id === id && state.value.active.changed

const open = ref(false)
const atStart = ref(false)
const root = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const opener = ref<HTMLButtonElement | null>(null)
const editing = ref<string | null>(null)
const draftName = ref('')
const newName = ref('')
const renameField = ref<HTMLInputElement[] | null>(null)
const removed = ref<{ arrangement: Arrangement; index: number } | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined

type Row = { kind: 'item'; key: string; a: Arrangement } | { kind: 'removed'; key: string; name: string } | { kind: 'draft'; key: string }
const rows = computed<Row[]>(() => {
  const list = state.value.list
  const out: Row[] = list.map((a) => ({ kind: 'item', key: a.id, a }))
  const gone = removed.value
  if (gone) {
    // where it was among the saved ones
    const presets = list.filter((a) => a.preset).length
    out.splice(Math.min(presets + gone.index, out.length), 0, { kind: 'removed', key: `removed:${gone.arrangement.id}`, name: gone.arrangement.name })
  }
  if (state.value.draft !== null) out.push({ kind: 'draft', key: 'draft' })
  return out
})

function forget(): void {
  if (timer !== undefined) clearTimeout(timer)
  timer = undefined
  removed.value = null
}
function choose(id: string | null): void {
  props.arrangements.choose(id)
  close()
}
function startRename(a: Arrangement): void {
  editing.value = a.id
  draftName.value = a.name
  void nextTick(() => { const field = renameField.value?.[0]; field?.focus(); field?.select() })
}
function rename(id: string): void {
  props.arrangements.rename(id, draftName.value)
  editing.value = null
}
function remove(id: string): void {
  const gone = props.arrangements.remove(id)
  if (!gone) return
  forget()
  removed.value = gone
  timer = setTimeout(forget, UNDO_MS)
}
function undo(): void {
  const gone = removed.value
  if (!gone) return
  props.arrangements.insert(gone.arrangement, gone.index)
  forget()
}
function save(): void {
  const saved = state.value.list.filter((a) => !a.preset).length
  props.arrangements.save(newName.value.trim() || fill(t.value.arrangementDefaultName, { n: saved + 1 }))
  newName.value = ''
}

function onPointerDown(e: Event): void {
  if (e.target instanceof Node && !root.value?.contains(e.target)) close()
}
function onKeyDown(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return
  e.preventDefault()
  e.stopPropagation()
  // in the rename field, Escape gives the name up and stays in the panel
  if (editing.value !== null) { editing.value = null; return }
  close()
  opener.value?.focus()
}
function show(): void {
  open.value = true
  atStart.value = false
  window.addEventListener('pointerdown', onPointerDown, true)
  window.addEventListener('keydown', onKeyDown, true)
  // it hangs from the right edge of the button; near the left of the window it hangs from the left one
  void nextTick(() => { const r = panel.value?.getBoundingClientRect(); if (r && r.width > 0 && r.left < 8) atStart.value = true })
}
function close(): void {
  open.value = false
  editing.value = null
  forget()
  window.removeEventListener('pointerdown', onPointerDown, true)
  window.removeEventListener('keydown', onKeyDown, true)
}
onScopeDispose(close)
</script>

<style>
.mla {
  --_mla-h: var(--mla-h, 36px);
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: var(--mla-gap, 4px);
  pointer-events: auto;
  color: var(--foreground);
  font-size: var(--mla-font, 13px);
}
.mla__tabs {
  display: inline-flex;
  gap: var(--mla-gap, 4px);
}
.mla button {
  margin: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.mla__tab,
.mla__open {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: var(--_mla-h);
  min-width: var(--_mla-h);
  padding: 0 10px;
  border-radius: var(--mla-radius, 9px);
}
.mla__open {
  padding: 0 8px;
}
.mla .mla__tab.is-active {
  background: color-mix(in srgb, var(--foreground) 14%, transparent);
}
.mla__name {
  min-width: 0;
  max-width: 14em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* The room is kept: a tab does not change width when the screen stops matching it. */
.mla__dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--primary, var(--foreground));
  opacity: 0;
  transition: opacity 0.2s ease;
}
.mla__dot.is-on {
  opacity: 1;
}
.mla__panel:not(.mla-panel-enter-active, .mla-panel-leave-active) {
  transition: opacity 0.15s ease;
}
@media (prefers-reduced-motion: reduce) {
  .mla__panel:not(.mla-panel-enter-active, .mla-panel-leave-active) {
    transition: none;
  }
}
.mla__panel.mla__panel--away {
  opacity: 0;
  pointer-events: none;
}
.mla__marks {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 6px 4px;
}
.mla__marks-name {
  margin-right: auto;
  font-size: 13px;
  color: var(--muted-foreground);
}
.mla__panel {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 20;
  box-sizing: border-box;
  width: var(--mla-width, 300px);
  max-width: calc(100vw - 16px);
  padding: 6px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--card) var(--mcm-opacity, 74%), transparent);
  -webkit-backdrop-filter: var(--mcm-filter, blur(24px) saturate(160%));
  backdrop-filter: var(--mcm-filter, blur(24px) saturate(160%));
  box-shadow: var(--mcm-shadow, 0 16px 40px rgb(0 0 0 / 0.32)), inset 0 0 0 1px color-mix(in srgb, var(--foreground) 12%, transparent);
}
.mla__panel--start {
  right: auto;
  left: 0;
}
.mla__list {
  max-height: min(60vh, 420px);
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}
.mla__slot {
  display: grid;
  grid-template-rows: 1fr;
}
.mla__slot-in {
  min-height: 0;
  overflow: hidden;
}
.mla-row-enter-active,
.mla-row-leave-active {
  transition: grid-template-rows 0.24s ease, opacity 0.2s ease;
}
.mla-row-enter-from,
.mla-row-leave-to {
  grid-template-rows: 0fr;
  opacity: 0;
}
.mla__row {
  display: flex;
  align-items: center;
  gap: 2px;
  min-height: var(--_mla-h);
  margin: 0;
  border-radius: var(--mla-radius, 9px);
}
.mla__row.is-active {
  background: color-mix(in srgb, var(--foreground) 9%, transparent);
}
.mla__row--removed {
  padding-left: 10px;
  color: var(--muted-foreground);
}
.mla__row--removed .mla__name {
  flex: 1 1 auto;
}
.mla__choose {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  height: var(--_mla-h);
  padding: 0 10px;
  border-radius: var(--mla-radius, 9px);
  text-align: left;
}
.mla__choose--draft {
  font-style: italic;
}
.mla__icon {
  flex: none;
  display: grid;
  place-items: center;
  width: var(--_mla-h);
  height: var(--_mla-h);
  padding: 0;
  border-radius: var(--mla-radius, 9px);
}
.mla .mla__icon {
  color: var(--muted-foreground);
}
.mla__text {
  flex: none;
  height: var(--_mla-h);
  padding: 0 10px;
  border-radius: var(--mla-radius, 9px);
  font-weight: 600;
}
.mla__save {
  display: flex;
  gap: 4px;
  margin-top: 4px;
  padding-top: 6px;
  border-top: 1px solid color-mix(in srgb, var(--foreground) 12%, transparent);
}
.mla__field {
  flex: 1 1 auto;
  box-sizing: border-box;
  min-width: 0;
  height: var(--_mla-h);
  padding: 0 10px;
  border: 1px solid color-mix(in srgb, var(--foreground) 22%, transparent);
  border-radius: var(--mla-radius, 9px);
  background: color-mix(in srgb, var(--card) 60%, transparent);
  color: var(--foreground);
  font: inherit;
}
.mla__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.mla button:focus-visible,
.mla__field:focus-visible {
  outline: 2px solid var(--ring, var(--foreground));
  outline-offset: -2px;
}
@media (hover: hover) {
  .mla .mla__tab:hover,
  .mla .mla__open:hover,
  .mla .mla__choose:hover,
  .mla .mla__icon:hover,
  .mla .mla__text:hover {
    background: color-mix(in srgb, var(--foreground) 11%, transparent);
    color: var(--foreground);
  }
}
.mla .mla__tab[data-gos-air],
.mla .mla__open[data-gos-air],
.mla .mla__choose[data-gos-air],
.mla .mla__icon[data-gos-air],
.mla .mla__text[data-gos-air] {
  background: color-mix(in srgb, var(--foreground) 11%, transparent);
  color: var(--foreground);
}
.mla .mla__tab:active,
.mla .mla__open:active,
.mla .mla__choose:active,
.mla .mla__icon:active,
.mla .mla__text:active {
  background: color-mix(in srgb, var(--foreground) 18%, transparent);
}
.mla .mla__tab[data-gos-air="down"],
.mla .mla__open[data-gos-air="down"],
.mla .mla__choose[data-gos-air="down"],
.mla .mla__icon[data-gos-air="down"],
.mla .mla__text[data-gos-air="down"] {
  background: color-mix(in srgb, var(--foreground) 18%, transparent);
}
.mla-panel-enter-active,
.mla-panel-leave-active {
  transition: opacity 0.14s ease, transform 0.16s ease;
}
.mla-panel-enter-from,
.mla-panel-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
@media (pointer: fine) {
  .mla[data-m-density='compact'] {
    --_mla-h: var(--mla-h, 26px);
    font-size: var(--mla-font, 12px);
  }
  .mla[data-m-density='compact'] .mla__tab,
  .mla[data-m-density='compact'] .mla__choose {
    padding: 0 8px;
  }
}
@media (pointer: coarse) {
  .mla {
    --_mla-h: var(--mla-h, 44px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .mla-panel-enter-active,
  .mla-panel-leave-active,
  .mla-row-enter-active,
  .mla-row-leave-active,
  .mla__dot {
    transition: none;
  }
  .mla-panel-enter-from,
  .mla-panel-leave-to {
    transform: none;
  }
}
</style>
