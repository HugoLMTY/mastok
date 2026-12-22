<!--
  MHandsPreview — the camera preview with the hands tracked. The picture the camera
  sees, mirrored for the user, with the 21 points of each hand drawn on it: the main hand (`hand` role) in the primary colour,
  the other (`offhand`) in the chart colour, a hand cut by the picture's edge paler, the pinch's fingertips lit.
  It is only a picture of the page: **nothing leaves it** (the image is drawn to a local canvas, never read back or sent).

  Put it where you like (inside an `MFloat`, a panel…): it has no window of its own.

  Props   source   a HandSource: its frames give the landmarks (`onFrame`) and its status the waiting line
          hands    a `gesture-os/hands` instance: `hands.poses()` says which drawn hand is the main one
          image    what to draw behind the points: a `<video>`, `<canvas>`, `<img>`, `ImageBitmap`, or a function returning one
                   (the source's own video is private to gesture-os: the app passes its own element, or none: a plain ground)
          mirror   show the picture like a mirror (default true: the user's right on the right)
          mode     a short label drawn over the picture (the gesture in progress)
          stats    show the line "15 img/s · 2 mains" (default true)
          maxWidth CSS width of the preview (default 100%)  texts
  Slots   footer (under the picture)
-->
<template>
  <figure class="m-hands-preview" :style="{ maxWidth: maxWidth }" :aria-label="t.previewTitle">
    <div class="m-hands-preview__view" :style="{ aspectRatio: `${size.w} / ${size.h}` }">
      <canvas
        ref="canvas"
        class="m-hands-preview__canvas"
        :class="{ 'm-hands-preview__canvas--mirror': mirror }"
        :width="size.w"
        :height="size.h"
      />
      <Transition name="m-hands-fade">
        <span v-if="!live" class="m-hands-preview__wait">{{ waiting }}</span>
      </Transition>
      <span class="m-hands-preview__mode" :class="{ 'm-hands-preview__mode--on': !!mode }">{{ keptMode }}</span>
    </div>
    <figcaption v-if="stats" class="m-hands-preview__stats" role="status">{{ statsText }}</figcaption>
    <slot name="footer" />
  </figure>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { HandFrame } from 'gesture-os/hands'
import { useHandsLoop } from './loop'
import { fillN, useMHandsTexts, type MHandsTexts } from './texts'
import type { HandsLike, SourceLike, SourceStatus } from './types'

type Drawable = CanvasImageSource
const props = withDefaults(
  defineProps<{
    source?: SourceLike
    hands?: HandsLike
    image?: Drawable | null | (() => Drawable | null)
    mirror?: boolean
    mode?: string
    stats?: boolean
    maxWidth?: string
    texts?: Partial<MHandsTexts>
  }>(),
  { mirror: true, stats: true, maxWidth: '100%' },
)
const t = useMHandsTexts(() => props.texts)

/** The 21 points: thumb, each finger, the palm. */
const BONES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
]

const canvas = ref<HTMLCanvasElement>()
const size = ref({ w: 320, h: 240 })
const live = ref(false)
const status = ref<SourceStatus>(props.source?.status ?? 'off')
const error = ref(props.source?.error ?? '')
let offStatus: (() => void) | undefined
watch(() => props.source, (s) => {
  offStatus?.()
  status.value = s?.status ?? 'off'
  error.value = s?.error ?? ''
  offStatus = s?.onStatus((st, e) => { status.value = st; error.value = e })
}, { immediate: true })

const waiting = computed(() => (status.value === 'error' ? error.value || t.value.chipError : t.value.previewWaiting))

const keptMode = ref(props.mode ?? '')
watch(() => props.mode, (m) => { if (m) keptMode.value = m })

// The last frame, its rate and the hand count (numbers set only when they change: no re-render per frame).
let frame: HandFrame | null = null
let lastAt = 0
let times: number[] = []
const fps = ref(0)
const count = ref(0)
function onFrame(f: HandFrame): void {
  frame = f
  lastAt = performance.now()
  times.push(lastAt)
  while (times.length && lastAt - (times[0] ?? lastAt) > 1000) times.shift()
  if (fps.value !== times.length) fps.value = times.length
  if (count.value !== f.hands.length) count.value = f.hands.length
}
const statsText = computed(() => {
  if (!live.value) return '—'
  const h = count.value === 0 ? t.value.previewNoHand : count.value === 1 ? t.value.previewHandOne : fillN(t.value.previewHandMany, count.value)
  return `${fillN(t.value.previewFps, fps.value)} · ${h}`
})

const palm = (pts: { x: number; y: number }[], mirrored: boolean): { x: number; y: number } => {
  const ids = [0, 5, 9, 13, 17]
  const x = ids.reduce((a, i) => a + (pts[i]?.x ?? 0), 0) / ids.length
  const y = ids.reduce((a, i) => a + (pts[i]?.y ?? 0), 0) / ids.length
  return { x: mirrored ? 1 - x : x, y }
}

/** Which role a drawn hand is: the nearest of `hands.poses()` to its palm (the roles' x grows to the user's right). */
function roleOf(pts: { x: number; y: number }[], f: HandFrame): 'hand' | 'offhand' | null {
  const poses = props.hands?.poses?.() ?? null
  if (!poses) return null
  const c = palm(pts, f.mirror !== false)
  let best: 'hand' | 'offhand' | null = null
  let bd = 0.2
  for (const r of ['hand', 'offhand'] as const) {
    const p = poses[r]
    if (!p) continue
    const d = Math.hypot(p.x - c.x, p.y - c.y)
    if (d < bd) { bd = d; best = r }
  }
  return best
}

function imageOf(): Drawable | null {
  const i = props.image
  return typeof i === 'function' ? (i as () => Drawable | null)() : (i ?? null)
}
const dims = (i: Drawable): { w: number; h: number } | null => {
  const a = i as unknown as Record<string, number>
  const w = a.videoWidth || a.naturalWidth || a.width
  const h = a.videoHeight || a.naturalHeight || a.height
  return w && h ? { w, h } : null
}

const MAX_W = 640
function draw(): void {
  const f = frame
  const now = performance.now()
  const isLive = !!f && now - lastAt < 1500
  if (live.value !== isLive) live.value = isLive
  if (!isLive && fps.value !== 0) fps.value = 0
  const cv = canvas.value
  if (!cv || !f) return
  const img = imageOf()
  const d = img ? dims(img) : null
  const aspect = d ? d.w / d.h : f.aspect || 4 / 3
  const w = Math.min(MAX_W, d?.w ?? 320)
  const h = Math.round(w / aspect)
  if (size.value.w !== w || size.value.h !== h) { size.value = { w, h }; cv.width = w; cv.height = h }
  const g = cv.getContext('2d')
  if (!g) return
  g.clearRect(0, 0, w, h)
  if (img && d) {
    try { g.drawImage(img, 0, 0, w, h) } catch { /* the picture is not ready yet */ }
  }
  const css = getComputedStyle(cv)
  const main = css.getPropertyValue('--primary').trim() || '#3d6be5'
  const other = css.getPropertyValue('--chart-5').trim() || '#57c0f3'
  const s = w / 320
  for (const hand of f.hands) {
    const pts = hand.points
    if (pts.length < 21) continue
    const role = roleOf(pts, f)
    const pose = role ? props.hands?.pose(role)?.pose : undefined
    const colour = role === 'hand' ? main : role === 'offhand' ? other : '#ffffff'
    // A hand cut by the picture's edge is pale: it starts no gesture.
    const cut = pts.some((p) => p.x < 0.01 || p.x > 0.99 || p.y < 0.01 || p.y > 0.99)
    g.globalAlpha = cut ? 0.4 : 1
    g.lineWidth = (pose === 'fist' ? 3 : 2) * s
    g.lineCap = 'round'
    g.strokeStyle = role || pose === 'fist' ? colour : 'rgba(255,255,255,0.85)'
    g.beginPath()
    for (const [a, b] of BONES) {
      const pa = pts[a]
      const pb = pts[b]
      if (!pa || !pb) continue
      g.moveTo(pa.x * w, pa.y * h)
      g.lineTo(pb.x * w, pb.y * h)
    }
    g.stroke()
    for (const [k, p] of pts.entries()) {
      const tip = k === 4 || k === 8
      g.fillStyle = tip && pose === 'pinch' ? colour : tip ? '#ffffff' : colour === '#ffffff' ? 'rgba(255,255,255,0.7)' : colour
      g.beginPath()
      g.arc(p.x * w, p.y * h, (tip ? 4 : 2.2) * s, 0, Math.PI * 2)
      g.fill()
    }
  }
  g.globalAlpha = 1
}

useHandsLoop(() => props.source, draw, onFrame)
// A source that stops delivers no more frames: look again in a while so "live" can fall back to waiting.
let idle = 0
idle = window.setInterval(draw, 1000)
onBeforeUnmount(() => clearInterval(idle))
defineExpose({ draw })
</script>

<style>
.m-hands-preview {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  color: var(--foreground, #18181b);
}

.m-hands-preview__view {
  position: relative;
  overflow: hidden;
  border-radius: 12px;
  corner-shape: squircle;
  background: color-mix(in srgb, var(--foreground, #18181b) 10%, transparent);
}

.m-hands-preview__canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.m-hands-preview__canvas--mirror {
  transform: scaleX(-1);
}

.m-hands-preview__wait {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 0 16px;
  color: var(--muted-foreground, #71717a);
  font-size: 12.5px;
  text-align: center;
}

/* The gesture in progress: a label over the picture, it fades and takes no room. */
.m-hands-preview__mode {
  position: absolute;
  left: 8px;
  bottom: 8px;
  padding: 3px 9px;
  border-radius: 8px;
  corner-shape: squircle;
  background: var(--primary, #3d6be5);
  color: var(--primary-foreground, #fff);
  font-size: 12px;
  font-weight: 600;
  opacity: 0;
  translate: 0 4px;
  transition: opacity 0.2s ease, translate 0.2s ease;
}

.m-hands-preview__mode--on {
  opacity: 1;
  translate: 0 0;
}

.m-hands-preview__stats {
  min-height: 1.4em;
  color: var(--muted-foreground, #71717a);
  font-size: 12px;
}

.m-hands-fade-enter-active,
.m-hands-fade-leave-active {
  transition: opacity 0.2s ease;
}

.m-hands-fade-enter-from,
.m-hands-fade-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .m-hands-preview__mode {
    transition: opacity 0.15s ease;
    translate: none;
  }
}
</style>
