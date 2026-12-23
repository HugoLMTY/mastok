<template>
  <section v-for="table in tables" :key="table.id" class="s-api" :aria-labelledby="`${uid}-${table.id}`">
    <h2 :id="`${uid}-${table.id}`">{{ table.title }} <span class="s-count">{{ table.rows.length }}</span></h2>
    <table class="s-table" :class="`s-table--${table.id}`">
      <thead>
        <tr>
          <th v-for="column in table.columns" :key="column.key" scope="col" :class="`s-col-${column.key}`">{{ column.label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in table.rows" :key="row.name">
          <th scope="row">
            <code class="s-name">{{ row.name }}</code>
            <span v-if="row.required" class="s-required">{{ t.required }}</span>
          </th>
          <td v-for="column in table.columns.slice(1)" :key="column.key" v-bind="{ 'data-label': column.label }" :class="{ 's-empty': !row[column.key] }">
            <span v-if="column.key === 'doc'"><Inline :text="row.doc ?? ''" /></span>
            <TypeCode v-else-if="row[column.key]" :code="String(row[column.key])" :refs="entry.refs" :self="name" />
            <span v-else aria-hidden="true">–</span>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import type { ApiEntry } from '../contract'
import Inline from './Inline.vue'
import TypeCode from './TypeCode.vue'
import { t } from './i18n'

const props = defineProps<{ entry: ApiEntry; name: string }>()
const uid = useId()

type Key = 'name' | 'type' | 'default' | 'doc'
type Row = { name: string; type: string; default?: string; doc: string; required?: boolean }

const tables = computed(() => {
  const l = t.value
  const build = (id: 'props' | 'events' | 'slots', typeLabel: string) => {
    const rows: Row[] = props.entry[id]
    const columns: { key: Key; label: string }[] = [
      { key: 'name', label: l.name },
      { key: 'type', label: typeLabel },
      { key: 'default', label: l.default },
      { key: 'doc', label: l.description },
    ]
    // A column nothing fills is left out.
    return { id, title: l[id], rows, columns: columns.filter((c) => c.key === 'name' || rows.some((r) => r[c.key])) }
  }
  return [build('props', l.type), build('events', l.payload), build('slots', l.bindings)].filter((table) => table.rows.length)
})
</script>
