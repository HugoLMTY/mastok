import {
  computed,
  defineComponent,
  h,
  inject,
  provide,
  unref,
  type Component,
  type ComputedRef,
  type InjectionKey,
  type Ref,
  type PropType,
} from 'vue'

/** Turns an icon name of the layout (kebab-case, `"rotate-3d"`) into a component with a `size` prop (any Lucide package). */
export type MLayoutIconResolver = (name: string) => Component | undefined

const iconsKey: InjectionKey<MLayoutIconResolver | undefined | Ref<MLayoutIconResolver | undefined>> = Symbol('mastok.mlayout.icons')

/** Sets the icons of every MLayout below the calling component (`@lucide/vue`: `(name) => lucide[pascalCase(name)]`). */
export function provideMLayoutIcons(resolve: MLayoutIconResolver | undefined | Ref<MLayoutIconResolver | undefined>): void {
  provide(iconsKey, resolve)
}

/** The resolver provided above (or none). */
export function useMLayoutIcons(own?: () => MLayoutIconResolver | undefined): ComputedRef<MLayoutIconResolver | undefined> {
  const provided = inject(iconsKey, null)
  return computed(() => own?.() ?? (provided ? unref(provided) : undefined))
}

/** `"rotate-3d"` → `"Rotate3d"`, the name an icon package exports (the helper most apps pass to their resolver). */
export const pascalCase = (name: string): string =>
  name.replace(/(^|-)([a-z0-9])/g, (_m, _d, c: string) => c.toUpperCase())

/** The fallback of an icon nobody can resolve: the initials of its label (two letters at most). */
export function initialsOf(label: string): string {
  const words = label.trim().split(/[\s\-_.]+/).filter(Boolean)
  if (words.length === 0) return '?'
  const letters = words.length === 1 ? [...(words[0] ?? '')].slice(0, 2) : words.slice(0, 2).map((w) => [...w][0] ?? '')
  return letters.join('').toLocaleUpperCase()
}

const warned = new Set<string>()
function warnOnce(name: string): void {
  if (warned.has(name)) return
  warned.add(name)
  if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) {
    console.warn(`mastok/layout: no icon for "${name}" (provideMLayoutIcons): its label's initials are shown instead`)
  }
}
/** Forgets which missing icons were reported (tests). */
export const resetIconWarnings = (): void => warned.clear()

/** One icon of an item: the app's component, or the label's initials in a round chip. Internal to MLayout. */
export const MLayoutIcon = defineComponent({
  name: 'MLayoutIcon',
  props: {
    name: { type: String, required: true },
    label: { type: String, default: '' },
    size: { type: Number, default: 20 },
    strokeWidth: { type: Number, default: 1.9 },
    icons: { type: Function as PropType<MLayoutIconResolver | undefined>, default: undefined },
  },
  setup(props) {
    const provided = useMLayoutIcons()
    return () => {
      const resolve = props.icons ?? provided.value
      const comp = resolve?.(props.name)
      if (comp) return h(comp, { size: props.size, strokeWidth: props.strokeWidth, 'aria-hidden': 'true' })
      warnOnce(props.name)
      return h(
        'span',
        {
          class: 'ml-icon-fallback',
          style: { width: `${props.size}px`, height: `${props.size}px`, fontSize: `${Math.max(8, Math.round(props.size * 0.46))}px` },
          'aria-hidden': 'true',
          'data-icon': props.name,
        },
        initialsOf(props.label || props.name),
      )
    }
  },
})
