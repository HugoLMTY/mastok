<!--
  MHandsChip — the status pill of a hands source. A hand icon with a dot (grey: off or
  starting, green: hands tracked, amber: error), a line that unfolds for what is happening ("Démarrage…", the error, or the
  gesture in progress passed as `text`), and, with `dominant`, the main-hand selector bound to `hands.dominant`.

  Mastok only draws. Nothing is started unless `manage` is set: by default a click emits `update:enabled` / `toggle` and the
  app starts or stops its source (and the recognizers) as it likes.

  Props   source (HandSource-like: status, error, onStatus)  hands (for `dominant` and `pose`)  enabled (default true)
          manage (start / stop `source` on click)  text (the line)  dominant (show the selector)  grabbing (a closed hand icon)  pulse (a number that
          changes when a gesture starts: the dot beats)  texts
  Events  update:enabled · toggle · update:dominant ('auto' | 'left' | 'right')
  Slot    default (after the pill: put the preview button there; give it `data-gos-no-drag`)
  Attributes  the root and its buttons carry `data-gos-no-drag` and `data-gos-no-air`
-->
<template>
  <div
    class="m-hands-chip"
    :class="[`m-hands-chip--${state}`, { 'm-hands-chip--beat': beat }]"
    role="group"
    :aria-label="t.hudToggle"
    v-bind="{ ...NOAIR, 'data-state': state }"
  >
    <button
      type="button"
      class="m-hands-chip__main"
      :aria-pressed="enabled"
      :title="title"
      :aria-label="title"
      v-bind="NOAIR"
      @click="toggle"
    >
      <span class="m-hands-chip__icon">
        <MHandsIcon :name="grabbing ? 'hand-grab' : 'hand'" :size="20" />
        <span class="m-hands-chip__dot" :class="`m-hands-chip__dot--${dot}`" />
      </span>
    </button>

    <div v-if="hands && dominant" class="m-hands-chip__fold" :class="{ 'm-hands-chip__fold--shut': !enabled }" :inert="!enabled">
      <div>
        <div class="m-hands-chip__seg" role="radiogroup" :aria-label="t.dominantLabel">
          <button
            v-for="o in SIDES"
            :key="o"
            type="button"
            role="radio"
            class="m-hands-chip__side"
            :class="{ 'm-hands-chip__side--on': side === o }"
            :aria-checked="side === o"
            v-bind="NOAIR"
            @click="setSide(o)"
          >{{ sideText(o) }}</button>
        </div>
      </div>
    </div>

    <div class="m-hands-chip__fold" :class="{ 'm-hands-chip__fold--shut': !line }" :inert="!line">
      <div>
        <span class="m-hands-chip__text" role="status">{{ kept }}</span>
      </div>
    </div>

    <slot />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { MHandsIcon } from './icon'
import { useMHandsTexts, type MHandsTexts } from './texts'
import type { HandsLike, SourceLike, SourceStatus } from './types'

const NOAIR: Record<string, string> = { 'data-gos-no-drag': '', 'data-gos-no-air': '' }
const SIDES = ['auto', 'left', 'right'] as const

const props = withDefaults(
  defineProps<{
    source?: SourceLike
    hands?: HandsLike
    enabled?: boolean
    manage?: boolean
    text?: string
    dominant?: boolean
    pulse?: number
    grabbing?: boolean
    texts?: Partial<MHandsTexts>
  }>(),
  { enabled: true },
)
const emit = defineEmits<{
  'update:enabled': [value: boolean]
  toggle: []
  'update:dominant': [value: 'auto' | 'left' | 'right']
}>()

const t = useMHandsTexts(() => props.texts)

// The source's status, as a ref (a source is a plain object).
const status = ref<SourceStatus>(props.source?.status ?? 'off')
const error = ref(props.source?.error ?? '')
let off: (() => void) | undefined
watch(
  () => props.source,
  (s) => {
    off?.()
    status.value = s?.status ?? 'off'
    error.value = s?.error ?? ''
    off = s?.onStatus((st, e) => { status.value = st; error.value = e })
  },
  { immediate: true },
)
onBeforeUnmount(() => off?.())

type ChipState = 'off' | 'starting' | 'on' | 'error'
const state = computed<ChipState>(() => {
  if (!props.enabled) return 'off'
  if (!props.source) return 'on'
  switch (status.value) {
    case 'live': return 'on'
    case 'loading':
    case 'connecting': return 'starting'
    case 'error': return 'error'
    default: return 'off'
  }
})
const dot = computed(() => ({ off: 'off', starting: 'wait', on: 'ok', error: 'error' })[state.value])

const title = computed(() => {
  const head = { off: t.value.chipOff, starting: t.value.chipStarting, on: t.value.chipOn, error: error.value || t.value.chipError }[state.value]
  return `${head} · ${props.enabled ? t.value.chipToggleOff : t.value.chipToggleOn}`
})

// The line: the app's text first, else what the source says.
const line = computed<string>(() => {
  if (!props.enabled) return ''
  if (state.value === 'error') return error.value || t.value.chipError
  if (props.text) return props.text
  if (state.value === 'starting') return t.value.chipStarting
  return ''
})
const kept = ref(line.value)
watch(line, (l) => { if (l) kept.value = l })

function toggle(): void {
  const next = !props.enabled
  emit('update:enabled', next)
  emit('toggle')
  const s = props.source
  if (props.manage && s) {
    if (next) void s.start?.()?.catch?.(() => {})
    else s.stop?.()
  }
}

// The dominant hand.
const side = ref<'auto' | 'left' | 'right' | 'nearest'>(props.hands?.dominant ?? 'auto')
watch(() => props.hands, (h) => { if (h) side.value = h.dominant })
function setSide(o: 'auto' | 'left' | 'right'): void {
  side.value = o
  if (props.hands) props.hands.dominant = o
  emit('update:dominant', o)
}
const sideText = (o: 'auto' | 'left' | 'right'): string => ({ auto: t.value.dominantAuto, left: t.value.dominantLeft, right: t.value.dominantRight })[o]

// A gesture starts: the dot beats.
const beat = ref(false)
let beatTimer = 0
watch(() => props.pulse, () => {
  clearTimeout(beatTimer)
  beat.value = false
  requestAnimationFrame(() => {
    beat.value = true
    beatTimer = window.setTimeout(() => { beat.value = false }, 750)
  })
})
onBeforeUnmount(() => clearTimeout(beatTimer))
</script>

<style>
.m-hands-chip {
  --mh-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  display: inline-flex;
  align-items: center;
  min-height: 48px;
  padding: 0 6px 0 2px;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: 16px;
  corner-shape: squircle;
  background: color-mix(in srgb, var(--card, #fff) 82%, transparent);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  box-shadow: var(--glass-shadow, 0 4px 18px rgb(0 0 0 / 14%));
  color: var(--foreground, #18181b);
  font-size: 13px;
  white-space: nowrap;
}

.m-hands-chip__main {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 14px;
  corner-shape: squircle;
  background: transparent;
  color: inherit;
  cursor: pointer;
  transition: background-color 0.15s ease, opacity 0.2s ease;
}

.m-hands-chip__main:hover,
.m-hands-chip__main[data-gos-air] {
  background: color-mix(in srgb, var(--foreground, #18181b) 8%, transparent);
}

.m-hands-chip__main:focus-visible,
.m-hands-chip__side:focus-visible {
  outline: 2px solid var(--ring, #3d6be5);
  outline-offset: -2px;
}

.m-hands-chip--off .m-hands-chip__main {
  opacity: 0.6;
}

.m-hands-chip__icon {
  position: relative;
  display: inline-flex;
}

.m-hands-chip__dot {
  --c: color-mix(in srgb, var(--foreground, #18181b) 40%, transparent);
  position: absolute;
  top: -3px;
  right: -5px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--c);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--c) 25%, transparent);
  transition: background-color 0.25s ease, box-shadow 0.25s ease;
}

.m-hands-chip__dot--ok { --c: var(--chart-2, #22c55e); }
.m-hands-chip__dot--error { --c: var(--destructive, #ef4444); }
.m-hands-chip__dot--wait { --c: var(--chart-4, #f59e0b); }

.m-hands-chip__dot::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  corner-shape: round;
  border: 2px solid var(--c);
  opacity: 0;
}

.m-hands-chip--beat .m-hands-chip__dot::after {
  animation: m-hands-beat 0.7s ease-out;
}

@keyframes m-hands-beat {
  from { opacity: 0.9; scale: 1; }
  to { opacity: 0; scale: 3.4; }
}

/* A part that opens from 0 to its width (grid 0fr → 1fr) while it fades: nothing pops. */
.m-hands-chip__fold {
  display: grid;
  grid-template-columns: 1fr;
  transition: grid-template-columns 0.28s var(--mh-ease), opacity 0.2s ease;
}

.m-hands-chip__fold > div {
  min-width: 0;
  overflow: hidden;
}

.m-hands-chip__fold--shut {
  grid-template-columns: 0fr;
  opacity: 0;
}

.m-hands-chip__text {
  display: block;
  width: min(170px, 34vw);
  padding: 0 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 500;
}

.m-hands-chip__seg {
  display: flex;
  gap: 2px;
  padding: 2px;
  margin: 0 2px;
  border-radius: 14px;
  corner-shape: squircle;
  background: color-mix(in srgb, var(--foreground, #18181b) 7%, transparent);
}

.m-hands-chip__side {
  min-width: 44px;
  height: 44px;
  padding: 0 10px;
  border: 0;
  border-radius: 12px;
  corner-shape: squircle;
  background: transparent;
  color: var(--muted-foreground, #71717a);
  font: inherit;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.m-hands-chip__side:hover,
.m-hands-chip__side[data-gos-air] {
  color: var(--foreground, #18181b);
}

.m-hands-chip__side--on {
  background: var(--primary, #3d6be5);
  color: var(--primary-foreground, #fff);
}

@media (prefers-reduced-motion: reduce) {
  .m-hands-chip__fold,
  .m-hands-chip__main,
  .m-hands-chip__dot,
  .m-hands-chip__side {
    transition: none;
  }

  .m-hands-chip--beat .m-hands-chip__dot::after {
    animation: none;
  }
}
</style>
