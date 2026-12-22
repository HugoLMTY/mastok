<template>
  <div class="s-page s-home">
    <h1>mastok</h1>
    <p class="s-lead">
      {{ locale === 'fr'
        ? 'Des composants Vue 3 pour fenêtres, menus, pages et écrans partagés : mastok les dessine avec les variables de votre thème, gesture-os pilote les gestes.'
        : 'Vue 3 components for windows, menus, pages and shared screens: mastok draws them with your theme variables, gesture-os drives the gestures.' }}
    </p>

    <h2 class="s-label">{{ t.install }}</h2>
    <div class="s-line">
      <pre tabindex="0"><code>{{ INSTALL }}</code></pre>
      <CopyButton :text="INSTALL" />
    </div>

    <h2 class="s-label">{{ t.components }}</h2>
    <ul class="s-grid">
      <li v-for="group in groups" :key="group.id" class="s-card">
        <h3>{{ group.path }}</h3>
        <p>{{ tr(group.summary) }}</p>
        <ul v-if="group.pages.length" class="s-card__links">
          <li v-for="page in group.pages" :key="page.name">
            <a :href="hrefOf(page)">{{ page.name }}</a>
          </li>
        </ul>
        <p v-else class="s-card__soon">{{ t.soon }}</p>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import CopyButton from './CopyButton.vue'
import { t, tr } from './i18n'
import { locale } from './prefs'
import { grouped, hrefOf, pages } from './registry'
import { INSTALL } from './repository'

const groups = grouped(pages)
</script>
