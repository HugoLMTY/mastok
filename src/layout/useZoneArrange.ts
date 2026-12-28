/*
 * What a zone's renderer needs while its layout is being arranged: whether it takes what is dragged, and its entries with
 * the dashed place among them. Internal to Mastok.
 */
import { computed } from 'vue'
import type { EntryView, LayoutCore, LayoutMark, ZoneView } from 'gesture-os/layout'
import { arrangeOf, without, withoutMark } from './arrange'
import { entryKeys } from './shared'

export type ArrangeRow = { place: false; key: string; entry: EntryView } | { place: true; key: string; over: boolean; mark?: LayoutMark }

export function useZoneArrange(layout: LayoutCore | null, zone: () => ZoneView) {
  const arrange = computed(() => (layout ? arrangeOf(layout) : undefined))
  /** Arranging is on and this zone accepts items. */
  const on = computed(() => !!arrange.value && layout!.spec.zones[zone().id]?.accepts !== undefined)
  const drag = computed(() => arrange.value?.drag.value ?? null)
  const taking = computed(() => !!drag.value?.takes.has(zone().id))
  const settling = computed(() => !!arrange.value?.settling.value)
  const attrs = computed<Record<string, string>>(() => (on.value ? arrange.value!.targetAttrs(zone().id) : {}))

  /** `entries` with the carried item or mark taken out of the zone that gives it away, and the place where it would land. */
  function rows(entries: readonly EntryView[]): ArrangeRow[] {
    const keys = entryKeys(entries)
    const all: ArrangeRow[] = entries.map((entry, i) => ({ place: false, key: keys[i]!, entry }))
    const d = drag.value
    if (!on.value || !d) return all
    const over = d.over?.zone === zone().id ? d.over : null
    let out = all
    if (d.moved) {
      // an entry that survives keeps the key it had, so it does not leave and come back
      if (d.mark === undefined) {
        const firstId = (e: EntryView): string | undefined => (e.type === 'group' ? e.items[0]?.id : undefined)
        out = without(entries, d.item.id).map((entry) => {
          const i = entries.findIndex((e) => e === entry || (e.type === 'group' && entry.type === 'group' && e.items.some((x) => x.id === firstId(entry))))
          return { place: false, key: keys[i]!, entry }
        })
      } else if (d.from === zone().id && d.at !== null) {
        const kept = new Set(withoutMark(entries, d.at))
        out = all.filter((r) => r.place || kept.has(r.entry))
      }
      if (over) out = [...out.slice(0, over.slot), { place: true, key: `mla-place:${over.slot}`, over: true, mark: d.mark }, ...out.slice(over.slot)]
    }
    // an empty zone shows where to aim
    if (taking.value && d.mark === undefined && out.length === 0) out = [{ place: true, key: 'mla-place:0', over: false }]
    return out
  }

  return { on, taking, settling, attrs, rows }
}
