<!--
  MHandoffCard — the card under the pointer while a view is dragged to a screen edge (source side). Grabbing the handle and
  pulling shrinks the view into this card; it follows `aim.at`, tilts slightly with the velocity, and:
    - released through an edge (a successful drop): it shrinks and fades through the edge;
    - released elsewhere, refused, cancelled (Escape, lost focus): it springs back to the grab point (a damped spring,
      about 300 ms) and fades out.
  Under reduced motion it neither tilts nor travels: it appears and fades in place.

  It is shown from the first `aim` to the end of the drag (`drop`, or an `aim: null` with no `drop`). It follows the pointer
  by writing `transform` on one element: no re-render per move; only the copy badge and the thumbnail are reactive.

  Put it in a positioned container (the view host): `aim.at` is relative to it.

  Props   spatial  image (a thumbnail URL; else the default slot; else a plain card)  size (card width in px, default 160;
          the height follows the host's aspect ratio)  reduced (force the reduced version)
  Slot    default: custom content of the card
  CSS     --mh-card-radius (14px), --mh-z (40)
-->
<template>
  <div ref="root" class="mh-card" aria-hidden="true" v-bind="{ ...NOAIR, 'data-state': 'idle' }">
    <div ref="tilt" class="mh-card__tilt">
      <div ref="body" class="mh-card__body">
        <slot>
          <img v-if="image" class="mh-card__img" :src="image" alt="" draggable="false" />
          <span v-else class="mh-card__face" />
        </slot>
        <span v-if="copy" class="mh-card__badge"><MHandoffIcon name="copy" :size="14" /></span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { MHandoffIcon } from './icon'
import { useReducedMotion, watchSpatialDrag, type DragEnd } from './motion'
import { originOf } from './ripple'
import { createSpring, runSpring } from './spring'
import { NOAIR } from './use'
import type { AimLike, HandoffSpatialLike } from './spatial-types'

const props = withDefaults(defineProps<{ spatial?: HandoffSpatialLike | null; image?: string; size?: number; reduced?: boolean }>(), { size: 160, reduced: undefined })

const reduced = useReducedMotion(() => props.reduced)
const copy = ref(false)
const root = ref<HTMLElement | null>(null)
const tilt = ref<HTMLElement | null>(null)
const body = ref<HTMLElement | null>(null)

let w = 160, h = 110, hostW = 0, hostH = 0
let grab = { x: 0, y: 0 }
let cur = { x: 0, y: 0 }
let stopSpring: (() => void) | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let anim: Animation | null = null

const place = (x: number, y: number) => {
  cur = { x, y }
  if (root.value) root.value.style.transform = `translate3d(${Math.round((x - w / 2) * 10) / 10}px, ${Math.round((y - h / 2) * 10) / 10}px, 0)`
}
const state = (s: 'idle' | 'drag' | 'sent' | 'back') => { if (root.value) root.value.dataset.state = s }
const settle = () => {
  stopSpring?.(); stopSpring = null
  if (timer !== null) { clearTimeout(timer); timer = null }
  try { anim?.cancel() } catch { /* finished */ }
  anim = null
  if (root.value) root.value.style.transition = ''
}
const play = (frames: Keyframe[], ms: number, easing: string) => {
  const el = body.value
  try { anim?.cancel() } catch { /* finished */ }
  anim = null
  if (!el || typeof el.animate !== 'function') return null
  try { anim = el.animate(frames, { duration: ms, easing, fill: 'forwards' }) } catch { anim = null }
  return anim
}

function begin(aim: AimLike) {
  settle()
  const host = root.value?.parentElement
  hostW = host?.clientWidth || 0
  hostH = host?.clientHeight || 0
  const aspect = hostW > 0 && hostH > 0 ? Math.min(1.5, Math.max(0.45, hostH / hostW)) : 0.66
  w = props.size
  h = Math.round(w * aspect)
  if (root.value) { root.value.style.width = `${w}px`; root.value.style.height = `${h}px` }
  grab = { x: aim.at.x, y: aim.at.y }
  place(aim.at.x, aim.at.y)
  state('drag')
  if (tilt.value) tilt.value.style.transform = ''
  // the view shrinks into the card
  play(reduced.value ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'scale(1.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], reduced.value ? 120 : 200, 'cubic-bezier(0.22, 1, 0.36, 1)')
}

function onAim(aim: AimLike) {
  if (root.value?.dataset.state !== 'drag') begin(aim)
  copy.value = aim.mode === 'copy'
  place(aim.at.x, aim.at.y)
  if (tilt.value && !reduced.value) {
    const deg = Math.max(-10, Math.min(10, aim.velocity.x * 10))
    tilt.value.style.transform = `rotate(${Math.round(deg * 10) / 10}deg)`
  }
}

function onEnd(e: DragEnd) {
  if (!root.value) return
  if (tilt.value) tilt.value.style.transform = ''
  if (e.kind === 'sent') {
    state('sent')
    if (reduced.value) {
      play([{ opacity: 1 }, { opacity: 0 }], 160, 'linear')
      timer = setTimeout(done, 180)
      return
    }
    // through the edge it was aimed at: a little beyond it, smaller, fading
    const a = e.aim
    const [ox, oy] = originOf(a?.edge, a?.pos ?? 0.5)
    const push = w * 0.45
    const out = a?.edge ? { left: [-push, 0], right: [push, 0], top: [0, -push], bottom: [0, push] }[a.edge] : [0, 0]
    const tx = a?.edge && hostW ? (ox / 100) * hostW + out[0]! : cur.x
    const ty = a?.edge && hostH ? (oy / 100) * hostH + out[1]! : cur.y
    root.value.style.transition = 'transform 280ms cubic-bezier(0.5, 0, 0.85, 0.5)'
    place(tx, ty)
    play([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0.55)', opacity: 0 }], 280, 'cubic-bezier(0.5, 0, 0.85, 0.5)')
    timer = setTimeout(done, 300)
    return
  }
  state('back')
  if (reduced.value) {
    play([{ opacity: 1 }, { opacity: 0 }], 160, 'linear')
    timer = setTimeout(done, 180)
    return
  }
  stopSpring = runSpring(createSpring(cur, grab), place, () => {
    stopSpring = null
    play([{ opacity: 1 }, { opacity: 0 }], 120, 'linear')
    timer = setTimeout(done, 140)
  })
}

function done() {
  timer = null
  settle()
  state('idle')
  copy.value = false
}

watch(
  () => props.spatial,
  (s, _o, onCleanup) => {
    if (!s) return
    const off = watchSpatialDrag(s, { aim: onAim, end: onEnd })
    onCleanup(() => { off(); settle(); state('idle') })
  },
  { immediate: true, flush: 'post' },
)
onBeforeUnmount(settle)
</script>

<style>
.mh-card {
  position: absolute;
  left: 0;
  top: 0;
  z-index: calc(var(--mh-z, 40) + 1);
  width: 160px;
  pointer-events: none;
  will-change: transform;
}
.mh-card[data-state='idle'] {
  display: none;
}
.mh-card__tilt {
  width: 100%;
  height: 100%;
  transition: transform 0.12s linear;
}
.mh-card__body {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: var(--mh-card-radius, 14px);
  corner-shape: squircle;
  background: var(--card, #fff);
  box-shadow: var(--glass-shadow, 0 12px 32px rgb(0 0 0 / 28%));
}
.mh-card__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.mh-card__face {
  position: absolute;
  inset: 12px;
  background:
    linear-gradient(var(--muted, #e4e4e7) 0 0) 0 0 / 55% 9px no-repeat,
    linear-gradient(var(--muted, #e4e4e7) 0 0) 0 20px / 100% 9px no-repeat,
    linear-gradient(var(--muted, #e4e4e7) 0 0) 0 38px / 82% 9px no-repeat;
}
.mh-card__badge {
  position: absolute;
  top: 8px;
  right: 8px;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 999px;
  background: var(--primary, #3b82f6);
  color: var(--primary-foreground, #fff);
}
@media (prefers-reduced-motion: reduce) {
  .mh-card__tilt {
    transition: none;
    transform: none !important;
  }
}
</style>
