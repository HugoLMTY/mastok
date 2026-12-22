<!--
  Internal. Swaps the one keyed child of its slot (a cross-fade, the old one out then the new one in) and animates the
  size of the block between the two, so a container that wraps content of different heights (a sheet, a strip) glides
  from one to the other instead of jumping when the old content leaves. The size is only pinned while a swap runs: the
  rest of the time the block has its natural size (no height to measure, no lag when the content itself changes).

  Give the slot an element with a `key`, rendered with `v-if` while there is something to show: going from nothing to
  something is an enter, not a swap, so the block never passes through an empty state.
-->
<template>
  <div class="ml-swapbox" :class="{ 'is-sizing': pinned !== null }" :style="pinned !== null ? { height: `${pinned}px` } : undefined">
    <div ref="inner" class="ml-swapbox__in">
      <Transition name="ml-swap" mode="out-in" @before-leave="onBeforeLeave" @after-enter="onAfterEnter">
        <slot />
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const inner = ref<HTMLElement | null>(null)
/** The height the block is held at while a swap runs (px), null = natural. */
const pinned = ref<number | null>(null)
let observer: ResizeObserver | null = null
let release: ReturnType<typeof setTimeout> | undefined

function onBeforeLeave() {
  clearTimeout(release)
  pinned.value = inner.value?.offsetHeight ?? null
}
/** The new content is in: follow its size (the box's transition does the gliding). */
function follow() {
  if (pinned.value === null || !inner.value) return
  const h = inner.value.offsetHeight
  if (h !== pinned.value) pinned.value = h
}
function onAfterEnter() {
  clearTimeout(release)
  release = setTimeout(() => { pinned.value = null }, 400)
}
onMounted(() => {
  if (typeof ResizeObserver === 'undefined' || !inner.value) return
  observer = new ResizeObserver(follow)
  observer.observe(inner.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  clearTimeout(release)
})
</script>

<style>
/* Both are block formatting contexts: the margins of the content stay inside, so the measured height is the real one. */
.ml-swapbox {
  display: flow-root;
  min-width: 0;
}
.ml-swapbox.is-sizing {
  overflow: hidden;
  transition: height var(--ml-motion, 0.3s) var(--ml-ease, cubic-bezier(0.3, 0.8, 0.25, 1));
}
.ml-swapbox__in {
  display: flow-root;
  min-width: 0;
}
@media (prefers-reduced-motion: reduce) {
  .ml-swapbox.is-sizing {
    transition: none;
  }
}
</style>
