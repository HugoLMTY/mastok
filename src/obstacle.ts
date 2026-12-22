// Obstacles for MFloat windows: elements no window covers (a toolbar, a strip of tools, avatars). gesture-os does the
// work (`gesture-os/panels`, *Obstacles*); these are its helpers under Mastok's names, so an app that draws MFloats
// needs no second import to mark what they must leave free.
//
// - No window is ever shown over an obstacle: it moves to the nearest free place, `gap` px away (default the panels
//   config gap, 8), and goes back to its own place once the obstacle has gone.
// - A window dragged into one slides along it; dropped within 16 px, it sticks to it and lines up with its edges or
//   its centre (`snap: false` to turn that off). Keys, the grip and grow stop at it (MFloat bumps, as at the host's
//   edge: `refused` with `reason: 'obstacle'`).
// - The element is followed: size changes, transitions and animations, style / class / `hidden` changes, window resize.
//   `visibility: hidden`, an empty box or an element out of the document is no obstacle. It counts for every panels
//   controller on the page, so the directive works anywhere, not only under `providePanels`.
//
//   <nav class="toolbar" v-float-obstacle />
//   <div class="strip" v-float-obstacle="{ gap: 12 }" />
//   <div class="avatars" v-float-obstacle="shown" />        <!-- false: not an obstacle now -->
import { markObstacle, type PanelObstacleOptions } from 'gesture-os/panels'
import { usePanelObstacle, vPanelObstacle, type PanelObstacleValue } from 'gesture-os/panels/vue'

/** `{ gap?, snap? }`: the space kept around the element (px) and whether windows stick to it at the drop. */
export type MFloatObstacleOptions = PanelObstacleOptions
/** What the directive and the composable take: `false` = not an obstacle (now), `true` or nothing = the defaults. */
export type MFloatObstacleValue = PanelObstacleValue

/** `v-float-obstacle`: no MFloat covers this element. Register it (`app.directive('float-obstacle', vFloatObstacle)`) or import it in `<script setup>`. */
export const vFloatObstacle = vPanelObstacle
/** The same for an element ref of a component: `useFloatObstacle(toolbarEl, { gap: 12 })`. */
export const useFloatObstacle = usePanelObstacle
/** Without Vue: `const unmark = markFloatObstacle(el, options)`. */
export const markFloatObstacle = markObstacle
