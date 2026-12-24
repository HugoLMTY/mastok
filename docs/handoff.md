# Handoff (`mastok/handoff`)

What a person sees when a view goes to another screen: handle, targets, notices, screen edges, pairing and device placement.

- [Band, handle and controller](#band-handle-and-controller)
- [Choosing between copying and sending](#choosing-between-copying-and-sending)
- [Everything in one bar](#everything-in-one-bar)
- [Saying why a send failed](#saying-why-a-send-failed)
- [Dragging to a screen edge](#dragging-to-a-screen-edge)
- [Pairing by dragging across](#pairing-by-dragging-across)
- [Names shown side by side](#names-shown-side-by-side)
- [Placing devices](#placing-devices)
- [Bridges to another account](#bridges-to-another-account)

```ts
import { MHandoff, MHandoffHandle, MHandoffBar, MHandoffTargets, MHandoffActions, MHandoffNotice, bindLayoutDrag, provideMHandoffTexts } from 'mastok/handoff'
```

A **sub-entry** over `gesture-os/handoff`, like `mastok/hands`: the main
entry does not import it. The pieces import **nothing** from gesture-os: they read plain objects (`HandoffLike`,
`TargetLike`: any object with `targets()`, `send()`, `cancel()` and `on('targets' | 'transfer' | 'sent' | 'received')` works,
a fake included). Mastok draws and sends through the handoff you give it; it opens no transport and starts nothing else.

## Band, handle and controller

```vue
<div style="position: relative">                       <!-- the band and the notice are absolute in the nearest positioned ancestor -->
  <MHandoff :handoff="handoff" placement="top">
    <MHandoffHandle />                                 <!-- shown only while there is a target -->
  </MHandoff>
</div>
```

The behaviour: the handle shows only when at least one target exists; **dragging** it opens the band and aims (a press that
moves 5 px, 12 px for touch), **releasing on a chip sends**, releasing anywhere else sends nothing, Escape cancels; **a click**
(or Enter, Space) opens the band without a drag and a click on a chip sends. A send is a **move**; it is a **copy** while Alt is
held (during the drag, or an Alt-click on a chip) or when the band's Move / Copy switch says so.

| Piece | What it is |
| --- | --- |
| `MHandoff` | band + notice + the controller provided to everything below it. Props `handoff` (an object, or null / undefined while there is none: it can change, the controller stays the same and follows), `placement` (`'top'` \| `'bottom'`, default `'top'`; the notice takes the other edge), `texts`, `noticeDuration` (4000), `explain` (given to the notice), `options` (`HandoffDragOptions`), `band` (true; false: neither the band nor the mode chips are drawn here, an `MHandoffBar` below draws them, see [Everything in one bar](#everything-in-one-bar)), `actions` (false: the floating Copier / Envoyer mode chips in place of the band's Move / Copy switch, see [Choosing between copying and sending](#choosing-between-copying-and-sending)), `holdMs` (700, for the mode chips). Default slot `{ drag }`; expose `drag`. |
| `MHandoffHandle` | the round grab button (Lucide `send`; slot `icon`). Props `handoff`, `drag` (a controller to share; else the provided one, else its own), `spatial` and `host` (the drag also feeds the screen edges, see [Everything in one bar](#everything-in-one-bar)), `texts`. `aria-expanded` follows the band. |
| `MHandoffBar` | the handle, the screens and the modes in one bar that opens from the handle (see [Everything in one bar](#everything-in-one-bar)). Props `handoff`, `drag`, `spatial`, `host`, `expand` (`'left'` default \| `'right'`), `modes` (true), `order` (`['move', 'copy']`), `holdMs` (700), `dismiss` (true), `compactBelow` (520), `texts`. Slot `icon` (`{ size }`, over Lucide `grip-horizontal`). |
| `MHandoffTargets` | the band: one chip per target (an icon by `target.meta.form`: `phone`, `tablet`, `desktop` (default), `tv`; the name; a link mark for `kind: 'bridge'`; states idle, over, sending, done, failed) and the Move / Copy switch. Props `handoff`, `drag`, `placement`, `modeSwitch` (true; false: the switch is not drawn, the mode chips of `MHandoffActions` replace it), `inline` (false; true: a plain row in its parent's flow with no surface of its own, as `MHandoffBar` draws it), `texts`. A click, Enter or a drop on a chip sends in the current mode (Alt-click copies). Arrows (and Home / End) move between chips, Escape closes and gives the focus back to the handle; opened without a pointer, the first chip takes the focus. |
| `MHandoffActions` | the mode chips: two floating chips, **Copier** (Lucide `copy`) then **Envoyer** (Lucide `send`), shown while the handoff is open and there is a target. They choose how the next send is made (`drag.setMode`) and **never send**: the send is a click or a drop on a chip of the band, a screen edge, or the keyboard. A `radiogroup` of `<button role="radio">` (`aria-checked`, roving tabindex); the active chip (`data-active`, filled) is the one of `drag.mode`. Props `handoff`, `drag`, `placement` (`'bottom'` default \| `'top'`), `holdMs` (700; 0 or false: choose by click only), `inline` (false; true: a compact segmented control in its parent's flow, as `MHandoffBar` draws it), `order` (`['copy', 'move']`), `compact` (false; with `inline`: icons only, the label stays the accessible name and becomes the tooltip), `texts`. |
| `MHandoffNotice` | `role="status"` lines from the events: "Envoyé vers {name}" / "Copié vers {name}" (`sent`), "Reçu de {name}" (`received`), and a line per failure reason (`transfer` with `phase: 'failed'`, on the source); a cancel says nothing. Transfers of kind `note` say nothing here: [the note does](notes.md#what-is-said-and-where) (no chip state nor wave for them either). Props `handoff`, `duration` (ms, 4000, 0 keeps it), `placement` (default `'bottom'`), `texts`, `explain` (see [Saying why a send failed](#saying-why-a-send-failed)). |
| `createHandoffDrag(handoff, opts?)` / `useHandoffDrag(source, opts?)` | the controller (below). `createHandoffDrag` takes a plain handoff (or null) and needs no Vue scope; `useHandoffDrag` also takes a ref or a getter of `HandoffLike \| null \| undefined` (like `useHandoffTargets` and `useBridge`), follows it, and disposes with the scope. |
| `useHandoffTargets(handoff)` | `{ targets, hasTargets }`, reactive, unsubscribed with the scope. |
| `bindLayoutDrag(layout, itemId, drag)` | the one line when the handle is a layout item: wires `layout.on('<itemId>:drag')` to the controller, returns the unsubscribe. |
| `provideHandoffDrag(drag)` / `injectHandoffDrag()` | share a controller by hand. |

**The controller** is what every input feeds, so a hand tracker later needs no rewrite: `start(at, mods?)`, `move(at, mods?)`,
`end(at?, mods?)` (sends to the target under the point, in the current mode, else just closes; over a mode chip it sends nothing: it sets that chip's mode and the band stays open), `cancel()`, `setMode('move' | 'copy')`,
`toggle()`, `send(targetId, mode?)`, `register(id, el | null)` (a chip declares its box), `registerAction('copy' \| 'move', el | null)` (a mode chip's box), `registerSurface(el, on?)` (a bar or a handle declares its box: the pointer over it is its business, not a screen edge's), `hitTest(point)`, `hitAction(point)` (the mode chip under a point), `hitSurface(point)`, `modeOf(targetId, requested?)`, `setHandoff(handoff \| null)`, `dispose()`. Reactive
state: `active`, `dragging`, `point` (client px, null without a pointer), `over` (target id or null), `overAction` (`'copy'` \| `'move'` \| null: the mode chip under the point during a drag, same `slop`), `onSurface` (the point is over a registered surface, no slop), `mode`, `sending`, `states`
(per target: `sending`, `done`, `failed`), `last` (`{ target, name, mode, result }`, for the notice). `mods.alt` means copy.
Hit-testing lives in one place, `opts.hit(point, boxes)` (default: the part of each chip's box that shows in its row when the row scrolls, `opts.slop` 6 px around it), which is where
the screen edges will plug in. Other options: `modeFor(target, requested)` (below), `closeDelay` (700 ms the band stays after a send that worked, so the chip says
"done"; 0 closes at once), `escape` (true: a window `keydown` listener, only while the band is open).

**A handoff that comes and goes.** The handoff often exists only after sign-in, and the view must not be remounted when it
appears. Give `MHandoff` (or `useHandoffDrag`) the object, a ref or a getter, null while there is none: the controller keeps ONE
identity (what is provided, exposed and given to `bindLayoutDrag` stays the same object) and switches its subscriptions when the
source changes (`drag.handoff` is the current one, or null). A drag or a send in progress when it changes or goes away is cancelled
(nothing is sent to the old or the new object; the state goes back to idle), and without a handoff `start`, `toggle` and `send` do
nothing. With the plain `createHandoffDrag`, `drag.setHandoff(next)` does the same by hand. `MHandoffHandle`, `MHandoffTargets`,
`MHandoffNotice`, `MHandoffSpatial`, `MHandoffArrive` and the other pieces follow their props the same way (`handoff` may be null).
`bindLayoutDrag`, `bindLayoutSpatial` and `bindHandoffFeedback` are imperative (they return the unsubscribe): bind again when the
layout, the spatial object or the handoff they were given is replaced.

**The mode at the release wins.** Alt is read while dragging, and again at the end: Alt pressed only at the moment of release makes a
copy, Alt let go before the release makes a move. This holds for the pointer (`MHandoffHandle`), for `end(at?, mods?)` and
`bindLayoutDrag` (the `mods` of the last event count even with no point), and for `bindLayoutSpatial` (the spatial `end` takes no
mode, so when the last event's mode differs from the last move's, one more `move(at, { mode })` carries it just before `end`).

**A mode per target.** `modeFor(target, requested)` returns the mode to use for that target; the default is `requested`. It applies
wherever the controller decides: a drop on a chip, a chip's click or Enter, a release, `send`, and the chip's label and
`data-mode` while it is aimed at ("Copier vers"), so the notice says "Copié vers" because the mode actually sent is a copy.
`drag.mode` stays the requested one; `drag.modeOf(id)` is the mode that target would get now.

```ts
// a screen of another account, linked by a bridge, always receives a copy
<MHandoff :handoff="handoff" :options="{ modeFor: (t, requested) => (t.kind === 'bridge' ? 'copy' : requested) }" />
```

```ts
// a handle that is a layout item (`{ "type": "action", "icon": "send", "label": "Envoyer", "drag": true }`)
const drag = useHandoffDrag(handoff)                    // or the `drag` exposed by <MHandoff>
onScopeDispose(bindLayoutDrag(layout, 'send', drag))
```

Styling: CSS variables with the `--mh-` prefix, over the anubis-ui theme variables (with fallbacks): `--mh-handle-size` (48px),
`--mh-chip-h` (48px), `--mh-radius` (22px), `--mh-gap` (8px), `--mh-edge` (12px, plus the safe area; `--mh-edge-top` / `--mh-edge-bottom` override it for one edge, for the band, the mode chips and the notice alike, e.g. to clear an app's bottom bar), `--mh-z` (40), `--mh-fill` /
`--mh-ink` (the chip under the pointer; `--primary` / `--primary-foreground`), `--mh-ok` (`--chart-2`), `--mh-bad` (`--destructive`). Mode chips: `--mh-action-w` (128px), `--mh-action-h` (52px), `--mh-action-radius` (26px); a mode chip being held has `data-holding` and `--mh-hold` (0..1): a ring (`--mh-hold-w`, 4px; `--mh-hold-color`, by default the chip's own text colour so it reads on any surface) fills clockwise from the top over a faint track, and drains in 0.45 s when the pointer leaves early; `--mh-notice-lift` (84px).
Under `prefers-reduced-motion` nothing slides or grows (a short fade stays, the "sending" ring turns slowly). Targets are 44 px or more.

## Choosing between copying and sending

By default a chip of the band sends at once, a move unless the Move / Copy switch (or Alt) says copy. With `<MHandoff actions>` (or `MHandoffTargets` with `:mode-switch="false"` next to `MHandoffActions`) two floating **mode chips**, Copier and Envoyer, sit at the edge opposite the band and replace the switch. They only change the mode (`drag.setMode`) and never send: the send is still a click, Enter or a drop on a chip of the band, a screen edge, or the keyboard. The chosen mode is sticky (it stays when the band closes and opens again) and the chip of the current mode is drawn filled (`data-active`, `aria-checked="true"`), so it also follows Alt held during a drag. A chip is chosen by a click or a tap (at once), a drop on it at the end of a drag (at once; the band stays open, so the drag can start again toward a target), the keyboard, or **by hovering and holding**: the pointer stays on it for `holdMs` (700 ms; a drag from the handle, or a plain hover of a mouse or pen; a touch hover does nothing) and a ring fills while it is held; leaving cancels, a chip is chosen once per entry, and holding the chip that is already active does nothing. During a drag the hold can be followed by a drop on a target chip, which sends in the mode just chosen. The delay is a safety delay: it stays under `prefers-reduced-motion` (only the animation is simplified: the ring moves in quarters). `holdMs` 0 or false is click only.
- Keyboard: the chips are a radio group with a roving tabindex (the active chip is the tab stop). Arrows choose the other chip and move the focus to it, Space and Enter choose the focused one, Escape closes the handoff and gives the focus back to the handle. The chips never take the focus by themselves: opened without a pointer, the first chip of the band does.
- A mode that no target can receive (`modeFor` turns it into the other for every target, e.g. screens that only take copies) is not offered; the chip that remains is drawn active whatever `drag.mode` is (the controller's `modeFor` decides at the send).
- While a send is in progress the chips are `aria-disabled`: no hold, no click effect.
- The notice sits above the mode chips (`--mh-notice-lift`, 84px) while they are shown, so they never overlap.
- The band (`.mh-band`), the mode chips and the notice are drawn above the dragged card (`MHandoffCard`): their `z-index` is `--mh-z` + 2 and the card's is `--mh-z` + 1, so a card passes beneath them and their labels stay readable (this holds when they share a stacking context).
- The screen edges (`MHandoffEdges`, `MHandoffSpatial`) and the keyboard throw are not changed: a release at an edge still sends at once in the current mode.
## Everything in one bar

`MHandoffBar` is the band and the mode chips drawn in another place: one bar docked where the app puts it (the end of a nav, a corner of the view), with the same controller and the same rules. Closed, it is the handle alone (a six-dot grip, shown only while there is a target). Open, one pill holds the screens, a separator, the modes (Envoyer then Copier) and the handle, and it opens from the handle towards `expand` (`'left'` for a bar docked on the right).

```vue
<MHandoff :handoff="handoff" :band="false">            <!-- the notices and the controller; the bar draws the rest -->
  <MHandoffSpatial ref="sp" :handoff="handoff" :spatial="spatial">…the view…</MHandoffSpatial>
  <MHandoffBar class="top-right" :spatial="spatial" :host="() => sp?.host" />
</MHandoff>
```

- By clicks alone: a click on the handle (Enter, Space) opens the bar and it stays open; a click on a mode chooses it and leaves the bar open; a click on a screen sends in that mode (Alt-click copies) and the bar closes once the chip said "done". Another click on the handle, Escape, or a press anywhere outside the bar closes it (`dismiss`, true by default; never during a drag or while a view is on its way; a press on another element marked `data-mh-handle` is left to that handle).
- By a drag: dragging the handle opens the bar; a release on a screen sends, staying on a mode for `holdMs` chooses it (the ring fills), a release on a mode chooses it and leaves the bar open, a release anywhere else sends nothing.
- With `spatial` (and `host`, the element `MHandoffSpatial` exposes) the same drag also feeds the screen edges, exactly as `bindLayoutSpatial` does for a layout item: the card follows the pointer, a release on an edge with a screen behind it sends there in the mode of the bar, and a chip under the pointer wins. A drag brought back onto the handle, or onto the pill off the chips, is given up (nothing goes to the edge a corner handle sits next to). **Under the bar no edge is aimed at**: the pill and the handle are surfaces of the controller (`drag.registerSurface`), so while the pointer is over them the edge they cover does not glow, no tick is played, and the neighbouring screen does not see a card come that a release there would not send (the spatial controller is given those positions with `aim: false`; one that does not know the option keeps previewing to the neighbour, the rest holds). Beside the bar the same edge aims and sends as usual. `MHandoffHandle` takes the same two props.
- In the flow the bar takes the room of its handle only: the pill is drawn over what is beside it and pushes nothing. It never gets wider than the room up to the edge of the window, and under `compactBelow` px of room (520) the modes show their icon only.
- More screens than the pill has room for (a phone, three screens): the chips first give up room (down to the icon and a few letters), then the row scrolls and fades at the end that hides chips (`data-more` on `.mh-band__chips`: `none`, `start`, `end`, `both`). A touch pans it, a mouse wheel turns it, the keyboard brings the focused chip into view, and during a drag the pointer held near a faded end turns it until the last chip shows. A chip scrolled out of sight is never under the pointer: the mode chip that stands there is.
- Keyboard: as the band and the mode chips (the first screen takes the focus when the bar is opened without a drag; arrows, Home / End; the modes are a radio group; Escape gives the focus back to the handle).
- Style: `--mh-bar-pad` (4px), `--mh-bar-chip-h` (44px), `--mh-bar-border` (the pill's border; the fill colour by default), `--mh-handle-size` (48px) and `--mh-handle-w` (the handle's width, its size by default: a larger value makes it a pill). The open bar is at `--mh-z` + 2, above the dragged card when they share a stacking context.
The pieces can be used apart: `<MHandoffTargets inline>` and `<MHandoffActions inline>` are the two rows of the pill.

`MHandoffActions` can also be used without `MHandoff`, sharing a controller through the `drag` prop. The hold is `createDwell({ holdMs, reduced, onHold })` / `useDwell`: `{ id, progress }` plus `enter(id)`, `leave(id)`, `cancel()`, `reset()`; the completion is one timer (it does not wait for `requestAnimationFrame`).

## Saying why a send failed

`TransferEventLike.message` (optional) is free text the library or the app put on a failed `transfer` (for instance the message of
an error the app's own `serialize` threw). `MHandoffNotice` and `MHandoff` take `explain: (e: TransferEventLike) => string | null | undefined`,
called for each failure the notice would show (role `source`, a reason, not `cancelled`). A non-empty string is shown as is (no
`{name}` filling) instead of the reason's text; null, undefined or '' keeps the default text. Without the prop nothing changes.

```vue
<MHandoff :handoff="handoff" :explain="(e) => (e.reason === 'failed' ? e.message : null)" />
```

`message` can be a technical string (an error's text, in the library's language), so the app chooses when to show it: here only
for the `failed` reason, and the other reasons keep their plain sentence.

Texts follow the language and are replaceable: `provideMHandoffTexts({ sendTo: 'Send to {name}' })` or the `texts` prop (`MHANDOFF_DEFAULT_TEXTS`;
`{name}` is the screen's name). Keys: `handleLabel`, `bandLabel`, `sendTo`, `copyTo`, `modeLabel`, `modeMove`, `modeCopy`, `bridgeMark`,
`stateSending`, `stateDone`, `stateFailed`, `actionsLabel`, `actionCopy`, `actionMove`, `sent`, `copied`, `received`, `failNoView`, `failNoTarget`, `failRefused`, `failTimeout`,
`failUnsupportedKind`, `failFailed`, `failTooBig`, `failBusy`. `playground/` has a `?handoff=1` page over a fake handoff.

## Dragging to a screen edge

What a person sees when a view is dragged to the edge of the screen where another screen is placed (the spatial part of
`gesture-os/handoff`: `HandoffSpatial`, `trackHandoffSpatial`). The reference is the AirDrop animation of iOS 17: a glow that
swells on the edge as the card approaches, a ripple that crosses BOTH screens at the moment of passing, a short sound, a
vibration on a phone. The transfer reads as one gesture visible on the two screens. Same rules as the rest of `mastok/handoff`:
plain objects in, nothing imported from gesture-os (`HandoffSpatialLike`, `AimLike`, `IncomingLike`, `NeighbourLike`,
`ReceivedEventLike`: a fake works), `--mh-*` variables.

```vue
<MHandoff :handoff="handoff">                           <!-- the band of chips and the notices stay the base mechanism -->
  <MHandoffSpatial :handoff="handoff" :spatial="spatial" ref="sp" :image="thumb">
    <MyView />                                          <!-- the view: it arrives and ripples -->
  </MHandoffSpatial>
</MHandoff>
```
```ts
// the handle is a layout item with `drag: true` (`MHandoffHandle` feeds the chips only): ONE subscription feeds the edges AND the chips (use it INSTEAD of bindLayoutDrag)
onScopeDispose(bindLayoutSpatial(layout, 'send', spatial, () => sp.value?.host, drag))
```

| Piece | What it is |
| --- | --- |
| `MHandoffSpatial` | all of it for one host: card + edges + ripple + arrival + feedback. Props `handoff`, `spatial` (required), `texts`, `color`, `distort`, `sound`, `vibrate`, `volume`, `feedback` (false: no sound and no vibration, the one switch), `cardSize`, `image`, `reduced`. Slots: default (the view: the arrival and the distortion apply to its wrapper), `card` (custom card). Expose `host`, `feedback`. The host is the positioned box of the component (100% of its parent): the controller's coordinates are relative to it. |
| `MHandoffCard` | the card under the pointer (source). Shown from the first `aim` to the end of the drag, follows `aim.at` by writing one `transform` (no re-render per move), tilts with the velocity, a Lucide `copy` badge in copy mode. A drop that sent: it shrinks and fades through the edge. A null or failed drop, a cancel (Escape, lost focus): a damped spring (about 300 ms) brings it back to the grab point. Props `spatial`, `image`, `size` (160; the height follows the host's aspect ratio), `reduced`. |
| `MHandoffEdges` | the four edge glows, on both sides. Source: while a drag is on, an edge with an **online** neighbour shows a faint mark over the span that touches it; the aimed edge glows around `aim.pos`, as strong as `aim.progress`, with "Vers {name}" above the card. Target: on `incoming`, my edge glows at `incoming.pos` and the incoming card (the thumbnail or a plain card, the sender's name, a copy badge) peeks in with `incoming.progress`. Props `spatial`, `color`, `texts`, `drag`, `reduced`. |
| `MHandoffRipple` / `rippleFrom(el, opts)` | the wave. On the source when the view leaves (from the aimed edge and position), on the target when one arrives (from `received.via`, else from the centre: a chip send). Props `spatial`, `handoff`, `distort`, `color`, `duration` (900), `content`, `reduced`; `rippleFrom(el, { edge, pos, color, duration, distort, reduced, content })` returns `{ cancel(), finished }`. |
| `MHandoffArrive` / `useHandoffArrival(handoff, host, opts)` / `playArrival(el, via)` | the entry: on `received` the view grows from the point of passage (scale, a little translate, border radius; 450 ms, ease-out), then the ripple. No `via`: a fade and a scale from 0.96. |
| `handoffFeedback(opts)` / `bindHandoffFeedback(fb, { spatial, handoff, drag, muted })` | the sound and the vibration (below). |
| `bindLayoutSpatial(layout, itemId, spatial, host, drag?)` | feeds the controller from the same `<item>:drag` stream as `bindLayoutDrag`, in host px (the layout speaks client px). |
| `createSpring`, `runSpring`, `shouldDistort`, `useReducedMotion`, `watchSpatialDrag` | the small parts, exported for apps that draw their own. |

**With `MHandoff`.** The band stays the base mechanism: a drag opens it, as before. Put `MHandoffSpatial` in its slot; the pieces
find the band's controller (or take it with `drag`). One rule: **a pointer over a chip wins**. The edges do not aim and no tick
is played while it is over a chip (a target chip of the band or a mode chip) or over a surface the controller knows (`drag.registerSurface`: the pill and the handle of `MHandoffBar` register themselves; an app's own bar can), `bindLayoutSpatial` gives the spatial controller those positions with `aim: false` so the neighbour sees no card come, and on release `bindLayoutSpatial` cancels the spatial
drag and lets the chip act (a target chip sends, a mode chip chooses its mode and the band stays open; on a surface off the chips nothing is sent); released
anywhere else, the band closes without sending and the spatial controller decides (sent when released on, or thrown towards, an edge
with a screen behind it). **One mode for both**: with the band's controller, `bindLayoutSpatial` gives the spatial controller
`drag.mode` (the mode chosen with the mode chips or the band's switch, `copy` while Alt is held), so a view dropped on an edge is
copied or moved exactly as one dropped on a chip; without a controller Alt alone decides. The controller emits `aim: null` then `drop` in the same tick on a release and only `aim: null` on a
cancel: the pieces read an `aim: null` with no `drop` as a cancel. `bindLayoutSpatial` also cancels on Escape and on a lost focus
while a drag is on.

**Sound and vibration.** `handoffFeedback({ sound, vibrate, volume })` returns `{ aimed, armed, picked, sent, received, cancelled, set, dispose }`.
The sound is synthesized with the Web Audio API (no file): two soft sine tones of about 250 ms, gliding up when a view leaves,
down when one arrives; `aimed`, `armed`, `picked` and `cancelled` make no sound. The audio context is created on the first user gesture on the
page (before it, nothing sounds) and nothing throws where audio is missing or refused. `navigator.vibrate`: 8 ms when an edge
with a screen becomes the aimed one, 14 ms on send, 16-40-16 on arrival, 6 ms on a cancel, 5 ms (`armed`) when the pointer comes onto a mode chip that would change the mode and 12 ms (`picked`) when the mode changes. A vibration is not even tried before the first user gesture where `navigator.userActivation` says so (browsers refuse it and log a warning). `bindHandoffFeedback(fb, { drag })` ticks the mode chips from the shared controller (`MHandoffSpatial` passes the one of `MHandoff`): while `drag.active`, `armed` when `drag.overAction` becomes a mode other than `drag.mode`, `picked` when `drag.mode` changes. Defaults: both on, volume 0.4. In
`MHandoffSpatial`: `:sound`, `:vibrate`, `:volume`, and `:feedback="false"` turns both off at once. Reduced motion does not
silence the sound (it is not motion); turn it off with those props.

**Reduced motion.** Under `prefers-reduced-motion` (or `reduced` on a piece, which wins) nothing travels or grows: the card
does not tilt or fly, it fades in place; the glow only fades; the incoming card fades in at its edge; the ripple is a soft wash that
fades at the point of passage; the view fades in; no distortion.

**Cost.** Everything moves with `transform` and `opacity` (rings and glows are composited; the pointer is followed by writing a
transform, the glows by writing CSS variables). Two exceptions: the arrival animates `border-radius` for 450 ms (paint only, no
layout), and **`distort`**: an SVG `feTurbulence` + `feDisplacementMap` filter on the view for about 900 ms, its `scale` driven
from `requestAnimationFrame`. A browser rasterizes an SVG filter on the CPU, every frame, over the whole view: cost grows with
its area. `distort="auto"` (default) skips it under reduced motion, on 4 cores or fewer (`navigator.hardwareConcurrency`),
on a coarse pointer (most phones and tablets) and with `saveData`; `'on'` ignores those low-power hints but never reduced motion;
`'off'` never. The filter is on the view's wrapper, never on the card or the glows, and is removed afterwards.

Styling: `--mh-glow` (the colour; default `--primary`, or the `color` prop), `--mh-glow-size` (120px), `--mh-in-w` (132px, the
incoming card), `--mh-label-gap` (84px), `--mh-card-radius` (14px), `--mh-z` (40); the surfaces read `--card`, `--border`,
`--foreground`, `--muted`, `--primary-foreground`, `--glass-shadow`. Texts (end of `MHandoffTexts`): `edgeTo` ("Vers {name}"),
`incomingMove` ("{name} envoie une vue"), `incomingCopy` ("{name} copie une vue"). When what comes is a note (`kind: 'note'`), the caption is `incomingNoteMove` ("{name} envoie une note") or `incomingNoteCopy` ("{name} copie une note"). The glow positions use container query units
(`cqh`, `cqw`); a browser without them places the glow with `top` / `left` instead. `playground/` has a `?spatial=1` page: two fake
screens side by side wired to each other in memory, with switches for sound, vibration, distortion and reduced motion.

## Pairing by dragging across

`MHandoffPairing` is the card a person sees while two screens are being placed side by side by dragging a view out of one and
into the other (the pairing of `HandoffSpatial` in gesture-os). Both screens receive the same proposal and either can answer. The
card says "Placer « Écran B » à droite de cet écran ?" (left, right, above, below, by where the other screen would sit), draws both
screens to scale in a small plan with this one highlighted and the shared seam, notes which screen already on the plan would move,
shows a thin countdown (15 s by default) and has "Accepter" and "Refuser". After an answer it confirms for about 2 s ("Écrans
placés" / "Placement refusé"); an expiry just goes away. While a drag has left through an edge with nobody behind it and no proposal
is open, a hint chip near that edge says to continue on the other screen. It sits near the edge where the other screen would be,
never takes the focus (a `role="status"` line announces it), Escape declines from inside the card, the buttons are 44 px tall, and
under reduced motion it only fades. Nothing is imported from gesture-os (`PairingSpatialLike`, `PairingProposalLike`,
`PairingEventLike`): an object with none of the pairing members (an older library) shows nothing and throws nothing.

```vue
<script setup lang="ts">
import { watchEdgeEntries } from 'gesture-os/handoff'   // the app hands it over: Mastok cannot import it
</script>
<template>
  <!-- `entries` is called with the host element and `spatial` on mount and when `spatial` changes; its cleanup runs on change and unmount -->
  <MHandoffSpatial :handoff="handoff" :spatial="spatial" :entries="watchEdgeEntries" :pairing="true">
    <MyView />
    <template #pairing="{ proposal, other, side, remaining, accept, decline }">...</template>   <!-- optional: your own card -->
  </MHandoffSpatial>
</template>
```

| Piece | What it is |
| --- | --- |
| `MHandoffSpatial` (pairing props) | `entries(el, spatial)`: where to attach the entry watcher; `pairing` (default true): renders the card (nothing when `spatial` has no pairing). Slot `pairing` replaces the card and gets the state below. |
| `MHandoffPairing` | the card alone. Props `spatial`, `ttl` (15000), `hint` (true), `placement` (`'left' \| 'right' \| 'top' \| 'bottom' \| 'center'`, default: the edge where the other screen would sit), `texts`, `reduced`. Emits `accept` (id), `decline` (id), `end` (`'accepted' \| 'declined' \| 'expired'`). Default slot replaces the card and the hint. |
| `useHandoffPairing(spatial, { ttl, window, outcomeFor, now, every })` | `proposal` (starts as `spatial.pairing`), `me`, `other`, `side` (the edge of THIS screen where the other one would sit), `moved`, `remaining` (1 to 0), `outcome` (cleared after `outcomeFor`, 2000 ms), `exit` (the last exit, for `window` ms, 2500), `accept()`, `decline()`. `spatial` can be an object, a ref or a getter. |

Two names that only differ by their end ("Chrome sur Mac · 4F2A" / "· 91C7") are listed under the plan with that end kept (the beginning takes the ellipsis), and the plan's own labels keep it too: see `splitNames` below. Texts (end of `MHandoffTexts`): `pairTitleRight`, `pairTitleLeft`, `pairTitleTop`, `pairTitleBottom` (`{name}` is the other screen), `pairMovesSelf`, `pairMovesOther` (`{name}`), `pairAccept`, `pairDecline`, `pairAccepted`, `pairDeclined`, `pairHint`. Styling: `--mh-pair-w` (300px, the card), `--mh-pair-plan-h` (96px), `--mh-fill`, `--mh-ok` (the seam), `--mh-edge`, `--mh-z`; the surfaces read `--card`, `--border`, `--foreground`, `--muted-foreground`, `--glass-shadow`. The `?spatial=1` playground page has a button that plays a fake pairing gesture on both screens (the fakes stand in for gesture-os).

## Names shown side by side

`splitNames(names, { tail: 12, start: 4 })` takes the names shown together and returns `{ head, tail }` for each: when a name shares its first `start` code points or more with another one, the `tail` is its differing end (moved back to the start of the word, at most `tail` code points, never cutting an emoji, a joined sequence or a combining mark) and the `head` the rest; a name told apart by its start, a copy of another name, or alone stays whole as the `head`. `splitName(name, names)` does it for one name, and `clipName(split, room)` gives a plain-text version with the ellipsis in the middle ("Chrome sur M…· 4F2A") for an SVG. `MHandoffPairing` (names under the plan and plan labels), `MHandoffPlacement` (devices and tray) and `MHandoffTargets` (chips) use it: the head truncates with an ellipsis, the tail does not shrink, the element's text and `title` are the full name. Other places that show names side by side (`MBridgePanel`'s nearby list, `MBridgeMark`'s menu) are lists of one column and keep their ellipsis.

## Placing devices

```vue
<MHandoffPlacement :spatial="handoff.spatial" :snap="snap" :self-size="approxSizeMm(innerWidth, innerHeight)" />
```

The plan on which a person places their devices so that edges get neighbours (`handoff.spatial` in gesture-os), a scaled 2D plan of
DOM rectangles in approximate millimetres. It reads a plain `SpatialLike` (`arrangement()`, `place(rect, device)`, `unplace(device)`,
`screens()`, `on('arrangement' | 'screens')`).

- Each known device is a rectangle with its name and a form icon (`screen.form`, `meta.form`, `formOf`, else from the size). Placed ones
  sit at their rect, scaled to fit with a zoom that holds everything (it refits only when a rectangle leaves the view, and after a
  drag); the others wait in the tray **Non placés** and are dragged onto the plan with a default size (`defaultSize(screen)`, else 300 x
  190 mm, and for this device `selfSize`). This device is marked "Cet écran"; offline devices are dimmed ("Hors ligne").
- **Dragging** (pointer events with capture: mouse, pen, touch) moves a rectangle through `snap` (the library's pure `snap`; without
  it a built-in edge snap), so edges touch and never overlap; `spatial.place(rect, device)` is called **once, on release**. Dropping on
  the tray, the remove button on the selected rectangle, or Delete call `spatial.unplace(device)`. Escape cancels a drag.
- **Keyboard**: a rectangle is a focusable button; arrows move it by 10 mm (Shift: 1 mm; never through a neighbour), Delete unplaces it,
  Enter on a device of the tray places it to the right of the others. Every change is read out in a `role="status"` line:
  "{name} : à droite de {other}" (also "à gauche de", "sous", "au-dessus de"), or "sans voisin".
- Edges that touch (within 1 mm and sharing at least 1 cm) are drawn as a highlighted **seam**. The selected rectangle has width and
  height fields (cm). **Réinitialiser** unplaces everything after an inline confirmation.
- The plan follows the `arrangement` and `screens` events live (another screen may edit it: last change wins; the view stays still
  during a drag). Props `spatial`, `texts`, `snap`, `defaultSize`, `selfSize`, `formOf`, `height` (340px); emits `place`, `unplace`.
  Texts: `provideMPlacementTexts` / `texts` (`MPLACEMENT_DEFAULT_TEXTS`), keys `label`, `planLabel`, `trayLabel`, `trayEmpty`, `selfMark`,
  `offlineMark`, `deviceHint`, `trayHint`, `placed`, `notPlaced`, `remove`, `sizeLabel`, `widthLabel`, `heightLabel`, `unitCm`, `reset`,
  `resetAsk`, `resetConfirm`, `resetCancel`, `seamLabel`, `announce`, `announceAlone`, `announceRemoved`, `rightOf`, `leftOf`, `below`,
  `above`. Variables `--mh-fill`, `--mh-ink`, `--mh-seam` (the seam, `--chart-2`), `--mh-bad`, `--mh-device-border`, `--mhpl-grid`.
  `playground/` has a `?placement=1` page over a fake spatial.

## Cursor crossing (experimental)

What a person sees when their **mouse** leaves for a neighbour's screen: push it against the edge that touches that screen, and
it shows up there as a named, coloured cursor that drives it. `gesture-os` does the crossing (capture, network, the clicks on
the other side) and draws nothing; `MCrossing` draws it. Mouse only, and the API may still change.

Like the rest of `mastok/handoff`, nothing is imported from gesture-os: `CrossingLike` (`state`, `edge`, `away`, `dwell`,
`guests()`, `back()`, `on()`) is declared here, so a fake works.

```vue
<MCrossing :crossing="crossing" />          <!-- once per page: fixed over the whole viewport -->
```

With gesture-os, from the gesture-os release that brings it (not published when this was written, so this wiring is not
checked against it):

```ts
import { attachCursorCrossing, createCursorCrossing } from 'gesture-os/handoff'

// `spatial` is the page's HandoffSpatial: it says which screens the edges lead to
const crossing = createCursorCrossing({ transport, spatial, size: () => ({ width: innerWidth, height: innerHeight }) })
const binding = attachCursorCrossing(crossing)   // mouse listeners, Pointer Lock, one air pointer per guest
onScopeDispose(() => { binding.destroy(); crossing.destroy() })
```

What it draws:

- **The screen the mouse leaves**: a glow on the edge that follows the pointer and grows towards it, with "Vers {name}" and an
  arrow pointing out. While the dwell runs, a thin line fills over `crossing.dwell`: `CrossingEdgeLike.dwelling` says so (the
  dwell runs, or is over and the crossing waits for the lock or a click). It is optional: without it the line follows
  `against`, which only says that the cursor touches the edge. If the browser wants a click before the mouse
  can be captured (`blocked`), the label says "Cliquer pour passer sur {name}" and pulses once. Once the mouse is away, a note
  on that edge says where it is and that Escape brings it back (`role="status"`).
- **The screen it arrives on**: each guest's cursor, drawn by `MPresenceCursors` (the same arrow and name label as
  [presence](presence.md), pressed state included).

The overlay takes no pointer events, is not reached by an air pointer, and nothing in the page moves. With reduced motion
nothing travels, grows or fills: it all only fades.

| Prop | Default | What it does |
| --- | --- | --- |
| `crossing` | `null` | The `CrossingLike`; nothing is drawn without one. |
| `fixed` | `true` | Fixed over the viewport. `false`: absolute over the nearest positioned parent (guests stay in viewport px: they are converted). |
| `cursors` | `true` | Draw the guests. |
| `hint` | `true` | Draw the edge hint. |
| `notice` | `true` | Draw the "your cursor is on …" note. |
| `color` | theme primary | The colour of the hint. |
| `texts` | | Partial texts. |
| `reduced` | follows the system | Force reduced motion on or off. |

Slot `cursor` (`{ guest }`) replaces the arrow and label of one guest; the pressed state is `data-down` on the `.mp-cursor`
around it.

Texts: `edgeTo` ("Vers {name}" / "To {name}"), `crossingClick`, `crossingAway`, `crossingBack`, through
`provideMHandoffTexts` or the `texts` prop. CSS variables: `--mx-glow` (the hint's colour), `--mx-glow-size` (120px, how far
the glow reaches into the screen), `--mx-label-gap` (28px, between the pointer and the label), `--mx-z` (70).

`useCrossing(crossing)` gives `state`, `edge`, `away` and `guests` as shallow refs for a drawing of your own, and
`crossingPresence(crossing)` gives `{ presence, map, destroy }` to hand to `MPresenceCursors` directly. `playground/` has a
`?crossing=1` page: two screens in one page over a fake crossing that takes a real Pointer Lock.

## Bridges to another account

Connecting the screen of another account is documented in [bridges](bridges.md).

## Sticky notes

Notes that travel between screens are their own entry: [`mastok/notes`](notes.md).
