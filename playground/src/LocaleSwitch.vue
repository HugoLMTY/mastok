<template>
  <div class="lang" role="group" aria-label="Language">
    <button
      v-for="l in ['fr', 'en'] as const"
      :key="l"
      type="button"
      class="lang__btn"
      :class="{ 'lang__btn--on': locale === l }"
      :aria-pressed="locale === l"
      @click="locale = l"
    >{{ l.toUpperCase() }}</button>
  </div>
</template>

<script setup lang="ts">
import { locale } from './locale'
</script>

<style scoped lang="scss">
.lang {
  position: fixed;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1000;
  display: flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--card);
}
.lang__btn {
  height: 32px;
  min-width: 44px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--card-foreground);
  font: inherit;
  cursor: pointer;
}
.lang__btn--on {
  background: var(--primary);
  color: var(--primary-foreground);
}
</style>
