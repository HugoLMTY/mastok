<script setup lang="ts">
import { onMounted, shallowRef } from 'vue'
import { useMastokLocale } from 'mastok'
import { MBridgeMark } from 'mastok/handoff'
import { createFakeRelay } from '@pg/fakeRelay'
import './data/demo.css'

const locale = useMastokLocale()
const relay = shallowRef(createFakeRelay('Ada', locale.value === 'fr' ? 'Téléphone de Sam' : 'Sam’s phone', 0))

async function connect() {
  const { a, b } = relay.value
  a.setNearby(true)
  const [ada] = await b.nearby()
  const asked = await b.ask(ada!.handle)
  if (asked.ok) await a.accept(asked.id)
}
onMounted(connect)
</script>

<template>
  <div class="hd" style="height: 220px; overflow: visible">
    <header class="head">
      <MBridgeMark :bridge="relay.a" />
    </header>
    <div class="hd-body" style="height: auto; padding-top: 48px">
      <div class="hd-row">
        <button type="button" class="hd-btn" @click="connect">{{ locale === 'fr' ? 'Relier' : 'Connect' }}</button>
        <button type="button" class="hd-btn" @click="relay.end('b', 'left')">{{ locale === 'fr' ? 'L’autre écran part' : 'The other screen leaves' }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.head {
  position: relative;
  z-index: 1;
  min-height: 72px;
  padding: 16px;
}
</style>
