import { createApp, type Component } from 'vue'
import './css/_anubis.scss'
import './css/app.scss'
import App from './App.vue'
import AppsDemo from './AppsDemo.vue'
import ArrangeDemo from './ArrangeDemo.vue'
import BridgeDemo from './BridgeDemo.vue'
import CrossingDemo from './CrossingDemo.vue'
import CrossingRealDemo from './CrossingRealDemo.vue'
import DragDemo from './DragDemo.vue'
import HandoffDemo from './HandoffDemo.vue'
import HandsDemo from './HandsDemo.vue'
import HomeDemo from './HomeDemo.vue'
import LayoutPage from './LayoutPage.vue'
import MenuBarDemo from './MenuBarDemo.vue'
import NotesDemo from './NotesDemo.vue'
import PagesDemo from './PagesDemo.vue'
import PlacementDemo from './PlacementDemo.vue'
import PlacesDemo from './PlacesDemo.vue'
import PresenceDemo from './PresenceDemo.vue'
import SpaceDemo from './SpaceDemo.vue'
import SpaceSendDemo from './SpaceSendDemo.vue'
import SpatialDemo from './SpatialDemo.vue'
import Stress from './Stress.vue'
import LocaleSwitch from './LocaleSwitch.vue'
import { locale } from './locale'
import { createMastok } from 'mastok'

// `#hands` shows the mastok/hands components with made-up data; `#layout` MLayout, the renderers of gesture-os/layout,
// with the Teardown and Connect fixtures (see playground/shoot-layout.cjs); `?menubar=1` the menu bar, menu buttons, anchored menus, the `row-end` slot and the compact density (`&theme=light`, `&density=compact`; checked by drive-menubar.cjs); `?arrange=1` the user arranging the layout: items dragged into the zones, the pin of a menu row, MLayoutArrangements, kept in localStorage (`&theme=light`, `&density=compact`; checked by drive-arrange.cjs; `&marks=1` separators and spacers, `&grow=1` stretching breaks, checked by drive-marks.cjs); `?stress=1` windows that stress widths,
// closing and filling (see playground/measure.cjs); `?handoff=1` the mastok/handoff pieces over a fake handoff; `?presence=1` the mastok/presence pieces over a fake presence; `?bridge=1` the bridge panel, request cards and mark over a fake relay (two screens, two accounts); `?apps=1` the mastok/apps stage, switcher and icons over three applications (one drawn by its own `mount`, two drawn in Vue); `?home=1` the mastok/home screen (two pages of tiles, an application page, a backdrop; `?portrait` or `?free` for its shape, `?light` for the light theme) over a made-up home and three applications; `?pages=1` the mastok/pages track and its bar of dots over five coloured pages; `?places=1` the mastok/pages track and its bar of dots over three presences on an in-memory hub (you, Ada and Bob walk about; the cursors of the page or the application you show, the dots of who is on which page; `?light`, `?hide=<ms>`); `?placement=1` the device placement plan over a fake spatial; `?spatial=1` dragging a view to a screen edge, two fake screens wired to each other (add `&reduced` to start with reduced motion; the button "Simuler un geste d’appairage" shows the pairing card on both screens); `?crossing=1` the cursor crossing (MCrossing) between two fake screens: push the mouse against the shared edge (`&light`, `&reduced`); `?crossing=real&side=left|right` the same over a real gesture-os `createCursorCrossing` (0.9.0-rc.16 or later) between two full-screen windows, one on each side (`&light`, `&dwell=<ms>`; checked by drive-crossing.cjs); `?space=1` the mastok/space free page of windows over four small applications (profile buttons, 12 windows, `&home=1` for the page inside an MHome next to a page of tiles, `&light`); `?space=1&send=1&side=left|right` two tabs that send their windows to each other (gesture-os handoff over a BroadcastChannel; open both side by side, `&light`); `?drag=1` the mastok/drag library (nested folders and cards: drop into a folder, hold to open one, the "Déplacer…" sheet; `&hold=<ms>`); `?air=mouse` or `?air=hands` on any page puts an air pointer over it (see src/air/index.ts and drive-air.cjs); `?notes=1&side=left|right` two tabs with mastok/notes over a real createNotes (needs a gesture-os that exports it, `&light`); the default page is the MFloat one.
const pages: Record<string, Component> = { '#hands': HandsDemo, '#layout': LayoutPage }
const query = new URLSearchParams(location.search)
const page = pages[location.hash] ?? (query.has('arrange') ? ArrangeDemo : query.has('menubar') ? MenuBarDemo : query.has('notes') ? NotesDemo : query.get('crossing') === 'real' ? CrossingRealDemo : query.has('crossing') ? CrossingDemo : query.has('drag') ? DragDemo : query.has('space') ? (query.has('send') ? SpaceSendDemo : SpaceDemo) : query.has('handoff') ? HandoffDemo : query.has('bridge') ? BridgeDemo : query.has('apps') ? AppsDemo : query.has('home') ? HomeDemo : query.has('pages') ? PagesDemo : query.has('places') ? PlacesDemo : query.has('placement') ? PlacementDemo : query.has('presence') ? PresenceDemo : query.has('stress') ? Stress : query.has('spatial') ? SpatialDemo : App)
function start() {
  createApp(page).use(createMastok({ locale })).mount('#app')

  // The FR / EN switch lives in its own tiny app so every demo page gets it without changing.
  const switchHost = document.createElement('div')
  document.body.appendChild(switchHost)
  createApp(LocaleSwitch).mount(switchHost)
}

// The air pointer is loaded only when asked for, and before the page: it must hear the real mouse first.
const air = query.get('air')
if (air !== null) void import('./air').then(({ mountAir }) => { mountAir(air); start() })
else start()
