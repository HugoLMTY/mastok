import { toValue, watch, type MaybeRefOrGetter } from 'vue'
import { connectSpaceLive, type Space } from 'gesture-os/space'
import type { PlaceCanvas } from 'gesture-os/presence'
import { participantLabel } from '../presence/label'
import type { PresenceLike } from '../presence/types'
import { usePresence } from '../presence/use'

/** Options of `useSpaceLive`. */
export interface UseSpaceLiveOptions {
  /** The channel of the canvas (`connectSpaceLive`'s `name`). Default `'space'`. */
  name?: string
}

export interface UseSpaceLive {
  /**
   * Who holds a window: the name and the colour of the participant `by`, or null when nobody here has that id (it left). The value to give
   * `MSpacePage`'s `holder` prop. It reads reactive state: a participant that arrives, leaves, renames or changes colour is seen by whatever
   * called it in a render or an effect.
   */
  holder: (by: string) => { name: string; color: string } | null
}

/**
 * Shares the grabs of a space with the other screens of a canvas (`connectSpaceLive` of `gesture-os/space`): the window you move moves in
 * the other screens, where it is drawn held and cannot be taken, and theirs move in yours. `space` and `canvas` (a canvas of `createPlaces`,
 * the one that shows the page) may be refs, getters or plain values; the link is undone with the scope, and made again when the space, the
 * canvas or my own id changes. Nothing is connected while one of them is missing.
 *
 * ```ts
 * const { holder } = useSpaceLive(space, places.canvas('page', { shown: true }), presence)
 * // <MSpacePage :space="space" :holder="holder" />
 * ```
 */
export function useSpaceLive(
  space: MaybeRefOrGetter<Space | null | undefined>,
  canvas: MaybeRefOrGetter<Pick<PlaceCanvas, 'channel' | 'here' | 'on'> | null | undefined>,
  presence: MaybeRefOrGetter<PresenceLike | null | undefined>,
  options: UseSpaceLiveOptions = {},
): UseSpaceLive {
  const people = usePresence(presence)
  watch(
    () => [toValue(space), toValue(canvas), toValue(presence)?.self.id] as const,
    ([s, c, me], _old, onCleanup) => {
      if (!s || !c || !me) return
      onCleanup(connectSpaceLive(s, c, options.name === undefined ? { me } : { me, name: options.name }))
    },
    { immediate: true, flush: 'sync' },
  )
  const holder = (by: string) => {
    const p = people.participants.value.find((x) => x.id === by)
    return p ? { name: participantLabel(p), color: p.color } : null
  }
  return { holder }
}
