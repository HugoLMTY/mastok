<script setup lang="ts">
import { ref } from 'vue'
import { useMastokLocale } from 'mastok'
import { MDrag, vDragSource, vDropTarget, type MDragEvent } from 'mastok/drag'

const locale = useMastokLocale()
const tr = (en: string, fr: string) => (locale.value === 'fr' ? fr : en)
const fruits = [{ name: 'Kiwi', grams: 75 }, { name: 'Mango', grams: 200 }, { name: 'Fig', grams: 40 }]
const got = ref('')
// The events receive the bound values, not strings.
const drop = (e: MDragEvent) => {
  const fruit = e.source as (typeof fruits)[number]
  got.value = `${fruit.name}, ${fruit.grams} g`
}
</script>

<template>
  <MDrag class="demo" @drop="drop">
    <div class="row">
      <!-- A press on the button is not a drag. -->
      <span v-for="f in fruits" :key="f.name" v-drag-source="f" class="chip">
        {{ f.name }}
        <button type="button" @click="got = tr(`Info: ${f.name}`, `Info : ${f.name}`)">i</button>
      </span>
    </div>
    <div v-drop-target="{ id: 'basket' }" class="basket">{{ got || tr('Drop a fruit here', 'Déposez un fruit ici') }}</div>
  </MDrag>
</template>

<style scoped>
.demo { display: flex; flex-direction: column; gap: 14px; width: 100%; min-height: 170px; color: var(--foreground); }
.row { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 8px 0 14px; border: 1px solid var(--border); border-radius: 22px; background: var(--card); cursor: grab; }
.chip button { width: 28px; height: 28px; border: 0; border-radius: 14px; background: var(--muted); color: var(--foreground); cursor: pointer; }
.basket { display: grid; place-items: center; min-height: 96px; border: 2px dashed var(--border); border-radius: 14px; font-size: 14px; }
</style>
