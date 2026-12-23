<!--
  MHome — the home screen of gesture-os/home: pages of tiles, application icons, widgets, application pages and backdrops. Mastok only
  draws; the document, the pages, the orientation and the embeds belong to the `Home` controller (`home` prop, else the one
  `provideHome` gave), the applications to the `Apps` controller (`apps` prop, else `provideApps`'s, else the one the home was made
  with; the home also works with none). The embeds are always the home's own (`home.apps`).
  - **The grid** is the home's: `home.limits`, the limits of `rules` in the orientation shown. There is nothing to give here.
  - **The pages** are `MPages` over `home.pages` (the drag, the glide, `inert` off screen) and, with `nav`, `MPagesNav` at the bottom
    centre. That place is only a default: `--mhm-nav-left` (50%), `--mhm-nav-bottom`, `--mhm-nav-top` (auto), `--mhm-nav-shift`
    (-50%) move it, and the slot `nav` (`{ pages }`) draws and places the bar wherever the app wants (the tiles keep
    `--mhm-nav-room` at the bottom unless the variable is set, `0px` when the bar sits elsewhere).
    `pager`, `keepMounted`, `axis` and `ms` are MPages' own, passed on; `cancelDrag()` is exposed.
  - **A page `grid`** is its backdrop (when it has one), then an `MGridView` over `home.tiles(page.id)` in `home.limits`. A tile
    `app` is an `MAppIcon` that calls `home.activate` and takes its size from its tile; a tile `widget` is the `widget` slot; the
    `tile` slot replaces the whole tile. `tileAttrs(tile, page)` puts attributes on a tile. A page with no tile in the view
    shown draws the `empty` slot over its area (it fades in and out), when there is one.
  - **A page `app`** is a full-screen host for the embed `home.embedOf(page.id, 'page')`. **A backdrop** is the same host for the embed
    `'backdrop'`, behind the tiles at 45 % opacity, with no pointer.
  - **An embed is drawn like MAppStage draws a run**: a definition with a `mount` gets its host (`embed.attach(el)`); one without is
    drawn here, provided its run (`provideAppRun`): the `component` of a `vueApp` with `{ active, backdrop }` and its `props(run)`,
    else the slot `page` / `backdrop` (`{ page, active }`). With no `apps`, or no embed (the application is not registered yet), the
    slots are drawn as they are. A page of another kind (`rules.kinds`) is the `page` slot, and nothing else.
  - **The orientation** is the root's own shape: `home.setLandscape(width >= height)` at every change of size (never while it has
    no size). **The unit** `--mhm-u` = `min(width, height × share) / cells` in px, `apps.profile.unit` (54 and 0.85 without apps);
    the default sizes (gap, margin, icon, bar) are multiples of it.
  - **Nothing pops**: the tiles glide and fade (see MGridView), a backdrop fades, the bar slides its mark. Reduced motion: none of it.
  - **The overview of the pages** (`overview`, `v-model:overview`, off by default: without it nothing here changes): MHomeOverview over
    the home, every page as a card (go to one, put them in order, add, rename, delete, move a tile from one page to another; see its
    header). Opening it **shrinks the current page into its card** (the track's viewport itself, with `transform` and `clip-path` only,
    one curve both ways, the way MAppStage zooms an application: nothing is mounted again or resized) while the other cards fade in;
    choosing a card goes to its page (with no glide) and **grows that card to the page**. `overviewButton` puts a button at the end of
    the bar of dots that opens it, `overviewEditable` is MHomeOverview's `editable`. Exposed: `openOverview()`, `closeOverview()`.
    Reduced motion: no zoom, a fade. The slots `page`, `widget`, `tile`, `backdrop` are passed to the cards as they are (with `active`
    false on a frozen card), and `card` replaces what a card shows.
  - **An opened tile** (`home.openTile`, gesture-os 0.9.0-rc.11): with a `back` slot, the tile leaves its place, turns over and grows
    into a card in the middle of the home while the rest darkens (MHomeFlip; the home decides when it closes). The slot `back`
    (`{ tile, page, active, landscape, close }`) is the card's back, the slot `front` (`{ tile, page, cols, rows }`) replaces its
    front, which is otherwise the tile drawn again. `openTileAt(x, y)` (exposed, client px) opens the tile under a point of the
    current page; `tileName` names a tile for the card's `aria-label`. Opening the overview closes the card. Without a `back`
    slot nothing here changes.
  - **Editing the tiles** (`editing`, `v-model:editing`, off by default: without it nothing here changes): the tiles of the current
    page are moved (the others are pushed), resized by their corner and removed by their cross, with gesture-os's `createGrid`; a
    bar at the bottom adds what `choices` offers (default: the registered applications, as icons) at the first free place, and its
    *Done* leaves. Every change is a `home.propose`, like the overview's: the application applies it. While editing, the track does
    not drag, the bar of dots is hidden, a tile opens nothing and no tile turns over. `editButton` puts a button at the end of the
    bar of dots that starts it; exposed: `startEdit()`, `stopEdit()`. Opening the overview leaves it. Slot `choice` (`{ choice }`)
    replaces what an entry of the list shows. `editPages` puts a *Pages* button in that bar: it opens the overview from the
    editing, and closing the overview (a page chosen, or not) comes back to the editing when the page shown is a grid. So an
    application can offer the overview from the editing only (`editPages` without `overviewButton`).
-->
<template>
  <div
    ref="root"
    class="mhm"
    :class="{ 'mhm--nav': nav, 'mhm--ov': phase !== 'closed', 'mhm--ov-hold': phase === 'open', 'mhm--ov-still': ovStill, 'mhm--edit': editOn }"
    :style="unit === undefined ? undefined : { '--mhm-u': `${unit}px` }"
  >
    <MPages ref="track" class="mhm__pages" :pages="home.pages" :pager="editOn ? false : pager" :keep-mounted="keepMounted" :axis="axis" :ms="ms">
      <template #default="{ page: def, active }">
        <div v-if="kindOf(def) === 'grid'" class="mhm-page mhm-page--grid" v-bind="{ 'data-mhm-page': def.id }">
          <Transition name="mhm-fade">
            <div v-if="backdropShown(pageFor(def))" :key="pageFor(def).backdrop" class="mhm-backdrop" aria-hidden="true">
              <MHomeEmbed
                v-if="homeApps && embedFor(def.id, 'backdrop')"
                :key="keyOf(embedFor(def.id, 'backdrop')!)"
                :apps="homeApps"
                :embed="embedFor(def.id, 'backdrop')!"
                :app="embedApp(pageFor(def).backdrop)"
                role="backdrop"
              >
                <template #default="{ active: on }"><slot name="backdrop" :page="pageFor(def)" :active="on" /></template>
              </MHomeEmbed>
              <slot v-else name="backdrop" :page="pageFor(def)" :active="active" />
            </div>
          </Transition>
          <div class="mhm-page__area">
            <MGridView
              :tiles="edit.shown(def.id, tilesOf(def.id))"
              :limits="limits"
              :gap="gapValue"
              :tile-attrs="tileAttrsFor(def.id)"
              :edit="edit.page.value === def.id"
              :held="edit.page.value === def.id ? edit.held.value : null"
              :drop="edit.page.value === def.id ? edit.drop.value : null"
              :edit-label="editLabel"
              @remove="edit.remove($event.id)"
            >
              <template #remove-icon><MLayoutIcon name="x" :label="''" :size="14" :icons="icons" /></template>
              <template #ghost>
                <span v-if="edit.placing.value" class="mhm__ghost">
                  <slot name="choice" :choice="edit.placing.value">
                    <MLayoutIcon v-if="edit.placing.value.icon" :name="edit.placing.value.icon" :label="''" :size="20" :icons="icons" />
                    <span class="mhm__choice-name">{{ edit.placing.value.name }}</span>
                  </slot>
                </span>
              </template>
              <template #tile="{ tile }">
                <slot name="tile" :tile="tile" :page="pageFor(def)" :active="active" :cols="tile.width" :rows="tile.height">
                  <MAppIcon
                    v-if="tile.type === 'app'"
                    class="mhm-icon"
                    :app="iconOf(tile)"
                    :icons="icons"
                    :texts="texts?.apps"
                    @open="editOn || home.activate(def.id, tile.id)"
                  />
                  <slot v-else name="widget" :tile="tile" :page="pageFor(def)" :active="active" :cols="tile.width" :rows="tile.height" />
                </slot>
              </template>
            </MGridView>
            <Transition name="mhm-fade">
              <div v-if="slots.empty && !tilesOf(def.id).length" class="mhm-page__empty">
                <slot name="empty" :page="pageFor(def)" :active="active" />
              </div>
            </Transition>
          </div>
        </div>

        <div v-else-if="kindOf(def) === 'app'" class="mhm-page mhm-page--app" v-bind="{ 'data-mhm-page': def.id }">
          <MHomeEmbed
            v-if="homeApps && embedFor(def.id, 'page')"
            :key="keyOf(embedFor(def.id, 'page')!)"
            :apps="homeApps"
            :embed="embedFor(def.id, 'page')!"
            :app="embedApp(pageFor(def).app)"
            role="page"
          >
            <template #default="{ active: on }"><slot name="page" :page="pageFor(def)" :active="on" /></template>
          </MHomeEmbed>
          <slot v-else name="page" :page="pageFor(def)" :active="active" />
        </div>

        <div v-else class="mhm-page mhm-page--other" v-bind="{ 'data-mhm-page': def.id }">
          <slot name="page" :page="pageFor(def)" :active="active" />
        </div>
      </template>
    </MPages>
    <slot name="nav" :pages="home.pages">
      <MPagesNav v-if="nav" class="mhm__nav" :pages="home.pages" :icons="icons" :texts="texts?.pages" v-bind="phase !== 'closed' ? { inert: true } : {}">
        <template v-if="overviewButton" #after>
          <button ref="ovButton" type="button" class="mhm__ov-btn" :aria-label="ovTexts.label" :aria-expanded="phase !== 'closed'" @click="openOverview()">
            <MLayoutIcon name="layout-grid" :label="ovTexts.label" :size="20" :icons="icons" />
          </button>
          <button v-if="editButton" type="button" class="mhm__ov-btn" :aria-label="ovTexts.edit" :aria-pressed="editOn" @click="startEdit()">
            <MLayoutIcon name="pencil" :label="ovTexts.edit" :size="20" :icons="icons" />
          </button>
        </template>
        <template v-else-if="editButton" #after>
          <button type="button" class="mhm__ov-btn" :aria-label="ovTexts.edit" :aria-pressed="editOn" @click="startEdit()">
            <MLayoutIcon name="pencil" :label="ovTexts.edit" :size="20" :icons="icons" />
          </button>
        </template>
      </MPagesNav>
    </slot>
    <Transition name="mhm-editbar">
      <div v-if="editOn" class="mhm__edit" :class="{ 'mhm__edit--aside': edit.drop.value }" role="toolbar" :aria-label="ovTexts.edit">
        <div class="mhm__tray" :class="{ 'mhm__tray--open': trayOpen }" v-bind="trayOpen ? {} : { inert: true }">
          <div class="mhm__tray-clip">
            <div class="mhm__tray-list" role="group" :aria-label="ovTexts.tray">
              <TransitionGroup name="mhm-choice">
                <button v-for="c in open" :key="choiceKey(c)" type="button" class="mhm__choice" @pointerdown="onChoiceDown(c, $event)" @click="addChoice(c)">
                  <slot name="choice" :choice="c">
                    <MLayoutIcon v-if="c.icon" :name="c.icon" :label="''" :size="20" :icons="icons" />
                    <span class="mhm__choice-name">{{ c.name }}</span>
                  </slot>
                </button>
              </TransitionGroup>
              <p class="mhm__tray-note" :class="{ 'mhm__tray-note--on': !open.length }">{{ ovTexts.trayEmpty }}</p>
            </div>
          </div>
        </div>
        <div class="mhm__edit-row">
          <p class="mhm__edit-note" :class="{ 'mhm__edit-note--on': full }" role="status">{{ full ? ovTexts.full : '' }}</p>
          <button v-if="editPages" type="button" class="mhm__edit-btn mhm__edit-btn--pages" :aria-label="ovTexts.pages" @click="openPagesFromEdit()">
            <MLayoutIcon name="layout-grid" :label="''" :size="18" :icons="icons" />
            <span class="mhm__edit-label">{{ ovTexts.pages }}</span>
          </button>
          <button type="button" class="mhm__edit-btn" :disabled="!edit.page.value" :aria-expanded="trayOpen" @click="trayOpen = !trayOpen">
            <MLayoutIcon name="plus" :label="''" :size="18" :icons="icons" />
            <span>{{ ovTexts.addTile }}</span>
          </button>
          <button type="button" class="mhm__edit-btn mhm__edit-btn--done" @click="stopEdit()">
            <MLayoutIcon name="check" :label="''" :size="18" :icons="icons" />
            <span>{{ ovTexts.done }}</span>
          </button>
        </div>
      </div>
    </Transition>
    <MHomeFlip
      v-if="slots.back"
      :home="home"
      :page-of="pageOf"
      :tile-el="tileEl"
      :landscape="landscape"
      :texts="ovTexts"
      :tile-name="tileName"
      @lifted="lifted = $event"
    >
      <template #front="p">
        <slot name="front" v-bind="p">
          <MHomeTile :tile="p.tile" :page="p.page" :app="iconOf(p.tile)" :active="false" :icons="icons" :texts="texts?.apps">
            <template v-if="slots.tile" #tile="q"><slot name="tile" v-bind="q" /></template>
            <template v-if="slots.widget" #widget="q"><slot name="widget" v-bind="q" /></template>
          </MHomeTile>
        </slot>
      </template>
      <template #back="p"><slot name="back" v-bind="p" /></template>
    </MHomeFlip>
    <MHomeOverview
      v-if="phase !== 'closed'"
      ref="overlay"
      :home="home"
      :apps="props.apps"
      :icons="icons"
      :editable="overviewEditable"
      :gap="gap"
      :nav="nav"
      :tile-attrs="tileAttrs"
      :texts="texts?.home"
      :icon-texts="texts?.apps"
      :leaving="leaving"
      :target="goTarget"
      @go="onGo"
      @close="closeOverview()"
    >
      <template v-if="slots.card" #card="p"><slot name="card" v-bind="p" /></template>
      <template v-if="slots.page" #page="p"><slot name="page" v-bind="p" /></template>
      <template v-if="slots.backdrop" #backdrop="p"><slot name="backdrop" v-bind="p" /></template>
      <template v-if="slots.widget" #widget="p"><slot name="widget" v-bind="p" /></template>
      <template v-if="slots.tile" #tile="p"><slot name="tile" v-bind="p" /></template>
    </MHomeOverview>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue'
import type { AppDefinition, AppEmbed, Apps } from 'gesture-os/apps'
import type { Home, HomePage, HomeTile } from 'gesture-os/home'
import type { PageDef, PagerOptions } from 'gesture-os/pages'
import MAppIcon, { type MAppIconApp } from '../apps/MAppIcon.vue'
import type { MAppsTexts } from '../apps/texts'
import MPages from '../pages/MPages.vue'
import MPagesNav from '../pages/MPagesNav.vue'
import type { MPagesTexts } from '../pages/texts'
import { MLayoutIcon } from '../layout/icons'
import { CLOSE_MS, OPEN_MS, isVisibleRect, parseEase, radiusOf, startZoom, type ZoomRun } from '../apps/zoom'
import { MHomeEmbed } from './embed'
import MGridView from './MGridView.vue'
import MHomeFlip from './MHomeFlip.vue'
import MHomeOverview from './MHomeOverview.vue'
import MHomeTile from './MHomeTile.vue'
import { useHomeEdit } from './edit'
import { openChoices, type HomeTileChoice } from './edit-plan'
import { homeUnit, useHomeState } from './state'
import { fillHomeText, useMHomeTexts, type MHomeTexts } from './texts'

const props = withDefaults(
  defineProps<{
    /** The controller. Default: the one provided by `provideHome`. */
    home?: Home
    /** The applications the icons, their names and the unit come from. Default: the ones `provideApps` gave, else the home's own
     *  (`home.apps`), which is what it should be: the home opens the tiles and makes the embeds on its own registry. */
    apps?: Apps<any>
    /** Icon names (Lucide, kebab-case) → components. Default: the resolver of `provideMLayoutIcons`. */
    icons?: (name: string) => Component | undefined
    /** The gap between tiles: any CSS length. Default: 1.5 units. */
    gap?: string
    /** The bar of dots at the bottom. */
    nav?: boolean
    /** Drags on the track change page: `true`, `false`, or the options of `attachPager` (where a drag may start). As MPages'. */
    pager?: boolean | PagerOptions
    /** `false`: only the current page and its neighbours are mounted. As MPages'. */
    keepMounted?: boolean
    /** Direction of the track. As MPages'. */
    axis?: 'x' | 'y'
    /** Duration of the glide from a page to the next, in ms (CSS: `--mpg-ms`). As MPages'. */
    ms?: number
    /** Attributes (and `class`) put on each tile's element, as MGridView's, with the page the tile is on. */
    tileAttrs?: (tile: HomeTile, page: HomePage) => Record<string, string | undefined>
    /** Replaces some of the texts of the bar, of the icons and of the overview (in the language chosen with `createMastok`, else the browser's; `provideMPagesTexts` / `provideMAppsTexts` / `provideMHomeTexts` work too). */
    texts?: { pages?: Partial<MPagesTexts>; apps?: Partial<MAppsTexts>; home?: Partial<MHomeTexts> }
    /** The name of a tile, read out by the card of an opened tile. Default: the tile's `ref`. */
    tileName?: (tile: HomeTile) => string
    /** The overview of the pages is open (`v-model:overview`). */
    overview?: boolean
    /** A button at the end of the bar of dots that opens the overview (needs `nav`). */
    overviewButton?: boolean
    /** The overview may change the document. Default: `apps.profile.edit` with applications, else true. */
    overviewEditable?: boolean
    /** The tiles of the current page are being edited (`v-model:editing`). */
    editing?: boolean
    /** A button at the end of the bar of dots that starts editing (needs `nav`). */
    editButton?: boolean
    /** What the editing bar offers to add. Default: the registered applications, as icons. */
    choices?: readonly HomeTileChoice[]
    /** A *Pages* button in the editing bar: it opens the overview, and closing the overview comes back to the editing. */
    editPages?: boolean
  }>(),
  { home: undefined, apps: undefined, icons: undefined, gap: undefined, nav: true, pager: true, keepMounted: true, axis: 'x', ms: undefined, tileAttrs: undefined, texts: undefined, tileName: undefined, overview: false, overviewButton: false, overviewEditable: undefined, editing: false, editButton: false, choices: undefined, editPages: false },
)

const emit = defineEmits<{ 'update:overview': [open: boolean]; 'update:editing': [on: boolean] }>()

const slots = defineSlots<{
  /** A tile of type `widget`. */
  widget(props: { tile: HomeTile; page: HomePage; active: boolean; cols: number; rows: number }): unknown
  /** Replaces the whole drawing of a tile (the icon of an `app` tile, the `widget` slot). */
  tile(props: { tile: HomeTile; page: HomePage; active: boolean; cols: number; rows: number }): unknown
  /** A page of another kind, and a page `app` that has no embed. */
  page(props: { page: HomePage; active: boolean }): unknown
  /** The backdrop of a grid page that has no embed. */
  backdrop(props: { page: HomePage; active: boolean }): unknown
  /** Replaces the page bar: the app draws and places its own (`MPagesNav` with `pages`, say). The default bar sits at the bottom centre, see `--mhm-nav-*`. */
  nav(props: { pages: Home['pages'] }): unknown
  /** Over the area of a grid page that shows no tile. */
  empty(props: { page: HomePage; active: boolean }): unknown
  /** The back of an opened tile (`home.openTile`). Given, an opened tile is drawn as a card that turns over; `close()` closes it, `active` is true once it has stopped turning. */
  back(props: { tile: HomeTile; page: HomePage; active: boolean; landscape: boolean; close: () => void }): unknown
  /** Replaces the front of that card (by default the tile drawn again, with `active` false). */
  front(props: { tile: HomeTile; page: HomePage; cols: number; rows: number }): unknown
  /** Replaces what a card of the overview shows. */
  card(props: { page: HomePage; index: number; current: boolean; active: boolean }): unknown
  /** Replaces what an entry of the editing bar's list shows (default: its icon and its name). */
  choice(props: { choice: HomeTileChoice }): unknown
}>()

const { home, apps, homeApps, landscape, limits, list, profile, tick, pageOf, tilesOf } = useHomeState(
  () => props.home,
  () => props.apps,
)
const root = ref<HTMLElement | null>(null)
const track = ref<InstanceType<typeof MPages> | null>(null)

// _ what a page is
const pageFor = (def: PageDef): HomePage => pageOf(def.id) ?? { ...def, kind: def.kind ?? '', tiles: [] }
const kindOf = (def: PageDef): 'grid' | 'app' | 'other' => {
  const kind = pageOf(def.id)?.kind
  return kind === 'grid' ? 'grid' : kind === 'app' ? 'app' : 'other'
}
/** `tileAttrs` for the grid of one page: one function per page, kept, so a grid is not drawn again for nothing. */
const attrFns = new Map<string, (tile: HomeTile) => Record<string, string | undefined>>()
const attrsFor = (id: string): ((tile: HomeTile) => Record<string, string | undefined>) | undefined => {
  if (!props.tileAttrs) return undefined
  let fn = attrFns.get(id)
  if (!fn) attrFns.set(id, (fn = (tile) => props.tileAttrs?.(tile, pageOf(id) ?? { id, kind: '', tiles: [] }) ?? {}))
  return fn
}

// _ the opened tile: its place on the page is hidden while its card is out
const lifted = ref<{ page: string; tile: string } | null>(null)
const liftFns = new Map<string, (tile: HomeTile) => Record<string, string | undefined>>()
/** The attributes of the tiles of one page: the app's own (`tileAttrs`), and the class of the tile whose card is out. */
const tileAttrsFor = (id: string): ((tile: HomeTile) => Record<string, string | undefined>) | undefined => {
  if (!slots.back) return attrsFor(id)
  let fn = liftFns.get(id)
  if (!fn) {
    liftFns.set(id, (fn = (tile) => {
      const own = attrsFor(id)?.(tile) ?? {}
      const out = lifted.value?.page === id && lifted.value.tile === tile.id
      return out ? { ...own, class: own.class ? `${own.class} mhm-tile--lifted` : 'mhm-tile--lifted' } : own
    }))
  }
  return fn
}
const quoted = (v: string): string => v.replace(/["\\]/g, '\\$&')
const tileEl = (page: string, tile: string): HTMLElement | null =>
  root.value?.querySelector<HTMLElement>(`.mhm__pages [data-mhm-page="${quoted(page)}"] [data-mhm-tile="${quoted(tile)}"]`) ?? null
type OpeningHome = Home & { openTile?: (page: string, tile: string) => boolean; closeTile?: () => boolean }
/** Opens the tile of the current page under this point (client px). `false`: no tile there, or the home refuses (see `home.openTile`). */
function openTileAt(x: number, y: number): boolean {
  if (editOn.value) return false
  const el = root.value
  const current = home.value.pages.current
  if (!el || current === null || typeof document === 'undefined' || typeof document.elementsFromPoint !== 'function') return false
  for (const hit of document.elementsFromPoint(x, y)) {
    const tile = hit.closest<HTMLElement>('[data-mhm-tile]')
    if (!tile || !el.contains(tile)) continue
    const page = tile.closest<HTMLElement>('[data-mhm-page]')
    if (page?.getAttribute('data-mhm-page') !== current || !page.closest('.mhm__pages')) continue
    return (home.value as OpeningHome).openTile?.(current, tile.getAttribute('data-mhm-tile') ?? '') ?? false
  }
  return false
}
const appOf = (id: string | undefined): AppDefinition<any, any> | null => (id ? list.value.find((d) => d.id === id) ?? null : null)
const iconOf = (tile: HomeTile): MAppIconApp => {
  const def = appOf(tile.ref)
  return def ? { id: def.id, name: def.name, icon: def.icon, color: def.color } : { id: tile.ref, name: tile.ref }
}

// _ the embeds (made by the home, read again at its `embeds` event)
const embedFor = (page: string, role: string): AppEmbed | null => {
  void tick.value
  return home.value.embedOf(page, role)
}
/** The definition of an embed's application, from the registry the home made it on. */
const embedApp = (id: string | undefined): AppDefinition<any, any> | null => {
  void tick.value
  return id ? homeApps.value?.get(id) ?? null : null
}
const keys = new WeakMap<AppEmbed, number>()
let keyCount = 0
/** A key that follows the embed's identity: an embed made again gets a new host. */
const keyOf = (embed: AppEmbed): number => {
  let k = keys.get(embed)
  if (k === undefined) keys.set(embed, (k = ++keyCount))
  return k
}
const backdropShown = (page: HomePage): boolean => !!page.backdrop && (!!embedFor(page.id, 'backdrop') || !!slots.backdrop)

// _ the view: the unit, the orientation
const size = ref({ w: 0, h: 0 })
const unit = computed<number | undefined>(() => (size.value.w > 0 && size.value.h > 0 ? homeUnit(size.value.w, size.value.h, profile.value.unit) : undefined))
const gapValue = computed(() => props.gap ?? 'calc(var(--mhm-u, 8px) * 1.5)')

function measure() {
  const el = root.value
  if (!el) return
  const w = el.clientWidth
  const h = el.clientHeight
  if (w <= 0 || h <= 0) return   // not laid out: nothing to tell
  size.value = { w, h }
  home.value.setLandscape(w >= h)
  apps.value?.resize()
}
let observer: ResizeObserver | undefined
onMounted(() => {
  measure()
  if (typeof ResizeObserver === 'undefined' || !root.value) return
  observer = new ResizeObserver(measure)
  observer.observe(root.value)
})
watch([home, apps], () => measure(), { flush: 'post' })
onBeforeUnmount(() => observer?.disconnect())

/** Gives up the drag of the track in progress, if any (MPages' `cancelDrag`): for a gesture of yours that takes the pointer over. */
const cancelDrag = (): void => track.value?.cancelDrag()

// _ the overview: the current page shrinks into its card, the card of the chosen page grows to the page
type Phase = 'closed' | 'opening' | 'open' | 'closing'
const ovTexts = useMHomeTexts(() => props.texts?.home)
const shown = ref(props.overview)
const phase = ref<Phase>(props.overview ? 'open' : 'closed')
const leaving = ref(false)
const goTarget = ref<string | null>(null)
const ovStill = ref(false)
const ovButton = ref<HTMLElement | null>(null)
let run: ZoomRun | null = null
let chosen: string | null = null
let flow = 0

const reducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const viewport = (): HTMLElement | null => ((track.value as unknown as { $el?: HTMLElement } | null)?.$el ?? null)
const cardView = (page: string | null): HTMLElement | null =>
  page ? root.value?.querySelector<HTMLElement>(`[data-mho-card="${page.replace(/["\\]/g, '\\$&')}"] .mho-card__view`) ?? null : null
const easeOf = () => parseEase(root.value ? getComputedStyle(root.value).getPropertyValue('--ease-in-out') : null)
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** The overview was opened from the editing bar (`editPages`): the editing starts again once it has closed. */
let backToEdit = false
function openOverview(): void {
  if (shown.value) return
  backToEdit = false
  stopEdit()
  ;(home.value as OpeningHome).closeTile?.()
  shown.value = true
  emit('update:overview', true)
}
function openPagesFromEdit(): void {
  if (shown.value) return
  openOverview()
  backToEdit = true
}
function closeOverview(): void {
  if (!shown.value) return
  shown.value = false
  emit('update:overview', false)
}
function onGo(e: { page: string }): void {
  chosen = e.page
  closeOverview()
}
watch(() => props.overview, (v) => { shown.value = v })

async function openFlow(): Promise<void> {
  if (phase.value === 'open' || phase.value === 'opening') return
  const mine = ++flow
  run?.cancel(true)
  run = null
  leaving.value = false
  goTarget.value = null
  ovStill.value = false
  phase.value = 'opening'
  await nextTick()
  await nextTick()
  if (mine !== flow) return
  const el = viewport()
  const page = home.value.pages.current
  const origin = cardView(page)
  if (!el || !root.value || !origin || reducedMotion() || !isVisibleRect(origin.getBoundingClientRect(), { width: window.innerWidth, height: window.innerHeight })) {
    phase.value = 'open'
    return
  }
  const zoom = startZoom({ el, stage: root.value, origin: () => cardView(page), radius: radiusOf(origin), direction: 'close', ease: easeOf(), ms: CLOSE_MS })
  run = zoom
  await zoom.done
  if (mine !== flow) return
  run = null
  phase.value = 'open'
}

async function closeFlow(): Promise<void> {
  if (phase.value === 'closed' || phase.value === 'closing') return
  const mine = ++flow
  const page = chosen ?? home.value.pages.current
  chosen = null
  run?.cancel(true)
  run = null
  if (page && page !== home.value.pages.current) {
    // The track is put on the chosen page at once (the page is under its card's zoom), never glides.
    ovStill.value = true
    home.value.pages.go(page)
    home.value.pages.touch()
  }
  goTarget.value = page
  leaving.value = true
  phase.value = 'closing'
  await nextTick()
  await nextTick()
  if (mine !== flow) return
  const el = viewport()
  const origin = cardView(page)
  if (el && root.value && origin && !reducedMotion() && isVisibleRect(origin.getBoundingClientRect(), { width: window.innerWidth, height: window.innerHeight })) {
    const zoom = startZoom({ el, stage: root.value, origin: () => cardView(page), radius: radiusOf(origin), direction: 'open', from: 0, ease: easeOf(), ms: OPEN_MS })
    run = zoom
    await zoom.done
    if (mine !== flow) return
    run = null
  } else {
    await wait(reducedMotion() ? 160 : 0)
    if (mine !== flow) return
  }
  phase.value = 'closed'
  leaving.value = false
  goTarget.value = null
  await nextTick()
  ovStill.value = false
  if (backToEdit) {
    backToEdit = false
    // Only a grid has tiles to edit: on another page the overview simply closes.
    if (pageOf(home.value.pages.current ?? '')?.kind === 'grid') startEdit()
  }
  if (props.overviewButton && typeof document !== 'undefined' && (!document.activeElement || document.activeElement === document.body)) ovButton.value?.focus({ preventScroll: true })
}
watch(shown, (v) => void (v ? openFlow() : closeFlow()), { flush: 'post' })
onBeforeUnmount(() => {
  flow++
  run?.cancel(true)
})

// _ editing the tiles of the current page
const editOn = ref(props.editing)
watch(() => props.editing, (v) => { editOn.value = v })
const edit = useHomeEdit({ home, root, on: () => editOn.value && phase.value === 'closed', limits, landscape, tilesOf, size })
const trayOpen = ref(false)
const full = ref(false)
let fullTimer: ReturnType<typeof setTimeout> | undefined
function startEdit(): void {
  if (editOn.value) return
  backToEdit = false
  ;(home.value as OpeningHome).closeTile?.()
  closeOverview()
  editOn.value = true
  emit('update:editing', true)
}
function stopEdit(): void {
  if (!editOn.value) return
  editOn.value = false
  trayOpen.value = false
  emit('update:editing', false)
}
const nameOfTile = (tile: HomeTile): string => props.tileName?.(tile) ?? appOf(tile.type === 'app' ? tile.ref : undefined)?.name ?? tile.ref
const editLabel = (part: 'move' | 'resize' | 'remove', tile: HomeTile): string =>
  fillHomeText(part === 'move' ? ovTexts.value.moveTile : part === 'resize' ? ovTexts.value.resizeTile : ovTexts.value.removeTile, nameOfTile(tile))
/** What can be added: the app's choices, else the registered applications. */
const allChoices = computed<readonly HomeTileChoice[]>(
  () => props.choices ?? list.value.map((d) => ({ type: 'app' as const, ref: d.id, name: d.name, ...(d.icon ? { icon: d.icon } : {}) })),
)
const open = computed<HomeTileChoice[]>(() => {
  const id = edit.page.value
  return id ? openChoices(allChoices.value, tilesOf(id), home.value.rules.uniqueRef === true) : []
})
const choiceKey = (c: HomeTileChoice): string => c.id ?? `${c.type}:${c.ref}`
/** A choice pulled out of the tray (6 px) is dragged into the grid; a plain press stays a tap, which adds it at the first free place. */
const DRAG_PX = 6
let pulled = false
let dropPull: (() => void) | null = null
function onChoiceDown(c: HomeTileChoice, down: PointerEvent): void {
  dropPull?.()
  pulled = false
  if (down.button !== 0 || down.isPrimary === false) return
  const move = (e: PointerEvent): void => {
    if (e.pointerId !== down.pointerId || Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < DRAG_PX) return
    dropPull?.()
    // The grid takes the gesture from the press it started with, then follows the pointer on the window by itself.
    pulled = edit.beginPlace(c, down)
  }
  const end = (e: PointerEvent): void => { if (e.pointerId === down.pointerId) dropPull?.() }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
  dropPull = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    dropPull = null
  }
}
onBeforeUnmount(() => dropPull?.())
function addChoice(c: HomeTileChoice): void {
  if (pulled) { pulled = false; return }
  clearTimeout(fullTimer)
  full.value = !edit.add(c)
  if (full.value) fullTimer = setTimeout(() => { full.value = false }, 2400)
}
onBeforeUnmount(() => clearTimeout(fullTimer))

defineExpose({ el: root, home, cancelDrag, openOverview, closeOverview, openTileAt, startEdit, stopEdit })
</script>

<style>
.mhm {
  --_u: var(--mhm-u, 8px);
  --_pad: var(--mhm-pad, calc(var(--_u) * 2));
  --mpg-target: max(44px, calc(var(--_u) * 4));
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  isolation: isolate;
  /* What the bar takes at the bottom: its buttons, its padding and border, and its distance from the edge. */
  --_navroom: var(--mhm-nav-room, calc(var(--mpg-target) + 14px + var(--_u) * 3));
}
/* Two classes: each of these is also the root of a component whose own one-class rule sets `position`, and the order of the
   two style sheets in a bundle must not decide which wins. */
.mhm .mhm__pages {
  position: absolute;
  inset: 0;
}
.mhm .mhm__nav {
  position: absolute;
  left: var(--mhm-nav-left, 50%);
  top: var(--mhm-nav-top, auto);
  bottom: var(--mhm-nav-bottom, calc(var(--_u) * 1.5));
  z-index: 3;
  transform: translateX(var(--mhm-nav-shift, -50%));
}
.mhm-page {
  position: absolute;
  inset: 0;
}
/* Behind the tiles, at 45 %, and no pointer. */
.mhm-backdrop {
  position: absolute;
  inset: 0;
  z-index: 0;
  opacity: var(--mhm-backdrop-opacity, 0.45);
  pointer-events: none;
  overflow: hidden;
  transition: opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mhm-fade-enter-from,
.mhm-fade-leave-to {
  opacity: 0;
}
.mhm-page__area {
  position: absolute;
  inset: 0;
  z-index: 1;
  box-sizing: border-box;
  padding: var(--_pad);
}
.mhm--nav .mhm-page__area {
  padding-bottom: max(var(--_pad), var(--_navroom));
}
/* What a page with no tile says: over the area, inside its margins. */
.mhm-page__empty {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  padding: inherit;
  display: grid;
  place-items: center;
  transition: opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mhm-embed {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.mhm-embed--backdrop {
  pointer-events: none;
}
/* An icon sets itself on its tile, which is its container: the picture takes most of it, the name under it follows the tile's
   height, and neither is ever larger than the unit allows (12 units, 1.2 units). The whole tile is the button. */
.mhm .mhm-icon {
  --ma-icon-size: min(72cqw, 68cqh, calc(var(--_u) * 12));
  --ma-icon-gap: clamp(3px, 4cqh, calc(var(--_u) * 0.6));
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  max-width: none;
  justify-content: center;
}
.mhm .mhm-icon .ma-icon__tile {
  min-width: 0;
  min-height: 0;
}
.mhm .mhm-icon .ma-icon__name {
  font-size: clamp(11px, 12cqh, calc(var(--_u) * 1.2));
}
/* A tile too short for the name under its icon: the icon alone (its name stays in `aria-label`). */
@container (max-height: 66px) {
  .mhm .mhm-icon {
    --ma-icon-size: min(84cqw, 84cqh, calc(var(--_u) * 12));
  }
  .mhm .mhm-icon .ma-icon__name {
    display: none;
  }
}
/* The overview: the track is out of the way (it is the thing that zooms), and nothing under the cards takes a pointer. */
.mhm--ov .mhm__pages {
  pointer-events: none;
}
.mhm--ov-hold .mhm__pages {
  visibility: hidden;
}
.mhm--ov-still .mpg__track,
.mhm--ov-still .mpg__page {
  transition: none !important;
}
.mhm__nav {
  transition: opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mhm--ov .mhm__nav {
  opacity: 0;
  pointer-events: none;
}
/* The button at the end of the bar: a round target like the bar's own. */
.mhm__ov-btn {
  position: relative;
  flex: none;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  min-width: var(--mpg-target, 44px);
  height: var(--mpg-target, 44px);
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
}
.mhm__ov-btn:focus-visible {
  outline: 2px solid var(--ring, currentColor);
  outline-offset: -2px;
}
.mhm--edit .mhm__nav {
  opacity: 0;
  pointer-events: none;
}
/* The editing bar: where the bar of dots is, and the list of what can be added opens above its buttons. */
.mhm .mhm__edit {
  --_target: max(44px, calc(var(--_u) * 4));
  position: absolute;
  left: 50%;
  bottom: var(--mhm-nav-bottom, calc(var(--_u) * 1.5));
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  box-sizing: border-box;
  max-width: calc(100% - var(--_pad) * 2);
  padding: 6px;
  border: 1px solid var(--glass-border, color-mix(in srgb, var(--foreground, CanvasText) 14%, transparent));
  border-radius: calc(var(--_target) / 2 + 7px);
  background: var(--glass-card, color-mix(in srgb, var(--card, Canvas) 78%, transparent));
  -webkit-backdrop-filter: var(--glass-filter, blur(18px));
  backdrop-filter: var(--glass-filter, blur(18px));
  box-shadow: var(--glass-shadow, 0 8px 24px color-mix(in srgb, CanvasText 20%, transparent));
  color: var(--foreground, inherit);
  transform: translateX(-50%);
  transition:
    opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    transform var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mhm-editbar-enter-from,
.mhm-editbar-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(calc(var(--_u) * 1.5));
}
.mhm__edit-row {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.mhm__edit-btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: var(--_target);
  min-width: var(--_target);
  box-sizing: border-box;
  margin: 0;
  padding: 0 calc(var(--_u) * 1.6);
  border: 0;
  border-radius: calc(var(--_target) / 2);
  corner-shape: round;
  background: var(--pill, color-mix(in srgb, var(--foreground, CanvasText) 7%, transparent));
  color: inherit;
  font: inherit;
  font-size: max(14px, calc(var(--_u) * 1.5));
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.mhm__edit-btn:disabled {
  opacity: 0.4;
  cursor: default;
}
.mhm__edit-btn--done {
  background: var(--primary, Highlight);
  color: var(--primary-foreground, HighlightText);
}
/* Three buttons do not fit a phone held upright: the one that opens the overview keeps its icon alone there. */
@media (max-width: 420px) {
  .mhm__edit-btn--pages {
    padding: 0;
  }
  .mhm__edit-btn--pages .mhm__edit-label {
    display: none;
  }
}
.mhm__edit-btn:focus-visible,
.mhm__choice:focus-visible {
  outline: 2px solid var(--ring, currentColor);
  outline-offset: 2px;
}
/* Said over the bar, takes no room: it fades in and out. */
.mhm__edit-note {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 14px);
  margin: 0;
  padding: 6px 12px;
  border-radius: 999px;
  corner-shape: round;
  background: var(--card, Canvas);
  box-shadow: 0 2px 10px color-mix(in srgb, CanvasText 20%, transparent);
  font-size: max(13px, calc(var(--_u) * 1.3));
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transform: translateX(-50%);
  transition: opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mhm__edit-note--on {
  opacity: 1;
}
/* The list: its room opens and closes, its content fades. */
.mhm__tray {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mhm__tray--open {
  grid-template-rows: 1fr;
  opacity: 1;
}
.mhm__tray-clip {
  min-height: 0;
  overflow: hidden;
}
.mhm__tray-list {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  width: min(calc(var(--_u) * 60), 80vw);
  max-width: 100%;
  min-height: var(--_target);
  max-height: 40vh;
  overflow-y: auto;
  padding: 2px 2px 8px;
}
.mhm__choice {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: var(--_target);
  box-sizing: border-box;
  margin: 0;
  padding: 0 calc(var(--_u) * 1.4);
  border: 1px solid var(--glass-border, color-mix(in srgb, var(--foreground, CanvasText) 14%, transparent));
  border-radius: calc(var(--_target) / 2);
  corner-shape: round;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: max(14px, calc(var(--_u) * 1.4));
  white-space: nowrap;
  cursor: grab;
  /* A finger pulls it out of the tray: the tray does not scroll from a choice. */
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition: opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
/* While a choice is dragged in, the bar steps aside so the page shows under it. */
.mhm .mhm__edit--aside {
  opacity: 0.25;
  pointer-events: none;
}
.mhm__ghost {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  padding: 0 8px;
  box-sizing: border-box;
  font-size: max(14px, calc(var(--_u) * 1.4));
  white-space: nowrap;
}
.mhm-choice-enter-from,
.mhm-choice-leave-to {
  opacity: 0;
}
.mhm-choice-leave-active {
  position: absolute;
  pointer-events: none;
}
.mhm__tray-note {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  margin: 0;
  color: var(--muted-foreground, inherit);
  font-size: max(13px, calc(var(--_u) * 1.3));
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--mhm-ms, 300ms) var(--mhm-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1)));
}
.mhm__tray-note--on {
  opacity: 1;
}
@media (prefers-reduced-motion: reduce) {
  .mhm-backdrop,
  .mhm-page__empty,
  .mhm__nav,
  .mhm .mhm__edit,
  .mhm__tray,
  .mhm__choice,
  .mhm__tray-note,
  .mhm__edit-note {
    transition: none;
  }
  .mhm-editbar-enter-from,
  .mhm-editbar-leave-to {
    transform: translateX(-50%);
  }
}
</style>
