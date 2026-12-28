# Letting people arrange the layout (`mastok/layout`)

People use an application in their own way. With arranging on, they can pick a command up from a menu and drop it in the dock or on a rail, move it, take it off again, and keep several sets of zones under names. What may go where is decided by [gesture-os](https://github.com/HugoLMTY/GestureOs) (`accepts`, `canPlace`, `addItem`, `moveItem`, `removeItem`, named arrangements); Mastok draws it.

- [Turning it on](#turning-it-on)
- [What can be picked up](#what-can-be-picked-up)
- [Where it can go](#where-it-can-go)
- [Taking an item out](#taking-an-item-out)
- [The pin of a menu row](#the-pin-of-a-menu-row)
- [Named arrangements](#named-arrangements-mlayoutarrangements)
- [Keeping it](#keeping-it)
- [Touch and keyboard](#touch-and-keyboard)
- [Not covered](#not-covered)

Placing items needs a gesture-os whose layout knows `accepts`, and named arrangements one with `createArrangements`.

## Turning it on

Two things are needed: zones that accept items, written in the layout file, and arranging turned on. It is off by default.

```json
{
  "version": 1,
  "zones": {
    "bar": { "kind": "menubar", "items": ["edit"] },
    "bottom": { "kind": "dock", "accepts": true, "items": ["move"] },
    "left": { "kind": "rail", "side": "left", "accepts": true, "items": [] }
  },
  "items": {
    "edit": { "type": "menu", "label": "Edit", "items": ["undo", "redo"] },
    "move": { "type": "action", "icon": "move", "label": "Move" },
    "undo": { "type": "action", "icon": "undo-2", "label": "Undo" },
    "redo": { "type": "action", "icon": "redo-2", "label": "Redo" }
  }
}
```

```vue
<MLayout :layout="layout" :icons="resolveIcon" arrange />
<MContextMenu :layout="layout" :icons="resolveIcon" />
```

That is enough: a row of the *Edit* menu can be dragged into the dock or the rail. `accepts: true` takes any item the zone can draw, and a list such as `["action", "toggle"]` takes those types only.

### Options

```vue
<MLayout :layout="layout" :arrange="{ sources, place }" @arranged="onArranged" />
```

| Option | |
| --- | --- |
| `sources(item, zone)` | which items can be picked up (`zone` is `null` for a menu row). Without it, every item that can be placed. |
| `place(move)` | called before Mastok changes the layout. Return `false` when the application did it itself, or refuses it. |
| `arranged(move)` | called after Mastok changed the layout. `<MLayout>` also emits `arranged` with the move. |

A move is `{ item, from, to, index }`. `from` is `null` when the item was in no zone, and a removal has `to: null` and `index: -1`.

### Zones you draw yourself

An application that draws its own zones uses the composable instead of the prop (one or the other, not both):

```ts
import { useLayoutArrange } from 'mastok/layout'

const arrange = useLayoutArrange(layout, { sources, place, arranged })
```

It lasts until the calling scope is disposed, or until `stop()`. It gives `sourceAttrs(item, zone | null)` to spread on what can be picked up, `targetAttrs(zone)` to spread on a zone that takes drops, `drag` (the item in the hand and the place under the pointer), `apply(move)`, `on(listener)` and `cancel()`. `arrangeOf(layout)` returns the arranging of a layout, or `undefined` when it is off. `MLayout`, `MMenuBar` and `MContextMenu` find it from the layout itself, so nothing has to be passed between them.

## What can be picked up

Every item drawn in a button zone (dock, rail, launcher, title of the menu bar) and every row of an open `MContextMenu` that is an item of the layout file, submenu rows included. A `menu` item dropped into a zone becomes a menu button.

Never a header, a note, an inline menu, an entry with an `input`, an item with `drag: true` (that handle belongs to the application) or an entry made by a provider.

## Where it can go

Into the zones for which `layout.canPlace(item, zone)` holds, that is the zones with `accepts`. While the drag lasts, each of them draws a dashed place where the item would land, and its tiles glide aside. An accepting zone that is empty, and therefore not drawn, shows a dashed band on its side. The other zones do not react. A collapsed launcher is not a target, and neither is a strip.

Dropping calls `layout.addItem` for an item that is in no zone and `layout.moveItem` otherwise. An item taken from the menu bar, or from a zone that does not accept, therefore **moves** to the zone it is dropped in. A menu that was open when the drag started closes once the item is dropped in a zone. `Escape` puts everything back.

## Taking an item out

A tile taken from an accepting zone and released over no accepting zone is removed (`layout.removeItem`). While it is out, the ghost under the pointer carries a `pin-off` badge, so the person sees what releasing will do. A menu row, a title of the menu bar or a tile of a zone that does not accept, released nowhere, simply goes back.

## The pin of a menu row

Dragging is not the only way. A small button at the end of each menu row does the same:

```vue
<MContextMenu :layout="layout" pin />
<MContextMenu :layout="layout" pin="left" />
<MContextMenu :layout="layout" :pin="(item) => item.type === 'toggle' ? 'left' : 'bottom'" />
```

`true` pins into the first zone of the view that can take the item, and a zone id or a function chooses the zone. The button shows on the hovered or focused row, and always on a touch screen. Once the item is in an accepting zone it stays visible, filled, and pressing it takes the item out. The menu stays open and the row is not run. There is no button when no zone can take the item, or when a zone that does not accept holds it.

From the keyboard, `Shift+Enter` on the focused row presses the pin. When arranging is on the pin goes through your `place` option, and it works without arranging too.

`MLayoutPin` (`item`, `zone`, `layout`, `texts`) is the button alone, for the [`row-end` slot](menus.md#your-own-button-at-the-end-of-a-row) or a list of your own.

## Named arrangements: `MLayoutArrangements`

People who arrange a view for one job want it back later, and another one for the next job.

```ts
import { createArrangements } from 'gesture-os/layout'

const arrangements = createArrangements(layout)
```

```vue
<MLayoutArrangements :arrangements="arrangements" />
```

The application makes and persists the `Arrangements`, and the component draws it. The first `tabs` entries of the list (3 by default, `0` for none) are toggle buttons. The one in use is marked, and gets a dot once the screen differs from it. When it is further down the list, it takes the last place. A button opens a panel (a non-modal dialog, since it holds fields and buttons) where the person can choose an arrangement, save what is on screen under a new name, rename one in place (`Enter` confirms, `Escape` gives up), update the one in use with what is on screen, remove one with an **Undo** line for a few seconds, and go back to the unsaved arrangement that choosing had put aside. `Escape` or a press outside closes the panel.

### Presets from the layout file

The layout file may bring starting arrangements. They come first in the list and can only be chosen, never renamed, updated or removed.

```json
"arrangements": {
  "modelling": { "label": { "en": "Modelling", "fr": "Modélisation" }, "zones": { "left": ["extrude", "bevel"], "bottom": ["move", "rotate"] } }
}
```

Each names the items of some zones, and the other zones keep theirs. See the layout guide of gesture-os for the exact rules.

Props `arrangements`, `tabs`, `texts`, `density`. CSS variables `--mla-h` (36px; 26px with [compact density](density.md) and a fine pointer, 44px on a coarse one), `--mla-gap`, `--mla-radius`, `--mla-font`, `--mla-width`.

The component registers no shortcut of its own. To bind keys, register commands with the gesture-os commands of your application:

```ts
arrangements.state().list.slice(0, 9).forEach((_, i) => {
  commands.command(`arrangement.${i + 1}`, () => {
    const a = arrangements.state().list[i]
    if (a) arrangements.choose(a.id)
  })
})
// bindings: { 'Alt+1': 'arrangement.1', ... }
```

## Keeping it

Nothing is stored by the library: the layout and the arrangements both give you one JSON value to keep where you like.

```ts
const saved = localStorage.getItem('layout')
if (saved) layout.restore(JSON.parse(saved))

const arrangements = createArrangements(layout, { initial: JSON.parse(localStorage.getItem('arrangements') ?? 'null') ?? undefined })

layout.subscribe(() => localStorage.setItem('layout', JSON.stringify(layout.snapshot())))
arrangements.subscribe(() => localStorage.setItem('arrangements', JSON.stringify(arrangements.toJSON())))
```

## Touch and keyboard

With a mouse, press and move. With a finger or a pen, hold, then move. A press that does not move stays a tap. A tile held and released without moving is still the item's `hold` (300 ms, the application's handler runs) and nothing moves; a tile held (400 ms) then moved is dragged, and the item's own press is cancelled. A quick swipe still scrolls a menu.

The keyboard cannot drag. The pin is its way in: `Shift+Enter` on a focused menu row puts the item in a zone or takes it out, though it cannot choose the position.

## Not covered

No keyboard drag. No drop into a strip, a collapsed launcher or a zone that has left its window. Removing by drag works only from an accepting zone. Disabled tiles may not be picked up.

`playground/` has a `?arrange=1` page (`node playground/drive-arrange.cjs <dir>` checks it).
