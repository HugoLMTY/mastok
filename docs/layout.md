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
- **Drag handles** : an item whose view has `drag === true` is a handle. gesture-os's DOM layout (`createLayout`) reads the press itself and emits `<item>:drag`; `MLayoutItem` stays out of it (the stream is never doubled), only sets `touch-action: none` and the class `ml-item--drag`. With a layout that has no DOM renderer (no `layout.item`: a plain core, a stub) `MLayoutItem` emits the stream itself: the same threshold (5 px, 2.4 times for touch and pen), `layout.emit(id, 'drag', { phase, at, dx, dy, id, zone, source, mods, cancelled? })` in client px, pointer capture, `cancelled: true` on Escape or pointercancel, and a `tap` for a press that did not move (never after a drag). `mastok/handoff`'s `bindLayoutDrag` reads this stream.
- **Items**: `activeTitle` / `activeLabel` / `activeIcon` make the visible label, the tooltip and the `aria-label` follow the active state. `aria-expanded` is set on a tool that owns a strip and on any item whose spec says `expands`; otherwise toggles, panels and tools carry `aria-pressed` (never both). `badgeColor` tints the badge like `color` tints the fill. `tint: 'always'` with a `color` tints an item at rest too (a soft ground and a ring, kept over glass). `hideBelow` hides an item when the room its zone has along its axis (the host's height for a left or right zone, its width for a top or bottom one, minus what the other zones cover of it where they overlap this zone) is under that many pixels, with no rendering of its own: it is gesture-os's `hideBelow`, so a rail follows the sheet that opens, closes or is dragged over it. `ariaLabel` / `activeAriaLabel` (spec) give an item a spoken name distinct from its visible label: the `aria-label` (then followed by the modified and badge words) uses it. A zone's own `modified` condition shows the folded launcher's dot and gives its toggle `aria-describedby` (the `modified` text) without marking any item.
- **Sizes**: `--ml-rail-w`, `--ml-rail-h`, `--ml-rail-h-compact`, `--ml-rail-gap`, `--ml-rail-group-h`, `--ml-rail-sep`, `--ml-dock-tile-h`, `--ml-dock-pad`, `--ml-dock-gap`, `--ml-dock-sep-h`, `--ml-dock-sep-gap`; the defaults are the former fixed values. `--ml-rail-group-w` is the width of the tiles of a rail group (undo / redo), default `--ml-rail-w`.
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

This needs a gesture-os whose layout knows the zone `kind: "menubar"`, the item `type: "menu"` with its `short` name, and `menu.open({ item })` (the `menus` and `menu` items of its layout guide). gesture-os decides which menu is open, where a key goes and what is enabled; Mastok draws the bar, the buttons and the panel.

### The menu bar

```json
{
  "zones": { "bar": { "kind": "menubar", "items": ["file", "edit"] } },
  "items": {
    "file": { "type": "menu", "label": "File", "items": ["save", "export"] },
    "edit": { "type": "menu", "label": "Edit the model", "short": "Edit", "items": ["undo", "redo"] }
  }
}
```

```vue
<MLayout :layout="layout" :icons="resolveIcon" />
<MContextMenu :layout="layout" :icons="resolveIcon" />  <!-- the panels of the menus -->
```

`MLayout` draws every `menubar` zone across the whole width of its host, above a top dock (or below a bottom one when the zone says `"side": "bottom"`): a flat bar with a hairline, not a glass pill. Each button shows the item's `short` name, else its `label`. The bar is `role="menubar"`, its buttons `role="menuitem"` with `aria-haspopup="menu"` and `aria-expanded`.

- A tap or click opens the menu under the button, a second one closes it (gesture-os reads the pointer).
- `Enter`, `Space` and `ArrowDown` open it with the first entry focused. While it is open the keys are the menu's: `←` / `→` pass to the next menu of the bar and wrap, `Escape` closes.
- With no menu open, the bar is one tab stop: `←` / `→` / `Home` / `End` move between its buttons.
- With a mouse, while a menu of the bar is open, entering another button opens that one. Hovering a closed bar does nothing, and a finger or pen never opens on hover.

**In a header of the application's own**: `<MLayout :menubar="false" />` draws none, and `<MMenuBar zone="bar" />` goes wherever the application wants (under the same `provideLayout`, or with `:layout`). `zone` is the zone's id or its view; `texts` and `density` are the other props. When the bar is outside the layout's host, say so in the zone: `"insets": false, "keepOut": false`. A zone's cover is measured as its box relative to the host (from the host's top edge for a top zone, from its bottom edge for a bottom one), so a top bar wholly above the host already counts nothing, but a `"side": "bottom"` zone whose element is above the host would count as covering the whole view, and any bar that overlaps the host partly is counted for that part.

CSS variables: `--mmb-h` (44px), `--mmb-pad` (6px), `--mmb-gap` (2px), `--mmb-radius` (8px), `--mmb-font` (14px). In `MLayout`, a rail and the launcher stay clear of the bar by `--mmb-h`. Text: `menuBar`, the bar's name when the zone has no `label`.

### Menu buttons in docks and rails, short names

- An item with a `short` name shows it under its icon in a dock or a rail; the full `label` stays in the tooltip and the `aria-label`. A launcher row keeps the full label.
- A `type: "menu"` item in a dock, rail or launcher carries `aria-haspopup="menu"`, `aria-expanded`, a small corner mark and the open look while its menu is shown. The panel hangs beside a rail and above a bottom dock.
- An item with no icon (only a menu bar entry may be written without one in the JSON; elsewhere it comes from `layout.addItem` or an arrangement) shows its short name alone, centred on up to two lines.

## Context menu

`MContextMenu` (`mastok/layout`) draws `layout.menu.view()` (the `menus` of the layout file, opened by right click, long press or `Shift+F10`): `<MContextMenu :layout="layout" :icons="resolveIcon" />`, anywhere in the page (it teleports to the body, above the floating windows). Dark or light glass from the theme variables (`--card`, `--foreground`, `--muted-foreground`, `--primary`, `--destructive`), rows of 44 px with the icon column, the label and the shortcut (`keyLabel`), a check mark for an active toggle, an armed `confirm` entry in the danger colour, submenus on hover or tap; a round swatch before the title (`view.swatch`) and in place of an entry's icon (`swatch`), small muted `header` lines, `note` lines (normal-weight muted text that wraps, with an optional icon), swatch rows (`input: 'swatches'`: round colour buttons, the current one ringed, a click calls `activate(id, { value })`, Left / Right / Enter by the keyboard), accordion submenus (`mode: 'inline'`: a chevron that turns, the entries unfolded under the row, a click toggles, no hover-open), `color` (`danger` paints label and icon, other names tint the icon), `input: 'color'` entries (a dot on the right with a native colour picker, opened by click or Enter, its `change` calls `activate(id, { value })`, the menu not closing on outside presses meanwhile) and `keepOpen` entries (the menu stays open). It clicks into `layout.menu.activate`, forwards the keys to `layout.menu.key` while open and closes on a press outside, Escape, blur, resize and scroll. Props `layout`, `icons`, `texts`, `density`, [`pin`](#the-pin-of-a-menu-row); slot `row-end`; events `open`, `close`.

### Hung from its button

A menu opened by a `menu` item (`view.item`) hangs from that button instead of the pointer: from `view.anchor`, else from the element Mastok drew for the item in that zone (`data-ml-item`). Under a top zone, left edges aligned; above a bottom one; beside a rail or a launcher, tops aligned; under it when the zone is unknown. With no room on that side it flips, then it is kept inside the screen. The space to the button is `--mcm-anchor-gap` (6px). The panel moves when the anchor changes, and a press on the item's own button is not a press outside (gesture-os closes it, or keeps it). The root carries `data-mcm-anchored` and, when known, `data-mcm-zone` (the zone's kind). A button that is not drawn by Mastok (an element of the application given to `layout.item`) is not recognised for that exemption. Menus opened by right click are placed as before.

### A button of the application at the end of a row

The slot `row-end` is drawn at the end of every item and submenu row, after the shortcut or the chevron: a pin, a star, an eye.

```vue
<MContextMenu :layout="layout">
  <template #row-end="{ item, focused }">
    <button type="button" :data-keep="pinned.has(item?.id) || undefined" :aria-pressed="pinned.has(item?.id)" @click="togglePin(item?.id)"><Pin :size="14" /></button>
  </template>
</MContextMenu>
```

Slot props: `item` (the `ItemView`), `entry`, `menu` (the open `MenuView`), `focused`. A click or press inside does not activate the row nor close the menu. With a mouse it shows while the row is hovered or focused; put `data-keep` on an element of the slot to keep it visible (a pin that is on). On a touch screen it is always visible. Nothing is drawn and no room is taken without the slot, or when it renders nothing. The keys belong to the menu (`Tab` closes it), so the control cannot be reached by keyboard: give the same action somewhere else.

`playground/` has a `?menubar=1` page (`node playground/drive-menubar.cjs <dir>` checks it) and a `#layout` page (two sample layouts, `node playground/shoot-layout.cjs <dir>` for screenshots).

### A zone that leaves its window

A zone whose spec has a `place` key (`"page"` or `"view"`) can be taken out of the application's window and drawn on the page (`MSpacePage`). The application gives its layout the place that `gesture-os/apps` hands it: `createLayout(host, spec, { place: ctx.place })`. `MLayout` then draws a **handle** at the start of the dock and of the strip (a grip in a 32 px column, 44 on a coarse pointer), at the head of a rail and in the launcher's stack (a small glass tile); a press on it calls the place's `grab` (a mouse's main button, a finger). The handle is there only while the zone is in its window and `place.can` allows it (never under the `wall` profile). The zone is **moved, not recreated**: its component is teleported into the element the page gives it (`<Teleport :disabled>`), so its state, its focus and its DOM node stay the same, and its buttons keep working outside (the application's own handlers answer). A zone with no `place` key is not affected. Hidden while out when the window's own rules hide it (`data-ml-place-gone`). Texts: `detach`, `detachLabel` (`MLayoutTexts`).

**Not done:** the keyboard cannot take a zone out of its window (the handle takes a press, not a key). The windows of a `panels` zone of the layout file (`MLayout`) do not leave their window yet: the file has no key to say so (an `MFloat` with `place` does, see [MFloat](float.md#a-window-that-leaves-its-window)).

## Letting the user arrange the layout

The user picks an item up and drops it into a zone, pins it from a menu, and keeps sets of zones under names. The rules are gesture-os's (`accepts`, `canPlace`, `addItem`, `moveItem`, `removeItem`, [named arrangements](https://github.com/HugoLMTY/GestureOs)); Mastok draws them. Named arrangements need a gesture-os with `createArrangements`.

### Turning it on

It is off by default. Turn it on once per layout:

```vue
<MLayout :layout="layout" arrange />
<MLayout :layout="layout" :arrange="{ sources, place }" @arranged="onArranged" />
```

or, for an application that draws zones itself, `useLayoutArrange(layout, { sources, place, arranged })` from `mastok/layout` (it lasts until the calling scope is disposed, or `stop()`; use it or the prop, not both). It returns `sourceAttrs(item, zone | null)` and `targetAttrs(zone)` to spread on your own elements, `apply(move)` and `on(listener)`. `MLayout`, `MMenuBar` and `MContextMenu` find the arranging by the layout itself, so nothing has to be passed between them.

| Option | |
| --- | --- |
| `sources(item, zone)` | which items can be picked up (`zone` is `null` for a menu row). Default: all that can be placed. |
| `place(move)` | called before Mastok changes the layout. Return `false` when the application did it itself, or refuses it. |
| `arranged(move)` | after Mastok changed the layout; `<MLayout>` also emits `arranged` with it. |

A move is `{ item, from, to, index }`. `from` is `null` when the item was in no zone; a removal has `to: null` and `index: -1`.

### What can be picked up

Every item drawn in a button zone (dock, rail, launcher, menu bar title) and every row of an open `MContextMenu` that is an item of the spec, submenu rows included (a `menu` item dropped into a zone becomes a menu button). Never a header, a note, an inline menu, an entry with an `input`, an item with `drag: true` (the application's own handle) nor an entry made by a provider.

With a mouse, press and move. With a finger or a pen, hold, then move. A press that does not move stays a tap. A tile held and released without moving is still the item's `hold` (300 ms, the application's handler runs) and nothing moves; a tile held (400 ms) then moved is dragged, and the item's own press is cancelled. Scrolling a menu with a quick swipe still scrolls it.

### Where it can go

The zones for which `layout.canPlace(item, zone)` holds: the zones with `accepts`. While the drag lasts, each draws a **dashed place** where the item would land, and its tiles glide aside. An accepting zone that is empty, and so not drawn, shows a dashed band on its side. The others do not react. A menu open when the drag started closes once the item is dropped in a zone. `Escape` puts everything back. A collapsed launcher is not a target, and neither is a strip.

Dropping calls `layout.addItem` for an item in no zone and `layout.moveItem` otherwise, so an item taken from the menu bar or from a zone that does not accept **moves** to the zone it is dropped in.

**Removing**: a tile taken from an accepting zone and released over no accepting zone is removed (`layout.removeItem`); the ghost carries a `pin-off` badge while it is out. A menu row, a menu bar title or a tile of a zone that does not accept, released nowhere, goes back.

### The pin of a menu row

```vue
<MContextMenu :layout="layout" pin />
<MContextMenu :layout="layout" pin="left" />
<MContextMenu :layout="layout" :pin="(item) => item.icon ? 'bottom' : null" />
```

A small button at the end of each row that can be placed does the same without dragging: `true` pins into the first zone of the view that can take the item, a zone id or a function chooses. It shows on the hovered or focused row (always on a touch screen), stays visible once the item is in an accepting zone, and then removes it. The menu stays open and the row is not run. No button when no zone can take the item, or when a zone that does not accept holds it. From the keyboard, `Shift+Enter` on the focused row presses it. It goes through `place` when arranging is on, and works without it. `MLayoutPin` (`item`, `zone`, `layout`, `texts`) is the button alone, for the `row-end` slot or a list of your own.

### Named arrangements: `MLayoutArrangements`

```ts
const arrangements = createArrangements(layout, { initial: read() })
```

```vue
<MLayoutArrangements :arrangements="arrangements" />
```

The application makes and persists the `Arrangements`; the component draws it. The first `tabs` (default 3, `0` for none) are toggle buttons, the active one marked and dotted once the screen differs from it; if the active one is further down it takes the last place. A button opens a panel (a non-modal dialog, since it holds fields and buttons): choose one, save the screen under a new name, rename in place (`Enter` confirms, `Escape` gives up), update the active one with the screen, remove with an **Undo** line for a few seconds, and go back to the unsaved arrangement that choosing put aside. Presets (the `arrangements` of the layout file) come first and can only be chosen. `Escape` or a press outside closes it.

Props `arrangements`, `tabs`, `texts`, `density`. CSS variables `--mla-h` (36px, 26px compact with a fine pointer), `--mla-gap`, `--mla-radius`, `--mla-font`, `--mla-width`.

It registers no shortcut of its own. To bind keys, register commands with the gesture-os commands of your application:

```ts
arrangements.state().list.slice(0, 9).forEach((_, i) => {
  commands.command(`arrangement.${i + 1}`, () => { const a = arrangements.state().list[i]; if (a) arrangements.choose(a.id) })
})
// bindings: { 'Alt+1': 'arrangement.1', ... }
```

### Keeping it

```ts
const saved = localStorage.getItem('layout')
if (saved) layout.restore(JSON.parse(saved))
const arrangements = createArrangements(layout, { initial: JSON.parse(localStorage.getItem('arrangements') ?? 'null') ?? undefined })
layout.subscribe(() => localStorage.setItem('layout', JSON.stringify(layout.snapshot())))
arrangements.subscribe(() => localStorage.setItem('arrangements', JSON.stringify(arrangements.toJSON())))
```

### Not covered

No keyboard drag (the pin and `Shift+Enter` are the keyboard's way, and they cannot choose an index). No drop into a strip, a collapsed launcher or a window that left the page. Removing by drag works only from an accepting zone. Disabled tiles may not be picked up. `playground/` has a `?arrange=1` page (`node playground/drive-arrange.cjs <dir>` checks it).

## Compact density

For an application driven with a mouse that wants a desktop's tighter measures. Off by default, and only on a fine pointer (`pointer: fine`): a finger keeps the usual sizes.

```ts
app.use(createMastok({ density: 'compact' }))   // everywhere; a ref or getter is followed
```

```vue
<MLayout density="compact" />  <MContextMenu density="comfortable" />  <!-- a prop wins over the app's choice -->
```

`MLayout`, `MContextMenu`, `MMenuBar` and `MFloat` take the prop; each puts `data-m-density="compact"` on its root, also when it is teleported. `provideMastokDensity` and `useMastokDensity` are exported for a subtree.

| | Comfortable | Compact |
| --- | --- | --- |
| Menu rows | 44px | 26px, 12px text, 15px icons, 4px panel padding, radius 8px, 210px wide at least |
| Menu bar | 44px, 14px text | 28px, 12px text |
| `MFloat` | by `size` | `--mf-bar` 28px, `--mf-bar-pad` 9px, `--mf-btn` 22px, `--mf-gap` 6px, 12px title |
| Dock and rail tiles | 56px and up | about 40px, 10px names |

Your own values of the same variables still win: compact only changes the fallbacks of the menus and the menu bar (`--mcm-row-h`, `--mcm-min-width`, `--mmb-*`) and of the dock and rail sizes (`--ml-dock-tile-h`, `--ml-rail-w`, `--ml-rail-h`, `--ml-rail-group-w`, `--ml-rail-group-h`), and sets the `--mf-*` of a window at no added specificity.
