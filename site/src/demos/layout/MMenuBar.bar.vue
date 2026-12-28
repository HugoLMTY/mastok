<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useMastokLocale } from 'mastok'
import { MContextMenu, MMenuBar } from 'mastok/layout'
import { createLayout, type Layout } from 'gesture-os/layout'
import { icons } from './data/use-layout'

const t = (en: string, fr: string) => ({ en, fr })
const act = (label: ReturnType<typeof t>, key?: string) => ({ type: 'action', label, ...(key ? { key } : {}) })
const menu = (label: ReturnType<typeof t>, items: string[]) => ({ type: 'menu', label, items })
const spec = {
  version: 1,
  zones: { bar: { kind: 'menubar', items: ['file', 'edit', 'view'] } },
  items: {
    file: menu(t('File', 'Fichier'), ['save', 'export']),
    edit: menu(t('Edit', 'Édition'), ['undo', 'redo']),
    view: menu(t('View', 'Affichage'), ['fit']),
    save: act(t('Save', 'Enregistrer'), 'Mod+S'),
    export: act(t('Export', 'Exporter')),
    undo: act(t('Undo', 'Annuler'), 'Mod+Z'),
    redo: act(t('Redo', 'Rétablir'), 'Shift+Mod+Z'),
    fit: act(t('Fit the view', 'Cadrer la vue'), 'F'),
  },
}

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const host = ref<HTMLElement>()
const layout = shallowRef<Layout>()
const done = ref('')
const unsupported = ref(false)
onMounted(() => {
  try {
    const made = createLayout(host.value!, spec, { lang: locale.value })
    // `false`: the layout goes on (a menu button still opens its menu).
    made.on('*:tap', ({ item }) => { done.value = item; return false })
    layout.value = made
  } catch {
    // A gesture-os with no menu bar refuses the layout.
    unsupported.value = true
  }
})
watch(locale, (lang) => layout.value?.setLang(lang))
onBeforeUnmount(() => layout.value?.destroy())
</script>

<template>
  <div ref="host" class="box g-dots">
    <template v-if="layout">
      <MMenuBar zone="bar" :layout="layout" />
      <MContextMenu :layout="layout" :icons="icons" />
    </template>
    <p class="note">{{ unsupported ? tr('The menu bar needs a newer gesture-os.', 'La barre de menus demande un gesture-os plus récent.') : done }}</p>
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 220px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  color: var(--foreground);
  background-color: var(--background);
}
.note { position: absolute; bottom: 14px; left: 16px; right: 16px; margin: 0; text-align: center; font-size: 13px; color: var(--muted-foreground); }
</style>
