<!--
  MPresenceAvatars — the participants as a row of round, overlapping avatars (initials on the participant's colour; me
  first, with a ring). Past `max` the rest sit behind a "+N" chip that opens the list.

  Each avatar is a button named "{name}, {role}" (texts); {name} is `participantLabel(p)`: for another account the name its
  server vouches for (`user`), else the screen's name. Small marks: a crown for the owner of the session, a link for
  someone of another account (`kind: 'bridge'`), and for the role when it is not `full` a speech bubble (comments) or an eye
  (observer); they are described, not part of the name. A ring shows whom I follow, a dot who follows me.

  Activating someone else's avatar (click, Enter, Space, ArrowDown) opens a small menu: "Suivre" / "Ne plus suivre"
  (`presence.follow`) and, when I am an owner, the three roles as radio items (`presence.setRole`), or those of `roles`. Arrows, Home, End move
  in the menu, Escape closes it and gives the focus back, so does a press outside. My own avatar opens nothing.

  Props   presence  canvas (a gesture-os `PlaceCanvas`: only the people who show it)  max (default 5)  size (px, default 36; 44 at least on touch screens)  texts
          roles (the roles an owner may give: a list, or `(participant) => list`; default the three; shown in the order of
          `ROLES`, unknown values and duplicates dropped; fewer than two for a participant: no role group for them)
  Menu semantics: `role="menu"` of `menuitem` and a `group` of `menuitemradio`.
-->
<template>
  <div ref="root" class="mp-avatars" role="group" :aria-label="t.groupLabel" :style="{ '--mp-size': `${size}px` }" v-bind="NOAIR">
    <button
      v-for="p in visible"
      :key="p.id"
      type="button"
      class="mp-avatar"
      :class="{ 'mp-avatar--open': open?.kind === 'participant' && open.id === p.id }"
      v-bind="dataOf(p)"
      :aria-label="nameOf(p)"
      :aria-describedby="marksOf(p) ? `${uid}-${p.id}` : undefined"
      :aria-current="p.self ? 'true' : undefined"
      :aria-haspopup="p.self ? undefined : 'menu'"
      :aria-expanded="p.self ? undefined : open?.kind === 'participant' && open.id === p.id"
      :style="{ '--mp-color': p.color, '--mp-ink': readableInk(p.color) }"
      @click="(e) => onAvatar(p, e.currentTarget as HTMLElement)"
      @keydown.down.prevent="(e) => !p.self && openParticipant(p.id, e.currentTarget as HTMLElement)"
    >
      <span class="mp-avatar__initials" aria-hidden="true">{{ initials(participantLabel(p)) }}</span>
      <span v-if="p.owner" class="mp-mark mp-mark--owner" aria-hidden="true"><MPresenceIcon name="crown" :size="10" /></span>
      <span v-if="p.kind === 'bridge'" class="mp-mark mp-mark--bridge" aria-hidden="true"><MPresenceIcon name="link" :size="10" /></span>
      <span v-if="p.role !== 'full'" class="mp-mark mp-mark--role" aria-hidden="true">
        <MPresenceIcon :name="p.role === 'comment' ? 'message-circle' : 'eye'" :size="10" />
      </span>
      <span v-if="followerIds.has(p.id)" class="mp-dot" aria-hidden="true" />
      <span v-if="marksOf(p)" :id="`${uid}-${p.id}`" class="mp-sr">{{ marksOf(p) }}</span>
    </button>

    <button
      v-if="rest.length"
      type="button"
      class="mp-avatar mp-more"
      :class="{ 'mp-avatar--open': open?.kind === 'more' }"
      :aria-label="fill(t.moreLabel, { n: rest.length })"
      aria-haspopup="menu"
      :aria-expanded="open?.kind === 'more'"
      @click="(e) => onMore(e.currentTarget as HTMLElement)"
      @keydown.down.prevent="(e) => onMore(e.currentTarget as HTMLElement)"
    >
      <span aria-hidden="true">+{{ rest.length }}</span>
    </button>

    <Transition name="mp-menu">
      <div
        v-if="open && menuTarget !== undefined"
        ref="menu"
        :key="open.kind === 'more' ? 'more' : open.id"
        class="mp-menu"
        role="menu"
        :aria-label="open.kind === 'more' ? t.moreMenuLabel : fill(t.menuLabel, { name: menuTarget ? participantLabel(menuTarget) : '' })"
        :style="{ left: `${open.left}px` }"
        @keydown="onMenuKey"
      >
        <template v-if="open.kind === 'more'">
          <button v-for="p in rest" :key="p.id" type="button" role="menuitem" class="mp-item" tabindex="-1" @click="pick(p)">
            <span class="mp-item__swatch" :style="{ '--mp-color': p.color, '--mp-ink': readableInk(p.color) }" aria-hidden="true">{{ initials(participantLabel(p)) }}</span>
            <span class="mp-item__text">{{ nameOf(p) }}</span>
          </button>
        </template>
        <template v-else-if="menuTarget">
          <button type="button" role="menuitem" class="mp-item" tabindex="-1" @click="toggleFollow(menuTarget)">
            <MPresenceIcon name="eye" :size="16" />
            <span class="mp-item__text">{{ following?.id === menuTarget.id ? t.unfollow : t.follow }}</span>
          </button>
          <div v-if="canSetRole(menuTarget) && rolesFor(menuTarget).length > 1" role="group" class="mp-roles" :aria-label="t.roleGroupLabel">
            <button
              v-for="r in rolesFor(menuTarget)"
              :key="r"
              type="button"
              role="menuitemradio"
              class="mp-item"
              tabindex="-1"
              :aria-checked="menuTarget.role === r"
              v-bind="{ 'data-role': r }"
              @click="chooseRole(menuTarget, r)"
            >
              <span class="mp-radio" aria-hidden="true" />
              <span class="mp-item__text">{{ t[ROLE_TEXT[r]] }}</span>
            </button>
          </div>
        </template>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onScopeDispose, shallowRef, useId, watch } from 'vue'
import { initials, readableInk } from './color'
import { MPresenceIcon } from './icon'
import { participantLabel } from './label'
import { isSubSpace } from './space'
import { ROLES, ROLE_TEXT, fill, useMPresenceTexts, type MPresenceTexts } from './texts'
import type { ParticipantLike, PlaceCanvasLike, PresenceLike, PresenceRole } from './types'
import { usePresence } from './use'

/** The markers gesture-os's air-tap and drag skip. */
const NOAIR = { 'data-gos-no-drag': '', 'data-gos-no-air': '' } as const

type Open = { kind: 'participant'; id: string; left: number } | { kind: 'more'; left: number }

const props = withDefaults(defineProps<{
  presence?: PresenceLike | null
  max?: number
  size?: number
  texts?: Partial<MPresenceTexts>
  roles?: readonly PresenceRole[] | ((p: ParticipantLike) => readonly PresenceRole[])
  canvas?: PlaceCanvasLike | null
}>(), {
  presence: null,
  canvas: null,
  max: 5,
  size: 36,
})

const t = useMPresenceTexts(() => props.texts)
const uid = useId()
const { participants, self, following, followers } = usePresence(() => props.presence)

const root = shallowRef<HTMLElement | null>(null)
const menu = shallowRef<HTMLElement | null>(null)
const open = shallowRef<Open | null>(null)
let anchor: HTMLElement | null = null

// With a `canvas`: only the people who show it (`canvas.here()`, kept up to date by its `here` event).
const onCanvas = shallowRef<ReadonlySet<string> | null>(null)
watch(
  () => props.canvas,
  (c, _old, onCleanup) => {
    if (!c) { onCanvas.value = null; return }
    const read = (list: readonly ParticipantLike[]) => { onCanvas.value = new Set(list.map((p) => p.id)) }
    read(c.here())
    onCleanup(c.on('here', read))
  },
  { immediate: true, flush: 'sync' },
)
// Whoever aims at a sub-space of the canvas (`canvas.space + '/…'`, a room of a 3D view) shows it too.
const shown = computed(() => {
  const here = onCanvas.value
  if (!here) return participants.value
  const space = props.canvas?.space
  return participants.value.filter((p) => here.has(p.id) || (space !== undefined && isSubSpace(space, p.cursor?.space)))
})
const ordered = computed(() => [...shown.value.filter((p) => p.self), ...shown.value.filter((p) => !p.self)])
const shownCount = computed(() => Math.max(0, Math.floor(props.max)))
const visible = computed(() => (ordered.value.length > shownCount.value ? ordered.value.slice(0, shownCount.value) : ordered.value))
const rest = computed(() => ordered.value.slice(visible.value.length))
const followerIds = computed(() => new Set(followers.value.map((p) => p.id)))
const menuTarget = computed(() => (open.value?.kind === 'participant' ? participants.value.find((p) => p.id === (open.value as { id: string }).id) : null))

const nameOf = (p: ParticipantLike) => fill(t.value.avatarLabel, { name: participantLabel(p), role: t.value[ROLE_TEXT[p.role]] })
/** What the marks mean, as one sentence for assistive technology (empty when there is none). */
function marksOf(p: ParticipantLike): string {
  const parts: string[] = []
  if (p.self) parts.push(t.value.selfMark)
  if (p.owner) parts.push(t.value.ownerMark)
  if (p.kind === 'bridge') parts.push(t.value.bridgeMark)
  if (following.value?.id === p.id) parts.push(t.value.followingMark)
  if (followerIds.value.has(p.id)) parts.push(t.value.followerMark)
  return parts.join('. ')
}
const dataOf = (p: ParticipantLike) => ({
  'data-participant': p.id,
  'data-role': p.role,
  'data-self': p.self ? '' : undefined,
  'data-following': following.value?.id === p.id ? '' : undefined,
  'data-follower': followerIds.value.has(p.id) ? '' : undefined,
})
const canSetRole = (p: ParticipantLike) => !!self.value?.owner && !p.self
/** The roles an owner may give to `p`: `props.roles` (all three by default) in the order of `ROLES`, unknown values and duplicates dropped. */
function rolesFor(p: ParticipantLike): PresenceRole[] {
  const given = props.roles === undefined ? ROLES : typeof props.roles === 'function' ? props.roles(p) : props.roles
  return ROLES.filter((r) => Array.isArray(given) && given.includes(r))
}

function openAt(next: Open, el: HTMLElement) {
  anchor = el
  open.value = next
  void nextTick(() => {
    keepInView()
    menu.value?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus()
  })
}
/** Slides the menu left when it would overflow the right edge of the window (or right when it overflows the left one). */
function keepInView() {
  const m = menu.value
  if (!m || !anchor || typeof window === 'undefined') return
  const w = m.offsetWidth
  const x = anchor.getBoundingClientRect().left
  const edge = 8
  const shift = Math.min(0, window.innerWidth - edge - (x + w))
  const left = (open.value?.left ?? 0) + Math.max(shift, edge - x)
  if (w > 0) m.style.left = `${left}px`
}
function close(restoreFocus = false) {
  if (!open.value) return
  open.value = null
  if (restoreFocus) anchor?.focus()
}
function openParticipant(id: string, el: HTMLElement) {
  openAt({ kind: 'participant', id, left: el.offsetLeft }, el)
}
function onAvatar(p: ParticipantLike, el: HTMLElement) {
  if (p.self) return
  if (open.value?.kind === 'participant' && open.value.id === p.id) close()
  else openParticipant(p.id, el)
}
function onMore(el: HTMLElement) {
  if (open.value?.kind === 'more') close()
  else openAt({ kind: 'more', left: el.offsetLeft }, el)
}
function pick(p: ParticipantLike) {
  if (p.self || !anchor) { close(true); return }
  openAt({ kind: 'participant', id: p.id, left: open.value?.left ?? 0 }, anchor)
}
function toggleFollow(p: ParticipantLike) {
  props.presence?.follow(following.value?.id === p.id ? null : p.id)
  close(true)
}
function chooseRole(p: ParticipantLike, role: PresenceRole) {
  if (!rolesFor(p).includes(role)) return
  if (role !== p.role) props.presence?.setRole(p.id, role)
  close(true)
}

function onMenuKey(e: KeyboardEvent) {
  const items = [...(menu.value?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
  if (!items.length) return
  const at = items.indexOf(document.activeElement as HTMLElement)
  let next = -1
  if (e.key === 'ArrowDown') next = (at + 1) % items.length
  else if (e.key === 'ArrowUp') next = (at <= 0 ? items.length : at) - 1
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = items.length - 1
  else if (e.key === 'Tab') { close(); return }
  else return
  e.preventDefault()
  items[next]?.focus()
}

// While a menu is open: Escape closes it (and keeps the page's other Escape handlers out), a press outside closes it.
watch(open, (o, _old, onCleanup) => {
  if (!o) return
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    e.stopPropagation()
    close(root.value?.contains(document.activeElement) ?? false)
  }
  const onPress = (e: Event) => { if (!root.value?.contains(e.target as Node)) close() }
  document.addEventListener('keydown', onKey)
  document.addEventListener('pointerdown', onPress, true)
  onCleanup(() => {
    document.removeEventListener('keydown', onKey)
    document.removeEventListener('pointerdown', onPress, true)
  })
})
// The person left, or the list changed under the menu.
watch([menuTarget, rest], () => {
  if (open.value?.kind === 'participant' && !menuTarget.value) close()
  else if (open.value?.kind === 'more' && !rest.value.length) close()
})
onScopeDispose(() => { open.value = null })
</script>

<style>
.mp-avatars {
  --mp-size-eff: var(--mp-size, 36px);
  --mp-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  position: relative;
  display: inline-flex;
  align-items: center;
  padding-inline-start: calc(var(--mp-overlap, 0.28) * var(--mp-size-eff));
}
@media (pointer: coarse) {
  .mp-avatars {
    --mp-size-eff: max(var(--mp-size, 36px), 44px);
  }
}
.mp-avatar {
  position: relative;
  box-sizing: border-box;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--mp-size-eff);
  height: var(--mp-size-eff);
  margin: 0;
  margin-inline-start: calc(var(--mp-overlap, 0.28) * var(--mp-size-eff) * -1);
  padding: 0;
  border: 2px solid var(--mp-gap, var(--card, #fff));
  border-radius: 50%;
  background: var(--mp-color, #71717a);
  color: var(--mp-ink, #fff);
  font: inherit;
  font-size: calc(var(--mp-size-eff) * 0.36);
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.15s var(--mp-ease), box-shadow 0.15s ease;
}
.mp-avatar[data-self] {
  box-shadow: 0 0 0 2px var(--mp-self-ring, var(--foreground, #18181b));
  cursor: default;
}
.mp-avatar[data-following] {
  box-shadow: 0 0 0 2px var(--mp-follow-ring, var(--primary, #3d6be5));
}
@media (hover: hover) {
  .mp-avatar:hover:not([data-self]) {
    z-index: 1;
    transform: translateY(-2px);
  }
}
.mp-avatar[data-gos-air]:not([data-self]) {
  z-index: 1;
  transform: translateY(-2px);
}
.mp-avatar:focus-visible,
.mp-avatar--open {
  z-index: 2;
  outline: 2px solid var(--ring, #3d6be5);
  outline-offset: 2px;
}
.mp-avatar--open:not(:focus-visible) {
  outline: none;
  box-shadow: 0 0 0 2px var(--ring, #3d6be5);
}
.mp-more {
  background: var(--mp-more-fill, var(--muted, #e4e4e7));
  color: var(--mp-more-ink, var(--foreground, #18181b));
  --mp-color: var(--muted, #e4e4e7);
}
.mp-mark {
  position: absolute;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: calc(var(--mp-size-eff) * 0.42);
  height: calc(var(--mp-size-eff) * 0.42);
  min-width: 14px;
  min-height: 14px;
  border: 1px solid var(--border, #d4d4d8);
  border-radius: 50%;
  background: var(--card, #fff);
  color: var(--foreground, #18181b);
}
.mp-mark .mp-svg {
  width: 62%;
  height: 62%;
}
.mp-mark--owner {
  top: -4px;
  right: -4px;
  color: var(--mp-owner, var(--chart-4, #b45309));
}
.mp-mark--bridge {
  top: -4px;
  left: -4px;
}
.mp-mark--role {
  right: -4px;
  bottom: -4px;
}
.mp-dot {
  position: absolute;
  bottom: -2px;
  left: -2px;
  width: 10px;
  height: 10px;
  border: 2px solid var(--mp-gap, var(--card, #fff));
  border-radius: 50%;
  background: var(--mp-follower, var(--chart-2, #16a34a));
}
.mp-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.mp-menu {
  position: absolute;
  top: calc(100% + 6px);
  z-index: var(--mp-z, 30);
  box-sizing: border-box;
  display: grid;
  gap: 2px;
  min-width: 190px;
  max-width: min(280px, 90vw);
  padding: 6px;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: 16px;
  corner-shape: squircle;
  background: color-mix(in srgb, var(--card, #fff) 94%, transparent);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  box-shadow: var(--glass-shadow, 0 6px 22px rgb(0 0 0 / 18%));
  color: var(--foreground, #18181b);
  font-size: 14px;
}
.mp-roles {
  display: grid;
  gap: 2px;
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px solid var(--border, #d4d4d8);
}
.mp-item {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.mp-item__text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mp-item__swatch {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--mp-color, #71717a);
  color: var(--mp-ink, #fff);
  font-size: 10px;
  font-weight: 700;
}
@media (hover: hover) {
  .mp-item:hover {
    background: color-mix(in srgb, var(--foreground, #18181b) 8%, transparent);
  }
}
.mp-item[data-gos-air] {
  background: color-mix(in srgb, var(--foreground, #18181b) 8%, transparent);
}
.mp-item:focus-visible {
  outline: 2px solid var(--ring, #3d6be5);
  outline-offset: -2px;
}
.mp-radio {
  box-sizing: border-box;
  flex: none;
  width: 16px;
  height: 16px;
  border: 2px solid var(--muted-foreground, #71717a);
  border-radius: 50%;
}
.mp-item[aria-checked='true'] .mp-radio {
  border-color: var(--primary, #3d6be5);
  background: radial-gradient(circle, var(--primary, #3d6be5) 0 38%, transparent 42%);
}
.mp-menu-enter-active,
.mp-menu-leave-active {
  transition: opacity 0.15s ease, translate 0.18s var(--mp-ease, ease);
}
.mp-menu-enter-from,
.mp-menu-leave-to {
  opacity: 0;
  translate: 0 -4px;
}
@media (prefers-reduced-motion: reduce) {
  .mp-avatar {
    transition: none;
  }
  .mp-avatar:hover:not([data-self]),
  .mp-avatar[data-gos-air]:not([data-self]) {
    transform: none;
  }
  .mp-menu-enter-active,
  .mp-menu-leave-active {
    transition: opacity 0.1s linear;
  }
  .mp-menu-enter-from,
  .mp-menu-leave-to {
    translate: none;
  }
}
</style>
