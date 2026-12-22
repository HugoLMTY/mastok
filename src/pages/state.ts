import { computed, shallowRef, watchEffect, inject, type ComputedRef, type ShallowRef } from 'vue'
import type { PageDef, Pages, PagesDrag } from 'gesture-os/pages'
import { pagesKey } from 'gesture-os/pages/vue'

export interface PagesState {
  /** The controller: the `pages` prop, else the provided one. */
  pages: ComputedRef<Pages>
  list: ShallowRef<readonly PageDef[]>
  current: ShallowRef<string | null>
  index: ShallowRef<number>
  drag: ShallowRef<PagesDrag>
}

/**
 * A reactive view of a `Pages` controller that is given as a prop or provided (`providePages`), and that may be replaced
 * later (`usePages` of gesture-os only reads the provided one, once). Internal to MPages and MPagesNav.
 */
export function usePagesState(own: () => Pages | undefined): PagesState {
  const provided = inject(pagesKey, null)
  const pages = computed<Pages>(() => {
    const p = own() ?? provided
    if (!p) throw new Error('mastok/pages: give a `pages` prop or call providePages() in an ancestor first')
    return p
  })
  const list = shallowRef<readonly PageDef[]>([])
  const current = shallowRef<string | null>(null)
  const index = shallowRef(-1)
  const drag = shallowRef<PagesDrag>({ active: false, offset: 0 })
  watchEffect((onCleanup) => {
    const p = pages.value
    list.value = p.list
    current.value = p.current
    index.value = p.index
    drag.value = p.drag
    const offs = [
      p.on('list', () => { list.value = p.list; index.value = p.index }),
      p.on('change', () => { current.value = p.current; index.value = p.index }),
      p.on('drag', () => { drag.value = p.drag }),
    ]
    onCleanup(() => offs.forEach((off) => off()))
  })
  return { pages, list, current, index, drag }
}
