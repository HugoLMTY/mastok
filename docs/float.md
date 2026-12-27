# MFloat and MResizeHandle

A floating window over a map or a 3D view, and its resize grip.

- [MFloat](#mfloat)
  - [Refused requests](#refused-requests)
  - [Obstacles: what no window may cover](#obstacles-what-no-window-may-cover)
  - [Escape: twice collapses, three times closes](#escape-twice-collapses-three-times-closes)
  - [Closing, width and height](#closing-width-and-height)
  - [A window that leaves its window](#a-window-that-leaves-its-window)
  - [Styling variables](#styling-variables)
- [MResizeHandle](#mresizehandle)

## MFloat

```vue
<MFloat id="log" title="Journal" subtitle="64 events" :icon="ScrollText" scrollable side="r" @close="…">…</MFloat>
```

| Prop | Default | |
| --- | --- | --- |
| `id` | required | panel id (key of the saved layout) |
| `title`, `subtitle`, `subtitleFolded` | | `subtitleFolded`: subtitle visible only while collapsed |
| `icon` | | a component (`:size` prop), or the `icon` slot |
| `size` | `'sm'` | `sm` (36 px bar, 32 px buttons, radius 16), `md` dense (40 / 36 / 18), `lg` (48 / 40 / 20) |
| `color` | | `success` `warning` `danger`: tints the bar |
| `width` | 280 | default width |
| `fit` | false | `true` or `{ max }`: width to content (passed to the panel) |
| `scrollable` | false | the grip sets the height too (`resize: 'xy'`), content scrolls |
| `resize` | | `none` `x` `xy`: wins over `scrollable` / `heightMode` (default `x`; `xy` with `scrollable` or `heightMode="max"`) |
| `heightMode` | `'fixed'` | `max`: the chosen height is only a ceiling, the window shrinks with its content |
| `minWidth` | `'content'` | number or `content` |
| `defaultPosition`, `side` | | `{ anchor, x, y }`; `side` `l` / `r` = top left / right, 8 px |
| `arrangeOrder` | 0 | automatic placement order |
| `closable` `pinnable` `opacity` `resettable` `collapsible` | true | header buttons; `collapsible: false` also stops the double tap, Enter on the bar and the double Escape |
| `tapToCollapse` | false | a plain tap on the bar collapses (never after a drag; the 2nd tap of a double tap is gesture-os's) |
| `reopenable` | false | the app can open the window again: the third quick Escape closes it (`close`), see [Escape](#escape-twice-collapses-three-times-closes) |
| `padded` | true | inner padding 10 / 10 / 16; false for content with its own padding and scroll |
| `open` | | `v-model:open`, mirrors the collapsed state; unbound, the panel rules |
| `texts` | | partial `MFloatTexts` |
| `place` | | `'page'` or `'view'`: the window may leave its host and be drawn on the page, see [A window that leaves its window](#a-window-that-leaves-its-window) |
| `density` | | `comfortable` `compact`: wins over the app's choice, see [Compact density](layout.md#compact-density) |

Events: `update:open`, `close` (after `panel.hide()`: the ✕, or the third quick Escape), `change` (moved, resized or reset, not on every drag frame), `refused` (gesture-os cut a move, resize or grow short: its `PanelRefusal`, see [Refused requests](#refused-requests)).
Slots: default `{ state, sized }`; `actions` (buttons before the built-in ones: class `m-float__btn` + `v-bind="NO_DRAG"`);
`icon`. Expose: `{ panel, state, el }`. A hidden window renders nothing; reopen with `panel.show()` / `toggle()`. The closed state is kept by the panels
controller, so re-mounting the component with `v-if` does not show the window again.

### Refused requests

When gesture-os refuses or cuts short a move, a resize or a grow
(the window is already as big as its host allows, a drag hits the host's edge, an arrow key at the edge), the window
answers instead of looking broken: a short **bump** (3 to 4 px of `translate` towards the blocked side, 220 ms, back to
exactly where it was; a Web Animation, so it composes with gesture-os's `transform`) for a key step, a grow or a resize,
and, for a pointer drag held against the host's edge, one bump per contact (`fresh`) plus the border of that side tinted
with `--ring` while the drag stays pushed there (`data-mf-edge="left|top|right|bottom"` on the root; `data-mf-bump` marks a
bump in progress). A held key never restarts a running bump. Under `prefers-reduced-motion` nothing moves: the same
`data-mf-edge` border tint shows for 0.4 s. No glow: a border colour from the ring token only. An app that wants more
(greying its own ↓ button) reads `state.canGrow` (`{ right, bottom }`, in the slot's `state` and the exposed `state`) or
listens to `@refused`. Do not hide such a button: grey it.

### Obstacles: what no window may cover

Mark an element with `v-float-obstacle` (or
`useFloatObstacle(elRef, options)`, `markFloatObstacle(el, options)` without Vue) and no MFloat is ever shown over it:

```vue
<script setup lang="ts">
import { vFloatObstacle } from 'mastok'
</script>
<template>
  <nav class="toolbar" v-float-obstacle />                     <!-- 8 px gap, windows stick to it -->
  <div class="strip" v-float-obstacle="{ gap: 12 }" />
  <div class="avatars" v-float-obstacle="{ snap: false }" />  <!-- kept free, no magnet -->
  <div class="dock" v-float-obstacle="{ pass: false }" />      <!-- a wall: never behind it -->
  <div class="drawer" v-float-obstacle="drawerOpen" />          <!-- false: not an obstacle now -->
</template>
```

A window that would cover one (placed there, dragged, expanded, grown, or the element appearing under it) moves to the
nearest free place, `gap` px away, and goes back to its own place once the element has gone. Dragged into one, a window
slides along it (the free place nearest the pointer); dropped within 16 px, it sticks to it and lines up with its left or
right edge or its centre (top, bottom or middle on its sides). Pushed further in than the obstacle's pass distance (`pass`,
default 48 px; `false` makes it a wall), it goes behind it and follows the pointer, its title bar kept in sight; dropped
there it stays behind, sticking to nothing, until it is dragged out. For "behind" to show, draw the obstacles above the
windows (a window never covers one otherwise, so they can always be on top). Keys, the grip and grow stop at it, with the usual bump
(`refused` with `reason: 'obstacle'`). The element is followed while it changes size, transitions, animates or changes
`style` / `class` / `hidden`; `visibility: hidden`, an empty box or an element out of the document does not count. It
counts for every panels controller on the page, so the directive needs no `providePanels` above it. `keepOut` (the
controller's option) still only steers the automatic placement. See gesture-os's *Obstacles*.

### Escape: twice collapses, three times closes

Escape pressed again within 400 ms (the panels
config `escapeMs`; `null` turns it off) collapses every open window to its title bar the second time; the third time it
closes the windows the app can open again: those with `reopenable`, and those whose opening button carries
`v-float-opener` (or `useFloatOpener(elRef, id)`, `markFloatOpener(el, id)` without Vue) while that button is in the page.
Such a window is hidden and emits `close`, as after its ✕, so the page closes it the way it already does:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { MFloat, vFloatOpener } from 'mastok'

const layers = ref<InstanceType<typeof MFloat>>()
</script>
<template>
  <button v-float-opener="'layers'" @click="layers?.panel.show()">Layers</button>
  <MFloat ref="layers" id="layers" title="Layers" reopenable>…</MFloat>
  <MFloat id="confirm" title="Delete?" :collapsible="false">…</MFloat>  <!-- never collapsed -->
</template>
```

The first press stays the app's (cancel a drag, close a menu, unselect). A press with Shift, Ctrl, Alt or ⌘, typed in a
field, held down (auto-repeat) or during a composition does not count, and nothing is prevented. A window the app keeps in
the store but does not show is left alone. To turn it off or filter it for one controller: `providePanels({ escape: false })`
or `providePanels({ escape: (ev) => !dialogOpen })`. See gesture-os's *Escape: collapse, then close*.

### Closing, width and height

**Closing fades out in place** (180 ms, like the fade-in; none under `prefers-reduced-motion` or without CSS animations): the
window stays mounted with the class `m-float--leaving` until the animation ends. It stays where it is: gesture-os keeps
the position of a root that is leaving, so an app's own `<Transition>` around a window does not send it to (0, 0) either.

**Width.** The heading (title and subtitle) never counts in the window's `min-content` width (`contain: inline-size`, `flex: 1 1 0`): the
bar's minimum is its buttons, the text takes what they leave and is cut with an ellipsis. So a stored width is never pushed
up by a long title, and a first resize straight down does not widen the window. (`fit` windows keep their natural width.)
gesture-os also never lets a panel be wider than its host.

**Height.** The content area is a flex column. With `padded="false"`, a single child fills the height the user chose
(give it its own `overflow: auto` to scroll); with several children, or with padding, mark the one that should grow with the
class `m-float__fill` (`<div class="m-float__fill">…</div>`).

Built-in buttons, in order: ↶ reset (only with a chosen place or size; calls `resetPosition()` + `resetSize()`),
collapse, opacity (native range in a popover teleported to `body`, closed by outside press / Escape / hiding), lock, close.

### A window that leaves its window

In an application drawn in a window of a free page (`MSpacePage`), a window with `place` that is pulled by its bar past the edge of the application's window is held back, then leaves it and becomes an element of the page: the drag goes on without releasing, and the page's stage moves it by its bar from then on. Pulled back over the window it returns. The application gives its controller the place it received: `providePanels({ place: ctx.place })`, and the window says which layer it takes: `<MFloat id="layers" title="Layers" place="page">`. Without `place`, or without a place on the controller, nothing changes (the window never leaves, and its DOM is the one it always had). The root is drawn by a `<Teleport>` into the element `usePanel` gives (`outEl`): the node is **moved, never recreated**, so the slot's own state, the focus and what is registered stay. While out (`data-gos-out`): `position: relative` (the page's frame places it), no maximum size tied to the host, the same glass, shadow and corners, no transition of its position, no edge cue (`data-mf-bump`, `data-mf-edge`), and **no pin button** (a pinned window does not leave, and out there the pin means nothing); collapse (button, double tap, Enter), close, opacity and the size grip keep working. The bar carries `data-gos-handle` out there; a button or a `[data-gos-no-drag]` in it does not move the window. `MSpacePage` adapts the frame of such a zone (no languette, the put-back button at the top right, see [space](space.md)). `MLayout`'s `panels` zone does not leave its window yet (the layout file has no key to say so).

Texts follow the language (see [getting started](getting-started.md#language)); `provideMFloatTexts({ close: 'Close', closeLabel: 'Close {title}', … })` app-wide
(keys: `collapse expand collapseLabel expandLabel opacity opacityLabel lock locked lockLabel close closeLabel reset
resetLabel resize resizeLabel`).

### Styling variables

Glass: `--glass-filter` (default `blur(18px) saturate(160%) brightness(0.72)`), `--glass-shadow`,
`--glass-shadow-lifted` (while dragged). Set them per theme on `body`. Internally one set:
`--mf-glass`, `--mf-glass-muted/card/accent` (also redefine `--muted --card --accent` inside the content).
Size variables on the root: `--mf-radius --mf-bar --mf-btn --mf-title --mf-sub`. `--mf-title-max` (default `100%`): the widest the
title may be, as a share of the heading, so the subtitle keeps some room (`style="--mf-title-max: 55%"`). `--m-float-popover-z` for the popover.
Not shown before `data-gos-ready`; moves animate only with `data-gos-animate`; `prefers-reduced-motion` removes motion.

## MResizeHandle

`corner` (`r` | `l`), `radius` (the parent's corner radius in px, the arc is concentric; left out, the grip reads the corner of its parent element by itself: its computed radius and border, again when the parent is resized or on the exposed `measure()`; a parent with no radius leaves it to `--m-resize-radius`, then the inherited `--mf-radius`, 20px without one; `--m-resize-radius` set from outside wins over what is read). The arc takes the parent's computed `corner-shape` too: on a squircle or another superellipse it is the curve parallel to that edge, not a circle (`cornerArcPath`, `cornerExponent`, exported), `axis` (`xy` | `x` | `y`, default
`xy`: what the grip changes; `x` gives the `ew-resize` cursor and keeps only the horizontal arrows, `y` the reverse;
MFloat passes `x` when only the width can change), `edge` (draws a short vertical bar on the parent's right edge instead of the corner arc: MFloat uses it while collapsed, where the grip changes the width only), `label`, `active`, `keyboard` (default true: arrows emit
`nudge(dx, dy)`; MFloat turns it off because gesture-os handles pointer and arrows). The default `label` is the French
`Redimensionner`: pass your own when using the grip alone. When something else reads the pointer and the arc is only there to be
seen, put it in a positioned `inert` box with `pointer-events: none` that has its parent's corner: `MSpacePage` does so for the
[grip of its windows](space.md#mspacepage) on a touch screen.
