<!--
  MHomeOverview — every page of the home as a card, to go to one, put them in order, add, rename and delete them, and move a tile from
  one page to another. Mastok draws and proposes; **the document stays the `Home` controller's**: every change is
  `home.propose(doc)` with the pure operations of `gesture-os/home` (`withPage`, `withoutPage`, `movedPage`, `movedTile`), which the
  application receives as the `commit` event and applies (`home.setDoc`) as it does for any other change. Nothing is written here.
  It stands alone (`home` prop, else the one `provideHome` gave) or inside MHome (`v-model:overview`).
  - **A card** is the page drawn at the size of the view and scaled down (`transform: scale`, never `zoom`), `inert`, in a native button
    (Enter and Space work as they are) that emits `go`; its name is under it. The current page's card is ringed with `--primary`.
    A page hidden (`on: false`) is a pale card with a switch to show it again (editable only) and goes nowhere.
    The slot `card` `{ page, index, current, active }` replaces what the card shows; `page`, `widget`, `tile` and `backdrop` are passed
    to the page as MHome gets them (`active` is false for a card that is frozen).
  - **Frozen cards**: only the embeds of the current page and of the card aimed at (hovered, held by a finger, or with the focus) stay
    active; the others get `setActive(false)` while the view is open, and the aimed card's are woken (and put back when it is left).
    Closing puts every embed back to what the home says (active for the current page's, with no application in front). Nothing is
    mounted again to open the view. A card never attaches an embed (the application would be mounted again): an application drawn by its
    own `mount` or by a Vue `component` shows its thumbnail, else its glyph and name (see MHomeMini).
  - **Editable** (default: `apps.profile.edit` when there are applications, else true). Not editable, the view only goes to a page:
    no switch, no button, no drag. Editable: **drag a card** to another place (the others slide apart; on release
    `movedPage`), **drag a tile** from a card onto another card (`movedTile`: the home's own rules say no, and the tile glides back),
    press **the name** to edit it in place (a form: validated on submit or on losing the focus, empty = no name), the **x** deletes
    (a page that has tiles asks first, inside its card; never the last page shown), and the last card adds a `grid` page.
  - **The grip** (`grip-vertical`, first in the row of the name, editable and with two pages or more): a handle that puts the card in
    order from where it stands. Pressed on it, a card is taken at once, by a finger or a mouse (`touch-action: none`, no held press, no
    6 px), by the same `drag` handler: a card is mostly covered by tiles on a phone, and a press on a tile moves the tile.
  - **Gestures** are gesture-os's (`createGestures` + `attach` on the sheet, so a hand's virtual pointer and a finger work as anywhere):
    a mouse drag starts after 6 px, a finger after a held press (the sheet scrolls under a finger that moves first).
    No global key handler: Escape on the view (the focus is in it) cancels a rename or a question, else emits `close`.
  - **The row of the name** is one row under a wide card; under a narrow one (under 240 px: two to a row on a phone) it is two rows of
    the same height (`@container` on the card; the layout reserves `stackedBar` = twice the bar when editable): the name (or its field) on
    its own line over the whole card, then the grip at the left and the switch and the cross at the right.
  - **Layout** (`overviewLayout`): a centred grid of cards at the shape of the view that fits in it (one row for one or two cards, two
    columns on a phone held upright, else the columns that make the largest cards, none under 160 px); more than fits scrolls. Sizes
    are multiples of the unit (`--mhm-u`, from the profile of `apps` when it is standing alone), targets 44 px, 48 on a coarse pointer.
  - **Nothing pops**: cards slide to their places, a new one and a removed one fade (the others slide into or out of their place), the
    toolbar and the buttons keep their room and fade. `leaving` / `target` (MHome sets them) fade the view out around one card.
    Reduced motion: no movement, a plain fade at most.
-->
<template>
  <div
    ref="root"
    class="mho"
    :class="{ 'mho--leaving': leaving, 'mho--still': still, 'mho--drag': !!dragCard || !!ghost, 'mho--edit': isEditable }"
    role="region"
    tabindex="-1"
    :aria-label="t.label"
    :style="rootStyle"
    @keydown="onKeydown"
  >
    <div class="mho__scrim" aria-hidden="true" />
    <div class="mho__bar">
      <button type="button" class="mho__done" @click="emit('close')">
        <MLayoutIcon name="check" :label="t.done" :size="20" :icons="icons" />
        <span>{{ t.done }}</span>
      </button>
    </div>
    <div ref="scroller" class="mho__scroll" :class="{ 'mho__scroll--on': layout?.scrolls }">
      <div ref="sheet" class="mho__sheet" :style="{ height: `${layout?.sheetH ?? 0}px` }" @click.capture="onClickCapture">
        <TransitionGroup v-if="layout" name="mho-card" move-class="mho-card--placed" tag="div" class="mho__cards" appear>
          <div
            v-for="c in cards"
            :key="c.key"
            class="mho-card"
            :class="{
              'mho-card--current': c.page?.id === current,
              'mho-card--off': c.page?.on === false,
              'mho-card--drag': dragCard?.id === c.key,
              'mho-card--drop': dropId === c.key,
              'mho-card--target': leaving && target === c.key,
              'mho-card--new': !c.page,
            }"
            :style="cardStyle(c)"
            v-bind="{ 'data-mho-card': c.key }"
            @pointerenter="hover = c.key"
            @pointerleave="hover === c.key && (hover = null)"
            @focusin="focus = c.key"
            @focusout="focus === c.key && (focus = null)"
          >
            <div class="mho-card__inner">
              <template v-if="c.page">
                <button
                  type="button"
                  class="mho-card__face"
                  :aria-label="fillHomeText(t.go, nameOf(c.page, c.index))"
                  :aria-current="c.page.id === current ? 'page' : undefined"
                  :aria-disabled="c.page.on === false ? 'true' : undefined"
                  :style="{ height: `${layout.cardH}px` }"
                  @click="go(c.page)"
                >
                  <span class="mho-card__view" inert>
                    <slot name="card" :page="c.page" :index="c.index" :current="c.page.id === current" :active="isActive(c.page.id)">
                      <MHomeMini
                        :home="home"
                        :apps="$props.apps"
                        :page="c.page"
                        :icons="icons"
                        :texts="{ apps: iconTexts }"
                        :gap="gap"
                        :nav="nav"
                        :active="isActive(c.page.id)"
                        :width="size.w"
                        :height="size.h"
                        :scale="scale"
                        :carried="ghost?.page === c.page.id ? ghost.tile.id : null"
                        :tile-attrs="tileAttrs"
                      >
                        <template v-if="$slots.page" #page="p"><slot name="page" v-bind="p" /></template>
                        <template v-if="$slots.backdrop" #backdrop="p"><slot name="backdrop" v-bind="p" /></template>
                        <template v-if="$slots.widget" #widget="p"><slot name="widget" v-bind="p" /></template>
                        <template v-if="$slots.tile" #tile="p"><slot name="tile" v-bind="p" /></template>
                      </MHomeMini>
                    </slot>
                  </span>
                </button>
                <Transition name="mho-fade">
                  <div v-if="confirming === c.page.id" class="mho-card__confirm" role="alertdialog" :aria-label="t.confirm">
                    <p class="mho-card__question">{{ t.confirm }}</p>
                    <div class="mho-card__answers">
                      <button type="button" class="mho-btn" v-bind="{ 'data-mho-keep': '' }" @click="confirming = null">{{ t.confirmNo }}</button>
                      <button type="button" class="mho-btn mho-btn--danger" v-bind="{ 'data-mho-delete': '' }" @click="remove(c.page)">{{ t.confirmYes }}</button>
                    </div>
                  </div>
                </Transition>
                <div class="mho-card__bar" :style="{ height: `${layout.bar}px` }">
                  <span v-if="isEditable" class="mho-slot">
                    <Transition name="mho-fade">
                      <button
                        v-if="pagesNow.length > 1"
                        type="button"
                        class="mho-icon-btn mho-grip"
                        v-bind="{ 'data-mho-grip': '' }"
                        :aria-label="fillHomeText(t.reorder, nameOf(c.page, c.index))"
                      >
                        <MLayoutIcon name="grip-vertical" :label="fillHomeText(t.reorder, nameOf(c.page, c.index))" :size="20" :icons="icons" />
                      </button>
                    </Transition>
                  </span>
                  <form v-if="editing === c.page.id" class="mho-card__rename" @submit.prevent="commitRename(c.page)">
                    <input
                      :ref="setNameInput"
                      v-model="draft"
                      class="mho-card__input"
                      type="text"
                      maxlength="48"
                      :aria-label="t.nameField"
                      :placeholder="defaultName(c.index)"
                      @blur="commitRename(c.page)"
                    />
                  </form>
                  <button
                    v-else-if="isEditable"
                    type="button"
                    class="mho-card__name mho-card__name--btn"
                    :aria-label="fillHomeText(t.rename, nameOf(c.page, c.index))"
                    @click="startRename(c.page, c.index)"
                  >{{ nameOf(c.page, c.index) }}</button>
                  <span v-else class="mho-card__name">{{ nameOf(c.page, c.index) }}</span>
                  <template v-if="isEditable">
                    <span class="mho-slot">
                      <Transition name="mho-fade">
                        <button
                          v-if="isEditable"
                          type="button"
                          role="switch"
                          class="mho-icon-btn mho-switch"
                          :class="{ 'mho-icon-btn--off': c.page.on !== false && visibleCount <= 1 }"
                          :aria-checked="c.page.on !== false ? 'true' : 'false'"
                          :aria-disabled="c.page.on !== false && visibleCount <= 1 ? 'true' : undefined"
                          :aria-label="fillHomeText(t.visible, nameOf(c.page, c.index))"
                          @click="toggle(c.page)"
                        >
                          <MLayoutIcon :name="c.page.on === false ? 'eye-off' : 'eye'" :label="fillHomeText(t.visible, nameOf(c.page, c.index))" :size="20" :icons="icons" />
                        </button>
                      </Transition>
                    </span>
                    <span class="mho-slot">
                      <Transition name="mho-fade">
                        <button
                          v-if="canRemove(c.page)"
                          type="button"
                          class="mho-icon-btn"
                          v-bind="{ 'data-mho-remove': '' }"
                          :aria-label="fillHomeText(t.remove, nameOf(c.page, c.index))"
                          @click="askRemove(c.page)"
                        >
                          <MLayoutIcon name="x" :label="fillHomeText(t.remove, nameOf(c.page, c.index))" :size="20" :icons="icons" />
                        </button>
                      </Transition>
                    </span>
                  </template>
                </div>
              </template>
              <template v-else>
                <button type="button" class="mho-card__face mho-card__face--new" :style="{ height: `${layout.cardH}px` }" v-bind="{ 'data-mho-add': '' }" @click="create">
                  <MLayoutIcon name="plus" :label="t.add" :size="28" :icons="icons" />
                  <span class="mho-card__add">{{ t.add }}</span>
                </button>
                <div class="mho-card__bar" :style="{ height: `${layout.bar}px` }" aria-hidden="true" />
              </template>
            </div>
          </div>
        </TransitionGroup>
        <div v-if="ghost" class="mhm mho-ghost" :class="{ 'mho-ghost--back': ghost.back, 'mho-ghost--gone': ghost.gone }" :style="ghostStyle" aria-hidden="true">
            <MHomeTile :tile="ghost.tile" :page="ghostPage!" :app="ghostApp" :active="false" :icons="icons" :texts="iconTexts">
              <template v-if="$slots.tile" #tile="p"><slot name="tile" v-bind="p" /></template>
              <template v-if="$slots.widget" #widget="p"><slot name="widget" v-bind="p" /></template>
            </MHomeTile>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch, type Component } from 'vue'
import { DEFAULT_PRESS, attach, createGestures, type GestureEvent, type Gestures } from 'gesture-os'
import type { AppDefinition, Apps } from 'gesture-os/apps'
import { MAX_HOME_PAGES, movedPage, movedTile, sameHome, withPage, withoutPage, type Home, type HomeDoc, type HomePage, type HomeTile } from 'gesture-os/home'
import type { MAppIconApp } from '../apps/MAppIcon.vue'
import type { MAppsTexts } from '../apps/texts'
import { MLayoutIcon } from '../layout/icons'
import MHomeMini from './MHomeMini.vue'
import MHomeTile from './MHomeTile.vue'
import { freePageId, nearestSlot, overviewLayout, reordered } from './overview-layout'
import { useOverviewFreeze } from './overview-freeze'
import { homeUnit, useHomeState } from './state'
import { fillHomeText, useMHomeTexts, type MHomeTexts } from './texts'
import { usePagesState } from '../pages/state'

const props = withDefaults(
  defineProps<{
    /** The controller. Default: the one provided by `provideHome`. */
    home?: Home
    /** The applications the icons and the unit come from. Default: the ones `provideApps` gave, else the home's own. */
    apps?: Apps<any>
    /** Icon names (Lucide, kebab-case) → components. Default: the resolver of `provideMLayoutIcons`. */
    icons?: (name: string) => Component | undefined
    /** The view may change the document. Default: `apps.profile.edit` with applications, else true. */
    editable?: boolean
    /** The gap between tiles of a card, as MHome's. Default: 1.5 units. */
    gap?: string
    /** Room the page keeps for MHome's bar of dots (MHome's `nav`): the cards show the page as it is. */
    nav?: boolean
    /** Attributes put on each tile of a card, as MHome's. */
    tileAttrs?: (tile: HomeTile, page: HomePage) => Record<string, string | undefined>
    /** Replaces some of the texts (in the language of the library; `provideMHomeTexts` works too). */
    texts?: Partial<MHomeTexts>
    /** Replaces some of the texts of the application icons of the cards. */
    iconTexts?: Partial<MAppsTexts>
    /** The view is going away (MHome zooms into the page `target`): everything but that card fades out. */
    leaving?: boolean
    target?: string | null
  }>(),
  { home: undefined, apps: undefined, icons: undefined, editable: undefined, gap: undefined, nav: true, tileAttrs: undefined, texts: undefined, iconTexts: undefined, leaving: false, target: null },
)

const emit = defineEmits<{
  /** A card was chosen. */
  go: [e: { page: string }]
  /** The view asks to be closed (the button, or Escape inside it). */
  close: []
}>()

defineSlots<{
  /** Replaces what a card shows. */
  card(props: { page: HomePage; index: number; current: boolean; active: boolean }): unknown
  widget(props: { tile: HomeTile; page: HomePage; active: boolean; cols: number; rows: number }): unknown
  tile(props: { tile: HomeTile; page: HomePage; active: boolean; cols: number; rows: number }): unknown
  page(props: { page: HomePage; active: boolean }): unknown
  backdrop(props: { page: HomePage; active: boolean }): unknown
}>()

const { home, apps, doc, profile } = useHomeState(
  () => props.home,
  () => props.apps,
)
const { current } = usePagesState(() => home.value.pages)
const t = useMHomeTexts(() => props.texts)
const isEditable = computed(() => props.editable ?? (apps.value ? profile.value.edit : true))

const root = ref<HTMLElement | null>(null)
const scroller = ref<HTMLElement | null>(null)
const sheet = ref<HTMLElement | null>(null)

// _ the size of the view, and the layout that comes from it
const size = ref({ w: 0, h: 0 })
const coarse = ref(false)
const unit = computed(() => (size.value.w > 0 && size.value.h > 0 ? homeUnit(size.value.w, size.value.h, profile.value.unit) : 8))
const hitSize = computed(() => (coarse.value ? 48 : 44))
const barH = computed(() => Math.max(hitSize.value, Math.round(unit.value * 4)))
const padPx = computed(() => Math.round(unit.value * 2))
const gapPx = computed(() => Math.round(unit.value * 1.5))
const rootStyle = computed(() => ({
  '--mhm-u': `${unit.value}px`,
  '--mho-target': `${hitSize.value}px`,
  '--mho-bar': `${barH.value}px`,
  '--mho-pad': `${padPx.value}px`,
}))

const maxPages = computed(() => home.value.rules.maxPages ?? MAX_HOME_PAGES)
/** The pages in the order shown: the document's, or the one a card being dragged has put them in. */
const override = ref<string[] | null>(null)
const pagesNow = computed(() => doc.value.pages)
const order = computed<string[]>(() => {
  const ids = pagesNow.value.map((p) => p.id)
  const o = override.value
  return o && o.length === ids.length && o.every((id) => ids.includes(id)) ? o : ids
})
const canAdd = computed(() => isEditable.value && pagesNow.value.length < maxPages.value)
interface Card { key: string; page: HomePage | null; index: number }
const cards = computed<Card[]>(() => {
  const byId = new Map(pagesNow.value.map((p) => [p.id, p]))
  const list: Card[] = order.value.map((id, index) => ({ key: id, page: byId.get(id)!, index }))
  // The document's order is kept for the keys, so a card that moves keeps its node.
  list.sort((a, b) => pagesNow.value.findIndex((p) => p.id === a.key) - pagesNow.value.findIndex((p) => p.id === b.key))
  if (canAdd.value) list.push({ key: '__new__', page: null, index: order.value.length })
  return list
})
const layout = computed(() =>
  size.value.w > 0 && size.value.h > 0
    ? overviewLayout({
        width: size.value.w,
        height: size.value.h,
        count: order.value.length + (canAdd.value ? 1 : 0),
        aspect: size.value.w / size.value.h,
        top: padPx.value + barH.value,
        bar: barH.value,
        stackedBar: isEditable.value ? barH.value * 2 : undefined,
        gap: gapPx.value,
        pad: padPx.value,
      })
    : null,
)
const scale = computed(() => (layout.value && size.value.w > 0 ? layout.value.cardW / size.value.w : 1))

const slotOf = (c: Card): number => (c.page ? order.value.indexOf(c.key) : order.value.length)
function cardStyle(c: Card): Record<string, string> {
  const l = layout.value!
  const drag = dragCard.value
  const s = l.slot(slotOf(c))
  const at = drag && drag.id === c.key ? { x: drag.x, y: drag.y } : s
  return { width: `${l.cardW}px`, height: `${l.itemH}px`, '--mho-card-bar': `${l.bar}px`, transform: `translate(${at.x}px, ${at.y}px)` }
}

const visibleCount = computed(() => pagesNow.value.filter((p) => p.on !== false).length)
const defaultName = (index: number): string => fillHomeText(t.value.pageName, '', index + 1)
const nameOf = (page: HomePage, index: number): string => page.name?.trim() || defaultName(index)

// _ measure
const still = ref(false)
let frame = 0
function measure() {
  const el = root.value
  if (!el) return
  const w = el.clientWidth
  const h = el.clientHeight
  if (w <= 0 || h <= 0) return
  if (w !== size.value.w || h !== size.value.h) {
    if (size.value.w > 0) {
      still.value = true
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => (still.value = false))))
    }
    size.value = { w, h }
  }
}
let observer: ResizeObserver | undefined

// _ the embeds: frozen but the current page's and the aimed card's
const hover = ref<string | null>(null)
const focus = ref<string | null>(null)
const pressed = ref<string | null>(null)
const aimed = computed(() => pressed.value ?? focus.value ?? hover.value)
const isActive = (id: string): boolean => id === current.value || id === aimed.value
useOverviewFreeze(home, () => aimed.value)

// _ what the cards do
function go(page: HomePage) {
  if (page.on === false) return
  emit('go', { page: page.id })
}
const propose = (next: HomeDoc): void => {
  if (!sameHome(next, home.value.doc)) home.value.propose(next)
}
const addedId = shallowRef<string | null>(null)
function create() {
  if (!isEditable.value || !canAdd.value) return
  const d = home.value.doc
  const id = freePageId(d.pages.map((p) => p.id))
  addedId.value = id
  propose(withPage(d, { id, kind: 'grid', tiles: [] }))
}
watch(
  () => pagesNow.value.map((p) => p.id).join('|'),
  async () => {
    const id = addedId.value
    if (!id || !pagesNow.value.some((p) => p.id === id)) return
    addedId.value = null
    await nextTick()
    const l = layout.value
    const sc = scroller.value
    if (!l || !sc) return
    const y = l.slot(order.value.indexOf(id)).y
    sc.scrollTo({ top: Math.max(0, y - padPx.value), behavior: reduced() ? 'auto' : 'smooth' })
  },
)

const hasContent = (p: HomePage): boolean => p.kind !== 'grid' || p.tiles.length > 0 || (p.landscape?.length ?? 0) > 0
const canRemove = (p: HomePage): boolean => pagesNow.value.some((o) => o.id !== p.id && o.on !== false)
const confirming = ref<string | null>(null)
function askRemove(p: HomePage) {
  if (!canRemove(p)) return
  if (hasContent(p)) confirming.value = p.id
  else remove(p)
}
function remove(p: HomePage) {
  confirming.value = null
  if (!canRemove(p)) return
  propose(withoutPage(home.value.doc, p.id))
}
function toggle(p: HomePage) {
  if (p.on !== false && visibleCount.value <= 1) return
  const { on: _on, ...rest } = p
  propose(withPage(home.value.doc, p.on === false ? rest : { ...rest, on: false }))
}

const editing = ref<string | null>(null)
const draft = ref('')
let nameInput: HTMLInputElement | null = null
const setNameInput = (el: unknown): void => {
  nameInput = el instanceof HTMLInputElement ? el : null
}
async function startRename(p: HomePage, _index: number) {
  if (!isEditable.value) return
  editing.value = p.id
  draft.value = p.name ?? ''
  await nextTick()
  const input = nameInput as HTMLInputElement | null
  input?.focus()
  input?.select()
}
function commitRename(p: HomePage) {
  if (editing.value !== p.id) return
  editing.value = null
  const name = draft.value.trim()
  if (name === (p.name ?? '')) return
  const { name: _old, ...rest } = p
  propose(withPage(home.value.doc, name ? { ...rest, name } : rest))
}
function cancelRename() {
  editing.value = null
}

function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  e.stopPropagation()
  if (editing.value) cancelRename()
  else if (confirming.value) confirming.value = null
  else emit('close')
}

// _ the gestures: gesture-os's `createGestures` + `attach` on the sheet
interface CardSession { mode: 'card'; id: string; gx: number; gy: number; from: number }
interface TileSession { mode: 'tile'; page: string; tile: HomeTile; gx: number; gy: number; ox: number; oy: number; w: number; h: number }
let session: CardSession | TileSession | null = null
const dragCard = ref<{ id: string; x: number; y: number } | null>(null)
const dropId = ref<string | null>(null)
interface Ghost { page: string; tile: HomeTile; x: number; y: number; w: number; h: number; s: number; back: boolean; gone: boolean }
const ghost = ref<Ghost | null>(null)
const ghostPage = computed(() => (ghost.value ? pagesNow.value.find((p) => p.id === ghost.value!.page) ?? null : null))
const ghostApp = computed<MAppIconApp>(() => {
  const g = ghost.value
  const def: AppDefinition<any, any> | undefined = g ? (apps.value?.list() ?? []).find((d) => d.id === g.tile.ref) : undefined
  return def ? { id: def.id, name: def.name, icon: def.icon, color: def.color } : { id: g?.tile.ref ?? '', name: g?.tile.ref ?? '' }
})
const ghostStyle = computed(() => {
  const g = ghost.value!
  return { width: `${g.w}px`, height: `${g.h}px`, transform: `translate(${g.x}px, ${g.y}px) scale(${g.s})` }
})

let guardUntil = 0
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
function onClickCapture(e: MouseEvent) {
  if (now() < guardUntil) {
    e.preventDefault()
    e.stopPropagation()
  }
}
const reduced = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

const cardOf = (target: unknown): HTMLElement | null => (target instanceof Element ? target.closest<HTMLElement>('[data-mho-card]') : null)
function tileUnder(card: HTMLElement, x: number, y: number): { el: HTMLElement; id: string } | null {
  for (const el of card.querySelectorAll<HTMLElement>('[data-mhm-tile]')) {
    const r = el.getBoundingClientRect()
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return { el, id: el.getAttribute('data-mhm-tile')! }
  }
  return null
}
const sheetPoint = (e: GestureEvent): { x: number; y: number } => {
  const r = sheet.value!.getBoundingClientRect()
  return { x: e.x - r.left, y: e.y - r.top }
}
const rootPoint = (x: number, y: number): { x: number; y: number } => {
  const r = root.value!.getBoundingClientRect()
  return { x: x - r.left, y: y - r.top }
}

function begin(e: GestureEvent): boolean {
  if (!isEditable.value || !layout.value || session) return false
  const target = e.target instanceof Element ? e.target : null
  const card = cardOf(target)
  const grip = !!target?.closest('[data-mho-grip]')
  if (!card || !(grip || target?.closest('.mho-card__face'))) return false
  const id = card.getAttribute('data-mho-card')!
  const page = pagesNow.value.find((p) => p.id === id)
  if (!page) return false
  confirming.value = null
  const hit = !grip && page.kind === 'grid' ? tileUnder(card, e.x0, e.y0) : null
  if (hit) {
    const tile = home.value.tiles(page.id).find((x) => x.id === hit.id)
    if (!tile) return false
    const r = hit.el.getBoundingClientRect()
    const o = rootPoint(r.left, r.top)
    const s = scale.value || 1
    session = { mode: 'tile', page: id, tile, gx: e.x0 - r.left, gy: e.y0 - r.top, ox: o.x, oy: o.y, w: r.width / s, h: r.height / s }
    ghost.value = { page: id, tile, x: o.x, y: o.y, w: r.width / s, h: r.height / s, s, back: false, gone: false }
    return true
  }
  if (pagesNow.value.length < 2) return false
  const p = sheetPoint(e)
  const slot = layout.value.slot(order.value.indexOf(id))
  session = { mode: 'card', id, gx: p.x - slot.x, gy: p.y - slot.y, from: order.value.indexOf(id) }
  dragCard.value = { id, x: slot.x, y: slot.y }
  override.value = [...order.value]
  return true
}

function nudgeScroll(e: GestureEvent) {
  const sc = scroller.value
  if (!sc || !layout.value?.scrolls) return
  const r = sc.getBoundingClientRect()
  const edge = Math.max(24, hitSize.value)
  if (e.y < r.top + edge) sc.scrollTop -= Math.ceil((r.top + edge - e.y) / 3)
  else if (e.y > r.bottom - edge) sc.scrollTop += Math.ceil((e.y - (r.bottom - edge)) / 3)
}

function move(e: GestureEvent) {
  const s = session
  if (!s || !layout.value) return
  nudgeScroll(e)
  if (s.mode === 'card') {
    const p = sheetPoint(e)
    dragCard.value = { id: s.id, x: p.x - s.gx, y: p.y - s.gy }
    const to = nearestSlot(layout.value, order.value.length, p.x, p.y)
    if (order.value.indexOf(s.id) !== to) override.value = reordered(order.value, s.id, to)
  } else {
    const o = rootPoint(e.x - s.gx, e.y - s.gy)
    if (ghost.value) ghost.value = { ...ghost.value, x: o.x, y: o.y }
    const over = [...(sheet.value?.querySelectorAll<HTMLElement>('[data-mho-card]') ?? [])].find((el) => {
      const r = el.querySelector('.mho-card__face')?.getBoundingClientRect()
      return !!r && e.x >= r.left && e.x <= r.right && e.y >= r.top && e.y <= r.bottom
    })
    const id = over?.getAttribute('data-mho-card') ?? null
    const target = id ? pagesNow.value.find((p) => p.id === id) : null
    dropId.value = target && target.id !== s.page && target.kind === 'grid' && target.on !== false ? target.id : null
  }
}

let overrideTimer: ReturnType<typeof setTimeout> | undefined
function finish(e: GestureEvent) {
  const s = session
  session = null
  guardUntil = now() + 400
  pressed.value = null
  const cancelled = !!e.cancelled
  if (!s) return
  if (s.mode === 'card') {
    const to = order.value.indexOf(s.id)
    dragCard.value = null
    if (cancelled || to === s.from) {
      override.value = null
      return
    }
    // The order stays as dropped until the document says the same (the application applies the commit); else it goes back.
    clearTimeout(overrideTimer)
    overrideTimer = setTimeout(() => (override.value = null), 2000)
    propose(movedPage(home.value.doc, s.id, to))
    return
  }
  const target = cancelled ? null : dropId.value
  dropId.value = null
  const g = ghost.value
  const d = home.value.doc
  const next = target ? movedTile(d, s.page, s.tile.id, target, home.value.landscape, home.value.rules) : d
  if (target && !sameHome(next, d)) {
    if (g) ghost.value = { ...g, gone: true }
    propose(next)
    window.setTimeout(() => (ghost.value = null), reduced() ? 0 : 220)
    return
  }
  // Refused (or dropped on nothing): it glides back to where it was.
  if (g) ghost.value = { ...g, x: s.ox, y: s.oy, back: !reduced() }
  window.setTimeout(() => (ghost.value = null), reduced() ? 0 : 320)
}
watch(doc, () => {
  clearTimeout(overrideTimer)
  if (!session) override.value = null
})

// A finger that holds a card or a tile must not then scroll the sheet: the browser decides at the start of the touch whether a
// non-passive `touchmove` listener exists, so it is there from the press and only prevents the scroll once the press is held.
let blockOff: (() => void) | null = null
let heldPress = false
function armTouch() {
  blockOff?.()
  heldPress = false
  const block = (ev: TouchEvent) => {
    if (isEditable.value && (heldPress || session) && ev.cancelable) ev.preventDefault()
  }
  const end = () => {
    pressed.value = null
    blockOff?.()
  }
  window.addEventListener('touchmove', block, { passive: false })
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
  blockOff = () => {
    window.removeEventListener('touchmove', block)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    blockOff = null
    heldPress = false
  }
}

let gestures: Gestures | null = null
let detach: (() => void) | null = null
onMounted(() => {
  coarse.value = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  measure()
  if (typeof ResizeObserver !== 'undefined' && root.value) {
    observer = new ResizeObserver(measure)
    observer.observe(root.value)
  }
  root.value?.focus({ preventScroll: true })
  void nextTick(() => {
    const sc = scroller.value
    const l = layout.value
    const at = order.value.indexOf(current.value ?? '')
    if (sc && l?.scrolls && at >= 0) sc.scrollTop = Math.max(0, l.slot(at).y - padPx.value)
  })
  const sh = sheet.value
  if (!sh) return
  gestures = createGestures({ config: { ...DEFAULT_PRESS, tapPx: 6 } })
  detach = attach(sh, gestures, { capture: false, track: 'window', preventContextMenu: true })
  const owner = { priority: 10, when: { button: 'left' as const } }
  const drag = (e: GestureEvent): boolean | void => {
    if (e.phase === 'start') return begin(e)
    if (e.phase === 'move') return void move(e)
    if (e.phase === 'end') return void finish(e)
  }
  gestures.on('drag', drag, { ...owner, id: 'mho.drag', label: 'Move a page or a tile' })
  gestures.on('holdDrag', drag, { ...owner, id: 'mho.holdDrag', label: 'Hold, then move a page or a tile' })
  gestures.on('press', (e) => {
    const id = cardOf(e.target)?.getAttribute('data-mho-card') ?? null
    pressed.value = e.kind === 'touch' && id && id !== '__new__' ? id : null
    if (e.kind === 'touch') armTouch()
  })
  gestures.on('held', () => {
    heldPress = true
    if (typeof navigator !== 'undefined') navigator.vibrate?.(10)
  })
  const released = () => void (pressed.value = null)
  gestures.on('tap', released)
  gestures.on('hold', released)
  gestures.on('cancel', released)
})
watch([() => size.value.w, () => size.value.h], () => void nextTick(measure))
onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(frame)
  clearTimeout(overrideTimer)
  blockOff?.()
  detach?.()
  gestures?.destroy()
})

defineExpose({ el: root, layout })
</script>

<style>
.mho {
  --_u: var(--mhm-u, 8px);
  position: absolute;
  inset: 0;
  z-index: 4;
  overflow: hidden;
  outline: none;
  color: var(--foreground, CanvasText);
  user-select: none;
  -webkit-user-select: none;
}
.mho__scrim {
  position: absolute;
  inset: 0;
  /* Solid, with no backdrop blur: the blur would be redrawn at every frame of the zoom above it, which costs a lot on a weak GPU. */
  background: var(--background, Canvas);
  transition: opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
  animation: mho-in var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, ease)) both;
}
.mho--leaving .mho__scrim,
.mho--leaving .mho__bar {
  opacity: 0;
}
@keyframes mho-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
.mho__bar {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  z-index: 2;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  box-sizing: border-box;
  height: calc(var(--mho-pad) + var(--mho-bar));
  padding: var(--mho-pad) var(--mho-pad) 0;
  pointer-events: none;
  transition: opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
  animation: mho-in var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, ease)) both;
}
.mho__done {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: var(--mho-target);
  min-width: var(--mho-target);
  box-sizing: border-box;
  padding: 0 calc(var(--_u) * 2);
  border: 1px solid var(--glass-border, color-mix(in srgb, var(--foreground, CanvasText) 14%, transparent));
  border-radius: calc(var(--mho-target) / 2);
  corner-shape: round;
  background: var(--glass-card, color-mix(in srgb, var(--card, Canvas) 62%, transparent));
  color: inherit;
  font: inherit;
  font-size: max(14px, calc(var(--_u) * 1.5));
  font-weight: 600;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.mho__done:focus-visible,
.mho-card__face:focus-visible,
.mho-card__name--btn:focus-visible,
.mho-icon-btn:focus-visible,
.mho-btn:focus-visible {
  outline: 2px solid var(--ring, Highlight);
  outline-offset: 2px;
}
.mho__scroll {
  position: absolute;
  inset: calc(var(--mho-pad) + var(--mho-bar)) 0 0 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
}
.mho__scroll:not(.mho__scroll--on) {
  overflow-y: hidden;
}
.mho__sheet {
  position: relative;
  width: 100%;
}
.mho__cards {
  position: absolute;
  inset: 0;
}
/* A card: placed by `transform` (so it glides when its rank changes), the picture above its bar. */
.mho-card {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 1;
  box-sizing: border-box;
  container-type: inline-size;
  transition:
    transform var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mho--still .mho-card {
  transition: none;
}
/*
 * The cards are placed by their own `transform`, so Vue's TransitionGroup must not move them too: its FLIP writes `style.transform`
 * itself and empties it, which left a card being dragged (and the one it displaced) at the sheet's corner. This class is the
 * group's `move-class`: Vue only looks at it on a clone to decide whether to run its FLIP, and with no transform transition it does not.
 */
.mho-card.mho-card--placed {
  transition-property: opacity;
}
.mho-card--drag {
  z-index: 3;
  transition: opacity var(--mhm-ms, 300ms) ease;
  cursor: grabbing;
}
.mho-card--drag .mho-card__inner {
  transform: scale(1.03);
  box-shadow: var(--glass-shadow, 0 8px 24px color-mix(in srgb, CanvasText 20%, transparent));
}
.mho-card__inner {
  position: relative;
  width: 100%;
  height: 100%;
  transition: transform var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mho-card--off .mho-card__face,
.mho-card--off .mho-card__name {
  opacity: 0.5;
}
.mho-card__face {
  position: relative;
  display: block;
  width: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  border: 1px solid var(--glass-border, color-mix(in srgb, var(--foreground, CanvasText) 14%, transparent));
  border-radius: calc(var(--_u) * 1.5);
  corner-shape: squircle;
  overflow: hidden;
  background: var(--background, Canvas);
  color: inherit;
  font: inherit;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition:
    box-shadow var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, ease)),
    opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, ease));
}
.mho-card--off .mho-card__face {
  cursor: default;
}
.mho-card--current .mho-card__face {
  box-shadow: 0 0 0 3px var(--primary, Highlight);
}
.mho-card--drop .mho-card__face {
  box-shadow: 0 0 0 3px var(--primary, Highlight), 0 0 0 calc(var(--_u) * 0.8) color-mix(in srgb, var(--primary, Highlight) 28%, transparent);
}
.mho-card__view {
  position: absolute;
  inset: 0;
  display: block;
  overflow: hidden;
  border-radius: inherit;
  corner-shape: inherit;
  pointer-events: none;
}
.mho-card__bar {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  gap: 2px;
  padding-top: 2px;
}
/*
 * A narrow card (under 240 px, `STACK_BELOW`: two to a row on a phone) has no room for the name between the handle and the two buttons:
 * the bar becomes two rows of equal height (the layout reserves `stackedBar`, twice the bar), the name (or its field) on the first, over
 * the whole width, the handle at the left of the second and the buttons at its right. The card is the container.
 */
@container (max-width: 239px) {
  .mho-card__bar:has(.mho-slot) {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto auto;
    grid-template-rows: 1fr 1fr;
    column-gap: 2px;
    row-gap: 0;
    padding-top: 0;
  }
  .mho-card__bar:has(.mho-slot) > :not(.mho-card__name, .mho-card__rename) {
    grid-row: 2;
  }
  .mho-card__name,
  .mho-card__rename {
    grid-column: 1 / -1;
    grid-row: 1;
  }
  .mho-card__bar:has(.mho-slot) > .mho-slot:nth-of-type(1) {
    grid-column: 1;
  }
  .mho-card__bar:has(.mho-slot) > .mho-slot:nth-of-type(2) {
    grid-column: 3;
  }
  .mho-card__bar:has(.mho-slot) > .mho-slot:nth-of-type(3) {
    grid-column: 4;
  }
}
.mho-card__name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 0 calc(var(--_u) * 0.5);
  font-size: max(13px, calc(var(--_u) * 1.5));
  font-weight: 600;
  text-align: left;
  line-height: 1.2;
}
.mho-card__name--btn {
  align-self: stretch;
  border: 0;
  border-radius: calc(var(--_u) * 0.8);
  corner-shape: squircle;
  background: transparent;
  color: inherit;
  font-family: inherit;
  cursor: text;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.mho-card__rename {
  flex: 1 1 auto;
  min-width: 0;
  align-self: stretch;
  display: flex;
}
.mho-card__input {
  flex: 1;
  min-width: 0;
  box-sizing: border-box;
  padding: 0 calc(var(--_u) * 0.8);
  border: 2px solid var(--primary, Highlight);
  border-radius: calc(var(--_u) * 0.8);
  corner-shape: squircle;
  background: var(--card, Canvas);
  color: inherit;
  font: inherit;
  font-size: max(16px, calc(var(--_u) * 1.5));
  font-weight: 600;
  outline: none;
}
.mho-slot {
  position: relative;
  flex: none;
  width: var(--mho-target);
  height: var(--mho-target);
}
.mho-icon-btn {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  corner-shape: round;
  background: transparent;
  color: var(--muted-foreground, inherit);
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition:
    opacity var(--mhm-ms, 300ms) ease,
    color 0.2s ease;
}
/* The handle to put a card in order: a finger that takes it moves it at once (no scroll, no long press). */
.mho-grip {
  cursor: grab;
  touch-action: none;
}
.mho--drag .mho-grip {
  cursor: grabbing;
}
.mho-icon-btn--off {
  opacity: 0.35;
  cursor: default;
}
.mho-switch[aria-checked='true'] {
  color: var(--foreground, inherit);
}
/* The question over a card, before a page that has tiles goes. */
.mho-card__confirm {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  bottom: var(--mho-card-bar, var(--mho-bar));
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--_u);
  box-sizing: border-box;
  padding: var(--_u);
  border-radius: calc(var(--_u) * 1.5);
  corner-shape: squircle;
  background: color-mix(in srgb, var(--card, Canvas) 90%, transparent);
  -webkit-backdrop-filter: var(--glass-filter, blur(14px));
  backdrop-filter: var(--glass-filter, blur(14px));
  text-align: center;
}
.mho-card__question {
  margin: 0;
  font-size: max(13px, calc(var(--_u) * 1.5));
  font-weight: 600;
}
.mho-card__answers {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: calc(var(--_u) * 0.8);
}
.mho-btn {
  min-width: var(--mho-target);
  height: var(--mho-target);
  box-sizing: border-box;
  padding: 0 calc(var(--_u) * 1.6);
  border: 1px solid var(--glass-border, color-mix(in srgb, var(--foreground, CanvasText) 14%, transparent));
  border-radius: calc(var(--mho-target) / 2);
  corner-shape: round;
  background: var(--card, Canvas);
  color: inherit;
  font: inherit;
  font-size: max(13px, calc(var(--_u) * 1.4));
  font-weight: 600;
  cursor: pointer;
  touch-action: manipulation;
}
.mho-btn--danger {
  border-color: transparent;
  background: var(--destructive, CanvasText);
  color: var(--destructive-foreground, Canvas);
}
/* The card that adds a page. */
.mho-card__face--new {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--_u);
  border-style: dashed;
  background: transparent;
  color: var(--muted-foreground, inherit);
}
.mho-card__add {
  font-size: max(13px, calc(var(--_u) * 1.5));
  font-weight: 600;
}
/* The tile carried from a card to another, at the size it has in its card. */
.mhm.mho-ghost {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 6;
  width: auto;
  height: auto;
  overflow: visible;
  transform-origin: 0 0;
  container-type: size;
  pointer-events: none;
  isolation: auto;
  filter: drop-shadow(0 6px 14px color-mix(in srgb, CanvasText 28%, transparent));
}
.mho-ghost--back {
  transition: transform var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mho-ghost--gone {
  opacity: 0;
  transition: opacity 200ms ease;
}
/* Enters and leaves: a card fades (the one of the current page does not: the page itself is over it), the others slide into its place. */
.mho-card-enter-from,
.mho-card-leave-to {
  opacity: 0;
}
.mho-card--current.mho-card-enter-from {
  opacity: 1;
}
.mho-card-enter-from:not(.mho-card--current) .mho-card__inner,
.mho-card-leave-to .mho-card__inner {
  transform: scale(0.94);
}
.mho-card-leave-active {
  pointer-events: none;
}
.mho--leaving .mho-card:not(.mho-card--target) {
  opacity: 0;
}
.mho-fade-enter-active,
.mho-fade-leave-active {
  transition: opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, ease));
}
.mho-fade-enter-from,
.mho-fade-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .mho__scrim,
  .mho__bar {
    animation: none;
    transition: none;
  }
  .mho-card,
  .mho-card__inner,
  .mho-card__face,
  .mho-icon-btn,
  .mho-ghost--back {
    transition: none;
  }
  .mho-card-enter-from:not(.mho-card--current) .mho-card__inner,
  .mho-card-leave-to .mho-card__inner {
    transform: none;
  }
  .mho-card--drag .mho-card__inner {
    transform: none;
  }
  .mho-card-enter-active,
  .mho-card-leave-active,
  .mho-fade-enter-active,
  .mho-fade-leave-active {
    transition: opacity 120ms linear;
  }
}
</style>
