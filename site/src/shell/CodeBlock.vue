<template>
  <div class="s-pre">
    <pre tabindex="0"><code v-html="html" /></pre>
    <CopyButton :text="code" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import CopyButton from './CopyButton.vue'
import { highlight } from './highlight'

const props = defineProps<{ code: string }>()
// highlight() escapes everything it returns.
const html = computed(() => highlight(props.code))
</script>
