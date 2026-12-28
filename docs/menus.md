# Menu bar and menu buttons (`mastok/layout`)

A desktop application puts its commands in menus named File, Edit or View. A tool used on a tablet puts the same menus on a button in its dock or its rail. Mastok draws both from the layout file: the bar, the buttons, and the panel that opens. [gesture-os](https://github.com/HugoLMTY/GestureOs) decides which menu is open, where a key goes and what is enabled.

- [The smallest menu bar](#the-smallest-menu-bar)
- [What the person can do with it](#what-the-person-can-do-with-it)
- [A bar in a header of your own](#a-bar-in-a-header-of-your-own)
- [Menu buttons in docks and rails](#menu-buttons-in-docks-and-rails)
- [Short names](#short-names)
- [Where a menu hangs](#where-a-menu-hangs)
- [Your own button at the end of a row](#your-own-button-at-the-end-of-a-row)
- [Keyboard](#keyboard)
- [Texts, variables and hooks](#texts-variables-and-hooks)

This needs a gesture-os whose layout knows the zone `kind: "menubar"`, the item `type: "menu"` with its `short` name, and `menu.open({ item })` (the `menus` and `menu` items of its layout guide).

## The smallest menu bar

A zone of kind `menubar` holds the ids of `menu` items, and each menu lists the items it offers.

```json
{
  "version": 1,
  "zones": { "bar": { "kind": "menubar", "items": ["file", "edit"] } },
  "items": {
    "file": { "type": "menu", "label": "File", "items": ["save", "export"] },
    "edit": { "type": "menu", "label": "Edit the model", "short": "Edit", "items": ["undo", "redo"] },
    "save": { "type": "action", "label": "Save", "key": "Mod+S" },
    "export": { "type": "action", "label": "Export" },
    "undo": { "type": "action", "label": "Undo", "key": "Mod+Z" },
    "redo": { "type": "action", "label": "Redo", "key": "Shift+Mod+Z" }
  }
}
```

```vue
<MLayout :layout="layout" :icons="resolveIcon" />
<MContextMenu :layout="layout" :icons="resolveIcon" />  <!-- the panels of the menus -->
```

`MLayout` draws every `menubar` zone across the whole width of its host, above a top dock, or below a bottom one when the zone says `"side": "bottom"`. It is a flat bar with a hairline under it, not a glass pill. `MContextMenu` draws the panel of the open menu, so an application with menus needs both. A shortcut written on an item (`key`) shows at the right of its row.

A menu bar holds `menu` items and nothing else (no separator, no group). An item that is only placed in menus needs no icon.

## What the person can do with it

- A tap or a click opens the menu under the button, and a second one closes it.
- With a mouse, once a menu of the bar is open, moving over another button opens that one. Hovering a closed bar does nothing, and a finger or a pen never opens by hovering.
- With the keyboard, the arrows walk the bar and the menus: see [Keyboard](#keyboard).

## A bar in a header of your own

When the application already has a title bar, draw the menus in it. Tell `MLayout` to draw none and put `MMenuBar` where you want it.

```vue
<header class="app-header">
  <strong>My application</strong>
  <MMenuBar zone="bar" :layout="layout" />
</header>
<MLayout :layout="layout" :menubar="false" />
```

`zone` is the zone's id or its view. Under the same `provideLayout`, `layout` can be left out. `texts` and `density` are the other props.

The layout also needs to know how much of the view the bar covers. When the bar is outside the layout's host, say so in the zone with `"insets": false` and `"keepOut": false`. The cover of a zone is measured from the edge of the host (the top edge for a top zone, the bottom edge for a bottom one), so a top bar wholly above the host already counts nothing, but a `"side": "bottom"` zone whose element is above the host would count as covering the whole view, and a bar that overlaps the host is counted for that part.

## Menu buttons in docks and rails

A `menu` item can also sit in a dock, a rail or the launcher. The button then shows a small mark in its corner and takes the open look while its menu is shown, and it says `aria-haspopup="menu"` and `aria-expanded` to assistive technology.

```json
{
  "zones": { "tools": { "kind": "rail", "items": ["move", "edit"] } },
  "items": { "edit": { "type": "menu", "icon": "pencil", "label": "Edit the model", "short": "Edit", "items": ["undo", "redo"] } }
}
```

The panel hangs beside a rail, and above a bottom dock. The other zones work as usual, so the same item can be in the menu bar on a wide screen and on a rail on a narrow one (with a `narrow` variant in the layout file).

## Short names

An item with a `short` name shows it wherever room is short: on a button of the menu bar, and under the icon of a dock or rail tile. The full `label` stays in the tooltip and in the accessible name, and a launcher row keeps it too.

An item with no icon (only a menu bar entry may be written without one in the layout file; elsewhere it comes from `layout.addItem` or an arrangement) shows its short name alone, centred on up to two lines.

## Where a menu hangs

A menu opened by a `menu` item hangs from that button instead of the pointer. Mastok takes the rectangle of the button from the view, else from the element it drew for the item in that zone.

| The button is in | The menu opens |
| --- | --- |
| a top zone, or an unknown one | under it, left edges aligned |
| a bottom zone | above it |
| a rail or the launcher | beside it, tops aligned |

With no room on that side the menu flips to the other one, then it is kept inside the screen. The space between the button and the panel is `--mcm-anchor-gap` (6px). The panel follows the button when it moves, and a press on the button itself is not a press outside: gesture-os closes the menu, or keeps it.

A button that Mastok did not draw (an element of your application given to `layout.item`) is not recognised for that exemption. Menus opened by a right click or a long press are placed at the pointer, as before.

`MContextMenu` marks its root with `data-mcm-anchored` and, when the zone is known, with `data-mcm-zone` (the zone's kind), for your own styles.

## Your own button at the end of a row

The slot `row-end` of `MContextMenu` is drawn at the end of every item and submenu row, after the shortcut or the chevron: a star, an eye, a pin.

```vue
<MContextMenu :layout="layout">
  <template #row-end="{ item }">
    <button
      type="button"
      :data-keep="starred.has(item?.id) || undefined"
      :aria-pressed="starred.has(item?.id)"
      @click="toggleStar(item?.id)"
    >
      <Star :size="14" />
    </button>
  </template>
</MContextMenu>
```

The slot gets `item` (the `ItemView`), `entry`, `menu` (the open `MenuView`) and `focused`. A click or a press inside it neither runs the row nor closes the menu. With a mouse the button shows while the row is hovered or focused; put `data-keep` on an element of the slot to keep it visible, for a star that is on. On a touch screen it is always visible. When the slot is not used, or renders nothing, no room is taken.

The keys belong to the menu (`Tab` closes it), so a button in this slot cannot be reached from the keyboard. Offer the same action somewhere else too. For pinning there is a ready-made one, with its keyboard shortcut: see [The pin of a menu row](arrange.md#the-pin-of-a-menu-row).

## Keyboard

| Where | Key | What it does |
| --- | --- | --- |
| A menu bar with no menu open | `Tab` | the whole bar is one tab stop |
| | `←` `→` `Home` `End` | move between its buttons |
| | `Enter` `Space` `↓` | open the menu, its first entry focused |
| An open menu | `↑` `↓` | move between its entries |
| | `→` on an entry that is not a closed submenu, `←` while no side submenu is open | close the menu and open the next or previous one of the bar |
| | `Escape` | close it |

Hidden, disabled and empty menus are skipped, and the bar wraps around. In a menu of the bar, `←` and `→` therefore do not fold or unfold an accordion (`Enter` still does), and a row of colours keeps them for its colours. `Shift+F10` opens the menu of the target that has the focus.

## Texts, variables and hooks

- The bar's name is the zone's `label`, else the text `menuBar` (`MLayoutTexts`, French and English provided).
- CSS variables of the bar: `--mmb-h` (44px), `--mmb-pad` (6px), `--mmb-gap` (2px), `--mmb-radius` (8px), `--mmb-font` (14px). In `MLayout`, a rail and the launcher stay clear of the bar by `--mmb-h`.
- CSS variables of the panel: `--mcm-row-h` (44px), `--mcm-min-width` (220px), `--mcm-max-width` (360px), `--mcm-anchor-gap` (6px), `--mcm-opacity`, `--mcm-filter`, `--mcm-shadow`, `--mcm-z`.
- [Compact density](density.md) makes the bar and the rows smaller for a mouse.
- The bar is `role="menubar"` and its buttons `role="menuitem"`.

`playground/` has a `?menubar=1` page (`node playground/drive-menubar.cjs <dir>` checks it) and a `#layout` page with two sample layouts (`node playground/shoot-layout.cjs <dir>` takes screenshots).
