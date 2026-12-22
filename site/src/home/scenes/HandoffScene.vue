<template>
  <div class="s-o" :style="at(0, 16, 640, 400)">
    <svg class="s-o s-link" viewBox="0 0 640 400" :style="at(0, 0, 640, 400, { show: is('MBridgeMark') })"><path d="M378 190h52" /></svg>

    <div class="s-o s-screen s-screen--l" :style="left">
      <div class="s-notes s-idle"><i v-for="(w, i) in [40, 88, 70, 80, 52]" :key="i" class="s-ln" :style="{ width: `${w}%` }" /></div>
      <div class="s-o s-view" :style="at(18, viewLeft ? 44 : 60, 304, 176, { show: viewLeft, scale: viewLeft ? 1 : 0.94 })"><MapArt /></div>
      <i class="s-o s-glow" :style="at(326, 20, 14, 220, { show: is('MHandoffEdges', 'MHandoffRipple', 'MHandoffSpatial', 'MHandoffSpatial:2') })" />
      <i class="s-o s-wave" :class="{ on: is('MHandoffRipple') }" :style="at(334, 130, 0, 0)" />
      <div class="s-o s-round" :class="{ on: is('MHandoffHandle') }" :style="at(276, 190, 36, 36, { show: is('MHandoffHandle', 'MHandoffTargets', 'MHandoffActions'), scale: is('MHandoffHandle') ? 1.15 : 1 })"><Send :size="16" /></div>
      <div class="s-o s-chipset" :style="at(60, 194, 206, 30, { show: is('MHandoffTargets', 'MHandoffActions') })"><b class="on">{{ tablet }}</b><b>{{ fr ? 'Mur' : 'Wall' }}</b><b>TV</b></div>
      <div class="s-o s-chipset" :style="at(120, 154, 146, 30, { show: is('MHandoffActions') })"><b>{{ fr ? 'Copier' : 'Copy' }}</b><b class="on">{{ fr ? 'Envoyer' : 'Send' }}</b></div>
      <div class="s-o s-glass s-bar" :style="at(is('MHandoffBar') ? 98 : 294, 8, is('MHandoffBar') ? 232 : 36, 32, { show: is('MHandoffBar') })"><Send :size="14" /><b class="on">{{ tablet }}</b><b>TV</b><b>{{ fr ? 'Copier' : 'Copy' }}</b></div>
      <div class="s-o s-band" :style="at(0, is('MHandoff') ? 168 : 260, 340, 92)"><span v-for="(n, i) in [tablet, fr ? 'Mur' : 'Wall', 'TV']" :key="n" :class="{ on: i === 0 }"><i />{{ n }}</span></div>
      <div class="s-o s-banner" :style="at(80, is('MHandoffNotice') ? 14 : -50, 180, 32)">{{ fr ? 'Envoyé à la tablette' : 'Sent to the tablet' }}</div>
      <div class="s-o s-shade" :style="at(0, 0, 340, 260, { show: is('MBridgeDialog', 'MBridgePanel') })" />
      <div class="s-o s-dialog" :style="at(70, 34, 200, 188, { show: is('MBridgeDialog', 'MBridgePanel'), scale: is('MBridgeDialog', 'MBridgePanel') ? 1 : 0.85 })">
        <b>{{ fr ? 'Relier un écran' : 'Connect a screen' }}</b>
        <p class="s-code4"><i v-for="(d, i) in '7K2M'" :key="i" :class="{ on: is('MBridgePanel') }">{{ is('MBridgePanel') ? d : '' }}</i></p>
        <p class="s-choice">{{ fr ? 'À proximité' : 'Nearby' }} · Léa</p>
      </div>
      <div class="s-o s-mark2" :style="at(12, 10, 86, 26, { show: is('MBridgeMark') })"><i />Léa</div>
    </div>

    <div class="s-o s-screen s-screen--r" :style="right">
      <div class="s-notes s-idle"><i v-for="(w, i) in [50, 90, 76, 84]" :key="i" class="s-ln" :style="{ width: `${w}%` }" /></div>
      <div class="s-o s-view" :style="at(viewRight ? 12 : -30, 14, 176, 182, { show: viewRight, scale: viewRight ? 1 : 0.6 })"><MapArt /></div>
      <i class="s-o s-glow" :style="at(-4, 14, 12, 180, { show: is('MHandoffEdges', 'MHandoffRipple', 'MHandoffSpatial', 'MHandoffSpatial:2') })" />
      <i class="s-o s-wave" :class="{ on: is('MHandoffRipple') }" :style="at(0, 105, 0, 0)" />
      <div class="s-o s-dialog" :style="at(20, 50, 160, 100, { show: is('MBridgeRequests'), scale: is('MBridgeRequests') ? 1 : 0.85 })">
        <b>{{ fr ? 'Max veut se relier' : 'Max wants to connect' }}</b>
        <p class="s-duo"><i>{{ fr ? 'Refuser' : 'Decline' }}</i><i class="on">{{ fr ? 'Accepter' : 'Accept' }}</i></p>
      </div>
      <div class="s-o s-mark2" :style="at(12, 10, 86, 26, { show: is('MBridgeMark') })"><i />Max</div>
    </div>

    <div class="s-o s-dialog s-dialog--pair" :style="at(264, 292, 220, 78, { show: is('MHandoffPairing'), scale: is('MHandoffPairing') ? 1 : 0.85 })">
      <b>{{ fr ? 'Placer côte à côte ?' : 'Place them side by side?' }}</b>
      <p class="s-duo"><i>{{ fr ? 'Non' : 'No' }}</i><i class="on">{{ fr ? 'Oui' : 'Yes' }}</i></p>
    </div>

    <div class="s-o s-carry" :style="card"><MapArt /></div>
    <Pointer :x="pointer[0]" :y="pointer[1]" :down="is('MHandoffPlacement:2', 'MHandoffPairing', 'MHandoffTargets', 'MHandoffActions', 'MHandoffCard', 'MHandoffEdges', 'MHandoffRipple', 'MHandoffSpatial', 'MHandoffSpatial:2', 'MBridgeRequests')" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Send } from '@lucide/vue'
import MapArt from '../MapArt.vue'
import Pointer from '../Pointer.vue'
import { at } from '../beats'
import { useScene } from '../scene'

const { is, span, fr } = useScene()
const tablet = computed(() => (fr.value ? 'Tablette' : 'Tablet'))
const plan = computed(() => is('MHandoffPlacement', 'MHandoffPlacement:2'))

const left = computed(() => (plan.value ? at(108, 110, 340, 260, { scale: 0.6 }) : at(26, 50, 340, 260)))
const right = computed(() =>
  is('MHandoffPlacement') ? at(440, 230, 200, 210, { scale: 0.6 }) : is('MHandoffPlacement:2') ? at(318, 126, 200, 210, { scale: 0.6 }) : at(414, 76, 200, 210),
)
/** The view starts on the left screen, crosses to the right one, and comes back at the end of `MHandoffSpatial`. */
const viewRight = computed(() => span('MHandoffArrive', 'MHandoffNotice'))
const viewLeft = computed(() => !viewRight.value && !is('MHandoffSpatial', 'MHandoffSpatial:2', 'MHandoffRipple'))

const card = computed(() => {
  if (is('MHandoffCard')) return at(210, 150, 120, 80, { turn: -3 })
  if (is('MHandoffEdges')) return at(290, 150, 120, 80, { turn: 2 })
  if (is('MHandoffRipple')) return at(420, 140, 120, 80, { turn: 3, scale: 0.9 })
  if (is('MHandoffSpatial')) return at(430, 160, 120, 80, { turn: 3 })
  if (is('MHandoffSpatial:2')) return at(270, 150, 120, 80, { turn: -4 })
  return at(is('MHandoffSpatial:3') ? 130 : is('MHandoffArrive') ? 454 : 130, 140, 120, 80, { show: false })
})
const pointer = computed<[number, number]>(() => {
  if (is('MHandoffPlacement')) return [500, 300]
  if (is('MHandoffPlacement:2')) return [378, 196]
  if (is('MHandoffPairing')) return [432, 348]
  if (is('MHandoffHandle')) return [322, 262]
  if (is('MHandoffTargets')) return [120, 260]
  if (is('MHandoffActions')) return [250, 222]
  if (is('MHandoffBar')) return [190, 78]
  if (is('MHandoff')) return [104, 252]
  if (is('MHandoffCard')) return [270, 196]
  if (is('MHandoffEdges')) return [350, 196]
  if (is('MHandoffRipple')) return [476, 186]
  if (is('MHandoffSpatial')) return [490, 206]
  if (is('MHandoffSpatial:2')) return [330, 196]
  if (is('MHandoffSpatial:3')) return [200, 190]
  if (is('MBridgeDialog', 'MBridgePanel')) return [180, 254]
  if (is('MBridgeRequests')) return [550, 206]
  return [500, 330]
})
</script>
