<template>
  <nav class="s-trail" :aria-label="t.trail">
    <ol>
      <li>
        <a href="#/">
          <House :size="14" aria-hidden="true" />
          {{ t.trailHome }}
        </a>
      </li>
      <li v-for="(crumb, i) in crumbs" :key="crumb.path">
        <ChevronRight :size="14" aria-hidden="true" />
        <span v-if="i === crumbs.length - 1" aria-current="page">{{ crumb.name }}</span>
        <a v-else :href="`#/${crumb.path}`">{{ crumb.name }}</a>
      </li>
    </ol>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ChevronRight, House } from '@lucide/vue'
import { t } from './i18n'
import { trail } from './trail'

// A path is `entry/Name`, and the name is what the page's title shows.
const crumbs = computed(() => trail.value.trail.map((path) => ({ path, name: path.slice(path.indexOf('/') + 1) })))
</script>
