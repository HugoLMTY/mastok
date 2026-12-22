<!--
  MPresence — the convenience wrapper of a shared view: the other people's cursors (`MPresenceCursors`) and the follow
  banner (`MPresenceFollowBar`), and the texts provided to every presence piece below it (an `MPresenceAvatars` placed in the
  slot picks them up). Put it in a positioned container: both pieces are absolutely positioned over it.

  Props   presence (required)  texts  space  canvas (a gesture-os `PlaceCanvas`: its `space` is the space of the cursors, pings and chat
          unless `space` is given too)  map (given to `MPresenceCursors`)  hideAfter  followPlacement ('top' | 'bottom', default 'top')
          pings (a pings object, `createPings({ presence })`: a mark on the view for each ping, `MPresencePings`)
          pingShortcut (key that pings at the pointer, default '!', false for none)  pingMiddleClick (default true)  pingModClick (⌘ + click, Ctrl + click off Apple devices; default true)  pingDisabled
          chat (a cursor chat, `createCursorChat({ presence })`: other people's messages become bubbles on their cursor and
          `MCursorChat` is drawn for mine)  chatShortcut (key that opens it, default '/', false for none)  chatDisabled
  Event   ping-pick (a ping's mark or chip was clicked: centre the view on `ping.at`)
  Method  ping(at?) — `MPresencePings.ping(at?)`
          openChat(at?) — `MCursorChat.open(at?)`
          refresh() — `MPresenceCursors.refresh()`: places the shown cursors again with the current `map` (call it when the
          projection changed, e.g. on every camera frame)
  Slot    default
-->
<template>
  <MPresenceCursors ref="cursors" :presence="presence" :space="spaceOf" :map="map" :hide-after="hideAfter" :chat="chat ?? null" />
  <MPresencePings
    v-if="pings"
    ref="pingsEl"
    :presence="presence"
    :pings="pings"
    :space="spaceOf"
    :map="map"
    :shortcut="pingShortcut"
    :middle-click="pingMiddleClick"
    :mod-click="pingModClick"
    :disabled="pingDisabled"
    @pick="(p) => emit('ping-pick', p)"
  />
  <MCursorChat v-if="chat" ref="chatInput" :chat="chat" :presence="presence" :shortcut="chatShortcut" :disabled="chatDisabled" />
  <MPresenceFollowBar :presence="presence" :placement="followPlacement" />
  <slot />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import MCursorChat from './MCursorChat.vue'
import MPresenceCursors from './MPresenceCursors.vue'
import MPresencePings from './MPresencePings.vue'
import MPresenceFollowBar from './MPresenceFollowBar.vue'
import { provideMPresenceTexts, type MPresenceTexts } from './texts'
import type { CursorChatLike, CursorMap, PingLike, PingPointLike, PingsLike, PlaceCanvasLike, PresenceLike } from './types'

const props = withDefaults(defineProps<{
  presence: PresenceLike
  texts?: Partial<MPresenceTexts>
  space?: string
  canvas?: PlaceCanvasLike | null
  map?: CursorMap
  hideAfter?: number
  followPlacement?: 'top' | 'bottom'
  chat?: CursorChatLike | null
  chatShortcut?: string | false
  chatDisabled?: boolean
  pings?: PingsLike | null
  pingShortcut?: string | false
  pingMiddleClick?: boolean
  pingModClick?: boolean
  pingDisabled?: boolean
}>(), { chatShortcut: '/', pingShortcut: '!', pingMiddleClick: true, pingModClick: true })

const emit = defineEmits<{ 'ping-pick': [ping: PingLike] }>()

provideMPresenceTexts(() => props.texts ?? {})

/** The space of the cursors, pings and chat: `space` when given, else the canvas's (`canvas.space`), else none. */
const spaceOf = computed(() => props.space ?? props.canvas?.space)

const cursors = ref<InstanceType<typeof MPresenceCursors> | null>(null)
const chatInput = ref<InstanceType<typeof MCursorChat> | null>(null)
const pingsEl = ref<InstanceType<typeof MPresencePings> | null>(null)
defineExpose({
  refresh: () => { cursors.value?.refresh(); pingsEl.value?.refresh() },
  ping: (at?: PingPointLike) => pingsEl.value?.ping(at) ?? null,
  openChat: (at?: { x: number; y: number }) => chatInput.value?.open(at),
})
</script>
