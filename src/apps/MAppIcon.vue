<!--
  MAppIcon — the icon of an application: a native button, a tile with continuous corners on the application's colour
  (`app.color`, any CSS colour; the theme's `--primary` without one), the Lucide icon named by `app.icon` (resolved by
  `provideMLayoutIcons` or the `icons` prop) or, with no icon, the initials of its name, and the name under it. Emits `open`.
  No key handler: it is a button, Tab and Enter are the browser's. The button is at least 44 px wide and high whatever `size`.
  **The side of the tile** is the `size` prop when given, else the CSS variable `--ma-icon-size` (which may be any length, a `clamp()`
  or container units: MHome sets it from the tile), else 56 px. The picture is half of it, in CSS, so it follows.
-->
<template>
  <button
    type="button"
    class="ma-icon"
    :class="{ 'ma-icon--labelled': label }"
    :style="{ ...(size === undefined ? {} : { '--ma-icon-size': `${size}px` }), ...(app.color ? { '--ma-icon-color': app.color } : {}) }"
    :aria-label="fillAppsText(t.open, app.name)"
    v-bind="{ 'data-ma-icon': app.id }"
    @click="emit('open', app)"
  >
    <span class="ma-icon__tile" aria-hidden="true">
      <slot name="icon" :app="app">
        <MAppGlyph :app="app" :icons="icons" />
      </slot>
    </span>
    <span v-if="label" class="ma-icon__name" aria-hidden="true">{{ app.name }}</span>
  </button>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import MAppGlyph from './MAppGlyph.vue'
import { fillAppsText, useMAppsTexts, type MAppsTexts } from './texts'

export interface MAppIconApp {
  id: string
  name: string
  /** A Lucide name (kebab-case). */
  icon?: string
  /** Any CSS colour: the tile's ground. */
  color?: string
}

const props = withDefaults(
  defineProps<{
    app: MAppIconApp
    /** Icon names (Lucide, kebab-case) → components. Default: the resolver of `provideMLayoutIcons`. */
    icons?: (name: string) => Component | undefined
    /** Side of the tile, in px. Absent: the CSS variable `--ma-icon-size`, else 56 px. */
    size?: number
    /** Show the name under the tile. */
    label?: boolean
    /** Replaces some of the texts (in the language of the library). */
    texts?: Partial<MAppsTexts>
  }>(),
  { icons: undefined, size: undefined, label: true, texts: undefined },
)

const emit = defineEmits<{ open: [app: MAppIconApp] }>()
defineSlots<{
  icon(props: { app: MAppIconApp }): unknown
}>()

const t = useMAppsTexts(() => props.texts)
</script>

<style>
.ma-icon {
  --_size: var(--ma-icon-size, 56px);
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: var(--ma-icon-gap, 6px);
  box-sizing: border-box;
  min-width: 44px;
  min-height: 44px;
  max-width: calc(var(--_size) + 24px);
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--foreground, inherit);
  font: inherit;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.ma-icon__tile {
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: var(--_size);
  height: var(--_size);
  min-width: 44px;
  min-height: 44px;
  border-radius: calc(var(--_size) * 0.28);
  corner-shape: squircle;
  background: var(--ma-icon-color, var(--primary, currentColor));
  color: var(--ma-icon-ink, var(--primary-foreground, inherit));
  box-shadow: var(--ma-icon-shadow, inset 0 0 0 1px color-mix(in srgb, var(--foreground, #000) 10%, transparent));
  transition: transform 0.2s ease, filter 0.2s ease;
}
.ma-icon__tile .ma-glyph__icon {
  width: 50%;
  height: 50%;
}
.ma-icon__tile .ma-glyph {
  font-size: max(10px, calc(var(--_size) * 0.34));
}
.ma-icon:hover .ma-icon__tile,
.ma-icon[data-gos-air] .ma-icon__tile {
  filter: brightness(1.06);
}
.ma-icon:active .ma-icon__tile,
.ma-icon[data-gos-air="down"] .ma-icon__tile {
  transform: scale(0.94);
}
.ma-icon:focus-visible {
  outline: 2px solid var(--ring, currentColor);
  outline-offset: 2px;
  border-radius: calc(var(--_size) * 0.28);
  corner-shape: squircle;
}
.ma-icon__name {
  max-width: 100%;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.25;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}
@media (prefers-reduced-motion: reduce) {
  .ma-icon__tile {
    transition: none;
  }
  .ma-icon:active .ma-icon__tile,
  .ma-icon[data-gos-air="down"] .ma-icon__tile {
    transform: none;
  }
}
</style>
