<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { createApps } from 'gesture-os/apps'
import { createSpace, resolveSpaceProfile, type SpacePage } from 'gesture-os/space'
import { useMastokLocale } from 'mastok'
import { MSpaceDrawer } from 'mastok/space'

const locale = useMastokLocale()
const apps = createApps()
const fr = locale.value === 'fr'
for (const [id, name] of [['recipe', fr ? 'Recette' : 'Recipe'], ['journal', 'Journal'], ['timer', fr ? 'Minuteur' : 'Timer']]) {
  apps.register({ id: id!, name: name!, mount: () => ({ unmount() {} }) })
}
const win = (app: string) => ({ id: app, kind: 'window', app, width: 300, height: 200, at: { to: 'page', corner: 'top-left', x: 0, y: 0 } })
const space = createSpace({
  apps,
  page: { v: 1, elements: [win('journal'), win('recipe')] } as SpacePage,
  profile: resolveSpaceProfile('phone'),
  view: { width: 360, height: 420 },
})
space.on('commit', (e) => space.setPage(e.page))
onBeforeUnmount(() => { space.destroy(); apps.destroy() })

const open = ref(true)
</script>

<template>
  <div class="demo">
    <!-- On its own here. MSpacePage adds it by itself on a phone profile (`drawer="auto"`). -->
    <p>{{ locale === 'fr' ? 'Tirez la poignée, ou touchez-la.' : 'Pull the handle, or tap it.' }}</p>
    <MSpaceDrawer v-model:open="open" :space="space" />
  </div>
</template>

<style scoped>
.demo { position: relative; width: min(100%, 360px); height: 420px; margin-inline: auto; overflow: hidden; border: 1px solid var(--border); border-radius: 24px; background: var(--muted); }
p { margin: 24px; text-align: center; color: var(--muted-foreground); }
</style>
