<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useLayoutArrange, type LayoutArrange, type LayoutMove } from 'mastok/layout'
import { icons } from './data/use-layout'
import { act, t, useNewerLayout } from './data/use-newer-layout'

const spec = {
  version: 1,
  // The application draws this zone itself. `accepts` lets it take what is dropped.
  zones: { toolbar: { kind: 'dock', accepts: true, items: ['move', 'rotate'] } },
  items: {
    move: act(t('Move', 'Déplacer'), 'move'),
    rotate: act(t('Rotate', 'Tourner'), 'rotate-3d'),
    scale: act(t('Scale', 'Échelle'), 'scaling'),
    ruler: act(t('Measure', 'Mesurer'), 'ruler'),
    remove: act(t('Delete', 'Supprimer'), 'trash-2'),
  },
}
const commands = ['move', 'rotate', 'scale', 'ruler', 'remove']

const host = ref<HTMLElement>()
const { layout, unsupported, tr, needsNewer } = useNewerLayout(host, spec)
const arrange = shallowRef<LayoutArrange>()
const version = ref(0)
const message = ref('')
let unsubscribe: (() => void) | undefined

watch(layout, (made) => {
  if (!made) return
  unsubscribe = made.subscribe(() => { version.value++ })
  arrange.value = useLayoutArrange(made, {
    // The application's own rule: deleting stays a menu command.
    place: (move: LayoutMove) => {
      if (move.item !== 'remove') return true
      message.value = tr('Delete does not go in the toolbar.', 'Supprimer ne va pas dans la barre d’outils.')
      return false
    },
    arranged: (move) => { message.value = `${move.item} → ${move.to ?? tr('removed', 'retiré')}` },
  })
})
onBeforeUnmount(() => {
  arrange.value?.stop()
  unsubscribe?.()
})

const item = (id: string) => (void version.value, layout.value!.item(id)!)
const inToolbar = computed(() => {
  void version.value
  const zone = layout.value?.view().zones.find((z) => z.id === 'toolbar')
  return zone?.entries.flatMap((e) => (e.type === 'item' ? [e.item] : [])) ?? []
})
const over = computed(() => arrange.value?.drag.value?.over ?? null)
/** The toolbar's tiles, with a gap where the one in the hand would land. */
const tiles = computed(() => {
  const list: (string | null)[] = inToolbar.value.map((i) => i.id)
  const held = arrange.value?.drag.value?.item?.id
  if (over.value && held) {
    const others = list.filter((id) => id !== held)
    const before = others[over.value.slot]
    list.splice(before ? list.indexOf(before) : list.length, 0, null)
  }
  return list
})
</script>

<template>
  <div ref="host" class="mdemo mdemo--short g-dots">
    <template v-if="layout && arrange">
      <div class="commands">
        <button v-for="id in commands" :key="id" type="button" class="mdemo__btn command" v-bind="arrange.sourceAttrs(id, null)">
          <component :is="icons(item(id).icon)" :size="14" />{{ item(id).label }}
        </button>
      </div>
      <div class="toolbar" :class="{ over }" v-bind="arrange.targetAttrs('toolbar')">
        <template v-for="id in tiles" :key="id ?? 'gap'">
          <span v-if="id === null" class="gap" />
          <button v-else type="button" class="mdemo__btn command" :data-ml-item="id" v-bind="arrange.sourceAttrs(id, 'toolbar')">
            <component :is="icons(item(id).icon)" :size="14" />{{ item(id).label }}
          </button>
        </template>
      </div>
    </template>
    <p class="status" role="status">{{ unsupported ? needsNewer() : message }}</p>
  </div>
</template>

<style scoped>
.commands { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; padding: 18px 12px 0; }
.toolbar {
  position: absolute;
  bottom: 16px;
  left: 16px;
  right: 16px;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  min-height: 52px;
  align-items: center;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--card);
}
.toolbar.over { border: 1.5px dashed var(--primary); }
.command { display: inline-flex; align-items: center; gap: 6px; cursor: grab; touch-action: none; user-select: none; }
.gap { width: 64px; height: 32px; border: 1.5px dashed var(--border); border-radius: 8px; }
.status { position: absolute; top: 50%; left: 16px; right: 16px; margin: 0; text-align: center; font-size: 13px; color: var(--muted-foreground); }
</style>
