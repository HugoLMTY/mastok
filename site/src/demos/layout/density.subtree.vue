<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
import { MContextMenu, MLayout, provideMastokDensity, useMastokDensity } from 'mastok/layout'
import { icons } from './data/use-layout'
import { act, t, useNewerLayout } from './data/use-newer-layout'

const spec = {
  version: 1,
  zones: {
    bar: { kind: 'menubar', items: ['edit'] },
    bottom: { kind: 'dock', items: ['undo', 'redo'] },
  },
  items: {
    edit: { type: 'menu', label: t('Edit', 'Édition'), items: ['undo', 'redo'] },
    undo: act(t('Undo', 'Annuler'), 'undo-2', { key: 'Mod+Z' }),
    redo: act(t('Redo', 'Rétablir'), 'redo-2', { key: 'Shift+Mod+Z' }),
  },
}

const host = ref<HTMLElement>()
const { layout, unsupported, tr, needsNewer } = useNewerLayout(host, spec)

// Everything below this component gets the density, with no prop.
const compact = ref(true)
provideMastokDensity(() => (compact.value ? 'compact' : 'comfortable'))

// A component of its own: it reads what was provided above it.
const Readout = defineComponent({
  setup() {
    const density = useMastokDensity()
    return () => h('output', `useMastokDensity() → '${density.value}'`)
  },
})
</script>

<template>
  <div ref="host" class="mdemo mdemo--short g-dots">
    <template v-if="layout">
      <MLayout :layout="layout" :icons="icons" />
      <MContextMenu :layout="layout" :icons="icons" />
      <div class="mdemo__tools">
        <button type="button" class="mdemo__btn" :aria-pressed="compact" @click="compact = !compact">{{ tr('Compact', 'Compact') }}</button>
      </div>
    </template>
    <p class="mdemo__note"><template v-if="unsupported">{{ needsNewer() }}</template><Readout v-else /></p>
  </div>
</template>
