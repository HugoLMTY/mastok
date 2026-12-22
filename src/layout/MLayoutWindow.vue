<!--
  Internal. One floating window of a `panels` zone: an `MFloat` whose id is the item's panel, whose title and icon are the
  item's, and whose content is the app's slot `#panel-<id>` (or `#panel` with `{ id, item }`). It also says what the user
  did to the window, as the layout's window gestures of the item (`<item>:open`, `close`, `collapse`, `move`, `pin`,
  `opacity`), for `layout.on(...)` and the bindings.
-->
<template>
  <MFloat
    ref="float"
    :id="panelId"
    :title="item.label"
    :color="floatColor"
    v-bind="options"
    @close="onClose"
    @change="send('move')"
    @update:open="onOpen"
  >
    <template #icon><MLayoutIcon :name="item.icon" :label="item.label" :size="15" :icons="icons" /></template>
    <SlotRender v-if="content" :slot="content" :args="{ id: panelId, item }" />
  </MFloat>
</template>

<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import type { ItemView, LayoutGesture } from 'gesture-os/layout'
import type { PanelState } from 'gesture-os/panels'
import { layoutKey } from 'gesture-os/layout/vue'
import MFloat from '../MFloat.vue'
import SlotRender from './SlotRender'
import { MLayoutIcon, type MLayoutIconResolver } from './icons'
import { layoutSlotsKey, panelOptionsKey } from './shared'

const props = defineProps<{ item: ItemView; zone: string; icons?: MLayoutIconResolver }>()
const layout = inject(layoutKey)!
const slots = inject(layoutSlotsKey, null)
const panelOptions = inject(panelOptionsKey, null)

const panelId = computed(() => props.item.panel ?? props.item.id)
const content = computed(() => slots?.[`panel-${panelId.value}`] ?? slots?.panel)
const options = computed(() => ({ ...panelOptions?.().defaults, ...panelOptions?.().byId?.[panelId.value] }))
const floatColor = computed(() => (['success', 'warning', 'danger'] as const).find((c) => c === props.item.color))

const float = ref<InstanceType<typeof MFloat> | null>(null)
function send(gesture: LayoutGesture) {
  layout.emit(props.item.id, gesture, { source: 'layout', zone: props.zone })
}
const onClose = () => send('close')
// `update:open` fires for every change of the collapsed state, whoever caused it.
const onOpen = () => send('collapse')

// What MFloat does not say itself: shown after being hidden, pinned, opacity (not on mount).
const state = computed(() => (float.value as unknown as { state?: PanelState } | null)?.state)
watch(
  () => state.value?.visible,
  (visible, was) => {
    if (was === false && visible === true) send('open')
  },
)
watch(() => state.value?.pinned, (v, was) => v !== undefined && was !== undefined && send('pin'))
watch(() => state.value?.opacity, (v, was) => v !== undefined && was !== undefined && send('opacity'))
</script>
