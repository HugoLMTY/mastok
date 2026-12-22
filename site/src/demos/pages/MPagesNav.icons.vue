<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { createPages } from 'gesture-os/pages'
import { House, Music, Sprout } from '@lucide/vue'
import { useMastokLocale } from 'mastok'
import { MPagesNav } from 'mastok/pages'

const ICONS = { house: House, music: Music, sprout: Sprout }
const icons = (name: string) => ICONS[name as keyof typeof ICONS]

// Three pages with an icon, one without: it shows its initials.
const locale = useMastokLocale()
const list = () => {
  const fr = locale.value === 'fr'
  return [
    { id: 'home', name: fr ? 'Maison' : 'Home', icon: 'house' },
    { id: 'music', name: fr ? 'Musique' : 'Music', icon: 'music' },
    { id: 'garden', name: fr ? 'Jardin' : 'Garden', icon: 'sprout' },
    { id: 'attic', name: fr ? 'Grenier' : 'Attic' },
  ]
}
const pages = createPages({ pages: list() })
watch(locale, () => pages.setPages(list()))
const current = shallowRef(pages.current)
const off = pages.on('change', () => (current.value = pages.current))
const position = computed(() => `${pages.list.findIndex((p) => p.id === current.value) + 1} / ${pages.list.length}`)
onBeforeUnmount(() => { off(); pages.destroy() })
</script>

<template>
  <div class="demo">
    <!-- The bar places nothing by itself: it sits wherever you put it. -->
    <MPagesNav :pages="pages" :icons="icons">
      <template #after>
        <span class="count">{{ position }}</span>
      </template>
    </MPagesNav>
  </div>
</template>

<style scoped>
.demo { display: grid; place-items: center; width: 100%; height: 130px; }
.count { padding: 0 12px; color: var(--muted-foreground); font-size: 13px; font-variant-numeric: tabular-nums; }
</style>
