<!--
  MHandoffName — a screen's name that keeps what tells it from the others. Internal to `mastok/handoff`.

  Props   name  all (the names shown together, this one included; default: just this one)  tail (code points, default 12)
  Renders `<span class="mh-name" title="{name}">` holding the head, which shrinks and ends with an ellipsis when it must, and
  the tail, which never shrinks (`splitNames`). The two parts are plain adjacent text, so the DOM text, and what assistive
  technology reads, is always the whole name (the ellipsis is only CSS); `title` has it too.
-->
<template>
  <span class="mh-name" :title="name">
    <template v-if="split.tail">
      <span class="mh-name__head" v-bind="{ 'data-name-head': '' }">{{ split.head }}</span>
      <span class="mh-name__tail" v-bind="{ 'data-name-tail': '' }">{{ split.tail }}</span>
    </template>
    <span v-else class="mh-name__head" v-bind="{ 'data-name-head': '' }">{{ name }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { splitName } from './names'

const props = withDefaults(defineProps<{ name: string; all?: readonly string[]; tail?: number }>(), { all: undefined, tail: 12 })
const split = computed(() => splitName(props.name, props.all ?? [props.name], { tail: props.tail }))
</script>

<style>
.mh-name {
  display: inline-flex;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
}
.mh-name__head {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  /* `pre`, not `nowrap`: the space that ends a head ("Machine · ") is not collapsed away from the tail */
  white-space: pre;
}
.mh-name__tail {
  flex: none;
  white-space: pre;
}
</style>
