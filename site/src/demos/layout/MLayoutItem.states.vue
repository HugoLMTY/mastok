<script setup lang="ts">
import { reactive, ref } from 'vue'
import { MLayout } from 'mastok/layout'
import { icons, useDemoLayout } from './data/use-layout'

const t = (en: string, fr: string) => ({ en, fr })
// Every state below comes from the layout file and the app's state; MLayoutItem only draws it.
const spec = {
  version: 1,
  zones: { bottom: { kind: 'dock', items: ['on', 'inbox', 'edited', 'off', 'remove'] } },
  items: {
    on: { type: 'toggle', icon: 'eye', label: t('Active', 'Actif'), active: 'visible' },
    inbox: { type: 'action', icon: 'inbox', label: t('Badge', 'Pastille'), badge: 'unread', badgeColor: 'danger' },
    edited: { type: 'action', icon: 'sliders-horizontal', label: t('Modified', 'Modifié'), modified: 'changed' },
    off: { type: 'action', icon: 'redo-2', label: t('Disabled', 'Grisé'), when: 'canRedo' },
    remove: { type: 'action', icon: 'trash-2', label: t('Delete', 'Supprimer'), activeLabel: t('Sure?', 'Sûr ?'), confirm: true, color: 'danger', tint: 'always' },
  },
}

const state = reactive({ visible: true, unread: 3, changed: true, canRedo: false })
const host = ref<HTMLElement>()
const { layout } = useDemoLayout(host, spec, () => ({ ...state }))
</script>

<template>
  <div ref="host" class="box">
    <MLayout v-if="layout" :layout="layout" :icons="icons" />
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 150px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  color: var(--foreground);
  background: radial-gradient(ellipse at 50% 40%, color-mix(in srgb, var(--chart-3) 24%, var(--background)), var(--background) 75%);
}
.note { position: absolute; top: 14px; left: 16px; right: 16px; margin: 0; text-align: center; font-size: 13px; color: var(--muted-foreground); }
</style>
