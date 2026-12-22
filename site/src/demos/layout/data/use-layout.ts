import { onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from 'vue'
import * as lucide from '@lucide/vue'
import { useMastokLocale } from 'mastok'
import { pascalCase } from 'mastok/layout'
import { createLayout, type Layout, type LayoutOptions } from 'gesture-os/layout'
import { watchLayoutState } from 'gesture-os/layout/vue'
import { providePanels } from 'gesture-os/panels/vue'

export const icons = (name: string) => (lucide as unknown as Record<string, never>)[pascalCase(name)]

/** What every layout demo does: the panels, then `createLayout` on the demo's box, destroyed with the component. */
export function useDemoLayout(host: Ref<HTMLElement | undefined>, spec: object, state: () => Record<string, unknown> = () => ({}), options: LayoutOptions = {}) {
  const locale = useMastokLocale()
  const layout = shallowRef<Layout>()
  const panels = providePanels({ autosave: false, escape: false })
  onMounted(() => {
    // The windows of MLayoutPanels sit in a box-less wrapper: tell the controller which element bounds them.
    panels.setHost(host.value!)
    const made = createLayout(host.value!, spec, { ...options, state, panels, lang: locale.value })
    watchLayoutState(() => state(), made)
    layout.value = made
  })
  watch(locale, (lang) => layout.value?.setLang(lang))
  onBeforeUnmount(() => layout.value?.destroy())
  return { layout, panels }
}
