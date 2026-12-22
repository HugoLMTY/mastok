import { computed, inject, provide, shallowRef, watchEffect, type ComputedRef, type InjectionKey, type ShallowRef } from 'vue'
import type { AppDefinition, Apps } from 'gesture-os/apps'
import { layoutOf, type Space, type SpacePage, type SpaceProfile, type SpaceResolved, type SpaceWindow } from 'gesture-os/space'

const spaceKey: InjectionKey<Space> = Symbol('mastok.space')

/** Gives `space` to every MSpacePage and MSpaceDrawer below the calling component (they take it from a `space` prop first). */
export function provideSpace(space: Space): void {
  provide(spaceKey, space)
}

/** The `Space` provided above (`provideSpace`). Throws when there is none: it is a setup mistake, not a state. */
export function useSpace(): Space {
  const space = inject(spaceKey, null)
  if (!space) throw new Error('mastok/space: call provideSpace(space) in an ancestor first')
  return space
}

export interface SpaceState {
  /** The controller: the `space` prop, else the provided one. */
  space: ComputedRef<Space>
  page: ShallowRef<SpacePage>
  resolved: ShallowRef<SpaceResolved>
  profile: ShallowRef<SpaceProfile>
  /** The registry of the space, and its list of applications. */
  apps: ShallowRef<Apps<any> | null>
  list: ShallowRef<readonly AppDefinition<any, any>[]>
  /** Goes up at every `thumbnail` event: read it in a computed or a template to follow `thumbnailOf`. */
  thumbs: ShallowRef<number>
  /** The windows of the layout in force (the profile's own list, else the page's), in stacking order. */
  windows: ComputedRef<SpaceWindow[]>
  /** The window in front of the shown ones, or null. */
  front: ComputedRef<string | null>
}

/**
 * A reactive view of a `Space` that is given as a prop or provided (`provideSpace`), and that may be replaced later. Follows the
 * controller by its events (`page`, `layout`, `budget`, `embeds`, `thumbnail`, `grab`), never by a timer. Internal to MSpacePage and MSpaceDrawer.
 */
export function useSpaceState(own: () => Space | undefined): SpaceState {
  const provided = inject(spaceKey, null)
  const space = computed<Space>(() => {
    const s = own() ?? provided
    if (!s) throw new Error('mastok/space: give a `space` prop or call provideSpace() in an ancestor first')
    return s
  })
  const page = shallowRef<SpacePage>(space.value.page)
  const resolved = shallowRef<SpaceResolved>(space.value.resolved)
  const profile = shallowRef<SpaceProfile>(space.value.profile)
  const apps = shallowRef<Apps<any> | null>(space.value.apps)
  const list = shallowRef<readonly AppDefinition<any, any>[]>(space.value.apps?.list() ?? [])
  const thumbs = shallowRef(0)
  watchEffect((onCleanup) => {
    const s = space.value
    const read = () => {
      page.value = s.page
      resolved.value = s.resolved
      profile.value = s.profile
    }
    const readApps = () => {
      apps.value = s.apps
      list.value = s.apps?.list() ?? []
    }
    read()
    readApps()
    let offApps: (() => void) | undefined
    const follow = () => {
      offApps?.()
      offApps = s.apps?.on('list', (l) => { list.value = l })
    }
    follow()
    const offs = [
      s.on('page', read),
      s.on('layout', read),
      s.on('budget', read),
      s.on('grab', read),
      s.on('embeds', () => { readApps(); follow() }),
      s.on('thumbnail', () => { thumbs.value++ }),
    ]
    onCleanup(() => { offs.forEach((off) => off()); offApps?.() })
  })
  const windows = computed(() => layoutOf(page.value, profile.value.id).filter((e): e is SpaceWindow => e.kind === 'window'))
  const front = computed(() => {
    let id: string | null = null
    let best = -1
    for (const p of resolved.value.elements) if (p.element.kind === 'window' && p.shown && p.order > best) { best = p.order; id = p.id }
    return id
  })
  return { space, page, resolved, profile, apps, list, thumbs, windows, front }
}

/** `url("…")` for a CSS custom property, with the characters that would end the string escaped. */
export const cssUrl = (url: string): string => `url("${url.replace(/[\\"\n\r]/g, (c) => (c === '"' ? '%22' : c === '\\' ? '%5C' : ''))}")`

/** What a button of a window's frame or of a control carries so that the stage does not start a grab from it (`v-bind="NO_GRAB"`). */
export const NO_GRAB = { 'data-gos-no-grab': '' } as const
