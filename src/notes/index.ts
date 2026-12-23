export { default as MNote } from './MNote.vue'
export { default as MNotes } from './MNotes.vue'
export { default as MNoteButton } from './MNoteButton.vue'
export { useNotes } from './use'
export type { NotesState, NotesTargetsSource } from './use'
export { notesLocalStore } from './store'
export type { NotesLocalStore, NotesLocalStoreOptions } from './store'
export { notePreview } from './preview'
export type { NotePreviewOptions } from './preview'
export { provideMNotesTexts, DEFAULT_NOTES_TEXTS as MNOTES_DEFAULT_TEXTS, MNOTES_TEXTS_FR, MNOTES_TEXTS_EN } from './texts'
export type { MNotesTexts } from './texts'
export { NOTE_LIMITS } from './types'
export type {
  NoteLike,
  NoteReceivedLike,
  NoteRefusalLike,
  NoteRefusedLike,
  NoteSendResultLike,
  NoteSentLike,
  NoteStrokeLike,
  NotesLike,
  NotesStoreLike,
  TargetLike,
  TransferMode,
  TransferResultLike,
} from './types'
