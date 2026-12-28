<!--
  MLayoutLauncher — a collapsible stack: one labelled button per item (lit while its window is shown), then the
  compact items as one row of small icon buttons (an armed one takes the row and says « Confirmer ? »), and a toggle that
  folds everything but itself. Collapsed, the toggle shows how many items are active and whether one has a changed
  setting. The state is the layout's (`zone.collapsed`, `layout.toggleCollapsed`). It sits at the bottom of its side.
-->
<template>
  <div
    ref="el"
    class="ml-launcher"
    :class="[`ml-launcher--${side}`, { 'is-collapsed': collapsed, 'is-hidden': !shown, 'is-focused': zone.focused, 'is-mla-taking': arrange.taking.value, 'is-mla-settling': arrange.settling.value }]"
    :inert="!shown"
    role="group"
    :aria-label="zone.label ?? undefined"
    v-bind="{ ...zoneAttrs, ...arrange.attrs.value }"
  >
    <div class="ml-launcher__fold" :class="{ 'is-open': !collapsed }" :inert="collapsed">
      <div class="ml-launcher__stack">
        <MLayoutGrip v-if="placeable" axis="y" tile />
        <TransitionGroup v-if="arrange.on.value" tag="div" name="mla" move-class="mla-launcher-move" class="ml-launcher__cells">
          <template v-for="block in blocks" :key="block.key">
            <i v-if="block.type === 'place'" class="mla-place mla-place--launcher" :class="[{ 'is-over': block.over }, block.mark ? `mla-place--mark-${block.mark}` : '']" aria-hidden="true" />
            <div v-else-if="block.type === 'mark'" :class="block.entry.type === 'spacer' ? 'ml-launcher__break' : 'ml-launcher__gap'">
              <MLayoutMarkHandle :zone="zone.id" :entry="block.entry" />
            </div>
            <div v-else-if="block.type === 'row'" class="ml-launcher__row" role="group">
              <MLayoutItem v-for="item in block.items" :key="item.id" :item="item" :zone="zone.id" variant="launcher" :icons="icons" />
            </div>
            <MLayoutItem v-else :item="block.item" :zone="zone.id" variant="launcher" :icons="icons" />
          </template>
        </TransitionGroup>
        <Transition v-else name="ml-swap" mode="out-in">
          <div v-if="rows.length > 0" :key="signature" class="ml-launcher__cells">
            <template v-for="block in blocks" :key="block.key">
              <i v-if="block.type === 'mark'" :class="block.entry.type === 'spacer' ? 'ml-launcher__break' : 'ml-launcher__gap'" aria-hidden="true" />
              <div v-else-if="block.type === 'row'" class="ml-launcher__row" role="group">
                <MLayoutItem v-for="item in block.items" :key="item.id" :item="item" :zone="zone.id" variant="launcher" :icons="icons" />
              </div>
              <MLayoutItem v-else-if="block.type === 'item'" :item="block.item" :zone="zone.id" variant="launcher" :icons="icons" />
            </template>
          </div>
        </Transition>
      </div>
    </div>

    <div v-if="zone.collapsible" class="ml-launcher__toggle-wrap">
      <button
        type="button"
        class="ml-launcher__toggle ml-glass"
        :class="{ 'is-focused': zone.toggleFocused }"
        :aria-expanded="!collapsed"
        :aria-label="toggleLabel"
        :aria-describedby="collapsed && zone.modified ? modifiedId : undefined"
        :title="collapsed ? t.expand : t.collapse"
        v-bind="toggleAttrs"
        @click="layout.toggleCollapsed(zone.id)"
      >
        <MFloatIcon :name="collapsed ? 'chevron-up' : 'chevron-down'" :size="18" />
      </button>
      <span v-if="collapsed && activeCount > 0" class="ml-launcher__count" aria-hidden="true">{{ activeCount }}</span>
      <b v-if="collapsed && zone.badge !== null" class="ml-launcher__badge" aria-hidden="true">{{ zone.badge }}</b>
      <span v-if="collapsed && zone.modified" class="ml-launcher__modified" aria-hidden="true" :title="t.modified" />
      <span :id="modifiedId" hidden>{{ t.modified }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, ref, useId } from 'vue'
import type { ItemView, LayoutMark, ZoneView } from 'gesture-os/layout'
import { layoutKey, useLayoutZone } from 'gesture-os/layout/vue'
import { MFloatIcon } from '../icons'
import MLayoutGrip from './MLayoutGrip.vue'
import MLayoutItem from './MLayoutItem.vue'
import MLayoutMarkHandle from './MLayoutMarkHandle.vue'
import type { MLayoutIconResolver } from './icons'
import { useZoneArrange } from './useZoneArrange'
import { fillLayoutText, useMLayoutTexts } from './texts'
import { entriesSignature, itemsOfEntries, useRetainedEntries, zonePlaceKey } from './shared'
import './capsules.css'

type Block = { type: 'item'; key: string; item: ItemView } | { type: 'row'; key: string; items: ItemView[] } | { type: 'mark'; key: string; entry: { type: 'separator' | 'spacer'; at?: number } } | { type: 'place'; key: string; over: boolean; mark?: LayoutMark }

const props = defineProps<{ zone: ZoneView; icons?: MLayoutIconResolver }>()
const zoneAttrs = computed(() => ({ 'data-ml-zone': props.zone.id }))
const layout = inject(layoutKey)!
const t = useMLayoutTexts()
/** The zone may leave its window (`place` key): a handle tile heads the stack. */
const placeable = inject(zonePlaceKey, null) !== null
const el = ref<HTMLElement | null>(null)
useLayoutZone(() => props.zone.id, el)

const modifiedId = `ml-launcher-modified-${useId()}`
const toggleAttrs = computed(() => ({ 'data-ml-toggle': props.zone.id }))
const side = computed(() => (props.zone.side === 'right' ? 'right' : 'left'))
const collapsed = computed(() => props.zone.collapsible && props.zone.collapsed)
/** The cells stay drawn while the launcher fades out, and are there when it comes back. */
const rows = useRetainedEntries(() => props.zone.entries)
const signature = computed(() => entriesSignature(rows.value))
const arrange = useZoneArrange(layout, () => props.zone)
const shown = computed(() => props.zone.visible || arrange.taking.value)

/** The labelled items one under the other; the compact ones, and the items of a group, in one row. */
const blocks = computed<Block[]>(() => {
  const out: Block[] = []
  let row: ItemView[] | null = null
  const flush = () => {
    const first = row?.[0]
    if (row && first) out.push({ type: 'row', key: `row-${first.id}`, items: row })
    row = null
  }
  const slots = arrange.rows(arrange.on.value ? props.zone.entries : rows.value)
  slots.forEach((slot, i) => {
    if (slot.place) {
      flush()
      out.push({ type: 'place', key: slot.key, over: slot.over, mark: slot.mark })
      return
    }
    const entry = slot.entry
    if (entry.type === 'separator' || entry.type === 'spacer') {
      flush()
      out.push({ type: 'mark', key: slot.key, entry })
    } else if (entry.type === 'group') {
      flush()
      out.push({ type: 'row', key: `row-${entry.items[0]?.id ?? i}`, items: entry.items })
    } else if (entry.item.compact) {
      ;(row ??= []).push(entry.item)
    } else {
      flush()
      out.push({ type: 'item', key: entry.item.id, item: entry.item })
    }
  })
  flush()
  return out
})

const all = computed(() => itemsOfEntries(props.zone.entries))
const activeCount = computed(() => all.value.filter((i) => i.active && !i.compact).length)
const toggleLabel = computed(() => {
  const zone = props.zone.label ? props.zone.label.charAt(0).toLocaleLowerCase() + props.zone.label.slice(1) : t.value.zone
  return fillLayoutText(collapsed.value ? t.value.expandLabel : t.value.collapseLabel, { zone })
})
</script>

<style>
.ml-launcher {
  position: absolute;
  bottom: var(--ml-launcher-bottom, calc(var(--ml-inset-bottom, 0px) + var(--ml-edge, 8px) + var(--ml-launcher-lift, 0px)));
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  width: var(--ml-launcher-width, 176px);
  pointer-events: none;
  transition:
    opacity 0.24s ease,
    transform 0.3s var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1)),
    bottom 0.2s ease,
    visibility 0s linear 0s;
}
.ml-launcher--left {
  left: calc(var(--ml-inset-left, 0px) + var(--ml-edge, 8px) + 8px);
}
.ml-launcher--right {
  right: calc(var(--ml-inset-right, 0px) + var(--ml-edge, 8px) + 8px);
}
.ml-launcher.is-hidden {
  opacity: 0;
  visibility: hidden;
  transform: translateY(12px);
  transition-delay: 0s, 0s, 0s, 0.3s;
}

/* Folding: the room opens and closes (grid 0fr → 1fr), the cells fade and rise. */
.ml-launcher__fold {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows 0.3s var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1)),
    opacity 0.2s ease,
    visibility 0s linear 0.3s;
  visibility: hidden;
}
.ml-launcher__fold.is-open {
  grid-template-rows: 1fr;
  opacity: 1;
  visibility: visible;
  transition-delay: 0s;
}
.ml-launcher__stack {
  min-height: 0;
  min-width: 0;
  padding: 16px 16px 8px;
  margin: -16px -16px 0;
  overflow-y: clip;
  transform: translateY(12px) scale(0.96);
  transform-origin: bottom right;
  transition: transform 0.3s var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1));
}
.ml-launcher--left .ml-launcher__stack {
  transform-origin: bottom left;
}
.ml-launcher__fold.is-open .ml-launcher__stack {
  transform: none;
}
.ml-launcher__cells {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}
.ml-launcher__gap {
  height: 0;
}
.ml-launcher__break {
  flex: none;
}
.ml-launcher__row {
  display: flex;
  gap: 8px;
}
.ml-launcher__row > .ml-item {
  min-width: 0;
  pointer-events: auto;
  transition: flex-grow 0.24s ease, opacity 0.2s ease, min-width 0.24s ease, padding 0.24s ease, background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}
/* An armed button takes the row: the others fold away (no pop). */
.ml-launcher__row:has(> .is-armed) > .ml-item:not(.is-armed) {
  flex-grow: 0;
  min-width: 0;
  width: 0;
  padding: 0;
  opacity: 0;
  pointer-events: none;
  overflow: hidden;
  margin-right: -8px;
}
.ml-launcher__cells > .ml-item {
  pointer-events: auto;
}

.ml-launcher__toggle-wrap {
  position: relative;
  align-self: flex-end;
  z-index: 1;
}
.ml-launcher--left .ml-launcher__toggle-wrap {
  align-self: flex-start;
}
.ml-launcher__toggle {
  pointer-events: auto;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 14px;
  color: var(--foreground);
  font: inherit;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.ml-launcher__toggle:focus-visible,
.ml-launcher__toggle.is-focused {
  outline: 2px solid var(--foreground);
  outline-offset: -2px;
}
.ml-launcher__toggle.is-focused {
  box-shadow: var(--glass-shadow, none), 0 0 0 4px color-mix(in srgb, var(--foreground) 18%, transparent);
}
.ml-launcher__toggle .m-float__svg {
  transition: transform 0.2s ease;
}
.ml-launcher__count {
  position: absolute;
  top: -6px;
  left: -6px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  box-sizing: border-box;
  border-radius: 999px;
  background: var(--primary);
  color: var(--primary-foreground);
  font-size: 11px;
  font-weight: 700;
  line-height: 18px;
  text-align: center;
  pointer-events: none;
}
.ml-launcher--right .ml-launcher__count {
  left: auto;
  right: -6px;
}
.ml-launcher__badge {
  position: absolute;
  top: -6px;
  right: -6px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  box-sizing: border-box;
  border-radius: 9px;
  background: var(--chart-4);
  color: var(--primary-foreground);
  font-size: 11px;
  font-weight: 700;
  line-height: 18px;
  text-align: center;
  pointer-events: none;
}
.ml-launcher--right .ml-launcher__badge {
  right: auto;
  left: -6px;
}
.ml-launcher__modified {
  position: absolute;
  bottom: -4px;
  right: -4px;
  width: 12px;
  height: 12px;
  border: 2px solid var(--background);
  border-radius: 999px;
  background: var(--chart-4);
  box-sizing: border-box;
}
.ml-launcher--right .ml-launcher__modified {
  right: auto;
  left: -4px;
}
@media (prefers-reduced-motion: reduce) {
  .ml-launcher,
  .ml-launcher__fold,
  .ml-launcher__stack,
  .ml-launcher__row > .ml-item {
    transition: none;
    transform: none;
  }
}
</style>
