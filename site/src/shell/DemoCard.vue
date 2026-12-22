<template>
  <article class="s-demo" :aria-labelledby="`${uid}-title`">
    <header class="s-demo__head">
      <h3 :id="`${uid}-title`">{{ tr(demo.title) }}</h3>
      <p v-if="demo.note"><Inline :text="tr(demo.note)" /></p>
    </header>

    <div class="s-demo__stage" :class="{ 's-demo__stage--frame': demo.kind === 'stage' }">
      <!-- A new frame per address: changing `src` in place would add a history entry. -->
      <iframe
        v-if="demo.kind === 'stage'"
        :key="address"
        :src="address"
        :title="`${page.name}: ${tr(demo.title)}`"
        loading="lazy"
        :style="{ height: `${demo.height ?? 520}px` }"
      />
      <div v-else class="s-demo__live" :style="demo.height ? { height: `${demo.height}px` } : undefined">
        <DemoBoundary :load="demoComponent(page, demo.id)" />
      </div>
    </div>

    <footer class="s-demo__tools">
      <button v-if="hasCode" type="button" class="s-btn s-btn--quiet" :aria-expanded="open" :aria-controls="`${uid}-code`" @click="toggle">
        <CodeXml :size="16" aria-hidden="true" />
        {{ t.code }}
      </button>
      <a class="s-btn s-btn--quiet s-demo__alone" :href="address" target="_blank" rel="noopener">
        {{ t.alone }}
        <ExternalLink :size="15" aria-hidden="true" />
      </a>
    </footer>
    <div v-if="hasCode" v-show="open" :id="`${uid}-code`">
      <CodeBlock v-if="code !== null" :code="code" />
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { CodeXml, ExternalLink } from '@lucide/vue'
import type { LiveDemo, StageDemo } from '../contract'
import CodeBlock from './CodeBlock.vue'
import DemoBoundary from './DemoBoundary.vue'
import Inline from './Inline.vue'
import { t, tr } from './i18n'
import { locale, theme } from './prefs'
import { demoComponent, demoSource, demoStem, type Page } from './registry'

const props = defineProps<{ page: Page; demo: LiveDemo | StageDemo }>()
const uid = useId()
const open = ref(false)
const source = ref<string | null>(null)

const address = computed(() => {
  const demo = props.demo
  const target = demo.kind === 'stage' ? `demo=${demo.stage}` : `live=${props.page.entry}/${demoStem(props.page, demo.id)}`
  // The playground reads `theme=light` too.
  const light = theme.value !== 'light' ? '' : demo.kind === 'stage' ? '&light&theme=light' : '&light'
  return `./stage.html?${target}&locale=${locale.value}${light}`
})

const hasCode = computed(() => (props.demo.kind === 'stage' ? !!props.demo.code : !!demoSource(props.page, props.demo.id)))
const code = computed(() => (props.demo.kind === 'stage' ? (props.demo.code ?? null) : source.value))

async function toggle() {
  open.value = !open.value
  if (open.value && props.demo.kind === 'live' && source.value === null) {
    source.value = ((await demoSource(props.page, props.demo.id)?.()) ?? '').trimEnd()
  }
}
</script>
