import { onScopeDispose, watch, type ComputedRef } from 'vue'
import type { AppEmbed } from 'gesture-os/apps'
import type { Home } from 'gesture-os/home'

const ROLES = ['page', 'backdrop'] as const

/**
 * The embeds while MHomeOverview is open: only the current page's and the aimed card's are active, the others are `setActive(false)`
 * (the cards are frozen). The current page's are the home's own business and are never touched here. The aimed card's are woken
 * (`setActive(true)`, unless an application is in front: a kiosk keeps its embeds paused) and put back when the aim leaves them.
 * Leaving the view (the scope ends) gives every embed touched here what the home would say: active for the current page's, with no
 * application in front, paused for the others. Nothing is attached, mounted or stopped. Internal.
 */
export function useOverviewFreeze(home: ComputedRef<Home>, aimed: () => string | null): { sync(): void; restore(): void } {
  /** The embeds this view has set, with their page. */
  const touched = new Map<AppEmbed, string>()
  const set = (embed: AppEmbed, on: boolean): void => {
    try { embed.setActive(on) } catch { /* an embed that was stopped meanwhile */ }
  }
  function sync(): void {
    const h = home.value
    const current = h.pages.current
    const aim = aimed()
    const free = !h.apps?.front()
    for (const page of h.doc.pages) {
      if (page.id === current) continue
      for (const role of ROLES) {
        const embed = h.embedOf(page.id, role)
        if (!embed) continue
        touched.set(embed, page.id)
        set(embed, page.id === aim && free)
      }
    }
  }
  function restore(): void {
    const h = home.value
    const free = !h.apps?.front()
    for (const [embed, page] of touched) set(embed, page === h.pages.current && free)
    touched.clear()
  }
  watch(
    home,
    (h, _old, onCleanup) => {
      const soon = () => void Promise.resolve().then(sync)   // after the home's own listeners have run
      const offs = [h.on('view', soon), h.on('embeds', soon), h.on('doc', soon)]
      sync()
      onCleanup(() => offs.forEach((off) => off()))
    },
    { immediate: true },
  )
  watch(aimed, sync)
  onScopeDispose(restore)
  return { sync, restore }
}
