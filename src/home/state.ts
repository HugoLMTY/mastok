import { computed, inject, shallowRef, watchEffect, type ComputedRef, type ShallowRef } from 'vue'
import { PROFILES, type Apps, type AppDefinition, type ScreenProfile } from 'gesture-os/apps'
import { appsKey } from 'gesture-os/apps/vue'
import type { GridLimits } from 'gesture-os/grid'
import type { Home, HomeDoc, HomePage, HomeTile } from 'gesture-os/home'
import { homeKey } from 'gesture-os/home/vue'

export interface HomeState {
  /** The controller: the `home` prop, else the provided one. */
  home: ComputedRef<Home>
  /** The applications the icons and the unit are read from: the `apps` prop, else the provided ones, else the home's. `null`: none. */
  apps: ShallowRef<Apps<any> | null>
  /** The registry the home makes its embeds on (`home.apps`, followed through the `embeds` event). */
  homeApps: ShallowRef<Apps<any> | null>
  doc: ShallowRef<HomeDoc>
  landscape: ShallowRef<boolean>
  /** The grid of the orientation shown (`home.limits`). */
  limits: ShallowRef<GridLimits>
  /** The registered applications (empty without `apps`). */
  list: ShallowRef<readonly AppDefinition<any, any>[]>
  profile: ShallowRef<ScreenProfile>
  /** Goes up when an embed was made or stopped (the home's `embeds` event): read it to re-run `embedOf`. */
  tick: ShallowRef<number>
  /** The page of the document with this id. */
  pageOf(id: string): HomePage | undefined
  /** The tiles of a page in the current orientation (follows the document and the orientation). */
  tilesOf(id: string): HomeTile[]
}

/**
 * A reactive view of a `Home` controller that is given as a prop or provided (`provideHome`), and that may be replaced later
 * (`useHome` of gesture-os only reads the provided one, once). Internal to MHome.
 */
export function useHomeState(own: () => Home | undefined, ownApps: () => Apps<any> | undefined): HomeState {
  const provided = inject(homeKey, null)
  const providedApps = inject(appsKey, null)
  const home = computed<Home>(() => {
    const h = own() ?? provided
    if (!h) throw new Error('mastok/home: give a `home` prop or call provideHome() in an ancestor first')
    return h
  })
  const doc = shallowRef<HomeDoc>(home.value.doc)
  const landscape = shallowRef(home.value.landscape)
  const limits = shallowRef<GridLimits>(home.value.limits)
  const homeApps = shallowRef<Apps<any> | null>(home.value.apps)
  const apps = shallowRef<Apps<any> | null>(null)
  const list = shallowRef<readonly AppDefinition<any, any>[]>([])
  const profile = shallowRef<ScreenProfile>(PROFILES.wall)
  const tick = shallowRef(0)
  const bump = () => { tick.value++ }
  watchEffect((onCleanup) => {
    const h = home.value
    doc.value = h.doc
    landscape.value = h.landscape
    limits.value = h.limits
    homeApps.value = h.apps
    const offs = [
      h.on('doc', (e) => { doc.value = e.doc }),
      h.on('view', () => { landscape.value = h.landscape; limits.value = h.limits }),
      // An embed was made or stopped, or `setApps` gave the home another registry.
      h.on('embeds', (e) => { homeApps.value = e.apps; bump() }),
    ]
    onCleanup(() => offs.forEach((off) => off()))
  })
  watchEffect((onCleanup) => {
    const a = ownApps() ?? providedApps ?? homeApps.value
    apps.value = a
    if (!a) {
      list.value = []
      profile.value = PROFILES.wall
      return
    }
    list.value = a.list()
    profile.value = a.profile
    const offs = [
      a.on('list', (l) => { list.value = l }),
      a.on('profile', (p) => { profile.value = p }),
    ]
    onCleanup(() => offs.forEach((off) => off()))
  })
  const pageOf = (id: string) => doc.value.pages.find((p) => p.id === id)
  const tilesOf = (id: string) => {
    void doc.value
    void landscape.value
    return home.value.tiles(id)
  }
  return { home, apps, homeApps, doc, landscape, limits, list, profile, tick, pageOf, tilesOf }
}

/** `min(width, height × share) / cells`, in px. */
export const homeUnit = (width: number, height: number, unit: { cells: number; share: number }): number =>
  Math.min(width, height * unit.share) / unit.cells
