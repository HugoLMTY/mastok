<!--
  MNoteButton: "New note": makes one (`notes.create()`) and says which (`note`), so the app, or `MNotes.focus(id)`, puts
  the focus in it. Dimmed at the limit of notes, and its title says why. `MHandoffBar` draws it when given `notes`; alone,
  it goes wherever the app wants it.

  Props   notes  texts
  Events  note (the new note)
  Style   `--mh-handle-size` (48px), like the handle of the handoff
-->
<template>
  <button
    type="button"
    class="mn-button"
    :aria-label="t.newNote"
    :title="full ? t.notesFull : t.newNote"
    :aria-disabled="full"
    v-bind="{ 'data-gos-no-drag': '' }"
    @click="make"
  >
    <MFloatIcon name="sticky-note" :size="22" />
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { MFloatIcon } from '../icons'
import { useMNotesTexts, type MNotesTexts } from './texts'
import { NOTE_LIMITS, type NoteLike, type NotesLike } from './types'
import { useNotes } from './use'

const props = defineProps<{ notes: NotesLike; texts?: Partial<MNotesTexts> }>()
const emit = defineEmits<{ note: [note: NoteLike] }>()

const t = useMNotesTexts(() => props.texts)
const { list } = useNotes(() => props.notes)
const full = computed(() => list.value.length >= NOTE_LIMITS.notes)

function make() {
  if (full.value) return
  const note = props.notes.create()
  if (note) emit('note', note)
}
</script>

<style>
.mn-button {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: var(--mh-handle-size, 48px);
  height: var(--mh-handle-size, 48px);
  padding: 0;
  border: 1px solid color-mix(in srgb, var(--border, #d4d4d8) 80%, transparent);
  border-radius: calc(var(--mh-handle-size, 48px) / 2);
  background: color-mix(in srgb, var(--card, #fff) 82%, transparent);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  box-shadow: var(--glass-shadow, 0 4px 18px rgb(0 0 0 / 14%));
  color: var(--foreground, #18181b);
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.15s ease, opacity 0.15s ease;
}
@media (hover: hover) {
  .mn-button:hover {
    background: color-mix(in srgb, var(--foreground, #18181b) 8%, var(--card, #fff));
  }
}
.mn-button[data-gos-air] {
  background: color-mix(in srgb, var(--foreground, #18181b) 8%, var(--card, #fff));
}
.mn-button:focus-visible {
  outline: 2px solid var(--ring, #3d6be5);
  outline-offset: 2px;
}
.mn-button[aria-disabled='true'] {
  opacity: 0.45;
  cursor: default;
}
@media (prefers-reduced-motion: reduce) {
  .mn-button {
    transition: none;
  }
}
</style>
