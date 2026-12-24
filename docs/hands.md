# Hands (`mastok/hands`)

The display of hand tracking: status pill, camera preview, viewfinder and HUD.

- [MHandsChip](#mhandschip)
- [MHandsPreview](#mhandspreview)
- [MHandsAim](#mhandsaim)
- [MHandsHud](#mhandshud)
- [Texts, motion, colours](#texts-motion-colours)

```ts
import { MHandsChip, MHandsPreview, MHandsAim, MHandsHud, provideMHandsTexts } from 'mastok/hands'
```

A **sub-entry**: the main entry does not import it, so an app that only uses `MFloat` pulls nothing of it.
A Vite app should keep `mastok` out of dependency pre-bundling (`optimizeDeps.exclude: ['mastok', 'mastok/hands',
'mastok/layout']`): pre-bundled, the components and `provideMHandsTexts` can end up with two copies of the texts' injection
key, and the HUD then ignores the app's texts. The components import **types only** from `gesture-os/hands` and read plain objects (`HandsLike`, `SourceLike`:
any object with these members works, a fake included), so they depend on no app store and no global. Mastok only draws: it
starts nothing, binds no gesture and sends nothing; **no image leaves the page** (the preview draws locally).

Updates: nothing re-renders per frame. A component reads `hands` once per animation frame **after a frame of `source`**
(`source.onFrame`; without a source, or a source with no `onFrame`, once per animation frame), writes positions and
progress straight to CSS variables, and sets a reactive value only when it changed. The mark positions are never reactive.

| Component | gesture-os/hands it reads |
| --- | --- |
| `MHandsChip` | `source.status` / `error` / `onStatus` (and `start` / `stop` with `manage`), `hands.dominant` |
| `MHandsPreview` | `source.onFrame` (the 21 points per hand), `hands.poses()` to tell the main hand from the other |
| `MHandsAim` | `hands.finder` (`active`, `x`, `y`, `two`), `hands.pose('hand').handedness`, the pointer's `down()`; with an air pointer also `control`, `isDown` and `on()` |
| `MHandsHud` | `hands.wall(role)` (`engaged`, `x`, `y`, `pose`, `hold`, `drag`, `pinched`, `pinchHold`, `grabHold`), else `hands.pose(role)`; `hands.on('<role>:pinch' / 'pinchHold' / 'grabTap' / 'grabHold')` |

The event's `role` and `hand` are used: the HUD's ripples carry `data-role` / `data-hand` and the offhand's is smaller; every
mark has `data-hand` (`left` / `right`); the viewfinder's label goes to the side away from the main hand
(`hands.pose('hand').handedness`) and away from the screen edge.

## MHandsChip

The status pill: a hand icon with a dot (grey off, amber starting, green tracked, red error) that beats
when `pulse` changes, a line that unfolds for what is happening, and, with `dominant`, the main-hand selector.

| Prop | Default | |
| --- | --- | --- |
| `source` | | status, `error`, `onStatus` (and `start` / `stop`) |
| `hands` | | with `dominant`: the selector is bound to `hands.dominant` |
| `enabled` | true | off: grey, no line |
| `manage` | false | a click also calls `source.start()` / `stop()` |
| `text` | | the line (the gesture in progress); errors and "starting" show by themselves |
| `dominant` | false | show the selector (`auto` / `left` / `right`) |
| `grabbing` | false | the closed hand icon |
| `pulse` | | a number: the dot beats when it changes |
| `texts` | | partial `MHandsTexts` |

Events: `update:enabled`, `toggle`, `update:dominant`. Slot: default (after the pill, e.g. the preview button). The root and
its buttons carry `data-gos-no-drag` and `data-gos-no-air`.

## MHandsPreview

The camera preview: the picture mirrored for the user, the 21 points of each hand drawn on it (main hand in `--primary`, the
other in `--chart-5`, a hand cut by the edge paler, the pinch's fingertips lit), the frame rate and the hand count. No window
of its own: put it in an `MFloat`.

Props: `source` (frames and status), `hands`, `image` (what to draw behind: a `<video>`, `<canvas>`, `<img>`, `ImageBitmap`
or a function returning one; the source's own video is private to gesture-os, so the app passes its element, else a plain
ground), `mirror` (true), `mode` (a label over the picture), `stats` (true), `maxWidth`, `texts`. Slot: `footer`.
Expose `draw()`.

## MHandsAim

The viewfinder: a ring at `hands.finder` (0..1 of the layer), over everything, no room, no pointer.
`over` colours it, `two` makes it dashed, `label` names what is aimed at, a click sends a ring out of it.

Props: `hands` (required), `source`, `pointer` (the pointer the finder drives, `createVirtualPointer` or `createAirPointer`:
its `down()` is wrapped, then given back at unmount, to ring on each click, shift = two fingers = `clear`; or call
`click(kind)`), `label`, `over`, `name` (see below), `side`
(`auto` | `left` | `right`), `fixed` (true: `position: fixed`, else absolute over its parent), `texts`. Expose `click('hit' | 'clear' | 'miss')`.

### With an air pointer

An air pointer (`createAirPointer`, in gesture-os 0.9.0-rc.10 or later) is a `pointer` that has `on`. Then:

- without `over`, the ring takes the colour when `pointer.control` is not null;
- without `label`, it shows `name(pointer.control)`. The default `name` is `aimName`: the nearest `aria-label`, else the
  `title`, else a short text of the control;
- the ring is `hit` when something took the press and `miss` when nothing did (the page's own background is something);
- the ring shrinks while the press is held.

An air pointer cannot turn on the CSS states `:hover` and `:active`. It writes `data-gos-air="over"` or `"down"`, and the
styles of Mastok answer to it too. In your own styles, add the same twin next to `:hover`:

```css
.tile:hover, .tile[data-gos-air] { background: var(--muted); }
.tile:active, .tile[data-gos-air="down"] { scale: 0.98; }
```

## MHandsHud

A heads-up display for a large screen: a mark per hand (main, and a smaller one for the offhand) placed at the hand and soft-moved,
tightened while pinched, filled while a fist holds; the hold ring (thumbs-up bulb, V play, two fists a closed hand) and the
long-press ring (the long pinch, or the fist that grabbed and stays still: `wall.grabHold` of gesture-os 0.9.0-rc.15; from a
fifth), draining smoothly, with a burst when a hold succeeds; a ripple where each press was taken (a pinch, or the fist's
`grabTap` / `grabHold`); chevrons while a drag
holds (four, then the locked axis; a pinch drag only sideways) with a hint; the notice pill; and the source mark (camera,
phone, video; the reason when it cannot; a crossed camera when off) at the top right.

The source mark is the **one button of the layer**: it emits `toggle` / `update:enabled` and carries `data-gos-no-air` and
`data-gos-no-drag`, so an app's air-tap must skip elements marked `data-gos-no-air` (`buttonAttrs` adds an app's own marker). The layer itself is `pointer-events: none`.

Props: `hands` (required), `source`, `enabled` (true), `sourceKind` (`camera` | `phone` | `stream`), `showSource` (true),
`notice` (`{ text, icon?, at }`: a new `at` replaces the message; icons are the inline Lucide names), `holdsOff` (a page where a held
fist is part of a game: `true` hides the hold rings and the fist drag's chevrons and hint; a pinch drag, which still changes pages
there, keeps its chevrons and hint. A list switches off only some gestures: `['fist', 'palm']`, with `'fist'`, `'pinch'`, `'press'`, `'thumbsUp'`,
`'victory'`, `'fists'` (the ring of two fists held); `'palm'` is accepted and hides nothing, the HUD draws no palm hold), `unit` (px of one HUD unit, else the CSS variable `--m-hands-u`,
default 20px), `holdIcons` (`{ thumbsUp, victory, press, fists }`: the icon in each ring, by what the gesture does in the app; defaults `lightbulb`, `play`, `flip-horizontal-2`, `hand-grab`), `buttonAttrs`, `noticeMs` (1600), `hintMs` (3000), `texts`.
The source mark says what it is: `hudCameraOn` (camera), `hudStreamOn` (`sourceKind="stream"`, an MJPEG / server stream, « Caméra du mur »)
or `hudPhoneOn` (`phone`, « iPhone »), `hudCameraStarting` / `hudStreamStarting` while the source is `loading` / `connecting`, and the
reason when it cannot. While that problem line shows, the notice pill steps down below it (it never overlaps; no movement under
`prefers-reduced-motion`).
Events: `update:enabled`, `toggle`. Slot: `notice-icon`. Marks are placed in container units (`cqw` / `cqh`), so the layer
needs a size (`position: absolute; inset: 0` over a positioned parent, the default).

## Texts, motion, colours

Texts follow the language (see [getting started](getting-started.md#language)): `provideMHandsTexts({ chipOff: 'Gestures off', … })` app-wide, or the `texts` prop (keys: see
`MHandsTexts`; `{n}` is replaced by a number). Colours come from the shadcn variables (`--primary --foreground --card --border
--muted-foreground --ring --chart-2 --chart-4 --chart-5 --destructive`) with fallbacks. Everything fades and slides instead
of popping; under `prefers-reduced-motion` nothing moves, grows or animates. Every target is 44 px or more.
