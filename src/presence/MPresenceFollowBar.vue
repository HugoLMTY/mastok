<!--
  MPresenceFollowBar — what following looks like. While I follow someone: a slim banner in that person's colour, "Vous suivez
  {name}" and an "Arrêter" button (`presence.follow(null)`). While others follow me: a discreet line, "{name} vous suit" or
  "{n} personnes vous suivent".

  The host is `role="status"` (always there, so a screen reader hears the lines as they appear) and absolutely positioned
  in the nearest positioned ancestor, inside the safe area.

  Props   presence  placement ('top' | 'bottom', default 'top')  texts
-->
<template>
  <div class="mp-follow-host" :class="`mp-follow-host--${placement}`" role="status" aria-live="polite" v-bind="NOAIR">
    <Transition name="mp-follow">
      <div
        v-if="following"
        :key="following.id"
        class="mp-follow"
        v-bind="{ 'data-participant': following.id }"
        :style="{ '--mp-color': following.color, '--mp-ink': readableInk(following.color) }"
      >
        <span class="mp-follow__text">{{ fill(t.followBar, { name: participantLabel(following) }) }}</span>
        <button type="button" class="mp-follow__stop" @click="presence?.follow(null)">{{ t.stop }}</button>
      </div>
    </Transition>
    <Transition name="mp-follow">
      <p v-if="followedBy" class="mp-followed">{{ followedBy }}</p>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { readableInk } from './color'
import { participantLabel } from './label'
import { fill, useMPresenceTexts, type MPresenceTexts } from './texts'
import type { PresenceLike } from './types'
import { usePresence } from './use'

const NOAIR = { 'data-gos-no-drag': '', 'data-gos-no-air': '' } as const

const props = withDefaults(defineProps<{ presence?: PresenceLike | null; placement?: 'top' | 'bottom'; texts?: Partial<MPresenceTexts> }>(), {
  presence: null,
  placement: 'top',
})

const t = useMPresenceTexts(() => props.texts)
const { following, followers } = usePresence(() => props.presence)
const followedBy = computed(() => {
  const list = followers.value
  if (!list.length) return ''
  return list.length === 1 ? fill(t.value.followedByOne, { name: participantLabel(list[0]!) }) : fill(t.value.followedByMany, { n: list.length })
})
</script>

<style>
.mp-follow-host {
  --mp-ease: cubic-bezier(0.3, 0.8, 0.25, 1);
  position: absolute;
  left: 50%;
  z-index: var(--mp-z, 30);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  max-width: calc(100% - 2 * var(--mp-edge, 12px));
  transform: translateX(-50%);
  pointer-events: none;
}
.mp-follow-host--top {
  top: calc(var(--mp-edge, 12px) + env(safe-area-inset-top, 0px));
}
.mp-follow-host--bottom {
  bottom: calc(var(--mp-edge, 12px) + env(safe-area-inset-bottom, 0px));
  flex-direction: column-reverse;
}
.mp-follow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 36px;
  padding: 4px 4px 4px 16px;
  border-radius: 18px;
  corner-shape: squircle;
  background: var(--mp-color, #3d6be5);
  box-shadow: var(--glass-shadow, 0 4px 18px rgb(0 0 0 / 18%));
  color: var(--mp-ink, #fff);
  font-size: 14px;
  font-weight: 600;
  pointer-events: auto;
}
.mp-follow__stop {
  min-height: 44px;
  margin-block: -4px;
  padding: 0 14px;
  border: 0;
  border-radius: 18px;
  background: color-mix(in srgb, var(--mp-ink, #fff) 18%, transparent);
  color: inherit;
  font: inherit;
  cursor: pointer;
}
@media (hover: hover) {
  .mp-follow__stop:hover {
    background: color-mix(in srgb, var(--mp-ink, #fff) 30%, transparent);
  }
}
.mp-follow__stop[data-gos-air] {
  background: color-mix(in srgb, var(--mp-ink, #fff) 30%, transparent);
}
.mp-follow__stop:focus-visible {
  outline: 2px solid var(--mp-ink, #fff);
  outline-offset: -3px;
}
.mp-followed {
  margin: 0;
  padding: 2px 10px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--card, #fff) 85%, transparent);
  color: var(--muted-foreground, #52525b);
  font-size: 12px;
}
.mp-follow-enter-active,
.mp-follow-leave-active {
  transition: opacity 0.2s ease, translate 0.24s var(--mp-ease, ease);
}
.mp-follow-enter-from,
.mp-follow-leave-to {
  opacity: 0;
  translate: 0 -6px;
}
@media (prefers-reduced-motion: reduce) {
  .mp-follow-enter-active,
  .mp-follow-leave-active {
    transition: opacity 0.1s linear;
  }
  .mp-follow-enter-from,
  .mp-follow-leave-to {
    translate: none;
  }
}
</style>
