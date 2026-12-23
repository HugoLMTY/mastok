<!--
  MAppSwitcher — the switcher of gesture-os/apps: a layer over the scene (it fills its nearest positioned ancestor), shown while
  `apps.switcher` is true: a veil, then a row of cards, the most recent run first. A card is a native button that opens the run
  (`apps.open(app)`, then `apps.setSwitcher(false)`), with its own close button (`apps.close(run)`; none for the kiosk base, which the
  core never closes). A card shows the run's thumbnail (`run.thumbnail`, a data URL the application gave when it was paused), else
  the application's picture on its colour, and its name. A click on the veil closes the switcher. Mastok only draws: the switcher's
  state and the runs belong to the `Apps` controller (`apps` prop, else the one `provideApps` gave).
  - **Nothing pops.** The layer fades in and out; the cards come and go in a `TransitionGroup`: an arriving card opens its room while
    it fades in, a leaving one closes it, and the others slide to take the place. The sentence of an empty switcher fades too and takes
    no room. Reduced motion: no movement, a plain fade.
  - **Sizes are the app's.** Every length is a multiple of one base unit, `--ma-u` (1px by default: set it on the switcher or above to
    scale all of it at once, e.g. `calc(100vmin / 54)` on a wall); `--ma-card-w`, `--ma-gap`, `--ma-card-radius` still replace one length
    each. Touch targets stay at 44px at least. `wrap` chooses what happens when the cards do not fit: `scroll` (default: one row that
    scrolls sideways) or `wrap` (several rows, centred, scrolling up and down only if even that is too tall). Nothing is placed
    at a corner: the layer fills its positioned ancestor and the cards sit in its middle.
  - `role="dialog"` with an `aria-label`; every control is a native button (Tab and Enter work, no key handler). Slot `card` replaces
    the content of the open button (picture and name); the close button stays.
-->
<template>
  <Transition name="ma-switcher">
    <div v-if="switcher" class="ma-switcher" :class="{ 'ma-switcher--wrap': wrap === 'wrap' }" role="dialog" :aria-label="t.label">
      <button type="button" class="ma-switcher__veil" :aria-label="t.dismiss" @click="apps.setSwitcher(false)" />
      <TransitionGroup tag="ul" name="ma-card" class="ma-switcher__cards">
        <li v-for="run in runs" :key="run.run" class="ma-card" :class="{ 'ma-card--front': run.state === 'active' }" v-bind="{ 'data-ma-card': run.run }">
          <button
            type="button"
            class="ma-card__open"
            :aria-label="fillAppsText(t.open, nameOf(run))"
            :aria-current="run.state === 'active' ? 'true' : undefined"
            @click="open(run)"
          >
            <slot name="card" :run="run" :app="appOf(run)">
              <span
                class="ma-card__view"
                :style="appOf(run)?.color ? { '--ma-card-color': appOf(run)!.color } : undefined"
                aria-hidden="true"
              >
                <img v-if="run.thumbnail" class="ma-card__thumb" :src="run.thumbnail" alt="" draggable="false" />
                <MAppGlyph v-else :app="appOf(run) ?? { id: run.app, name: run.app }" :icons="icons" />
              </span>
              <span class="ma-card__name" aria-hidden="true">{{ nameOf(run) }}</span>
            </slot>
          </button>
          <button
            v-if="closable && !isBase(run)"
            type="button"
            class="ma-card__close"
            :aria-label="fillAppsText(t.close, nameOf(run))"
            @click="void apps.close(run.run)"
          >
            <MFloatIcon name="x" :size="18" />
          </button>
        </li>
      </TransitionGroup>
      <Transition name="ma-switcher-empty">
        <p v-if="runs.length === 0" class="ma-switcher__empty">{{ t.empty }}</p>
      </Transition>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import type { AppDefinition, AppRun, Apps } from 'gesture-os/apps'
import { MFloatIcon } from '../icons'
import MAppGlyph from './MAppGlyph.vue'
import { fillAppsText, useMAppsTexts, type MAppsTexts } from './texts'
import { useAppsState } from './state'

const props = withDefaults(
  defineProps<{
    /** The controller. Default: the one provided by `provideApps`. */
    apps?: Apps<any>
    /** Icon names (Lucide, kebab-case) → components. Default: the resolver of `provideMLayoutIcons`. */
    icons?: (name: string) => Component | undefined
    /** A close button on every card (but the kiosk base's, which cannot be closed). */
    closable?: boolean
    /** More cards than fit: `scroll` keeps one row that scrolls sideways (default), `wrap` goes on to the next rows. */
    wrap?: 'scroll' | 'wrap'
    /** Replaces some of the texts (in the language of the library). */
    texts?: Partial<MAppsTexts>
  }>(),
  { apps: undefined, icons: undefined, closable: true, wrap: 'scroll', texts: undefined },
)

defineSlots<{
  card(props: { run: AppRun; app: AppDefinition<any, any> | null }): unknown
}>()

const { apps, list, runs, switcher, profile } = useAppsState(() => props.apps)
const t = useMAppsTexts(() => props.texts)

const appOf = (run: AppRun): AppDefinition<any, any> | null => list.value.find((d) => d.id === run.app) ?? null
const nameOf = (run: AppRun): string => appOf(run)?.name ?? run.app
const isBase = (run: AppRun): boolean => profile.value.kiosk !== null && run.app === profile.value.kiosk

function open(run: AppRun) {
  void apps.value.open(run.app)
  apps.value.setSwitcher(false)
}
</script>

<style>
.ma-switcher {
  --_u: var(--ma-u, 1px);
  --_card-w: var(--ma-card-w, calc(var(--_u) * 176));
  --_gap: var(--ma-gap, calc(var(--_u) * 16));
  --_target: max(44px, calc(var(--_u) * 44));
  position: absolute;
  inset: 0;
  z-index: var(--ma-z, 5);
  display: flex;
  flex-direction: column;
  justify-content: center;
  overflow: hidden;
}
.ma-switcher__veil {
  position: absolute;
  inset: 0;
  padding: 0;
  border: 0;
  background: color-mix(in srgb, var(--background, #000) 62%, transparent);
  -webkit-backdrop-filter: var(--glass-filter, blur(14px));
  backdrop-filter: var(--glass-filter, blur(14px));
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.ma-switcher__cards {
  position: relative;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  margin: 0;
  padding: var(--_gap) calc(var(--_gap) / 2);
  list-style: none;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  /* What a click on the empty part of the row reaches is the veil under it. */
  pointer-events: none;
}
.ma-switcher__cards::-webkit-scrollbar {
  display: none;
}
.ma-card {
  position: relative;
  flex: none;
  box-sizing: border-box;
  width: calc(var(--_card-w) + var(--_gap));
  padding: 0 calc(var(--_gap) / 2);
  overflow: visible;
  pointer-events: auto;
}
/* Few cards sit in the middle; many scroll (the auto margins give way). */
.ma-card:first-child {
  margin-inline-start: auto;
}
.ma-card:last-child {
  margin-inline-end: auto;
}
.ma-card__open {
  display: flex;
  flex-direction: column;
  gap: calc(var(--_u) * 8);
  box-sizing: border-box;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--foreground, inherit);
  font: inherit;
  text-align: center;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.ma-card__view {
  position: relative;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: 100%;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  border-radius: var(--ma-card-radius, calc(var(--_u) * 22));
  corner-shape: squircle;
  background: var(--ma-card-color, var(--primary, currentColor));
  color: var(--ma-icon-ink, var(--primary-foreground, inherit));
  box-shadow: var(--glass-shadow, 0 8px 24px rgb(0 0 0 / 14%));
  outline: 1px solid var(--glass-border, color-mix(in srgb, var(--foreground, #000) 14%, transparent));
  outline-offset: -1px;
  transition: transform 0.2s ease;
}
.ma-card--front .ma-card__view {
  outline: calc(var(--_u) * 2) solid var(--primary, currentColor);
  outline-offset: calc(var(--_u) * 2);
}
.ma-card__open:active .ma-card__view,
.ma-card__open[data-gos-air="down"] .ma-card__view {
  transform: scale(0.97);
}
.ma-card__open:focus-visible .ma-card__view {
  outline: calc(var(--_u) * 2) solid var(--ring, currentColor);
  outline-offset: calc(var(--_u) * 2);
}
.ma-card__thumb {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  user-select: none;
}
.ma-card__name {
  min-height: var(--_target);
  display: grid;
  place-items: start center;
  overflow: hidden;
  font-size: calc(var(--_u) * 14);
  font-weight: 600;
  line-height: 1.25;
}
.ma-card__close {
  position: absolute;
  top: calc(var(--_u) * 4);
  right: calc(var(--_gap) / 2 + var(--_u) * 4);
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: var(--_target);
  height: var(--_target);
  padding: 0;
  border: 0;
  border-radius: 50%;
  corner-shape: round;
  background: transparent;
  color: var(--ma-icon-ink, var(--primary-foreground, inherit));
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
/* The visible disc is smaller than the 44 px target. */
.ma-card__close::before {
  content: '';
  position: absolute;
  width: calc(var(--_u) * 28);
  height: calc(var(--_u) * 28);
  border-radius: 50%;
  corner-shape: round;
  background: color-mix(in srgb, var(--background, #000) 55%, transparent);
  -webkit-backdrop-filter: var(--glass-filter, blur(14px));
  backdrop-filter: var(--glass-filter, blur(14px));
}
.ma-card__close > svg {
  position: relative;
  width: calc(var(--_u) * 18);
  height: calc(var(--_u) * 18);
  color: var(--foreground, inherit);
}
.ma-card__close:focus-visible {
  outline: calc(var(--_u) * 2) solid var(--ring, currentColor);
  outline-offset: calc(var(--_u) * -2);
}
.ma-switcher__empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  margin: 0;
  padding: 0 calc(var(--_u) * 24);
  color: var(--muted-foreground, inherit);
  font-size: calc(var(--_u) * 16);
  text-align: center;
  pointer-events: none;
}

/* The picture of an application with no thumbnail, drawn by MAppGlyph (it sets no size of its own). */
.ma-card__view .ma-glyph__icon {
  width: calc(var(--_u) * 40);
  height: calc(var(--_u) * 40);
}
.ma-card__view .ma-glyph {
  font-size: calc(var(--_u) * 27);
}
/* wrap: the cards go on to the next rows, centred; the row scrolls up and down only if even that is too tall. */
.ma-switcher--wrap .ma-switcher__cards {
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: center;
  align-content: center;
  max-height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior-y: contain;
}
.ma-switcher--wrap .ma-card:first-child {
  margin-inline-start: 0;
}
.ma-switcher--wrap .ma-card:last-child {
  margin-inline-end: 0;
}

/* The layer. */
.ma-switcher-enter-active,
.ma-switcher-leave-active {
  transition: opacity var(--ma-ms, 300ms) var(--ma-ease, var(--ease-in-out, ease));
}
.ma-switcher-enter-from,
.ma-switcher-leave-to {
  opacity: 0;
}
.ma-switcher-empty-enter-active,
.ma-switcher-empty-leave-active {
  transition: opacity var(--ma-ms, 300ms) var(--ma-ease, var(--ease-in-out, ease));
}
.ma-switcher-empty-enter-from,
.ma-switcher-empty-leave-to {
  opacity: 0;
}
/* The cards: the room opens and closes while the card fades, the others slide (their width is what moves). */
.ma-card-enter-active,
.ma-card-leave-active {
  overflow: hidden;
  transition:
    width var(--ma-ms, 300ms) var(--ma-ease, var(--ease-in-out, ease)),
    padding var(--ma-ms, 300ms) var(--ma-ease, var(--ease-in-out, ease)),
    margin var(--ma-ms, 300ms) var(--ma-ease, var(--ease-in-out, ease)),
    opacity var(--ma-ms, 300ms) var(--ma-ease, var(--ease-in-out, ease));
}
.ma-card-enter-from,
.ma-card-leave-to {
  width: 0;
  padding-inline: 0;
  margin-inline: 0 !important;
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .ma-switcher-enter-active,
  .ma-switcher-leave-active,
  .ma-switcher-empty-enter-active,
  .ma-switcher-empty-leave-active {
    transition-duration: 200ms;
  }
  .ma-card-enter-active,
  .ma-card-leave-active {
    transition: opacity 200ms linear;
  }
  .ma-card-enter-from,
  .ma-card-leave-to {
    width: calc(var(--_card-w) + var(--_gap));
    padding-inline: calc(var(--_gap) / 2);
    opacity: 0;
  }
  .ma-card__view {
    transition: none;
  }
  .ma-card__open:active .ma-card__view,
  .ma-card__open[data-gos-air="down"] .ma-card__view {
    transform: none;
  }
}
</style>
