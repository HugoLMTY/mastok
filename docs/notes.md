# Sticky notes (`mastok/notes`)

Post-its that float over the pages of an app: written or drawn on, pinned where they belong, sent to another screen and
answered. A **sub-entry** over `createNotes` of `gesture-os/handoff`, which owns the notes, their limits and how they
travel; mastok draws them. It needs a gesture-os that exports `createNotes`.

The module imports nothing from gesture-os: it takes a `NotesLike`, which the real instance satisfies.

## Wiring

```ts
import { createHandoff, createNotes } from 'gesture-os/handoff'
import { notesLocalStore, notePreview } from 'mastok/notes'

const handoff = createHandoff({ transport })
const store = notesLocalStore()
const notes = createNotes({ handoff, store, preview: (note) => notePreview(note) })
void store.adopt(notes)                      // the notes of the tabs that were closed
```

```vue
<MNotes ref="layer" :notes="notes" :page="page" :handoff="handoff" />
<MHandoffBar :handoff="handoff" :notes="notes" @note="(n) => layer.focus(n.id)" />
```

`MNotes` needs no other component. `page` is whatever names the page the app shows (a route name): pinning a note sticks
it on that page, and it is shown only there. A note pinned with no page is shown everywhere and does not move.

## Components

| Component | What it is |
|---|---|
| `MNotes` | The layer. Props `notes`, `page`, `handoff` (follows the screens, so that Send dims when there is none), `spatial`, `host` (draw inside a positioned element instead of the window), `fx` (how a note comes in and goes out: `true`, the default, draws among every effect of [`mastok/fx`](fx.md); a list of their ids keeps only those; `false` is a fade with a slight zoom), `reduced`, `texts`, `handoffTexts`. Events `received`, `sent`, `refused`. Exposes `add(init?)` (makes a note, focuses its text) and `focus(id)`. |
| `MNote` | One note, placed by its parent. `MNotes` draws them. |
| `MNoteButton` | "New note", to put anywhere. Props `notes`, `texts`; event `note`. `MHandoffBar` draws it when given `notes`. |

`useNotes(notes, handoff?)` gives `list`, `targets`, `refreshTargets()`, `received` and `refused` as refs.

A note carries its own buttons: pin, draw (then undo and erase), close, send, and reply when it came from another screen.
Its header is the handle to move it. The text is plain text, never HTML. A press on a note gives it the focus (the card,
or the text field where the field is what is pressed or already has it), without scrolling the page: the shortcuts of the
app under it then do not act on what had the focus before, and drawing with a finger brings up no virtual keyboard.

The notes a store already holds fade in when the layer appears (no animation under `prefers-reduced-motion`).

## What is said, and where

A note speaks for itself. `MHandoffNotice` shows nothing for a transfer of kind `note`, the chips of `MHandoffTargets` do
not turn to sending or failed, and `MHandoffRipple` plays no wave (on the screen it leaves, the wave is held back only
when the ripple also has the `handoff`, as in `MHandoffSpatial`). The sound and vibration of `handoffFeedback` **do** play
for a note, sent or received: that is intended.

A copy that arrived is said on the note, which stays (`copiedTo`); a note that moved simply leaves. A send that fails is said on the note. With a gesture-os that gives a `code`, the other screen's reason is named (it
already has three notes from this screen, it has 30 notes, the note is too long or too drawn for it, it refused);
without one, the line of the transfer's reason ("sending failed", "timed out"…).

## Sending through an edge

Give `MNotes` the screen-edge controller (`createHandoffSpatial`): dragging a note to the edge of a neighbour sends it
there, with the glow and the card of the handoff. Draw `MHandoffSpatial` as usual. The controller's `size()` must be the
size of the layer (the window, or the `host`).

## Storage

`notesLocalStore({ key?, storage?, session?, locks? })` keeps each tab's notes in `localStorage` under `<key>.<tab>`
(`key` defaults to `mastok.notes`); the tab's id is in `sessionStorage`, so a reload finds them again. Two tabs are two
screens. A duplicated tab starts empty. `adopt(notes)` takes back the notes of closed tabs (it needs Web Locks; without
them it does nothing); what does not fit under the limit of 30 notes stays for a later tab.

## Preview

`notePreview(note, { tint?, ink? })` is a small SVG data URL (the tint, the sketch, the first lines) that the neighbour's
incoming card shows while the note is being dragged towards it.

## Looks and texts

Variables: `--mnote-w`, `--mnote-h` (220 px), `--mnote-tint` (default from `--chart-4` and `--card`), `--mnote-radius`,
`--mnote-z`. Texts: French by default, `MNOTES_TEXTS_EN`, `provideMNotesTexts`, or the `texts` prop. Under
`prefers-reduced-motion` notes fade without moving.
