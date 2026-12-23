import { computed, inject, provide, toValue, type ComputedRef, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import { useMastokLocale, type MastokLocale } from '../locale'

/**
 * Every text the note components show or read out. `{name}` is replaced by a screen's name. The failures of a send come
 * from the handoff texts (`provideMHandoffTexts`).
 */
export interface MNotesTexts {
  noteLabel: string
  noteFromLabel: string
  from: string
  textLabel: string
  pin: string
  unpin: string
  draw: string
  drawingLabel: string
  close: string
  undoStroke: string
  clearStrokes: string
  drawingFull: string
  send: string
  sendLabel: string
  noTarget: string
  sendTo: string
  keepCopy: string
  reply: string
  replyGone: string
  /** A copy of the note arrived on `{name}`; the note itself stays here. */
  copiedTo: string
  /** Why the other screen did not take the note (the `code` of a failed send). */
  failSenderLimit: string
  failLimit: string
  failInvalid: string
  newNote: string
  notesFull: string
}

export const DEFAULT_NOTES_TEXTS: MNotesTexts = {
  noteLabel: 'Note',
  noteFromLabel: 'Note de : {name}',
  from: 'De : {name}',
  textLabel: 'Texte de la note',
  pin: 'Épingler',
  unpin: 'Détacher',
  draw: 'Dessiner',
  drawingLabel: 'Croquis de la note',
  close: 'Fermer la note',
  undoStroke: 'Annuler le dernier trait',
  clearStrokes: 'Effacer le croquis',
  drawingFull: 'Croquis plein',
  send: 'Envoyer',
  sendLabel: 'Envoyer la note',
  noTarget: 'Aucun autre écran',
  sendTo: 'Envoyer à {name}',
  keepCopy: 'Garder une copie',
  reply: 'Répondre',
  replyGone: 'Cet écran n’est plus là',
  copiedTo: 'Copie envoyée à {name}',
  failSenderLimit: '{name} a déjà trois notes de cet écran',
  failLimit: '{name} a déjà 30 notes',
  failInvalid: 'Note trop longue ou trop dessinée pour {name}',
  newNote: 'Nouvelle note',
  notesFull: 'Trop de notes : fermez-en une',
}

/** The French table (the same as `DEFAULT_NOTES_TEXTS`). */
export const MNOTES_TEXTS_FR: MNotesTexts = DEFAULT_NOTES_TEXTS

/** The English table. */
export const MNOTES_TEXTS_EN: MNotesTexts = {
  noteLabel: 'Note',
  noteFromLabel: 'Note from {name}',
  from: 'From {name}',
  textLabel: 'Note text',
  pin: 'Pin',
  unpin: 'Unpin',
  draw: 'Draw',
  drawingLabel: 'Note sketch',
  close: 'Close note',
  undoStroke: 'Undo last stroke',
  clearStrokes: 'Erase sketch',
  drawingFull: 'Sketch is full',
  send: 'Send',
  sendLabel: 'Send note',
  noTarget: 'No other screen',
  sendTo: 'Send to {name}',
  keepCopy: 'Keep a copy',
  reply: 'Reply',
  replyGone: 'That screen is gone',
  copiedTo: 'Copy sent to {name}',
  failSenderLimit: '{name} already has three notes from this screen',
  failLimit: '{name} already has 30 notes',
  failInvalid: 'Note too long or too detailed for {name}',
  newNote: 'New note',
  notesFull: 'Too many notes: close one',
}

const BY: Record<MastokLocale, MNotesTexts> = { fr: MNOTES_TEXTS_FR, en: MNOTES_TEXTS_EN }

const textsKey: InjectionKey<MaybeRefOrGetter<Partial<MNotesTexts>>> = Symbol('mastok.notes.texts')

/** Sets the texts of every note component below the calling component (merged over the ones provided above it). */
export function provideMNotesTexts(texts: MaybeRefOrGetter<Partial<MNotesTexts>>): void {
  const parent = inject(textsKey, null)
  provide(textsKey, () => ({ ...(parent ? toValue(parent) : {}), ...toValue(texts) }))
}

/** The texts of a component: the language's texts, then the provided ones, then its own `texts` prop. */
export function useMNotesTexts(own: () => Partial<MNotesTexts> | undefined): ComputedRef<MNotesTexts> {
  const provided = inject(textsKey, null)
  const locale = useMastokLocale()
  return computed(() => ({ ...BY[locale.value], ...(provided ? toValue(provided) : {}), ...(own() ?? {}) }))
}
