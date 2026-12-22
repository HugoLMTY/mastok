<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'
import { createPages } from 'gesture-os/pages'
import { useMastokLocale } from 'mastok'
import { MPages, MPagesNav } from 'mastok/pages'

const locale = useMastokLocale()
const list = () =>
  [['home', 'Home', 'Maison'], ['music', 'Music', 'Musique'], ['garden', 'Garden', 'Jardin']]
    .map(([id, en, fr]) => ({ id: id!, name: locale.value === 'fr' ? fr : en }))

// The controller owns the list, the current page and the drag. MPages only draws.
const pages = createPages({ pages: list() })
watch(locale, () => pages.setPages(list()))
onBeforeUnmount(() => pages.destroy())
</script>

<template>
  <div class="demo">
    <MPages :pages="pages">
      <template #default="{ page, index, active }">
        <div class="page" :style="{ '--tint': `var(--chart-${index + 3})` }">
          <h3>{{ page.name }}</h3>
          <p>{{ active ? (locale === 'fr' ? 'Glissez pour changer de page' : 'Drag to change page') : '' }}</p>
        </div>
      </template>
    </MPages>
    <MPagesNav class="nav" :pages="pages" />
  </div>
</template>

<style scoped>
.demo { position: relative; width: 100%; height: 320px; overflow: hidden; }
.page { height: 100%; display: grid; place-content: center; text-align: center; color: var(--foreground); background: color-mix(in srgb, var(--tint) 24%, var(--background)); }
.nav { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); }
h3 { margin: 0; font-size: 28px; }
p { margin: 8px 0 0; color: var(--muted-foreground); }
</style>
