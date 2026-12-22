<!--
  MHandsAim — the viewfinder: a ring that follows where the hand points on the screen
  (`hands.finder`: `active`, `x`, `y` from 0 to 1, `two` for the two-finger L), over everything, taking no room and no pointer.
  Over something (`over`) it takes the primary colour and shows `label`; with two fingers the ring is dashed; a click makes a
  ring go out of it (a tap of the virtual pointer, or `click()`).

  Props   hands      a `gesture-os/hands` instance (reads `hands.finder`, and `hands.pose('hand').handedness` to put the label on the
                     side away from the main hand)
          source     optional: its frames drive the updates (otherwise one read per animation frame)
          pointer    optional: the virtual pointer the finder drives (`createVirtualPointer`): its `down()` is the click, the ring goes
                     out of the viewfinder (shift held = two fingers). Without it call `click()` yourself
          label      the name of what is aimed at ("Isoler · Porte"); `over` says there is something
          over       the aim is over something (colours the ring)
          side       'auto' | 'left' | 'right': where the label goes (auto: away from the main hand, else away from the screen edge)
          fixed      position: fixed over the window instead of absolute over the parent (default true)
  Expose  click(kind?)  kind: 'hit' (default) | 'clear' | 'miss'
-->
<template>
  <div ref="root" class="m-hands-aim" :class="{ 'm-hands-aim--fixed': fixed }" aria-hidden="true" v-bind="NOAIR">
    <Transition name="m-hands-aim">
      <div v-if="active" ref="at" class="m-hands-aim__at">
        <div
          class="m-hands-aim__cursor"
          :class="{ 'm-hands-aim__cursor--two': two, 'm-hands-aim__cursor--over': over || two, 'm-hands-aim__cursor--flip': flip }"
        >
          <span class="m-hands-aim__ring" />
          <span class="m-hands-aim__dot" />
          <span v-if="pulse" :key="pulse.n" class="m-hands-aim__pulse" :class="`m-hands-aim__pulse--${pulse.kind}`" @animationend="pulse = null" />
          <span class="m-hands-aim__label" :class="{ 'm-hands-aim__label--on': !!label }">{{ kept }}</span>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useHandsLoop } from './loop'
import type { HandsLike, PointerLike, SourceLike } from './types'

const NOAIR: Record<string, string> = { 'data-gos-no-air': '' }

const props = withDefaults(
  defineProps<{
    hands: HandsLike
    source?: SourceLike
    pointer?: PointerLike
    label?: string
    over?: boolean
    side?: 'auto' | 'left' | 'right'
    fixed?: boolean
  }>(),
  { side: 'auto', fixed: true },
)

const root = ref<HTMLElement>()
const at = ref<HTMLElement>()
const active = ref(false)
const two = ref(false)
const flip = ref(false)

const kept = ref(props.label ?? '')
watch(() => props.label, (l) => { if (l) kept.value = l })

// The label goes to the left of the ring when told so, or away from the main hand, or away from the screen's right edge.
function flipFor(x: number): boolean {
  if (props.side === 'left') return true
  if (props.side === 'right') return false
  const side = props.hands.pose('hand')?.handedness ?? null
  if (x > 0.85) return true
  if (x < 0.15) return false
  if (side === 'right') return true
  if (side === 'left') return false
  return x > 0.7
}

let lastX = -1
let lastY = -1
function run(): void {
  const f = props.hands.finder
  if (active.value !== f.active) active.value = f.active
  if (two.value !== f.two) two.value = f.two
  if (!f.active) return
  const x = Math.min(1, Math.max(0, f.x))
  const y = Math.min(1, Math.max(0, f.y))
  const fl = flipFor(x)
  if (flip.value !== fl) flip.value = fl
  // The position is written straight to the element (no re-render): the viewfinder's own values move at the camera's rate.
  const el = at.value
  if (el && (x !== lastX || y !== lastY)) {
    el.style.setProperty('--ax', String(x))
    el.style.setProperty('--ay', String(y))
    lastX = x
    lastY = y
  }
}
useHandsLoop(() => props.source, run)
// The element appears one tick after `active`: place it as soon as it is there.
watch(at, (el) => { if (el) { lastX = -1; run() } })

const pulse = ref<{ n: number; kind: 'hit' | 'clear' | 'miss' } | null>(null)
let n = 0
function click(kind: 'hit' | 'clear' | 'miss' = 'hit'): void {
  pulse.value = { n: ++n, kind }
}

// The virtual pointer's `down` is the viewfinder's click: wrap it (put back when unmounted).
let restore: (() => void) | undefined
watch(
  () => props.pointer,
  (p) => {
    restore?.()
    restore = undefined
    if (!p) return
    const orig = p.down
    p.down = function (this: unknown, opts) {
      click(opts?.mods?.shift ? 'clear' : 'hit')
      return orig.call(p, opts)
    }
    restore = () => { p.down = orig }
  },
  { immediate: true },
)
onBeforeUnmount(() => restore?.())
defineExpose({ click })
</script>

<style>
.m-hands-aim {
  position: absolute;
  inset: 0;
  z-index: 60;
  overflow: hidden;
  pointer-events: none;
  container-type: size;
}

.m-hands-aim--fixed {
  position: fixed;
}

.m-hands-aim__at {
  --ax: 0.5;
  --ay: 0.5;
  position: absolute;
  top: 0;
  left: 0;
  transform: translate3d(calc(var(--ax) * 100cqw), calc(var(--ay) * 100cqh), 0);
  transition: transform 70ms linear;
}

.m-hands-aim__cursor {
  --c: #fff;
  position: absolute;
  left: 0;
  top: 0;
  width: 0;
  height: 0;
}

.m-hands-aim__cursor--over {
  --c: var(--primary, #3d6be5);
}

.m-hands-aim__ring,
.m-hands-aim__pulse {
  position: absolute;
  left: -16px;
  top: -16px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  corner-shape: round;
}

.m-hands-aim__ring {
  border: 2px solid var(--c);
  background: color-mix(in srgb, var(--c) 12%, transparent);
  box-shadow: 0 0 0 1px rgb(0 0 0 / 35%), 0 2px 10px rgb(0 0 0 / 30%);
  transition: border-color 0.15s ease, background-color 0.15s ease, scale 0.15s ease;
}

.m-hands-aim__cursor--over .m-hands-aim__ring {
  scale: 1.12;
}

.m-hands-aim__cursor--two .m-hands-aim__ring {
  border-style: dashed;
}

.m-hands-aim__dot {
  position: absolute;
  left: -3px;
  top: -3px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--c);
  box-shadow: 0 0 0 1px rgb(0 0 0 / 35%);
  transition: background-color 0.15s ease;
}

.m-hands-aim__pulse {
  border: 2px solid var(--primary, #3d6be5);
  opacity: 0;
  animation: m-hands-aim-pulse 0.55s ease-out;
}

.m-hands-aim__pulse--clear {
  border-color: var(--foreground, #18181b);
}

.m-hands-aim__pulse--miss {
  border-color: color-mix(in srgb, var(--foreground, #18181b) 45%, transparent);
}

@keyframes m-hands-aim-pulse {
  from { opacity: 0.95; scale: 1; }
  to { opacity: 0; scale: 2.4; }
}

.m-hands-aim__label {
  position: absolute;
  left: 24px;
  top: -13px;
  padding: 4px 9px;
  border-radius: 8px;
  corner-shape: squircle;
  background: color-mix(in srgb, var(--card, #fff) 92%, transparent);
  color: var(--foreground, #18181b);
  box-shadow: 0 2px 10px rgb(0 0 0 / 25%);
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  opacity: 0;
  translate: -4px 0;
  transition: opacity 0.18s ease, translate 0.18s ease;
}

.m-hands-aim__label--on {
  opacity: 1;
  translate: 0 0;
}

.m-hands-aim__cursor--flip .m-hands-aim__label {
  left: auto;
  right: 24px;
  translate: 4px 0;
}

.m-hands-aim__cursor--flip .m-hands-aim__label--on {
  translate: 0 0;
}

.m-hands-aim-enter-active,
.m-hands-aim-leave-active {
  transition: opacity 0.2s ease;
}

.m-hands-aim-enter-from,
.m-hands-aim-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .m-hands-aim__pulse {
    animation: none;
  }

  .m-hands-aim__at,
  .m-hands-aim__ring,
  .m-hands-aim__label {
    transition: none;
  }

  .m-hands-aim__cursor--over .m-hands-aim__ring {
    scale: 1;
  }

  .m-hands-aim__label,
  .m-hands-aim__cursor--flip .m-hands-aim__label {
    translate: 0 0;
  }
}
</style>
