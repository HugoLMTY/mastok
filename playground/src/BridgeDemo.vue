<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__title">mastok/handoff · ponts : deux écrans de deux comptes, reliés par un relais fictif en mémoire</span>
      <button type="button" class="demo__btn" @click="relay.end('a', 'left')">A se déconnecte</button>
      <button type="button" class="demo__btn" @click="relay.end('b', 'idle')">Inactivité</button>
    </header>

    <div class="screens">
      <section v-for="s in screens" :key="s.key" class="screen" :aria-label="s.title">
        <!-- The stage is the positioned ancestor of the request cards. -->
        <div class="screen__stage">
          <header class="screen__head">
            <h2 class="screen__title">{{ s.title }}</h2>
            <MBridgeMark :bridge="s.bridge" />
          </header>
          <MBridgePanel v-model:tab="s.tab" :bridge="s.bridge" link-base="https://app.example/board">
            <template #qr="{ code, link }">
              <svg class="qr" viewBox="0 0 29 29" width="132" height="132" shape-rendering="crispEdges" role="presentation">
                <!-- A stand-in for the app's own QR library: a pattern made of the link, not a scannable code. -->
                <rect width="29" height="29" fill="#fff" />
                <rect v-for="c in cells(link)" :key="c.k" :x="c.x" :y="c.y" width="1" height="1" fill="#111" />
                <title>{{ code }}</title>
              </svg>
            </template>
          </MBridgePanel>
          <MBridgeRequests :bridge="s.bridge" placement="bottom" />
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { markRaw, reactive, ref, watchEffect } from 'vue'
import { MBridgeMark, MBridgePanel, MBridgeRequests } from 'mastok/handoff'
import { createFakeRelay } from './fakeRelay'

const dark = ref(!location.search.includes('light'))
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})

const relay = createFakeRelay('Mur du salon (compte d’Ada)', 'Téléphone de Marc')
const screens = reactive([
  { key: 'a', title: 'Écran A — compte d’Ada', bridge: markRaw(relay.a), tab: 'receive' as 'receive' | 'join' },
  { key: 'b', title: 'Écran B — compte de Marc', bridge: markRaw(relay.b), tab: 'join' as 'receive' | 'join' },
])

/** A deterministic pattern of cells for the stand-in QR (finder squares and bits from the link's characters). */
function cells(text: string): { k: string; x: number; y: number }[] {
  const out: { k: string; x: number; y: number }[] = []
  const finder = (ox: number, oy: number) => {
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
      const edge = i === 0 || j === 0 || i === 6 || j === 6
      const core = i >= 2 && i <= 4 && j >= 2 && j <= 4
      if (edge || core) out.push({ k: `f${ox}${oy}${i}${j}`, x: ox + i, y: oy + j })
    }
  }
  finder(1, 1); finder(21, 1); finder(1, 21)
  let h = 7
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  for (let y = 0; y < 29; y++) for (let x = 0; x < 29; x++) {
    if ((x < 9 && y < 9) || (x > 19 && y < 9) || (x < 9 && y > 19)) continue
    h = (h * 1664525 + 1013904223) >>> 0
    if (h >>> 28 > 7) out.push({ k: `d${x}-${y}`, x, y })
  }
  return out
}
</script>

<style scoped>
.demo {
  min-height: 100%;
  padding: 12px 16px 24px;
  overflow: auto;
  background: color-mix(in srgb, var(--chart-5) 12%, var(--background));
  color: var(--foreground);
}
.demo__bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.demo__btn {
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--card);
  color: var(--card-foreground);
}
.demo__title {
  flex: 1;
  color: var(--muted-foreground);
  font-size: 13px;
}
.screens {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
  gap: 16px;
}
.screen {
  min-width: 0;
}
.screen__stage {
  position: relative;
  min-height: 560px;
  padding-bottom: 150px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--card);
  overflow: hidden;
}
.screen__head {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-height: 78px;
  padding: 14px 16px 0;
}
.screen__title {
  margin: 0;
  font-size: 13px;
  font-weight: 650;
  color: var(--muted-foreground);
}
.qr {
  display: block;
}
</style>
