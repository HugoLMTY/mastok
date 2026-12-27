<!--
  MSpacePage — a free page of gesture-os/space: applications are windows that you move, resize, maximise and close, with the controls of the
  page (the list of windows, Auto / Perso, add) as elements of the page, and on a phone one window at a time with a drawer to go from one to the other.
  Mastok only draws; the page, the rules (rectangles, ceilings, grabs, refusals) and the embeds belong to the `Space` controller (`space` prop,
  else the one `provideSpace` gave). The page is controlled by the app: `commit` → `space.setPage`.
  - **The stage is gesture-os's.** `createSpaceStage(host, space, { frame, update, bar, edge })` makes one `div` per element, writes its position,
    size and `z-index`, listens to the pointers and asks `space.can` before every press: this component writes none of that. Its `frame` builds the
    skeleton of a window in plain DOM (a glass box with a bar, the body that receives the application, a surface for a window that is not mounted,
    a chip, a place for the `window` slot and the place of the corner grip) and returns the body; its `update` reads the attributes the stage wrote (`data-gos-mount`,
    `data-gos-grab`, `data-gos-magnet`, `data-gos-max`, `data-gos-thumb`) and `space.can`. Vue draws the *content* of the bar, the controls and the
    slots by `<Teleport>` into those elements: **the node of an element is never moved nor made again** (an iframe or a canvas would reload).
  - **A window's frame**: the application's glyph (`MAppGlyph`, else a Lucide `app-window`), its name (`options.title`, else the definition's), the
    `actions` slot, then maximise / restore (offered only when `space.can('max', id)`: otherwise it keeps its place and fades) and close. Real buttons with
    an `aria-label`, `data-gos-no-grab`, 44 px targets (48 on a coarse pointer). Slots: `bar` (replaces the whole bar's content), `title`, `actions`,
    `paused` (the chip), `held` (the label of who holds a window held from another screen), `window` (over the body, for a veil), `control` (a control of the page), `zone` (the languette of a zone taken out of its window). `frame=false` draws no bar, and in no state a border, a shadow, a ground or a filter (the host draws all of it).
  - **A zone taken out of its window** (a dock or a column of the application's `MLayout` with `"place"`, see `MLayout`): the stage makes a node
    for it (`data-gos-kind="zone"`, `data-gos-owner`, `data-gos-zone`) and this component's `frame` builds, in plain DOM, a **languette**
    (`msp-zone__tab`, the page's handle: a piece of glass with a grip glyph, on the left of a row and above a column, 32 px wide or high, 44 on a
    coarse pointer; in a row it takes the whole height of the zone, and it carries `data-gos-handle`: a press anywhere on it moves the zone), a **body** (`msp-zone__body`, returned: the stage marks it `data-gos-no-grab` and gives it to the application, which draws its
    zone there; mastok puts nothing in it and gives it no glass) and a round **"put back" button** (`msp-zone__btn`, `undo-2`, `space.attach(id)`;
    offered only when the profile lets the page edit, else it keeps its place and fades, `disabled`). `data-msp-axis` (`x` when the zone's rectangle
    is wider than high, else `y`) says whether it is a row or a column. The states are the stage's attributes, never recalculated: `data-gos-grab`
    (a higher shadow, no transition of its position), `data-gos-magnet` (a thin ring of `--primary`), `data-gos-attach` (a net ring on the zone **and**
    on its window: dropping now puts it back). A zone whose own layout hides it (`data-ml-place-gone`) leaves no frame that takes clicks. It fades
    in when it comes (no scale, it may be in a hand) and goes at once (no ghost). The `zone` slot replaces the content of the languette and
    receives `{ zone, placed, home, canHome }`.
  - **A zone that brings its own handle** (an `MFloat` that left its window: its bar carries `data-gos-handle`): the frame draws no languette, is a row
    whatever `data-msp-axis` says and puts the round button at the top right, in line with the panel's bar. A frame whose body is empty (a hidden panel the page
    refused to put back) is not seen and takes no click.
  - **A window held from another screen** (`space.hold`, `connectSpaceLive` of gesture-os; `useSpaceLive` here): the stage writes `data-gos-held="<by>"` on
    its node, draws it where the other screen says and refuses the local gestures. The `holder(by)` prop says the name and the colour of who holds it
    (`useSpaceLive(...).holder`; without it: `--primary`, no name). The node then carries `--msp-held-color`, `--msp-held-ink` (black or white, readable
    on the colour), `data-msp-held` (the name, or empty) and `aria-busy="true"`, so a host that draws everything itself (`frame=false`) has what it needs.
    With a frame: a 2 px ring in the holder's colour (in place of the front window's), a label of the name (`msp-held__tag`, a pill over the top left
    corner, over the edge, no click, 150 ms fade; its `aria-label` is the text `heldBy`), a bar with no grab cursor, close and maximise dimmed and inert.
    The `held` slot (`{ id, by, name, color }`) replaces the label (also without a frame). The window is in front while held (`--msp-z-held`, 5000), and
    it has no transition of its position, so it does not trail behind the other screen's gesture.
  - **Sending a window to another screen** (`handoff`, `spatial`: the instances of `gesture-os/handoff`; both optional, without them nothing below
    exists). gesture-os decides (which edge, how far, the throw, the refusal), this component draws. With both, `useSpaceSend` is wired: windows
    are received, and a window dragged to the edge goes to the neighbour.
    With `spatial`, a `MHandoffSpatial` is laid over the stage (same box, so give `createHandoffSpatial` a `size` that is the page's; no distortion):
    the card under the pointer shows the window's thumbnail, else its glyph and name (it follows the space's `thumbnail` event while the window is
    carried, so a fresh picture that arrives during the drag cross-fades in, and a removed one gives the glyph back), and is not drawn while no screen is placed next to this one and
    online; the edge aimed at lights with the neighbour's name.
    With `handoff`, a window's bar gains a "Send to…" button before maximise (44 / 48 px). It opens a list of the screens over the window (form icon,
    name, bridge mark); Escape or a press beside it closes it. With no screen it keeps its place, faded and `inert`; a window held from another screen
    has none. The `actions` slot also receives `send(target, { mode? })` and `targets`. A screen that did not take a window is said at the bottom
    of the page (a `MHandoffNotice` limited to windows). While a window is being sent its node carries `data-msp-sending` and its body is slightly
    veiled. `frame=false` draws no button: the host uses `useSpaceSend` itself (give the page `spatial` alone to keep the drawing of the edges, not
    `handoff` too, or the window view would be registered twice).
  - **The look** is MFloat's family: glass, continuous corners, theme variables only. The front window has a stronger edge, a grabbed one a bigger
    shadow and no transition of its position, the window a grabbed one is stuck to (and the grabbed one) a ring of `--primary`, a maximised one no radius
    nor shadow, a `frozen` one a dimmed body with a "Paused" chip, an `unmounted` one its thumbnail (`--gos-space-thumb`) or its glyph and the same chip.
    Cursors follow `data-gos-hover` on the stage.
  - **The corner grip**: on a coarse pointer a resizable window shows `MResizeHandle`'s arc in its bottom right corner, concentric with the
    window's own corner (radius and `corner-shape`, read on `.msp-grip`, which lies over the window's border box); with a mouse nothing is drawn.
    It is a drawing only: `.msp-grip` is `inert` and takes no pointer event, so the stage's edges do the resizing and there is no second resize
    path. It fades out and back in (`data-msp-off`: the window cannot be resized; or maximised); reduced motion: at once. An app that draws its
    own grip hides this one with `.msp .msp-grip { display: none }`.
  - **Motion**: a layout that changes with no grab (profile, Auto / Perso, maximise, a window pushed away at a drop, open, close) glides (`transform`,
    `width`, `height`, 300 ms); the window in the hand has no transition. A window opens with a fade and a slight scale; a closed one leaves a ghost
    of its frame in its place for 200 ms (the stage removes the node at once). Reduced motion: no movement, no ghost, a fade at most.
  - **The drawer** (`MSpaceDrawer`) is put over the page when `drawer` is `true`, or `'auto'` on a `stack` profile. The `windows` control opens it there,
    and elsewhere a small list of windows; `add` opens the list of applications of the registry. Both lists are overlays under a veil.
  - **`active=false`** makes the page `inert` and calls `space.setActive(false)` (a page of an `MHome` that is not shown); `true` gives it back.
  - **`field`**: a gesture-os pointer field is connected with `connectSpaceField` and disconnected at unmount (hands, second pointers).
  - **Reserved margins** (`insets`, `Partial<SpaceInsets>`): the bands the app keeps for itself (a bar of controls). Given to `space.setInsets`, they
    shrink the automatic layouts (`tiled`, `stack`) and a maximised window, nothing else. While the drawer is there, the measured height of its handle's
    row (bottom safe area included) is added to the bottom one, so the window shown and the controls never go under the handle; without the drawer, and
    at unmount, the margins go back to the prop's (or to what the space had before this page touched them). With no `insets` and no drawer the page never
    calls `setInsets`: an app may set them on its `Space` itself.
  - **A new view size or new margins do not glide**: a `layout` whose view or margins differ from the last one is a resize of the window, not a
    change of the page; the root carries `data-msp-still` (no transition) until two animation frames have passed, so nothing trails behind the
    window's edge. Every other change (profile, Auto / Perso, maximise, open, close, a drop) glides.
  - Read when the stage is made: `bar` and `edge` (px; default 40 and 10, 48 and 16 for a coarse pointer). The stage and its listeners are undone at
    unmount; the space is not destroyed.
-->
<template>
  <div
    ref="root"
    class="msp"
    :class="{ 'msp--bare': !frame, 'msp--drawer': drawerOn }"
    v-bind="stillAttrs"
    :style="{ '--msp-bar': `${barPx}px` }"
    :inert="!active"
  >
    <div ref="host" class="msp__stage" />
    <div class="msp__ghosts" aria-hidden="true">
      <div v-for="g in ghosts" :key="g.key" class="msp-ghost" :style="g.style">
        <div class="msp-win">
          <div v-if="frame" class="msp-bar">
            <span class="msp-bar__glyph"><MAppGlyph v-if="g.def" :app="g.def" :icons="icons" :size="18" /><MFloatIcon v-else name="app-window" :size="18" /></span>
            <span class="msp-bar__title">{{ g.name }}</span>
          </div>
          <div class="msp-body" />
          <div class="msp-away msp-away--ghost" :class="{ 'msp-away--image': !!g.thumb }" :style="g.thumb ? { '--gos-space-thumb': g.thumb } : undefined" />
        </div>
      </div>
    </div>

    <template v-for="f in frames" :key="f.id">
      <template v-if="f.kind === 'window'">
        <Teleport v-if="f.bar && frame" :to="f.bar">
          <slot name="bar" v-bind="barArgs(f)">
            <span class="msp-bar__glyph">
              <MAppGlyph v-if="appOf(f)" :app="appOf(f)!" :icons="icons" :size="18" />
              <MFloatIcon v-else name="app-window" :size="18" />
            </span>
            <span class="msp-bar__title"><slot name="title" v-bind="barArgs(f)">{{ nameOf(f) }}</slot></span>
            <span class="msp-bar__actions" v-bind="NO_GRAB">
              <slot name="actions" v-bind="actionArgs(f)" />
              <button
                v-if="handoff && f.held === null"
                type="button"
                class="msp-bar__btn msp-bar__btn--send"
                :class="{ 'msp-bar__btn--off': targets.length === 0 }"
                v-bind="NO_GRAB"
                :aria-label="t.send"
                :title="t.send"
                aria-haspopup="dialog"
                :aria-expanded="pop?.kind === 'send' && pop.id === f.id"
                :inert="targets.length === 0"
                :disabled="targets.length === 0"
                @click="openSend(f, $event)"
              >
                <MFloatIcon name="send" :size="16" />
              </button>
              <button
                type="button"
                class="msp-bar__btn msp-bar__btn--max"
                :class="{ 'msp-bar__btn--off': !f.canMax }"
                v-bind="NO_GRAB"
                :aria-label="fillSpaceText(f.max ? t.restore : t.maximize, nameOf(f))"
                :title="fillSpaceText(f.max ? t.restore : t.maximize, nameOf(f))"
                :tabindex="f.canMax && f.held === null ? undefined : -1"
                :aria-hidden="f.canMax ? undefined : 'true'"
                :disabled="!f.canMax || f.held !== null"
                @click="space.max(f.id)"
              >
                <MFloatIcon :name="f.max ? 'minimize-2' : 'maximize-2'" :size="16" />
              </button>
              <button
                v-if="closable"
                type="button"
                class="msp-bar__btn msp-bar__btn--close"
                v-bind="NO_GRAB"
                :aria-label="fillSpaceText(t.close, nameOf(f))"
                :title="fillSpaceText(t.close, nameOf(f))"
                :disabled="f.held !== null"
                :tabindex="f.held === null ? undefined : -1"
                @click="space.close(f.id)"
              >
                <MFloatIcon name="x" :size="16" />
              </button>
            </span>
          </slot>
        </Teleport>
        <Teleport v-if="f.away && !f.thumb" :to="f.away">
          <span class="msp-away__glyph">
            <MAppGlyph v-if="appOf(f)" :app="appOf(f)!" :icons="icons" :size="40" />
            <MFloatIcon v-else name="app-window" :size="40" />
          </span>
        </Teleport>
        <Teleport v-if="f.chip" :to="f.chip">
          <Transition name="msp-fade">
            <span v-if="f.mount === 'frozen' || f.mount === 'unmounted'" class="msp-chip__pill">
              <slot name="paused" v-bind="barArgs(f)"><MFloatIcon name="pause" :size="14" /><span>{{ t.paused }}</span></slot>
            </span>
          </Transition>
        </Teleport>
        <Teleport v-if="f.over && $slots.window" :to="f.over">
          <slot name="window" :window="winOf(f)" :app="appOf(f)" />
        </Teleport>
        <Teleport v-if="f.grip" :to="f.grip"><MResizeHandle :keyboard="false" :label="fillSpaceText(t.resize, nameOf(f))" /></Teleport>
        <Teleport v-if="f.label" :to="f.label">
          <Transition name="msp-held-fade">
            <div v-if="heldOf(f)" :key="f.held ?? ''" class="msp-held__fade">
              <slot name="held" v-bind="heldOf(f)!">
                <span v-if="heldOf(f)!.name !== ''" class="msp-held__tag" role="note" :aria-label="fillSpaceText(t.heldBy, heldOf(f)!.name)">{{ heldOf(f)!.name }}</span>
              </slot>
            </div>
          </Transition>
        </Teleport>
      </template>
      <Teleport v-else-if="f.kind === 'control' && f.content && (slots.control || known(f))" :to="f.content">
        <slot name="control" :control="f.element as SpaceControl" :placed="f.placed">
          <MSpaceControl
            :space="space"
            :control="(f.element as SpaceControl).control"
            :page="state.page.value"
            :profile="state.profile.value"
            :windows="state.windows.value.length"
            :has-apps="state.list.value.length > 0"
            :expanded="pop?.id === f.id"
            :t="t"
            @windows="onWindows(f)"
            @apps="onApps(f)"
          />
        </slot>
      </Teleport>
      <template v-else-if="f.kind === 'zone'">
        <Teleport v-if="f.content" :to="f.content">
          <slot name="zone" v-bind="zoneArgs(f)">
            <span class="msp-zone__glyph"><MFloatIcon :name="f.axis === 'x' ? 'grip-vertical' : 'grip-horizontal'" :size="18" /></span>
          </slot>
        </Teleport>
        <Teleport v-if="f.home" :to="f.home">
          <button
            type="button"
            class="msp-zone__btn"
            :class="{ 'msp-zone__btn--off': !f.canHome }"
            v-bind="NO_GRAB"
            :aria-label="homeLabel(f)"
            :title="homeLabel(f)"
            :tabindex="f.canHome ? undefined : -1"
            :aria-hidden="f.canHome ? undefined : 'true'"
            :disabled="!f.canHome"
            @click="space.attach(f.id)"
          >
            <MFloatIcon name="undo-2" :size="16" />
          </button>
        </Teleport>
      </template>
    </template>

    <MHandoffSpatial
      v-if="spatial"
      class="msp__handoff"
      :class="{ 'msp__handoff--alone': alone }"
      :spatial="spatial"
      :handoff="handoff"
      distort="off"
    >
      <template #card>
        <!-- One box per drag: the picture of the previous drag never fades into the next one. Its layers are stacked, so the card keeps its size. -->
        <span v-if="carried" :key="carried.drag" class="msp-carried-box">
          <Transition name="msp-carried">
            <img v-if="carried.thumb" :key="carried.thumb" class="msp-carried msp-carried--image" :src="carried.thumb" alt="" draggable="false" />
            <span v-else key="glyph" class="msp-carried">
              <MAppGlyph v-if="carried.def" :app="carried.def" :icons="icons" :size="32" />
              <MFloatIcon v-else name="app-window" :size="32" />
              <span class="msp-carried__name">{{ carried.name }}</span>
            </span>
          </Transition>
        </span>
      </template>
    </MHandoffSpatial>
    <MHandoffNotice v-if="handoff" class="msp__notice" :handoff="refusals" :explain="explain" />

    <div class="msp__overlay">
      <Transition name="msp-fade">
        <div v-if="pop" class="msp-veil" role="presentation" @click="closePop" />
      </Transition>
      <Transition name="msp-pop">
        <div
          v-if="pop"
          ref="popEl"
          :key="pop.kind === 'send' ? `send:${pop.id}` : pop.kind"
          class="msp-pop"
          :class="{ 'msp-pop--up': pop.up }"
          :style="pop.style"
          role="dialog"
          :aria-label="pop.kind === 'windows' ? t.windows : pop.kind === 'apps' ? t.apps : t.send"
          @keydown.esc.stop="escapePop"
        >
          <ul v-if="pop.kind === 'windows'" class="msp-pop__list">
            <li v-for="w in listed" :key="w.id" class="msp-pop__item">
              <button type="button" class="msp-pop__main" :aria-current="w.id === state.front.value ? 'true' : undefined" :aria-label="fillSpaceText(t.show, w.name)" @click="showWindow(w.id)">
                <span class="msp-bar__glyph"><MAppGlyph v-if="w.def" :app="w.def" :icons="icons" :size="18" /><MFloatIcon v-else name="app-window" :size="18" /></span>
                <span class="msp-pop__name">{{ w.name }}</span>
              </button>
              <button v-if="closable" type="button" class="msp-pop__close" :aria-label="fillSpaceText(t.close, w.name)" @click="space.close(w.id)">
                <MFloatIcon name="x" :size="16" />
              </button>
            </li>
            <li v-if="listed.length === 0" class="msp-pop__empty">{{ t.empty }}</li>
          </ul>
          <ul v-else-if="pop.kind === 'send'" class="msp-pop__list">
            <li v-for="tg in targets" :key="tg.id" class="msp-pop__item">
              <button type="button" class="msp-pop__main" v-bind="{ 'data-target': tg.id }" :aria-label="fillSpaceText(t.sendTo, tg.name)" @click="sendFromList(tg.id)">
                <span class="msp-bar__glyph"><MFloatIcon :name="formIcon(tg)" :size="18" /></span>
                <MHandoffName class="msp-pop__name" :name="tg.name" :all="targetNames" />
                <span v-if="tg.kind === 'bridge'" class="msp-pop__bridge"><MFloatIcon name="link" :size="14" /></span>
              </button>
            </li>
          </ul>
          <ul v-else class="msp-pop__list">
            <li v-for="a in state.list.value" :key="a.id" class="msp-pop__item">
              <button type="button" class="msp-pop__main" @click="openApp(a.id)">
                <span class="msp-bar__glyph"><MAppGlyph :app="a" :icons="icons" :size="18" /></span>
                <span class="msp-pop__name">{{ a.name }}</span>
              </button>
            </li>
          </ul>
        </div>
      </Transition>
    </div>

    <MSpaceDrawer
      v-if="drawerOn"
      ref="drawerRef"
      :space="space"
      :closable="closable"
      :texts="texts"
      :icons="icons"
      :open="drawerOpen"
      @update:open="onDrawer"
      @handle="onHandle"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowReactive, shallowRef, watch, watchEffect, type Component } from 'vue'
import type { AppDefinition } from 'gesture-os/apps'
import type { PointerField } from 'gesture-os'
import {
  connectSpaceField,
  createSpaceStage,
  type Space,
  type SpaceControl,
  type SpaceInsets,
  type SpaceMount,
  type SpacePlaced,
  type SpaceRefusal,
  type SpaceWindow,
  type SpaceZone,
  type SpaceElement,
} from 'gesture-os/space'
import MAppGlyph from '../apps/MAppGlyph.vue'
import { MFloatIcon } from '../icons'
import MResizeHandle from '../MResizeHandle.vue'
import MHandoffName from '../handoff/MHandoffName.vue'
import MHandoffNotice from '../handoff/MHandoffNotice.vue'
import MHandoffSpatial from '../handoff/MHandoffSpatial.vue'
import type { HandoffSpatialLike } from '../handoff/spatial-types'
import type { HandoffLike, TargetLike, TransferEventLike, TransferMode, TransferResultLike } from '../handoff/types'
import { useSpaceSend, type SpaceSendHandoffLike, type SpaceSendSpatialLike } from './send'
import MSpaceControl from './MSpaceControl.vue'
import MSpaceDrawer from './MSpaceDrawer.vue'
import { NO_GRAB, useSpaceState } from './state'
import { readableInk } from '../presence/color'
import { fillSpaceText, useMSpaceTexts, type MSpaceTexts } from './texts'

const props = withDefaults(
  defineProps<{
    /** The controller (`createSpace`). Default: the one provided by `provideSpace`. */
    space?: Space
    /** `false`: the page is `inert` and `space.setActive(false)` is called (a page of an `MHome` that is not shown). Default: true. */
    active?: boolean
    /** The close button of the windows (and of the drawer's cards, the lists). Default: true. */
    closable?: boolean
    /** The drawer of windows: `'auto'` (when the profile's layout is a stack, the phone), `true` or `false`. Default: `'auto'`. */
    drawer?: 'auto' | boolean
    /** A gesture-os pointer field (`createPointerField({ targetAt: spaceTargetAt(space) })`): connected with `connectSpaceField`, for hands and second pointers. */
    field?: PointerField<any> | null
    /** Bands of the view, in px, that the app keeps (`space.setInsets`); the drawer's handle is added to the bottom one while it is there. Default: none. */
    insets?: Partial<SpaceInsets>
    /** px, given to the stage as the height of the bar that grabs a window (read when the stage is made). Default 40, 48 on a coarse pointer. */
    bar?: number
    /** px, the width of the edges that resize a window (read when the stage is made). Default 10, 16 on a coarse pointer. */
    edge?: number
    /** `false`: no bar is drawn (bare windows, for a wall display); the grabs are still the stage's. Default: true. */
    frame?: boolean
    /**
     * Who holds a window that another screen is moving (`data-gos-held="<by>"`): the name and the colour to draw. Without it, or when it gives
     * nothing, the colour is `--primary` and no name is shown. Read in the render, so a reactive source (`useSpaceLive`) keeps the label up to date.
     */
    holder?: (by: string) => { name?: string; color?: string } | null | undefined
    /** A `gesture-os/handoff` instance: windows can be sent to and received from other screens (the "Send to…" button). Default: none. */
    handoff?: SpaceSendHandoffLike | null
    /** The spatial controller of that handoff (`createHandoffSpatial`, `size` = the page's box): a window dragged to an edge goes to the neighbour. */
    spatial?: (HandoffSpatialLike & SpaceSendSpatialLike) | null
    /** Replaces some of the texts (the language chosen with `createMastok`, else the browser's; `provideMSpaceTexts` works too). */
    texts?: Partial<MSpaceTexts>
    /** Icon names (Lucide, kebab-case) → components. Default: the resolver of `provideMLayoutIcons`. */
    icons?: (name: string) => Component | undefined
  }>(),
  { space: undefined, active: true, closable: true, drawer: 'auto', field: null, insets: undefined, bar: undefined, edge: undefined, frame: true, holder: undefined, handoff: null, spatial: null, texts: undefined, icons: undefined },
)

const emit = defineEmits<{
  /** The controller's own `refused` event, so an app can say why an intention failed. */
  refused: [e: { what: string; id: string; reason: SpaceRefusal }]
  /** The drawer opened or closed. */
  drawer: [e: { open: boolean }]
}>()

interface BarArgs {
  window: SpaceWindow
  app: AppDefinition<any, any> | null
  max: boolean
  mount: SpaceMount | null
  front: boolean
  grabbed: boolean
}
const slots = defineSlots<{
  /** Replaces the whole content of a window's bar. */
  bar(props: BarArgs): unknown
  /** Replaces the name in the bar. */
  title(props: BarArgs): unknown
  /** Buttons added before the "Send to…", maximise and close buttons. `send` sends this window to one of `targets`. */
  actions(props: BarArgs & { send: (target: string, opts?: { mode?: TransferMode }) => Promise<TransferResultLike>; targets: readonly TargetLike[] }): unknown
  /** Replaces the "Paused" chip. */
  paused(props: BarArgs): unknown
  /** Replaces the label of who holds a window held from another screen (a pill over its top left corner; it has no click). */
  held(props: { id: string; by: string; name: string; color: string }): unknown
  /** Content over the body of a window (a veil, a badge). The body itself is the application's. */
  window(props: { window: SpaceWindow; app: AppDefinition<any, any> | null }): unknown
  /** Draws a control of the page; without it, the controls mastok knows (`windows`, `layout`, `add`) are drawn by their name. */
  control(props: { control: SpaceControl; placed: SpacePlaced | null }): unknown
  /** Replaces the handle of a zone taken out of its window (the languette: its glyph; the zone itself is the application's, in the frame's body). */
  zone(props: { zone: SpaceZone; placed: SpacePlaced | null; home: () => void; canHome: boolean }): unknown
}>()

const state = useSpaceState(() => props.space)
const space = state.space
const t = useMSpaceTexts(() => props.texts)
const root = ref<HTMLElement | null>(null)
const host = ref<HTMLElement | null>(null)
const barPx = ref(props.bar ?? 40)

// ---- windows sent to another screen: the rules are gesture-os's, the wiring is `useSpaceSend`'s
/** Without `spatial` the windows are still registered, sent from the list and received: nothing drags them to an edge. */
const NO_DRAG: SpaceSendSpatialLike = { start: () => false, move: () => {}, end: async () => null, cancel: () => {} }
const sender = useSpaceSend(() => space.value, () => props.handoff, () => props.spatial ?? (props.handoff ? NO_DRAG : null))
const targets = sender.targets
const targetNames = computed(() => targets.value.map((x) => x.name))
const FORMS = { phone: 'smartphone', tablet: 'tablet', desktop: 'monitor', tv: 'tv' } as const
const formIcon = (tg: TargetLike) => {
  const form = tg.meta?.form
  return typeof form === 'string' && form in FORMS ? FORMS[form as keyof typeof FORMS] : FORMS.desktop
}
/** What the notice hears: the failures of windows only (the app's own handoff notices are its own business). */
const refusals = computed(() => {
  const h = props.handoff
  if (!h) return null
  return {
    on: (type: string, fn: (e: TransferEventLike) => void) => (type === 'transfer' ? h.on('transfer', (e) => { if (e.kind === 'space:window') fn(e) }) : () => {}),
  } as unknown as HandoffLike
})
/** The screen answered no; other failures (a timeout, a screen that left) keep the handoff's own words. */
const explain = (e: TransferEventLike) =>
  e.reason === 'failed' || e.reason === 'refused' || e.reason === 'unsupported-kind' ? fillSpaceText(t.value.sendFailed, e.peer.name) : null

/** The window being dragged, for the card under the pointer; kept after the drop, while the card leaves. */
const carried = shallowRef<{ drag: number; pointer: string; id: string; thumb: string | null; name: string; def: AppDefinition<any, any> | null } | null>(null)
/** No screen is next to this one: the drag goes nowhere, so no card. */
const alone = ref(true)
let carrying = false
let drags = 0
/** A picture that arrives (or goes) while its window is carried; after the drop the card keeps what it showed. */
function followPicture(e: { id: string; thumbnail: string | null }) {
  const c = carried.value
  if (carrying && c?.id === e.id && c.thumb !== e.thumbnail) carried.value = { ...c, thumb: e.thumbnail }
}
function followCarried(s: Space) {
  if (!props.spatial) return
  const grabs = s.grabs()
  if (carrying && grabs.some((g) => g.pointer === carried.value?.pointer && g.id === carried.value?.id)) return
  carrying = false
  for (const g of grabs) {
    const f = byId.get(g.id)
    if (g.kind !== 'move' || f?.kind !== 'window') continue
    carrying = true
    alone.value = !props.spatial.neighbours().some((n) => n.peer !== null)
    carried.value = { drag: ++drags, pointer: g.pointer, id: g.id, thumb: s.thumbnailOf(g.id), name: nameOf(f), def: appOf(f) }
    return
  }
}

// ---- what is drawn for each element: a record per node, made by the stage's `frame`, kept up to date by its `update`

interface Frame {
  id: string
  kind: SpaceElement['kind']
  element: SpaceElement
  placed: SpacePlaced | null
  node: HTMLElement
  /** The elements Vue teleports into (null when the kind has none). */
  bar: HTMLElement | null
  away: HTMLElement | null
  chip: HTMLElement | null
  over: HTMLElement | null
  grip: HTMLElement | null
  /** A window's bar, a zone's languette... : the element the content (or the zone slot) is teleported into. */
  content: HTMLElement | null
  /** A zone's "put back" button's place. */
  home: HTMLElement | null
  /** A zone's direction, from its rectangle: `x` is a row (the languette is at its left), `y` a column (the languette is above it). */
  axis: 'x' | 'y'
  /** A zone may go back into its window (the profile lets the page edit). */
  canHome: boolean
  /** The window's label of who holds it (a place over its top left corner). */
  label: HTMLElement | null
  /** The participant that holds the window from another screen (`data-gos-held`), else null. */
  held: string | null
  mount: SpaceMount | null
  max: boolean
  grabbed: boolean
  thumb: boolean
  front: boolean
  canMax: boolean
}
const frames = shallowRef<Frame[]>([])
const byId = new Map<string, Frame>()
interface Last { rect: SpacePlaced['rect']; shown: boolean; z: string; thumb: string }
const lasts = new Map<string, Last>()
/** The windows whose `can` was asked at least once. */
const asked = new Set<string>()

const winOf = (f: Frame) => f.element as SpaceWindow
const appOf = (f: Frame): AppDefinition<any, any> | null => state.list.value.find((d) => d.id === winOf(f).app) ?? null
function nameOf(f: Frame): string {
  const title = winOf(f).options?.title
  return (typeof title === 'string' && title !== '' ? title : null) ?? appOf(f)?.name ?? winOf(f).app
}
/** The name a window's bar shows, from the page's window (a zone names the window it left). */
function nameOfWindow(w: SpaceWindow): string {
  const title = w.options?.title
  return (typeof title === 'string' && title !== '' ? title : null) ?? state.list.value.find((d) => d.id === w.app)?.name ?? w.app
}
const zoneOf = (f: Frame) => f.element as SpaceZone
/** The name of the window that owns a zone: the one its bar shows. */
function ownerName(f: Frame): string {
  const owner = zoneOf(f).owner
  const w = state.windows.value.find((x) => x.id === owner) ?? (state.page.value.elements.find((x) => x.id === owner && x.kind === 'window') as SpaceWindow | undefined)
  return w ? nameOfWindow(w) : ''
}
const homeLabel = (f: Frame) => fillSpaceText(t.value.zoneHome, ownerName(f))
const zoneArgs = (f: Frame) => ({ zone: zoneOf(f), placed: f.placed, home: () => { space.value.attach(f.id) }, canHome: f.canHome })
const barArgs = (f: Frame): BarArgs => ({ window: winOf(f), app: appOf(f), max: f.max, mount: f.mount, front: f.front, grabbed: f.grabbed })
const sendWindow = (f: Frame, target: string, opts?: { mode?: TransferMode }): Promise<TransferResultLike> =>
  f.held === null ? sender.sendTo(f.id, target, opts) : Promise.resolve({ ok: false, id: null, reason: 'busy' })
const actionArgs = (f: Frame) => ({ ...barArgs(f), send: (target: string, opts?: { mode?: TransferMode }) => sendWindow(f, target, opts), targets: targets.value })
const KNOWN = new Set(['windows', 'layout', 'add'])
const known = (f: Frame) => KNOWN.has((f.element as SpaceControl).control)

const div = (cls: string): HTMLElement => {
  const el = document.createElement('div')
  el.className = cls
  return el
}

function makeFrame(node: HTMLElement, placed: SpacePlaced): HTMLElement | void {
  const e = placed.element
  node.classList.add('msp-node', `msp-node--${e.kind}`)
  // A window's drag is not a page swipe: the pages' track (`MHome`, `MPages`) never starts a drag from inside an element marked so.
  node.setAttribute('data-gos-no-drag', '')
  const f = shallowReactive<Frame>({
    id: placed.id, kind: e.kind, element: e, placed, node,
    bar: null, away: null, chip: null, over: null, grip: null, content: null, home: null, axis: 'x', canHome: false,
    label: null, held: null, mount: null, max: false, grabbed: false, thumb: false, front: false, canMax: false,
  })
  byId.set(placed.id, f)
  frames.value = [...frames.value, f]
  if (e.kind === 'window') {
    const win = div('msp-win')
    const bar = div('msp-bar')
    const body = div('msp-body')
    const away = div('msp-away')
    const over = div('msp-over')
    const chip = div('msp-chip')
    // The arc of MResizeHandle is teleported in there: a drawing only (`inert`: no focus, no name read; no pointer events, the stage's
    // edges take the press).
    const grip = div('msp-grip')
    grip.setAttribute('inert', '')
    grip.setAttribute('data-msp-off', '')
    win.append(bar, body, away, over, chip, grip)
    const label = div('msp-held')
    node.append(win, label)
    Object.assign(f, { bar, away, over, chip, grip, label })
    return body
  }
  if (e.kind === 'control') {
    const ctl = div('msp-ctl')
    ctl.dataset.mspControl = e.control
    node.append(ctl)
    f.content = ctl
    return ctl
  }
  if (e.kind === 'zone') {
    node.classList.add('msp-zone')
    // A zone taken out of its window: the languette (the page's handle), the body the stage gives to the application (it marks it
    // `data-gos-no-grab`; mastok puts nothing in it) and the round button that puts it back. A row or a column, see `data-msp-axis`.
    const tab = div('msp-zone__tab')
    tab.setAttribute('data-gos-handle', '') // the languette is the stage's handle: a press anywhere on it moves the zone
    const body = div('msp-zone__body')
    const home = div('msp-zone__home')
    node.append(tab, body, home)
    Object.assign(f, { content: tab, home })
    return body
  }
  f.content = node
}

function flag(node: HTMLElement, name: string, on: boolean) {
  if (node.hasAttribute(name) !== on) node.toggleAttribute(name, on)
}

/** Name and colour of the one who holds a window (the `holder` prop); no name and the colour of `--primary` when the host does not say. */
function holderInfo(by: string): { name: string; color: string } {
  const h = props.holder?.(by)
  const name = typeof h?.name === 'string' ? h.name : ''
  const color = typeof h?.color === 'string' && h.color !== '' ? h.color : ''
  return { name, color }
}
/** What the `held` slot gets and the label shows; null while the window is not held. */
function heldOf(f: Frame): { id: string; by: string; name: string; color: string } | null {
  if (f.held === null) return null
  const h = holderInfo(f.held)
  return { id: f.id, by: f.held, name: h.name, color: h.color === '' ? 'var(--primary)' : h.color }
}
/** Writes what the host draws its own ring and label with: `--msp-held-color`, `--msp-held-ink`, `data-msp-held` (the name, or empty), `aria-busy`. */
function paintHeld(f: Frame) {
  const node = f.node
  if (f.held === null) {
    if (node.hasAttribute('data-msp-held')) node.removeAttribute('data-msp-held')
    if (node.hasAttribute('aria-busy')) node.removeAttribute('aria-busy')
    node.style.removeProperty('--msp-held-color')
    node.style.removeProperty('--msp-held-ink')
    return
  }
  const h = holderInfo(f.held)
  const color = h.color === '' ? 'var(--primary)' : h.color
  const ink = h.color === '' ? 'var(--primary-foreground)' : readableInk(h.color)
  if (node.getAttribute('data-msp-held') !== h.name) node.setAttribute('data-msp-held', h.name)
  if (node.getAttribute('aria-busy') !== 'true') node.setAttribute('aria-busy', 'true')
  if (node.style.getPropertyValue('--msp-held-color') !== color) node.style.setProperty('--msp-held-color', color)
  if (node.style.getPropertyValue('--msp-held-ink') !== ink) node.style.setProperty('--msp-held-ink', ink)
}
// The name and the colour follow the host's `holder` (a participant that renames or changes colour): written again when what it reads changes.
watchEffect(() => {
  for (const f of frames.value) if (f.kind === 'window') paintHeld(f)
})
watchEffect(() => {
  const id = sender.sending.value
  for (const f of frames.value) if (f.kind === 'window') flag(f.node, 'data-msp-sending', f.id === id)
})

let frontSeen: unknown = null
let frontId: string | null = null
const frontOf = (s: Space): string | null => {
  const r = s.resolved
  if (r !== frontSeen) {
    frontSeen = r
    frontId = null
    let best = -1
    for (const p of r.elements) if (p.element.kind === 'window' && p.shown && p.order > best) { best = p.order; frontId = p.id }
  }
  return frontId
}

function makeUpdate(node: HTMLElement, placed: SpacePlaced, s: Space): void {
  const f = byId.get(placed.id)
  if (!f) return
  if (f.element !== placed.element) f.element = placed.element
  if (!f.placed || f.placed.rect.x !== placed.rect.x || f.placed.rect.y !== placed.rect.y || f.placed.rect.width !== placed.rect.width || f.placed.rect.height !== placed.rect.height || f.placed.shown !== placed.shown || f.placed.layer !== placed.layer) f.placed = placed
  lasts.set(placed.id, { rect: placed.rect, shown: placed.shown, z: node.style.zIndex, thumb: node.style.getPropertyValue('--gos-space-thumb') })
  if (placed.element.kind === 'zone') {
    const axis = placed.rect.width >= placed.rect.height ? 'x' : 'y'
    if (node.getAttribute('data-msp-axis') !== axis) node.setAttribute('data-msp-axis', axis)
    if (f.axis !== axis) f.axis = axis
    // The zone goes back where the page edits (`attach` is refused otherwise): not offered, but it keeps its place.
    const canHome = s.profile.edit === 'full'
    if (f.canHome !== canHome) f.canHome = canHome
    return
  }
  if (placed.element.kind !== 'window') return
  const mount = node.getAttribute('data-gos-mount') as SpaceMount | null
  if (f.mount !== mount) f.mount = mount
  const max = node.hasAttribute('data-gos-max')
  if (f.max !== max) f.max = max
  const grabbed = node.hasAttribute('data-gos-grab')
  if (f.grabbed !== grabbed) f.grabbed = grabbed
  const held = node.getAttribute('data-gos-held')
  if (f.held !== held) {
    f.held = held
    paintHeld(f)
  }
  const thumb = node.hasAttribute('data-gos-thumb')
  if (f.thumb !== thumb) f.thumb = thumb
  const front = frontOf(s) === placed.id
  if (f.front !== front) f.front = front
  flag(node, 'data-msp-front', front)
  // What the controller would refuse is not offered. Asked once the grabs are over: while a window is held only its rectangle moves.
  if (s.grabs().length === 0 || !asked.has(placed.id)) {
    asked.add(placed.id)
    const can = s.can('max', placed.id)
    if (f.canMax !== can) f.canMax = can
    if (f.grip) flag(f.grip, 'data-msp-off', !s.can('resize', placed.id))
  }
}

/** A window a grab is stuck to: the stage marks the one in the hand, the controller says what it holds on to (`grab.to`). */
function markTargets(s: Space) {
  const targets = new Set<string>()
  for (const g of s.grabs()) for (const id of g.to) targets.add(id)
  for (const f of frames.value) if (f.kind === 'window') flag(f.node, 'data-msp-target', targets.has(f.id))
}

// ---- a closed window leaves a ghost of its frame for 200 ms (the stage removes its node at once)

interface Ghost { key: string; name: string; def: AppDefinition<any, any> | null; thumb: string; style: Record<string, string> }
const ghosts = shallowRef<Ghost[]>([])
const GHOST_MS = 200
const timers = new Set<ReturnType<typeof setTimeout>>()
let ghostCount = 0
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function reconcile(s: Space) {
  const ids = new Set(s.resolved.elements.map((p) => p.id))
  const gone = frames.value.filter((f) => !ids.has(f.id))
  markTargets(s)
  if (gone.length === 0) return
  frames.value = frames.value.filter((f) => ids.has(f.id))
  for (const f of gone) {
    byId.delete(f.id)
    asked.delete(f.id)
    const last = lasts.get(f.id)
    lasts.delete(f.id)
    if (f.kind !== 'window' || !last?.shown || reducedMotion()) continue
    const key = `g${++ghostCount}`
    const g: Ghost = {
      key,
      name: nameOf(f),
      def: appOf(f),
      thumb: last.thumb,
      style: {
        width: `${Math.round(last.rect.width)}px`,
        height: `${Math.round(last.rect.height)}px`,
        transform: `translate3d(${Math.round(last.rect.x)}px, ${Math.round(last.rect.y)}px, 0)`,
        zIndex: last.z,
      },
    }
    ghosts.value = [...ghosts.value, g]
    const timer = setTimeout(() => {
      timers.delete(timer)
      ghosts.value = ghosts.value.filter((x) => x.key !== key)
    }, GHOST_MS + 60)
    timers.add(timer)
  }
}

// ---- the lists (the windows' list off the phone, the applications' list): an overlay under a veil, near the control

interface Pop { kind: 'windows' | 'apps' | 'send'; id: string; up: boolean; style: Record<string, string> }
const pop = shallowRef<Pop | null>(null)
const POP_W = 288
function openPop(kind: Pop['kind'], f: Frame) {
  if (pop.value?.kind === kind && pop.value.id === f.id) { pop.value = null; return }
  const s = space.value
  const r = s.rectOf(f.id)
  const view = s.view
  // Only a place for the list near its control: below it, or above it when the control is in the lower half of the view.
  const up = !!r && r.y + r.height / 2 > view.height / 2
  const style: Record<string, string> = { width: `${POP_W}px`, left: `clamp(8px, ${r ? Math.round(r.x) : 8}px, calc(100% - ${POP_W + 8}px))` }
  if (r && up) style.bottom = `${Math.max(8, Math.round(view.height - r.y + 8))}px`
  else style.top = `${r ? Math.round(r.y + r.height + 8) : 8}px`
  pop.value = { kind, id: f.id, up, style }
}
const closePop = () => { pop.value = null }
const popEl = ref<HTMLElement | null>(null)
/** The button that opened the list of screens: Escape gives it the focus back. */
let opener: HTMLElement | null = null
const escapePop = () => {
  const back = pop.value?.kind === 'send' ? opener : null
  closePop()
  back?.focus()
}
/** The list of screens: over the window, its right edge on the window's; under the bar when there is no room above. */
function openSend(f: Frame, e: Event) {
  if (pop.value?.kind === 'send' && pop.value.id === f.id) { pop.value = null; return }
  const s = space.value
  const r = s.rectOf(f.id)
  if (!r) return
  const view = s.view
  const up = r.y >= targets.value.length * 50 + 24
  const style: Record<string, string> = { width: `${POP_W}px`, left: `clamp(8px, ${Math.round(r.x + r.width - POP_W)}px, calc(100% - ${POP_W + 8}px))` }
  if (up) style.bottom = `${Math.round(view.height - r.y + 8)}px`
  else style.top = `${Math.round(r.y + barPx.value + 4)}px`
  opener = e.currentTarget as HTMLElement
  pop.value = { kind: 'send', id: f.id, up, style }
  void nextTick(() => popEl.value?.querySelector('button')?.focus())
}
function sendFromList(target: string) {
  const f = pop.value ? byId.get(pop.value.id) : undefined
  closePop()
  if (f) void sendWindow(f, target)
}
// The list goes when what it is about goes: the window (closed, held by another screen) or every screen.
watchEffect(() => {
  const p = pop.value
  if (p?.kind !== 'send') return
  const f = frames.value.find((x) => x.id === p.id)
  if (!f || f.held !== null || targets.value.length === 0) closePop()
})
const listed = computed(() => {
  void state.page.value
  return state.windows.value.map((w) => {
    const def = state.list.value.find((d) => d.id === w.app) ?? null
    const title = typeof w.options?.title === 'string' && w.options.title !== '' ? w.options.title : null
    return { id: w.id, name: title ?? def?.name ?? w.app, def }
  }).reverse()
})
function showWindow(id: string) {
  if (space.value.can('raise', id)) space.value.raise(id)
  closePop()
}
function openApp(app: string) {
  space.value.open(app)
  closePop()
}

// ---- the drawer
const drawerOn = computed(() => props.drawer === true || (props.drawer === 'auto' && state.profile.value.windows === 'stack'))
const drawerOpen = ref(false)
const drawerRef = ref<{ open(): void; close(): void } | null>(null)
function onDrawer(open: boolean) {
  if (drawerOpen.value === open) return
  drawerOpen.value = open
  emit('drawer', { open })
}
watch(drawerOn, (on) => { if (!on) onDrawer(false) })

// ---- the reserved margins: the app's (`insets`) plus the drawer's handle at the bottom while the drawer is there
const handlePx = ref(0)
/** What the space had before this page first set its margins; null while this page has not touched them. */
let before: SpaceInsets | null = null
let owner: Space | null = null
const sides = (i?: Partial<SpaceInsets> | null): SpaceInsets => ({ top: i?.top ?? 0, right: i?.right ?? 0, bottom: i?.bottom ?? 0, left: i?.left ?? 0 })
const sameInsets = (a: SpaceInsets, b: SpaceInsets) => a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left
function applyInsets() {
  const s = space.value
  if (owner && owner !== s) restoreInsets()
  if (!props.insets && !drawerOn.value) {
    if (before) restoreInsets()
    return // nothing of ours: what the app set on its space is left alone
  }
  if (!before) { before = sides(s.insets); owner = s }
  const base = props.insets ? sides(props.insets) : before
  const want = drawerOn.value ? { ...base, bottom: base.bottom + handlePx.value } : base
  if (!sameInsets(want, sides(s.insets))) s.setInsets(want)
}
function restoreInsets() {
  const s = owner
  const was = before
  owner = null
  before = null
  if (!s || !was) return
  const back = props.insets ? sides(props.insets) : was
  if (!sameInsets(back, sides(s.insets))) s.setInsets(back)
}
function onHandle(px: number) {
  handlePx.value = px
  if (drawerOn.value) applyInsets()
}
watch(drawerOn, (on) => {
  if (!on) handlePx.value = 0
  applyInsets()
})
watch(() => props.insets, () => applyInsets(), { deep: true })

// ---- a resize of the window is not a change of the page: nothing glides for it
const still = ref(false)
const stillAttrs = computed(() => (still.value ? { 'data-msp-still': '' } : {}))
let seen = ''
let frame1 = 0
let frame2 = 0
const viewKey = (s: Space) => `${s.view.width}x${s.view.height}/${s.insets.top},${s.insets.right},${s.insets.bottom},${s.insets.left}`
/** Registered before the stage's own `layout` listener: the attribute is on the root before the stage writes the new places. */
function noteView(s: Space) {
  const key = viewKey(s)
  if (key === seen) return
  seen = key
  if (typeof requestAnimationFrame !== 'function') return
  still.value = true
  if (root.value) root.value.setAttribute('data-msp-still', '') // at once: the stage writes right after this, before Vue renders
  cancelAnimationFrame(frame1)
  cancelAnimationFrame(frame2)
  frame1 = requestAnimationFrame(() => {
    frame2 = requestAnimationFrame(() => { still.value = false })
  })
}
function onWindows(f: Frame) {
  if (drawerOn.value) onDrawer(!drawerOpen.value)
  else openPop('windows', f)
}
const onApps = (f: Frame) => openPop('apps', f)

// ---- the stage

let teardown: (() => void) | null = null
let undoField: (() => void) | null = null
const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

function build() {
  const el = host.value
  if (!el) return
  const s = space.value
  const bar = props.bar ?? (coarse() ? 48 : 40)
  const edge = props.edge ?? (coarse() ? 16 : 10)
  barPx.value = bar
  s.setActive(props.active)
  applyInsets()
  seen = viewKey(s)
  const offView = s.on('layout', () => noteView(s))
  const stage = createSpaceStage(el, s, { frame: makeFrame, update: makeUpdate, bar, edge })
  // Registered after the stage's own listeners: its pass has run (and removed the nodes that left) when these run.
  const offs = [
    offView,
    s.on('page', () => reconcile(s)),
    s.on('layout', () => reconcile(s)),
    s.on('grab', () => { markTargets(s); followCarried(s); if (pop.value) closePop() }),
    s.on('refused', (e) => emit('refused', e)),
    s.on('thumbnail', followPicture),
  ]
  reconcile(s)
  teardown = () => {
    offs.forEach((off) => off())
    frames.value = []
    ghosts.value = []
    byId.clear()
    lasts.clear()
    asked.clear()
    timers.forEach((id) => clearTimeout(id))
    timers.clear()
    pop.value = null
    carrying = false
    carried.value = null
    cancelAnimationFrame(frame1)
    cancelAnimationFrame(frame2)
    still.value = false
    stage()
    restoreInsets()
  }
}
function connect() {
  undoField?.()
  undoField = props.field ? connectSpaceField(space.value, props.field) : null
}

onMounted(() => {
  build()
  connect()
})
onBeforeUnmount(() => {
  undoField?.()
  undoField = null
  teardown?.()
  teardown = null
})
// A replaced controller is drawn from scratch; a replaced field is connected again.
watch(space, () => {
  undoField?.()
  undoField = null
  teardown?.()
  teardown = null
  build()
  connect()
})
watch(() => props.field, connect)
watch(() => props.active, (on) => space.value.setActive(on))

defineExpose({
  /** Opens the drawer (nothing when the page has none). */
  openDrawer: () => { if (drawerOn.value) onDrawer(true) },
  /** Closes the drawer. */
  closeDrawer: () => onDrawer(false),
  /** The element of the scene (the stage's host). */
  host,
})
</script>

<style>
/* Not scoped: the skeleton of a window is plain DOM made by the stage's `frame`, and the lists are teleported. Theme variables only
   (--foreground --card --muted --muted-foreground --border --primary --primary-foreground --ring --background, and the glass variables
   --glass-filter --glass-shadow an app may set per theme). */
.msp {
  --msp-ms: 300ms;
  --msp-hit: 44px;
  --msp-ease: var(--ease-in-out, cubic-bezier(0.65, 0, 0.35, 1));
  --msp-radius: 16px;
  --msp-glass: color-mix(in srgb, var(--card) 58%, transparent);
  --msp-line: color-mix(in srgb, var(--foreground) 14%, transparent);
  --msp-shadow: var(--glass-shadow, 0 12px 32px rgb(0 0 0 / 0.38), inset 0 1px 0 rgb(255 255 255 / 0.07));
  --msp-shadow-lifted: var(--glass-shadow-lifted, 0 16px 40px rgb(0 0 0 / 0.5), inset 0 1px 0 rgb(255 255 255 / 0.07));
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  isolation: isolate;
  color: var(--foreground);
}
.msp__stage {
  position: absolute;
  inset: 0;
  overflow: hidden;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.msp__ghosts {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.msp__overlay {
  position: absolute;
  inset: 0;
  z-index: var(--msp-z-overlay, 10000);
  pointer-events: none;
}

/* ---- sending to another screen: the pieces of `mastok/handoff` over the stage, in the same box (their coordinates are the page's) */
.msp > .msp__handoff {
  position: absolute;
  inset: 0;
  z-index: var(--msp-z-handoff, 9000);
  pointer-events: none;
  --mh-z: 1;
}
.msp__handoff--alone .mh-card {
  visibility: hidden;
}
.msp > .msp__notice {
  --mh-z: var(--msp-z-handoff, 9000);
}
.msp-carried-box {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  isolation: isolate;
}
/* The two layers of a cross-fade add up (`plus-lighter`): one picture over another never dips towards the card's ground. */
.msp-carried-box > .msp-carried {
  position: absolute;
  inset: 0;
  mix-blend-mode: plus-lighter;
}
.msp-carried-enter-active,
.msp-carried-leave-active {
  transition: opacity calc(var(--msp-ms) / 2) var(--msp-ease);
}
.msp-carried-enter-from,
.msp-carried-leave-to {
  opacity: 0;
}
.msp-carried {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 100%;
  padding: 8px;
  color: var(--muted-foreground);
}
.msp-carried--image {
  display: block;
  padding: 0;
  object-fit: cover;
}
.msp-carried__name {
  max-width: 100%;
  overflow: hidden;
  color: var(--foreground);
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.msp-pop__bridge {
  display: grid;
  flex: none;
  place-items: center;
  margin-left: auto;
  color: var(--muted-foreground);
}

/* ---- cursors, from what the stage says is under the pointer */
.msp__stage[data-gos-hover='bar'] { cursor: grab; }
.msp__stage[data-gos-hover='n'],
.msp__stage[data-gos-hover='s'] { cursor: ns-resize; }
.msp__stage[data-gos-hover='e'],
.msp__stage[data-gos-hover='w'] { cursor: ew-resize; }
.msp__stage[data-gos-hover='ne'],
.msp__stage[data-gos-hover='sw'] { cursor: nesw-resize; }
.msp__stage[data-gos-hover='nw'],
.msp__stage[data-gos-hover='se'] { cursor: nwse-resize; }

/* ---- the node: the stage writes where it is; it glides there unless it is in a hand */
.msp-node {
  box-sizing: border-box;
  transition:
    transform var(--msp-ms) var(--msp-ease),
    width var(--msp-ms) var(--msp-ease),
    height var(--msp-ms) var(--msp-ease);
}
.msp-node[data-gos-grab],
.msp-node[data-gos-held],
.msp[data-msp-still] .msp-node,
.msp[data-msp-still] .msp-win {
  transition: none;
}
[data-gos-space][hidden] {
  display: none;
}

/* ---- a window: glass, MFloat's family */
.msp-win {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  overflow: hidden;
  border: 1px solid var(--msp-line);
  border-radius: var(--msp-radius);
  background: var(--msp-glass);
  box-shadow: var(--msp-shadow);
  -webkit-backdrop-filter: var(--glass-filter, blur(18px) saturate(160%) brightness(0.72));
  backdrop-filter: var(--glass-filter, blur(18px) saturate(160%) brightness(0.72));
  animation: msp-in 220ms var(--msp-ease);
  transition:
    box-shadow 150ms linear,
    border-color 150ms linear,
    border-radius var(--msp-ms) var(--msp-ease);
}
@keyframes msp-in {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
}
.msp-node[data-msp-front] .msp-win {
  border-color: color-mix(in srgb, var(--foreground) 32%, transparent);
  box-shadow: var(--msp-shadow-lifted);
}
.msp-node[data-gos-grab] .msp-win {
  box-shadow: var(--msp-shadow-lifted), 0 8px 28px rgb(0 0 0 / 0.25);
}
.msp-node[data-gos-magnet] .msp-win,
.msp-node[data-msp-target] .msp-win {
  border-color: var(--primary);
  box-shadow: var(--msp-shadow-lifted), 0 0 0 2px var(--primary);
}
.msp-node[data-gos-max] .msp-win {
  border-radius: 0;
  box-shadow: none;
}
.msp-node[data-gos-held] .msp-win {
  border-color: var(--msp-held-color, var(--primary));
  box-shadow: var(--msp-shadow-lifted), 0 0 0 2px var(--msp-held-color, var(--primary));
}
/* Without a frame the host draws everything: in no state does the window carry a border, a shadow, a ground or a filter. The selector is the
   most specific of the file, so no state rule above (front, grab, magnet, target, attach, held, max) can bring them back. */
.msp.msp--bare .msp-node .msp-win {
  border-color: transparent;
  background: transparent;
  box-shadow: none;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
/* ---- a window held from another screen: the ring is above, the label of who holds it (a pill on its top left corner, over the edge) and
   a bar that does nothing (no grab cursor, the buttons dimmed and inert). It fades in and out where it is, and takes no click. */
.msp-held {
  position: absolute;
  top: -11px;
  left: 10px;
  z-index: 3;
  max-width: calc(100% - 20px);
  pointer-events: none;
}
.msp-held__tag {
  display: block;
  box-sizing: border-box;
  max-width: 100%;
  min-height: 22px;
  padding: 0 10px;
  overflow: hidden;
  border-radius: 999px;
  corner-shape: round;
  background: var(--msp-held-color, var(--primary));
  color: var(--msp-held-ink, var(--primary-foreground));
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.3);
  font-size: 12px;
  font-weight: 600;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.msp-held-fade-enter-active,
.msp-held-fade-leave-active {
  transition: opacity 150ms linear;
}
.msp-held-fade-enter-from,
.msp-held-fade-leave-to {
  opacity: 0;
}
/* The other screen has it in its hand, so it is in front here too (the stage's inline z-index is the page's, where it has not been raised yet). */
.msp-node[data-gos-held] {
  z-index: var(--msp-z-held, 5000) !important;
}
.msp-node[data-gos-held] .msp-bar,
.msp-node[data-gos-held] .msp-bar__btn {
  cursor: default;
}
.msp-node[data-gos-held] .msp-bar__btn {
  opacity: 0.4;
  pointer-events: none;
}
.msp-bar {
  position: absolute;
  inset: 0 0 auto 0;
  z-index: 1;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 8px;
  height: var(--msp-bar, 40px);
  padding: 0 4px 0 12px;
  border-bottom: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  user-select: none;
  -webkit-user-select: none;
}
.msp--bare .msp-bar {
  display: none;
}
.msp-bar__glyph {
  display: grid;
  flex: none;
  place-items: center;
  color: var(--muted-foreground);
}
.msp-bar__title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.msp-bar__actions {
  display: flex;
  flex: none;
  align-items: stretch;
  height: 100%;
}
.msp-bar__btn {
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
  box-sizing: border-box;
  /* A 44 px target (48 on a coarse pointer) in a bar that may be lower: the part under the bar is a pseudo-element. */
  width: 44px;
  height: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--foreground);
  font: inherit;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: opacity 150ms linear;
}
.msp-bar__btn::before {
  content: '';
  position: absolute;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  corner-shape: round;
  background: transparent;
  transition: background-color 150ms linear;
}
.msp-bar__btn::after {
  content: '';
  position: absolute;
  /* Down to 44 px (--msp-hit) in a bar that is lower: the bar's own height is 1 px less than --msp-bar (its border). */
  inset: 0 0 min(0px, calc(var(--msp-bar, 40px) - 1px - var(--msp-hit, 44px))) 0;
}
.msp-bar__btn > svg {
  position: relative;
}
.msp-bar__btn:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: -4px;
}
@media (hover: hover) {
  .msp-bar__btn:hover::before {
    background: var(--muted);
  }
}
.msp-bar__btn[data-gos-air]::before {
  background: var(--muted);
}
/* What the controller would refuse keeps its place and fades: the bar never jumps. */
.msp-bar__btn--off {
  opacity: 0;
  pointer-events: none;
}
/* A window on its way to another screen stays as it is until that screen has it; a light veil on its body, nothing moves. */
.msp:not(.msp--bare) .msp-node[data-msp-sending] .msp-body {
  opacity: 0.6;
}
.msp-body {
  position: absolute;
  inset: var(--msp-bar, 40px) 0 0 0;
  overflow: hidden;
  touch-action: auto;
  transition:
    opacity var(--msp-ms) var(--msp-ease),
    filter var(--msp-ms) var(--msp-ease);
}
.msp--bare .msp-body {
  inset: 0;
}
.msp-node[data-gos-mount='frozen'] .msp-body {
  opacity: 0.55;
  filter: saturate(0.5);
}
.msp-node[data-gos-mount='unmounted'] .msp-body {
  visibility: hidden;
}
/* A window that is not mounted: its thumbnail, else its glyph. Both fade in. */
.msp-away {
  position: absolute;
  inset: var(--msp-bar, 40px) 0 0 0;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  visibility: hidden;
  color: var(--muted-foreground);
  transition:
    opacity var(--msp-ms) var(--msp-ease),
    visibility 0s linear var(--msp-ms);
}
.msp--bare .msp-away {
  inset: 0;
}
.msp-node[data-gos-mount='unmounted'] .msp-away {
  opacity: 1;
  visibility: visible;
  transition-delay: 0s;
}
.msp-node[data-gos-thumb] .msp-away {
  background: var(--gos-space-thumb) center / cover no-repeat;
}
.msp-away--ghost {
  opacity: 1;
  visibility: visible;
}
.msp-away--image {
  background: var(--gos-space-thumb) center / cover no-repeat;
}
.msp-chip {
  position: absolute;
  top: calc(var(--msp-bar, 40px) + 8px);
  right: 8px;
  z-index: 2;
  pointer-events: none;
}
.msp--bare .msp-chip {
  top: 8px;
}
.msp-chip__pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  padding: 0 10px;
  border: 1px solid var(--msp-line);
  border-radius: 999px;
  corner-shape: round;
  background: color-mix(in srgb, var(--card) 82%, transparent);
  color: var(--muted-foreground);
  font-size: 12px;
  font-weight: 600;
}
.msp-over {
  position: absolute;
  inset: var(--msp-bar, 40px) 0 0 0;
  z-index: 1;
  pointer-events: none;
}
.msp-over > * {
  pointer-events: auto;
}
.msp--bare .msp-over {
  inset: 0;
}
/* The corner grip of a window that can be resized, on a touch screen only: MResizeHandle's arc, the stage's edges do the work. The box
   lies exactly over the window's border box, with the same radius, border width and corner shape: that is what the arc reads on its parent
   to stay concentric. It fades out, and back in, when the window stops or starts being resizable (`data-msp-off`) or is maximised. */
.msp-grip {
  position: absolute;
  inset: -1px;
  z-index: 2;
  display: none;
  box-sizing: border-box;
  border: 1px solid transparent;
  border-radius: inherit;
  corner-shape: inherit;
  pointer-events: none;
  transition:
    opacity var(--msp-ms) var(--msp-ease),
    visibility 0s;
}
.msp-grip[data-msp-off],
.msp-node[data-gos-max] .msp-grip {
  opacity: 0;
  visibility: hidden;
  transition:
    opacity var(--msp-ms) var(--msp-ease),
    visibility 0s linear var(--msp-ms);
}
@media (pointer: coarse) {
  .msp-grip {
    display: block;
  }
  .msp {
    --msp-hit: 48px;
  }
  .msp-bar__btn {
    width: 48px;
  }
}

/* ---- a zone taken out of its window (a dock, a column of the application's layout): the page's frame is a languette to carry it, the
   body the stage gives to the application (the zone brings its own glass: nothing here), and a round button that puts it back. The
   stage writes where it is and whether it is held, magnetised or about to go home; `data-msp-axis` says whether it is a row (`x`:
   the languette is at its left) or a column (`y`: above it). */
.msp-zone {
  display: flex;
  align-items: stretch;
  gap: 4px;
  width: max-content;
  animation: msp-zone-in 180ms var(--msp-ease);
}
.msp-zone[data-msp-axis='y'] {
  flex-direction: column;
}
@keyframes msp-zone-in {
  from {
    opacity: 0;
  }
}
.msp-zone__tab,
.msp-zone__home {
  position: relative;
  flex: none;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--msp-line);
  background: var(--msp-glass);
  box-shadow: var(--msp-shadow);
  -webkit-backdrop-filter: var(--glass-filter, blur(18px) saturate(160%) brightness(0.72));
  backdrop-filter: var(--glass-filter, blur(18px) saturate(160%) brightness(0.72));
  color: var(--muted-foreground);
  transition:
    box-shadow 150ms linear,
    border-color 150ms linear,
    opacity 150ms linear;
}
.msp-zone__tab {
  min-width: 32px;
  min-height: 32px;
  border-radius: 12px;
  cursor: grab;
  touch-action: none;
}
.msp-zone[data-msp-axis='x'] .msp-zone__tab {
  width: 32px;
  /* Stretches over the whole height of the zone: the languette is the stage's handle (`data-gos-handle`), a press anywhere on it moves the zone. */
}
.msp-zone[data-msp-axis='y'] .msp-zone__tab {
  height: 32px;
}
.msp-zone[data-gos-grab] .msp-zone__tab {
  cursor: grabbing;
}
.msp-zone__glyph {
  display: grid;
  place-items: center;
  pointer-events: none;
}
.msp-zone__body {
  position: relative;
  flex: none;
  min-width: 0;
}
.msp-zone__home {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  corner-shape: round;
  align-self: center;
}
.msp-zone__btn {
  position: relative;
  display: grid;
  place-items: center;
  /* Over the frame's 1 px border: the target is the frame's whole size (44 px on a coarse pointer). */
  width: calc(100% + 2px);
  height: calc(100% + 2px);
  margin: -1px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  corner-shape: round;
  background: transparent;
  color: var(--foreground);
  font: inherit;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: opacity 150ms linear;
}
.msp-zone__btn:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: -3px;
}
@media (hover: hover) {
  .msp-zone__btn:hover {
    background: var(--muted);
  }
}
.msp-zone__btn[data-gos-air] {
  background: var(--muted);
}
/* What the page would refuse is not offered, and keeps its place. */
.msp-zone__btn--off {
  opacity: 0;
  pointer-events: none;
}
/* In the hand: a higher shadow, no transition of its position (the node's own rule). */
.msp-zone[data-gos-grab] .msp-zone__tab,
.msp-zone[data-gos-grab] .msp-zone__home {
  box-shadow: var(--msp-shadow-lifted), 0 8px 28px rgb(0 0 0 / 0.25);
}
/* A ring around the whole of it: stuck to something (a thin one), or about to go back into its window (net, and so is its window's). */
.msp-zone::after {
  content: '';
  position: absolute;
  inset: -4px;
  border-radius: 20px;
  border: 2px solid var(--primary);
  opacity: 0;
  pointer-events: none;
  transition: opacity 150ms linear;
}
.msp-zone[data-gos-magnet]::after {
  opacity: 0.55;
}
.msp-zone[data-gos-attach]::after {
  opacity: 1;
}
.msp-zone[data-gos-attach] .msp-zone__tab,
.msp-zone[data-gos-attach] .msp-zone__home {
  border-color: var(--primary);
}
.msp-node[data-gos-attach] .msp-win {
  border-color: var(--primary);
  box-shadow: var(--msp-shadow-lifted), 0 0 0 3px var(--primary), 0 0 24px color-mix(in srgb, var(--primary) 45%, transparent);
}
/* A zone that brings its own handle (an MFloat out of its window: its bar carries `data-gos-handle`): no languette, a row whatever the axis,
   and the put-back button at the top right, in line with the panel's bar. */
.msp-zone:has(.msp-zone__body [data-gos-handle]) {
  flex-direction: row;
}
.msp-zone:has(.msp-zone__body [data-gos-handle]) .msp-zone__tab {
  display: none;
}
.msp-zone:has(.msp-zone__body [data-gos-handle]) .msp-zone__home {
  align-self: flex-start;
}
/* Nothing in the body (a hidden panel whose return the page refused): the frame is not seen and takes no click. */
.msp-zone:has(.msp-zone__body:empty) {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}
/* A zone whose own layout hides it (a mode, a narrow window) leaves no frame behind that would take the clicks. */
.msp-zone:has([data-ml-place-gone]) {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}
@media (pointer: coarse) {
  .msp-zone__tab {
    min-width: 44px;
    min-height: 44px;
  }
  .msp-zone[data-msp-axis='x'] .msp-zone__tab {
    width: 44px;
  }
  .msp-zone[data-msp-axis='y'] .msp-zone__tab {
    height: 44px;
  }
  .msp-zone__home {
    width: 44px;
    height: 44px;
  }
}

/* ---- a closed window's ghost */
.msp-ghost {
  position: absolute;
  top: 0;
  left: 0;
  animation: msp-out 200ms var(--msp-ease) forwards;
}
.msp-ghost .msp-win {
  animation: none;
}
@keyframes msp-out {
  to {
    opacity: 0;
  }
}

/* ---- a control of the page: a glass pill */
.msp-ctl {
  display: flex;
  align-items: center;
  width: max-content;
  min-height: 44px;
  box-sizing: border-box;
  padding: 0 4px 0 12px;
  gap: 4px;
  border: 1px solid var(--msp-line);
  border-radius: 22px;
  background: var(--msp-glass);
  box-shadow: var(--msp-shadow);
  -webkit-backdrop-filter: var(--glass-filter, blur(18px) saturate(160%) brightness(0.72));
  backdrop-filter: var(--glass-filter, blur(18px) saturate(160%) brightness(0.72));
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  user-select: none;
  -webkit-user-select: none;
  transition: box-shadow 150ms linear;
}
.msp-ctl:empty {
  display: none;
}
.msp-node[data-gos-grab] .msp-ctl {
  box-shadow: var(--msp-shadow-lifted);
}
.msp-ctl__label {
  padding-right: 4px;
}
.msp-ctl__btn {
  display: grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 22px;
  corner-shape: round;
  background: transparent;
  color: var(--foreground);
  font: inherit;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.msp-ctl__btn--wide {
  margin-left: -8px;
}
.msp-ctl__btn:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: -3px;
}
@media (hover: hover) {
  .msp-ctl__btn:hover {
    background: var(--muted);
  }
}
.msp-ctl__btn[data-gos-air] {
  background: var(--muted);
}
.msp-seg {
  display: flex;
  margin: 0 8px 0 -8px;
  padding: 3px;
  min-width: 0;
  border: 0;
  border-radius: 22px;
  corner-shape: round;
}
.msp-seg__item {
  position: relative;
  display: grid;
  place-items: center;
  min-width: 56px;
  height: 44px;
  padding: 0 12px;
  border-radius: 20px;
  corner-shape: round;
  color: var(--muted-foreground);
  cursor: pointer;
  transition:
    background-color 150ms linear,
    color 150ms linear;
}
.msp-seg__input {
  position: absolute;
  inset: 0;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}
.msp-seg__item:has(.msp-seg__input:checked) {
  background: var(--primary);
  color: var(--primary-foreground);
}
.msp-seg__item:has(.msp-seg__input:focus-visible) {
  outline: 2px solid var(--ring);
  outline-offset: 1px;
}

/* ---- the lists (windows, applications) */
.msp-veil {
  position: absolute;
  inset: 0;
  pointer-events: auto;
}
.msp-pop {
  position: absolute;
  box-sizing: border-box;
  max-height: calc(100% - 16px);
  overflow-y: auto;
  padding: 6px;
  pointer-events: auto;
  border: 1px solid var(--msp-line);
  border-radius: 18px;
  background: color-mix(in srgb, var(--card) 88%, transparent);
  box-shadow: var(--msp-shadow-lifted);
  -webkit-backdrop-filter: var(--glass-filter, blur(18px) saturate(160%) brightness(0.72));
  backdrop-filter: var(--glass-filter, blur(18px) saturate(160%) brightness(0.72));
  color: var(--foreground);
}
.msp-pop__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.msp-pop__item {
  display: flex;
  align-items: stretch;
}
.msp-pop__main {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 10px;
  min-width: 0;
  min-height: 48px;
  padding: 0 12px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 15px;
  text-align: start;
  cursor: pointer;
}
.msp-pop__main[aria-current='true'] {
  background: color-mix(in srgb, var(--primary) 14%, transparent);
}
.msp-pop__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.msp-pop__close {
  display: grid;
  flex: none;
  place-items: center;
  width: 48px;
  min-height: 48px;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--muted-foreground);
  cursor: pointer;
}
.msp-pop__empty {
  padding: 12px;
  color: var(--muted-foreground);
  font-size: 14px;
}
.msp-pop__main:focus-visible,
.msp-pop__close:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: -2px;
}
@media (hover: hover) {
  .msp-pop__main:hover,
  .msp-pop__close:hover {
    background: var(--muted);
  }
}
.msp-pop__main[data-gos-air],
.msp-pop__close[data-gos-air] {
  background: var(--muted);
}
.msp-pop-enter-active,
.msp-pop-leave-active,
.msp-fade-enter-active,
.msp-fade-leave-active {
  transition:
    opacity 200ms var(--msp-ease),
    transform 200ms var(--msp-ease);
}
.msp-pop-enter-from,
.msp-pop-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
.msp-pop--up.msp-pop-enter-from,
.msp-pop--up.msp-pop-leave-to {
  transform: translateY(6px);
}
.msp-fade-enter-from,
.msp-fade-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .msp-node,
  .msp-win,
  .msp-body,
  .msp-away,
  .msp-chip__pill,
  .msp-grip,
  .msp-grip[data-msp-off],
  .msp-node[data-gos-max] .msp-grip,
  .msp-zone__tab,
  .msp-zone__home,
  .msp-zone__btn,
  .msp-zone,
  .msp-zone::after {
    transition: none;
    animation: none;
  }
  .msp-held-fade-enter-active,
  .msp-held-fade-leave-active,
  .msp-carried-enter-active,
  .msp-carried-leave-active {
    transition: none;
  }
  .msp-pop-enter-active,
  .msp-pop-leave-active,
  .msp-fade-enter-active,
  .msp-fade-leave-active {
    transition: opacity 150ms linear;
  }
  .msp-pop-enter-from,
  .msp-pop-leave-to,
  .msp-pop--up.msp-pop-enter-from,
  .msp-pop--up.msp-pop-leave-to {
    transform: none;
  }
  .msp-ghost {
    display: none;
  }
}
</style>
