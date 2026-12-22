import { computed, ref } from 'vue'
import { tr } from './i18n'
import { pages } from './registry'

export const query = ref('')

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Name matches first: what Enter opens. */
export const matches = computed(() => {
  const q = plain(query.value.trim())
  if (!q) return pages
  return pages.filter((p) => plain(`${p.name} ${p.entry} ${tr(p.summary)}`).includes(q))
})

export const firstMatch = computed(() => {
  const q = plain(query.value.trim())
  return q ? (matches.value.find((p) => plain(p.name).includes(q)) ?? matches.value[0]) : undefined
})
