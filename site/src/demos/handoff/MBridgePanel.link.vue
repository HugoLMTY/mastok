<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import { useMastokLocale } from 'mastok'
import { MBridgeMark, MBridgePanel, MBridgeRequests, type BridgeLike } from 'mastok/handoff'
import { createFakeRelay } from '@pg/fakeRelay'
import './data/demo.css'

const locale = useMastokLocale()
const fr = locale.value === 'fr'
// Two accounts on a relay kept in memory. An app passes `relayTransport(...).bridge` of gesture-os.
const relay = createFakeRelay(fr ? 'Écran d’Ada' : 'Ada’s screen', fr ? 'Téléphone de Sam' : 'Sam’s phone')

// Sam's phone: visible nearby, and it accepts whoever asks.
relay.b.setNearby(true)
const off = relay.b.on('request', (e) => void relay.b.accept((e as { id: string }).id))
onBeforeUnmount(off)

let code = ''
const bridge: BridgeLike = Object.assign({}, relay.a, {
  async offer() {
    const result = await relay.a.offer()
    if (result.ok) code = result.code
    return result
  },
})
</script>

<template>
  <div class="hd" style="height: 620px; overflow: auto">
    <div class="panel">
      <div class="hd-row">
        <MBridgeMark :bridge="bridge" />
        <button type="button" class="hd-btn" @click="code && relay.b.join(code)">
          {{ fr ? 'Sam tape le code affiché' : 'Sam types the code shown' }}
        </button>
      </div>
      <MBridgePanel :bridge="bridge" link-base="https://example.com/app" />
    </div>
    <MBridgeRequests :bridge="bridge" placement="bottom" />
  </div>
</template>

<style scoped>
.panel {
  display: grid;
  gap: 12px;
  max-width: 420px;
  margin: 0 auto;
  padding: 16px;
}
</style>
