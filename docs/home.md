# Home (`mastok/home`)

A read-only grid of tiles and the home screen made of it, drawing `gesture-os/home`.

- [Setup](#setup)
- [`MGridView`](#mgridview)
- [`MHome`](#mhome)
- [The overview of the pages: `MHomeOverview`, `v-model:overview`](#the-overview-of-the-pages-mhomeoverview-v-modeloverview)

```ts
import { MHome, MGridView } from 'mastok/home'
```

The renderers of `gesture-os/home`: a **grid of tiles** with no gesture, and the **home screen** made of it: pages of tiles, application
icons, widgets, application pages and backdrops. gesture-os owns the document (pages, tiles, the orientation, the embeds); Mastok only
draws, and never edits. A **sub-entry** like `mastok/pages` and `mastok/apps` (which `MHome` uses): the main entry does not import it.
 It needs no icon package.

## Setup

```vue
<script setup lang="ts">
import { provideApps } from 'gesture-os/apps/vue'
import { provideHome } from 'gesture-os/home/vue'
import { MHome } from 'mastok/home'

const apps = provideApps()
provideHome({ rules: { limits: { columns: 6, rows: 12 } }, apps, doc })
</script>

<template>
  <MHome>
    <template #widget="{ tile, cols, rows }"><MyWidget :kind="tile.ref" :cols="cols" :rows="rows" /></template>
  </MHome>
</template>
```

## `MGridView`

A read-only grid that fills its parent. Each tile is placed by CSS alone from its cell (`--c`, `--r`, `--w`, `--h`, with `--mhm-cols`,
`--mhm-rows` and `--mhm-gap` on the grid): no measure in JavaScript. Each tile is its own container (`container-type: size`), so what it
holds sets itself on it with `cqw`, `cqh` and `@container`.

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `tiles` | `GridTile[]` | required | the tiles, in cells |
| `limits` | `{ columns, rows }` | required | the size of the grid, in cells |
| `gap` | `string` | `'8px'` | the gap, any CSS length |
| `tileAttrs` | `(tile) => Record<string, string \| undefined>` | none | attributes (and `class`) put on each tile |
| `ms` | `number` | none | duration of the moves: sets `--mhm-ms` on the grid. Not given, the variable is read from the ancestors (300 ms without one) |

- Editing (`edit`, with `editLabel`): see below; `editOptions(tile)` adds the settings button (event `options`, slot `options-icon`), the cross emits `remove`.
- Slot `tile` `{ tile }`. The key is `tile.id`: **a tile that moves, or resizes, keeps its DOM node** (a canvas or a scene inside it is never rebuilt) **and its place among its siblings**, whatever the order of `tiles` becomes; a new tile goes last. (A browser cuts the transition of a node that is moved in the DOM: a tile whose rank in the list changed would jump instead of gliding. The place of a tile is its cell, never its rank.)
- Every tile has `data-mhm-tile="<id>"`. It is a `TransitionGroup`: a tile that moves or resizes glides, one that arrives or leaves fades and steps by a hair. When the grid itself changes size (the screen was turned: columns and rows swap) the tiles are put in place with no glide. `prefers-reduced-motion`: nothing moves and nothing fades.

## `MHome`

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `home` | `Home` | the one of `provideHome` | the controller |
| `apps` | `Apps` | the one of `provideApps`, else the home's own (`home.apps`) | where the icons, their names and the unit come from; may be missing: the home then draws its slots only |
| `icons` | `(name) => Component` | the resolver of `provideMLayoutIcons` | Lucide names → components |
| `gap` | `string` | 1.5 units | the gap between tiles |
| `nav` | `boolean` | `true` | the bar of dots at the bottom centre (`MPagesNav`). Its place is a default: `--mhm-nav-left` (50%), `--mhm-nav-top` (auto), `--mhm-nav-bottom`, `--mhm-nav-shift` (-50%); the room kept for it under the tiles is `--mhm-nav-room`. The slot `nav` `{ pages }` replaces it, and the app places its own |
| `pager` · `keepMounted` · `axis` · `ms` | as `MPages` | `true` · `true` · `'x'` · none | passed on to the `MPages` of the home: where a drag may start (`{ grab, noGrab }`) or no drag at all, every page mounted or the current one and its neighbours, the direction of the track, the duration of the glide |
| `tileAttrs` | `(tile, page) => Record<string, string \| undefined>` | none | attributes (and `class`) of each tile, as `MGridView`'s, with the `HomePage` the tile is on |
| `texts` | `{ pages?, apps? }` | the language's | forwarded to `MPagesNav` and `MAppIcon` (`provideMPagesTexts` / `provideMAppsTexts` work too) |

- **Pages** are `MPages` over `home.pages` (the drag, the glide, `inert` off screen). A page `grid` draws its backdrop, then an `MGridView` over `home.tiles(page.id)`; the document's own landscape layout, or the portrait one transposed, is what `home.tiles` already gives.
- **The grid is the home's**: `home.limits`, the `limits` of the rules you gave `createHome` (on a landscape screen their `landscape` grid, else columns and rows swapped). There is no grid to give `MHome`, so what is drawn is what `sanitizeHome` and the operations placed.
- **Tiles**: an `app` tile is an `MAppIcon` for the application `tile.ref`, whose `open` calls `home.activate(page.id, tile.id)` (an application the registry does not know still gets an icon, named after its `ref`); a `widget` tile is the `widget` slot `{ tile, page, active, cols, rows }`. The slot `tile` (same slot props) replaces the whole drawing of a tile. `page` is the `HomePage` of the document, `active` says its page is the current one. **A page that shows no tile** (none in the orientation shown) draws the slot `empty` `{ page, active }` over its area, inside its margins, when you give one; it fades in and out with the tiles (`.mhm-page__empty`).
- **A page `app`** is a full-screen host for `home.embedOf(page.id, 'page')`; **a backdrop** (`page.backdrop`) the same for `'backdrop'`, behind the tiles at 45 % opacity (`--mhm-backdrop-opacity`), with no pointer and `aria-hidden`. The embed is drawn as `MAppStage` draws a run: a definition with a `mount` gets its host (`embed.attach(el)`); one without is drawn here, the run provided (`provideAppRun`): the `component` of a `vueApp` with `{ active, backdrop }` and its `props(run)`, else the slot `page` or `backdrop` `{ page, active }`. `active` is the run's own state: the core activates an embed when its page is current and no application is in front (under a kiosk profile an embed stays paused). The embeds are the home's (made on `home.apps`, and drawn with it whatever `apps` is), read again at its `embeds` event: an application registered later gets its host then, and so does a registry plugged in later with `home.setApps`.
- **Without `apps`, or without an embed** the slots `page` (a page `app`) and `backdrop` (a page with a `backdrop`) are drawn as they are. **A page of another kind** (declared in `rules.kinds`) is the slot `page` `{ page, active }` and nothing else.
- **The orientation is the root's own shape**: `home.setLandscape(width >= height)` at every change of size (never while it has none). It tells the applications (`apps.resize()`) too.
- **The unit** `--mhm-u` = `min(width, height × share) / cells` in px, with `apps.profile.unit` (54 and 0.85 without apps); the default sizes (gap, margin, icons, the bar's targets) are multiples of it. `--mhm-pad` (the margin, 2 units), `--mhm-ms` (the glide of the tiles and the fades, 300 ms: set it on the home or above), `--mhm-ease`, `--mhm-backdrop-opacity`.
- **An icon takes its size from its tile** (`cqw` / `cqh`, never over 12 units; the name follows the tile's height, at most 1.2 units), and the whole tile is its button; on a tile under 66 px high the name goes (it stays in `aria-label`). `.mhm .mhm-icon { --ma-icon-size: … }` changes the rule. The bar of dots overlays the bottom, and the grids leave it its room.
- **An opened tile** (`home.openTile(page, tile)`, gesture-os 0.9.0-rc.11 or later): give a `back` slot and the tile leaves its place, turns over and grows into a card in the middle of the home while the rest darkens and blurs; closing plays it back into the tile, which is hidden meanwhile (`.mhm-tile--lifted`). The home decides when it closes (the page changes, the tile is gone, an application comes in front, 45 s with nothing done); the scrim and the card's close button call `home.closeTile()`, a pointer over the card `home.touchTile()`, and opening the overview closes it. Slots: `back` `{ tile, page, active, landscape, close }` (`active` once the card has stopped turning), `front` `{ tile, page, cols, rows }` replaces the front, which is otherwise the tile drawn again with `active` false (give one for a tile that must not exist twice, a canvas say). `tileName(tile)` names the tile for the card's `aria-label` (texts `flip`, `flipClose` of `MHomeTexts`). `openTileAt(x, y)` (exposed, client px) opens the tile of the current page under a point: call it from your own gesture (a long press, a pinch). The card is `--mhm-flip-w` × `--mhm-flip-h` (48 × 64 units in portrait, 84 × 50 in landscape, at most 90 % × 80 % of the home), with `--mhm-flip-radius`, `--mhm-flip-bg`, `--mhm-flip-shadow`, `--mhm-flip-scrim`, `--mhm-flip-blur`, `--mhm-flip-ms` (650 ms); classes `mhm-flip` (`mhm-flip--open` once it has stopped turning), `mhm-flip__card`, `mhm-flip__face--front` / `--back`, `mhm-flip__close`. Reduced motion: the back alone fades in the middle. Without a `back` slot nothing changes.
- Exposes `{ el, home, cancelDrag, openOverview, closeOverview, openTileAt }`: `cancelDrag()` is `MPages`' own, for a gesture of yours that takes the pointer over (a long press that opens something). Classes `mhm`, `mhm-page`, `mhm-backdrop`, `mhm-embed`, `mhm-grid`, `mhm-grid__tile`. No key handler. `playground/` has a `?home=1` page (`&portrait`, `&free` to follow the window, `&light`): two pages of tiles (the second with a landscape layout of its own), an application page, a backdrop, a portrait / landscape button and a button that changes the document.

## Editing the tiles in place: `v-model:editing`

`MHome` can let people **arrange a page of tiles where it is shown**: move a tile, resize it, remove it, add one. It is off by default, and it changes nothing by itself: like the overview, every change is a proposal (`home.propose`), which the host keeps (`home.on('commit', …)`) or refuses.

| `MHome` prop | Type | Default | |
| --- | --- | --- | --- |
| `editing` (`v-model:editing`) | `boolean` | `false` | the current page is being arranged |
| `editButton` | `boolean` | `false` | a `pencil` button at the end of the bar of dots that starts it |
| `choices` | `HomeTileChoice[]` | the registered applications, as icons | what *Add* offers: `{ type, ref, id?, name, icon?, width?, height?, options?, group? }` |
| `tileOptions` | `(tile, page) => boolean` | none | the tiles it accepts have a settings button while editing |
| `editPages` | `boolean` | `false` | a *Pages* button (`layout-grid`) in the editing bar: it opens the overview, and closing the overview comes back to the editing |

| `MHome` event | Payload | |
| --- | --- | --- |
| `tile-options` | `(tile: HomeTile, page: HomePageDef)` | the settings button of a tile was pressed. `MHome` does nothing else: the application ends the editing, opens its settings… |

| `MHome` slot | Props | |
| --- | --- | --- |
| `choice` | `{ choice }` | replaces what an entry of the tray shows (icon and name); under a `preview`, the caption under the picture (name) |
| `preview` | `{ choice, width, height, cols, rows }` | the picture of an entry: given, the entries are cards |

`MHome` exposes `startEdit()` and `stopEdit()` too.

- **While editing**, every tile of the current page wears a dashed veil. **The veil moves the tile** (the tiles it covers are pushed down, as `gesture-os/grid` plans it; a place that does not fit is refused and the tile goes back), **the corner resizes it** (it is Mastok's own `MResizeHandle`: an arc that follows the tile's rounded corner, `--mhm-edit-radius`, 2 units by default; give it the radius of your tiles) within the size its `limits.sizeOf` allows, **the cross removes it**. Nothing under the veil answers: a widget's buttons, an icon's tap and the flip are off, and the pages do not slide (the dots still change page; the grid of the page shown is the one edited).
- **A bar at the bottom** holds *Add* and *Done*. *Add* opens a tray of the `choices` that may still go on the page (with `rules.uniqueRef`, a `ref` already there is left out); a tap puts the tile at the first free place, at the size asked, else at the largest size under it that fits; a note says when the page is full. **An entry can also be dragged out of the tray into the grid** (6 px of travel start it, `grid.beginPlace`): a ghost follows the pointer, the cells it would take are lit and the tiles in the way are pushed, the bar steps aside; released over a place that fits it lands there, released outside the grid or over a place that does not fit nothing is added. A page that is not a grid has nothing to arrange: *Add* is off there.
- **Groups**: give a choice a `group` (the heading as shown) and the tray lists the choices under headings, in the order each first appears; the choices with no `group` come first under none. Each group is `role="group"` with its title as `aria-label`. With no `group` anywhere the list is the flat, centred one.
- **Previews** (slot `preview`): every entry is a card, laid in as many columns as fit (14 units, 96 px at least, a card). The slot is drawn **at the real size the tile would have on the page** (`width` × `height` px, `cols` × `rows` cells: the size asked, brought into the allowed ones) in its own size container, so a widget that adapts with `@container` looks as it will on the page; it is then shrunk to fit the card (never enlarged), inert, `aria-hidden` and takes no pointer. The name sits under it (slot `choice` replaces it); a button over the whole card, labelled with the choice's `name`, adds it and starts the drag. The same slot fills the ghost that follows the pointer (there `cols` / `rows` are what the tile would take, which may be smaller when the page is nearly full). Pictures are drawn from the first time the tray opens in an editing, and stay until it ends: keep them cheap, or draw a still.

```vue
<MHome v-model:editing="editing" :choices="choices" :tile-options="(tile) => tile.ref === 'weather'" @tile-options="openSettings">
  <template #preview="{ choice, cols, rows }"><MyWidget :kind="choice.ref" :cols="cols" :rows="rows" still /></template>
</MHome>
```

- **The list** scrolls in itself behind a thin, translucent scrollbar, and fades at an end that hides something. Its height follows what it lists with a glide (an entry that leaves never makes it jump), up to 40 % of the home (pills) or `min(52 units, 56 %)` (cards). While it scrolls, a finger scrolls it even from an entry, and pulls an entry out by moving sideways; a mouse pulls any way. The editing bar is as wide as its buttons while the tray is closed, and opens with it.

| CSS variable (on `MHome` or above) | Default | |
| --- | --- | --- |
| `--mhm-tray-width` | 60 units / 80 % of the home (pills), 80 units / 90 % (cards) | the width of the list, never wider than the home |
| `--mhm-tray-max-height` | 40 % of the home (pills), `min(52 units, 56 %)` (cards) | the list's greatest height |
| `--mhm-tray-card` | 14 units | the least width of a card (96 px at least) |
| `--mhm-tray-picture-height` | 0.72 × the card | the height of a card's picture |
| `--mhm-tray-scrollbar-size` | `6px` | |
| `--mhm-tray-scrollbar-color` | the foreground at 16 % (32 % under the pointer) | |

- **Settings of a tile** (`tileOptions`): while editing, a tile it says `true` for has a second round button at its top right (the cross is at the top left) that emits `tile-options`; it never moves or resizes the tile. Its icon is `settings`: **your icon resolver must know it**, as it knows `x`, `plus`, `check`, `pencil` and `layout-grid`. Its label is the text `optionsTile`. On `MGridView`: `editOptions(tile)`, the event `options`, the slot `options-icon` (three dots by default) and `editLabel('options', tile)`.
- The orientation shown is the one edited: on a landscape screen the changes go to the page's own landscape layout (`withTile(…, landscape)`), which starts from the automatic one.
- Opening the overview, an application or a tile's back ends the editing; so does `stopEdit()`.
- **The overview from the editing** (`editPages`): the bar gains a *Pages* button (text `pages`; under 420 px its icon alone). It opens the overview as `openOverview()` does, and once the overview has closed (a page chosen or not) the editing starts again, on the page then shown, when that page is a grid. With `editPages` and no `overviewButton`, the overview is reached from the editing only.
- The pure parts are exported for a host that draws its own controls: `tilesAt`, `withPlan`, `freeTileId`, `openChoices`, `addedTile`, `groupedChoices`, `trayColumns`, `tileBoxPx`, `previewScale`, with the types `HomeTileChoice` and `HomeChoiceGroup` (`mastok/home`).
- Texts `edit`, `addTile`, `tray`, `trayEmpty`, `full`, `pages`, `moveTile`, `resizeTile`, `removeTile`, `optionsTile` of `MHomeTexts`. Targets are 44 px at least (4 units when that is more). Classes `mhm--edit`, `mhm-grid--edit`, `mhm-edit__veil`, `mhm-edit__remove`, `mhm-edit__corner`, `mhm__edit`, `mhm__tray`, `mhm__tray-list`, `mhm__group`, `mhm__group-title`, `mhm__choice` (`--card`), `mhm__pic`, `mhm__choice-hit`, `mhm-edit__options`. No key handler. Classes `mhm-grid__spot`, `mhm-grid__ghost`. Not there yet: a tile carried to another page (the overview does that), a drag of a card by hands.

## The overview of the pages: `MHomeOverview`, `v-model:overview`

`MHome` can show **every page at once, as cards**, the way a phone's home screen does when you pinch. It is off by default.

| `MHome` prop | Type | Default | |
| --- | --- | --- | --- |
| `overview` (`v-model:overview`) | `boolean` | `false` | the view is open. The home zooms out to the cards (`startZoom`, `close`), and zooms back in on the chosen page |
| `overviewButton` | `boolean` | `false` | a `layout-grid` button at the end of the bar of dots (the `after` slot of `MPagesNav`) that opens it |
| `overviewEditable` | `boolean` | `apps.profile.edit` with applications, else `true` | `MHomeOverview`'s `editable` |
| `texts` | gains `home?: Partial<MHomeTexts>` | French or English by the language of `createMastok` | the texts of the view |

`MHome` exposes `openOverview()` and `closeOverview()` too. The view itself is `MHomeOverview` (`import { MHomeOverview } from 'mastok/home'`), which `MHome` uses and which can be used alone:

| `MHomeOverview` prop | Type | Default | |
| --- | --- | --- | --- |
| `home` · `apps` · `icons` · `gap` · `nav` · `tileAttrs` · `texts` · `iconTexts` | as `MHome` | | |
| `editable` | `boolean` | as above | `false`: no button, no gesture, a card only goes to its page |
| `leaving` · `target` | `boolean` · `string \| null` | `false` · `null` | the zoom in progress (set by `MHome`): the cards fade as it goes, `target` is the page it lands on |

Events `go` `{ page }` (a card was chosen: the page is shown with no glide) and `close`. Slots: `card` `{ page, index, current, active }` (replaces the whole picture of a card), and the home's own `widget`, `tile`, `page`, `backdrop`, which draw the cards' pages as they draw the pages.

- **A card is a picture of a page**, laid out like the page itself (a small `MHome` page, scaled): the same tiles, the same backdrop. **It never attaches an application.** `embed.attach(el)` takes the application to another element and mounts it again, so a card of a page `app`, a backdrop or an application drawn by `mount` or by a Vue `component` shows a placeholder: the application's `thumbnail` when its run has one, else its colour, glyph and name. An application drawn by your slots (`page`, `backdrop`, `widget`) is drawn again in the card with `active` as the page gives it. (A live picture of an application in a card needs a new way to draw an application twice; it is not there yet.)
- **The document stays the home's.** Everything the view does is a proposal, `home.propose(doc)`, made with the pure operations of `gesture-os/home` (`withPage`, `withoutPage`, `movedPage`, `movedTile`, `withTile`): your `commit` handler applies it, as for any other change (`home.on('commit', (e) => home.setDoc(e.doc))`).
- **Editing** (when `editable`): drag a card (a mouse after a few pixels, a finger after a short press; the others make room and glide) to put the page elsewhere (`movedPage`); the name under a card renames the page in place (Enter or leaving the field keeps it, Escape does not, an empty name removes it); a switch shows or hides the page (`on: false`); a cross deletes it, **at once for an empty page and after a question for one that has tiles or a layout**; the last card, *New page*, adds a page of tiles (`page-<n>`, up to `rules.maxPages`). **The last visible page can be neither hidden nor deleted.** A page that is hidden is a pale card that goes nowhere.
- **The grip**: a `grip-vertical` button at the start of the row of each card's name (editable, two pages or more; none on the new-page card). A card is mostly covered by tiles on a phone, and a press on a tile moves the tile: pressed on the grip, the card is taken **at once** (no held press, no 6 px, `touch-action: none`) by the same drag, so it puts the page in order from where it stands. Label `reorder` `{name}`. At 390 px the name gives way (ellipsis) before the buttons leave the row.
- **A tile can be dragged from a card to another card** (`movedTile`, in the orientation the home shows): it moves to the first free place of that page; a page `app`, the same page or a page that has no room refuses it and the tile glides back.
- **The applications are frozen while it is open**: every embed of the home is stopped (`setActive(false)`) except the one of the page that is current, and the one of the card the pointer or the focus is on (when no application is in front); they run again, as they were, when it closes.
- **Layout**: one row up to two pages, else the number of columns that makes the cards largest; two columns on a phone held upright; under 160 px a card the sheet scrolls. The cards sit at the unit of the home, a target is 44 px at least (48 on a touch screen).
- **Keyboard and screen readers**: the view is a `region` named by `texts.label`; a card is a button (`aria-current` for the page shown), the rename, the switch and the cross are real controls; **there is no global key handler**: Escape acts when the focus is inside the view (it cancels a rename, then a question, else closes it), and the focus goes back to the button when it closes.
- **Motion**: the page zooms into its card (450 ms) and back (380 ms) and the cards fade; the cards glide to their places by a plain transition; with `prefers-reduced-motion` nothing moves and the view appears and goes at once.
- **Texts** (`MHomeTexts`, `MHOME_TEXTS_FR`, `MHOME_TEXTS_EN`, `provideMHomeTexts`, `useMHomeTexts`): `label`, `go` `{name}`, `add`, `rename` `{name}`, `nameField`, `reorder` `{name}`, `remove` `{name}`, `confirm`, `confirmYes`, `confirmNo`, `done`, `pageName` `{n}`, `visible` `{name}`. Colours are the theme's (`--background`, `--card`, `--primary`, `--foreground`, `--muted-foreground`, `--destructive`, `--ring`).
- The layout helpers are pure and exported: `overviewLayout`, `nearestSlot`, `reordered`, `freePageId`, `isPhonePortrait`.
- `playground/` `?home=1` has the button (`&overview` opens it at start), a fourth page, and a `commit` handler.
