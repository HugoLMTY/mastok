<template>
  <code class="s-type" v-html="html" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { TypeRef } from '../contract'
import { highlight } from './highlight'
import { linkerFor } from './refs'

/** A type in a table cell, its known names linked. */
const props = defineProps<{ code: string; refs: Record<string, TypeRef>; self: string }>()
const html = computed(() => highlight(props.code, linkerFor(props.refs, props.self), false))
</script>
