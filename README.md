<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.webp">
  <img src="docs/assets/banner-light.webp" alt="mastok: three floating windows lifted above a map" width="100%">
</picture></p>

<p align="center">
  <b>English</b> · <a href="README.fr.md">Français</a><br>
  <a href="#quick-start">Quick start</a> · <a href="#powered-by-gestureos">GestureOS</a> · <a href="#every-component-live">Components</a> · <a href="#documentation">Documentation</a> · <a href="#status">Status</a> · <a href="docs/compare.md">Compared to</a> · <a href="https://stackblitz.com/github/HugoLMTY/mastok/tree/main/examples/starter">Starter on StackBlitz</a>
</p>

Mastok is a set of Vue 3 components for apps people handle directly: windows over a map, menus around a 3D view, a home
screen on a wall, a view thrown to the next screen. Mastok draws, and [**GestureOS**](https://github.com/HugoLMTY/gesture-os)
handles the gestures.

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.webp">
  <img src="docs/assets/hero-light.webp" alt="A window is dragged over a map, a model opens up under a slider, a view crosses from one screen to another" width="100%">
</picture></p>
<p align="center"><sub>Real components on the docs pages. The pointer is scripted and the second screen is simulated.</sub></p>

## Ten entries, one hand

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/flow-dark.webp">
  <img src="docs/assets/flow-light.webp" alt="Five families: windows, menus, home, presence, handoff" width="100%">
</picture></p>

Fifty-one components in ten entries. Import the one you need, the others stay out of your bundle. They share the same
glass, the same theme variables, and the same texts in English and French.

## Windows that know their place

Drag, resize, collapse, pin, fade. A window goes around what it must not cover, snaps to it, and answers with a small
bump when there is no room left. Escape twice folds them all.

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/windows-dark.webp">
  <img src="docs/assets/windows-light.webp" alt="A score, a log and a layers window over a map" width="100%">
</picture></p>

→ [Windows](docs/float.md)

## Menus described in data

One description gives a dock, a rail, a settings strip, panels and context menus. On a narrow screen, the panels become a
bottom sheet. Keyboard included.

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/layout-dark.webp">
  <img src="docs/assets/layout-light.webp" alt="An exploded model of a house with its dock, its rail and its layers panel" width="100%">
</picture></p>

→ [Layout](docs/layout.md)

## A home for your apps

Pages of tiles, application icons, an overview to reorder everything. An application grows out of its icon, and goes back
to it. Or let them all live side by side on a free page of windows.

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/home-dark.webp">
  <img src="docs/assets/home-light.webp" alt="A home screen with a clock, the weather, an agenda, a lamp and eight applications" width="100%">
</picture></p>

→ [Home](docs/home.md) · [Pages](docs/pages.md) · [Apps](docs/apps.md) · [Space](docs/space.md)

## Several people, several screens

Named cursors, a message typed at the pointer, a point marked for everyone, someone to follow. And when the other screen
is on the table next to you, push the view through the edge.

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/presence-dark.webp">
  <img src="docs/assets/presence-light.webp" alt="A shared board with three named cursors, one of them writing" width="100%">
</picture></p>

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/handoff-dark.webp">
  <img src="docs/assets/handoff-light.webp" alt="A trip plan crossing from a studio screen to a tablet" width="100%">
</picture></p>

→ [Presence](docs/presence.md) · [Handoff](docs/handoff.md) · [Sticky notes](docs/notes.md) · [Bridges between accounts](docs/bridges.md)

## Hands, and a way without them

With the hand tracking of GestureOS, Mastok shows what the hands are doing: status, viewfinder, hold rings, short
messages. Drag and drop comes with its keyboard twin, a “Move to…” sheet. Hover styles also answer to a gesture cursor
that points in the air.

→ [Hands](docs/hands.md) · [Drag and drop](docs/drag.md)

## Powered by GestureOS

[**GestureOS**](https://github.com/HugoLMTY/gesture-os) (`gesture-os` on npm) is the engine under Mastok, a library of its
own with no dependency and no framework. It turns a mouse, a finger, a pen, a gamepad or a bare hand into the same few
gestures, and gives each one a single owner: a window you drag never fights with the map below it.

| GestureOS decides | Mastok shows |
|---|---|
| Tap, long press, hold and drag | The ring that fills, the menu that opens |
| Where a window may go, what it avoids | The window, its snap and its bump |
| What a hand is doing in front of the camera | The viewfinder, the status, the messages |
| Who is here, and which screen is next door | The cursors, and the view crossing the edge |

Use it alone when you draw your own interface, or with Mastok to get the components as well.

## Every component, live

**[hugolmty.github.io/mastok](https://hugolmty.github.io/mastok/)**: a page per component, with demos you can grab, their
code, and the props read from the source.

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/site-dark.webp">
  <img src="docs/assets/site-light.webp" alt="The docs page of MFloat, with the list of components on the right" width="100%">
</picture></p>

To run it yourself:

```bash
git clone https://github.com/HugoLMTY/mastok.git
cd mastok && npm ci
cd site && npm ci
npm run dev
```

Then open <http://localhost:5198>.

## Quick start

In a Vue 3 app built with Vite:

```bash
npm install mastok@next gesture-os@next
```

```vue
<script setup lang="ts">
import { providePanels } from 'gesture-os/panels/vue'
import { MFloat } from 'mastok'

providePanels({}) // the controller: where windows are, what they avoid
</script>

<template>
  <main style="position: relative; height: 100vh">
    <MFloat id="hello" title="Hello" side="r">A floating window.</MFloat>
  </main>
</template>
```

Colours come from CSS variables with the shadcn names (`--card`, `--border`, `--primary`…).
[Getting started](docs/getting-started.md) has a set to copy, light and dark.

## Status

Version 0.6, a release candidate. Before you dive in:

- **The API still moves** before 1.0. The [changelog](CHANGELOG.md) says what changed.
- Mastok ships its **`.vue` and `.ts` sources**: your app compiles them, so it needs Vite or an equivalent.
- It needs **GestureOS 0.9**, also a release candidate, hence `@next` on both.
- It is not a form kit: no inputs, tables or date pickers.
- Presence and handoff draw what GestureOS tells them. The connection between screens is yours to provide.

Known bugs, and how to get around them, are in [TODO.md](TODO.md).

## Documentation

| | |
|---|---|
| [Getting started](docs/getting-started.md) | Install, theme, first window, language |
| [Sandbox](https://gesture-os.com/docs/#/sandbox/panels~mastok) | Tick the blocks you want and get a starter project where each one is drawn by its mastok component |
| [Windows](docs/float.md) | MFloat, obstacles, Escape, resize handle |
| [Layout](docs/layout.md) | Menu bar, dock, rail, strip, panels, sheet, context menu, arranging by the user |
| [Menu bar and menu buttons](docs/menus.md) | A desktop menu bar, menu buttons in docks and rails, short names, the slot at the end of a row |
| [Arranging the layout](docs/arrange.md) | Dragging items into zones, the pin of a menu row, named arrangements |
| [Compact density](docs/density.md) | Tighter menus, bars and tiles for a mouse |
| [Home](docs/home.md) | Tiles, pages, overview |
| [Pages](docs/pages.md) | Sliding pages and their bar of dots |
| [Apps](docs/apps.md) | Stage, switcher, icons |
| [Space](docs/space.md) | Free page of application windows |
| [Drag and drop](docs/drag.md) | Sources, targets, “Move to…” |
| [Presence](docs/presence.md) | Cursors, avatars, chat, pings, follow |
| [Handoff](docs/handoff.md) | Sending a view, edges, pairing, placement |
| [Sticky notes](docs/notes.md) | Notes with text and sketches, pinned or floating, sent between screens |
| [Effects](docs/fx.md) | 24 ways for an element to come in and go out, drawn at random |
| [Bridges](docs/bridges.md) | Linking the screen of another account |
| [Hands](docs/hands.md) | Status, preview, viewfinder, HUD |
| [Contributing](CONTRIBUTING.md) | Tests, playground, docs site, releases |

## Contributing

Mastok is a side project, and for now I keep the code in my own hands: pull requests from outside are not accepted yet.
Issues are welcome, for a bug, a question or an idea. And feel free to fork the project: it is MIT-licensed.
[CONTRIBUTING.md](CONTRIBUTING.md) has the set-up, the commands and where things are.

## Built with

[Vue](https://vuejs.org), [GestureOS](https://github.com/HugoLMTY/gesture-os), and optionally
[anubis-ui](https://github.com/HugoLMTY/anubis-ui). The icons drawn by the components come from [Lucide](https://lucide.dev)
(ISC licence), a few of them from Feather (MIT): [notices](THIRD_PARTY_LICENSES.md).

## Licence

[MIT](LICENSE)
