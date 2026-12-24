# Presence (`mastok/presence`)

What people see of each other on a shared view: cursors, avatars, following, roles, cursor chat and pings.

- [Pieces](#pieces)
- [Places](#places)
- [Names and roles](#names-and-roles)
- [3D views](#3d-views)
- [Cursor chat](#cursor-chat)
- [Pings](#pings)

```ts
import { MPresence, MPresenceCursors, MPresenceAvatars, MPresenceFollowBar, usePresence, usePresencePointer, provideMPresenceTexts } from 'mastok/presence'
```

What people see of each other on a shared view (`gesture-os/presence`): named cursors, the list of participants, following
someone's view, and the three roles (full access, comments, observer) the owner of the session changes live. A **sub-entry**
like `mastok/handoff`: the main entry does not import it. The pieces import **nothing** from gesture-os: they read plain
objects (`PresenceLike`, `ParticipantLike`, `CursorLike`: any object with `self`, `participants()`, `cursor()`, `follow()`,
`setRole()` and `on('participants' | 'cursor' | 'follow' | 'role')` works, a fake included). Mastok draws and calls what you
give it; it opens no transport.

## Pieces

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { createPresence } from 'gesture-os/presence'
import { MPresence, MPresenceAvatars, usePresencePointer } from 'mastok/presence'

const presence = createPresence({ /* transport, identity… */ })
const view = ref<HTMLElement | null>(null)
usePresencePointer(presence, view)                     // publishes MY pointer, 0..1 of the element
</script>

<template>
  <MPresenceAvatars :presence="presence" />            <!-- anywhere: the row of avatars and their menu -->
  <div ref="view" style="position: relative">          <!-- the cursors and the banner are absolute in the nearest positioned ancestor -->
    <MPresence :presence="presence" />
  </div>
</template>
```

| Piece | What it is |
| --- | --- |
| `MPresence` | cursors + follow banner, and the texts provided to every presence piece below it. Props `presence` (required), `texts`, `space`, `canvas` (a `PlaceCanvasLike`: see [Places](#places)), `map`, `hideAfter`, `followPlacement` (`'top'` \| `'bottom'`, default `'top'`), `chat` (a cursor chat: bubbles on the cursors and an `MCursorChat`), `chatShortcut`, `chatDisabled`, `pings` (a pings object: marks on the view, see [Pings](#pings)), `pingShortcut`, `pingMiddleClick`, `pingModClick`, `pingDisabled`; event `ping-pick`. Methods `refresh()` (the cursors' and the pings'), `openChat(at?)`, `ping(at?)`. Default slot. |
| `MPresenceCursors` | the overlay (`position: absolute; inset: 0; pointer-events: none; aria-hidden`): one named cursor per other participant that has one, an arrow in the participant's colour (Lucide `mouse-pointer-2`) and a label in black or white, whichever reads better on that colour. Positions are written straight to the elements from the `cursor` event (at most one `transform` per frame; the list does not re-render per move), eased by an 80 ms transition (none under reduced motion); a pressed look while `down`; a fade in and out. Props `presence`, `chat` (see [Cursor chat](#cursor-chat)), `map` (`(cursor, { width, height }) => { x, y, dim? } \| null`, given the whole cursor (`x`, `y`, `z`, `space`, `down`); default `x * width`, `y * height`; null hides that cursor; `dim: true` keeps it in place but dimmed, `data-dim`: the arrow at 55 % drawn empty with a dashed outline, the label at 70 % on a pale opaque ground of the person's colour with dashed border and `--foreground` text, 150 ms, none under reduced motion; `MPresencePings` takes the same `map` and dims its ring, dot and label), `space` (only the cursors of that `space` or of a sub-space `space/…` (`spaceMatches`, `isSubSpace`), or without one), `hideAfter` (ms; a cursor that has not moved fades out and comes back with its next move; 0, the default, keeps it). The arrow's tip is on the cursor's point. Near the right or bottom edge of the overlay, a label or bubble that would pass it goes to the left of the arrow or above it (`data-side="left"`, `data-above` on `.mp-cursor`; measured once per name or message change; the change glides in 150 ms, none under reduced motion). Method `refresh()`: places every shown cursor again with the current `map` at once, without gliding (see *3D views*). Slot `cursor` (`{ participant }`) replaces the arrow and label. |
| `MPresencePings` | the pings overlay (`position: absolute; inset: 0; pointer-events: none`; only the marks and chips take the pointer). See [Pings](#pings). Props `presence`, `pings`, `map`, `space`, `placement` (`'bottom'` \| `'top'`), `shortcut` (default `'!'`), `middleClick` (default true), `modClick` (default true), `disabled`, `texts`. Event `pick` (the `PingLike`). Methods `refresh()`, `ping(at?)`. |
| `MCursorChat` | MY cursor message, Figma style: `/` with the pointer over the view opens a small input at the pointer; what is typed goes live to everyone (`chat.type`), Enter sends it (`chat.send`; it stays a few seconds, then goes), Escape takes it back (`chat.clear`), a blur sends or clears. Put it in the same positioned container as the cursors (an overlay: `inset: 0`, `pointer-events: none`, only the input takes the pointer; `MPresence` draws it for you when given `chat`). Props `chat`, `presence` (optional, colours my bubble with `presence.self.color`), `shortcut` (default `'/'`; `false`: no key), `disabled`, `texts`. Methods `open(at?)` (`at` in px from the overlay's corner; else the last pointer position, else the centre; for touch or an app's own shortcut) and `close()`. The key opens it only with the pointer inside the container, no Ctrl / Meta / Alt, not composing or repeated, not already handled, and not from an editable target; every keydown inside the input stops propagating, so the app's own shortcuts never fire while typing. 16 px text (no zoom on iOS), `maxlength` = `chat.maxLength`. After Enter my sent message is drawn at my pointer until it goes. The bubble follows the pointer with the cursor labels' offset and flips near the right / bottom edge; fade only under reduced motion. |
| `MPresenceAvatars` | round, overlapping avatars (initials on the participant's colour; me first, with a ring), `max` of them (5) then a "+N" chip that opens the rest. Each is a button named "{name}, {role}" (`participantLabel`, see [Names and roles](#names-and-roles)) with marks: a crown (owner), a link (`kind: 'bridge'`, another account), a speech bubble (comments) or an eye (observer); they are described by `aria-describedby`, not part of the name. A ring shows whom I follow, a dot who follows me. Activating someone else's avatar opens a menu (`role="menu"`; arrows, Home, End, Escape giving the focus back, a press outside closes): "Suivre" / "Ne plus suivre" (`presence.follow`) and, when I am an owner, the three roles as `menuitemradio` (`presence.setRole`). My own avatar opens nothing. Props `presence`, `canvas` (only the people who show that canvas: see [Places](#places)), `max`, `size` (px, default 36; 44 at least on touch screens), `texts`, `roles` (see [Names and roles](#names-and-roles)). |
| `MPresenceFollowBar` | `role="status"`: while I follow someone, a slim banner in their colour, "Vous suivez {name}" and an "Arrêter" button (`presence.follow(null)`); while others follow me, a discreet line ("{name} vous suit", "{n} personnes vous suivent"). Absolute in the nearest positioned ancestor. Props `presence`, `placement` (`'top'` \| `'bottom'`), `texts`. |
| `usePresence(presence)` | `{ participants, self, others, following, followers, role }`, reactive, unsubscribed with the scope (or when the presence changes). Cursors are not in it: they move too often; listen to the `cursor` event. `presence` may be a ref or a getter. |
| `usePresencePointer(presence, el, opts?)` | publishes MY pointer from an element: `pointermove` / `pointerdown` / `pointerup` give `presence.cursor({ x, y, down, space })` in 0..1 of the element's box (clamped), `pointerleave`, `pointercancel` and a hidden page give `presence.cursor(null)`; a touch counts only while it touches. `opts.space`, `opts.map(event, box)` (`{ x, y, z?, space? }` or null; a finite `z` is published, a `space` from `map` wins over `opts.space` for that event; null publishes nothing), `opts.hideOnNull` (default false: when `map` gives null while a cursor is shown, send `presence.cursor(null)` once, not again until a point is published). Returns a stop function; cleaned up with the scope. |
| `participantLabel(p)` | the name to show for a participant (see [Names and roles](#names-and-roles)). |
| `readableInk(color)`, `initials(name)` | the black-or-white choice (highest WCAG contrast; a colour it cannot parse gives white) and the avatar letters. |

## Places

`createPlaces` (`gesture-os/presence`) answers "who is looking at the same thing as me?". A **canvas** is a
surface with a stable id: a page (`page:<id>`), an application (`app:<id>`), or a view the app declares itself (`canvas:<id>`), and a cursor
carries the `space` of the canvas it is on. Mastok reads it through two structural types, imported from nothing:

| Type | Members | Is a gesture-os |
| --- | --- | --- |
| `PlacesLike` | `place()`, `placeOf(id)`, `together(id)`, `here()`, `space(place?)`, `on('place' \| 'here')` | `Places` |
| `PlaceCanvasLike` | `id`, `space`, `shown`, `here()`, `on('here' \| 'shown')` | `PlaceCanvas` |
| `PlaceLike` | `page`, `app`, `canvases`, `at?` | `Place` |

- `MPages`, `MAppStage` and `MPagesNav` take `places` (see [Pages](pages.md) and [Apps](apps.md)): they draw the others' cursors page by page and application by application.
- For an app that declares its own canvases (`places.canvas('view3d')`, no `pages` nor `apps`), `MPresence` and `MPresenceAvatars` take **`canvas`**:
  `<MPresence :presence="presence" :canvas="view3d" />` draws only the cursors, pings and chat messages whose `space` is `canvas.space`
  (the `space` prop wins when both are given), and `<MPresenceAvatars :presence="presence" :canvas="view3d" />` lists only the people who show it
  (`canvas.here()`, kept up to date by `canvas.on('here')`; a person who does not show it is not listed, nor am I when I do not). Without `canvas`
  nothing changes.
- The `*Like` types are **not** checked against gesture-os by the CI (see [Type checking](../CONTRIBUTING.md#type-checking)).

## Names and roles

`ParticipantLike.name` is what a screen says about itself, so it can be anything. `ParticipantLike.user` (optional) is the
account's display name as the app's server vouches for it (stamped by the relay, never taken from a screen).
`participantLabel(p)` gives `p.user` (trimmed; a blank one is ignored) for another account (`kind: 'bridge'`), else `p.name`: the
screens of my own account (`kind: 'own'`) are the same person, so their screen name stays the useful label. The avatars (initials,
accessible name, menu label, the overflow list), the cursor labels and both texts of the follow bar use it. The avatar menu has no
header naming the person, so there is no second line for the screen name. The helper is exported for an app that writes its own line.

An owner sees every role as a radio item for another participant. An app that supports fewer (say it keeps the guests of another
account read-only) passes `roles` to `MPresenceAvatars`: a list, or `(participant) => list`. Only those are offered, in the order
full, comment, observer (unknown values and duplicates dropped); with fewer than two left for a participant the role group is not
drawn for them (the rest of the menu, "Suivre" included, stays), and a click on a role outside the list does nothing. Default: the three.
`MPresence` draws no avatars itself, so it has no `roles`; give it to the `MPresenceAvatars` you place in its slot.

```vue
<MPresenceAvatars :presence="presence" :roles="(p) => (p.kind === 'bridge' ? ['observer'] : ['full', 'comment', 'observer'])" />
```

## 3D views

A cursor may be a point in space: `CursorLike` has an optional `z` (a finite number) and `space` names the frame. The sender
publishes the 3D point under its pointer and every receiver projects it with its own camera, so all screens point at the same
place of the model. `PresenceLike.refresh?()` (about who is let into a session) is optional and nothing here calls it.

```ts
// publishing: the point of the model under my pointer, nothing when the pointer is over nothing
usePresencePointer(presence, el, {
  map: (e) => (hit ? { x: hit.x, y: hit.y, z: hit.z, space: 'world' } : null),
  hideOnNull: true, // over nothing: hide my cursor for the others, once
})
```

```vue
<!-- showing: my own projection; null (behind the camera, off screen) hides that cursor -->
<MPresenceCursors ref="cursors" :presence="presence" :map="(c) => (c.space === 'world' ? project(c) : null)" />
```

```ts
// the camera moved, no cursor message came: place the cursors again (cheap enough for every frame)
cursors.value?.refresh()
```

`refresh()` puts each cursor AT its newly projected place at once and cuts a glide in flight (an orbit would otherwise make
every cursor lag by the glide's 80 ms); a cursor `map` gives null for hides, and shows again without gliding in. `MPresence`
passes `map` through and exposes the same `refresh()`.

Styling: CSS variables with the `--mp-` prefix, over the anubis-ui theme variables (with fallbacks): `--mp-z` (30), `--mp-glide`
(80ms, the cursor easing), `--mp-edge` (12px, the banner's distance to the edge, plus the safe area), `--mp-overlap` (0.28, the
avatars' overlap as a share of their size), `--mp-gap` (the avatar's outline, `--card`), `--mp-self-ring` (`--foreground`),
`--mp-follow-ring` (`--primary`), `--mp-follower` (`--chart-2`), `--mp-owner` (`--chart-4`), `--mp-more-fill` / `--mp-more-ink` (the
"+N" chip). Each participant's colour comes from `participant.color`. Under `prefers-reduced-motion` nothing glides, slides or
grows (a short fade stays).

## Cursor chat

Press `/` over the view, type, Enter: the text shows next to your pointer on everyone's screen. Mastok reads `createCursorChat` of `gesture-os/presence` through `CursorChatLike` / `ChatMessageLike` and imports nothing.

```ts
import { createPresence, createCursorChat } from 'gesture-os/presence'
const presence = createPresence({ /* … */ })
const chat = createCursorChat({ presence })
```
```vue
<MPresence :presence="presence" :chat="chat" />   <!-- others' bubbles + my input; or MPresenceCursors :chat + MCursorChat :chat -->
```

`MPresenceCursors` (prop `chat`) replaces the name label of a participant who has a message by a bubble in their colour (readable
ink): the name small, the text under it (240 px wide at most, 4 lines), a blinking caret while it is being typed (still under
reduced motion). The messages are kept apart from the cursor list, so a text change never re-renders the list or touches the
positions; a message whose cursor is not drawn is not drawn. A role that may not chat is gesture-os's to refuse (`type` / `send`
give false). Texts: `chatLabel`, `chatPlaceholder`.

## Pings

Press `!` (or middle-click, or ⌘-click) with the pointer over the view: that point is marked for a few seconds on everyone's screen. Mastok reads `createPings` of `gesture-os/presence` through `PingsLike` / `PingLike` / `PingPointLike`
and imports nothing.

```ts
import { createPresence, createPings } from 'gesture-os/presence'
const pings = createPings({ presence })
```
```vue
<MPresence :presence="presence" :pings="pings" @ping-pick="(p) => centreOn(p.at)" />   <!-- or MPresencePings -->
```

A ping on screen is a button with a dot in the author's colour, two rings that pulse out of it and the author's label; it fades
over its last 600 ms and has a 44 px hit area. Clicking it emits `pick` (`ping-pick` from `MPresence`): the app centres its own
view on `ping.at` (Mastok does no camera work). A ping whose point is off screen, or behind the camera (`map` gives null or a
point outside the box), is a chip in a tray at the bottom of the view (`placement="top"` for the top), the 3 newest. The
projection is the cursors' (`map`, `space`, `refresh()` on every camera frame). Triggers: `shortcut` (default `!`, `false` for
none) needs the pointer over the view (`presence.self.cursor`), no Ctrl / Meta / Alt, no repeat, not from an editable target;
`middleClick` pings on a middle click that moves less than 6 px; `modClick` on a ⌘ + click (Ctrl + click off Apple devices,
where Ctrl + click is the context menu; no other modifier, the pointer over the view, not on a control) that moves less than
6 px within 300 ms. The press stays the app's (a ⌘ + drag or a long ⌘ press is not a ping), but the `pointerup` and `click`
that end a ⌘ + click that pinged come with `defaultPrevented`: an app that selects on them reads it and does nothing. The mark
is set by a capture listener on `window`: a listener that was added there before it (gesture-os's gestures, for one) sees the
`pointerup` unmarked, and reads `defaultPrevented` once the event is over (a `setTimeout`) or on the `click`. A role that may not ping is gesture-os's to refuse (`ping` gives
null). Under reduced motion there is no pulse, only a steady ring. Texts: `pingLabel`, `pingOffscreen`.

Texts follow the language and are replaceable: `provideMPresenceTexts({ follow: 'Follow' })` or the `texts` prop (`MPRESENCE_DEFAULT_TEXTS`;
`{name}`, `{role}`, `{n}` are replaced). Keys: `groupLabel`, `avatarLabel` ("{name}, {role}"), `roleFull` (Accès complet),
`roleComment` (Commentaires), `roleObserver` (Observateur), `ownerMark`, `bridgeMark`, `selfMark`, `followingMark`,
`followerMark`, `moreLabel`, `moreMenuLabel`, `menuLabel`, `follow`, `unfollow`, `roleGroupLabel`, `followBar`, `stop`,
`followedByOne`, `followedByMany`, `chatLabel`, `chatPlaceholder`, `pingLabel`, `pingOffscreen`. `playground/` has a `?presence=1` page over a fake presence (two scripted pointers).
