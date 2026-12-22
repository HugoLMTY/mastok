<!-- One family of components: its animated scene, and the links to its pages. A link under the pointer plays its component. -->
<template>
  <section class="s-family" :aria-labelledby="`family-${group.id}`">
    <div ref="root" class="s-scene">
      <div class="s-scene__stage" aria-hidden="true">
        <div class="s-stage" :class="{ 's-stage--still': still }"><component :is="scene" /></div>
      </div>
      <div class="s-scene__foot">
        <span class="s-scene__name" aria-hidden="true">{{ current }}</span>
        <span class="s-scene__steps" aria-hidden="true">
          <i v-for="name in names" :key="name" :class="{ on: name === current }" />
        </span>
        <button v-if="!still" type="button" class="s-btn s-btn--quiet" :aria-label="paused ? t.play : t.pause" :title="paused ? t.play : t.pause" @click="paused = !paused">
          <Play v-if="paused" :size="16" aria-hidden="true" />
          <Pause v-else :size="16" aria-hidden="true" />
        </button>
      </div>
    </div>

    <div class="s-family__text">
      <p class="s-label">{{ group.path }}</p>
      <h2 :id="`family-${group.id}`">{{ tr(group.title) }}</h2>
      <p class="s-family__summary">{{ tr(group.summary) }}</p>
      <ul class="s-chips">
        <li v-for="page in group.pages" :key="page.name">
          <a
            :href="hrefOf(page)"
            :class="{ on: page.name === current }"
            @pointerenter="hold(page.name)"
            @pointerleave="release"
            @focus="hold(page.name)"
            @blur="release"
          >{{ page.name }}</a>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup lang="ts">
import { provide, ref, type Component } from 'vue'
import { Pause, Play } from '@lucide/vue'
import { t, tr } from '../shell/i18n'
import { hrefOf, type grouped } from '../shell/registry'
import { CLOCK, nameOf, paused, still, useBeats, type Score } from './beats'

const props = defineProps<{ group: ReturnType<typeof grouped>[number]; scene: Component; score: Score }>()

const root = ref<HTMLElement>()
const { current, clock, hold, release } = useBeats(props.score, root)
const names = [...new Set(props.score.beats.map(nameOf))]
provide(CLOCK, clock)
</script>
