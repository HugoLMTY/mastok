<template>
  <div v-for="(c, i) in CARDS" :key="i" class="s-o s-photo" :class="{ take: i === 1 && is('v-drag-source'), 's-lift': i === 1 && is('MDrag', 'v-drop-target') }" :style="cardAt(i)">
    <i :style="{ background: c }" /><b class="s-ln" />
  </div>
  <div v-for="(f, i) in fr ? ['Voyages', 'Travail', 'Famille'] : ['Travel', 'Work', 'Family']" :key="f" class="s-o s-folder" :class="{ over: i === 1 && is('v-drop-target'), wait: span('MDrag', 'v-drop-target') }" :style="at(436, 34 + i * 116, 172, 98)">
    <svg viewBox="0 0 24 20"><path d="M2 4a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" /></svg><b>{{ f }}</b><em>{{ count(i) }}</em>
  </div>
  <div class="s-o s-sheet s-sheet--card" :style="at(150, span('MMoveSheet', 'MMoveSheet:2') ? 100 : 420, 260, 188)">
    <b>{{ fr ? 'Déplacer vers…' : 'Move to…' }}</b>
    <p v-for="(f, i) in fr ? ['Voyages', 'Travail', 'Famille'] : ['Travel', 'Work', 'Family']" :key="f" class="s-choice" :class="{ on: i === (is('MMoveSheet') ? 0 : 2) }">{{ f }}</p>
    <span class="s-keys"><kbd>↑</kbd><kbd>↓</kbd><kbd>↵</kbd></span>
  </div>
  <Pointer :x="pointer[0]" :y="pointer[1]" :down="is('MDrag', 'v-drop-target')" :show="!span('MMoveSheet')" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import Pointer from '../Pointer.vue'
import { at } from '../beats'
import { useScene } from '../scene'

const { is, span, fr } = useScene()
const CARDS = ['var(--s-blue)', 'var(--primary)', 'var(--s-coral)', 'var(--s-mint)', 'var(--s-violet)', 'var(--s-blue)']
const slot = (n: number): [number, number] => [34 + (n % 3) * 124, 48 + Math.floor(n / 3) * 156]

function cardAt(i: number) {
  if (i === 1) {
    if (is('v-drag-source')) return at(...slot(1), 108, 136)
    if (is('MDrag')) return at(290, 110, 108, 136, { turn: 4 })
    if (is('v-drop-target')) return at(430, 128, 108, 136, { turn: 4, scale: 0.7 })
    return at(468, 130, 108, 136, { scale: 0.1, show: false })
  }
  // The places close up once the second card has left, then the first one.
  const first = is('MMoveSheet:3')
  if (i === 0 && first) return at(468, 246, 108, 136, { scale: 0.1, show: false })
  const closed = span('MFlipGroup') && i > 1 ? 1 : 0
  return at(...slot(i - closed - (first ? 1 : 0)), 108, 136)
}
const count = (i: number) => [8, span('v-drop-target:2') ? 5 : 4, is('MMoveSheet:3') ? 13 : 12][i]
const pointer = computed<[number, number]>(() => {
  if (is('v-drag-source')) return [214, 116]
  if (is('MDrag')) return [350, 178]
  if (is('v-drop-target')) return [474, 184]
  return is('v-drop-target:2') ? [510, 204] : [400, 330]
})
</script>
