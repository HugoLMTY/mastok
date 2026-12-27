# Drag and drop (`mastok/drag`)

Move a card or a folder onto a folder, by pointer or with a "Move to…" sheet, over `gesture-os/drag`.

- [Setup](#setup)
- [`MDrag`](#mdrag)
- [`v-drag-source` and `v-drop-target`](#v-drag-source-and-v-drop-target)
- [Default styles](#default-styles)
- [`MFlipGroup`](#mflipgroup)
- [`MMoveSheet`: the way without dragging](#mmovesheet-the-way-without-dragging)

```ts
import { MDrag, MFlipGroup, MMoveSheet, vDragSource, vDropTarget, useDrag } from 'mastok/drag'
```

The Vue layer of `gesture-os/drag`: move a card or a folder onto a folder (a library, a tree, a board). gesture-os owns the press
machine, the refusal rule, the ghost and the scroll at the edge, and **never moves a node**; Mastok relays it to Vue, draws the states,
and adds the two things a list needs: items that **glide** instead of jumping, and a **"Move to…"** sheet for people who cannot drag. A
**sub-entry** like `mastok/home`: the main entry does not import it. 

## Setup

```vue
<script setup lang="ts">
import { MDrag, MFlipGroup, MMoveSheet, vDragSource, vDropTarget } from 'mastok/drag'

// One rule for the pointer and for the sheet: never into itself, never where it already is.
const accept = (src: { id: string }, dst: { id: string }) => canMove(src.id, dst.id)
const onDrop = (e) => move(e.source.id, e.target.id) // you change your data; the group glides
const onOpen = (e) => open(e.target.id)              // hovered 800 ms: open the folder, the drag goes on
</script>

<template>
  <MDrag :accept="accept" @drop="onDrop" @open="onOpen">
    <ul v-drop-target="{ id: 'root' }">                      <!-- the root: drop on the empty space = at the root -->
      <MFlipGroup tag="ul">
        <li v-for="f in items" :key="f.id" v-drop-target="{ id: f.id }">
          <div v-drag-source="{ id: f.id }">{{ f.name }}</div> <!-- the header of a folder is its handle -->
        </li>
      </MFlipGroup>
    </ul>
  </MDrag>
  <MMoveSheet v-model:open="sheet" :destinations="folders" :source="{ id: moving }" :accept="accept" @move="(d) => move(moving, d.id)" />
</template>
```

## `MDrag`

The provider. It makes a `createDrag` on its root element when mounted (`destroy()` before unmount; an option whose content changes makes a new one),
**shares the app's `Gestures`** when you give it (`gestures` prop: priorities, a virtual pointer), and **provides** the reactive state to
what is drawn below it.

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `accept` | `(source, target) => boolean` | always | the payloads of the directives (not strings); read at the start of a drag for every target; a throw is a refusal |
| `holdMs` | `number` | 400 | a finger holds this long before the source lifts |
| `openDelayMs` | `number \| null` | 800 | hover on an accepting target for this long fires `open`; `null` never |
| `ghost` | `'clone' \| (src) => HTMLElement \| false` | `'clone'` | the copy under the pointer |
| `ghostScale` | `number` | 0.6 | |
| `scroll` | `{ zone?, speed? } \| false` | core's | scroll at the edge of a scroller |
| `gestures` | `Gestures` | private | the app's press machine |
| `multiple` | `boolean \| (source, candidate) => boolean` | `false` | while a finger holds a source, a tap of another finger adds one; the function gets the payloads, a throw is a refusal |
| `attach` | `boolean` | `true` | `false` when something else already feeds the shared `gestures` |
| `priority` | `number` | 10 | of the drag's handlers on the `gestures` |
| `disabled` | `boolean` | `false` | no controller |
| `tag` | `string` | `'div'` | |

- **When the controller is made again**: `holdMs`, `openDelayMs`, `ghost`, `ghostScale`, `scroll`, `multiple`, `attach`, `priority` and `gestures` are compared by content (`scroll` by `zone` and `speed`, `gestures` by instance), so `:scroll="{ zone: 40 }"` or an inline function written in a template changes nothing; a `ghost` or `multiple` function is always the latest one. A change during a drag is applied once the drag has ended. `disabled` acts at once.
- Emits `start`, `over`, `open`, `drop`, `cancel`, each with an **`MDragEvent`**: `{ source, sourceEl, sources, sourceEls, target, targetEl, accepted?, reason?, x, y, pointer }` (`source` / `target` are the payloads; `target` is `null` over none; `reason` is the core's: `outside`, `refused`, `escape`, `blur`, `pointercancel`, `multitouch`, `leave`, `api`). A drag that ends over no target or over a refusal is a **cancel**, never a drop. With `multiple`, move everything in `sources` (`source` is the held one).
- Emits `hold-progress` (**`MDragHoldEvent`**: `{ source, sourceEl, progress, phase }`, `progress` 0..1) while a finger or a pen waits on a source for `holdMs`: draw a ring with it.
- Slot `default` `{ state }`. Exposes `state`, `canDrop(source, target)`, `cancel()`.
- `useDrag()` (below it, `null` without one) returns `{ state, canDrop, cancel, drag }`; `state` is `{ phase: 'idle' | 'dragging', source, over, accepted, pointer }`, reactive.
- **Never re-create the dragged element during a drag** (stable `:key`s: the same node); opening a folder on `open` by toggling a class or a `v-show` is fine.

## `v-drag-source` and `v-drop-target`

`v-drag-source="payload"` puts `data-gos-drag` on the element and binds the payload to it; `v-drop-target="payload"` does the same with `data-gos-drop`. The payload lives in a `WeakMap` (`dragPayload(el)`, `setDragPayload(el, value)`, `hasDragPayload(el)`): it follows the binding value when it changes and goes with the element. Without a value `dragPayload` is a copy of the element's `dataset`. Sources must be inside the `MDrag`; targets can be anywhere in the document. A press on a button, a link or a field inside a source is not a drag (`data-gos-no-drag` to exclude more, `data-gos-handle` to make a grip).

## Default styles

`MDrag` ships the states, drawn with the theme variables (`--primary`, `--card`, `--radius`): the **source** is faded to 35 %, the **target** under the pointer gets a 2 px outline (not colour alone), an accent ground and a `scale(1.02)`, **refusals** are greyed and desaturated for the length of the drag (`not-allowed` cursor when hovered), the cursor is `grabbing` and nothing is selectable. Transitions are 150 ms (`--mdrag-ms`, `--mdrag-ease`); with `prefers-reduced-motion` nothing is animated and nothing scales. Override with `[data-gos-dragging]`, `[data-gos-over]`, `[data-gos-refused]`, `[data-gos-ghost]`, `html[data-gos-drag-active]`.

## `MFlipGroup`

A list or a grid whose items glide: a wrapper of `TransitionGroup`. When an item leaves (dropped in a folder) or arrives (dropped here, a folder opens), **its room closes or opens smoothly while it fades** and the others slide to their new place (FLIP): nothing pops in or out.

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `tag` | `string` | `'div'` | |
| `mode` | `'list' \| 'grid'` | `'list'` | `list`: a column; a leaver keeps its place in the flow and folds (height, padding, border and the parent's `gap` together), the following items follow it frame by frame. `grid`: items wrap; a leaver is taken out of the flow where it stands and fades, the others glide to their new cell |
| `ms` | `number` | 300 | sets `--mfg-ms`; the easing is `--mfg-ease`, else `--ease-in-out` |

- Slot `default`: the items, direct children with a **stable `key`**. Give the gap with CSS `gap` on the group, not margins on the items.
- A node that is moved in the DOM loses its running transition (the defect `MGridView` documents): keep the DOM order equal to the order of the data and change the data to reorder; the group does a FLIP with `transform`, which a move does not cut. A key kept = the same node (a drag's source is never re-created).
- `prefers-reduced-motion`: nothing moves, nothing fades; an item is there or it is not.

## `MMoveSheet`: the way without dragging

A pointer drag is not available from a keyboard or a screen reader: **always offer "Move to…"**, ending in the same `move()` your `drop` calls.

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `open` | `boolean` | required | `v-model:open` |
| `destinations` | `{ id, label, depth, icon?, payload? }[]` | required | the flattened tree, in reading order; `payload` is what `accept` gets as the target (default `id`): give the one your `v-drop-target` binds |
| `source` | `unknown` | none | what moves (the payload of `v-drag-source`) |
| `accept` | `(source, target) => boolean` | always | the same function as `MDrag`'s: refusals are greyed, skipped by the arrows, and say "unavailable" |
| `item` | `string` | none | name of what moves (title and announcement) |
| `current` | `string` | none | the destination where it already is ("here", not chosen) |
| `texts` | `Partial<MDragTexts>` | locale's | |
| `to` | `string \| false` | `'body'` | teleport target; `false` draws it in place |

- Emits `update:open`, `move` (the destination), `refuse` (a refused one was chosen), `close`. Slot `destination` `{ destination, accepted }`.
- Keys: Up / Down / Home / End move among the destinations that accept, Enter or Space chooses, Escape closes; focus goes into the sheet and comes back to where it was. `role="dialog"`, a `listbox` of `option`s (`aria-disabled`, `aria-activedescendant`); the result ("Moved to X" or why not) goes to a polite `aria-live` region that stays in the page after the sheet closes.
- The backdrop fades and the panel rises a few pixels (~300 ms); reduced motion: a plain fade.
- Texts (`fr` / `en` with `createMastok`): `provideMDragTexts`, `MDRAG_TEXTS_FR`, `MDRAG_TEXTS_EN`.

`?drag=1` in the playground shows all of it over a library of nested folders and cards (`&hold=<ms>` shortens the finger's hold).
