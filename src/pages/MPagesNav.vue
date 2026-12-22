<!--
  MPagesNav — the bar of dots of gesture-os/pages: one native button per page shown (`on !== false`), the page's icon (a Lucide name
  from `page.icon`, resolved by `provideMLayoutIcons` or the `icons` prop) or, with no icon, the initials of its name. A click goes
  to the page (`pages.go`, then `pages.touch()` so the idle timer restarts); `aria-current="page"` marks the current one. A bar slides
  under the current button (`--mpg-ms`); it does not slide the first time nor when the list changes size, it is simply put there.
  No key handler: the buttons are native, Tab and Enter work as they are.
  **Nothing places it.** The bar is an inline box in its parent's flow: no corner, no offset, no `position` of its own (the bar under
  the buttons is inside it). Where it goes is the app's, with its own class or wrapper. The slot `after` is drawn after the buttons,
  inside the bar's glass (a counter, a menu button, anything of the app's); it takes part in the bar's size, which the sliding mark
  follows. Sizes: `--mpg-target`, `--mpg-gap`, `--mpg-pad`, `--mpg-bar`, `--mpg-dot-size`, `--mpg-dots-bottom`.
-->
<template>
  <nav
    ref="nav"
    class="mpg-nav"
    :class="{ 'mpg-nav--still': still }"
    :aria-label="t.label"
    :style="{ '--mpg-bar-x': `${bar.x}px`, '--mpg-bar-w': `${bar.w}px` }"
  >
    <span class="mpg-nav__bar" :class="{ 'mpg-nav__bar--on': bar.on }" aria-hidden="true" />
    <button
      v-for="(page, i) in list"
      :key="page.id"
      type="button"
      class="mpg-nav__btn"
      :class="{ 'mpg-nav__btn--on': i === index }"
      :aria-label="labelOf(page)"
      :aria-current="i === index ? 'page' : undefined"
      v-bind="{ 'data-mpg-nav': page.id }"
      @click="go(page)"
    >
      <slot name="icon" :page="page" :active="i === index">
        <component :is="iconOf(page)" v-if="iconOf(page)" :size="20" :stroke-width="1.9" aria-hidden="true" />
        <span v-else class="mpg-nav__initials" aria-hidden="true">{{ initialsOf(page.name ?? page.id) }}</span>
      </slot>
      <TransitionGroup v-for="host in dotHosts" :key="host" tag="span" name="mpg-dot" class="mpg-nav__dots" aria-hidden="true">
        <span
          v-for="d in dotsOf(page)"
          :key="d.key"
          class="mpg-nav__dot"
          :class="{ 'mpg-nav__dot--more': d.more !== undefined }"
          :style="d.color ? { '--mpg-dot': d.color } : undefined"
          v-bind="{ 'data-mpg-dot': d.key }"
        >{{ d.more !== undefined ? `+${d.more}` : '' }}</span>
      </TransitionGroup>
    </button>
    <slot name="after" />
  </nav>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch, type Component } from 'vue'
import type { PageDef, Pages } from 'gesture-os/pages'
import type { ParticipantLike, PlacesLike, PresenceLike } from '../presence/types'
import { usePresence } from '../presence/use'
import { initialsOf, useMLayoutIcons } from '../layout/icons'
import { fillPagesText, useMPagesTexts, type MPagesTexts } from './texts'
import { usePagesState } from './state'

const props = defineProps<{
  /** The controller. Default: the one provided by `providePages`. */
  pages?: Pages
  /** Icon names (Lucide, kebab-case) → components. Default: the resolver of `provideMLayoutIcons`. */
  icons?: (name: string) => Component | undefined
  /** Replaces some of the texts (in the language of the library). */
  texts?: Partial<MPagesTexts>
  /** `createPlaces()`: with it, each page's button shows coloured dots for the other people who are on that page. */
  places?: PlacesLike | null
  /** The presence the places belong to: it lists the people (their colours) even when they are on another page. Without it only those who share my page are known (`places.here()`). */
  presence?: PresenceLike | null
}>()

defineSlots<{
  icon(props: { page: PageDef; active: boolean }): unknown
  /** After the buttons, inside the bar. */
  after(): unknown
}>()

const { pages, list, index } = usePagesState(() => props.pages)
const t = useMPagesTexts(() => props.texts)
const provided = useMLayoutIcons(() => props.icons)

const nav = ref<HTMLElement | null>(null)

// _ who is on which page: the people of `places`, never me, by the page of their place. The dots sit under the icon, out of the
// flow of the button, and fade in and out.
const MAX_DOTS = 3
const { participants, self } = usePresence(() => props.presence)
/** Bumped when a place or the people sharing my surfaces change. */
const moved = shallowRef(0)
watch(
  () => props.places,
  (p, _old, onCleanup) => {
    moved.value++
    if (!p) return
    const offs = [p.on('place', () => moved.value++), p.on('here', () => moved.value++)]
    onCleanup(() => offs.forEach((off) => off()))
  },
  { immediate: true, flush: 'sync' },
)
const people = computed(() => {
  void moved.value
  const places = props.places
  const byPage = new Map<string, ParticipantLike[]>()
  if (!places) return byPage
  const known: readonly ParticipantLike[] = props.presence ? participants.value : places.here()
  const me = self.value?.id
  for (const p of known) {
    if (p.self || p.id === me) continue
    const page = places.placeOf(p.id)?.page
    if (!page) continue
    const there = byPage.get(page)
    if (there) there.push(p)
    else byPage.set(page, [p])
  }
  return byPage
})
const hereOn = (page: PageDef): readonly ParticipantLike[] => people.value.get(page.id) ?? []
/** One entry with `places` (the dots' container exists even while it is empty, so its dots can fade), none without. */
const dotHosts = computed(() => (props.places ? ['dots'] : []))
interface Dot { key: string; color?: string; more?: number }
function dotsOf(page: PageDef): Dot[] {
  const there = hereOn(page)
  const dots: Dot[] = there.slice(0, MAX_DOTS).map((p) => ({ key: p.id, color: p.color }))
  if (there.length > MAX_DOTS) dots.push({ key: '+', more: there.length - MAX_DOTS })
  return dots
}

const labelOf = (page: PageDef): string => {
  const n = hereOn(page).length
  const name = page.name ?? page.id
  return n === 0 ? fillPagesText(t.value.go, name) : fillPagesText(n === 1 ? t.value.goPerson : t.value.goPeople, name, n)
}
const iconOf = (page: PageDef): Component | undefined => (page.icon ? provided.value?.(page.icon) : undefined)

function go(page: PageDef) {
  pages.value.go(page.id)
  pages.value.touch()
}

// _ the bar under the current button
const bar = ref({ x: 0, w: 0, on: false })
const still = ref(true)
let release = 0

function measure() {
  const btn = nav.value?.querySelector<HTMLElement>('[aria-current="page"]')
  if (!btn || btn.offsetWidth === 0) {
    bar.value = { ...bar.value, on: false }
    return
  }
  const w = Math.round(btn.offsetWidth * 0.6)
  bar.value = { x: btn.offsetLeft + Math.round((btn.offsetWidth - w) / 2), w, on: true }
}
/** Puts the bar under the current button without sliding it. */
async function settle() {
  still.value = true
  await nextTick()
  measure()
  cancelAnimationFrame(release)
  release = requestAnimationFrame(() => (release = requestAnimationFrame(() => (still.value = false))))
}

onMounted(settle)
watch(() => list.value.map((p) => p.id).join('|'), settle, { flush: 'post' })
watch(index, () => measure(), { flush: 'post' })

let observer: ResizeObserver | undefined
onMounted(() => {
  if (typeof ResizeObserver === 'undefined' || !nav.value) return
  observer = new ResizeObserver(() => void settle())
  observer.observe(nav.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(release)
})
</script>

<style>
.mpg-nav {
  --_target: var(--mpg-target, 44px);
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: var(--mpg-gap, 4px);
  box-sizing: border-box;
  padding: var(--mpg-pad, 6px);
  border-radius: calc(var(--_target) * 0.5 + var(--mpg-pad, 6px));
  corner-shape: round;
  background: var(--glass-card, color-mix(in srgb, var(--card, #fff) 62%, transparent));
  border: 1px solid var(--glass-border, color-mix(in srgb, var(--foreground, #000) 14%, transparent));
  -webkit-backdrop-filter: var(--glass-filter, blur(14px));
  backdrop-filter: var(--glass-filter, blur(14px));
  box-shadow: var(--glass-shadow, none);
}
.mpg-nav__bar {
  position: absolute;
  left: 0;
  bottom: calc(var(--mpg-pad, 6px) / 2 - var(--mpg-bar, 3px) / 2);
  width: var(--mpg-bar-w, 0);
  height: var(--mpg-bar, 3px);
  border-radius: calc(var(--mpg-bar, 3px) / 2);
  corner-shape: round;
  background: var(--primary, currentColor);
  opacity: 0;
  pointer-events: none;
  transform: translateX(var(--mpg-bar-x, 0));
  transition:
    transform var(--mpg-ms, 450ms) var(--mpg-ease, var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1))),
    opacity 0.2s ease;
}
.mpg-nav__bar--on {
  opacity: 1;
}
/* First measure, or the list changed size: the bar is put in place, it does not travel. */
.mpg-nav--still .mpg-nav__bar {
  transition: none;
}
.mpg-nav__btn {
  position: relative;
  flex: none;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  min-width: var(--_target);
  height: var(--_target);
  padding: 0;
  border: 0;
  border-radius: 50%;
  corner-shape: round;
  background: transparent;
  color: var(--muted-foreground, inherit);
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: color 0.2s ease;
}
.mpg-nav__btn:focus-visible {
  outline: 2px solid var(--ring, currentColor);
  outline-offset: -2px;
}
.mpg-nav__btn--on {
  color: var(--foreground, inherit);
}
.mpg-nav__initials {
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
}
/* The dots of the people on a page: under the icon, never in the flow of the button. */
.mpg-nav__dots {
  position: absolute;
  left: 50%;
  bottom: var(--mpg-dots-bottom, 4px);
  display: flex;
  align-items: center;
  justify-content: center;
  transform: translateX(-50%);
  pointer-events: none;
}
.mpg-nav__dot {
  flex: none;
  box-sizing: border-box;
  width: var(--mpg-dot-size, 6px);
  height: var(--mpg-dot-size, 6px);
  margin: 0 1px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--mpg-dot, currentColor);
  box-shadow: 0 0 0 1px var(--card, Canvas);
}
.mpg-nav__dot--more {
  width: auto;
  background: none;
  box-shadow: none;
  color: var(--muted-foreground, inherit);
  font-size: 9px;
  font-weight: 700;
  line-height: var(--mpg-dot-size, 6px);
  white-space: nowrap;
}
.mpg-dot-enter-active,
.mpg-dot-leave-active {
  transition:
    opacity 0.2s ease,
    width 0.2s ease,
    margin 0.2s ease;
}
.mpg-dot-enter-from,
.mpg-dot-leave-to {
  opacity: 0;
}
.mpg-dot-enter-from:not(.mpg-nav__dot--more),
.mpg-dot-leave-to:not(.mpg-nav__dot--more) {
  width: 0;
  margin: 0;
}
@media (prefers-reduced-motion: reduce) {
  .mpg-dot-enter-active,
  .mpg-dot-leave-active {
    transition: opacity 0.1s linear;
  }
  .mpg-dot-enter-from:not(.mpg-nav__dot--more),
  .mpg-dot-leave-to:not(.mpg-nav__dot--more) {
    width: var(--mpg-dot-size, 6px);
    margin: 0 1px;
  }
  .mpg-nav__bar {
    transition: none;
  }
  .mpg-nav__btn {
    transition: none;
  }
}
</style>
