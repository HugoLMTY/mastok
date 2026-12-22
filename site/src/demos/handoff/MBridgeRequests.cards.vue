<script setup lang="ts">
import { shallowRef } from 'vue'
import { useMastokLocale } from 'mastok'
import { MBridgeMark, MBridgeRequests } from 'mastok/handoff'
import { createFakeRelay } from '@pg/fakeRelay'
import './data/demo.css'

const locale = useMastokLocale()
const newRelay = () => createFakeRelay('Ada', locale.value === 'fr' ? 'Téléphone de Sam' : 'Sam’s phone', 0)
const relay = shallowRef(newRelay())

async function ask() {
  relay.value = newRelay()
  relay.value.a.setNearby(true)
  const [ada] = await relay.value.b.nearby()
  await relay.value.b.ask(ada!.handle)
}
</script>

<template>
  <div class="hd" style="height: 260px">
    <div class="hd-body" style="justify-content: flex-end">
      <button type="button" class="hd-btn" @click="ask">{{ locale === 'fr' ? 'Un écran demande à se relier' : 'A screen asks to connect' }}</button>
      <MBridgeMark :bridge="relay.a" />
    </div>
    <MBridgeRequests :bridge="relay.a" />
  </div>
</template>
