<!--
  MLayout — the overlay that draws every zone of a layout described in JSON (gesture-os/layout): `dock`, `rail`,
  `strip`, `panels` (floating windows), `launcher` and `sheet`. Mastok only draws: what to show, the triggers, the
  navigation and the keep-out zones are gesture-os's (`layout.view()`, `layout.emit()`, `layout.keepOut()`).

  A dock, rail, strip or launcher with `"place": "page"` (or `"view"`) in the layout may leave its window: with
  `createLayout(host, spec, { place: ctx.place })` (`ctx.place` of gesture-os/apps, inside a window of `MSpacePage`) a small handle
  (`MLayoutGrip`) at the start of the zone takes it out with the pointer, and while it is out the zone is drawn in the element the page
  gives it (`MLayoutPlace`: a `<Teleport>`, so the zone is never unmounted nor made again), with the same glass and tiles, at the size of
  its content. Zones without `place` are drawn exactly as before; the thresholds, the grabs and the page are gesture-os's.

  Put it in a positioned parent that bounds the view (it fills it: `position: absolute; inset: 0`, clicks go through
  except on the zones). The layout is the app's: `createLayout(host, spec, { state, panels })`, then
  `provideLayout(layout)` in an ancestor (or the `layout` prop).

  A `menubar` zone is drawn by `MMenuBar`, flush against the top (or bottom) edge of the host, before the docks of that side
  (`:menubar="false"`: MLayout draws none, the app places `MMenuBar` itself).

  Props    layout · icons · texts · inset · railTop · launcherBottom · launcherActive · panelDefaults · panelProps
           menubar (true) · density (`'compact'`, for this layout and its windows)
  Arranging `arrange` (true, or `{ sources, place, arranged }`): tiles, menu rows and menu bar titles can be dragged into the
           zones that `accepts`; a tile dragged out of such a zone is removed. Separators and spacers are dragged too. Emits `arranged(move)`: `{ item, from, to, index }`, or
           `{ mark, at, from, to, index }` for a separator or a spacer.
  Emits    insets ({ top, right, bottom, left }: how far the docks, rails, strips and sheets cover the view, live)
  Slots    strip-<zoneId> | strip ({ zone, owner }) · panel-<panelId> | panel ({ id, item }) · icon ({ item, active, size })
           sheet-header-<panelId> ({ id, item, close, titleId, detent, setDetent }): the header row of that panel's sheet, in
           place of its icon, title and close button (put `:id="titleId"` on its title: the dialog is named by it)
  Expose   { layout }
  CSS      --ml-inset-top|right|bottom|left (default: the safe areas) · --ml-edge (8px) · --ml-rail-top · --ml-rail-edge
           --ml-launcher-bottom · --ml-launcher-lift · --ml-dock-h · --ml-launcher-width · --ml-dock-max · --ml-strip-max · --ml-sheet-max · --ml-lane-gap
           sizes: --ml-rail-w (56px) · --ml-rail-h (52px) · --ml-rail-h-compact · --ml-rail-gap (8px) · --ml-rail-group-h (43px) · --ml-rail-group-w (--ml-rail-w) · --ml-rail-sep (6px)
                  --ml-dock-tile-h (52px) · --ml-dock-pad (4px) · --ml-dock-gap (2px) · --ml-dock-sep-h (28px) · --ml-dock-sep-gap (3px)
           --ml-break (22px, a spacer) · --ml-cap-radius · --ml-line-inset (8px); class ml-break-grow on an ancestor
           --mmb-h (44px, the menu bar: the rail and the launcher stay clear of it)
           set by MLayout: --ml-covered-top|right|bottom|left (the same as the `insets` event, in px)
           --glass-filter / --glass-shadow (the same as MFloat)

  ```vue
  <MLayout :icons="(name) => lucide[pascalCase(name)]">
    <template #strip-strip="{ owner }"><ViewSettings :tool="owner" /></template>
    <template #panel-layers><LayerList /></template>
  </MLayout>
  ```
-->
<template>
  <div class="ml" :class="{ 'ml--narrow': view.narrow, 'ml--navigating': view.navigating, 'ml--dock-bottom': dockBelow, 'ml--menubar-top': barOn(true), 'ml--menubar-bottom': barOn(false) }" :style="rootStyle" v-bind="rootAttrs">
    <!-- The bottom lane stacks, from the edge: the dock, the strips, the sheet. The top lane, from the top edge. -->
    <div v-for="lane in lanes" :key="lane.side" class="ml-lane" :class="`ml-lane--${lane.side}`">
      <template v-for="z in lane.zones" :key="z.id">
        <!-- A zone with a `place` is drawn through its wrapper (it may leave its window); the others are drawn as they always were. -->
        <MLayoutPlace v-if="z.place !== null" :zone="z">
          <MLayoutZone :zone="z" :icons="resolver" :owner-label="z.owner ? (labels.get(z.owner) ?? null) : null" />
        </MLayoutPlace>
        <MLayoutZone v-else :zone="z" :icons="resolver" :owner-label="z.owner ? (labels.get(z.owner) ?? null) : null" />
      </template>
    </div>

    <template v-for="z in sideZones" :key="z.id">
      <MLayoutPlace v-if="z.place !== null" :zone="z"><MLayoutZone :zone="z" :icons="resolver" /></MLayoutPlace>
      <MLayoutZone v-else :zone="z" :icons="resolver" />
    </template>

    <MLayoutPanels v-for="z in panelZones" :key="z.id" :zone="z" :icons="resolver" />
  </div>
</template>

<script setup lang="ts">
import { computed, effectScope, inject, onScopeDispose, provide, shallowRef, useSlots, watch, type CSSProperties } from 'vue'
import type { Insets, LayoutCore, LayoutView, ZoneView } from 'gesture-os/layout'
import { layoutKey } from 'gesture-os/layout/vue'
import { arrangeOf, useLayoutArrange, type LayoutArrangeOptions, type LayoutMove } from './arrange'
import MLayoutPanels from './MLayoutPanels.vue'
import MLayoutPlace from './MLayoutPlace.vue'
import MLayoutZone from './MLayoutZone.vue'
import { provideMLayoutIcons, useMLayoutIcons, type MLayoutIconResolver } from './icons'
import { densityAttr, provideMastokDensity, useMastokDensity, type MastokDensity } from '../density'
import { layoutSlotsKey, itemsOfEntries, launcherActiveKey, panelOptionsKey, type LauncherActiveLook } from './shared'
import { provideMLayoutTexts, type MLayoutTexts } from './texts'

type Length = number | string
/** What the `#sheet-header-<panelId>` slot receives. */
export interface SheetHeaderSlotProps {
  id: string
  item: import('gesture-os/layout').ItemView | null
  /** Closes the panel, as the sheet's own X does. */
  close: () => void
  /** Put it as `:id` on the title element: the sheet's `aria-labelledby`. */
  titleId: string
  /** The index of the stop the sheet is at, and a way to move it. */
  detent: number
  setDetent: (index: number) => void
}
const emit = defineEmits<{ insets: [insets: Insets]; arranged: [move: LayoutMove] }>()
const props = withDefaults(defineProps<{
  /** Draw the `menubar` zones (default). `false`: the app places `MMenuBar` itself. */
  menubar?: boolean
  /** `compact`: the tighter measures of a mouse-driven application. Wins over the app's `createMastok({ density })`. */
  density?: MastokDensity
  /** The layout (`createLayout`). Default: the one the app provided with `provideLayout`. */
  layout?: LayoutCore
  /** Icon names → components (over `provideMLayoutIcons`). */
  icons?: MLayoutIconResolver
  texts?: Partial<MLayoutTexts>
  /** How far the zones stay from the edges of the host, on top of the 8 px margin (default: the safe areas). */
  inset?: Partial<Record<'top' | 'right' | 'bottom' | 'left', Length>>
  /** Where the rail starts (under the app's own top bar), and the launcher's distance from the bottom. */
  railTop?: Length
  launcherBottom?: Length
  /** The item of a launcher whose window is shown: `fill` (default, a solid fill of its colour) or `glass` (glass and a dot of its colour). */
  launcherActive?: LauncherActiveLook
  /** `MFloat` props for every window, and per panel id (`width`, `size`, `fit`, `scrollable`…). */
  panelDefaults?: Record<string, unknown>
  panelProps?: Record<string, Record<string, unknown>>
  /** Lets the user arrange the layout (drag items into the zones that `accepts`). Off by default. */
  arrange?: boolean | LayoutArrangeOptions
}>(), { arrange: false,  menubar: true, density: undefined, layout: undefined, icons: undefined, texts: undefined, inset: undefined, railTop: undefined, launcherBottom: undefined, launcherActive: undefined, panelDefaults: undefined, panelProps: undefined })

defineSlots<{
  [name: `strip-${string}`]: (props: { zone: ZoneView; owner: string | null }) => unknown
  strip?: (props: { zone: ZoneView; owner: string | null }) => unknown
  [name: `panel-${string}`]: (props: { id: string; item: import('gesture-os/layout').ItemView }) => unknown
  panel?: (props: { id: string; item: import('gesture-os/layout').ItemView }) => unknown
  [name: `sheet-header-${string}`]: (props: SheetHeaderSlotProps) => unknown
  icon?: (props: { item: import('gesture-os/layout').ItemView; active: boolean; size: number }) => unknown
}>()

const layout: LayoutCore = props.layout ?? (inject(layoutKey, null) as LayoutCore)
if (!layout) throw new Error('mastok/layout: give MLayout a layout (prop) or call provideLayout() in an ancestor')
// Arranging, found by the layout itself (MContextMenu and MMenuBar sit beside this component).
watch(() => !!props.arrange, (on, _, onCleanup) => {
  if (!on) return
  const scope = effectScope()
  scope.run(() => useLayoutArrange(layout, () => (typeof props.arrange === 'object' ? props.arrange : {})))
  onCleanup(() => scope.stop())
}, { immediate: true })
// `@arranged` also tells of the moves of an arranging the app turned on itself (`useLayoutArrange`).
watch(() => arrangeOf(layout), (arrange, _, onCleanup) => { if (arrange) onCleanup(arrange.on((move) => emit('arranged', move))) }, { immediate: true, flush: 'sync' })

// `inject` never reads the component's own provide: the children (items, zones) get the layout from here.
provide(layoutKey, layout)

const view = shallowRef<LayoutView>(layout.view())
onScopeDispose(layout.subscribe((v) => { view.value = v }))

// What the zones cover of the view, live (it follows a sheet that opens, closes or is dragged).
const covered = shallowRef<Insets>(layout.insets())
onScopeDispose(layout.subscribeInsets((i) => { covered.value = i; emit('insets', i) }))

provide(layoutSlotsKey, useSlots())
provide(launcherActiveKey, () => props.launcherActive ?? 'fill')
provide(panelOptionsKey, () => ({ defaults: props.panelDefaults, byId: props.panelProps }))
provideMLayoutTexts(() => props.texts ?? {})
const density = useMastokDensity(() => props.density)
provideMastokDensity(() => props.density)
const upstreamIcons = useMLayoutIcons()
const resolver = computed(() => props.icons ?? upstreamIcons.value)
provideMLayoutIcons(resolver)

const RANK: Partial<Record<ZoneView['kind'], number>> = { menubar: -1, dock: 0, strip: 1, sheet: 2 }
const inLane = (z: ZoneView) => z.kind === 'dock' || z.kind === 'strip' || z.kind === 'sheet' || (props.menubar && z.kind === 'menubar')
/** Docks and strips go along the top or the bottom (a `left` / `right` side is read as the bottom); the rail and the
 *  launcher along the left or the right (`top` / `bottom` read as the right). */
const lanes = computed(() => {
  const zones = view.value.zones.filter(inLane)
  const of = (top: boolean) =>
    zones.filter((z) => (z.side === 'top') === top).sort((a, b) => (RANK[a.kind] ?? 0) - (RANK[b.kind] ?? 0))
  return [
    { side: 'bottom' as const, zones: of(false) },
    { side: 'top' as const, zones: of(true) },
  ]
})
const barOn = (top: boolean): boolean => props.menubar && view.value.zones.some((z) => z.kind === 'menubar' && z.visible && (z.side !== 'bottom') === top)
const dockBelow = computed(() => view.value.zones.some((z) => z.kind === 'dock' && z.visible && z.side !== 'top'))
const sideZones = computed(() => view.value.zones.filter((z) => z.kind === 'rail' || z.kind === 'launcher'))
const panelZones = computed(() => view.value.zones.filter((z) => z.kind === 'panels'))
const labels = computed(() => {
  const map = new Map<string, string>()
  for (const z of view.value.zones) for (const i of itemsOfEntries(z.entries)) map.set(i.id, i.label)
  return map
})

const px = (v: Length) => (typeof v === 'number' ? `${v}px` : v)
const rootStyle = computed(() => {
  const s: Record<string, string> = {}
  for (const side of ['top', 'right', 'bottom', 'left'] as const) {
    const v = props.inset?.[side]
    if (v !== undefined) s[`--ml-inset-${side}`] = px(v)
  }
  if (props.railTop !== undefined) s['--ml-rail-top'] = px(props.railTop)
  if (props.launcherBottom !== undefined) s['--ml-launcher-bottom'] = px(props.launcherBottom)
  for (const side of ['top', 'right', 'bottom', 'left'] as const) s[`--ml-covered-${side}`] = `${covered.value[side]}px`
  return s as CSSProperties
})

const rootAttrs = computed(() => ({ 'data-ml-root': '', 'data-m-density': densityAttr(density.value) }))

defineExpose({ layout })
</script>

<style>
.ml {
  --ml-inset-top: env(safe-area-inset-top, 0px);
  --ml-inset-right: env(safe-area-inset-right, 0px);
  --ml-inset-bottom: env(safe-area-inset-bottom, 0px);
  --ml-inset-left: env(safe-area-inset-left, 0px);
  --ml-edge: 8px;
  --ml-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  position: absolute;
  inset: 0;
  z-index: 4;
  container-type: size;
  container-name: ml;
  /* The app's view stays reachable: only the zones catch the pointer. */
  pointer-events: none;
  color: var(--foreground);
  font-family: inherit;
}

/* Under a bottom dock's width plus both launchers, a launcher rises above the dock instead of hiding behind it. */
@container ml (max-width: 900px) {
  .ml--dock-bottom .ml-launcher {
    --ml-launcher-lift: calc(var(--ml-dock-h, calc(var(--ml-dock-tile-h, 52px) + 2 * var(--ml-dock-pad, 4px))) + var(--ml-lane-gap, 8px));
  }
}

@media (pointer: fine) {
  @container ml (max-width: 900px) {
    [data-m-density='compact'].ml--dock-bottom .ml-launcher {
      --ml-launcher-lift: calc(var(--ml-dock-h, calc(var(--ml-dock-tile-h, 40px) + 2 * var(--ml-dock-pad, 4px))) + var(--ml-lane-gap, 8px));
    }
  }
}

/* One glass, the same as MFloat: the ground, the 14 % edge, the blur and the shadow of the theme. */
.ml-glass,
.ml-item--glass {
  pointer-events: auto;
  border: 1px solid color-mix(in srgb, var(--foreground) 14%, transparent);
  background: color-mix(in srgb, var(--card) 58%, transparent);
  box-shadow: var(--glass-shadow, 0 12px 32px rgb(0 0 0 / 0.38), inset 0 1px 0 rgb(255 255 255 / 0.07));
  -webkit-backdrop-filter: var(--glass-filter, blur(18px) saturate(160%) brightness(0.72));
  backdrop-filter: var(--glass-filter, blur(18px) saturate(160%) brightness(0.72));
}
.ml-item--glass.is-solid {
  border-color: transparent;
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .ml-glass,
  .ml-item--glass {
    background: var(--card);
  }
}

.ml-lane {
  position: absolute;
  left: calc(var(--ml-inset-left) + var(--ml-edge));
  right: calc(var(--ml-inset-right) + var(--ml-edge));
  z-index: 5;
  display: flex;
  align-items: center;
  gap: var(--ml-lane-gap, 8px);
  pointer-events: none;
}
.ml-lane--bottom {
  bottom: calc(var(--ml-inset-bottom) + var(--ml-edge));
  flex-direction: column-reverse;
}
.ml-lane--top {
  top: calc(var(--ml-inset-top) + var(--ml-edge));
  flex-direction: column;
}

/* The menu bar: in its lane, but flush with the edges (a bar, not a floating block). The next zone keeps the lane's gap. */
.ml-lane > .mmb-wrap {
  align-self: stretch;
  width: auto;
  max-width: none;
  margin-left: calc(var(--ml-edge) * -1);
  margin-right: calc(var(--ml-edge) * -1);
}
.ml-lane--top > .mmb-wrap.is-open {
  margin-top: calc(var(--ml-edge) * -1);
}
.ml-lane--bottom > .mmb-wrap.is-open {
  margin-bottom: calc(var(--ml-edge) * -1);
}
/* The rail and the launcher stay clear of the bar (an app's `railTop` / `launcherBottom` still wins). */
.ml--menubar-top .ml-rail {
  top: var(--ml-rail-top, calc(var(--ml-inset-top, 0px) + var(--ml-edge, 8px) + var(--mmb-h, var(--_mmb-h, 44px))));
}
.ml--menubar-bottom .ml-launcher {
  bottom: var(--ml-launcher-bottom, calc(var(--ml-inset-bottom, 0px) + var(--ml-edge, 8px) + var(--ml-launcher-lift, 0px) + var(--mmb-h, var(--_mmb-h, 44px))));
}
</style>
