<!--
  MHandsHud — the overlay that tells what the hands are doing. A layer over
  everything (no room, no pointer: `pointer-events: none`) drawn from a `gesture-os/hands` instance:
  - **a mark per hand** (`hand` = the main one, `offhand` = the other, smaller and quieter) at the place of the hand on the
    screen (`hands.wall(role)` when the wall recognizer is on, else `hands.pose(role)`), soft-moved, fading in and out; it
    tightens while pinched (`pinched`) and fills while a fist holds;
  - **the hold ring** (`wall.hold`: thumbs-up shows a bulb, V a play icon, two fists a closed hand) and **the long-press ring**
    (`wall.pinchHold`, or `wall.grabHold` of gesture-os 0.9.0-rc.15: the fist that grabbed and stays still; shown from a fifth
    so a quick press does not flash it), all draining smoothly, plus a burst when a hold succeeds;
  - **a ripple where each press was taken** (`hand:pinch` / `hand:pinchHold`, and the fist's `hand:grabTap` / `hand:grabHold`,
    any role: wider for the long one, quieter for the offhand; `data-role` / `data-hand` say who acted — the event's `role`
    and `hand`);
  - **chevrons while a drag holds** (`wall.drag`: the four, then the two of the locked axis; a pinch drag only sideways) and a
    short hint under the mark the first seconds;
  - **the notice pill** at the top (`notice`: the action a gesture just did), ~1.6 s, replaced by the next;
  - **the source mark** at the top right: a button showing the camera is looking (a phone icon for a phone source), the reason
    it cannot, or that gestures are off. **The one control of the layer**: a click emits `toggle` / `update:enabled`; it carries
    `data-gos-no-air` (and `data-gos-no-drag`) so an air-tap never presses it (a stray pinch could turn the gestures off, and
    the hand could not turn them back on). Pass `buttonAttrs` for an app's own marker.

  Props   hands (required)  source  enabled (default true)  sourceKind ('camera' | 'phone' | 'stream')  showSource (default true)
          notice (`{ text, icon?, at }`)  holdsOff (`true`: hide the hold rings and the fist drag's chevrons and hint, a pinch drag keeps its own: a page where a held fist is part of a game. Or a list of the gestures to hide, the rest staying: `'fist'` (the fist drag's chevrons and hint), `'pinch'` (the pinch drag's), `'press'` (the long pinch's ring), `'thumbsUp'`, `'victory'` (their hold rings); `'palm'` is accepted and hides nothing, the HUD draws no palm hold)
          unit (px of one unit: the marks are 5 units; or the CSS variable `--m-hands-u`, default 20px)
          holdIcons (`{ thumbsUp, victory, press, fists }`: inline icon names)  buttonAttrs  noticeMs  hintMs  texts
  Events  update:enabled · toggle
  Slots   notice-icon ({ notice })
  Nothing pops in or out; with `prefers-reduced-motion` the marks do not move smoothly or scale, everything is a plain fade.
-->
<template>
  <div class="m-hands-hud" :style="unitStyle">
    <!-- a mark per hand: the wrapper is moved by direct style writes, the mark inside appears and goes -->
    <div v-for="role in ROLES" :key="role" :ref="(el) => setEl(role, el)" class="m-hands-hud__hand" v-bind="{ 'data-role': role, 'data-hand': st[role].side }">
      <Transition name="m-hands-hud-hand">
        <div
          v-if="st[role].engaged"
          class="m-hands-hud__mark"
          :class="{
            'm-hands-hud__mark--off': role === 'offhand',
            'm-hands-hud__mark--fist': st[role].pose === 'fist',
            'm-hands-hud__mark--pinched': st[role].pinched && !st[role].by,
            'm-hands-hud__mark--drag': !!st[role].by,
          }"
        >
          <span class="m-hands-hud__dot" />
          <Transition name="m-hands-hud-scroll">
            <div v-if="dragShown(role)" class="m-hands-hud__scroll">
              <MHandsIcon
                v-for="c in chevrons(role)"
                :key="c"
                :name="CHEVRONS[c].icon"
                :size="iconPx(1.8)"
                class="m-hands-hud__chev"
                :class="`m-hands-hud__chev--${c}`"
              />
            </div>
          </Transition>
          <Transition name="m-hands-hud-fade">
            <span v-if="dragShown(role, true)" class="m-hands-hud__hint">{{ st[role].hint === 'fist' ? t.hintFist : t.hintPinch }}</span>
          </Transition>
          <Transition name="m-hands-hud-fade">
            <div v-if="ringShown(role)" :key="st[role].ring!" class="m-hands-hud__hold" v-bind="{ 'data-ring': st[role].ring }">
              <svg class="m-hands-hud__arc" viewBox="0 0 100 100" aria-hidden="true">
                <circle class="m-hands-hud__track" cx="50" cy="50" r="46" />
                <circle class="m-hands-hud__fill" cx="50" cy="50" r="46" />
              </svg>
              <MHandsIcon class="m-hands-hud__hold-icon" :name="icons[st[role].ring!]" :size="iconPx(2.4)" />
            </div>
          </Transition>
          <span v-if="st[role].burst" :key="st[role].burst" class="m-hands-hud__burst" @animationend="st[role].burst = 0" />
        </div>
      </Transition>
    </div>

    <!-- a ripple where each press was taken -->
    <div
      v-for="r in ripples"
      :key="r.id"
      class="m-hands-hud__hand m-hands-hud__hand--ripple"
      :style="{ '--hx': r.x, '--hy': r.y }"
    >
      <span
        class="m-hands-hud__tap"
        :class="{ 'm-hands-hud__tap--long': r.long, 'm-hands-hud__tap--off': r.role === 'offhand' }"
        v-bind="{ 'data-role': r.role, 'data-hand': r.hand ?? '' }"
        @animationend="drop(r.id)"
      />
    </div>

    <!-- the notice -->
    <div class="m-hands-hud__top" :class="{ 'm-hands-hud__top--low': lowered }" :style="lowered ? { '--m-hands-low': `${lowPx}px` } : undefined">
      <Transition name="m-hands-hud-notice" mode="out-in">
        <div v-if="shown" :key="shown.at" class="m-hands-hud__notice" role="status">
          <slot name="notice-icon" :notice="shown"><MHandsIcon v-if="shown.icon" :name="shown.icon as IconName" :size="iconPx(2.4)" /></slot>
          <span class="m-hands-hud__text">{{ shown.text }}</span>
        </div>
      </Transition>
    </div>

    <!-- the source mark: the one button of the layer -->
    <div v-if="showSource" ref="cameraEl" class="m-hands-hud__camera">
      <Transition name="m-hands-hud-fade" mode="out-in">
        <button
          v-if="markKey"
          :key="markKey"
          type="button"
          class="m-hands-hud__cam"
          :class="{
            'm-hands-hud__cam--soft': markKey === 'starting',
            'm-hands-hud__cam--problem': !!problem,
            'm-hands-hud__cam--off': markKey === 'off',
          }"
          :aria-pressed="enabled"
          :aria-label="t.hudToggle"
          :title="`${markText.replace(/\.$/, '')}. ${enabled ? t.hudClickOff : t.hudClickOn}`"
          v-bind="{ ...NOAIR, ...buttonAttrs }"
          @pointerdown.stop
          @click="toggle"
        >
          <MHandsIcon :name="markIcon" :size="iconPx(problem ? 2 : 1.8)" />
          <span v-if="problem" class="m-hands-hud__problem" role="status">{{ problem }}</span>
          <span v-else class="m-hands-hud__sr">{{ markText }}</span>
        </button>
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import type { HandEvent } from 'gesture-os/hands'
import { MHandsIcon } from './icon'
import type { ICONS } from '../icons'
import { useHandsLoop } from './loop'
import { useMHandsTexts, type MHandsTexts } from './texts'
import type { HandsLike, HandsNotice, HoldsOffGesture, SourceLike, SourceStatus } from './types'

type IconName = keyof typeof ICONS
type Role = 'hand' | 'offhand'
type RingKind = 'thumbsUp' | 'victory' | 'press' | 'fists'

const ROLES: Role[] = ['hand', 'offhand']
const NOAIR: Record<string, string> = { 'data-gos-no-drag': '', 'data-gos-no-air': '' }
const CHEVRONS = {
  up: { icon: 'chevron-up' as IconName },
  right: { icon: 'chevron-right' as IconName },
  down: { icon: 'chevron-down' as IconName },
  left: { icon: 'chevron-left' as IconName },
}
/** The long pinch's ring only shows from this share: a quick press does not flash it. */
const PRESS_SHOWN = 0.2

const props = withDefaults(
  defineProps<{
    hands: HandsLike
    source?: SourceLike
    enabled?: boolean
    sourceKind?: 'camera' | 'phone' | 'stream'
    showSource?: boolean
    notice?: HandsNotice | null
    holdsOff?: boolean | readonly HoldsOffGesture[]
    unit?: number
    holdIcons?: Partial<Record<RingKind, IconName>>
    buttonAttrs?: Record<string, string>
    noticeMs?: number
    hintMs?: number
    texts?: Partial<MHandsTexts>
  }>(),
  { enabled: true, sourceKind: 'camera', showSource: true, noticeMs: 1600, hintMs: 3000 },
)
const emit = defineEmits<{ 'update:enabled': [value: boolean]; toggle: [] }>()
const t = useMHandsTexts(() => props.texts)

const unitStyle = computed(() => (props.unit ? { '--m-hands-u': `${props.unit}px` } : undefined))
const iconPx = (n: number): number => Math.round((props.unit ?? 20) * n)
const icons = computed<Record<RingKind, IconName>>(() => ({
  thumbsUp: 'lightbulb',
  victory: 'play',
  press: 'flip-horizontal-2',
  fists: 'hand-grab',
  ...props.holdIcons,
}))

// ---- the marks: discrete state in a reactive object (set only when it changes), positions and progress by direct writes
interface RoleState {
  engaged: boolean
  pose: string
  pinched: boolean
  by: 'fist' | 'pinch' | null
  axis: 'x' | 'y' | null
  ring: RingKind | null
  hint: 'fist' | 'pinch' | null
  burst: number
  side: string
}
const fresh = (): RoleState => ({ engaged: false, pose: 'other', pinched: false, by: null, axis: null, ring: null, hint: null, burst: 0, side: '' })
const st = reactive<Record<Role, RoleState>>({ hand: fresh(), offhand: fresh() })
const els: Partial<Record<Role, HTMLElement>> = {}
const setEl = (role: Role, el: unknown): void => {
  if (el) els[role] = el as HTMLElement
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))
const lastHold: Record<Role, number> = { hand: 0, offhand: 0 }
const hintTimer: Partial<Record<Role, ReturnType<typeof setTimeout>>> = {}

/** What `holdsOff === true` switches off: the fist drag and the rings. A pinch drag still changes pages there, so it keeps its own. */
const ALL_OFF: readonly HoldsOffGesture[] = ['fist', 'thumbsUp', 'victory', 'press', 'fists']
/** Is this gesture's drawing switched off by `holdsOff` (the boolean, or the list)? */
function off(g: HoldsOffGesture): boolean {
  const h = props.holdsOff
  if (!h) return false
  return (h === true ? ALL_OFF : h).includes(g)
}
function dragShown(role: Role, hint = false): boolean {
  const { by, hint: h } = st[role]
  const which = hint ? h : by
  return !!which && !off(which)
}
const ringShown = (role: Role): boolean => {
  const ring = st[role].ring
  return !!ring && !off(ring)
}

function chevrons(role: Role): ('up' | 'right' | 'down' | 'left')[] {
  const { by, axis } = st[role]
  if (axis === 'x' || by === 'pinch') return ['right', 'left']
  return axis === 'y' ? ['up', 'down'] : ['up', 'right', 'down', 'left']
}

function readRole(role: Role): void {
  const w = props.hands.wall(role)
  const p = props.hands.pose(role)
  const s = st[role]
  const engaged = w ? w.engaged : !!p
  const x = w ? w.x : p?.x
  const y = w ? w.y : p?.y
  if (s.engaged !== engaged) s.engaged = engaged
  const pose = (w ? w.pose : p?.pose) ?? s.pose
  if (engaged && s.pose !== pose) s.pose = pose
  const side = p?.handedness ?? ''
  if (s.side !== side) s.side = side
  const el = els[role]
  if (engaged && el && x !== undefined && y !== undefined) {
    el.style.setProperty('--hx', String(clamp01(x)))
    el.style.setProperty('--hy', String(clamp01(y)))
  }
  const pinched = !!w?.pinched
  if (s.pinched !== pinched) s.pinched = pinched
  const by = w?.drag?.by ?? null
  if (s.by !== by) {
    s.by = by
    clearTimeout(hintTimer[role])
    s.hint = by
    if (by) hintTimer[role] = setTimeout(() => { s.hint = null }, props.hintMs)
  }
  const axis = w?.drag?.axis ?? null
  if (s.axis !== axis) s.axis = axis
  // the ring: a hold (thumbs-up, V, two fists) or the long press (pinch, or the fist that stays still) from a fifth; progress
  // straight to a CSS variable
  let ring: RingKind | null = null
  let progress = 0
  if (w?.hold) { ring = w.hold.kind; progress = w.hold.progress }
  else if ((w?.pinchHold ?? 0) >= PRESS_SHOWN) { ring = 'press'; progress = w!.pinchHold }
  else if ((w?.grabHold ?? 0) >= PRESS_SHOWN) { ring = 'press'; progress = w!.grabHold! }
  if (s.ring !== ring) s.ring = ring
  const prev = lastHold[role]
  // a hold that ended almost full while the hand stays: it succeeded
  if (!w?.hold && prev >= 0.85 && engaged) s.burst = Date.now()
  lastHold[role] = w?.hold ? w.hold.progress : 0
  els[role]?.style.setProperty('--hold', String(progress))
}

useHandsLoop(
  () => props.source,
  () => {
    for (const r of ROLES) readRole(r)
  },
)

// ---- a ripple where each press was taken, from the bus: observing only (we never take the event)
interface Ripple { id: number; x: number; y: number; long: boolean; role: string; hand: string | null }
const ripples = shallowRef<Ripple[]>([])
let rid = 0
const drop = (id: number): void => { ripples.value = ripples.value.filter((r) => r.id !== id) }
function onPress(long: boolean) {
  return (e: HandEvent): void => {
    if (e.x === undefined || e.y === undefined) return
    ripples.value = [...ripples.value.slice(-5), { id: ++rid, x: clamp01(e.x), y: clamp01(e.y), long, role: e.role, hand: e.hand }]
  }
}
let offBus: Array<() => void> = []
watch(
  () => props.hands,
  (h) => {
    offBus.forEach((f) => f())
    offBus = []
    for (const role of ROLES) {
      for (const [gesture, long] of [['pinch', false], ['pinchHold', true], ['grabTap', false], ['grabHold', true]] as const) {
        const handler = onPress(long)
        // the highest priority, and no `true`: every other handler still gets the press
        offBus.push(h.on(`${role}:${gesture}`, (e) => { handler(e) }, { priority: Number.MAX_SAFE_INTEGER, id: 'mastok-hud' }))
      }
    }
  },
  { immediate: true },
)

// ---- the notice
const shown = ref<HandsNotice | null>(null)
let noticeTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => props.notice,
  (n) => {
    if (!n) return
    shown.value = n
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => { shown.value = null }, props.noticeMs)
  },
  { immediate: true },
)

// ---- the source mark
const status = ref<SourceStatus>(props.source?.status ?? 'off')
const error = ref(props.source?.error ?? '')
let offStatus: (() => void) | undefined
watch(
  () => props.source,
  (s) => {
    offStatus?.()
    status.value = s?.status ?? 'off'
    error.value = s?.error ?? ''
    offStatus = s?.onStatus((st2, e) => { status.value = st2; error.value = e })
  },
  { immediate: true },
)
/** Why the camera cannot (a phone source is never reproached for the camera). */
const problem = computed<string | null>(() => (props.enabled && props.sourceKind !== 'phone' && status.value === 'error' ? error.value || t.value.chipError : null))
const markKey = computed<string | null>(() => {
  if (!props.enabled) return 'off'
  if (props.sourceKind === 'phone') return 'phone'
  if (!props.source) return props.sourceKind
  if (status.value === 'off') return null
  return status.value === 'loading' || status.value === 'connecting' ? 'starting' : status.value === 'error' ? 'error' : props.sourceKind
})
const markIcon = computed<IconName>(() => {
  if (markKey.value === 'phone') return 'smartphone'
  if (markKey.value === 'off' || problem.value) return 'camera-off'
  return props.sourceKind === 'stream' ? 'video' : 'camera'
})
const markText = computed(() => {
  if (markKey.value === 'off') return t.value.hudCameraOff
  if (markKey.value === 'starting') return props.sourceKind === 'stream' ? t.value.hudStreamStarting : t.value.hudCameraStarting
  if (problem.value) return problem.value
  return props.sourceKind === 'phone' ? t.value.hudPhoneOn : props.sourceKind === 'stream' ? t.value.hudStreamOn : t.value.hudCameraOn
})

// ---- the notice makes room for the problem line (same corner band): it slides below the source mark while a problem shows
const cameraEl = ref<HTMLElement | null>(null)
const lowPx = ref(0)
const lowered = computed(() => props.showSource && !!problem.value)
function measureLow(): void {
  const h = cameraEl.value?.getBoundingClientRect().height ?? 0
  const u = props.unit ?? (parseFloat(getComputedStyle(cameraEl.value ?? document.body).getPropertyValue('--m-hands-u')) || 20)
  const next = Math.round(h + u * 1.5)
  if (next !== lowPx.value) lowPx.value = next
}
let sizeObs: ResizeObserver | undefined
watch(
  [cameraEl, problem],
  async () => {
    await nextTick()
    if (!lowered.value) return
    measureLow()
    if (typeof ResizeObserver !== 'undefined' && cameraEl.value && !sizeObs) {
      sizeObs = new ResizeObserver(measureLow)
      sizeObs.observe(cameraEl.value)
    }
  },
  { flush: 'post' },
)
function toggle(): void {
  emit('update:enabled', !props.enabled)
  emit('toggle')
}

onBeforeUnmount(() => {
  offBus.forEach((f) => f())
  offStatus?.()
  sizeObs?.disconnect()
  clearTimeout(noticeTimer)
  for (const r of ROLES) clearTimeout(hintTimer[r])
})
</script>

<style>
.m-hands-hud {
  --u: var(--m-hands-u, 20px);
  position: absolute;
  inset: 0;
  z-index: 4;
  overflow: hidden;
  pointer-events: none;
  /* the container units of the marks are those of the whole layer */
  container-type: size;
  color: var(--foreground, #18181b);
}

.m-hands-hud__hand {
  --hx: 0.5;
  --hy: 0.5;
  --hold: 0;
  position: absolute;
  top: 0;
  left: 0;
  width: 0;
  height: 0;
  transform: translate3d(calc(var(--hx) * 100cqw), calc(var(--hy) * 100cqh), 0);
  transition: transform 120ms linear;
}

.m-hands-hud__mark {
  position: absolute;
  top: calc(var(--u) * -2.5);
  left: calc(var(--u) * -2.5);
  width: calc(var(--u) * 5);
  height: calc(var(--u) * 5);
  transition: transform 0.2s ease;
}

.m-hands-hud__mark--fist { transform: scale(0.72); }
.m-hands-hud__mark--pinched { transform: scale(0.82); }
.m-hands-hud__mark--pinched .m-hands-hud__dot,
.m-hands-hud__mark--drag .m-hands-hud__dot { border-color: var(--primary, #3d6be5); }

/* the other hand: smaller, paler */
.m-hands-hud__mark--off {
  opacity: 0.6;
  scale: 0.7;
}

.m-hands-hud__dot {
  position: absolute;
  inset: 0;
  border: calc(var(--u) * 0.25) solid var(--foreground, #18181b);
  border-radius: 50%;
  corner-shape: round;
  background: color-mix(in srgb, var(--foreground, #18181b) 8%, transparent);
  box-shadow: var(--float-shadow, 0 2px 10px rgb(0 0 0 / 20%));
  transition: background-color 0.2s ease, border-color 0.2s ease;
}

.m-hands-hud__mark--fist .m-hands-hud__dot {
  background: var(--primary, #3d6be5);
  border-color: var(--primary, #3d6be5);
}

/* a drag: chevrons around the mark */
.m-hands-hud__scroll {
  position: absolute;
  inset: calc(var(--u) * -1.6);
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.m-hands-hud__chev {
  position: absolute;
  --dx: 0;
  --dy: 0;
  transform: translate(calc(var(--dx) * var(--u) * 0.4), calc(var(--dy) * var(--u) * 0.4));
}

.m-hands-hud__chev--up { top: calc(var(--u) * -1); left: calc(50% - var(--u) * 0.9); --dy: -1; }
.m-hands-hud__chev--down { bottom: calc(var(--u) * -1); left: calc(50% - var(--u) * 0.9); --dy: 1; }
.m-hands-hud__chev--left { left: calc(var(--u) * -1); top: calc(50% - var(--u) * 0.9); --dx: -1; }
.m-hands-hud__chev--right { right: calc(var(--u) * -1); top: calc(50% - var(--u) * 0.9); --dx: 1; }

.m-hands-hud__hint {
  position: absolute;
  top: calc(100% + var(--u) * 5.6);   /* below the down chevron (scroll inset 1.6u + 1u + 0.4u travel + its height) */
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  font-size: calc(var(--u) * 1.6);
  font-weight: 600;
  text-shadow: 0 0 calc(var(--u) * 0.8) var(--background, #fff);
}

/* the hold rings */
.m-hands-hud__hold {
  position: absolute;
  top: calc(var(--u) * -1.2);
  left: calc(var(--u) * -1.2);
  width: calc(var(--u) * 7.4);
  height: calc(var(--u) * 7.4);
  display: grid;
  place-items: center;
}

.m-hands-hud__mark--fist .m-hands-hud__hold { transform: scale(1.39); }

.m-hands-hud__arc {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.m-hands-hud__track,
.m-hands-hud__fill {
  fill: none;
  stroke-width: 6;
}

.m-hands-hud__track { stroke: var(--border, #d4d4d8); }

.m-hands-hud__fill {
  stroke: var(--primary, #3d6be5);
  stroke-linecap: round;
  stroke-dasharray: 289.03px;
  stroke-dashoffset: calc(289.03px * (1 - var(--hold)));
  transition: stroke-dashoffset 120ms linear;
}

.m-hands-hud__hold-icon { position: relative; opacity: 0.85; }

.m-hands-hud__burst {
  position: absolute;
  inset: calc(var(--u) * -1.2);
  border: calc(var(--u) * 0.35) solid var(--primary, #3d6be5);
  border-radius: 50%;
  corner-shape: round;
  animation: m-hands-burst 520ms ease-out forwards;
}

@keyframes m-hands-burst {
  from { opacity: 0.9; transform: scale(0.8); }
  to { opacity: 0; transform: scale(2.2); }
}

/* a ripple where a press was taken */
.m-hands-hud__tap {
  position: absolute;
  top: calc(var(--u) * -2.5);
  left: calc(var(--u) * -2.5);
  width: calc(var(--u) * 5);
  height: calc(var(--u) * 5);
  border: calc(var(--u) * 0.3) solid var(--primary, #3d6be5);
  border-radius: 50%;
  corner-shape: round;
  animation: m-hands-tap 420ms ease-out forwards;
}

.m-hands-hud__tap--long { animation-duration: 620ms; --tap-scale: 3.2; }
.m-hands-hud__tap--off { border-color: var(--chart-5, #57c0f3); opacity: 0.7; }

@keyframes m-hands-tap {
  from { opacity: 0.95; transform: scale(0.5); }
  to { opacity: 0; transform: scale(var(--tap-scale, 2)); }
}

/* appear / go */
.m-hands-hud-hand-enter-active,
.m-hands-hud-hand-leave-active,
.m-hands-hud-notice-enter-active,
.m-hands-hud-notice-leave-active,
.m-hands-hud-fade-enter-active,
.m-hands-hud-fade-leave-active,
.m-hands-hud-scroll-enter-active,
.m-hands-hud-scroll-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.m-hands-hud-hand-enter-from { opacity: 0; transform: scale(0.6); }
.m-hands-hud-hand-leave-to,
.m-hands-hud-fade-enter-from,
.m-hands-hud-fade-leave-to,
.m-hands-hud-notice-enter-from,
.m-hands-hud-notice-leave-to { opacity: 0; }
.m-hands-hud-scroll-enter-from,
.m-hands-hud-scroll-leave-to { opacity: 0; transform: scale(0.8); }
.m-hands-hud-notice-enter-from { transform: translateY(calc(var(--u) * -1)); }

/* the notice */
.m-hands-hud__top {
  position: absolute;
  top: calc(var(--u) * 2);
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  height: calc(var(--u) * 5);
  transition: transform 0.3s var(--ease-default, ease);
}

/* a problem line shows at the top right: the notice steps down below it instead of overlapping */
.m-hands-hud__top--low { transform: translateY(var(--m-hands-low, calc(var(--u) * 5))); }

.m-hands-hud__notice {
  display: flex;
  align-items: center;
  gap: var(--u);
  height: calc(var(--u) * 5);
  padding: 0 calc(var(--u) * 2.4) 0 calc(var(--u) * 1.8);
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: calc(var(--u) * 2.5);
  corner-shape: round;
  background: color-mix(in srgb, var(--card, #fff) 82%, transparent);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  box-shadow: var(--glass-shadow, 0 4px 18px rgb(0 0 0 / 14%));
  font-size: calc(var(--u) * 2);
  white-space: nowrap;
}

.m-hands-hud__text { font-weight: 600; }

/* the source mark */
.m-hands-hud__camera {
  position: absolute;
  top: calc(var(--u) * 2);
  right: calc(var(--u) * 2);
  display: flex;
  justify-content: flex-end;
  max-width: calc(var(--u) * 26);
  min-height: calc(var(--u) * 2);
}

.m-hands-hud__cam {
  display: inline-flex;
  align-items: flex-start;
  justify-content: flex-end;
  gap: calc(var(--u) * 0.8);
  /* a target of 5 units around an icon of 2, the icon in the corner */
  min-width: max(44px, calc(var(--u) * 5));
  min-height: max(44px, calc(var(--u) * 5));
  margin: calc(var(--u) * -1.5);
  padding: calc(var(--u) * 1.5);
  border: 0;
  border-radius: calc(var(--u) * 2.5);
  corner-shape: round;
  background: transparent;
  color: var(--muted-foreground, #71717a);
  font: inherit;
  opacity: 0.7;
  cursor: pointer;
  pointer-events: auto;
  transition: opacity 0.2s ease;
}

.m-hands-hud__cam:hover,
.m-hands-hud__cam:focus-visible,
.m-hands-hud__cam[data-gos-air] { opacity: 1; }
.m-hands-hud__cam:focus-visible { outline: 2px solid var(--ring, #3d6be5); outline-offset: calc(var(--u) * -0.6); }
.m-hands-hud__cam--off { opacity: 0.4; }
.m-hands-hud__cam--soft { animation: m-hands-pulse 1800ms ease-in-out infinite; }
.m-hands-hud__cam--problem { opacity: 1; color: var(--foreground, #18181b); }

.m-hands-hud__problem {
  font-size: calc(var(--u) * 1.5);
  line-height: calc(var(--u) * 2);
  text-align: right;
}

.m-hands-hud__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

@keyframes m-hands-pulse {
  0%, 100% { opacity: 0.25; }
  50% { opacity: 0.8; }
}

/* without motion: plain fades, nothing slides or grows */
@media (prefers-reduced-motion: reduce) {
  .m-hands-hud__hand,
  .m-hands-hud__fill,
  .m-hands-hud__scroll,
  .m-hands-hud__chev,
  .m-hands-hud__mark,
  .m-hands-hud__top { transition: none; }

  .m-hands-hud__mark,
  .m-hands-hud__mark--fist,
  .m-hands-hud__mark--pinched,
  .m-hands-hud__mark--off,
  .m-hands-hud__mark--fist .m-hands-hud__hold,
  .m-hands-hud__chev,
  .m-hands-hud__scroll { transform: none; scale: none; }

  .m-hands-hud__burst,
  .m-hands-hud__tap { animation: m-hands-fade 300ms linear forwards; }
  .m-hands-hud__cam--soft { animation: none; }

  .m-hands-hud-hand-enter-from,
  .m-hands-hud-scroll-enter-from,
  .m-hands-hud-scroll-leave-to,
  .m-hands-hud-notice-enter-from { transform: none; }

  @keyframes m-hands-fade {
    from { opacity: 0.9; }
    to { opacity: 0; }
  }
}
</style>
