<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import { useMastokLocale } from 'mastok'
import { MHandsPreview, type SourceLike } from 'mastok/hands'
import { handPoints } from './data/points'

const locale = useMastokLocale()

// A fake source that sends the 21 points of two hands. A real one is gesture-os's camera source.
const listeners = new Set<Parameters<NonNullable<SourceLike['onFrame']>>[0]>()
const source: SourceLike = {
  status: 'live',
  error: '',
  onStatus: () => () => {},
  onFrame: (fn) => (listeners.add(fn), () => void listeners.delete(fn)),
}
const timer = setInterval(() => {
  const t = performance.now()
  listeners.forEach((fn) => fn({
    t, aspect: 4 / 3, mirror: true,
    hands: [
      { points: handPoints(0.3, 0.86, 0.3, 0.5 + Math.sin(t / 600) * 0.5), handedness: 'right' },
      { points: handPoints(0.72, 0.8 + Math.sin(t / 900) * 0.03, 0.27, 0), handedness: 'left' },
    ],
  }))
}, 66)
onBeforeUnmount(() => clearInterval(timer))

// Stands for the camera picture: an app passes its <video> element.
const picture = document.createElement('canvas')
picture.width = 640
picture.height = 480
const g = picture.getContext('2d')!
g.fillStyle = '#3d4652'
g.fillRect(0, 0, 640, 480)
</script>

<template>
  <div class="demo">
    <!-- Without `image`, a plain ground. -->
    <MHandsPreview :source="source" :image="picture" :mode="locale === 'fr' ? 'Rotation' : 'Rotate'" max-width="420px" />
  </div>
</template>

<style scoped>
.demo { display: flex; justify-content: center; width: 100%; color: var(--foreground); }
.demo :deep(> *) { width: 100%; }
</style>
