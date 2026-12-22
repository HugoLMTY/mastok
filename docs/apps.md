# Apps (`mastok/apps`)

The stage where applications run, the switcher and the icon, drawing `gesture-os/apps`.

- [Setup](#setup)
- [Two ways to draw an application](#two-ways-to-draw-an-application)
- [MAppStage](#mappstage)
- [MAppSwitcher](#mappswitcher)
- [MAppIcon](#mappicon)
- [Texts](#texts)

```ts
import { MAppStage, MAppSwitcher, MAppIcon, vueApp, provideMAppsTexts } from 'mastok/apps'
```

The renderers of `gesture-os/apps`: the **stage** where the applications run, the **switcher** of the running ones, an application's
**icon**, and a helper to declare an application written in Vue. gesture-os decides which applications exist, which one is in front,
their states (`starting`, `active`, `paused`, `suspended`), their thumbnails and the switcher's state; Mastok only draws. A
**sub-entry** like `mastok/pages`: the main entry does not import it.  It needs no icon package.

## Setup

```vue
<script setup lang="ts">
import { provideApps } from 'gesture-os/apps/vue'
import { MAppStage, MAppSwitcher, MAppIcon, vueApp } from 'mastok/apps'
import Clock from './Clock.vue'

const apps = provideApps()
apps.register(vueApp({ id: 'clock', name: 'Horloge', icon: 'clock', color: '#0c7f78', component: Clock }))
apps.register({ id: 'paint', name: 'Peinture', mount: (el, ctx) => drawInto(el) })   // draws itself, no Vue
</script>

<template>
  <MAppIcon v-for="a in apps.list()" :key="a.id" :app="a" @open="apps.open($event.id)" />
  <div class="screen"><MAppStage /><MAppSwitcher /></div>
</template>
```

## Two ways to draw an application

- **With a `mount`** (a canvas, an iframe, a library that wants an element): the stage makes a host `div` for the run and gives it to the
  core, `apps.attach(run, el)` once it is in the page and `apps.attach(run, null)` when it goes; the core then calls `mount(el, ctx)`.
  The host has no Vue content: the application draws into it.
- **Without a `mount`** (drawn by the renderer): the host provides the run (`provideAppRun`, and the controller when `apps` was a prop)
  to what it draws, and renders the `app` slot `{ run, app, active }`; with no slot, the `component` of a `vueApp`, with the prop
  `active` and `props(run)`. Inside it, `useAppRun({ pause, resume, snapshot, thumbnail, resize })` (gesture-os/apps/vue) gives the
  core the application's hooks and its state. The host binds a placeholder instance at once, so a component that never calls
  `useAppRun` still leaves `starting` (it just has no hooks); its own `useAppRun` replaces the placeholder.

`vueApp(def)` returns `def` (the type is the point): `VueAppDefinition` is an `AppDefinition` plus `component` and an optional
`props(run) => Record<string, unknown>`. A definition that has both a `mount` and a `component` is drawn by its `mount`.

## MAppStage

| Prop | Type | Default | Role |
| --- | --- | --- | --- |
| `apps` | `Apps` | the one of `provideApps` | the controller |
| `role` | `AppRole` | `'front'` | which runs to draw: the front applications, or the embeds (`apps.embed`) of that role |
| `ms` | `number` | `300` | duration of the fade, in ms |
| `presence` | `PresenceLike` | none | other people's cursors on each application, and my pointer published from the application in front. Without it nothing changes |
| `places` | `PlacesLike` | none | says the space of each application (`app:<id>`) |
| `cursors` | `boolean` | `true` when `presence` is given | draws the others' cursors |
| `hideAfter` | `number` | that of `MPresenceCursors` | a cursor that has not moved fades out after that many ms |
| `chat`, `pings` | `CursorChatLike`, `PingsLike` | none | as on `MPresence`, on the space of each application |
| `zoom` | `boolean` | `true` | an application opens from its icon and shrinks back to it (see below) |
| `zoomOrigin` | `Element \| { left, top, width, height } \| (run) => … \| null` | the icon | another start for the zoom |

- One host per run of the role that is not `suspended` (a suspended run has no element; opening it again makes a new one), stacked and filling the stage. `data-ma-app="<run>"`, `data-ma-state="<state>"` (and gesture-os's own `data-gos-app` / `data-gos-state`).
- The hosts keep the order in which the stage first saw them (the core lists the runs the most recent first, and moving a canvas or an iframe in the DOM reloads it); the active one is raised by `z-index`.
- A run that is not `active` is `inert`, fades out with a slight step back (`scale(0.97)`), then goes `visibility: hidden` after the fade. A host that has just been made is drawn faded out for one frame, so an arriving application fades in too. `prefers-reduced-motion`: no movement, a plain 200 ms fade.
- **The zoom from the icon.** When a run becomes `active` and its `MAppIcon` (`[data-ma-icon="<id>"]`, the tile inside) is visible, the scene starts from the tile's rectangle and grows to the stage (450 ms); when the run leaves the front it shrinks back to the icon (380 ms). One curve, `--ease-in-out`, both ways. The icon's rectangle is read again at every frame (its page may be sliding); the stage is measured by its layout box (never by the host's `getBoundingClientRect`, which carries the transform). Only `transform`, `clip-path` and `opacity` move (one uniform scale and a clip with the icon's rounded corners, so nothing is stretched): the application is neither mounted again nor resized. No visible icon, or `zoom` false: the plain fade. Reduced motion: the 200 ms fade. An opening of a run that is shrinking continues from where it was; the shrink of another run is never cut. The host carries `data-ma-zoom="open|close"` while it plays. Only `role="front"`. A run suspended at once (not paused first) has no element left to shrink.
- The stage observes its own size and calls `apps.resize()`: each application learns the box of its host (`ctx.box()`), never the window's.
- Slot `app` `{ run, app, active }` (`run` is the `AppRun`, `app` its `AppDefinition` or `null`).
- **With `presence`** (role `front` only: `places` knows no other), each run gets, **next to its host and never inside it** (an application that draws into its host with `mount` may clear it), a layer `div.ma-layer[data-ma-layer="<run>"]` of the same box (no pointer, the same fade, `inert` while not active) holding an `MPresenceCursors` with `space` `app:<id>`. My pointer is published from the host of the application in front only (`app:<id>`), and taken back (`presence.cursor(null)`) when another application comes to the front or none is. While an application is in front, the `MPages` below stops publishing (give it the same `places`). Slot `cursors` `{ run, app, space }`, event `ping-pick`. Without `presence` no layer is added.
- Exposes `{ el, apps }`. CSS: `--ma-ms`, `--ma-ease`; classes `ma-stage`, `ma-app`, `ma-app--active`, `ma-app--pre`, `ma-app--<state>`. Give the stage a size (it fills its parent).

## MAppSwitcher

| Prop | Type | Default | Role |
| --- | --- | --- | --- |
| `apps` | `Apps` | the one of `provideApps` | the controller |
| `icons` | `(name: string) => Component \| undefined` | the one of `provideMLayoutIcons` | resolves Lucide names (kebab-case) |
| `closable` | `boolean` | `true` | a close button on every card (never on the kiosk base's: the core refuses to close it) |
| `wrap` | `'scroll' \| 'wrap'` | `'scroll'` | cards that do not fit: one row that scrolls sideways, or several rows |
| `texts` | `Partial<MAppsTexts>` | the language's | labels |

- A layer over the scene (`position: absolute; inset: 0`, in its nearest positioned ancestor), drawn while `apps.switcher` is true: a veil, then a row of cards, the most recent run first. `role="dialog"` with an `aria-label`.
- A card shows the run's thumbnail (`run.thumbnail`), else the application's picture (its icon, or its initials) on its colour, and its name. A click calls `apps.open(app)` then `apps.setSwitcher(false)`; its close button calls `apps.close(run)`; a click on the veil calls `apps.setSwitcher(false)`. Every control is a native button (no key handler); targets are 44 px at least.
- The layer fades in and out; cards come and go in a `TransitionGroup` (a card's room opens or closes while it fades, the others slide); the sentence of an empty switcher fades and takes no room. Reduced motion: a plain fade.
- Slot `card` `{ run, app }` replaces the content of the open button (picture and name).
- Every length is a multiple of one base unit `--ma-u` (1px by default; e.g. `calc(100vmin / 54)` to scale it all); the 44 px targets are a minimum. Nothing is placed at a corner.
- CSS: `--ma-u`, `--ma-card-w` (176 units), `--ma-gap` (16), `--ma-card-radius`, `--ma-z`, `--ma-ms`, `--ma-ease`; the surface reads `--background`, `--foreground`, `--primary`, `--primary-foreground`, `--ring`, `--glass-filter`, `--glass-border`, `--glass-shadow`.

## MAppIcon

| Prop | Type | Default | Role |
| --- | --- | --- | --- |
| `app` | `{ id, name, icon?, color? }` | required | the application (an `AppDefinition` fits) |
| `icons` | `(name: string) => Component \| undefined` | the one of `provideMLayoutIcons` | resolves Lucide names |
| `size` | `number` | none | the tile's side, in px. Without it: the CSS variable `--ma-icon-size`, else 56 px |
| `label` | `boolean` | `true` | the name under the tile |
| `texts` | `Partial<MAppsTexts>` | the language's | labels |

- A native button: a tile with continuous corners (`corner-shape: squircle`, a rounded fallback) on `app.color` (any CSS colour; `--primary` without one), the icon named by `app.icon` or, with no icon, the initials of the name, and the name under it. Emits `open` (with the app). Slot `icon` `{ app }`. At least 44 px wide and high whatever the size.
- CSS: `--ma-icon-size` (any length when `size` is not given: `clamp()`, container units; the picture is half the tile, in CSS, so it follows), `--ma-icon-color`, `--ma-icon-ink` (the icon's colour, `--primary-foreground` by default), `--ma-icon-gap`.

## Texts

Texts follow the language and are replaceable: `provideMAppsTexts({ open: 'Open {name}' })` or the `texts` prop (`MAPPS_DEFAULT_TEXTS`; `{name}` is replaced). Keys: `label` ("Applications ouvertes"), `open` ("Ouvrir {name}"), `close` ("Fermer {name}"), `empty` ("Aucune application ouverte"), `dismiss` ("Fermer le sélecteur", the veil). `playground/` has a `?apps=1` page: three applications (one drawn by its own `mount` on a canvas, two in Vue), a row of icons, a home button and a switcher button.
