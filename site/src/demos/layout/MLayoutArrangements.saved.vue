<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useMastokLocale } from 'mastok'
import { MContextMenu, MLayout, MMenuBar, MLayoutArrangements } from 'mastok/layout'
import * as gos from 'gesture-os/layout'
import type { Layout } from 'gesture-os/layout'
import { icons } from './data/use-layout'

const t = (en: string, fr: string) => ({ en, fr })
const act = (label: ReturnType<typeof t>, icon: string) => ({ type: 'action', label, icon })
const spec = {
  version: 1,
  zones: {
    bar: { kind: 'menubar', items: ['edit'] },
    bottom: { kind: 'dock', accepts: true, items: ['move'] },
    left: { kind: 'rail', side: 'left', accepts: true, items: [] },
  },
  items: {
    edit: { type: 'menu', label: t('Edit', 'Édition'), items: ['undo', 'redo', 'copy'] },
    move: act(t('Move', 'Déplacer'), 'move'),
    undo: act(t('Undo', 'Annuler'), 'undo-2'),
    redo: act(t('Redo', 'Rétablir'), 'redo-2'),
    copy: act(t('Duplicate', 'Dupliquer'), 'copy'),
  },
}

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const host = ref<HTMLElement>()
const layout = shallowRef<Layout>()
// Named arrangements are newer than the gesture-os this site may be built with: asked for by name at run time.
type Arrangements = InstanceType<typeof MLayoutArrangements>['$props']['arrangements']
const createArrangements = Reflect.get(gos, 'createArrangements') as ((layout: Layout) => Arrangements) | undefined
const arrangements = shallowRef<Arrangements>()
const unsupported = ref(false)
onMounted(() => {
  try {
    const made = gos.createLayout(host.value!, spec, { lang: locale.value })
    // An older gesture-os places nothing.
    if (!createArrangements) throw new Error('unsupported')
    arrangements.value = createArrangements(made)
    layout.value = made
  } catch {
    unsupported.value = true
  }
})
watch(locale, (lang) => layout.value?.setLang(lang))
onBeforeUnmount(() => layout.value?.destroy())
</script>

<template>
  <div ref="host" class="box g-dots">
    <template v-if="layout">
      <MLayout :layout="layout" :icons="icons" :menubar="false" arrange />
      <MMenuBar zone="bar" :layout="layout" />
      <MContextMenu :layout="layout" :icons="icons" pin />
      <MLayoutArrangements v-if="arrangements" class="named" :arrangements="arrangements" :tabs="2" />
    </template>
    <p class="note">{{ unsupported ? tr('This needs a newer gesture-os.', 'Il faut un gesture-os plus récent.') : tr('Open Edit: pin a row, or drag it into the view.', 'Ouvrez Édition : épinglez une ligne, ou glissez-la dans la vue.') }}</p>
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 360px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  color: var(--foreground);
  background-color: var(--background);
}
.named { position: absolute; z-index: 5; top: 6px; right: 8px; }
.note { position: absolute; top: 50%; left: 16px; right: 16px; margin: 0; text-align: center; font-size: 13px; color: var(--muted-foreground); }
</style>
