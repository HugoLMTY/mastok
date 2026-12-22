<template>
  <div class="s-o s-board" :style="at(follow ? -70 : 0, follow ? -46 : 0, 720, 460)">
    <div v-for="(n, i) in NOTES" :key="i" class="s-o s-note" :style="[at(n[0], n[1], 112, 84, { turn: n[2] }), { background: n[3] }]"><i class="s-ln" /><i class="s-ln" style="width: 60%" /></div>
    <svg class="s-o" viewBox="0 0 720 460" :style="at(0, 0, 720, 460)"><path class="s-stroke" d="M182 140c60 0 60 60 118 60M412 210c70 0 60-70 118-70M356 244c0 50 40 60 90 66" /></svg>
  </div>
  <i class="s-o s-ping" :class="{ on: is('MPresencePings', 'MPresence') }" :style="at(470, 250, 0, 0, { show: is('MPresencePings', 'MPresence') })"><i /><i /><i /></i>
  <Pointer name="Ada" color="var(--s-coral)" :x="ada[0]" :y="ada[1]" />
  <Pointer name="Lin" color="var(--s-blue)" :x="lin[0]" :y="lin[1]" />
  <div class="s-o s-say" :style="at(ada[0] + 18, ada[1] + 40, undefined, undefined, { show: chat, scale: chat ? 1 : 0.7 })">{{ is('MCursorChat') ? (fr ? 'et si…' : 'what if…') : (fr ? 'et si on commençait ici ?' : 'what if we start here?') }}</div>
  <div class="s-o s-avatars" :style="at(498, 16, 126, 38)">
    <i style="background: var(--s-coral)">A</i><i style="background: var(--s-blue)" :class="{ on: is('MPresenceAvatars') }">L</i><i class="me">M</i>
  </div>
  <div class="s-o s-menu" :style="at(480, 62, 144, 78, { show: is('MPresenceAvatars'), scale: is('MPresenceAvatars') ? 1 : 0.8 })">
    <p class="on">{{ fr ? 'Suivre Lin' : 'Follow Lin' }}</p><p>{{ fr ? 'Lecture seule' : 'View only' }}</p>
  </div>
  <div class="s-o s-followed" :style="at(0, 0, 640, 400, { show: follow })" />
  <div class="s-o s-banner" :style="at(210, follow ? 346 : 420, 220, 36)">{{ fr ? 'Vous suivez Lin' : 'Following Lin' }}<b>{{ fr ? 'Arrêter' : 'Stop' }}</b></div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import Pointer from '../Pointer.vue'
import { at } from '../beats'
import { useScene } from '../scene'

const { is, fr } = useScene()
const NOTES: [number, number, number, string][] = [
  [70, 96, -3, 'var(--primary)'], [300, 160, 2, 'var(--card)'], [530, 96, -2, 'var(--card)'], [446, 280, 3, 'var(--primary)'], [110, 270, 2, 'var(--card)'],
]
const follow = computed(() => is('MPresenceFollowBar', 'MPresence'))
const chat = computed(() => is('MCursorChat', 'MCursorChat:2', 'MPresence'))
const ada = computed<[number, number]>(() => (is('MPresenceCursors') ? [90, 60] : is('MPresenceCursors:2') ? [230, 120] : is('MPresence') ? [120, 170] : [210, 250]))
const lin = computed<[number, number]>(() => {
  if (is('MPresenceCursors')) return [520, 320]
  if (is('MPresencePings')) return [470, 250]
  if (is('MPresenceAvatars')) return [430, 210]
  return follow.value ? [420, 210] : [420, 160]
})
</script>
