# MLayout (`mastok/layout`)

The menus that `gesture-os/layout` describes in JSON: dock, rail, strips, launcher, floating windows, sheet and context menu.

- [Setup](#setup)
- [Renderers and items](#renderers-and-items)
- [Menu bar and menu buttons](#menu-bar-and-menu-buttons)
  - [The menu bar](#the-menu-bar)
  - [Menu buttons in docks and rails, short names](#menu-buttons-in-docks-and-rails-short-names)
- [Context menu](#context-menu)
  - [Hung from its button](#hung-from-its-button)
  - [A button of the application at the end of a row](#a-button-of-the-application-at-the-end-of-a-row)
  - [A zone that leaves its window](#a-zone-that-leaves-its-window)
- [Compact density](#compact-density)

`MLayout` (sub-entry `mastok/layout`) draws the menus that `gesture-os/layout` describes in JSON: a dock, a rail, strips, a launcher, floating windows and, on a narrow screen, a bottom sheet. gesture-os decides what is shown, active, armed and reachable by hand; MLayout only draws it. 

## Setup

```ts
import { createLayout } from 'gesture-os/layout'
import { provideLayout } from 'gesture-os/layout/vue'
import { providePanels } from 'gesture-os/panels/vue'
import { MLayout, provideMLayoutIcons, pascalCase } from 'mastok/layout'
import * as lucide from '@lucide/vue'

const panels = providePanels({})
panels.setHost(host) // the element that bounds the windows
const layout = createLayout(host, spec, { state: () => appState, panels, mode: 'vue3d' })
provideLayout(layout) // or <MLayout :layout="layout">
provideMLayoutIcons((name) => lucide[pascalCase(name)])
```

```vue
<MLayout :layout="layout" :icons="resolveIcon" :rail-top="56">
  <template #strip-views="{ zone, owner }">...</template>   <!-- or #strip="{ zone, owner }" -->
  <template #panel-layers>...</template>                      <!-- or #panel="{ id, item }" -->
  <template #icon="{ item, active, size }">...</template>
</MLayout>
```

`setHost` and the absence of `keepOut: layoutKeepOut(…)` are on purpose: see bugs 1 and 2 of [TODO.md](../TODO.md).

The overlay is `position: absolute; inset: 0; pointer-events: none` (put it in a positioned host). It renders each zone by its `kind` (`menubar`, `dock`, `rail`, `panels`, `strip`, `launcher`, `sheet`; everything becomes the sheet when the layout is `narrow`), keeps a zone mounted while it animates out, and registers every zone and item element with the layout, so keep-out rectangles and navigation work.

## Renderers and items

- **Renderers**, also exported alone: `MMenuBar` (a flat bar of text menus, see [below](#the-menu-bar)), `MLayoutDock` (a glass toolbar at the top or bottom, items with their label under the icon), `MLayoutRail` (a column of groups at the left or right edge), `MLayoutStrip` (the content of a tool, shown only while its owner is open), `MLayoutPanels` (one `MFloat` window per panel item, following the panels' visibility), `MLayoutLauncher` (a corner stack of labelled items and rows of icons that folds with a toggle), `MLayoutSheet` (a bottom sheet for one panel, closed by its button or by pulling the grab bar down). `MLayoutItem` is the button they all share.
- **Items** are native buttons. A mouse or touch click emits nothing (gesture-os reads the pointer); a keyboard activation (`detail === 0`) emits `tap` with `source: 'key'`. They carry `aria-pressed` / `aria-expanded`, `aria-keyshortcuts`, a title with the key (`⌘` on a Mac, `Ctrl` elsewhere), `disabled`, and styles for active, armed, badge, modified dot, compact and `color`.
- **Navigation** (hand or keyboard): the focused item gets a ring, the active zone a highlight.
- **Icons**: items name Lucide icons; the app resolves them (`provideMLayoutIcons(resolver)` or the `icons` prop). An unknown name shows the item's initials and warns once in development.
- **Texts** follow the language and are replaceable: `provideMLayoutTexts({ collapseLabel: 'Collapse {zone}' })` or the `texts` prop (`MLAYOUT_DEFAULT_TEXTS`).
- **Placement**: props `inset`, `rail-top`, `launcher-bottom`, `panel-defaults`, `panel-props`; CSS variables `--ml-inset-top|right|bottom|left` (default the safe area), `--ml-edge` (8px), `--ml-rail-top`, `--ml-rail-edge`, `--ml-launcher-bottom`, `--ml-launcher-lift`, `--ml-launcher-width`, `--ml-dock-h`, `--ml-dock-max`, `--ml-strip-max`, `--ml-sheet-max`, `--ml-lane-gap`.
- Docks, strips and the sheet stack in a top or bottom lane (the dock nearest its edge); rails and launchers sit at the left or right (other sides are coerced). The box of a dock or strip stays inside its host; towards the screen edge its shadow is clipped at the lane's distance from that edge. On narrow screens a launcher rises above a bottom dock. The sheet defines the panels it shows (hidden at first) and shows one at a time.
- Motion (fade and slide, the launcher's fold, the cross-fade when the mode changes the items) honours `prefers-reduced-motion`. Touch targets are 44 px or more.

- **Nothing jumps when a zone comes back** : a dock, rail, launcher, strip or sheet keeps its last content while it is hidden and while it opens, so going from nothing to something never passes through an empty row; when the content changes under an open zone (another panel in the sheet, another tool in a strip) the container's size follows over 0.3 s (`MLayoutSwap`, internal) and the content cross-fades. Reduced motion: no size animation.
- **Separators and spacers** : a zone's list may hold `"|"`, a separator, and `"~"`, a spacer. In a rail or a dock that `accepts` items, the spacer splits the zone into separate rounded capsules and the separator is a hairline inside one. Elsewhere the spacer is a longer gap; a strip and a menu bar draw neither. They need a gesture-os whose layout knows spacers.

  ```json
  "left": { "kind": "rail", "side": "left", "accepts": true, "items": ["undo", "|", "redo", "~", "library", "|", "details"] }
  ```

  The CSS variables, and how people add, move and remove them, are in [Separators and spacers](arrange.md#separators-and-spacers).
- **Drag handles** : an item whose view has `drag === true` is a handle. gesture-os's DOM layout (`createLayout`) reads the press itself and emits `<item>:drag`; `MLayoutItem` stays out of it (the stream is never doubled), only sets `touch-action: none` and the class `ml-item--drag`. With a layout that has no DOM renderer (no `layout.item`: a plain core, a stub) `MLayoutItem` emits the stream itself: the same threshold (5 px, 2.4 times for touch and pen), `layout.emit(id, 'drag', { phase, at, dx, dy, id, zone, source, mods, cancelled? })` in client px, pointer capture, `cancelled: true` on Escape or pointercancel, and a `tap` for a press that did not move (never after a drag). `mastok/handoff`'s `bindLayoutDrag` reads this stream.
- **Items**: `activeTitle` / `activeLabel` / `activeIcon` make the visible label, the tooltip and the `aria-label` follow the active state. `aria-expanded` is set on a tool that owns a strip and on any item whose spec says `expands`; otherwise toggles, panels and tools carry `aria-pressed` (never both). `badgeColor` tints the badge like `color` tints the fill. `tint: 'always'` with a `color` tints an item at rest too (a soft ground and a ring, kept over glass). `hideBelow` hides an item when the room its zone has along its axis (the host's height for a left or right zone, its width for a top or bottom one, minus what the other zones cover of it where they overlap this zone) is under that many pixels, with no rendering of its own: it is gesture-os's `hideBelow`, so a rail follows the sheet that opens, closes or is dragged over it. `ariaLabel` / `activeAriaLabel` (spec) give an item a spoken name distinct from its visible label: the `aria-label` (then followed by the modified and badge words) uses it. A zone's own `modified` condition shows the folded launcher's dot and gives its toggle `aria-describedby` (the `modified` text) without marking any item.
- **Sizes**: `--ml-rail-w`, `--ml-rail-h`, `--ml-rail-h-compact`, `--ml-rail-gap`, `--ml-rail-group-h`, `--ml-rail-sep`, `--ml-dock-tile-h`, `--ml-dock-pad`, `--ml-dock-gap`, `--ml-dock-sep-h`, `--ml-dock-sep-gap`; the defaults are the former fixed values. `--ml-rail-group-w` is the width of the tiles of a rail group (undo / redo), default `--ml-rail-w`. Capsules have `--ml-break`, `--ml-cap-radius`, `--ml-line-inset` and `--ml-dock-tile-w` (see [Separators and spacers](arrange.md#separators-and-spacers)).
- **Things over the view that are not zones** : the app's own sheet or a band at the bottom take room from the rail like a zone does. Give them to the layout with `layout.trackObstacle(id, element)` (or `useLayoutObstacle(id, elementRef)` from `gesture-os/layout/vue` under a provided layout): `hideBelow`, `fit` and `@insets` then follow them, live while they animate.
- **A rail that drops what does not fit**: with `"fit": "end"` on the rail zone (and `"keep": true` on the items that must stay), `MLayoutRail` measures its tiles and reports them (`layout.setItemExtents`); gesture-os leaves out the last tiles until the rest fits the room (`hideBelow` first), and brings one back only with 6 px to spare. A tile leaves like any other on a change of the set: the column cross-fades. A group or separator that would be left alone goes with its tiles. The dock and the strip have equal columns that share their width, so they have no length to report and `fit` does nothing there.
- **A sheet header of the app's own**: the slot `#sheet-header-<panelId>` of `MLayout` (`{ id, item, close, titleId, detent, setDetent }`) replaces the icon, title and close row of that panel's sheet. The grab bar stays above it; the header drags the sheet like the bar (not from a button, input, link or `NO_DRAG` element), belongs to the `"header"` stop, and its height changes make the sheet glide. Put `:id="titleId"` on the title: the dialog is then named by it (`aria-labelledby`, so the title can be dynamic) instead of `aria-label`.
- **Insets**: `@insets` (`{ top, right, bottom, left }` in px) says how far the docks, rails, strips and the sheet cover the view, live while a zone opens, closes or the sheet is dragged; the same values are the CSS variables `--ml-covered-top|right|bottom|left` of the root. Zones that float (the panels, the launcher) are not counted unless the spec sets `insets: true`.
- **Sheet stops**: with `detents` on the sheet zone (shares of the view's height, ascending, 1 to 4), the grab bar becomes a slider: dragging follows the finger and snaps to the nearest stop on release (a flick goes to the next one, letting go well under the lowest closes), `ArrowUp` / `ArrowDown` move one stop, `Home` / `End` go to the ends, `aria-valuenow` says which. The height animates over 0.3 s (instant with reduced motion). Without `detents` the sheet is as before. A stop may also be `"header"` (first: the grab bar and the title row alone) or `"content"` (last: the content's natural height, at most the zone's `detentMax`, 0.92 of the view by default, and never under the stop before it), mixed with shares: `["header", 0.5, "content"]`. A stop may also be `{ share?, header?, px? }`, the larger of a share of the view, the `"header"` stop's height plus some px, and some px (`{ "share": 0.52, "header": 90 }`: half the view on a tall screen, the header and a little content on a short one); it is never above what the view leaves nor under the stop before it. At a `"content"` stop the sheet follows the content while it changes (the height glides over 0.28 s). Without `detents` the sheet is also given its height in px (the content's, at most 62 % of the view), so a content that grows after the sheet has opened glides too. Texts `sheetHeader` and `sheetContent` are the slider's `aria-valuetext` at those stops.
- **Launcher**: a long label ends in an ellipsis (the full text is the title) and never widens the launcher; folding the zone cancels a pending confirmation; collapsed, its toggle shows a badge summing the items' badges (`zone.badge`) and the modified dot of the zone (`zone.modified`); the prop `launcher-active` (`'fill'`, the default, or `'glass'`) chooses how an item whose window is shown looks: the flat fill, or glass with a coloured dot.
- **A tap opens the folded sheet**: at its lowest stop, a tap (no drag, not on a button, input, link or `NO_DRAG` element) on the grab bar or on the header (the default one and `#sheet-header-<panelId>`) goes to the next stop, with the usual height glide. At the other stops a tap does nothing, a drag is only a drag.
- **The sheet's measures** (the top space is inside the bar, so the `"header"` stop includes it): `--ml-sheet-pad-top` (space above the grab bar, 8px), `--ml-sheet-grab-h` (the bar's height, 5px), `--ml-sheet-grab-gap` (under the bar, 2px), `--ml-sheet-head-h` (the default header row, 48px), `--ml-sheet-content-pad` (above the content, 12px). The stops measure the bar and the header from the page, so `"header"` and `{ header }` follow them: set them to match a sheet you had before, e.g. `--ml-sheet-pad-top: 0px; --ml-sheet-content-pad: 0px`.
- **The rail's column glides**: each tile or group sits in a slot that opens and closes its room (CSS grid `0fr` <-> `1fr`, its gap with it, the content fading, 0.3 s on `--ml-ease`; instant with reduced motion), so a tile that comes or goes (a mode, `hideBelow`, `fit: "end"`) changes the column's length smoothly instead of the whole column being swapped. The lengths reported for `fit` are each tile's own, never a slot's animated height. The dock and the launcher still swap their whole row (the dock's columns share a fixed width, so its height does not change; the launcher is not done yet).
- **One id per panel**: a `type: 'panel'` item may be a button in a dock, rail or launcher and also the window in a `panels` zone or the sheet (the spec does not call it a duplicate), so two ids sharing one `panel` are not needed.

## Menu bar and menu buttons

A layout can put its menus in a desktop menu bar (File, Edit, View) or on a button of a dock or a rail. The whole subject is in [Menu bar and menu buttons](menus.md).

### The menu bar

A zone of `kind: "menubar"` is drawn by `MLayout`, or by `MMenuBar` in a header of your own: see [The smallest menu bar](menus.md#the-smallest-menu-bar) and [A bar in a header of your own](menus.md#a-bar-in-a-header-of-your-own).

### Menu buttons in docks and rails, short names

A `menu` item in a dock, a rail or the launcher is a button that opens its menu, and `short` is the name shown where room is short: see [Menu buttons in docks and rails](menus.md#menu-buttons-in-docks-and-rails) and [Short names](menus.md#short-names).

## Context menu

`MContextMenu` (`mastok/layout`) draws `layout.menu.view()` (the `menus` of the layout file, opened by right click, long press or `Shift+F10`): `<MContextMenu :layout="layout" :icons="resolveIcon" />`, anywhere in the page (it teleports to the body, above the floating windows). Dark or light glass from the theme variables (`--card`, `--foreground`, `--muted-foreground`, `--primary`, `--destructive`), rows of 44 px with the icon column, the label and the shortcut (`keyLabel`), a check mark for an active toggle, an armed `confirm` entry in the danger colour, submenus on hover or tap; a round swatch before the title (`view.swatch`) and in place of an entry's icon (`swatch`), small muted `header` lines, `note` lines (normal-weight muted text that wraps, with an optional icon), swatch rows (`input: 'swatches'`: round colour buttons, the current one ringed, a click calls `activate(id, { value })`, Left / Right / Enter by the keyboard), accordion submenus (`mode: 'inline'`: a chevron that turns, the entries unfolded under the row, a click toggles, no hover-open), `color` (`danger` paints label and icon, other names tint the icon), `input: 'color'` entries (a dot on the right with a native colour picker, opened by click or Enter, its `change` calls `activate(id, { value })`, the menu not closing on outside presses meanwhile) and `keepOpen` entries (the menu stays open). It clicks into `layout.menu.activate`, forwards the keys to `layout.menu.key` while open and closes on a press outside, Escape, blur, resize and scroll. Props `layout`, `icons`, `texts`, `density`, [`pin`](#the-pin-of-a-menu-row); slot `row-end`; events `open`, `close`.

### Hung from its button

A menu opened by a `menu` item hangs from that button instead of the pointer: see [Where a menu hangs](menus.md#where-a-menu-hangs).

### A button of the application at the end of a row

The slot `row-end` puts your own button at the end of every item and submenu row: see [Your own button at the end of a row](menus.md#your-own-button-at-the-end-of-a-row).

### A zone that leaves its window

A zone whose spec has a `place` key (`"page"` or `"view"`) can be taken out of the application's window and drawn on the page (`MSpacePage`). The application gives its layout the place that `gesture-os/apps` hands it: `createLayout(host, spec, { place: ctx.place })`. `MLayout` then draws a **handle** at the start of the dock and of the strip (a grip in a 32 px column, 44 on a coarse pointer), at the head of a rail and in the launcher's stack (a small glass tile); a press on it calls the place's `grab` (a mouse's main button, a finger). The handle is there only while the zone is in its window and `place.can` allows it (never under the `wall` profile). The zone is **moved, not recreated**: its component is teleported into the element the page gives it (`<Teleport :disabled>`), so its state, its focus and its DOM node stay the same, and its buttons keep working outside (the application's own handlers answer). A zone with no `place` key is not affected. Hidden while out when the window's own rules hide it (`data-ml-place-gone`). Texts: `detach`, `detachLabel` (`MLayoutTexts`).

**Not done:** the keyboard cannot take a zone out of its window (the handle takes a press, not a key). The windows of a `panels` zone of the layout file (`MLayout`) do not leave their window yet: the file has no key to say so (an `MFloat` with `place` does, see [MFloat](float.md#a-window-that-leaves-its-window)).

## Letting the user arrange the layout

People pick an item up and drop it into a zone, pin it from a menu, and keep sets of zones under names. The whole subject is in [Letting people arrange the layout](arrange.md).

### Turning it on

`<MLayout arrange>`, or `useLayoutArrange` for zones you draw yourself: see [Turning it on](arrange.md#turning-it-on).

### What can be picked up

Tiles, menu bar titles and menu rows: see [What can be picked up](arrange.md#what-can-be-picked-up).

### Where it can go

The zones that `accepts` the item: see [Where it can go](arrange.md#where-it-can-go) and [Taking an item out](arrange.md#taking-an-item-out).

### The pin of a menu row

`<MContextMenu pin>` and `MLayoutPin`: see [The pin of a menu row](arrange.md#the-pin-of-a-menu-row).

### Named arrangements: `MLayoutArrangements`

Sets of zones kept under names: see [Named arrangements](arrange.md#named-arrangements-mlayoutarrangements).

### Keeping it

See [Keeping it](arrange.md#keeping-it).

### Not covered

See [Not covered](arrange.md#not-covered).

## Compact density

Tighter measures for an application driven with a mouse, off by default: `createMastok({ density: 'compact' })`, or the `density` prop of `MLayout`, `MContextMenu`, `MMenuBar` and `MFloat`. See [Compact density](density.md).
