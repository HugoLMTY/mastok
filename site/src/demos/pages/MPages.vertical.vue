<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import { createPages } from 'gesture-os/pages'
import { useMastokLocale } from 'mastok'
import { MPages } from 'mastok/pages'

const locale = useMastokLocale()
const pages = createPages({ pages: [{ id: 'one' }, { id: 'two' }, { id: 'three' }] })
onBeforeUnmount(() => pages.destroy())
</script>

<template>
  <div class="demo">
    <!-- `axis="y"`: one page under the other. `keep-mounted="false"`: only the current page and its neighbours exist. -->
    <MPages :pages="pages" axis="y" :keep-mounted="false" :ms="600">
      <template #default="{ index }">
        <div class="page" :style="{ '--tint': `var(--chart-${index + 2})` }">{{ index + 1 }}</div>
      </template>
    </MPages>
    <div class="buttons">
      <button type="button" @click="pages.prev()">{{ locale === 'fr' ? 'Précédente' : 'Previous' }}</button>
      <button type="button" @click="pages.next()">{{ locale === 'fr' ? 'Suivante' : 'Next' }}</button>
    </div>
  </div>
</template>

<style scoped>
.demo { position: relative; width: 100%; height: 280px; overflow: hidden; }
.page { height: 100%; display: grid; place-items: center; font-size: 64px; font-weight: 700; color: var(--foreground); background: color-mix(in srgb, var(--tint) 24%, var(--background)); }
.buttons { position: absolute; right: 12px; bottom: 12px; display: flex; gap: 8px; }
button { min-height: 44px; padding: 0 16px; border: 1px solid var(--border); border-radius: 22px; background: var(--card); color: var(--foreground); font: inherit; cursor: pointer; }
</style>
