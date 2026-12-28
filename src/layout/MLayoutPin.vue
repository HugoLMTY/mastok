<!--
  MLayoutPin — the pin button of one item: puts it in a zone that `accepts` items, or takes it out. MContextMenu draws one
  at the end of each row (`pin`); an app may put it in the `row-end` slot or beside its own list.

  Shown when the item is in no zone and one can take it, and while it is in an accepting zone (filled, `aria-pressed`,
  `data-keep` so a menu row keeps it on screen). An item held by a zone that does not accept, or that no zone can take,
  has no button. With arranging on, the change goes through its `place` option, as a drop does.

  Props  item (an item id) · zone (`true`: the first zone of the view that can take it; a zone id; `(item) => id | null`)
         layout (default: the provided one) · texts
-->
<template>
  <button
    v-if="state"
    type="button"
    class="ml-pin"
    :class="{ 'is-pinned': state.pinned }"
    tabindex="-1"
    :aria-pressed="state.pinned ? 'true' : 'false'"
    :aria-label="fill(t.pinLabel, { title: state.label })"
    aria-keyshortcuts="Shift+Enter"
    :title="state.pinned ? t.unpin : t.pin"
    v-bind="{ 'data-keep': state.pinned ? '' : undefined }"
    @click.stop="toggle"
  >
    <MFloatIcon name="pin" :size="15" />
  </button>
</template>

<script setup lang="ts">
import { computed, inject, onScopeDispose, shallowRef } from 'vue'
import type { ItemView, LayoutCore } from 'gesture-os/layout'
import { layoutKey } from 'gesture-os/layout/vue'
import { MFloatIcon } from '../icons'
import { acceptsItems, arrangeOf, placeableItem, type LayoutItemMove } from './arrange'
import type { LayoutPinZone } from './shared'
import { fillLayoutText as fill, useMLayoutTexts, type MLayoutTexts } from './texts'

const props = withDefaults(defineProps<{ item: string; zone?: LayoutPinZone; layout?: LayoutCore; texts?: Partial<MLayoutTexts> }>(), { zone: true, layout: undefined, texts: undefined })

const layout: LayoutCore = props.layout ?? (inject(layoutKey, null) as LayoutCore)
if (!layout) throw new Error('mastok/layout: give MLayoutPin a layout (prop) or call provideLayout() in an ancestor')
const t = useMLayoutTexts(() => props.texts)

// `zoneOf` is not reactive: every change of the layout reads it again.
const version = shallowRef(0)
onScopeDispose(layout.subscribe(() => { version.value++ }))

const state = computed<{ pinned: boolean; label: string; move: LayoutItemMove } | null>(() => {
  void version.value
  if (!placeableItem(layout, props.item) || props.zone === false) return null
  const item = layout.item(props.item) as unknown as ItemView | null
  if (!item) return null
  const at = layout.zoneOf(props.item)
  if (at !== null) return acceptsItems(layout, at) ? { pinned: true, label: item.label, move: { item: props.item, from: at, to: null, index: -1 } } : null
  const wanted = typeof props.zone === 'function' ? props.zone(item) : typeof props.zone === 'string' ? props.zone : null
  const to = props.zone === true
    ? (layout.view().zones.find((z) => layout.canPlace(props.item, z.id))?.id ?? null)
    : wanted !== null && layout.canPlace(props.item, wanted) ? wanted : null
  if (to === null) return null
  const index = layout.view().zones.find((z) => z.id === to)?.entries.length ?? 0
  return { pinned: false, label: item.label, move: { item: props.item, from: null, to, index } }
})

function toggle(): void {
  const s = state.value
  if (!s) return
  const arrange = arrangeOf(layout)
  if (arrange) arrange.apply(s.move)
  else if (s.move.to === null) layout.removeItem(s.move.item, s.move.from ?? undefined)
  else layout.addItem(s.move.item, s.move.to)
}
</script>

<style>
.ml-pin {
  flex: none;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--muted-foreground);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.12s ease, color 0.12s ease;
}
@media (hover: hover) {
  .ml-pin:hover {
    background: color-mix(in srgb, var(--foreground) 14%, transparent);
    color: var(--foreground);
  }
}
.ml-pin[data-gos-air] {
  background: color-mix(in srgb, var(--foreground) 14%, transparent);
  color: var(--foreground);
}
.ml-pin:active {
  background: color-mix(in srgb, var(--foreground) 22%, transparent);
}
.ml-pin[data-gos-air="down"] {
  background: color-mix(in srgb, var(--foreground) 22%, transparent);
}
.ml-pin.is-pinned {
  /* mixed with the text colour: a light primary alone does not show on a light menu */
  color: color-mix(in srgb, var(--primary, var(--foreground)) 45%, var(--foreground));
}
.ml-pin.is-pinned svg {
  fill: currentColor;
}
@media (pointer: coarse) {
  .ml-pin {
    width: 36px;
    height: 36px;
  }
}
@media (pointer: fine) {
  [data-m-density='compact'] .ml-pin {
    width: 22px;
    height: 22px;
    border-radius: 5px;
  }
  [data-m-density='compact'] .ml-pin svg {
    width: 13px;
    height: 13px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .ml-pin {
    transition: none;
  }
}
</style>
