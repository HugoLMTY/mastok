// Openers of MFloat windows: the button (in a toolbar, a menu) that opens a window again once it is closed. gesture-os
// does the work (`gesture-os/panels`, *Escape: collapse, then close*); these are its helpers under Mastok's names.
//
// Escape pressed quickly twice collapses every open window to its title bar; a third time closes the windows the app
// can open again: those with `reopenable`, and those whose opening button carries `v-float-opener="id"` (while the
// button is in the page). The window is hidden and MFloat emits `close`, as after its ✕: the page closes it the same
// way. The first press stays the app's (cancel a drag, close a menu).
//
//   <button v-float-opener="'layers'" @click="layersOpen = true">Layers</button>
//   <MFloat v-if="layersOpen" id="layers" title="Layers" @close="layersOpen = false">…</MFloat>
import { markOpener } from 'gesture-os/panels'
import { usePanelOpener, vPanelOpener, type PanelOpenerValue } from 'gesture-os/panels/vue'

/** What the directive and the composable take: the id of the window the element opens; `false`, `null` or `''`: none now. */
export type MFloatOpenerValue = PanelOpenerValue

/** `v-float-opener="'layers'"`: this element opens the window `layers` again. Register it (`app.directive('float-opener', vFloatOpener)`) or import it in `<script setup>`. */
export const vFloatOpener = vPanelOpener
/** The same for an element ref of a component: `useFloatOpener(buttonEl, 'layers')`. */
export const useFloatOpener = usePanelOpener
/** Without Vue: `const unmark = markFloatOpener(el, 'layers')`. */
export const markFloatOpener = markOpener
