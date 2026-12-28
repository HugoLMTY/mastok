/*
 * What a zone's renderer needs while its layout is being arranged: whether it takes what is dragged, and its entries with
 * the dashed place among them. Internal to Mastok.
 */
import { computed } from 'vue'
import type { EntryView, LayoutCore, ZoneView } from 'gesture-os/layout'
import { arrangeOf, without } from './arrange'

export type ArrangeRow = { place: false; key: string; entry: EntryView } | { place: true; key: string; over: boolean }

export function useZoneArrange(layout: LayoutCore | null, zone: () => ZoneView) {
  const arrange = computed(() => (layout ? arrangeOf(layout) : undefined))
  /** Arranging is on and this zone accepts items. */
  const on = computed(() => !!arrange.value && layout!.spec.zones[zone().id]?.accepts !== undefined)
  const drag = computed(() => arrange.value?.drag.value ?? null)
  const taking = computed(() => !!drag.value?.takes.has(zone().id))
  const settling = computed(() => !!arrange.value?.settling.value)
  const attrs = computed<Record<string, string>>(() => (on.value ? arrange.value!.targetAttrs(zone().id) : {}))

  /** `entries` with the dragged item taken out of a zone that gives it away, and the place where it would land. */
  function rows(entries: readonly EntryView[], keyOf: (e: EntryView, i: number) => string): ArrangeRow[] {
    const all: ArrangeRow[] = entries.map((entry, i) => ({ place: false, key: keyOf(entry, i), entry }))
    const d = drag.value
    if (!on.value || !d) return all
    const over = d.over?.zone === zone().id ? d.over : null
    let out = all
    if (d.moved) {
      const kept = without(entries, d.item.id)
      out = kept.map((entry) => ({ place: false, key: keyOf(entry, entries.findIndex((e) => e === entry || (e.type === 'group' && entry.type === 'group' && e.items.some((i) => i.id === entry.items[0]?.id)))), entry }))
      if (over) out.splice(over.slot, 0, { place: true, key: `mla-place:${over.slot}`, over: true })
    }
    // an empty zone shows where to aim
    if (taking.value && out.length === 0) out = [{ place: true, key: 'mla-place:0', over: false }]
    return out
  }

  return { on, taking, settling, attrs, rows }
}
