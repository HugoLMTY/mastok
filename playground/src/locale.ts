import { ref } from 'vue'
import type { MastokLocale } from 'mastok'

/** The language of every mastok text in the playground, changed by the FR / EN switch at the top. */
export const locale = ref<MastokLocale>('fr')
