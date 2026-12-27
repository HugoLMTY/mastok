# Space (`mastok/space`)

A free page of application windows, drawn over `gesture-os/space`.

- [Usage](#usage)
- [MSpacePage](#mspacepage)
- [Controls, zones and held windows](#controls-zones-and-held-windows)
- [Sending a window to another screen](#sending-a-window-to-another-screen)
- [Drawer, texts and MHome](#drawer-texts-and-mhome)

The page is drawn over gesture-os's renderer `createSpaceStage` (`gesture-os/space`). Mastok computes no geometry and listens to no pointer: the stage makes one node per element of the page, never reorders nor moves it, and writes its place, `z-index` and `data-gos-*` attributes; mastok gives each node its frame and draws the content in it. The controller (`createSpace`) is controlled: it proposes (`commit`), the app applies (`space.setPage`).

## Usage

```vue
<MSpacePage :space="space" :active="shown" @refused="onRefused" />
```

## MSpacePage

- **Props**: `space` (or `provideSpace(space)` above it), `active` (default `true`: `false` makes the page `inert`), `closable` (`true`), `drawer` (`'auto'`: the drawer on a profile whose windows are a `stack`, else the windows list; or a boolean), `field` (a `PointerField`, for `connectSpaceField`), `insets` (`Partial<SpaceInsets>`, the bands of the view the app keeps for itself, a bar of controls: see below), `bar` (px, default 40, 48 on a coarse pointer), `edge` (px, default 10, 16 coarse; both read once, when the stage is made), `frame` (`false`: no bar and, in no state, a border, a shadow, a ground or a filter: the host draws it all), `holder` (`(by) => { name?, color? } | null`: who holds a window held from another screen, see below), `texts`, `icons`. Events: `refused` (the controller's own, passed on; a plain press never emits one), `drawer { open }`. Slots: `bar`, `title`, `actions`, `paused`, `held`, `window`, `control`, `zone`. Exposed: `openDrawer()`, `closeDrawer()`, `host`.
- **Reserved margins.** `insets` is handed to `space.setInsets`: the automatic layouts (`tiled`, `stack`) and a maximised window leave those bands free, nothing else changes (a control may sit in a band, that is its purpose). While the drawer is there the page adds the **measured** height of its handle's row (bottom safe area included) to the bottom margin, so the window shown and the controls anchored at the bottom never go under the handle; when the drawer is gone, and at unmount, the margins go back to the prop's, or to what the space had before the page touched them when there is no prop. With no `insets` and no drawer `MSpacePage` never calls `setInsets`: an app may set them on its `Space` itself. `MSpaceDrawer` tells its handle's height with the event `handle` (px).
- **A resize does not glide.** A `layout` whose view size or margins differ from the previous one is the window being resized, not a change of the page: the root carries `data-msp-still` (no transition) until two animation frames have passed, so nothing trails behind the edge. Profile, Auto / Custom, maximise, open, close and a drop glide as before.
- **The corner grip on a touch screen.** With a coarse pointer, a window that can be resized shows Mastok's grip in its bottom right corner: the arc of [`MResizeHandle`](float.md#mresizehandle), concentric with the window's own corner (its radius and `corner-shape`, so a theme that changes `.msp-win` is followed; change the radius before the window is drawn, or by resizing it: a radius changed alone is read at the next size change). With a mouse nothing is drawn, and the cursor at the edges says what a press does. The grip is a drawing only: its box (`.msp-grip`) is `inert` and takes no pointer event, so the stage's edges do the resizing (`edge` px, 16 on a coarse pointer) and nothing is reached by Tab or a screen reader. It fades when the window stops or starts being resizable and when it is maximised (at once with `prefers-reduced-motion`), and it is also drawn with `frame=false`. An app that draws its own grip, for instance an `MResizeHandle` in the `window` slot, hides this one with `.msp .msp-grip { display: none }`.

## Controls, zones and held windows

- **Controls** it knows by name (`SpaceControl.control`): `windows` (the count and a button: the drawer, else a list), `layout` (Auto / Custom, `autoLayout` / `ownLayout`), `add` (the registry's applications, `space.open`). Any other name goes to the `control` slot.
- **A zone taken out of its window** (`SpaceElement` of kind `zone`): the page draws a frame, `msp-zone`, around the element the application gives the stage: a **languette** at its left (a row, `data-msp-axis="x"`) or above it (a column, `y`), a glass handle with a grip glyph that moves it (32 px wide, 44 coarse; in a row it takes the whole height of the zone; it carries `data-gos-handle`, so the stage starts a move from a press anywhere on it), the **body** (`msp-zone__body`, marked `data-gos-no-grab`, where the application's zone is drawn; mastok puts no glass in it) and a round **"put back" button** (`undo-2`, `space.attach(id)`, disabled under a profile that cannot, label `zoneHome`: "Put back in {name}"). The stage's `data-gos-magnet`, `data-gos-attach` and `data-gos-grab` give a ring and a lifted shadow, and the window about to take it back carries the ring too. The `zone` slot **replaces the languette's content** (`{ zone, placed, home, canHome }`).
- **A zone that brings its own handle** (an `MFloat` with `place`, taken out of its window: the body holds an element carrying `data-gos-handle`): the languette is not drawn, the frame is a row whatever `data-msp-axis` says, and the round put-back button sits at the top right, in line with the window's bar (`align-self: flex-start`). A frame whose body is empty (a hidden window whose return the page refused) is not seen and takes no click, like a zone the layout hides.
- **A window held from another screen** (`space.hold` and `connectSpaceLive`). Two screens that show the same page (a canvas of `createPlaces`) see each other's grabs: `useSpaceLive(space, canvas, presence)` connects `connectSpaceLive` (undone with the scope and when `space`, `canvas` or my id changes; the first two may be refs, getters or values; `{ name }` as the fourth argument picks the channel) and returns `{ holder }`, to give to the page: `<MSpacePage :space :holder="holder" />`. `holder(by)` reads the participants reactively, so a name or colour that changes changes the label. A window held elsewhere carries `data-gos-held="<by>"` (the stage's), `data-msp-held` (the name, or empty), `--msp-held-color` and `--msp-held-ink` (black or white, whichever reads on the colour) and `aria-busy="true"`. With a frame: a 2 px ring in the holder's colour, a name label on the top left corner (a pill over the edge, no click, 150 ms fade; `aria-label` from the text `heldBy`: "Held by {name}"), the bar without its grab cursor and its buttons dimmed and inert; the window is in front and follows the other screen with no transition of its position. Without a frame (`frame=false`): no ring, the host draws its own from the variables and the attribute; the label is the same. The `held` slot (`{ id, by, name, color }`) replaces the label. Without `holder`: `--primary` and no name. `playground/` `?space=1&live=1` (two tabs of a browser; `&name=A`, `&bare=1`) is a working example.

## Sending a window to another screen

```vue
<MSpacePage :space="space" :handoff="handoff" :spatial="spatial" />
```

Both props are optional; without them nothing changes. They take the instances of `gesture-os/handoff`.

- **`handoff`** (`createHandoff`): each window's bar gets a “Send to…” button with the list of screens. A window held by another screen
  does not offer it. When the other screen refuses, a notice says so and the window stays.
- **`spatial`** (`createHandoffSpatial`, with a `size` that is the page's box): a window dragged to an edge goes to the neighbouring screen,
  with the edges and the card of [handoff](handoff.md) over the page. The card shows the window's thumbnail, else its icon and name, and follows the `thumbnail` event while the window is carried (gesture-os 0.9.0-rc.8 and later ask the application for a fresh picture when the drag starts).
- The node carries `data-msp-sending` while it leaves. The `actions` slot also receives `{ send, targets }`.
- **`useSpaceSend(space, handoff, spatial, options?)`** is the same thing without the drawing, for a page with `frame=false`. It returns
  `view`, `targets`, `sendTo(id, target, { mode? })` and `sending`, and stops with the scope. A window that arrives is placed against the edge
  it came through; `options.at` replaces that, `options.accept` refuses a window. Do not also give `handoff` to the page: the view would be
  registered twice.

## Drawer, texts and MHome

- **`MSpaceDrawer`** (`space`, `closable`, `texts`, `icons`, `v-model:open`; `show`, `open`, `close`, `toggle`): a sheet at the bottom of the page, a handle you drag or tap, one card per window (front first, thumbnail or glyph, a close button), a `+` card for the applications. The page mounts one itself on a `stack` profile.
- **Texts**: `provideMSpaceTexts(texts)` / `useMSpaceTexts`, `MSPACE_TEXTS_FR`, `MSPACE_TEXTS_EN` (French or English from `createMastok({ locale })`).
- **Inside an `MHome`**: a page of kind `space` (declare it in `rules.kinds`), `connectSpace(space, home, pageId)`, and `<MSpacePage :space :active>` in the `page` slot. The elements carry `data-gos-no-drag` so the pages' track does not take a window's drag for a swipe. `active` calls `space.setActive`, which emits `budget` when it really changes, so a stage made while the page is not shown wakes its windows when the page is shown.
- Icons: Lucide only, through the resolver (`MAppGlyph`, `provideMLayoutIcons`); colours: the theme's tokens; with `prefers-reduced-motion` nothing glides.
