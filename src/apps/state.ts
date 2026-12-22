import { computed, inject, shallowRef, watchEffect, type ComputedRef, type ShallowRef } from 'vue'
import type { AppDefinition, AppRun, Apps, ScreenProfile } from 'gesture-os/apps'
import { appsKey } from 'gesture-os/apps/vue'

export interface AppsState {
  /** The controller: the `apps` prop, else the provided one. */
  apps: ComputedRef<Apps<any>>
  list: ShallowRef<readonly AppDefinition<any, any>[]>
  runs: ShallowRef<readonly AppRun[]>
  embeds: ShallowRef<readonly AppRun[]>
  switcher: ShallowRef<boolean>
  profile: ShallowRef<ScreenProfile>
}

/**
 * A reactive view of an `Apps` controller that is given as a prop or provided (`provideApps`), and that may be replaced
 * later (`useApps` of gesture-os only reads the provided one, once). Internal to MAppStage and MAppSwitcher.
 */
export function useAppsState(own: () => Apps<any> | undefined): AppsState {
  const provided = inject(appsKey, null)
  const apps = computed<Apps<any>>(() => {
    const a = own() ?? provided
    if (!a) throw new Error('mastok/apps: give an `apps` prop or call provideApps() in an ancestor first')
    return a
  })
  const list = shallowRef<readonly AppDefinition<any, any>[]>([])
  const runs = shallowRef<readonly AppRun[]>([])
  const embeds = shallowRef<readonly AppRun[]>([])
  const switcher = shallowRef(false)
  const profile = shallowRef<ScreenProfile>(apps.value.profile)
  watchEffect((onCleanup) => {
    const a = apps.value
    list.value = a.list()
    runs.value = a.runs()
    embeds.value = a.embeds()
    switcher.value = a.switcher
    profile.value = a.profile
    const offs = [
      a.on('list', (l) => { list.value = l }),
      a.on('runs', (r) => { runs.value = r; embeds.value = a.embeds() }),
      a.on('switcher', (on) => { switcher.value = on }),
      a.on('profile', (p) => { profile.value = p }),
    ]
    onCleanup(() => offs.forEach((off) => off()))
  })
  return { apps, list, runs, embeds, switcher, profile }
}
