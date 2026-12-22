<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createApps } from 'gesture-os/apps'
import { createSpace, resolveSpaceProfile } from 'gesture-os/space'
import { useMastokLocale } from 'mastok'
import { MSpacePage } from 'mastok/space'
import { APPS, icons, registerApps } from './data/apps'
import { startPage } from './data/layout'

const locale = useMastokLocale()
const root = ref<HTMLElement | null>(null)

const apps = createApps()
registerApps(apps, locale)
watch(locale, (l) => APPS.forEach((a) => apps.update(a.id, { name: a.name[l as 'en' | 'fr'] })))

// The free profile of a large screen, with room for the six windows to stay live.
const DESKTOP = resolveSpaceProfile('desktop', { animated: 8, mounted: 8 })
const PHONE = resolveSpaceProfile('phone')
const space = createSpace({ apps, profile: DESKTOP, page: startPage(860, 560), view: { width: 860, height: 560 } })

// The page is controlled: the space proposes a new one, the app applies it.
let touched = false
space.on('commit', (e) => { touched = true; space.setPage(e.page) })

let observer: ResizeObserver
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry!.contentRect
    if (!width || !height) return
    const phone = width < 600
    space.setProfile(phone ? PHONE : DESKTOP)
    if (!touched) space.setPage(startPage(width, height, phone))
  })
  observer.observe(root.value!)
})
onBeforeUnmount(() => { observer.disconnect(); space.destroy(); apps.destroy() })
</script>

<template>
  <div ref="root" class="scene">
    <MSpacePage :space="space" :icons="icons" />
  </div>
</template>

<style scoped>
.scene {
  position: relative; overflow: hidden; width: 100%; height: var(--demo-h, 560px);
  background:
    radial-gradient(60% 70% at 0% 100%, color-mix(in srgb, var(--chart-5) 26%, transparent), transparent 70%),
    radial-gradient(60% 60% at 100% 0%, color-mix(in srgb, var(--chart-3) 22%, transparent), transparent 70%),
    var(--background);
}
</style>
