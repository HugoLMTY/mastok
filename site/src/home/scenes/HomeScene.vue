<template>
  <div class="s-o s-wall g-dots" :style="at(0, 0, 640, 400)" />
  <div v-for="(p, i) in 2" :key="p" class="s-o s-homepage" :class="{ card: over }" :style="pageAt(i)">
    <template v-if="i === 0">
      <div v-for="tile in tiles" :key="tile.id" class="s-o s-tile" :class="tile.id" :style="cell(tile.at)">
        <template v-if="tile.id === 'clock'"><b>14:42</b><i class="s-ln" style="width: 60%" /></template>
        <svg v-else-if="tile.id === 'sun'" viewBox="0 0 40 40"><circle cx="20" cy="20" r="8" /><path d="M20 4v5M20 31v5M4 20h5M31 20h5M9 9l3 3M28 28l3 3M31 9l-3 3M12 28l-3 3" /></svg>
        <template v-else-if="tile.id === 'agenda'"><i v-for="(w, k) in [40, 86, 70, 80]" :key="k" class="s-ln" :style="{ width: `${w}%` }" /></template>
        <svg v-else-if="tile.id === 'lamp'" viewBox="0 0 40 40"><path d="M13 6h14l6 14H7zM20 20v13M13 34h14" /></svg>
        <svg v-else viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M0 30l16-10 16 6 18-18 18 12 14-8 18 6" /></svg>
      </div>
    </template>
    <template v-else>
      <i v-for="(c, k) in ICONS" :key="k" class="s-o s-appicon" :style="[at(26 + (k % 4) * 116, 24 + Math.floor(k / 4) * 116, 78, 78), { background: c }]" />
    </template>
  </div>
  <div class="s-o s-zone" :style="at(532, 120, 80, 154, { show: over, scale: over ? 1 : 0.8 })"><span>+</span></div>
  <div class="s-o s-pill s-nav s-nav--two" :style="at(284, 352, 72, 26, { show: !over })"><i class="s-nav__mark" :style="at(8 + (is('MHome:2') ? 32 : 0), 5, 24, 16)" /><i v-for="i in 2" :key="i" class="s-nav__dot" /></div>
  <Pointer touch :x="pointer[0]" :y="pointer[1]" :down="is('MGridView:2', 'MHome:2', 'MHomeOverview:2')" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import Pointer from '../Pointer.vue'
import { at } from '../beats'
import { useScene } from '../scene'

const { is, span } = useScene()
const ICONS = ['var(--s-blue)', 'var(--primary)', 'var(--s-coral)', 'var(--s-mint)', 'var(--s-mint)', 'var(--s-violet)', 'var(--foreground)', 'var(--s-blue)']
const over = computed(() => span('MHomeOverview'))

type Box = [col: number, row: number, cols: number, rows: number]
const tiles = computed<{ id: string; at: Box }[]>(() =>
  span('MGridView:2')
    ? [{ id: 'clock', at: [2, 0, 2, 1] }, { id: 'sun', at: [0, 0, 1, 1] }, { id: 'lamp', at: [1, 0, 1, 1] }, { id: 'agenda', at: [0, 1, 2, 1] }, { id: 'graph', at: [2, 1, 2, 1] }]
    : [{ id: 'clock', at: [0, 0, 2, 1] }, { id: 'sun', at: [2, 0, 1, 1] }, { id: 'lamp', at: [3, 0, 1, 1] }, { id: 'agenda', at: [2, 1, 2, 1] }, { id: 'graph', at: [0, 1, 2, 1] }],
)
const cell = ([c, r, w, h]: Box) => at(10 + c * 118, 10 + r * 136, w * 118 - 12, h * 136 - 12)

/** The pages side by side, or as two cards that change places in the overview. */
function pageAt(i: number) {
  if (over.value) {
    const slot = span('MHomeOverview:2') ? 1 - i : i
    return at(40 + slot * 250, 132, 480, 280, { scale: 0.46 })
  }
  return at(80 + (i - (is('MHome:2') ? 1 : 0)) * 600, 44, 480, 280)
}
const pointer = computed<[number, number]>(() => {
  if (is('MGridView')) return [170, 110]
  if (is('MGridView:2')) return [420, 110]
  if (is('MGridView:3')) return [440, 230]
  if (is('MHome')) return [500, 210]
  if (is('MHome:2')) return [180, 210]
  return is('MHomeOverview') ? [150, 200] : [400, 200]
})
</script>
