# Pages (`mastok/pages`)

Pages that glide side by side and a bar of dots, drawing `gesture-os/pages`.

- [Setup](#setup)
- [MPages](#mpages)
- [MPagesNav](#mpagesnav)

```ts
import { MPages, MPagesNav, provideMPagesTexts } from 'mastok/pages'
```

The two renderers of `gesture-os/pages`: a **track** whose pages glide side by side, and a **bar of dots** to go from one to the
other. gesture-os decides the list, the current page, the drag and the idle return; Mastok only draws. A **sub-entry** like
`mastok/layout`: the main entry does not import it.  It needs no icon package.

## Setup

```vue
<script setup lang="ts">
import { providePages } from 'gesture-os/pages/vue'
import { MPages, MPagesNav } from 'mastok/pages'

providePages({ pages: [{ id: 'home', name: 'Maison', icon: 'house' }, { id: 'media', name: 'Musique', icon: 'music' }] })
</script>

<template>
  <MPages v-slot="{ page, active }">
    <MyPage :id="page.id" :active="active" />
  </MPages>
  <MPagesNav :icons="resolveIcon" />
</template>
```

## MPages

| Prop | Type | Default | Role |
| --- | --- | --- | --- |
| `pages` | `Pages` | the one of `providePages` | the controller |
| `axis` | `'x' \| 'y'` | `'x'` | direction of the track |
| `keepMounted` | `boolean` | `true` | `false`: only the current page and its neighbours are mounted (the others keep their room, empty) |
| `pager` | `boolean \| PagerOptions` | `true` | wires `attachPager` on the track: a finger or a mouse drags the pages |
| `ms` | `number` | `450` | duration of the glide, in ms |
| `presence` | `PresenceLike` | none | other people's cursors on each page, and my pointer published from the current page (see below). Without it nothing changes |
| `places` | `PlacesLike` | none | says the space of each page (`places.space({ page, app: null, canvases: [] })`, i.e. `page:<id>`) and whether an application is in front. Without it the space is `page:<id>` all the same |
| `cursors` | `boolean` | `true` when `presence` is given | draws the others' cursors (`false`: none; publishing is not affected) |
| `hideAfter` | `number` | that of `MPresenceCursors` (0: never) | a cursor that has not moved fades out after that many ms |
| `chat` | `CursorChatLike` | none | as on `MPresence`: bubbles on the cursors, and an `MCursorChat` on the current page |
| `pings` | `PingsLike` | none | as on `MPresence`: each page draws the pings of its own space (`MPresencePings`; its triggers work on the current page only) |

- Default slot `{ page, index, active }`, once per page that is mounted. `page` is the `PageDef`, `index` its rank among the pages shown.
- The track moves by `transform`; while a drag is on (`pages.drag`, from the pager or from a hand) it follows `pages.drag.offset` with no transition. The pages off screen are `inert`, and `visibility: hidden` after the glide.
- The list can change live: the track settles with no glide. When the page shown stays, a page before it that comes or goes only shifts its rank and nothing moves; when the page shown itself goes, the page that takes its place fades in where it was (the track does not travel across the room the page left).
- `prefers-reduced-motion`: the track does not move, the pages lie on one another and cross-fade.
- **With `presence`**, every mounted page gets a layer in its own box (`position: relative` section, so the cursors glide with the page): an `MPresenceCursors` whose `space` is the page's (a cursor of the page 2's space shows in the page 2 only; one without a `space` shows everywhere), no pointer taken. **My pointer** is published from the current page only (`usePresencePointer`, same `space`; 0..1 of the page's box), `presence.cursor(null)` is sent once when the current page changes (or an application comes in front, see `places.place().app`) after something was published; the other pages publish nothing. Slot `cursors` `{ page, space }` replaces the drawing of the cursors of a page. Event `ping-pick` (the `PingLike`) when `pings` is given.
- Exposes `{ el, pages, cancelDrag }`. `cancelDrag()` gives up a pointer drag that is pending or on (the track returns to the current page); a drag driven on the controller (`beginDrag` / `dragTo`, a hand) is ended by its driver with `pages.endDrag({ cancel: true })`.
- CSS: `--mpg-ms`, `--mpg-ease`; classes `mpg`, `mpg--drag` (while pulled: no transition; give `.mpg--drag .mpg__track` one of your own to smooth a source that samples slowly), `mpg--still`, `mpg__track`, `mpg__page`, `mpg__page--shown`.

## MPagesNav

| Prop | Type | Default | Role |
| --- | --- | --- | --- |
| `pages` | `Pages` | the one of `providePages` | the controller |
| `icons` | `(name: string) => Component \| undefined` | the one of `provideMLayoutIcons` | resolves Lucide names (kebab-case) |
| `texts` | `Partial<MPagesTexts>` | the language's | labels |
| `places` | `PlacesLike` | none | with it, each button shows coloured dots for the other people on that page |
| `presence` | `PresenceLike` | none | the presence `places` belongs to: it lists the people (and their colours) wherever they are. Without it only those who share my surface (`places.here()`) are known, so only the page I am on shows dots |

- **Who is on which page** (with `places`): under each icon, a dot in the colour of each other person whose `places.placeOf(id).page` is that page (an application in front of that page does not matter: the bar is about pages), three at most, then "+N" for the rest. **Never mine.** The dots fade in and out (their width opens and closes with the fade), sit out of the flow of the button (it never changes size) and are `aria-hidden`; the button's `aria-label` says it instead: "Aller à {name}, {n} personnes" (`goPeople`), "Aller à {name}, 1 personne" (`goPerson`), the plain "Aller à {name}" when nobody is there. Reduced motion: a plain fade. CSS: `--mpg-dot-size` (6 px), `--mpg-dots-bottom` (4 px); classes `mpg-nav__dots`, `mpg-nav__dot`, `mpg-nav__dot--more`.
- One native button per page shown (`on !== false`): the icon named by `page.icon`, else the initials of `page.name ?? page.id`. `aria-current="page"` on the current one, `aria-label` "Aller à {name}". A click calls `pages.go(id)` then `pages.touch()`. No key handler: Tab and Enter are the browser's.
- A bar glides under the current button. It does not glide the first time, nor when the list changes size: it is put in place.
- Slot `icon` `{ page, active }` replaces a button's content. Slot `after`: drawn after the buttons, inside the bar's glass (it takes part in the bar's size, which the sliding mark follows).
- **Nothing places the bar**: it is an inline box in its parent's flow, no corner, no offset. The app puts it where it wants with a class or a wrapper.
- CSS: `--mpg-target` (a button, 44 px), `--mpg-gap`, `--mpg-pad`, `--mpg-bar` (the bar's thickness), `--mpg-ms`, `--mpg-ease`; the surface reads `--glass-card`, `--glass-border`, `--glass-filter`, `--glass-shadow`, `--primary`, `--foreground`, `--muted-foreground`, `--ring`.
- Texts follow the language. To replace them: `provideMPagesTexts({ label: 'Pages', go: 'Go to {name}', goPeople: 'Go to {name}, {n} people', goPerson: 'Go to {name}, {n} person' })` or the `texts` prop; `MPAGES_DEFAULT_TEXTS` holds the French ones ("Pages", "Aller à {name}", "Aller à {name}, {n} personnes", "Aller à {name}, {n} personne").
