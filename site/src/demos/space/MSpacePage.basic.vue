<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import { createApps } from 'gesture-os/apps'
import { createSpace, resolveSpaceProfile, type SpacePage } from 'gesture-os/space'
import { useMastokLocale } from 'mastok'
import { MSpacePage } from 'mastok/space'

const fr = useMastokLocale().value === 'fr'
const APPS = [
  { id: 'recipe', name: fr ? 'Recette' : 'Recipe', text: fr ? 'Farine, eau, sel, temps.' : 'Flour, water, salt, time.' },
  { id: 'journal', name: 'Journal', text: fr ? 'Tomates plantées aujourd’hui.' : 'Planted the tomatoes today.' },
]
const apps = createApps()
for (const { id, name, text } of APPS) {
  apps.register({
    id,
    name,
    mount(el) {
      el.innerHTML = `<p style="margin:14px">${text}</p>`
      return { unmount: () => el.replaceChildren() }
    },
  })
}

const at = (x: number, y: number) => ({ to: 'page' as const, corner: 'top-left' as const, x, y })
const page = {
  v: 1,
  elements: [
    { id: 'one', kind: 'window', app: 'recipe', width: 240, height: 180, at: at(16, 16) },
    { id: 'two', kind: 'window', app: 'journal', width: 260, height: 200, at: at(80, 140) },
  ],
} as SpacePage

const space = createSpace({ apps, page, profile: resolveSpaceProfile('desktop'), view: { width: 600, height: 380 } })
// Controlled: the space proposes a new page, the app applies it (and would save it here).
space.on('commit', (e) => space.setPage(e.page))
onBeforeUnmount(() => { space.destroy(); apps.destroy() })
</script>

<template>
  <div class="demo">
    <MSpacePage :space="space" />
  </div>
</template>

<style scoped>
.demo { position: relative; width: 100%; height: 380px; overflow: hidden; background: var(--muted); color: var(--foreground); }
</style>
