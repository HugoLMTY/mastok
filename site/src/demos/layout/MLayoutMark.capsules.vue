<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useMastokLocale } from 'mastok'
import { MLayout, MLayoutMark } from 'mastok/layout'
import { createLayout } from 'gesture-os/layout'
import type { Layout } from 'gesture-os/layout'
import { icons } from './data/use-layout'

const t = (en: string, fr: string) => ({ en, fr })
const act = (label: ReturnType<typeof t>, icon: string) => ({ type: 'action', label, icon })
const spec = {
  version: 1,
  zones: {
    bottom: { kind: 'dock', accepts: true, items: ['move', 'rotate', 'scale'] },
    left: { kind: 'rail', side: 'left', accepts: true, items: ['undo', '|', 'redo', '~', 'copy'] },
  },
  items: {
    move: act(t('Move', 'Déplacer'), 'move'),
    undo: act(t('Undo', 'Annuler'), 'undo-2'),
    redo: act(t('Redo', 'Rétablir'), 'redo-2'),
    copy: act(t('Duplicate', 'Dupliquer'), 'copy'),
    rotate: act(t('Rotate', 'Tourner'), 'rotate-3d'),
    scale: act(t('Scale', 'Échelle'), 'scaling'),
  },
}

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const host = ref<HTMLElement>()
const layout = shallowRef<Layout>()
const unsupported = ref(false)
onMounted(() => {
  try {
    const made = createLayout(host.value!, spec, { lang: locale.value })
    // An older gesture-os knows no spacer.
    if (typeof made.canPlaceMark !== 'function') throw new Error('unsupported')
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
      <MLayout :layout="layout" :icons="icons" arrange />
      <div class="marks">
        <MLayoutMark mark="separator" :layout="layout" />
        <MLayoutMark mark="spacer" :layout="layout" />
      </div>
    </template>
    <p v-if="unsupported" class="note">{{ tr('This needs a newer gesture-os.', 'Il faut un gesture-os plus récent.') }}</p>
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 420px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  color: var(--foreground);
  background-color: var(--background);
}
.marks { position: absolute; z-index: 5; top: 12px; right: 12px; display: flex; gap: 6px; }
.note { position: absolute; top: 50%; left: 16px; right: 16px; margin: 0; text-align: center; font-size: 13px; color: var(--muted-foreground); }
</style>
