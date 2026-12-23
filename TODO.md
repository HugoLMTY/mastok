# To do

Known bugs of 0.6.0-rc.7, found while writing the live demos of the docs site. Each one was reproduced in Chromium, unless it
says *read in the code*. The most annoying first.

## Windows and layout

### 1. `MLayoutPanels`: the windows never know the size of their host

- **Seen**: with an `MLayout` and a `panels` zone, a window placed `top-right` shows at the top left, on top of the others. In a
  900 px box, two windows (one `top-left`, one `top-right`) are both at x = 8, y = 8.
- **Expected**: the second one at x = 682.
- **Why**: `MLayoutPanels.vue` wraps the windows in `.ml-panels { display: contents }`. gesture-os takes the parent of the first
  window as the host (`resolveHost`, `gesture-os/panels`), and an element with `display: contents` has no box to measure.
- **Around it**: tell the controller which element bounds the windows, before the layout mounts:
  `panels.setHost(host.value)`. The demos do it (`site/src/demos/layout/data/use-layout.ts`).
- **Fix**: call `setHost` from `MLayoutPanels` with its first ancestor that has a box, unless the app has set one. Fix bug 2 first: this
  one hides it.
- **Test**: two windows, `top-left` and `top-right`, in a sized host: their `x` must differ.

### 2. `keepOut: layoutKeepOut(…)` overflows the stack

- **Seen**: `RangeError: Maximum call stack size exceeded`, in a loop, as soon as the host is measured, the controller has
  `keepOut: (box) => layoutKeepOut(() => layout)(box)` (what [docs/layout.md](docs/layout.md) advises) and a layout window is visible.
- **Why** (from the stack, not yet traced to the end): placing the windows asks for the zones to keep out of, which computes the view of the layout,
  which reads the state of the windows, which places the windows (`autoPositions`).
- **Around it**: leave `keepOut` out. While bug 1 is there, an app that never calls `setHost` does not meet this one.
- **Fix**: most likely in gesture-os: `layout.keepOut()` should use the last computed view, or not read the panels' geometry.
- **Test**: a sized host, `keepOut` as above, one visible window: mounting must not throw.

### 3. `MFloat`: a closed window does not come back with `v-if`

- **Seen**: `<MFloat v-if="open" @close="open = false">`, close with the ✕, then `open = true`: nothing shows.
- **Why**: ✕ calls `panel.hide()`, and the controller remembers the window as hidden after the component is gone. Mounting it again
  does not show it.
- **Around it**: `panels.get('id')?.show()` before `open = true`, or keep the window mounted and call `panel.show()`.
- **Fix, to decide**: show the panel on mount when it was hidden by its own ✕. An app that restores a saved layout with hidden windows must
  still get them hidden, so the two cases have to be told apart.
- **Test**: close, mount again, the window is visible; restore a saved hidden window, it stays hidden.

### 9. `MSpacePage` without a frame: resizing a window is a bit broken

- **Reported** by hand on 2026-12-23, in the playground's space page (`?space=1&air=mouse`, the "Sans cadre" button, which sets
  `frame=false`), on the branch that brings the air pointer. What exactly breaks was not said.
- **Not reproduced**: in headless Chromium at 1280 × 800, with a real mouse and with the air cursor, a window without a frame resizes by its
  right, bottom, left and top edges exactly as with a frame (same sizes, empty console). Not tried: the corners, a touch screen, a window at
  its minimum or maximum size, a window anchored to an edge, a zone or a panel out of its window, the other profiles (tablet, phone, wall).
- **To look at first**: without a frame nothing shows where an edge can be taken (no border, no cursor), and a window whose host draws
  nothing has no bar, so a press meant for an edge may land on the body or on the neighbour.
- **Test**: once the steps are known.

## Handoff

### 4. `MHandoffTargets`: no screen to choose in a narrow host

- **Seen**: at 200 px and under, the band shows only *Move / Copy*. At 240 px, a slice of the first screen's icon. The name is cut until
  about 340 px.
- **Why**: the switch keeps its full width (about 160 px) and the list of screens takes what is left.
- **Around it**: `:mode-switch="false"`, with `MHandoffActions` for the mode.
- **Fix**: under about 320 px, put the switch on its own row, or show it as icons only.
- **Test**: at 200 px wide, one whole chip is visible.

### 5. Escape gives the focus to the wrong handle

- **Seen**: with two handoffs on the page, Escape in the chips of the second one focuses the handle of the first.
- **Why**: `document.querySelector('[data-mh-handle]')` takes the first handle of the document, in `MHandoffActions.vue` (line 144). The same
  line is in `MHandoffTargets.vue` (line 187): *read in the code* for that one.
- **Fix**: remember the element that opened the band, or look inside the same `MHandoff` first.
- **Test**: two handoffs, Escape in the second, the focus is on the second handle.

## Small ones

### 6. `MResizeHandle`: the default label is French in every language

- **Seen**: with `createMastok({ locale: 'en' })`, a handle without `label` is read “Redimensionner”.
- **Why**: the default is written in the props (`MResizeHandle.vue`, line 51) and does not go through the texts.
- **Around it**: pass `label`. `MFloat` is worth checking at the same time.
- **Fix**: no default in the props, and the text from `useMastokLocale`.

### 7. `MHandsPreview`: the hands hardly show without a picture, in a light theme

- **Seen**: with no `image`, white strokes on a pale ground.
- **Why**: the strokes are `rgba(255,255,255,0.85)` (line 179), chosen for a camera picture; without one the ground is 10 % of
  `--foreground`.
- **Around it**: pass an `image`, even a plain dark canvas, as the demo does.
- **Fix**: draw with the colour of `--foreground` when there is no picture.

### 8. A test that depends on the speed of the machine

- **Seen**: `tests/hands.test.ts`, “shows a notice and takes it away”, failed once in a full run on a loaded machine, then passed
  alone three times.
- **Why**: the notice lasts 40 ms and the test looks at it after 30 ms.
- **Fix**: `vi.useFakeTimers()`, or a longer notice.

## Docs

- Events and most slots have no description on the docs site: it reads them from the sources, which have none. Add JSDoc to
  `defineEmits` and `defineSlots`.
- The demos that embed a playground scene (three pages of `mastok/handoff`) show French data in English too.
