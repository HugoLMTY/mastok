<template>
  <article class="s-page">
    <p class="s-label">{{ entryOf(page.entry).path }}<template v-if="page.kind !== 'component'"> · {{ page.kind === 'directive' ? t.directive : t.functions }}</template></p>
    <h1>{{ page.name }}</h1>
    <p class="s-lead"><Inline :text="tr(page.summary)" /></p>

    <div class="s-line">
      <pre tabindex="0"><code v-html="highlight(page.importLine)" /></pre>
      <CopyButton :text="page.importLine" />
    </div>

    <section v-if="page.demos.length" class="s-demos" :aria-label="t.demos">
      <DemoCard v-for="demo in page.demos" :key="demo.id" :page="page" :demo="demo" />
    </section>

    <ApiSection v-if="entry" :entry="entry" :name="page.name" />
    <FunctionSection v-if="page.kind === 'function'" :page="page" />

    <section v-if="related.length" class="s-related">
      <h2>{{ t.related }}</h2>
      <ul>
        <li v-for="other in related" :key="other.name">
          <a class="s-btn" :href="hrefOf(other)">{{ other.name }}</a>
        </li>
      </ul>
    </section>

    <p>
      <a class="s-doc" :href="`${REPOSITORY}/blob/main/docs/${page.doc}`" target="_blank" rel="noopener">
        {{ t.technical }}
        <ExternalLink :size="15" aria-hidden="true" />
      </a>
    </p>

    <nav class="s-pager" data-trail-jump :aria-label="`${t.previous} / ${t.next}`">
      <a v-if="previous" class="s-pager__prev" :href="hrefOf(previous)" rel="prev">
        <span>← {{ t.previous }}</span>
        <strong>{{ previous.name }}</strong>
      </a>
      <a v-if="next" class="s-pager__next" :href="hrefOf(next)" rel="next">
        <span>{{ t.next }} →</span>
        <strong>{{ next.name }}</strong>
      </a>
    </nav>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ExternalLink } from '@lucide/vue'
import ApiSection from './ApiSection.vue'
import CopyButton from './CopyButton.vue'
import DemoCard from './DemoCard.vue'
import FunctionSection from './FunctionSection.vue'
import Inline from './Inline.vue'
import { highlight } from './highlight'
import { t, tr } from './i18n'
import { api, entryOf, hrefOf, pageByName, pages, type Page } from './registry'
import { REPOSITORY } from './repository'

const props = defineProps<{ page: Page }>()

const entry = computed(() => (props.page.kind === 'component' ? api.components[props.page.name] : undefined))
const related = computed(() => (props.page.related ?? []).flatMap((name) => pageByName.get(name) ?? []))
const index = computed(() => pages.findIndex((p) => p.name === props.page.name))
const previous = computed(() => pages[index.value - 1])
const next = computed(() => pages[index.value + 1])
</script>
