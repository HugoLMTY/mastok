<!--
  MSpaceControl — what MSpacePage draws in a control of the page (`kind: 'control'`) when the app gives no `control` slot: the three
  names mastok knows, `windows` (the count of windows and a button that opens the list, or the drawer), `layout` (Auto / Perso, native
  radios) and `add` (a button that opens the list of applications). Any other name draws nothing. Internal: it draws, the `Space`
  decides; it asks the page to open a list with the events `windows` and `apps`.
  Every button and radio carries `data-gos-no-grab`, so a control that the stage grabs by its whole surface still lets its own buttons work.
-->
<template>
  <template v-if="control === 'windows'">
    <span class="msp-ctl__label">{{ count }}</span>
    <button
      type="button"
      class="msp-ctl__btn"
      v-bind="NO_GRAB"
      :aria-label="t.windows"
      :aria-expanded="expanded"
      aria-haspopup="dialog"
      @click="emit('windows')"
    >
      <MFloatIcon name="layers" :size="18" />
    </button>
  </template>
  <fieldset v-else-if="control === 'layout'" class="msp-seg" v-bind="NO_GRAB" :aria-label="t.layout">
    <label class="msp-seg__item">
      <input class="msp-seg__input" type="radio" :name="name" value="auto" :checked="!own" @change="choose($event, false)" />
      <span class="msp-seg__text">{{ t.auto }}</span>
    </label>
    <label class="msp-seg__item">
      <input class="msp-seg__input" type="radio" :name="name" value="own" :checked="own" @change="choose($event, true)" />
      <span class="msp-seg__text">{{ t.own }}</span>
    </label>
  </fieldset>
  <button
    v-else-if="control === 'add' && hasApps"
    type="button"
    class="msp-ctl__btn msp-ctl__btn--wide"
    v-bind="NO_GRAB"
    :aria-label="t.add"
    :title="t.add"
    :aria-expanded="expanded"
    aria-haspopup="dialog"
    @click="emit('apps')"
  >
    <MFloatIcon name="plus" :size="18" />
  </button>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import { hasOwnLayout, type Space, type SpacePage, type SpaceProfile } from 'gesture-os/space'
import { MFloatIcon } from '../icons'
import { NO_GRAB } from './state'
import { countText, type MSpaceTexts } from './texts'

const props = defineProps<{
  space: Space
  control: string
  page: SpacePage
  profile: SpaceProfile
  /** How many windows the layout in force holds. */
  windows: number
  hasApps: boolean
  /** The list this control opens is open. */
  expanded: boolean
  t: MSpaceTexts
}>()
const emit = defineEmits<{ windows: []; apps: [] }>()

// The state is read on the page: a list of its own for this profile exists or not.
const own = computed(() => hasOwnLayout(props.page, props.profile.id))
const count = computed(() => countText(props.t, props.windows))
const name = `msp-layout-${useId()}`

/** The controller proposes the change; a radio it refused goes back to what the page says. */
function choose(event: Event, wantOwn: boolean) {
  const proposed = wantOwn ? props.space.ownLayout() : props.space.autoLayout()
  if (proposed) return
  const input = event.target as HTMLInputElement
  const group = input.closest('fieldset')?.querySelectorAll<HTMLInputElement>('input[type=radio]')
  group?.forEach((r) => { r.checked = (r.value === 'own') === own.value })
}
</script>
