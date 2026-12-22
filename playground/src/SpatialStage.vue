<template>
  <div ref="stage" class="stage" :class="{ 'stage--ghost': dragging }">
    <header class="stage__name">{{ device.name }}</header>
    <MHandoff ref="band" :handoff="device.handoff" placement="top" :texts="texts">
      <MHandoffSpatial
        ref="sp"
        :handoff="device.handoff"
        :spatial="device.spatial"
        :image="thumb"
        :sound="sound"
        :vibrate="vibrate"
        :distort="distort"
        :reduced="reduced"
        :texts="texts"
      >
        <div class="view" :class="{ 'view--empty': !hasView }">
          <template v-if="hasView">
            <h2>Un tableau</h2>
            <p>Saisissez la pastille et tirez vers le bord voisin (Alt : copier). Échap annule.</p>
            <div class="view__blocks"><i /><i /></div>
            <button ref="handle" type="button" class="view__handle" aria-label="Envoyer vers l’écran voisin" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="cancel">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" /><path d="m21.854 2.147-10.94 10.939" /></svg>
            </button>
          </template>
          <p v-else class="view__none">Aucune vue ici. Tirez-la depuis l’autre écran.</p>
        </div>
      </MHandoffSpatial>
    </MHandoff>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { MHandoff, MHandoffSpatial, bindLayoutSpatial } from 'mastok/handoff'
import type { DistortMode, HandoffDrag, LayoutDragEventLike, LayoutLike, MHandoffTexts } from 'mastok/handoff'
import type { FakeDevice } from './fakeSpatial'

const props = defineProps<{ device: FakeDevice; thumb: string; sound: boolean; vibrate: boolean; distort: DistortMode; reduced: boolean | undefined; hasView: boolean }>()
const emit = defineEmits<{ (e: 'sent', mode: string): void; (e: 'received'): void; (e: 'host', el: HTMLElement | null): void }>()
const texts: Partial<MHandoffTexts> = {}

const stage = ref<HTMLElement | null>(null)
const band = ref<{ drag: HandoffDrag } | null>(null)
const sp = ref<{ host: HTMLElement | null } | null>(null)
const dragging = ref(false)

// the handle is a fake layout item: pointer events become the `<item>:drag` stream bindLayoutSpatial reads
const handlers = new Set<(e: LayoutDragEventLike & { item: string }) => boolean | void>()
const layout: LayoutLike = { on: (_t, fn) => { handlers.add(fn); return () => { handlers.delete(fn) } } }
const send = (e: LayoutDragEventLike) => handlers.forEach((f) => f({ item: 'send', ...e }))
let stream: number | null = null
let origin = { x: 0, y: 0 }
let started = false
const down = (e: PointerEvent) => {
  if (stream !== null) return
  stream = e.pointerId
  origin = { x: e.clientX, y: e.clientY }
  started = false
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
}
const move = (e: PointerEvent) => {
  if (stream !== e.pointerId) return
  const mods = { alt: e.altKey }
  if (!started) {
    if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) < 5) return
    started = true
    send({ phase: 'start', at: { x: origin.x, y: origin.y }, id: stream, mods })
  }
  send({ phase: 'move', at: { x: e.clientX, y: e.clientY }, id: stream, mods })
}
const up = (e: PointerEvent) => {
  if (stream !== e.pointerId) return
  if (started) send({ phase: 'end', at: { x: e.clientX, y: e.clientY }, id: stream, cancelled: false, mods: { alt: e.altKey } })
  stream = null
}
const cancel = (e: PointerEvent) => {
  if (stream !== e.pointerId) return
  if (started) send({ phase: 'end', id: stream, cancelled: true })
  stream = null
}

let offBind: (() => void) | null = null
const offs: (() => void)[] = []
onMounted(() => {
  emit('host', sp.value?.host ?? null)
  // one subscription feeds the edges AND the band of chips (the chips win when the pointer is over one)
  offBind = bindLayoutSpatial(layout, 'send', props.device.spatial, () => sp.value?.host ?? null, band.value?.drag)
  offs.push(
    props.device.spatial.on('aim', (a) => { dragging.value = a !== null }),
    props.device.handoff.on('sent', (e) => emit('sent', e.mode)),
    props.device.handoff.on('received', () => emit('received')),
  )
})
onBeforeUnmount(() => { offBind?.(); offs.forEach((f) => f()) })
</script>

<style scoped>
.stage {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  height: min(72vh, 560px);
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--card);
  overflow: hidden;
}
.stage__name {
  position: absolute;
  z-index: 1;
  right: 14px;
  bottom: 10px;
  color: var(--muted-foreground);
  font-size: 12px;
  font-weight: 600;
}
.view {
  display: grid;
  align-content: start;
  justify-items: start;
  gap: 12px;
  height: 100%;
  padding: 90px 28px 28px;
  transition: opacity 0.15s linear;
}
.stage--ghost .view {
  opacity: 0.35;
}
.view h2 {
  margin: 0;
}
.view p {
  margin: 0;
  max-width: 340px;
  color: var(--muted-foreground);
}
.view--empty {
  align-content: center;
  justify-items: center;
  padding: 24px;
  text-align: center;
}
.view__blocks {
  display: flex;
  gap: 12px;
}
.view__blocks i {
  display: block;
  width: 120px;
  height: 90px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--primary) 30%, var(--card));
}
.view__blocks i + i {
  background: color-mix(in srgb, var(--chart-2) 35%, var(--card));
}
.view__handle {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--primary);
  color: var(--primary-foreground);
  cursor: grab;
  touch-action: none;
}
</style>
