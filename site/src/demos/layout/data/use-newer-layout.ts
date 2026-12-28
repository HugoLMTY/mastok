// For the demos of the menu bar, the menu buttons and arranging: they need a newer gesture-os than the oldest one the
// site may be built with. There, `unsupported` turns true and the demo says so instead of drawing half of itself.
import { onBeforeUnmount, onMounted, ref, shallowRef, watch, type Ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { createLayout, type LayoutOptions } from 'gesture-os/layout'
import type { MLayout } from 'mastok/layout'
import './demo-box.css'

export type DemoLayout = NonNullable<InstanceType<typeof MLayout>['$props']['layout']>

export const t = (en: string, fr: string) => ({ en, fr })
export const act = (label: ReturnType<typeof t>, icon: string, more: object = {}) => ({ type: 'action', icon, label, ...more })

/** `needs`: a member only the required gesture-os has (`canPlaceMark` for spacers). */
export function useNewerLayout(host: Ref<HTMLElement | undefined>, spec: object, options: LayoutOptions = {}, needs = 'canPlace') {
  const locale = useMastokLocale()
  const layout = shallowRef<DemoLayout>()
  const unsupported = ref(false)
  let destroy: (() => void) | undefined
  const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)

  onMounted(() => {
    try {
      const made = createLayout(host.value!, spec, { ...options, lang: locale.value })
      destroy = () => made.destroy()
      // An older gesture-os places nothing, and knows neither menu bars nor menu buttons.
      if (!(needs in made)) throw new Error('unsupported')
      layout.value = made as unknown as DemoLayout
      watch(locale, (lang) => made.setLang(lang))
    } catch {
      destroy?.()
      destroy = undefined
      unsupported.value = true
    }
  })
  onBeforeUnmount(() => destroy?.())

  const needsNewer = () => tr('This demo needs a newer gesture-os.', 'Cette démo demande un gesture-os plus récent.')
  return { layout, unsupported, tr, needsNewer }
}
