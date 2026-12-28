import { computed, inject, provide, toValue, type ComputedRef, type InjectionKey, type MaybeRefOrGetter } from 'vue'

/**
 * How much room the chrome takes. `'comfortable'` (the default) is the finger's size; `'compact'` is for a mouse-driven
 * desktop tool: 26 px menu rows, 12 px text. Compact is asked for, never assumed, and its CSS only applies to a fine
 * pointer (`@media (pointer: fine)`): a touch screen keeps the comfortable sizes.
 */
export type MastokDensity = 'comfortable' | 'compact'

export const densityKey: InjectionKey<MaybeRefOrGetter<MastokDensity | undefined>> = Symbol('mastok.density')

/**
 * Chooses the density below the calling component; `undefined` keeps the one provided above.
 *
 * @param density The density of the components below. A ref or a getter is followed.
 */
export function provideMastokDensity(density: MaybeRefOrGetter<MastokDensity | undefined>): void {
  const parent = inject(densityKey, null)
  provide(densityKey, () => toValue(density) ?? (parent ? toValue(parent) : undefined))
}

/**
 * The density in force: a component's own prop, else the one provided above, else `'comfortable'`. Reactive.
 *
 * @param own A getter of your component's own `density` prop, which wins when it is set.
 */
export function useMastokDensity(own?: () => MastokDensity | undefined): ComputedRef<MastokDensity> {
  const provided = inject(densityKey, null)
  return computed(() => own?.() ?? (provided ? toValue(provided) : undefined) ?? 'comfortable')
}

/** The value of `data-m-density` on a component's root: only compact is marked, so nothing changes without it. */
export const densityAttr = (density: MastokDensity): 'compact' | undefined => (density === 'compact' ? 'compact' : undefined)
