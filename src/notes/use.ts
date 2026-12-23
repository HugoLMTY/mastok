import { getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import type { NoteLike, NoteReceivedLike, NoteRefusedLike, NotesLike, TargetLike } from './types'

/** The part of the handoff that says the screens changed. */
export interface NotesTargetsSource {
  on(type: 'targets', fn: (targets: TargetLike[]) => void): () => void
}

export interface NotesState {
  /** The notes held (replaced whenever one changes). */
  list: ShallowRef<readonly NoteLike[]>
  /** The screens that accept notes. Followed through `handoff` when given, else as of the last `refreshTargets()`. */
  targets: ShallowRef<readonly TargetLike[]>
  refreshTargets(): readonly TargetLike[]
  /** The last note that arrived, and the last one refused (a new object each time, for animations). */
  received: ShallowRef<NoteReceivedLike | null>
  refused: ShallowRef<NoteRefusedLike | null>
}

/** A `createNotes` instance as reactive state; unsubscribed when the scope is disposed (or the instance changes). */
export function useNotes(
  notes: MaybeRefOrGetter<NotesLike | null | undefined>,
  handoff?: MaybeRefOrGetter<NotesTargetsSource | null | undefined>,
): NotesState {
  const list = shallowRef<readonly NoteLike[]>([])
  const targets = shallowRef<readonly TargetLike[]>([])
  const received = shallowRef<NoteReceivedLike | null>(null)
  const refused = shallowRef<NoteRefusedLike | null>(null)
  const refreshTargets = () => (targets.value = [...(toValue(notes)?.targets() ?? [])])

  const stopNotes = watch(
    () => toValue(notes),
    (n, _old, onCleanup) => {
      list.value = n ? n.list() : []
      received.value = null
      refused.value = null
      refreshTargets()
      if (!n) return
      const offs = [
        n.on('change', (next) => { list.value = next }),
        n.on('received', (e) => { received.value = { ...e } }),
        n.on('refused', (e) => { refused.value = { ...e } }),
      ]
      onCleanup(() => offs.forEach((off) => off()))
    },
    { immediate: true, flush: 'sync' },
  )
  const stopTargets = watch(
    () => toValue(handoff),
    (h, _old, onCleanup) => {
      if (!h) return
      refreshTargets()
      onCleanup(h.on('targets', () => { refreshTargets() }))
    },
    { immediate: true, flush: 'sync' },
  )
  if (getCurrentScope()) onScopeDispose(() => { stopNotes(); stopTargets() })
  return { list, targets, refreshTargets, received, refused }
}
