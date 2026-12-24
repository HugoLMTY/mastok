# Effects (`mastok/fx`)

Twenty-four ways for an element to come in and to go out, one drawn at random each time.

- [Playing one](#playing-one)
- [What the element needs around it](#what-the-element-needs-around-it)
- [The effects](#the-effects)
- [Decks: random, without repeats](#decks-random-without-repeats)
- [In Vue](#in-vue)
- [Driving one by hand](#driving-one-by-hand)
- [How an effect is made](#how-an-effect-is-made)

```ts
import { playFx, stopFx, prepareFx, createFxDeck, hasFx, fxIds, FX_IDS } from 'mastok/fx'
```

Made for the [sticky notes](notes.md), which use it by themselves, and usable on any block: a card, a toast, a tile.
Plain DOM, no Vue needed, nothing from gesture-os. A **sub-entry** like `mastok/notes`: the main entry does not import it.

## Playing one

```ts
await playFx(el, 'in')                          // a way in, drawn from the page's deck
await playFx(el, 'out', { id: 'plane' })        // this one
await playFx(el, 'in', { speed: 0.5 })          // at half speed

const { id, finished } = await playFx(el, 'out')
if (finished) el.remove()
```

`playFx(el, dir, options?)` resolves with `{ id, finished }` when the effect ends. `finished` is `false` when it was cut
short, by `stopFx(el)` or by another effect started on the same element; the element is then back as it was.

| Option | Meaning |
| --- | --- |
| `id` | The effect to play. Without it, or when it does not exist in that direction, one is drawn from the deck. |
| `deck` | The deck to draw from (see [below](#decks-random-without-repeats)). Default: one deck of every effect, shared by the page. |
| `speed` | `1` by default. `0.5` plays at half speed. |
| `paper` | Where the colour of the paper, the colour of the ink and the corner radius are read: an element, or a selector inside `el`. Default: `el` itself. |
| `reduced` | `true` or `false` decides. Otherwise `prefers-reduced-motion` does. Reduced, every effect is `plain`. |

After a way out that ran to its end, the element is left with `visibility: hidden`, so that nothing flashes before you
remove it. Playing a way in on it shows it again.

## What the element needs around it

- A **positioned parent** (`position: relative`, `absolute` or `fixed`). The props of an effect (a pushpin, a pipe, the
  copies that fall as confetti) are laid in that parent, right after the element, and removed at the end.
- Give that parent `overflow: hidden` if what leaves must be cut at its edge. Several effects end by a fall or a flight
  out of the parent.
- The element should have a background colour (or name its `paper`): the back of a folded sheet, the dust and the paper
  plane are drawn in that colour.

Nothing else is asked of the element. An effect only sets inline styles on it, and empties them when it ends.

## The effects

`hasFx(id, dir)` says whether an effect exists in a direction, `fxIds(dir)` lists those that do, `FX_IDS` lists them all.

| Id | In | Out | What happens |
| --- | :-: | :-: | --- |
| `plain` | ● | ● | A fade with a slight zoom. |
| `pin` | ● | ● | Hangs from a pushpin and swings to rest. The pin is pulled, it drops. |
| `fold` | ● | ● | Folded in two, then in four, and put away. Unfolds to come in. |
| `roll` | ● | ● | Unrolled from the top like a blind, rolled back up. |
| `plane` | ● | ● | Folded into a paper plane that flies off. A plane lands and unfolds. |
| `wind` | | ● | A gust carries it off to the right. |
| `crumple` | | ● | Screwed up into a ball and thrown away. |
| `confetti` | | ● | Bursts into squares of paper that fall. |
| `bounce` | ● | ● | Drops in, squashes, settles. Crouches and jumps away. |
| `blinds` | ● | ● | Six vertical slats turn one after the other. |
| `swirl` | ● | ● | Spun down a drain, or out of one. |
| `genie` | ● | ● | Sucked into a point at the bottom of the parent, like a window going to a dock. |
| `iris` | ● | ● | The circle that closes a cartoon, with its pause before the end. |
| `crt` | ● | ● | Switched off like a cathode-ray tube: a line, then a dot. |
| `warp` | ● | ● | Stretched into a streak and gone. The streak snaps back into shape. |
| `crawl` | | ● | Tilts back and scrolls away into the distance, like an opening text in space. |
| `snap` | | ● | Turns to dust from one side to the other. |
| `rain` | ● | ● | Becomes a dark panel of falling green characters. |
| `beam` | ● | ● | A shimmering column of light; the element fades in or out inside it. |
| `pipe` | ● | ● | A green pipe comes up under it; it slides in, or pops out. |
| `blade` | | ● | A glowing line cuts it slantwise; the top slides off, the rest drops. |
| `lines` | ● | ● | Built from rows that fall in steps. The rows flash and clear from the bottom. |
| `burn` | | ● | Burns away from a corner, with a glowing edge. |
| `comic` | ● | ● | Pops in behind a "POP !" burst. A "PAF !" knocks it off. |

The last twelve nod to films, cartoons and games by their gesture alone: no character, name or picture is taken.

## Decks: random, without repeats

A draw that is only random repeats itself. A **deck** deals every effect once, in a random order, before any comes
back, and never gives the same one twice in a row.

```ts
const deck = createFxDeck()                       // every effect
const calm = createFxDeck(['plain', 'roll', 'fold', 'bounce'])

playFx(el, 'in', { deck: calm })
calm.draw('out')                                  // the next id, to use yourself
```

A deck keeps one pile per direction, and leaves out the effects that lack the direction asked. Without `deck`, `playFx`
draws from one deck shared by the whole page.

## In Vue

`MNotes` already does this for its notes (see its `fx` prop). For your own list, use the JavaScript hooks of
`<TransitionGroup>` or `<Transition>` with `:css="false"`:

```vue
<script setup lang="ts">
import { playFx } from 'mastok/fx'

const enter = (el: Element, done: () => void) => { void playFx(el as HTMLElement, 'in').then(done) }
const leave = (el: Element, done: () => void) => { void playFx(el as HTMLElement, 'out').then(done) }
</script>

<template>
  <div class="board">
    <TransitionGroup :css="false" @enter="enter" @leave="leave">
      <article v-for="card in cards" :key="card.id" class="card">{{ card.title }}</article>
    </TransitionGroup>
  </div>
</template>

<style>
.board { position: relative; overflow: hidden; }
.card { position: absolute; background: #f7e08a; }
</style>
```

## Driving one by hand

Every effect is a function of `p`, from 0 at its start to 1 at its end. `prepareFx(el, dir, options?)` sets one up
without running it and gives that function: for a scrubber, a scroll-linked effect, or a test.

```ts
const fx = prepareFx(el, 'out', { id: 'fold' })   // { id, ms, frame, end }; the first instant is drawn
fx.frame(0.5)                                      // halfway
fx.end()                                           // removes every trace
```

An effect that cannot be set up where it runs (no 2D canvas, for the three that draw on one) is replaced by `plain`.

## How an effect is made

Three kinds of trick, often mixed:

- **moving the element itself** with transforms, clips, masks and filters (`bounce`, `pin`, `crt`, `burn`);
- **replacing it by copies**: the element is hidden and lifeless copies of it each show one piece (the two halves of
  `fold`, the slats of `blinds`, the 25 squares of `confetti`), then move apart;
- **laying a prop over it**: a pushpin, a pipe, a comic burst, or a canvas for the dust, the code rain and the beam.

In the sources (`src/fx/`), an effect is `{ in?: [ms, setup], out?: [ms, setup] }`. `setup` receives the stage and
returns the function of `p`. The stage gives `set()` (inline styles on the element), `clone()`, `overlay()`, `canvas()`
and `sheet()` (a blank piece of the same paper); everything made through it is undone at the end. An effect that is the
same both ways is written once and passed through `reverse()`.
