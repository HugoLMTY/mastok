<template>
  <nav class="s-list" :aria-label="t.components">
    <p v-if="query && !matches.length && !typeMatches.length" class="s-list__none" role="status">{{ t.noResult }}</p>
    <section v-for="group in groups" :key="group.id">
      <h2 class="s-list__group">
        {{ group.path }} <span class="s-count">{{ group.pages.length + group.types.length }}</span>
      </h2>
      <ul>
        <li v-for="page in group.pages" :key="page.name">
          <a :href="hrefOf(page)" :aria-current="page.name === current ? 'page' : undefined">{{ page.name }}</a>
        </li>
        <li v-for="type in group.types" :key="type.name">
          <a class="s-list__type" :href="hrefOf(type)" :aria-current="type.name === current ? 'page' : undefined">{{ type.name }}</a>
        </li>
      </ul>
    </section>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { t } from './i18n'
import { grouped, hrefOf } from './registry'
import { route } from './route'
import { matches, query, typeMatches } from './search'

const groups = computed(() => grouped(matches.value, typeMatches.value).filter((g) => g.pages.length || g.types.length))
const current = computed(() => {
  if (route.value.view === 'component') return route.value.page.name
  return route.value.view === 'type' ? route.value.type.name : ''
})
</script>
