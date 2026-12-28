# Changelog

## 0.6.0-rc.23 (2026-12-28)

Menu bar, menu buttons, a compact density, a layout the user arranges, and separators and spacers drawn as capsules. Needs gesture-os 0.9.0-rc.18 or later (the `menubar` zone, `menu` items in zones, zones that accept items, the `spacer` entry): the peer range is now `>=0.9.0-rc.18 <1`.

- Layout: new `MMenuBar` draws a zone `kind: "menubar"`; `MLayout` draws it by itself (new prop `menubar`, `false` to place `MMenuBar` yourself). New text `menuBar`. See [docs/layout.md](docs/layout.md#menu-bar-and-menu-buttons).
- Layout: `MContextMenu` hangs from the button that opened it (`menu.item`), flipping when there is no room; `--mcm-anchor-gap`; `data-mcm-anchored`, `data-mcm-zone`. Right click menus are unchanged.
- Layout: new slot `row-end` of `MContextMenu`, at the end of every item and submenu row.
- Layout: docks and rails show an item's `short` name; `menu` items there have `aria-haspopup`, `aria-expanded`, a corner mark and an open look; an item with no icon shows its name alone.
- Layout: the user can arrange the layout. New prop `arrange` of `MLayout` and `useLayoutArrange`: tiles, menu bar titles and menu rows are dragged into the zones that `accepts` them (dashed places, `pin-off` badge when a tile is taken out), events `arranged`, option `place`. New prop `pin` of `MContextMenu` and `MLayoutPin` (`Shift+Enter` on a row). New `MLayoutArrangements` for named arrangements (needs a gesture-os with `createArrangements`). New texts, icons `layout-panel-left`, `refresh-cw`. Nothing changes without them. See [docs/layout.md](docs/layout.md#letting-the-user-arrange-the-layout).
- Layout: docks, rails and the launcher draw the `spacer` entry of gesture-os (needs a gesture-os whose layout knows it). A rail or dock that `accepts` items is now drawn as rounded capsules, cut by spacers, with separators as hairlines inside them; other zones keep their look, a spacer being a longer gap. With arranging on, the person adds, drags and removes both: new `MLayoutMark`, props `layout` and `marks` of `MLayoutArrangements`, option `marks`, new texts and icons. `LayoutMove` is now `LayoutItemMove | LayoutMarkMove`: code that reads `move.item` must first check `move.mark === undefined`. New CSS variables `--ml-break`, `--ml-cap-radius`, `--ml-line-inset`, `--ml-mark-h`, `--ml-dock-tile-w`, class `ml-break-grow` for a spacer that stretches. See [docs/arrange.md](docs/arrange.md#separators-and-spacers).
- Layout: in a dock, the corner mark of a menu button sits at the foot of its icon, not in the far corner of the tile.
- New opt-in `compact` density (`createMastok({ density })`, prop `density` of `MLayout`, `MContextMenu`, `MMenuBar`, `MFloat`, `provideMastokDensity`, `useMastokDensity`), for a fine pointer only. Nothing changes without it.

## 0.6.0-rc.22 (2026-12-27)

On a touch screen the grip of a `mastok/space` window is now Mastok's own arc, with corrections to drag and drop, the layout's dock box and the guides. Everything else of rc.21 below is unchanged.

- Space: on a coarse pointer, a window of `MSpacePage` that can be resized shows the arc of `MResizeHandle` in its bottom right corner, concentric with the window's radius and `corner-shape`, instead of the `move-diagonal-2` arrow. It is a drawing only (`.msp-grip` is `inert`, no pointer events): the stage's edges still resize. It fades when the window stops or starts being resizable, or is maximised. Nothing changes with a mouse.
- Space: an app that drew its own `MResizeHandle` in the `window` slot would now show two arcs. Keep one: remove yours, or hide the page's with `.msp .msp-grip { display: none }`. A rule that hid the arrow through `.msp-grip svg` now hides the arc.
- Drag: `MDrag` makes its controller again only when an option's content changes, never during a drag: a change waits for the drag to end (`disabled` still acts at once). An option object or a function written inline in the template no longer cancels a drag in progress.
- Drag: `MDrag` props `multiple`, `attach`, `priority`; event `hold-progress` (`MDragHoldEvent`); `MDragEvent` has `sources` and `sourceEls`.
- Layout: the box of a dock or strip no longer sticks out of its host (8 px before). Its shadow towards the screen edge is clipped at the lane's distance from that edge.
- Docs: `createLayout` is imported from `gesture-os/layout`; `setActive` of a space emits `budget`. A test checks that every `gesture-os` import written in `docs/` exists.
- Docs: the guides and the catalogue pages describe the window grip, the box of a dock or strip, and `multiple` and `hold-progress` of `MDrag`.

## 0.6.0-rc.21 (2026-12-24)

Experimental: the mouse crossing to a neighbour's screen, drawn. Everything else of rc.20 below is unchanged.

- `mastok/handoff`: new `MCrossing` draws a cursor crossing (the `createCursorCrossing` of gesture-os 0.9.0-rc.16, or anything shaped like `CrossingLike`): a hint on the edge the mouse is near, a note while the cursor is on another screen, and the guests' cursors drawn by `MPresenceCursors`. With `crossingPresence`, `useCrossing` and the types. New texts `crossingClick`, `crossingAway`, `crossingBack`. See [docs/handoff.md](docs/handoff.md#cursor-crossing-experimental).
- Icons: `arrow-up`, `arrow-down`, `arrow-left`, `arrow-right`.
- Presence cursors: near the right or bottom edge of the overlay, the name (and the chat bubble) goes to the left of the arrow or above it instead of going off screen (`data-side="left"`, `data-above` on `.mp-cursor`).
- Presence cursors: the tip of the arrow is on the cursor's point (it was 2.3 px right of it and below it).

## 0.6.0-rc.20 (2026-12-24)

The front of an opened tile no longer shows, mirrored, through its back.

- Home: in Firefox, an opened tile showed the content of its front face mirrored behind its translucent back: a face with no transform of its own is hidden by `backface-visibility`, but not what is drawn inside it. The front now has one, and it is not drawn at all once the card has stopped turning (new class `mhm-flip--open`).
- Home: closing a card whose tile is no longer drawn showed the front mirrored while the card faded, in Chrome too (an opacity below 1 flattens the 3D card). The back alone now shrinks and fades, flat.

## 0.6.0-rc.19 (2026-12-24)

The overview of the pages from the editing, a grouped *Add* tray with previews, a settings button on a tile, and the fists of gesture-os 0.9.0-rc.15 in the HUD. Everything else of rc.18 below is unchanged.

- Home: `MHome` gains `editPages`. The editing bar then has a *Pages* button (new text `pages`; under 420 px its icon alone) that opens the overview of the pages; once the overview has closed, a page chosen or not, the editing starts again when the page shown is a grid. With `editPages` and no `overviewButton`, the overview is reached from the editing only. Without the prop nothing changes.
- Home: the *Add* tray of the editing groups its entries under headings (`HomeTileChoice.group`) and, with the new slot `preview` (`{ choice, width, height, cols, rows }`), shows each as a card with the tile drawn at its size and shrunk; the same slot fills the dragged ghost. New exports `groupedChoices`, `trayColumns`, `tileBoxPx`, `previewScale`, `HomeChoiceGroup`. The list has a thin scrollbar, fading ends and a height that glides (new variables `--mhm-tray-*`); the editing bar is only as wide as its buttons while the tray is closed. Without `group` or `preview` the entries are the same pills, now inside `.mhm__tray-body > .mhm__group > .mhm__group-list`.
- Home: `MHome` gains `tileOptions` and the event `tile-options`: a settings button at the top right of the tiles it accepts while editing (icon `settings`, new text `optionsTile`). `MGridView` gains `editOptions`, the event `options`, the slot `options-icon`, and `editLabel` may be asked for `'options'`.
- Hands: `MHandsHud` draws the fists of gesture-os 0.9.0-rc.15. The hold ring knows `fists` (two fists held; icon `hand-grab`, or `holdIcons.fists`); the long-press ring also follows `wall.grabHold`, the fist that grabbed and stays still; `hand:grabTap` and `hand:grabHold` ripple like a pinch and a long pinch. `holdsOff` takes `'fists'`, and `true` hides that ring too. `HandsLike.wall` has `hold.kind: 'fists'` and an optional `grabHold`. With an older gesture-os nothing changes.

## 0.6.0-rc.18 (2026-12-24)

- `mastok/fx`: an app that type-checks Mastok's sources without `noImplicitAny` no longer gets an error in `src/fx/nods.ts` (an array left untyped became `never[]` there).

## 0.6.0-rc.17 (2026-12-24)

Effects for what comes in and goes out.

- New entry `mastok/fx`: 24 ways for an element to come in or go out, each a function of time from 0 to 1. Paper (`pin`, `fold`, `roll`, `plane`, `wind`, `crumple`, `confetti`), motion (`plain`, `bounce`, `blinds`, `swirl`, `genie`) and nods to films, cartoons and games (`iris`, `crt`, `warp`, `crawl`, `snap`, `rain`, `beam`, `pipe`, `blade`, `lines`, `burn`, `comic`). `playFx(el, 'in' | 'out', options?)`, `prepareFx`, `stopFx`, `hasFx`, `fxIds`, `FX_IDS`, and `createFxDeck` (every effect is dealt once, in a random order, before any comes back). Works on any element in a positioned parent, with or without Vue. Under reduced motion every effect is the plain fade. See [docs/fx.md](docs/fx.md).
- `MNotes`: a note made, received without an edge, or closed now plays one of these effects, drawn from the layer's own deck. New prop `fx`: `true` (default, every effect), a list of ids (only those), `false` (the fade with a slight zoom of before). A note that comes or goes through a screen edge still slides, and reduced motion still only fades. `add()` and `focus(id)` give the focus to a note that is still coming in once its effect is over.

## 0.6.0-rc.16 (2026-12-23)

- `MResizeHandle` follows the corner of its parent by itself. Without `radius`, it reads the parent element's computed radius and border (again when the parent is resized, or on the exposed `measure()`); a parent with no radius of its own leaves it to `--m-resize-radius` then `--mf-radius`, as before, and `--m-resize-radius` set from outside still wins. Its arc also takes the parent's computed `corner-shape`: on a squircle or another superellipse it is the curve parallel to that edge instead of a circle, whatever gave the radius. New pure helpers `cornerArcPath`, `cornerArcPoints`, `cornerExponent`.

## 0.6.0-rc.15 (2026-12-23)

Fixes to the sticky notes, with gesture-os 0.9.0-rc.14 (which gives the reason of a refused note).

- The guides (`docs/*.md`) are in the package.
- A transfer of kind `note` no longer shows in `MHandoffNotice`, no longer turns a chip of the band to sending or failed, and plays no wave in `MHandoffRipple`. The sound and vibration stay.
- `MNote` says why the other screen did not take a note (three notes from this screen, 30 notes, too long or too drawn, refused), with a gesture-os that gives the `code` of the failure; without one, as before. New texts `failSenderLimit`, `failLimit`, `failInvalid` in French and English; `TransferResultLike` and `TransferEventLike` have an optional `code`.
- A note sent as a copy says so on itself ("Copie envoyée à {name}", new text `copiedTo`), since the bar's notice no longer does.
- A press on a note gives it the focus, without scrolling and without a virtual keyboard while drawing, so the keys of the app under it no longer act.
- The notes already held fade in when `MNotes` appears (not under reduced motion).
- `notesLocalStore().adopt`: destroyed while it waits for another tab's lock, it leaves that tab's notes where they are.

## 0.6.0-rc.14 (2026-12-23)

- Home: the tiles of a page can be arranged where the page is shown. `MHome` gains `v-model:editing`, `editButton` (a pencil in the bar of dots), `choices` and `startEdit()` / `stopEdit()`: while editing, each tile of the current page is moved by its veil, resized by its corner and removed by its cross (over `createGrid` of `gesture-os/grid`: pushed tiles, refused places), and a bar at the bottom adds a tile from a tray and ends the editing. Every change is a proposal (`home.propose`), as in the overview; the layout shown (portrait or the page's own landscape) is the one changed. New pure helpers `tilesAt`, `withPlan`, `freeTileId`, `openChoices`, `addedTile` and the type `HomeTileChoice`; new texts in French and English. `MGridView` gains `edit`, `held`, `editLabel`, the `remove` event and the `remove-icon` slot, and no longer lets Vue's TransitionGroup move its tiles (same cause as rc.13's cards). The resize corner is `MResizeHandle` (it follows the tile's rounding, `--mhm-edit-radius`), and an entry of the tray can be dragged into the grid to the cell wanted (`MGridView` `drop` prop and `ghost` slot). Without `editing`, `MHome` is unchanged. See [docs/home.md](docs/home.md).

## 0.6.0-rc.13 (2026-12-23)

- MHomeOverview: a page card being dragged follows the pointer again. Vue's TransitionGroup ran its own move animation on the cards, which are placed by their own `transform`: it emptied that `transform`, so the dragged card fell to the top left corner of the sheet. The group now has a `move-class` with no transform transition, so Vue leaves the cards alone; they still glide by their own transition.

## 0.6.0-rc.12 (2026-12-23)

Sticky notes, over `createNotes` of `gesture-os/handoff` (gesture-os 0.9.0-rc.12 or later). Everything else of rc.11 below is unchanged.

- New entry `mastok/notes`: `MNotes` (the layer: floating notes and the pinned ones of the page), `MNote`, `MNoteButton`, `useNotes`, `notesLocalStore` (each tab keeps its notes, those of closed tabs are adopted), `notePreview` (the small picture a neighbour sees), texts in French and English. See [docs/notes.md](docs/notes.md).
- A note is written or drawn on, pinned to a page, sent to another screen (from its menu, or by dragging it to an edge) and answered.
- `MHandoffBar`: new props `notes` and `noteTexts`, event `note`: a "New note" button beside the handle. Without `notes` nothing changes.
- The arrival animation of `MHandoff` (`useHandoffArrival`) leaves received items of kind `note` alone.
- `MHandoffEdges`: the incoming card of a note says so (new texts `incomingNoteMove`, `incomingNoteCopy`).

## 0.6.0-rc.11 (2026-12-23)

A tile of the home turns over to show its back, with gesture-os 0.9.0-rc.11. Everything else of rc.10 below is unchanged.

- MHome: an opened tile (`home.openTile`, new in gesture-os 0.9.0-rc.11) is drawn as a card that leaves its tile, turns half a turn and grows in the middle of the home while the rest darkens; closing plays it back. New slots `back` (`{ tile, page, active, landscape, close }`) and `front`, new prop `tileName`, new exposed `openTileAt(x, y)`, new texts `flip` and `flipClose`, variables `--mhm-flip-*`. The home decides when the card closes; opening the overview closes it. Reduced motion: a fade. Without a `back` slot nothing changes, and with an older gesture-os nothing ever opens (the peer range is unchanged).
- Playground: the tiles of `?home=1` have a *Détails* button that opens them. Dev dependency `gesture-os` 0.9.0-rc.11 exact.

## 0.6.0-rc.10 (2026-12-23)

- Hover and press styles work with a gesture cursor: every `:hover` and `:active` rule now has a `[data-gos-air]` twin (`[data-gos-air="down"]` for `:active`). An air pointer sends events but cannot turn these CSS states on, so it writes the attribute. A test (`tests/air-twins.test.ts`) refuses a new rule without its twin.
- MLayoutSheet, MSpaceDrawer: a refused `setPointerCapture` no longer stops the drag. A synthetic pointer cannot be captured.
- MHandsAim: it reads an air pointer by itself (over, name of the control, held press, `hit` or `miss` ring). New prop `name`; new export `aimName` from `mastok/hands`. A prop that is given still wins.
- Playground: `?air=mouse` and `?air=hands` put an air pointer on any demo page, and `drive-air.cjs` checks it.
- To be useful, these need a gesture-os with `createAirPointer` (0.9.0-rc.10 or later). Without it nothing changes; the range of the peer dependency is unchanged.

- MHome: the page bar keeps its place whatever the order of the style sheets in the bundle. It could fall under the home when `MPagesNav`'s own rule came last (as in the built documentation site); the page track was exposed to the same order.

## 0.6.0-rc.9 (2026-12-22)

The resize grip follows the corner of its window. Everything else of rc.8 below is unchanged.

- MFloat, MResizeHandle: the arc of the grip follows `--mf-radius`, live, instead of a radius fixed by the window's size. A theme that changes the corners of the windows no longer leaves the grip behind.
- MResizeHandle: `radius` has no default any more. Left out, the arc reads the inherited `--mf-radius` (20px without one, as before); a value in px wins.

## 0.6.0-rc.8 (2026-12-22)

The card of a window sent to another screen shows its picture, with gesture-os 0.9.0-rc.8. Everything else of rc.7 below is unchanged.

- Space: the card under the pointer of a window dragged to another screen follows the space's `thumbnail` event: a fresh picture of the window that arrives during the drag (or one that is removed) replaces what the card shows, with a short cross-fade (none with `prefers-reduced-motion`) and no change of size. gesture-os asks for that picture from 0.9.0-rc.8 on; with 0.9.0-rc.7 nothing breaks, there is simply no event during the drag. Dev dependency `gesture-os` 0.9.0-rc.8 exact; the peer range stays `>=0.9.0-rc.7 <1`.
- Playground: the applications of `?space=1&send=1` have a `thumbnail()`; its gesture-os pin is now 0.9.0-rc.8.

## 0.6.0-rc.7 (2026-12-22)

No change in the components since rc.6: the first version under the MIT licence.

- Licence: MIT (`LICENSE`), and the notices of the Lucide icons in `THIRD_PARTY_LICENSES.md`.
- Docs: the README is now a short tour, in English and French; the technical reference moved to `docs/`, and the notes for contributors to `CONTRIBUTING.md`.
- Docs: `site/`, a page per component with live demos, their code, and the props, events and slots read from the sources. Published on GitHub Pages.
- Docs: known bugs are listed in `TODO.md`.
- Playground: installs again from a fresh clone.

## 0.6.0-rc.6 (2026-12-22)

Sending a window of the free page to the screen next to this one. Needs gesture-os 0.9.0-rc.7 (peer `>=0.9.0-rc.7 <1`, dev dependency `0.9.0-rc.7` exact). Everything else of rc.5 below is unchanged.

- Space: `useSpaceSend(space, handoff, spatial, options?)` (`mastok/space`) wires `spaceWindowView`, `handoff.register` and `connectSpaceHandoff` and undoes them with the scope; returns `view`, `targets`, `sendTo(id, target, { mode? })` and `sending`. A window that arrives is placed by the edge it came through (`options.at` replaces that).
- Space: `MSpacePage` takes two optional props, `handoff` and `spatial` (without them nothing changes): the edges and the card of `mastok/handoff` over the stage (the card shows the window's thumbnail, else its icon and name), a "Send to…" button in each window's bar with the list of screens, a notice when the other screen refuses, `data-msp-sending` on the node while it leaves, and `{ send, targets }` in the `actions` slot. A window held by another screen does not offer it.
- Space: new texts `send`, `sendTo`, `sendFailed` (fr / en).
- Playground: `?space=1&send=1&side=left|right`, two tabs that send their windows to each other (open both). Its gesture-os pin is now 0.9.0-rc.7.

## 0.6.0-rc.5 (2026-12-20)

Drag and drop: the new sub-entry `mastok/drag`. Needs gesture-os 0.9.0-rc.6 (`gesture-os/drag`). Everything else of rc.4 below is unchanged.

- Drag: new sub-entry `mastok/drag`, the Vue layer of `gesture-os/drag`. `MDrag` (provider: `createDrag` on its root, optional shared `Gestures`, `accept` / `holdMs` / `openDelayMs` / `ghost` / `ghostScale` / `scroll` / `disabled` props, emits `start` `over` `open` `drop` `cancel` with an `MDragEvent` that carries the payloads, `useDrag()` for the reactive state and `canDrop`), the directives `v-drag-source` / `v-drop-target` (the payload is an object kept in a `WeakMap`: `dragPayload`, `setDragPayload`), default styles for the states (source faded, target outlined and tinted, refusals greyed, grabbing cursor; nothing animated with `prefers-reduced-motion`).
- Drag: `MFlipGroup`, a `TransitionGroup` wrapper whose items fold or unfold their room while they fade (`mode="list"`) or leave the flow and fade (`mode="grid"`), the others gliding by FLIP; 300 ms on `--mfg-ease` / `--ease-in-out`, nothing moves under reduced motion.
- Drag: `MMoveSheet`, the "Move to…" alternative to dragging: destinations as a flattened tree, refusals by the same `accept`, arrows / Enter / Escape, a polite live region for the result; texts `fr` / `en` (`provideMDragTexts`).
- Playground: `?drag=1`, a library of nested folders and cards (drop, hold to open, "Déplacer…").

## 0.6.0-rc.4 (2026-12-19)

Needs gesture-os 0.9.0-rc.5 (peer `>=0.9.0-rc.5 <1`, dev dependency `0.9.0-rc.5` exact) for `space.hold` and `connectSpaceLive`. Everything else of rc.3 below is unchanged.

- Space: fix for `frame=false`. `.msp-win` had no border, shadow, ground or filter at rest, but the rules of the states (front, grab, magnet, target, attach, maximised) were more specific and brought a square border and shadow back behind the host's own drawing. The bare selector (`.msp.msp--bare .msp-node .msp-win`) is now the most specific of the file: in no state does a bare window carry a visible border, a shadow, a ground or a filter.
- Space: `MSpacePage` draws a window that another screen is holding (`data-gos-held="<by>"`, written by the stage). New prop `holder?: (by: string) => { name?: string; color?: string } | null | undefined` says who holds it (without it, or when it gives nothing: `--primary` and no name). The held node gets the CSS variables `--msp-held-color` and `--msp-held-ink` (black or white, whichever reads on the colour, `readableInk` of `mastok/presence`), `data-msp-held` (the name, or empty) and `aria-busy="true"`. With a frame: a 2 px ring in the holder's colour in place of the front window's, a name label (a pill over the top left corner, over the edge, no click, 150 ms fade, none with reduced motion), a bar without the grab cursor and dimmed, inert buttons (close, maximise). Without a frame: no ring, no bar; the host draws its own with the variables and the attribute, the label is the same. The window is in front while held, and its position follows the other screen with no transition.
- Space: new slot `held` (`{ id, by, name, color }`) replaces the label. New text `heldBy` (`Held by {name}` / `Tenue par {name}`), the label's `aria-label`.
- Space: `useSpaceLive(space, canvas, presence, { name? })` (`mastok/space`): calls `connectSpaceLive(space, canvas, { me: presence.self.id })`, undoes it with the scope and when the space, the canvas or the participant's id changes, and returns `{ holder }`, the function to give to `holder`. It reads the participants reactively (`usePresence`): a participant that arrives, leaves, renames itself or changes colour changes the label. Types `UseSpaceLive`, `UseSpaceLiveOptions`.
- Playground: `?space=1&live=1` shares the page between the tabs of a browser, as the `space-live` example of gesture-os does (`broadcastTransport`, `createPresence`, `createPlaces`, `createShared`, `useSpaceLive`); `&name=A` names the tab, `&bare=1` (or the *Sans cadre* button) draws it with `frame=false`. Escape cancels the grab in progress.

## 0.6.0-rc.3 (2026-12-18)

Needs gesture-os 0.9.0-rc.4 (peer `>=0.9.0-rc.4 <1`, dev dependency `0.9.0-rc.4` exact) for the notes, swatch rows and accordions of the context menus (`MenuEntry` `note`, `ItemView.swatches`, `input: 'swatches'`, `MenuView.focusSwatch`, `mode: 'inline'` submenus). Everything else of rc.2 below is unchanged.

- Layout: `MContextMenu` draws `note` entries: a muted 13 px explanatory text in normal weight (a header stays small, bold and muted), `role="note"`, wrapping within the menu's width, with an optional muted icon in the icon column; never focused, hovered or clicked.
- Layout: `MContextMenu` draws swatch rows (`input: 'swatches'`): the label, then round 18 px buttons that wrap (`aria-label` = label or colour, `aria-pressed` for the current colour, which has a 2 px ring in `--foreground`); the colour under `view.focusSwatch` has a focus ring. A click on a colour calls `layout.menu.activate(id, { value })`; a click on the row itself does nothing. Left / Right / Enter go to `layout.menu.key` as for any row (the colour-input Enter handling only applies to `input: 'color'`).
- Layout: `MContextMenu` draws accordions (`mode: 'inline'` submenus): a chevron-down that turns 180° when open and, under the row, its entries (separators, headers, notes, swatch rows, nested accordions included) in the same panel, indented by 12 px with a left border. A click calls `layout.menu.openSubmenu(id)` (toggle); a hover opens only side submenus. Side submenus are unchanged. The list of entries is now an internal `MContextMenuList` component, used recursively.
- Playground: a `bench` target on the `#layout` page (right click on the grey rectangle) with a note, a "Couleur de la plaque" swatch row, an "Ajouter une plaque" accordion, a separator and a danger "Supprimer".

## 0.6.0-rc.2 (2026-12-18)

Needs gesture-os 0.9.0-rc.3 (peer `>=0.9.0-rc.3 <1`, dev dependency `0.9.0-rc.3` exact) for the context menus v1.1 (`MenuView.swatch`, `MenuEntry` header, `ItemView.swatch` / `input`, `layout.menu.activate(id, { value })`, `keepOpen`). Everything else of rc.1 below is unchanged.

- Layout: `MContextMenu` draws the v1.1 menus. The title has a 12 px round swatch before it when the view has a `swatch`. A `header` entry is a small muted line (`role="presentation"`), with no hover, no focus and no click. An entry's `swatch` replaces its icon with a round dot (a check mark drawn over it while active). `color: 'danger'` paints the label and the icon with `--destructive`; any other colour name tints the icon only (the same names as `MLayoutItem`). `input: 'color'` entries show a dot on the right holding an invisible native `<input type="color">`: a click or Enter / Space on the row opens it, its `change` calls `layout.menu.activate(id, { value })`, and a press outside or a window blur does not close the menu while the picker is open. A row no longer assumes the menu closes (`keepOpen`: the command runs and the menu stays, redrawn from the view).
- Playground: the `piece` menu of the `#layout` page follows the plan's example (titled with the piece's name and colour, a "Fils" header, an inline `wires` provider with swatches, a danger `confirm` entry, `keepOpen` undo, a "Couleur…" colour input).

## 0.6.0-rc.1 (2026-12-18)

Needs gesture-os 0.9.0-rc.1 (peer `>=0.9.0-rc.1 <1`, dev dependency `0.9.0-rc.1` exact) for `MContextMenu` (the context menus of `gesture-os/layout`: `layout.menu`, `MenuView`, `useLayoutMenu`). Everything else of rc.0 below is unchanged.

- Layout: `MContextMenu` (`mastok/layout`), the renderer of `layout.menu.view()`: dark (or light) glass panel teleported to the body at the point the menu was asked, flipped left / up and clamped inside the viewport; optional title, rows of 44 px (icon column kept empty when an entry has no icon, label, shortcut `keyLabel`), thin separators, a check mark for an active toggle, an armed `confirm` entry in the danger colour, disabled rows dimmed, submenus (chevron, opened by hover after 140 ms or a tap, to the right or flipped to the left). Closes on a press outside, Escape (a level, then the menu), blur, resize and scroll; the keys go to `layout.menu.key()` while it is open; `role="menu"`, `menuitem` / `menuitemcheckbox`, `aria-disabled`, `aria-checked`, `aria-haspopup` / `aria-expanded`, `aria-activedescendant`. Props `layout` (default: the provided one), `icons`, `texts`; events `open`, `close`; CSS variables `--mcm-z`, `--mcm-row-h`, `--mcm-min-width`, `--mcm-max-width`, `--mcm-opacity`, `--mcm-filter`, `--mcm-shadow`. New text `contextMenu`.
- Playground: the `#layout` page has a context menu (right click on the background: `menu-vue.json`; on the blue piece: a menu with a "Couleur" submenu); `playground/shoot-menu.cjs` takes its screenshots.

## 0.6.0-rc.0 (2026-12-18)

Needs gesture-os 0.9.0-rc.0 (peer `>=0.9.0-rc.0 <1`, dev dependency `0.9.0-rc.0` exact, the `next` tag), whose `gesture-os/space` has `createSpaceStage`, `space.can`, `insets`, a `setActive` that emits `budget`, and the detachable zones and panels (`ctx.place`, `space.grabZone`, `useLayoutPlace`, `createPanels({ place })`). gesture-os 0.8.0 and 0.8.1 do **not** have `gesture-os/space`, and the 0.8.0-rc prereleases have it without the detachable zones.

- Layout: a zone with a `place` key can leave its window (`MLayoutPlace`, `MLayoutGrip`): a handle in the dock, strip, rail and launcher calls the application's `place.grab`, and the zone is teleported (moved, not recreated) into the element the page gives it; with no `place` nothing changes. New texts `detach`, `detachLabel`, icon `grip-vertical`. Not done: the keyboard cannot take a zone out.
- Space: `MSpacePage` draws the frame of a zone taken out of its window (languette, body, round "put back" button, magnet / attach rings, text `zoneHome`). **Changed meaning of the `zone` slot** (it was never published with the old one): it now replaces the languette's content and receives `{ zone, placed, home, canHome }`.
- Space: the languette of a zone taken out of its window carries `data-gos-handle` and, in a row, takes the whole height of the zone.
- Float: `MFloat` prop `place` (`'page' | 'view'`): a window pulled by its bar past the edge of its host (an application's window of a free page) leaves it and is drawn on the page. The root is teleported (moved, not recreated) into `usePanel`'s `outEl`; out, it is `position: relative` with no host-tied maximum size, no position transition, no edge cue and no pin button. With no `place` the DOM and the behaviour are unchanged. Needs the controller to have a place (`providePanels({ place: ctx.place })`). Not done: the `panels` zone of `MLayout` does not leave its window.
- Space: the frame of a zone whose body brings its own handle (`data-gos-handle`, an `MFloat` out of its window) draws no languette, is a row and puts the put-back button at the top right; a frame with an empty body is not seen and takes no click.
- Space (`mastok/space`): `MSpacePage`, a free page of application windows drawn over gesture-os's `createSpaceStage` (window frame with bar, maximise and close, "Paused" chip, magnet liseré, ghost on close, grip; the `windows`, `layout` and `add` controls; the slots `bar`, `title`, `actions`, `paused`, `window`, `control`, `zone`), `MSpaceDrawer` (the phone's drawer of windows), `provideSpace` / `useSpace` and the texts (`provideMSpaceTexts`, French and English). Needs gesture-os 0.8.0 (`gesture-os/space`), with `space.setInsets` and a `setActive` that emits `budget`.
- Space: `MSpacePage` prop `insets` (reserved margins given to `space.setInsets`); while the drawer is there the measured height of its handle's row (safe area included) is added to the bottom margin (`MSpaceDrawer` emits `handle`), and the margins come back when it goes or at unmount; no call at all without `insets` and without a drawer. A new view size or new margins no longer make the windows glide (`data-msp-still` on the root for two animation frames); the buttons of a window's bar are 44 px (48 coarse) high to the pointer whatever the bar's height.
- Icons: six more Lucide shapes in `mastok`'s own set (`maximize-2`, `minimize-2`, `layers`, `plus`, `app-window`, `move-diagonal-2`); nothing changes for existing components.
- Home: the overview of the pages, `MHomeOverview` (`mastok/home`), opened by `MHome`'s `v-model:overview` (`overviewButton` adds the button to the bar of dots, `overviewEditable`, `openOverview()` / `closeOverview()`). A card per page, drawn like the page; choosing one goes to it; reorder the cards, rename, show or hide, add and delete pages, and drag a tile from a card to another, all as proposals (`home.propose`) of the pure operations of `gesture-os/home`. The applications are frozen while it is open, except the current page and the card aimed at. Texts in French and English (`MHomeTexts`, `provideMHomeTexts`). A grip (`grip-vertical`, text `reorder`) in each card's row of the name puts the card in order at once, by finger or mouse, even when tiles cover the card. On a narrow card (under 240 px, two to a row on a phone) the name has its own line over the whole card and the grip, the switch and the cross sit on a second line (`overviewLayout` `stackedBar`, `stacked`). Without `overview`, `MHome` is unchanged.

## 0.5.0 (2026-12-17)

The application layer drawn: pages, applications and a home screen, presence by places, and a language for every text. Everything of 0.5.0-rc.1 to rc.6 below, unchanged. Needs gesture-os 0.7.0.

- Pages (`mastok/pages`): `MPages` (the track) and `MPagesNav` (the bar of dots, with an `after` slot and who is on which page) (rc.1, rc.4, rc.5).
- Apps (`mastok/apps`): `MAppStage` (with a zoom from the icon), `MAppSwitcher` (in wall units, wrapping), `MAppIcon`, `vueApp` (rc.2, rc.3, rc.5).
- Home (`mastok/home`): `MHome` and `MGridView` (rc.3, rc.5).
- Presence: cursors per page, application and canvas, dimmed cursors and pings, canvas sub-spaces (rc.4, rc.5).
- Hands: `MHandsHud`'s `holdsOff` takes a list of gestures (rc.5).
- Language: `createMastok({ locale })`, `provideMastokLocale`, English and French tables; with no choice, the browser's language (rc.6).

## 0.5.0-rc.6 (2026-12-17)

Gesture-os is unchanged. Additive: the default language of the texts is now the browser's (see below).

- Language of the library: `createMastok({ locale })` (a Vue plugin: `app.use(createMastok({ locale: 'en' }))`), `provideMastokLocale(locale)` (a subtree), `useMastokLocale()` (a `ComputedRef<MastokLocale>`), `resolveLocale`, types `MastokLocale` (`'fr' | 'en'`), `MastokLocaleChoice` (adds `'auto'`) and `MastokOptions`, exported by the main entry and by every sub-entry. `locale` may be a value, a ref or a getter: changing it changes every text live, without remounting. `'auto'` (the default) reads `navigator.languages[0]` (else `navigator.language`): `fr…` gives French, anything else English; without a `navigator` it is English.
- English tables for every family of texts, with `MFLOAT_TEXTS_EN` / `MFLOAT_TEXTS_FR`, `MLAYOUT_…`, `MHANDS_…`, `MPRESENCE_…`, `MAPPS_…`, `MPAGES_…`, `MHANDOFF_…`, `MBRIDGE_…` and `MPLACEMENT_…`. The existing `*_DEFAULT_TEXTS` exports are still the French tables, unchanged.
- Resolution order in every `useM…Texts`: the table of the language, then the texts given to `provideM…Texts`, then the `texts` prop.
- Behaviour change: with no choice made, an app whose browser is not French now gets English texts (they were always French). Call `createMastok({ locale: 'fr' })` to keep French.
- Tests: the suite simulates a French browser (`tests/setup/browser-language.ts`); new `tests/locale.test.ts`. Playground: an FR / EN switch.

## 0.5.0-rc.5 (2026-12-17)

Gesture-os is unchanged (peer `>=0.7.0-rc.4 <1`). Everything below is additive.

- Presence: a cursor or a ping can be dimmed. `CursorMap` may return `{ x, y, dim: true }` (new type `CursorSpot`): the cursor keeps its place and `data-dim` is set on it. Arrow at about 55 % and drawn empty with a dashed outline; label (and chat bubble) at about 70 % on a pale opaque ground of the person's colour (22 % of it over `--card`), `--foreground` text, dashed border in the colour; a ping gets a dashed ring and a faded dot and label. A 150 ms transition, none under reduced motion; tokens only, so it reads in both themes. The existing transitions (the arrow's press, the label's entry) are untouched; the label's padding gives 1 px to its new border so its size does not change.
- Presence: sub-spaces of a canvas. `spaceMatches(filter, space)` and `isSubSpace(parent, space)` (exported, pure): a surface whose space is `canvas:a` shows what lives in `canvas:a` and in `canvas:a/…` (a room aimed at in a 3D view), not `canvas:ab`. `MPresenceCursors`, `MPresencePings` (and so `MPresence`, `MPages`, `MAppStage`) filter with it; `MPresenceAvatars` with a `canvas` also lists whoever's cursor is in a sub-space of `canvas.space`, besides `canvas.here()` (read from the participant's cursor, so it follows the participants event).
- Apps: `MAppStage` zooms an application from its icon. When a run becomes `active` and its `MAppIcon` (`[data-ma-icon="<id>"]`, its tile) is visible, the scene grows from the tile's rectangle to the stage in 450 ms, and shrinks back to it in 380 ms when the run leaves the front (`paused`). One curve (`--ease-in-out`) both ways; the icon is read again at every frame; the stage is measured by its layout box (`offsetWidth` and friends, never the host's `getBoundingClientRect`); only `transform`, `clip-path` and `opacity` change (the application is not mounted again nor resized); a uniform scale and a clip, so the content is never stretched. No visible icon: the plain fade. Reduced motion: the 200 ms fade. An opening while the same run shrinks continues from where it was; another run's zoom is never cut. Props `zoom` (default true) and `zoomOrigin` (an element, a viewport rectangle, or a function of the run). `data-ma-zoom="open|close"` on the host while it plays. New file `src/apps/zoom.ts` (`zoomPose`, `startZoom`, `findIcon`, `parseEase`…, not exported by the entry).
- Controls placed by the app: `MPagesNav` gets the slot `after` (after its buttons, inside its glass) and has never had a place of its own; `MHome` gets the slot `nav` (`{ pages }`) and the variables `--mhm-nav-left`, `--mhm-nav-top`, `--mhm-nav-bottom`, `--mhm-nav-shift`, `--mhm-nav-room` for its default bar (bottom centre, unchanged by default); `MAppSwitcher` takes every length from `--ma-u` (1px by default; targets stay at 44 px at least; `--ma-card-w`, `--ma-gap`, `--ma-card-radius` still work) and its prop `wrap` (`scroll`, the default, or `wrap`) says what happens when the cards do not fit.
- Hands: `MHandsHud`'s `holdsOff` takes a list of gestures as well as a boolean (`'fist'`, `'pinch'`, `'press'`, `'thumbsUp'`, `'victory'`, `'palm'`; type `HoldsOffGesture`). `true` keeps its meaning (fist drag and every ring, the pinch drag stays); `'palm'` is accepted and hides nothing, the HUD has no palm hold.

## 0.5.0-rc.4 (2026-12-16)

Needs gesture-os 0.7.0-rc.4 (peer `>=0.7.0-rc.4 <1`, dev dependency `0.7.0-rc.4` exact), whose `gesture-os/presence` has `createPlaces` (`Places`, `PlaceCanvas`, `Place`). Mastok reads it through structural types and imports nothing from it.

- Pages and apps: other people's cursors, per page and per application. `MPages` and `MAppStage` get the props `presence`, `places`, `cursors` (default true when `presence` is given), `hideAfter`, `chat`, `pings`, the event `ping-pick` and the slot `cursors`. Every mounted page draws, in its own box, an `MPresenceCursors` for its space (`places.space({ page, app: null, canvases: [] })`, else `page:<id>`); every application in front draws one for `app:<id>` in a layer that is a sibling of its host (a `mount`ed application may clear its host). My pointer is published from the current page, or from the application in front, only (`usePresencePointer`, same `space`), and taken back with `presence.cursor(null)` when the page or the application changes; the page below an application in front stops publishing. Without `presence` nothing changes (the rendered DOM is the old one, a test compares it).
- Pages: `MPagesNav` gets `places` (and `presence`, to list the people wherever they are): under each page's icon, a dot in the colour of each other person on that page, three at most then "+N", never mine, fading in and out without moving the buttons (a plain fade under reduced motion), and the button's `aria-label` completed ("Aller à {name}, {n} personnes"). New texts `goPeople` and `goPerson`.
- Presence: `MPresence` and `MPresenceAvatars` get `canvas` (a `PlaceCanvasLike`, `places.canvas(id)`): `MPresence` takes `canvas.space` as the space of its cursors, pings and chat (the `space` prop wins), `MPresenceAvatars` lists only the people who show the canvas (`canvas.here()`, kept up to date by `on('here')`). Without it nothing changes. New types `PlacesLike`, `PlaceCanvasLike` and `PlaceLike` (compared by hand with gesture-os's `Places`, `PlaceCanvas` and `Place`, see *Type checking*).
- Playground: `?places=1` (three presences on an in-memory hub: you, Ada and Bob; buttons that move them between pages and open an application over them; the cursors of the page or the application you show and the dots of the bar). `playground/package.json` names gesture-os 0.7.0-rc.4 and the tarball of this version.

## 0.5.0-rc.3 (2026-12-16)

Needs gesture-os 0.7.0-rc.3 (peer `>=0.7.0-rc.3 <1`, dev dependency `0.7.0-rc.3` exact), whose `gesture-os/home` has `createHome` (with `home.limits` and the `embeds` event, which `MHome` reads), `sanitizeHome`, `tilesInView` and the document operations, and `gesture-os/home/vue` has `provideHome`, `useHome` and `homeKey`.

- Home: the new entry `mastok/home` draws `gesture-os/home`. `MGridView` is a read-only grid that fills its parent: each tile is placed by CSS alone (`--c`, `--r`, `--w`, `--h`, no measure in JavaScript), is its own container (`container-type: size`), and is keyed by `tile.id` so a tile that moves keeps its DOM node. It also keeps its place among its siblings whatever the order of the list becomes (a new tile goes last): a browser cuts the transition of a node moved in the DOM, so a tile whose rank changed would jump instead of gliding. Props `tiles`, `limits`, `gap` (any CSS length), `tileAttrs` (attributes and `class` of each tile), `ms` (sets `--mhm-ms` on the grid; not given, the variable is read from the ancestors, 300 ms without one); slot `tile` `{ tile }`. A `TransitionGroup`: a moved tile glides, one that arrives or leaves fades; the tiles settle with no glide when the grid changes size; reduced motion: nothing moves.
- Home: `MHome` is the home screen: `MPages` over `home.pages` and, with `nav`, `MPagesNav`. A page `grid` is its backdrop then an `MGridView` over `home.tiles(page.id)`; a tile `app` is an `MAppIcon` that calls `home.activate`, a tile `widget` the slot `widget` `{ tile, page, active, cols, rows }`, the slot `tile` replaces a whole tile, `tileAttrs(tile, page)` puts attributes on one, and the slot `empty` `{ page, active }` is drawn over the area of a page that shows no tile (it fades in and out). A page `app` and a backdrop are hosts for the embeds of the home (`home.embedOf`), drawn as `MAppStage` draws a run (a `mount` gets the host through `embed.attach`; otherwise the `component` of a `vueApp` with `{ active, backdrop }`, else the slots `page` / `backdrop`); the backdrop sits behind the tiles at 45 % with no pointer. Without `apps`, or without an embed, the slots are drawn as they are; a page of another kind is the slot `page` and nothing else. The grid is the home's own (`home.limits`: its rules, in the orientation shown), and the embeds are read again at the home's `embeds` event, so a registry plugged in later (`home.setApps`) is followed. `MHome` tells the home its orientation from its own size and sets the unit `--mhm-u` from `apps.profile.unit`. An icon takes its size from its tile (container units, at most 12 units), its name under it while the tile is at least 66 px high. Props `home`, `apps`, `icons`, `gap`, `nav`, `tileAttrs`, `texts`, and `pager`, `keepMounted`, `axis`, `ms` passed on to its `MPages`; exposes `{ el, home, cancelDrag }`. Variables `--mhm-*`, classes `mhm-*`. No key handler.
- Apps: `MAppIcon`'s `size` is optional. Without it the tile's side is the CSS variable `--ma-icon-size` (any length, 56 px by default) instead of an inline 56 px, so a stylesheet can size it; the picture is half the tile in CSS. Nothing changes for an icon given a `size`, nor for one given none.
- Playground: `?home=1` (two pages of tiles, an application page, a backdrop, a portrait / landscape button, a button that changes the document). `playground/package.json` names gesture-os 0.7.0-rc.3 and the tarball of this version.

## 0.5.0-rc.2 (2026-12-16)

Needs gesture-os 0.7.0-rc.2 (peer `>=0.7.0-rc.2 <1`, dev dependency `0.7.0-rc.2` exact), whose `gesture-os/apps` has `createApps`, `createAppStage`, `appCommands`, `appView` and the screen profiles, and `gesture-os/apps/vue` has `provideApps`, `useApps`, `provideAppRun` and `useAppRun`.

- Apps: the new entry `mastok/apps` draws `gesture-os/apps`. `MAppStage` is the scene: one host `div` per run of its `role` (`front` by default, or the embeds of that role) that is not `suspended`, stacked and filling the stage, in the order the stage first saw them (a switch never moves an element in the DOM). A definition with a `mount` gets its host through `apps.attach(run, el)` (and `attach(run, null)` when it goes); one without is drawn by the renderer: the host provides the run (`provideAppRun`, and the controller when `apps` is a prop) and renders the `app` slot `{ run, app, active }`, else the `component` of a `vueApp` with `active` and its `props(run)`, and binds a placeholder instance so a component that never calls `useAppRun` still leaves `starting`. A run that is not `active` is `inert`, fades out with a slight step back (`ms`, default 300, `--ma-ms`, `--ma-ease`) then goes `visibility: hidden`; a new host fades in. The stage observes its size and calls `apps.resize()`. Reduced motion: a plain fade.
- Apps: `MAppSwitcher` is the switcher: a layer over the scene shown while `apps.switcher` is true, a veil then a row of cards, the most recent run first. A card shows `run.thumbnail`, else the application's picture on its colour, and its name; a click opens it (`apps.open`, then `apps.setSwitcher(false)`), its close button calls `apps.close` (none for the kiosk base, nor with `closable: false`), a click on the veil closes the layer. The layer fades, the cards come and go in a `TransitionGroup` (the others slide), an empty switcher says so (`Aucune application ouverte`). Slot `card` `{ run, app }`, `role="dialog"`, native buttons only, no key handler.
- Apps: `MAppIcon` is an application's icon: a native button with a continuous-corner tile on `app.color`, the Lucide icon of `app.icon` (through `provideMLayoutIcons` or `icons`) or the initials of its name, the name under it (`label`), `size` (default 56), `open` event, slot `icon`, 44 px at least.
- Apps: `vueApp(def)` and the type `VueAppDefinition` (an `AppDefinition` with `component` and `props(run)`). French texts (`provideMAppsTexts`, `MAPPS_DEFAULT_TEXTS`: `label`, `open`, `close`, `empty`, `dismiss`). Variables `--ma-*`, classes `ma-*`.
- Playground: `?apps=1` (three applications, one drawn by its own `mount` on a canvas and two in Vue, a row of icons, a home button, a switcher button). `playground/package.json` names gesture-os 0.7.0-rc.2 and the tarball of this version.

## 0.5.0-rc.1 (2026-12-16)

Needs gesture-os 0.7.0-rc.1 (peer `>=0.7.0-rc.1 <1`, dev dependency `0.7.0-rc.1` exact), whose `gesture-os/pages` has `createPages`, `attachPager` and `gesture-os/pages/vue`.

- Pages: the new entry `mastok/pages` draws `gesture-os/pages`. `MPages` is the track: the pages side by side (`axis` `x` or `y`) on a track that glides by `transform` (`ms`, default 450, `--mpg-ms` and `--mpg-ease`), one default slot call per page (`{ page, index, active }`), `pager` wiring `attachPager` (true, false or its options), `keepMounted: false` to mount only the current page and its neighbours, the track following `pages.drag.offset` with no transition while a drag is on, pages off screen `inert` and `visibility: hidden` after the glide, exposes `{ el, pages, cancelDrag }` (`cancelDrag()` gives up a pointer drag that is pending or on). A list that changes settles the track with no glide: a page that comes or goes before the current one moves nothing, and if the page shown goes, the page that takes its place fades in where it was. Reduced motion: the track stays and the pages cross-fade.
- Pages: `MPagesNav` is the bar of dots: a native button per page shown (the Lucide icon of `page.icon` through `provideMLayoutIcons` or `icons`, else the initials of its name), `aria-current="page"`, `aria-label` from the text `go`, a click calls `pages.go(id)` then `pages.touch()`, slot `icon` `{ page, active }`, a bar that glides under the current button and is simply put in place the first time and when the list changes size. Variables `--mpg-target` (44 px), `--mpg-gap`, `--mpg-pad`, `--mpg-bar`. Both take `pages` or the controller `providePages` gave. French texts (`provideMPagesTexts`, `MPAGES_DEFAULT_TEXTS`: "Pages", "Aller à {name}"). No key handler.
- Playground: `?pages=1` (five coloured pages, the bar, a button that removes and restores a page, one that simulates a drag, one that mounts only the neighbours). `playground/sync.sh` and `playground/package.json` now name the tarball of the current version (they still said 0.3.5).

## 0.4.6 (2026-12-16)

Needs gesture-os 0.6.5 (peer `>=0.6.5 <1`): its panels resize a collapsed panel (width only).

- MFloat: the resize grip stays while the window is collapsed. It changes the width only (`axis` `x`) and moves to the title bar's right edge as a short vertical bar, the arc and the bar cross-fading; the title bar reserves its width (`m-float--grip-edge`, padding glides) so it never covers lock / collapse / close. It fades in and out when it comes or goes (pin). Reduced motion: no movement.
- MResizeHandle: new prop `edge` (vertical bar on the right edge, `--mf-edge-w` / `--mf-edge-h`).

## 0.4.5 (2026-12-16)

Needs gesture-os 0.6.3, unchanged (peer `>=0.6.3 <1`).

- MLayout (rail): the glass shadow of the column's tiles is no longer cut. Each slot of the rail clipped its tile 16 px above and below to let it open and close, and the glass shadow (`0 12px 32px`) reaches further, so hard horizontal bands showed beside the column. A slot now clips only while it opens or closes (`ml-slot-enter-active`, `ml-slot-leave-active`), and nothing at rest.

## 0.4.4 (2026-12-16)

Needs gesture-os 0.6.3, unchanged (peer `>=0.6.3 <1`).

- Presence (pings): ⌘ + click pings too (Ctrl + click off Apple devices, where Ctrl + click is the context menu). New prop `modClick` on `MPresencePings` and `pingModClick` on `MPresence`, both on by default: a ⌘ + click with no other modifier, that starts with the pointer over the view (inside its parent element, `presence.self.cursor` not null), not on a mark, a chip, a control or an editable target, and ends within 6 px and 300 ms, pings. The press is left to the app (a ⌘ + drag or a long ⌘ press stays the app's); the `pointerup` and `click` that end a ⌘ + click that pinged come with `defaultPrevented`, so an app that selects on them can do nothing. Set it to `false` where the app needs ⌘ + click itself.

## 0.4.3 (2026-12-16)

Needs gesture-os 0.6.3 (peer `>=0.6.3 <1`), whose `gesture-os/presence` has `createCursorChat` and `createPings` (read through structural types; nothing is imported).

- Presence (cursor chat): press `/` over a shared view and type a short message that appears next to your pointer on everyone's screen. New `MCursorChat` (MY input: opens at the pointer on `shortcut` (default `/`, `false` for none) only with the pointer inside, no modifier, not from an editable target; `chat.type` live, Enter `chat.send`, Escape `chat.clear`, blur sends or clears; every keydown in the input stops propagating; follows the pointer and flips near the edges; 16 px text, `maxlength` from `chat.maxLength`; methods `open(at?)` and `close()`). `MPresenceCursors` gets `chat`: a participant with a message gets a bubble in their colour (name, text on up to 4 lines, a blinking caret while typing) in place of the label, kept in its own ref so a text never re-renders the list. `MPresence` gets `chat`, `chatShortcut`, `chatDisabled` and `openChat(at?)`. New types `CursorChatLike` and `ChatMessageLike`, texts `chatLabel` and `chatPlaceholder`. Playground: `?presence=1` has a fake chat.
- Presence (pings): press `!` (or middle-click) over a shared view and that point is marked for a few seconds on everyone's screen. New `MPresencePings` (overlay like the cursors, same `map` / `space` projection and `refresh()`): a mark per ping, a dot in the author's colour with pulsing rings, the author's label, fading over its last 600 ms, a 44 px hit area; clicking it emits `pick` (the app centres its view, Mastok does no camera work). A ping off screen or behind the camera is a clickable chip in a tray at the bottom (`placement` `'top'` for the top), the 3 newest. Triggers: `shortcut` (default `!`, `false` for none; pointer over the view, no Ctrl / Meta / Alt, not repeated, not from an editable target) and `middleClick` (a click within 6 px, a longer drag stays the app's); `disabled`; method `ping(at?)`. `MPresence` gets `pings`, `pingShortcut`, `pingMiddleClick`, `pingDisabled`, the `ping-pick` event and `ping(at?)`; its `refresh()` places the pings too. New types `PingsLike`, `PingLike` and `PingPointLike`, texts `pingLabel` and `pingOffscreen`, icon `locate-fixed`. Playground: `?presence=1` has fake pings.

## 0.4.2 (2026-12-16)

Needs gesture-os 0.6.2 (peer `>=0.6.2 <1`).

- MFloat: Escape pressed quickly twice collapses every open window, three times closes the windows the app can open again (gesture-os's Escape ladder, `escapeMs` 400). New prop `reopenable` (the window is closed by the third press), and the opener helpers under Mastok's names: the `v-float-opener="id"` directive, `useFloatOpener(elRef, id)` and `markFloatOpener(el, id)` (gesture-os's `vPanelOpener`, `usePanelOpener`, `markOpener`), type `MFloatOpenerValue`: a window whose opening button is marked is closed by the third press too. A window closed that way is hidden and emits `close`, as after its ✕. The first press stays the app's; `providePanels({ escape })` turns it off or filters it.
- MFloat: `collapsible: false` now also stops the double tap and Enter on the bar (and the double Escape); before, it only hid the collapse button.

## 0.4.1 (2026-12-16)

Needs gesture-os 0.6.1 (peer `>=0.6.1 <1`).

- MFloat: obstacles, elements no window covers (needs gesture-os 0.6.1, with `setObstacle` / `markObstacle`): the `v-float-obstacle` directive, `useFloatObstacle(elRef, options)` and `markFloatObstacle(el, options)` (gesture-os's `vPanelObstacle`, `usePanelObstacle`, `markObstacle`), types `MFloatObstacleOptions` / `MFloatObstacleValue`. A window is moved off an obstacle (`gap`, default 8 px), slides along it while dragged, sticks to it and lines up with it at the drop (`snap: false` to turn that off), goes behind it when a drag pushes past its pass distance (`pass`, default 48 px, `false` for a wall; dropped there it sticks to nothing), and its keys, grip and grow stop at it with the usual bump (`refused`, `reason: 'obstacle'`). Playground: the windows page has a bottom bar and a tool strip marked as obstacles.

## 0.4.0 (2026-12-16)

The handoff and presence components are meant for gesture-os 0.6.0 (`gesture-os/handoff`, `gesture-os/presence`, the layout item field `drag`); they read it through structural types and import nothing of it at run time, so the rest keeps working from 0.5.3 and the peer range stays `>=0.5.3 <1`. Tested against 0.6.0.

- Handoff (under the bar no edge is aimed at), fix: an open `MHandoffBar` docked against a screen edge covers part of it, and under the pill that edge still glowed and the neighbouring screen saw the card come, though a release there sent nothing (a chip wins, the pill off its chips gives up). The controller now knows the surfaces that take the drop themselves: `drag.registerSurface(el, on?)`, `drag.hitSurface(point)` and the reactive `drag.onSurface`; the pill of `MHandoffBar` and `MHandoffHandle` register themselves, an app's own bar can. While the pointer is over a chip, a mode chip or such a surface, `MHandoffEdges` does not aim, the feedback is muted, and `bindLayoutSpatial` (so the bar and the handle with `spatial`) gives the spatial controller the position with `aim: false` (`HandoffSpatialLike.start` / `move` take `aim?: boolean`): a controller that knows the option aims at no edge there and ends the neighbour's preview; one that does not keeps previewing, nothing else changes. A release on a surface off the chips cancels the spatial drag whatever the layout item is. Beside the bar the edge aims and sends as before.
- Handoff (a row with more screens than room): the chips' row of `MHandoffTargets` says that it scrolls and can be used without a scrollbar. It fades at each end that hides chips (`data-more`: `none` \| `start` \| `end` \| `both`), a mouse wheel turns it, and during a drag the pointer held within 36 px of a faded end turns it until the last chip shows (the chip under the pointer follows without a move). Inline (the pill of `MHandoffBar`) the chips first give up room, down to 112 px, before the row scrolls. Fix: the controller's default hit test (`hitTest`, `hitAction`) now reads only the part of a chip that shows in a scrolling row; before, a chip scrolled out of sight could be the one "under the pointer" beside the row, over a mode chip, and a release there sent to a screen nobody could see.
- Handoff (everything in one bar): the new `MHandoffBar` draws the handle, the screens and the modes in one bar docked where the app puts it (the end of a nav, a corner). Closed it is the handle alone (Lucide `grip-horizontal`, slot `icon`); open, one pill holds the target chips, a separator, the mode chips (Envoyer then Copier, `order`) and the handle, and opens from the handle towards `expand` (`'left'` | `'right'`) without pushing what is beside it. It works by clicks alone (the handle opens it and it stays open, a mode is chosen, a screen is sent to; another click on the handle, Escape or a press outside closes it: `dismiss`) and by a drag (a release on a screen sends, a hold or a release on a mode chooses it). It never gets wider than the room to the edge of the window, and the modes show their icon only under `compactBelow` px (520). `<MHandoff :band="false">` draws only the notices and provides the controller. `MHandoffHandle` and `MHandoffBar` get `spatial` and `host`: the drag from the handle then also feeds the screen edges through `bindLayoutSpatial` (one stream, one mode, a chip under the pointer wins), as a layout item does. `MHandoffTargets` and `MHandoffActions` get `inline` (a row in the parent's flow, no surface or position of their own), `MHandoffActions` also `order` and `compact`; `MHandoffTargets` now gives the focus to its first chip when it is mounted already open without a drag. New CSS variables `--mh-bar-pad`, `--mh-bar-chip-h`, `--mh-bar-border`, `--mh-handle-w`. Without `MHandoffBar` and with `band` left true nothing changes.
- Handoff (choosing between copying and sending): the new `MHandoffActions`, two floating mode chips, **Copier** and **Envoyer**, and `<MHandoff actions>`. They replace the band's Move / Copy switch and only choose the mode (`drag.setMode`, sticky): they never send, the send stays a click or a drop on a chip of the band, a screen edge or the keyboard. A radio group (`role="radiogroup"`, `<button role="radio">`, `aria-checked`, roving tabindex); the chip of `drag.mode` is filled (`data-active`), so it follows Alt during a drag; a mode no target can receive is not offered. A chip is chosen by a click, a drop at the end of a drag (the band stays open), the keyboard (arrows choose, Space / Enter, Escape) or by hovering and holding for `holdMs` (default 700; a drag from the handle or a plain mouse / pen hover; touch hover does nothing; holding the active chip does nothing; 0 or false is click only), with a ring showing the progress (`data-holding`, `--mh-hold`). New `createDwell` / `useDwell` helper. The controller gets `overAction` and `registerAction(mode, el)`, and `end` over a mode chip sets the mode and sends nothing. `MHandoffTargets` gets `modeSwitch` (true; false hides the switch). New texts `actionsLabel`, `actionCopy`, `actionMove`; CSS variables `--mh-action-w`, `--mh-action-h`, `--mh-action-radius`, `--mh-notice-lift`, `--mh-hold-w`, `--mh-hold-color` (the hold ring; the chip's text colour by default), and `--mh-edge-top` / `--mh-edge-bottom` (the distance from one edge for the band, the mode chips and the notice; each falls back to `--mh-edge`). The band, the chips and the notice are drawn above the dragged card (`--mh-z` + 2 against the card's + 1, in one stacking context), and the notice is lifted above the chips while they are shown. Haptics: `handoffFeedback` gets `armed()` (5 ms, the pointer came onto a mode chip that would change the mode) and `picked()` (12 ms, the mode changed), and `bindHandoffFeedback` an optional `drag` (`MHandoffSpatial` passes the shared controller); no vibration is attempted before the first user gesture where `navigator.userActivation` says so. Without `actions` nothing changes, and the screen edges and the keyboard throw still send at once. One mode for both ways of sending: with the band's controller, `bindLayoutSpatial` now gives the spatial controller `drag.mode` (it used Alt alone and ignored a mode chosen with the switch, so a view dropped on a screen edge was always moved), carries a mode chosen during the drag at the release, and lets a mode chip under the pointer win over the edges as a target chip does (`MHandoffEdges` does not aim, no tick, the spatial drag is cancelled at the release). The controller gets `hitAction(point)`.
- Handoff (why a send failed): `TransferEventLike.message?` (free text from the app or the library, may be technical) and the prop `explain?: (e: TransferEventLike) => string | null | undefined` of `MHandoffNotice` (forwarded by `MHandoff`): called for a failure the notice would show (source, a reason, not `cancelled`), a non-empty string is shown as is (no `{name}` filling) instead of the reason's text, else the default text; without the prop nothing changes.
- Presence (names and roles): `ParticipantLike.user?` (the account's display name vouched for by the server) and `participantLabel(p)` (`user` trimmed for `kind: 'bridge'`, else `name`), used for the initials, accessible name, menu label and overflow items of `MPresenceAvatars`, the label of `MPresenceCursors` and both texts of `MPresenceFollowBar`. `MPresenceAvatars` gets `roles?` (a list or `(participant) => list`, default the three): only those radio items, in the order of `ROLES`; fewer than two hides the role group for that participant (follow stays) and `chooseRole` refuses a role outside the list.
- Presence (3D views): a cursor may be a point in space: `CursorLike.z?` (finite number). `usePresencePointer`'s `map` may return `{ x, y, z?, space? }` (a `space` from `map` wins over the option for that event; `z` is published only when finite) and the new option `hideOnNull` (default false) sends `presence.cursor(null)` once when `map` gives null while a cursor is shown. `MPresenceCursors` gets `refresh()` (`MPresence` exposes it too): it places every shown cursor again with the current `map` at once, without gliding (`data-jump` drops the transform transition until a frame passes with no refresh); a `map` or `space` change does the same; `map` is documented to get the whole cursor and to hide on null. `PresenceLike.refresh?()` is an optional member that nothing here calls.
- Handoff (bridge feedback): `MBridgePanel` / `MBridgeDialog` get the model `code` (`v-model:code`: fills the join input, cleaned like a typed code, switches to "Rejoindre" when a non-empty code arrives, follows what is typed, never joins by itself, cleared when the bridge opens and by "Réessayer") and the prop `nearby` (`boolean | 'auto'`, default `'auto'`: the switch and the list show only while the relay can do it). `BridgeLike.canNearby?()` and `BridgeEventsLike.nearby` are optional (an older object, or an `on` that does not know the event, works); `useBridge` exposes `nearbyAvailable`. `MBridgeRequests` is above `MBridgeDialog` by default: its own `--mh-requests-z` (`calc(var(--mh-dialog-z, 60) + 10)`; it no longer reads `--mh-z`), a `teleport` prop (`string | false`, `position: fixed` in the safe area when set), a polite live line for each new request, and the dialog's Tab loop goes on through the request cards (a press on a card or answering one never closes the dialog). `peer.user` / `from.user` (optional, vouched by the relay) are shown first by `MBridgeRequests`, `MBridgeMark` and in the `opened` event, the screen second; `bridgeLabel(peerOrFrom)`; new texts `requestTextUser`, `requestFromScreen`, `markOneUser`, `markScreen`. New `splitNames` / `splitName` / `clipName`: `MHandoffPairing` (a list of both names under the plan, the plan labels), `MHandoffPlacement` and `MHandoffTargets` keep the differing end of names that share a long start.
- Handoff: the new entry `mastok/handoff` draws what a person sees when sending a view to another screen: `MHandoffHandle` (a round grab button, shown only while there is a target; drag it onto a chip, or click it), `MHandoffTargets` (the band of target chips with an icon by form factor, a mark for another account's screen, states idle / over / sending / done / failed, and a Move / Copy switch; arrows, Enter, Escape), `MHandoffNotice` (`role="status"` lines for sent, received and each failure reason), `MHandoff` (band + notice + the shared controller). The controller (`createHandoffDrag` / `useHandoffDrag`: `start`, `move`, `end`, `cancel`, `toggle`, `send`, `setMode`, `register`; Alt means copy) is what every input feeds, and `bindLayoutDrag(layout, itemId, drag)` wires a layout handle in one line. `useHandoffTargets`, `provideMHandoffTexts` (French by default), CSS variables `--mh-*`. Plain structural types (`HandoffLike`, `TargetLike`…), no import from gesture-os. Playground: `?handoff=1`.
- Handoff (follow): `MHandoff`, `MHandoffHandle` and `MHandoffTargets` follow their `handoff` prop (null or undefined while there is none, replaced later), where `MHandoff` used to keep talking to the first object. `useHandoffDrag` takes a ref or a getter of `HandoffLike | null | undefined` besides a plain object, `createHandoffDrag` takes null and has `setHandoff(next)`, and the controller keeps one identity: a drag or send in progress is cancelled when the handoff changes, nothing is sent to the old or the new one, and without a handoff `start`, `toggle` and `send` do nothing. `HandoffDrag.handoff` is now `HandoffLike | null`. `MHandoffSpatial` and `MHandoffArrive` accept a null `handoff`, and `MHandoffEdges` follows its `drag` prop.
- Handoff (release): the mode at the release wins. Alt pressed only at the moment of release makes a copy and Alt let go before makes a move, on the pointer path of `MHandoffHandle`, on `end(at?, mods?)` / `bindLayoutDrag` (the last event's `mods` count even with no point), and on `bindLayoutSpatial` (one more `spatial.move(at, { mode })` just before `end` when the last event's mode differs from the last move's).
- Handoff (mode per target): the controller option `modeFor(target, requested)` (also through `MHandoff`'s `options`) decides the mode per target, for instance a copy for `kind: 'bridge'`; it applies to a drop, a chip's click or Enter, a release and `send`, and the chip's label and new `data-mode` while aimed (so the notice says "Copié vers"). New `drag.modeOf(id, requested?)`.
- Presence: the new entry `mastok/presence` draws what people see of each other on a shared view: `MPresenceCursors` (named cursors in the participant's colour with a black or white label, positions written from the `cursor` event without re-rendering, eased, `map`, `space`, `hideAfter`), `MPresenceAvatars` (overlapping avatars with marks for owner, other account and role, a "+N" chip, a menu to follow someone and, for an owner, to change a role), `MPresenceFollowBar` (`role="status"` banner while following, a line when followed), `MPresence` (cursors + banner), and `usePresence` / `usePresencePointer`. French texts (`provideMPresenceTexts`), CSS variables `--mp-*`, plain structural types (`PresenceLike`, `ParticipantLike`…), no import from gesture-os. Needs the GestureOS release that brings `gesture-os/presence` to be useful; the peer range does not change (`>=0.5.3 <1`) and everything runs and is tested against 0.5.3. Playground: `?presence=1`.
- Handoff (bridges): `MBridgePanel` (the panel to link a screen of another account: "Recevoir" gets a code shown grouped with a countdown, a `#qr` slot `{ code, link }`, the "Visible à proximité" switch; "Rejoindre" takes a code in any form or a pasted link, joins when complete, waits for the other side's agreement, and lists the screens nearby), `MBridgeDialog` (a modal around it), `MBridgeRequests` (cards "{name} demande à se relier à cet écran" with Accepter / Refuser, no focus taken), `MBridgeMark` (the pill "Relié à {name}" with a menu to close each bridge and the reason a bridge ended), `useBridge`, French texts (`provideMBridgeTexts`, one sentence per failure reason), structural types (`BridgeLike`…, no import from gesture-os). Playground: `?bridge=1`.
- Handoff (placement): `MHandoffPlacement`, the plan on which a person places their devices (`handoff.spatial`): rectangles scaled to fit, a tray of unplaced devices, drag with snap committed once on release, keyboard (arrows 10 mm, Shift 1 mm, Delete), a live announcement of the neighbours, seams on touching edges, size fields in cm, a confirmed reset, live follow of `arrangement` / `screens`. `provideMPlacementTexts`, `builtinSnap`, `SpatialLike`. Playground: `?placement=1`.
- Handoff (pairing): `MHandoffPairing`, the card shown on both screens while a proposal to place two screens side by side (drag out of one, into the other) waits for an answer: a title saying where the other screen would sit ("Placer « Écran B » à droite de cet écran ?"), a mini plan of both screens to scale with this one highlighted and the seam, a note when a placed screen would move, a countdown, "Accepter" / "Refuser", a short confirmation, and a hint chip near the edge a drag left through. Polite `role="status"` line, no focus taken, Escape declines, reduced motion. `useHandoffPairing` (`proposal`, `me`, `other`, `side`, `moved`, `remaining`, `outcome`, `exit`, `accept`, `decline`), texts `pair*`, `PairingSpatialLike` and friends (no import from gesture-os; an object with no pairing members shows nothing). `MHandoffSpatial` gets `entries` (called with the host element and the spatial object, e.g. `watchEdgeEntries`) and `pairing` (default true) with a `#pairing` slot. Playground: `?spatial=1` has a fake pairing gesture.
- Layout: an item whose view has `drag === true` is a handle. gesture-os's DOM layout reads the press itself; with a layout that has no DOM renderer `MLayoutItem` emits the continuous `<item>:drag` (`start` / `move` / `end`, same shapes, threshold and client-px coordinates as gesture-os, pointer capture, `cancelled` on Escape or pointercancel, no tap after a drag). Such an item gets `touch-action: none` and the class `ml-item--drag`. Items without `drag` are unchanged.
- Publishing: the package goes to npm (`npm install mastok gesture-os`). `private` is gone (the licence stays `UNLICENSED`); the dev setup takes gesture-os and anubis-ui from npm (`npm run vendor` is gone); a workflow checks every pull request (typecheck, tests) and, on main, publishes a version that is not on npm yet, then tags it and makes a GitHub release (README, *Publishing*).
- Handoff (spatial): dragging a view to a screen edge, visible on both screens (`mastok/handoff`). `MHandoffCard` (the card under the pointer: follows the pointer without re-rendering, tilts, a copy badge, flies through the edge on a send, springs back on a null drop or a cancel), `MHandoffEdges` (resting marks for online neighbours, a glow at `aim.pos` growing with `aim.progress`, the screen's name; on the target, the glow and the incoming card with thumbnail and sender growing with `incoming.progress`), `MHandoffRipple` / `rippleFrom` (a ring of light crossing both screens, with an optional SVG liquid distortion, `distort: 'auto' | 'on' | 'off'`, skipped on low-power hints), `MHandoffArrive` / `useHandoffArrival` (the view grows from the point of passage `received.via`), `handoffFeedback` (a synthesized chime with Web Audio and `navigator.vibrate`, created on the first gesture, never throws), `MHandoffSpatial` (all of it for one host, with `sound`, `vibrate`, `distort`, `feedback`, `reduced`), and `bindLayoutSpatial` (one layout drag feeds the edges and the chips; a chip under the pointer wins). Everything has a reduced-motion version (fades only). Texts `edgeTo`, `incomingMove`, `incomingCopy`; plain structural types (`HandoffSpatialLike`, `AimLike`, `IncomingLike`…), no import from gesture-os. Playground: `?spatial=1`.

## 0.3.5 (2026-12-15)

Needs gesture-os 0.5.3 (peer `>=0.5.3 <1`).

- Layout: a tap on the grab bar or the header of a sheet at its lowest stop opens it to the next stop (a drag or a press on a button, input, link or `NO_DRAG` element does not); a cancelled press is no tap.
- Layout: the rail's tiles open and close one by one (slots with grid rows `0fr` <-> `1fr`, the gap and the opacity with them, 0.3 s, instant under reduced motion) instead of the whole column cross-fading, so the column's length no longer jumps when a tile leaves or comes back (`fit: "end"`, `hideBelow`, a mode). The extents reported to the core are each tile's own length, never a slot's animated height. The dock and the launcher are unchanged.
- Layout: the sheet's measures are CSS variables: `--ml-sheet-pad-top` (8px), `--ml-sheet-grab-h` (5px), `--ml-sheet-grab-gap` (2px), `--ml-sheet-head-h` (48px), `--ml-sheet-content-pad` (12px). The space above the grab bar is now padding of the bar, so the `"header"` stop (and `{ header }`) includes it: it is 8 px taller than before, where the space was left out of the measure.

## 0.3.4 (2026-12-15)

Needs gesture-os 0.5.3 (peer `>=0.5.3 <1`).

- Layout: `MLayoutRail` reports the length of its tiles (`layout.setItemExtents`) when its zone has `fit: "end"`, so the last tiles that do not fit the room are left out (and come back with a few px to spare); `keep` tiles stay. The dock and the strip are not measured (their columns share the width).
- Layout: the slot `#sheet-header-<panelId>` of `MLayout` (`{ id, item, close, titleId, detent, setDetent }`, type `SheetHeaderSlotProps`) replaces the icon / title / close row of that panel's sheet; a drag area, part of the `"header"` stop, the dialog is named by `titleId` (`aria-labelledby`), height changes glide.
- Layout: sheet stops `{ share?, header?, px? }` (the larger of the measures), `aria-valuetext` in percent. Dragging also ignores `textarea`, `select` and `NO_DRAG` elements.
- Playground: `?band=1` (a band tracked as an obstacle, button *bande*), `?fit=1` (rail with `fit`), `?header=1` (custom sheet header), `?detents=obj`.

## 0.3.3 (2026-12-14)

Needs gesture-os 0.5.2 (peer `>=0.5.2 <1`).


- Layout: a rail's `hideBelow` items follow the room the rail really has (the host minus the sheet or dock over it): gesture-os's rule, live while the sheet opens, closes or is dragged.
- Layout: `--ml-rail-group-w`, the width of the tiles of a rail group (default `--ml-rail-w`).
- Layout: item `ariaLabel` / `activeAriaLabel`: the `aria-label` uses them instead of the visible label (the modified and badge words still follow).
- Layout: zone `modified` shows the folded launcher's dot and describes its toggle (`aria-describedby`, the `modified` text) without changing any item's aria-label.
- Layout: sheet stops `"header"` and `"content"` (with `detentMax`), the sheet follows its content live; texts `sheetHeader`, `sheetContent`.
- Layout: the sheet's height is measured from layout sizes, before the first frame of its opening, and follows the room under it (dock, strips) while that opens or closes; with no stops it is given in px too (the content's, at most 62 %), so a content that grows after the sheet opened glides instead of stepping, and the opening has no height transition of its own (the reveal's only).
- Playground and tests: one id per panel item (button and window), `rows` buttons and `?detents=hc|hhc`.

## 0.3.2 (2026-12-14)

Needs gesture-os 0.5.1 (peer `>=0.5.1 <1`).

- Layout: no one-frame jumps. The dock, rail, launcher, strip and sheet keep their last content while hidden or opening (`useRetainedEntries`) instead of swapping through an empty row, and the size of a container follows its new content (`MLayoutSwap`, internal; none under reduced motion). Measured in Chromium: sheet first open 88 -> 400 px in a smooth ease instead of one frame, dock coming back 0 -> 62 px with at most 10 px per frame.
- Layout: `activeTitle` (with `activeLabel`, `activeIcon`) makes label, tooltip and aria-label follow the state; `aria-expanded` for items with a strip or `expands: true`, otherwise `aria-pressed`; `badgeColor`; `tint: 'always'`; `hideBelow`.
- Layout: size CSS variables `--ml-rail-w|h|h-compact|gap|group-h|sep`, `--ml-dock-tile-h|pad|gap|sep-h|sep-gap`.
- Layout: `MLayout` emits `insets` and sets `--ml-covered-top|right|bottom|left`.
- Layout: sheet `detents` (stops): draggable and keyboard-operable slider grab bar; default unchanged.
- Layout: launcher: long labels end in an ellipsis, folding cancels a pending confirm, the folded toggle shows a summed badge and the modified dot, prop `launcher-active` (`'fill'` | `'glass'`).
- Layout: a panel item can be both a button and its window (one id).
- `MFloat` shows a refused move, resize or grow (needs the gesture-os `refused` event, 0.5.1): a short bump towards the blocked side for a key step, grow or resize; for a pointer drag held against the host's edge one bump per contact and the side's border tinted while held (`data-mf-bump`, `data-mf-edge`). `prefers-reduced-motion`: no movement, a brief border tint. No glow.
- `MFloat` emits `refused` (the `PanelRefusal`); `state.canGrow` is available in the slot and the exposed state for greying a grow control.
- Playground: the Journal window has a grow-down button, greyed when `canGrow.bottom` is false.

## 0.3.1 (2026-12-14)

- `HandsLike.dominant` accepts gesture-os's `nearest` (HomeSku sets it); `MHandsChip`'s selector then shows no choice checked.

## 0.3.0 (2026-12-14)

- Needs gesture-os 0.5.0 (peer `>=0.5.0 <1`): `mastok/layout` reads `gesture-os/layout`, `mastok/hands` the hands fixes; developed against the gesture-os 0.5.0 tarball.

- `MLayout` and the sub-entry `mastok/layout`: draws the menus of `gesture-os/layout` (dock, rail, strip, panels, launcher, sheet) with `MLayoutDock`, `MLayoutRail`, `MLayoutStrip`, `MLayoutPanels`, `MLayoutLauncher`, `MLayoutSheet` and `MLayoutItem`; slots `strip-<zone>` / `strip`, `panel-<id>` / `panel`, `icon`; icon resolver (`provideMLayoutIcons`, initials fallback), French texts (`provideMLayoutTexts`), placement variables `--ml-*`.
- Playground: `#layout` page and `shoot-layout.cjs` (screenshots).
- Fix: `src/` type-checks under `noUncheckedIndexedAccess` (`MHandsPreview` gave 7 errors to a consumer importing `mastok/hands`). `npm run typecheck` now also runs `tsconfig.strict.json`.
- `MHandsHud`: `holdsOff` no longer hides the chevrons and hint of a pinch drag (it hides the hold rings and the fist drag's).
- `MHandsHud`: the notice pill steps down below the camera's problem line instead of overlapping it (opacity / transform, none under reduced motion).
- `MHandsHud`: source texts by kind: `hudStreamOn` (« Caméra du mur »), `hudPhoneOn` (« iPhone »), `hudStreamStarting`; `hudCameraOn` / `hudCameraStarting` stay the camera's.
- Playground `#hands`: `?problem=1`, `?holdsoff=1`, `?kind=stream|phone`.

## 0.2.0

- New sub-entry `mastok/hands` (the main entry is unchanged): the display of `gesture-os/hands`. `MHandsChip` (status pill,
  dominant-hand selector), `MHandsPreview` (camera preview with the 21-point skeletons, main / off hand colour-coded),
  `MHandsAim` (the viewfinder with click feedback) and `MHandsHud` (Teardown's pill, preview and viewfinder, and HomeSku's
  wall HUD, made generic: marks, hold and long-pinch rings, ripples, drag chevrons, notice, source button marked
  `data-gos-no-air`). They read plain `hands` / `source` objects, take their texts from `provideMHandsTexts`, and use the
  event's `role` / `hand`.
- Icons: Lucide hand, hand-grab, camera, camera-off, scan-eye, lightbulb, play, pause, smartphone, video, chevrons,
  flip-horizontal-2, eye (inline, lucide-static 1.91.0).
- Development against the gesture-os 0.4.0 tarball.
- `MFloat`: the heading no longer counts in the window's min-content width (a long title and subtitle used to widen a window on its first resize, 390 to 543 px in Teardown, and overflow a phone); `fit` windows keep their natural width. Needs the width clamp of gesture-os (a panel is never wider than its host).
- `MFloat`: closing fades out in place (`m-float--leaving`, 180 ms, honours `prefers-reduced-motion`). A root that leaves with an app's own `<Transition>` keeps its position (gesture-os).
- `MFloat`: the content area is a flex column: an unpadded single child, or any child with the class `m-float__fill`, fills the height chosen with the grip.
- `MFloat`: the CSS variable `--mf-title-max` (default `100%`) caps the title's share of the heading, instead of reaching into internals.
- Playground: `?stress=1` (long titles, many buttons, a 390 px host, a window that fills its height). Dev: tarball of gesture-os 0.4.0 built from main (hands and the panels fixes; `scripts/vendor.mjs`, `playground/sync.sh`).

## 0.1.0

- `MFloat`: floating window over a view, drawn by Mastok and driven entirely by `gesture-os/panels` (drag by the bar with
  edge snapping, collapse, pin, opacity, resize, keyboard, automatic placement and keep-out zones, z-order, draft versus
  saved layout, persistence). Merges Connect's `FloatingMenu` and Teardown's `MFloat`.
- Sizes `sm` (Connect), `md` (Teardown dense), `lg` (Teardown); `heightMode`, `scrollable`, `fit`, `tapToCollapse`,
  `padded`, `v-model:open`, `actions` / `icon` slots, French texts overridable with `provideMFloatTexts` / `texts`.
- `MResizeHandle`: grip arc concentric with the window corner (`radius`), `nudge` event for standalone use, `axis`
  (`xy` | `x` | `y`): a width-only grip shows `ew-resize` (MFloat sets it when only the width can change).
- Icons: inline Lucide paths (lucide-static 1.91.0, ISC), no icon package.
- `anubis.force.json` for anubis-ui >= 1.5.0 (`"packages": ["mastok"]`).
