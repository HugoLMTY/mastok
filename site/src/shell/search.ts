import { computed, ref } from 'vue'
import { tr } from './i18n'
import { pages, types } from './registry'

export const query = ref('')

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Name matches first: what Enter opens. */
export const matches = computed(() => {
  const q = plain(query.value.trim())
  if (!q) return pages
  return pages.filter((p) => plain(`${p.name} ${p.functions?.join(' ') ?? ''} ${p.entry} ${tr(p.summary)}`).includes(q))
})

/** Types are only listed when searched for, by name. */
export const typeMatches = computed(() => {
  const q = plain(query.value.trim())
  return q ? types.filter((type) => plain(type.name).includes(q)) : []
})

/** A component first. */
export const firstMatch = computed(() => {
  const q = plain(query.value.trim())
  if (!q) return undefined
  return matches.value.find((p) => plain(p.name).includes(q)) ?? matches.value[0] ?? typeMatches.value[0]
})
