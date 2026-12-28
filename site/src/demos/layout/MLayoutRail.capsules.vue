<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { MLayout } from 'mastok/layout'
import { watchLayoutState } from 'gesture-os/layout/vue'
import { icons } from './data/use-layout'
import { act, t, useNewerLayout } from './data/use-newer-layout'

// "|" is a separator, a line inside a capsule. "~" is a spacer, the break between two capsules.
// The capsules are drawn because the zone `accepts` items.
const spec = {
  version: 1,
  zones: {
    left: { kind: 'rail', side: 'left', accepts: true, items: ['undo', '|', 'redo', '~', 'library', '|', 'details', '|', 'circuit', '~', 'frame', '|', 'photo'] },
  },
  items: {
    undo: act(t('Undo', 'Annuler'), 'undo-2', { compact: true }),
    redo: act(t('Redo', 'Rétablir'), 'redo-2', { compact: true }),
    library: { type: 'toggle', icon: 'library', label: t('Library', 'Bibliothèque'), short: t('Library', 'Biblio'), active: 'library' },
    details: { type: 'toggle', icon: 'info', label: t('Details', 'Détails'), active: 'details' },
    circuit: { type: 'toggle', icon: 'shield-check', label: t('Circuit', 'Circuit'), active: 'circuit' },
    frame: act(t('Recentre', 'Recentrer'), 'focus', { compact: true }),
    photo: act(t('Photo', 'Photo'), 'camera', { compact: true }),
  },
}

// One of the three named tiles is active; a tap on another moves it there.
const state = reactive({ library: true, details: false, circuit: false })
const host = ref<HTMLElement>()
const { layout, unsupported, needsNewer } = useNewerLayout(host, spec, { state: () => ({ ...state }) }, 'canPlaceMark')

watch(layout, (made) => {
  if (!made) return
  made.on('*:tap', ({ item }) => {
    if (!(item in state)) return false
    for (const key of Object.keys(state) as (keyof typeof state)[]) state[key] = key === item
    return true
  })
  watchLayoutState(() => ({ ...state }), made)
})
</script>

<template>
  <div ref="host" class="mdemo capsules g-dots">
    <MLayout v-if="layout" :layout="layout" :icons="icons" />
    <p v-if="unsupported" class="mdemo__note">{{ needsNewer() }}</p>
  </div>
</template>

<style scoped>
.capsules { height: 540px; }
</style>
