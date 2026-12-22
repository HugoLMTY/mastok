<!--
  MHomeMini — one page of the home drawn at the size of the whole view and scaled down into a card of MHomeOverview. It is drawn the
  way MHome draws a page (the same classes, the same grid, the same tiles and slots), with three differences:
  - **Nothing in it is live to the pointer or the keyboard**: the card holding it is `inert`.
  - **It never attaches an embed.** An embed has one element, and attaching another one remounts the application, so the card never
    takes the real one: an application drawn by a `mount` or by a `component` (a `vueApp`) is shown as its thumbnail (`run.thumbnail`),
    else its glyph and name; an application drawn by the slots `page` / `backdrop` has them drawn again, with `active` as given.
  - `active` is whether this card is the live one (the current page's, or the one the pointer aims at): the slots get it as `active`.
  The box is `width` × `height` px (the view's), put at `scale` (`transform`, never `zoom`) from its top left corner. Internal.
-->
<template>
  <div
    class="mhm mho-mini"
    :class="{ 'mhm--nav': nav }"
    :style="{ width: `${width}px`, height: `${height}px`, transform: `scale(${scale})` }"
    v-bind="{ 'data-mho-mini': page.id }"
  >
    <div v-if="kind === 'grid'" class="mhm-page mhm-page--grid">
      <div v-if="page.backdrop && backdropShown" class="mhm-backdrop" aria-hidden="true">
        <div v-if="held(backdropApp)" class="mho-hold mho-hold--backdrop" :style="holdStyle(backdropApp)" />
        <slot v-else name="backdrop" :page="page" :active="active" />
      </div>
      <div class="mhm-page__area">
        <MGridView :tiles="tiles" :limits="limits" :gap="gapValue" :tile-attrs="attrs">
          <template #tile="{ tile }">
            <MHomeTile :tile="tile" :page="page" :app="iconOf(tile)" :active="active" :icons="icons" :texts="texts?.apps">
              <template v-if="$slots.tile" #tile="p"><slot name="tile" v-bind="p" /></template>
              <template v-if="$slots.widget" #widget="p"><slot name="widget" v-bind="p" /></template>
            </MHomeTile>
          </template>
        </MGridView>
      </div>
    </div>
    <div v-else-if="kind === 'app'" class="mhm-page mhm-page--app">
      <div v-if="held(pageApp)" class="mho-hold" :style="holdStyle(pageApp)">
        <img v-if="thumbnail" class="mho-hold__img" :src="thumbnail" alt="" draggable="false" />
        <template v-else>
          <span class="mho-hold__tile"><MAppGlyph :app="{ id: pageApp!.id, name: pageApp!.name, icon: pageApp!.icon }" :icons="icons" /></span>
          <span class="mho-hold__name">{{ pageApp!.name }}</span>
        </template>
      </div>
      <slot v-else name="page" :page="page" :active="active" />
    </div>
    <div v-else class="mhm-page mhm-page--other">
      <slot name="page" :page="page" :active="active" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue'
import type { AppDefinition, Apps } from 'gesture-os/apps'
import type { Home, HomePage, HomeTile } from 'gesture-os/home'
import MAppGlyph from '../apps/MAppGlyph.vue'
import type { MAppIconApp } from '../apps/MAppIcon.vue'
import type { MAppsTexts } from '../apps/texts'
import type { VueAppDefinition } from '../apps/vue-app'
import MGridView from './MGridView.vue'
import MHomeTile from './MHomeTile.vue'
import { useHomeState } from './state'

const props = withDefaults(
  defineProps<{
    home?: Home
    apps?: Apps<any>
    page: HomePage
    icons?: (name: string) => Component | undefined
    texts?: { apps?: Partial<MAppsTexts> }
    gap?: string
    nav?: boolean
    active?: boolean
    width: number
    height: number
    scale: number
    /** The id of a tile of this page that is being carried off: it is drawn faded. */
    carried?: string | null
    tileAttrs?: (tile: HomeTile, page: HomePage) => Record<string, string | undefined>
  }>(),
  { home: undefined, apps: undefined, icons: undefined, texts: undefined, gap: undefined, nav: true, active: false, carried: null, tileAttrs: undefined },
)

defineSlots<{
  widget(props: { tile: HomeTile; page: HomePage; active: boolean; cols: number; rows: number }): unknown
  tile(props: { tile: HomeTile; page: HomePage; active: boolean; cols: number; rows: number }): unknown
  page(props: { page: HomePage; active: boolean }): unknown
  backdrop(props: { page: HomePage; active: boolean }): unknown
}>()

const { home, homeApps, limits, list, tick, tilesOf } = useHomeState(
  () => props.home,
  () => props.apps,
)
const kind = computed<'grid' | 'app' | 'other'>(() => (props.page.kind === 'grid' ? 'grid' : props.page.kind === 'app' ? 'app' : 'other'))
const tiles = computed(() => tilesOf(props.page.id))
const gapValue = computed(() => props.gap ?? 'calc(var(--mhm-u, 8px) * 1.5)')
const attrs = (tile: HomeTile): Record<string, string | undefined> => {
  const own = props.tileAttrs?.(tile, props.page) ?? {}
  return props.carried === tile.id ? { ...own, class: `${own.class ?? ''} mho-tile--carried`.trim() } : own
}

const defOf = (id: string | undefined): AppDefinition<any, any> | null => (id ? list.value.find((d) => d.id === id) ?? null : null)
const iconOf = (tile: HomeTile): MAppIconApp => {
  const def = defOf(tile.ref)
  return def ? { id: def.id, name: def.name, icon: def.icon, color: def.color } : { id: tile.ref, name: tile.ref }
}

// _ the embeds, never attached here: the home's own are read, only to know what draws them
const embedOf = (role: string) => {
  void tick.value
  return home.value.embedOf(props.page.id, role)
}
const embedApp = (id: string | undefined): AppDefinition<any, any> | null => {
  void tick.value
  return id ? homeApps.value?.get(id) ?? null : null
}
const pageApp = computed(() => (embedOf('page') ? embedApp(props.page.app) : null))
const backdropApp = computed(() => (embedOf('backdrop') ? embedApp(props.page.backdrop) : null))
/** An application the card cannot draw a second time: it has its own `mount`, or is a Vue component that may bind its run. */
const held = (app: AppDefinition<any, any> | null): boolean => !!app && (typeof app.mount === 'function' || !!(app as VueAppDefinition).component)
const backdropShown = computed(() => (embedOf('backdrop') ? true : !!props.page.backdrop))
const thumbnail = computed(() => {
  void tick.value
  const embed = home.value.embedOf(props.page.id, 'page')
  return embed ? homeApps.value?.embeds().find((r) => r.run === embed.run)?.thumbnail ?? null : null
})
const holdStyle = (app: AppDefinition<any, any> | null) => (app?.color ? { '--mho-hold': app.color } : undefined)
</script>

<style>
.mhm.mho-mini {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: 0 0;
  overflow: hidden;
  pointer-events: none;
}
/* A card is a small picture: a blur behind a tile is invisible there, and a dozen of them redrawn at every frame of a zoom is not free. */
.mhm.mho-mini * {
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
}
.mho-tile--carried {
  opacity: 0.3;
}
/* An application the card does not draw: its colour as a ground, its glyph and name, or its thumbnail. */
.mho-hold {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: calc(var(--_u) * 1.5);
  overflow: hidden;
  background: color-mix(in srgb, var(--mho-hold, var(--primary, currentColor)) 22%, var(--card, transparent));
  color: var(--foreground, inherit);
}
.mho-hold--backdrop {
  background: color-mix(in srgb, var(--mho-hold, var(--primary, currentColor)) 40%, transparent);
}
.mho-hold__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.mho-hold__tile {
  display: grid;
  place-items: center;
  width: calc(var(--_u) * 8);
  height: calc(var(--_u) * 8);
  border-radius: calc(var(--_u) * 2);
  corner-shape: squircle;
  background: var(--mho-hold, var(--primary, currentColor));
  color: var(--primary-foreground, Canvas);
  --ma-glyph-size: calc(var(--_u) * 4);
}
.mho-hold__tile .ma-glyph__icon {
  width: calc(var(--_u) * 4);
  height: calc(var(--_u) * 4);
}
.mho-hold__tile .ma-glyph {
  font-size: calc(var(--_u) * 3);
}
.mho-hold__name {
  font-size: calc(var(--_u) * 1.8);
  font-weight: 600;
}
</style>
