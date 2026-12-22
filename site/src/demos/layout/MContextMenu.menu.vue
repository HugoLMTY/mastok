<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MContextMenu } from 'mastok/layout'
import { icons, useDemoLayout } from './data/use-layout'

const t = (en: string, fr: string) => ({ en, fr })
// Menus are keyed by the type of what was clicked; "*" is the fallback.
const spec = {
  version: 1,
  zones: {},
  items: {
    copy: { type: 'action', icon: 'copy', label: t('Duplicate', 'Dupliquer'), key: 'Mod+D' },
    lock: { type: 'toggle', icon: 'lock', label: t('Lock', 'Verrouiller'), active: 'locked' },
    paint: { type: 'action', icon: 'palette', label: t('Colour', 'Couleur'), input: 'swatches', keepOpen: true,
      swatches: ['#e5484d', '#30a46c', '#3e63dd', '#f5a524'], swatch: 'target.color' },
    remove: { type: 'action', icon: 'trash-2', label: t('Delete', 'Supprimer'), activeLabel: t('Confirm', 'Confirmer'), confirm: true, color: 'danger' },
    fit: { type: 'action', icon: 'focus', label: t('Fit the view', 'Cadrer la vue') },
  },
  menus: {
    '*': ['fit'],
    piece: { label: t('Piece', 'Pièce'), items: ['copy', 'lock', '|', 'paint', '|', 'remove'] },
  },
}

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const state = reactive({ locked: false })
const colour = ref('#3e63dd')
const done = ref('')
const host = ref<HTMLElement>()
const piece = () => ({ type: 'piece', id: 'p1', data: { color: colour.value } })
const { layout } = useDemoLayout(host, spec, () => ({ ...state }), {
  target: (_at, native) => ((native?.target as Element | null)?.closest('.piece') ? piece() : null),
  actions: {
    paint: (e) => { colour.value = (e.args as { value: string }).value; return true },
    lock: () => { state.locked = !state.locked; return true },
    copy: () => { done.value = 'copy'; return true },
    remove: () => { done.value = 'remove'; return true },
    fit: () => { done.value = 'fit'; return true },
  },
})

function openMenu(e: MouseEvent) {
  const on = (e.target as Element).closest('.piece')
  layout.value?.menu.open({ at: { x: e.clientX, y: e.clientY }, source: 'mouse', native: e, ...(on ? { target: piece() } : {}) })
}
</script>

<template>
  <div ref="host" class="box" @contextmenu.prevent="openMenu">
    <p class="note">{{ tr('Right click or long press the piece, or the background.', 'Clic droit ou appui long sur la pièce, ou sur le fond.') }} {{ done }}</p>
    <button type="button" class="piece" :style="{ background: colour }" :aria-label="tr('Piece menu', 'Menu de la pièce')" @click="openMenu">P1</button>
    <!-- Teleported to the body. Give it the same icons as MLayout. -->
    <MContextMenu v-if="layout" :layout="layout" :icons="icons" />
  </div>
</template>

<style scoped>
.box {
  position: relative;
  width: 100%;
  height: 260px;
  overflow: hidden;
  isolation: isolate;
  border-radius: 12px;
  color: var(--foreground);
  background: radial-gradient(ellipse at 50% 40%, color-mix(in srgb, var(--chart-3) 24%, var(--background)), var(--background) 75%);
}
.note { position: absolute; top: 14px; left: 16px; right: 16px; margin: 0; text-align: center; font-size: 13px; color: var(--muted-foreground); }
.piece { position: absolute; left: calc(50% - 60px); top: 90px; width: 120px; height: 90px; border: 0; border-radius: 18px; color: var(--background); font: 700 20px system-ui; cursor: context-menu; }
</style>
