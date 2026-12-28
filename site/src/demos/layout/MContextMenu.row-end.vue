<script setup lang="ts">
import { reactive, ref } from 'vue'
import { Star } from '@lucide/vue'
import { useMastokLocale } from 'mastok'
import { MContextMenu } from 'mastok/layout'
import { icons, useDemoLayout } from './data/use-layout'
import './data/demo-box.css'

const t = (en: string, fr: string) => ({ en, fr })
const spec = {
  version: 1,
  zones: {},
  items: {
    copy: { type: 'action', icon: 'copy', label: t('Duplicate', 'Dupliquer') },
    hide: { type: 'action', icon: 'eye-off', label: t('Hide', 'Masquer') },
    fit: { type: 'action', icon: 'focus', label: t('Fit the view', 'Cadrer la vue') },
  },
  menus: { '*': ['copy', 'hide', 'fit'] },
}

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const host = ref<HTMLElement>()
const { layout } = useDemoLayout(host, spec)
const starred = reactive(new Set<string>(['copy']))
const toggle = (id?: string) => { if (id && !starred.delete(id)) starred.add(id) }

function openMenu(e: MouseEvent) {
  layout.value?.menu.open({ at: { x: e.clientX, y: e.clientY }, source: 'mouse', native: e })
}
</script>

<template>
  <div ref="host" class="mdemo mdemo--short g-dots" @contextmenu.prevent="openMenu">
    <div class="mdemo__tools">
      <button type="button" class="mdemo__btn" @click="openMenu">{{ tr('Open the menu', 'Ouvrir le menu') }}</button>
    </div>
    <p class="mdemo__note" role="status">{{ tr('Favourites', 'Favoris') }}: {{ starred.size }}</p>
    <MContextMenu v-if="layout" :layout="(layout as never)" :icons="icons">
      <template #row-end="{ item }">
        <button
          type="button"
          class="star"
          :data-keep="starred.has(item?.id ?? '') || undefined"
          :aria-pressed="starred.has(item?.id ?? '')"
          :aria-label="tr('Favourite', 'Favori')"
          @click="toggle(item?.id)"
        >
          <Star :size="14" :fill="starred.has(item?.id ?? '') ? 'currentColor' : 'none'" />
        </button>
      </template>
    </MContextMenu>
  </div>
</template>

<style scoped>
.star { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 8px; background: transparent; color: var(--muted-foreground); cursor: pointer; }
.star[aria-pressed='true'] { color: var(--primary); }
</style>
