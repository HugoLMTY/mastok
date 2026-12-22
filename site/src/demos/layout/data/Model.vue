<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { boxes, LIFT, type Box, type Part } from './model'

const props = defineProps<{ view: { yaw: number; pitch: number }; explode: number; parts: Record<Part, boolean>; grid: boolean; xray: boolean }>()
const emit = defineEmits<{ orbit: [yaw: number, pitch: number] }>()

// The camera glides to the asked view; a drag moves it by hand.
const camera = ref({ ...props.view })
let frame = 0
watch(() => props.view, (to) => {
  cancelAnimationFrame(frame)
  if (held) return void (camera.value = { ...to })
  const from = { ...camera.value }
  const start = performance.now()
  const step = (now: number) => {
    const k = Math.min(1, (now - start) / 450)
    const e = 1 - (1 - k) ** 3
    camera.value = { yaw: from.yaw + (to.yaw - from.yaw) * e, pitch: from.pitch + (to.pitch - from.pitch) * e }
    if (k < 1) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
}, { deep: true })
onBeforeUnmount(() => cancelAnimationFrame(frame))

const SCALE = 62
function project(x: number, y: number, z: number) {
  const a = (camera.value.yaw * Math.PI) / 180
  const p = (camera.value.pitch * Math.PI) / 180
  const u = x * Math.cos(a) - y * Math.sin(a)
  const v = x * Math.sin(a) + y * Math.cos(a)
  return { px: u * SCALE, py: -((z - 1.4) * Math.cos(p) + v * Math.sin(p)) * SCALE, depth: z * Math.sin(p) - v * Math.cos(p) }
}

function faces(b: Box) {
  const z0 = b.z + LIFT[b.part] * props.explode
  const [x1, y1, z1] = [b.x + b.w, b.y + b.d, z0 + b.h]
  const a = (camera.value.yaw * Math.PI) / 180
  // Visible sides only: those whose normal turns towards the camera.
  const sides = [
    { n: -Math.cos(a), pts: [[b.x, b.y], [x1, b.y]], shade: 14 },
    { n: Math.cos(a), pts: [[x1, y1], [b.x, y1]], shade: 14 },
    { n: -Math.sin(a), pts: [[b.x, y1], [b.x, b.y]], shade: 30 },
    { n: Math.sin(a), pts: [[x1, b.y], [x1, y1]], shade: 30 },
  ].filter((s) => s.n < -0.001)
  const polygon = (pts: number[][]) => pts.map(([x, y, z]) => { const q = project(x!, y!, z!); return `${q.px.toFixed(1)},${q.py.toFixed(1)}` }).join(' ')
  return [
    ...sides.map((s) => ({ shade: s.shade, points: polygon([[...s.pts[0]!, z0], [...s.pts[1]!, z0], [...s.pts[1]!, z1], [...s.pts[0]!, z1]]) })),
    { shade: 0, points: polygon([[b.x, b.y, z1], [x1, b.y, z1], [x1, y1, z1], [b.x, y1, z1]]) },
  ]
}

// Floor first, roof last, the rest from far to near.
const LAYER: Record<Part, number> = { floor: 0, walls: 1, furniture: 1, roof: 2 }
const drawn = computed(() =>
  boxes
    .filter((b) => props.parts[b.part])
    .map((b, i) => ({ i, b, layer: LAYER[b.part], depth: project(b.x + b.w / 2, b.y + b.d / 2, b.z).depth, faces: faces(b) }))
    .sort((p, q) => p.layer - q.layer || (p.layer === 1 ? p.depth - q.depth : p.i - q.i)),
)
const gridLines = computed(() =>
  Array.from({ length: 25 }, (_, i) => i - 12).flatMap((i) =>
    [[project(i, -12, -0.35), project(i, 12, -0.35)], [project(-12, i, -0.35), project(12, i, -0.35)]]),
)

let held: { x: number; y: number; yaw: number; pitch: number } | null = null
function down(e: PointerEvent) {
  held = { x: e.clientX, y: e.clientY, ...camera.value }
  ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (!held) return
  emit('orbit', held.yaw + (e.clientX - held.x) * 0.4, Math.min(90, Math.max(5, held.pitch + (e.clientY - held.y) * 0.4)))
}
</script>

<template>
  <svg class="model" viewBox="-450 -355 900 760" @pointerdown="down" @pointermove="move" @pointerup="held = null" @pointercancel="held = null">
    <g v-if="grid" class="grid">
      <line v-for="([a, b], i) in gridLines" :key="i" :x1="a!.px" :y1="a!.py" :x2="b!.px" :y2="b!.py" />
    </g>
    <g v-for="d in drawn" :key="d.i" :opacity="xray && d.b.part !== 'furniture' ? 0.28 : 1">
      <polygon v-for="(f, i) in d.faces" :key="i" :points="f.points"
        :style="{ fill: `color-mix(in srgb, var(--foreground) ${f.shade}%, ${d.b.tone})` }" />
    </g>
  </svg>
</template>

<style scoped>
.model { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; touch-action: none; cursor: grab; }
.model:active { cursor: grabbing; }
.grid line { stroke: color-mix(in srgb, var(--foreground) 9%, transparent); }
polygon { stroke: color-mix(in srgb, var(--foreground) 22%, transparent); stroke-width: 0.8; stroke-linejoin: round; }
</style>
