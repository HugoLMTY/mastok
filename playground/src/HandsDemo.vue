<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__title">mastok/hands · données fictives</span>
    </header>

    <section class="demo__row" aria-label="MHandsChip">
      <MHandsChip :source="srcLive" :hands="hands" dominant text="Rotation" :pulse="pulse" />
      <MHandsChip :source="srcStarting" :hands="hands" />
      <MHandsChip :source="srcError" :hands="hands" />
      <MHandsChip :source="srcLive" :enabled="false" :hands="hands" dominant />
    </section>

    <div class="demo__grid">
      <section class="box box--hud" aria-label="MHandsHud">
        <h2>MHandsHud</h2>
        <div class="box__stage">
          <MHandsHud :hands="hands" :source="hudSource" :unit="15" :notice="notice" :holds-off="holdsOff" :source-kind="kind" />
        </div>
      </section>

      <section class="box box--preview" aria-label="MHandsPreview">
        <h2>MHandsPreview</h2>
        <MHandsPreview :source="cam" :hands="hands" :image="image" mode="Rotation" max-width="380px" />
      </section>

      <section class="box box--aim" aria-label="MHandsAim">
        <h2>MHandsAim</h2>
        <div class="box__stage box__stage--aim">
          <span class="part part--a">Porte</span>
          <span class="part part--b">Fenêtre</span>
          <MHandsAim :hands="hands" label="Isoler · Porte" over :fixed="false" ref="aim" />
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import { MHandsAim, MHandsChip, MHandsHud, MHandsPreview } from 'mastok/hands'
import type { HandsLike, SourceLike } from 'mastok/hands'

const dark = ref(!location.search.includes('light'))
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})

// ---- a fake hands instance: the components only read it
type Pose = ReturnType<HandsLike['pose']>
const handlers: { trigger: string; fn: (e: any) => unknown }[] = []
const mainPose: Pose = { pose: 'fist', score: 1, since: 900, handedness: 'right', x: 0.34, y: 0.66, size: 0.2, pinch: 1, depth: null }
const offPose: Pose = { pose: 'thumbup', score: 1, since: 900, handedness: 'left', x: 0.72, y: 0.62, size: 0.2, pinch: 1, depth: null }
type Drag = { by: 'fist' | 'pinch'; axis: 'x' | 'y' | null; offset: number } | null
const state: Record<'hand' | 'offhand', { engaged: boolean; x: number; y: number; pose: string; hold: { kind: 'thumbsUp'; progress: number } | null; drag: Drag; pinched: boolean; pinchHold: number }> = {
  hand: { engaged: true, x: 0.34, y: 0.52, pose: 'fist', hold: null, drag: { by: 'fist' as const, axis: null, offset: 0 }, pinched: false, pinchHold: 0 },
  offhand: { engaged: true, x: 0.72, y: 0.34, pose: 'thumbup', hold: { kind: 'thumbsUp' as const, progress: 0.62 }, drag: null, pinched: false, pinchHold: 0 },
}
const hands: HandsLike = {
  dominant: 'right',
  on: (trigger, fn) => {
    const rec = { trigger, fn }
    handlers.push(rec)
    return () => handlers.splice(handlers.indexOf(rec), 1)
  },
  pose: (r) => (r === 'hand' ? mainPose : offPose),
  poses: () => ({ hand: mainPose, offhand: offPose }),
  wall: (r) => state[r] as never,
  finder: { active: true, x: 0.3, y: 0.42, two: false },
}

// ---- sources
const fakeSource = (status: 'off' | 'loading' | 'connecting' | 'live' | 'error', error = ''): SourceLike => ({
  status,
  error,
  onStatus: () => () => {},
})
const srcLive = fakeSource('live')
const srcStarting = fakeSource('connecting')
const srcError = fakeSource('error', 'Caméra refusée par le navigateur')
const srcNoCamera = fakeSource('error', 'Aucune caméra trouvée')
const hudSource = new URLSearchParams(location.search).has('problem') ? srcNoCamera : srcLive

// the camera: frames with two hands, a synthetic picture
const frames = new Set<(f: any) => void>()
const cam: SourceLike = { status: 'live', error: '', onStatus: () => () => {}, onFrame: (fn) => (frames.add(fn), () => frames.delete(fn)) }
const picture = document.createElement('canvas')
picture.width = 640
picture.height = 480
{
  const g = picture.getContext('2d')!
  const grad = g.createLinearGradient(0, 0, 640, 480)
  grad.addColorStop(0, '#2b3a55')
  grad.addColorStop(1, '#6b7a99')
  g.fillStyle = grad
  g.fillRect(0, 0, 640, 480)
  g.fillStyle = 'rgba(255,255,255,0.08)'
  for (let i = 0; i < 6; i++) g.fillRect(40 + i * 100, 300 - i * 20, 70, 180 + i * 20)
}
const image = () => picture

function handPoints(cx: number, cy: number, s: number, curl: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [{ x: cx, y: cy }]
  // thumb (1-4)
  for (let i = 1; i <= 4; i++) pts.push({ x: cx - s * (0.25 + i * 0.16), y: cy - s * (0.15 + i * 0.16) })
  // four fingers: base on the knuckle line, then three joints, folded by `curl`
  const bases = [-0.18, -0.06, 0.06, 0.17]
  const lens = [0.95, 1.05, 0.98, 0.78]
  bases.forEach((b, k) => {
    const bx = cx + s * b * 2
    const by = cy - s * 0.65
    for (let j = 0; j < 4; j++) {
      const t = j * 0.28 * lens[k]
      pts.push({ x: bx + s * b * 0.35 * j, y: by - s * t * (1 - curl * (j / 3) * 1.4) + s * curl * j * 0.12 })
    }
  })
  return pts
}
let frameTimer = 0
let t0 = 0
let raf = 0
function loop(ts: number) {
  if (!t0) t0 = ts
  const t = (ts - t0) / 1000
  const frame = {
    t: ts,
    aspect: 4 / 3,
    mirror: true,
    hands: [
      { points: handPoints(0.66 + Math.sin(t) * 0.02, 0.82, 0.3, 0.9), handedness: 'right' as const },
      { points: handPoints(0.28, 0.78 + Math.cos(t * 1.3) * 0.01, 0.26, 0), handedness: 'left' as const },
    ],
  }
  frames.forEach((fn) => fn(frame))
  raf = requestAnimationFrame(loop)
}

// ---- ripples, the notice, the chip's beat
// `#hands` + `?problem=1` (a camera that cannot, under the notice), `?holdsoff=1` (a page where a fist is a game), `?kind=stream|phone`
const query = new URLSearchParams(location.search)
const kind = (['stream', 'phone'] as const).find((k) => k === query.get('kind')) ?? 'camera'
const holdsOff = query.has('holdsoff')
if (holdsOff) {
  // the main hand drags the pages by a pinch (kept), the other holds a fist drag and a thumbs-up ring (hidden)
  state.hand.drag = { by: 'pinch', axis: null, offset: 0 }
  state.offhand.drag = { by: 'fist', axis: null, offset: 0 }
}
const notice = ref({ text: 'Lumières éteintes', icon: 'lightbulb', at: 1 })
const pulse = ref(0)
let tapTimer = 0
onMounted(() => {
  raf = requestAnimationFrame(loop)
  const fire = (long: boolean) => handlers.filter((h) => h.trigger === (long ? 'hand:pinchHold' : 'hand:pinch')).forEach((h) => h.fn({ role: 'hand', hand: 'right', x: 0.58, y: 0.72 }))
  tapTimer = window.setInterval(() => { fire(false); pulse.value++ }, 2400)
  setTimeout(() => fire(false), 250)
  setTimeout(() => (notice.value = { ...notice.value }), 0)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  clearInterval(tapTimer)
  clearInterval(frameTimer)
})
</script>

<style scoped lang="scss">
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
  color: var(--muted-foreground);
  font-size: 13px;
}
.demo__row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}
.demo__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 16px;
}
.box {
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: color-mix(in srgb, var(--card) 70%, transparent);
  h2 {
    margin: 0 0 8px;
    font-size: 13px;
    color: var(--muted-foreground);
  }
}
.box--hud { grid-row: span 2; }
.box__stage {
  position: relative;
  height: 430px;
  overflow: hidden;
  border-radius: 12px;
  background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--foreground) 6%, transparent) 0 14px, transparent 14px 28px);
}
.box__stage--aim {
  height: 200px;
}
.part {
  position: absolute;
  padding: 18px 26px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--chart-4) 45%, var(--card));
  font-weight: 600;
}
.part--a { left: 8%; top: 12%; }
.part--b { right: 14%; bottom: 18%; }
</style>
