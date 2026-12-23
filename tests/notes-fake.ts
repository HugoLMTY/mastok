/*
 * A small, faithful stand-in for `createNotes` of `gesture-os/handoff`: the same rules (limits, pinned notes, what `send`
 * does to a note, the events after the change), with what leaves the screen held until the test answers.
 */
import type {
  NoteLike,
  NoteReceivedLike,
  NoteSendResultLike,
  NotesLike,
  TargetLike,
  TransferMode,
  TransferResultLike,
} from '../src/notes'

export interface PendingSend { id: string; to: string; mode: TransferMode; settle(r?: Partial<NoteSendResultLike> | { ok: false; reason: string }): void }

export function fakeNotes(opts: { targets?: TargetLike[] } = {}) {
  let list: readonly NoteLike[] = []
  let targets = opts.targets ?? []
  let n = 0
  let aimed: string | null = null
  const listeners = new Map<string, Set<(e: never) => void>>()
  const emit = (type: string, e: unknown) => listeners.get(type)?.forEach((fn) => fn(e as never))
  const calls: [string, ...unknown[]][] = []
  const pending: PendingSend[] = []
  const commit = (next: readonly NoteLike[]) => { list = next; emit('change', list) }
  const get = (id: string) => list.find((x) => x.id === id) ?? null
  const change = (id: string, patch: Partial<NoteLike>) => {
    if (!get(id)) return false
    commit(list.map((x) => (x.id === id ? { ...x, ...patch, t: x.t + 1 } : x)))
    return true
  }
  const make = (init: Partial<NoteLike> = {}): NoteLike => ({
    id: `n${++n}`, text: '', strokes: [], at: { x: 0.4, y: 0.4 }, pinned: false, page: null, author: null, from: null, t: 1, ...init,
  })
  const notes: NotesLike = {
    view: { kind: 'note' },
    list: () => list,
    get,
    create(init = {}) {
      calls.push(['create', init])
      if (list.length >= 30) return null
      const note = make({ text: init.text ?? '', at: init.at ?? { x: 0.4, y: 0.4 }, page: init.page ?? null, pinned: !!init.page })
      commit([...list, note])
      return note
    },
    edit(id, patch) { calls.push(['edit', id, patch]); return change(id, { text: (patch.text ?? '').slice(0, 1000) }) },
    stroke(id, points) {
      calls.push(['stroke', id, points])
      const x = get(id)
      const used = x?.strokes.reduce((a, s) => a + s.length / 2, 0) ?? 0
      if (!x || x.strokes.length >= 200 || points.length < 4 || used + points.length / 2 > 4000) return false
      return change(id, { strokes: [...x.strokes, points] })
    },
    undoStroke(id) { calls.push(['undo', id]); const x = get(id); return !!x?.strokes.length && change(id, { strokes: x.strokes.slice(0, -1) }) },
    clearStrokes(id) { calls.push(['clear', id]); return !!get(id)?.strokes.length && change(id, { strokes: [] }) },
    move(id, at) { calls.push(['move', id, at]); return !get(id)?.pinned && change(id, { at }) },
    pin(id, page = null) { calls.push(['pin', id, page]); return change(id, { pinned: true, page }) },
    unpin(id) { calls.push(['unpin', id]); return change(id, { pinned: false, page: null }) },
    close(id) { calls.push(['close', id]); if (!get(id)) return false; commit(list.filter((x) => x.id !== id)); return true },
    targets: () => targets,
    send(id, to, o = {}) {
      const mode = get(id)?.pinned ? 'copy' : (o.mode ?? 'move')
      const target = typeof to === 'string' ? to : to[0]!
      calls.push(['send', id, target, mode])
      return new Promise<NoteSendResultLike[]>((resolve) => pending.push({
        id, to: target, mode,
        settle(r) {
          const result = { ok: true, id: 'x', mode, to: target, note: id, ...r } as NoteSendResultLike
          if (result.ok && mode === 'move') commit(list.filter((x) => x.id !== id))
          resolve([result])
        },
      }))
    },
    async reply(id) {
      calls.push(['reply', id])
      const from = get(id)?.from
      if (!from || !targets.some((t) => t.id === from.id)) return { ok: false, id: null, reason: 'no-target', to: from?.id ?? '', note: id }
      return (await notes.send(id, from.id))[0]!
    },
    aim(id) {
      calls.push(['aim', id])
      const x = id === null ? null : get(id)
      aimed = x?.id ?? null
      return x ? (x.pinned ? 'copy' : 'move') : null
    },
    snapshot: () => ({ v: 1, notes: list.map((x) => ({ ...x })) }),
    restore(data) {
      const raw = (data as { notes?: NoteLike[] } | null)?.notes
      commit(Array.isArray(raw) ? raw.slice(0, 30) : [])
    },
    on(type: string, fn: (e: never) => void) {
      let set = listeners.get(type)
      if (!set) listeners.set(type, (set = new Set()))
      set.add(fn)
      return () => { set.delete(fn) }
    },
  }
  return {
    notes,
    calls,
    pending,
    called: (name: string) => calls.filter((c) => c[0] === name),
    listeners: () => [...listeners.values()].reduce((a, s) => a + s.size, 0),
    get aimed() { return aimed },
    setTargets(next: TargetLike[]) { targets = next },
    /** A note put there without the app asking: already on the screen. */
    put(init: Partial<NoteLike> = {}) { const note = make(init); commit([...list, note]); return note },
    /** A note arriving from another screen: the change first, then `received`. */
    receive(init: Partial<NoteLike> = {}, via?: NoteReceivedLike['via']) {
      const old = init.id ? get(init.id) : null
      const from = init.from ?? { id: 'peer', name: 'Salon' }
      const note = old ? { ...old, ...init, from } : make({ ...init, from })
      commit(old ? list.map((x) => (x.id === note.id ? note : x)) : [...list, note])
      emit('received', { note, from, updated: !!old, ...(via ? { via } : {}) })
      return note
    },
  }
}

/** The screen-edge controller: what it was asked, and an edge the test can aim. */
export function fakeSpatial(result: TransferResultLike | null = null) {
  const calls: [string, ...unknown[]][] = []
  const aims = new Set<(a: unknown) => void>()
  let settle: (r: TransferResultLike | null) => void = () => {}
  const spatial = {
    neighbours: () => [],
    start: (at: unknown, o: unknown) => { calls.push(['start', at, o]); return true },
    move: (at: unknown) => { calls.push(['move', at]) },
    end: (at: unknown) => { calls.push(['end', at]); return new Promise<TransferResultLike | null>((r) => { settle = r }) },
    cancel: () => { calls.push(['cancel']) },
    on: (type: string, fn: (a: unknown) => void) => {
      if (type !== 'aim') return () => {}
      aims.add(fn)
      return () => { aims.delete(fn) }
    },
  }
  return {
    spatial,
    calls,
    aim(edge: string | null, name = 'Salon') { aims.forEach((f) => f(edge ? { edge, target: { name } } : null)) },
    settle: (r: TransferResultLike | null = result) => settle(r),
  }
}
