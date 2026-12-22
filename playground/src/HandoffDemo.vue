<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__title">mastok/handoff · transfert fictif (une tablette, un téléphone d'un autre compte qui refuse, un bureau lent)</span>
      <button type="button" class="demo__btn" @click="receive">Simuler une réception</button>
    </header>

    <!-- The stage is the positioned ancestor: the band sits at its top, the notice at its bottom. -->
    <div class="stage">
      <MHandoff :handoff="handoff" placement="top">
        <div class="stage__view">
          <h2>Un tableau</h2>
          <p>Glissez la pastille sur un écran (Alt : copier), ou cliquez-la pour choisir. Échap annule.</p>
          <MHandoffHandle />
        </div>
      </MHandoff>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import { MHandoff, MHandoffHandle } from 'mastok/handoff'
import type { DoneEventLike, HandoffLike, TargetLike, TransferEventLike, TransferResultLike } from 'mastok/handoff'

const dark = ref(!location.search.includes('light'))
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})

// ---- a fake handoff: the pieces only read it, so they can be seen without gesture-os/handoff
const targets: TargetLike[] = [
  { id: 'tab', name: 'Tablette salon', kind: 'own', kinds: ['board'], meta: { form: 'tablet' } },
  { id: 'phone', name: 'Téléphone de Léa', kind: 'bridge', kinds: ['board'], meta: { form: 'phone' } },
  { id: 'desk', name: 'Bureau', kind: 'own', kinds: ['board'], meta: { form: 'desktop' } },
]
const sets = { targets: new Set<(t: TargetLike[]) => void>(), transfer: new Set<(e: TransferEventLike) => void>(), received: new Set<(e: DoneEventLike) => void>(), sent: new Set<(e: DoneEventLike) => void>() }
const peerOf = (id: string) => { const t = targets.find((x) => x.id === id)!; return { id: t.id, name: t.name, kind: t.kind } }
let n = 0
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

const handoff: HandoffLike = {
  targets: () => targets,
  async send(id, opts): Promise<TransferResultLike> {
    const mode = opts?.mode ?? 'move'
    const tid = `t${++n}`
    const base = { id: tid, role: 'source' as const, mode, peer: peerOf(id), kind: 'board' }
    sets.transfer.forEach((f) => f({ ...base, phase: 'offering' }))
    await wait(id === 'desk' ? 2500 : 600)
    if (id === 'phone') {
      sets.transfer.forEach((f) => f({ ...base, phase: 'failed', reason: 'refused' }))
      return { ok: false, id: tid, reason: 'refused' }
    }
    sets.transfer.forEach((f) => f({ ...base, phase: 'done' }))
    sets.sent.forEach((f) => f({ id: tid, mode, peer: peerOf(id), kind: 'board' }))
    return { ok: true, id: tid, mode }
  },
  cancel() {},
  on(type: string, fn: never) {
    const set = (sets as unknown as Record<string, Set<unknown>>)[type]!
    set.add(fn)
    return () => { set.delete(fn) }
  },
} as HandoffLike

const receive = () => sets.received.forEach((f) => f({ id: 'r1', mode: 'move', peer: { id: 'tab', name: 'Tablette salon', kind: 'own' }, kind: 'board' }))
</script>

<style scoped lang="scss">
.demo {
  min-height: 100%;
  padding: 12px 16px 24px;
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
.stage {
  position: relative;
  height: min(70vh, 560px);
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--card);
  overflow: hidden;
}
.stage__view {
  display: grid;
  justify-items: start;
  gap: 12px;
  padding: 90px 24px 24px;
  max-width: 460px;
}
</style>
