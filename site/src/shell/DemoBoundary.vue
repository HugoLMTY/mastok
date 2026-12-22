<template>
  <div v-if="failure !== null" class="s-error" role="alert">
    <strong>{{ load ? t.demoError : t.demoMissing }}</strong>
    <code v-if="failure">{{ failure }}</code>
  </div>
  <component :is="demo" v-else-if="demo" />
</template>

<script setup lang="ts">
import { onErrorCaptured, ref, shallowRef, type Component } from 'vue'
import { t } from './i18n'

const props = defineProps<{ load?: () => Promise<Component> }>()
const demo = shallowRef<Component>()
const failure = ref<string | null>(props.load ? null : '')

const fail = (error: unknown) => {
  failure.value = error instanceof Error ? error.message : String(error)
}

props.load?.().then((component) => (demo.value = component), fail)

onErrorCaptured((error) => {
  console.error(error)
  fail(error)
  return false
})
</script>
