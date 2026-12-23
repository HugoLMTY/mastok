/*
 * The notes of one browser tab, kept in localStorage. Two tabs of a browser are two screens, so each keeps its own notes:
 * the tab's id is in sessionStorage (it survives a reload), its notes in localStorage under `<key>.<tab>`, and it holds a
 * Web Lock of that name while it lives. The notes of a tab that is gone (its lock is free) are taken back by `adopt`.
 */
import { NOTE_LIMITS, type NotesLike, type NotesStoreLike } from './types'

export interface NotesLocalStoreOptions {
  /** Prefix of the storage keys and lock names (default `mastok.notes`). */
  key?: string
  /** Where the notes are kept (default `localStorage`). */
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'> | null
  /** Where the tab's id is kept (default `sessionStorage`). */
  session?: Pick<Storage, 'getItem' | 'setItem'> | null
  /** Web Locks (default `navigator.locks`; null: none, every tab keeps its id and nothing is adopted). */
  locks?: Pick<LockManager, 'request'> | null
}

export interface NotesLocalStore extends NotesStoreLike {
  /**
   * Call once, after `createNotes`. Takes the notes of the tabs that are gone into this one (also after the browser was
   * closed) and resolves with how many. In a duplicated tab, first empties the list copied from the other one.
   */
  adopt(notes: Pick<NotesLike, 'list' | 'snapshot' | 'restore'>): Promise<number>
  /** Releases the tab's lock. */
  destroy(): void
}

const attempt = <T>(fn: () => T, fallback: T): T => {
  try { return fn() } catch (err) { console.error(err); return fallback }
}
const newTab = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
const notesIn = (data: unknown): { id?: unknown }[] => {
  const list = (data as { notes?: unknown } | null)?.notes
  return Array.isArray(list) ? list.filter((n): n is { id?: unknown } => typeof n === 'object' && n !== null) : []
}

export function notesLocalStore(opts: NotesLocalStoreOptions = {}): NotesLocalStore {
  const key = opts.key ?? 'mastok.notes'
  // reading the property itself may throw (storage disabled)
  const storage = opts.storage !== undefined ? opts.storage : attempt(() => globalThis.localStorage ?? null, null)
  const session = opts.session !== undefined ? opts.session : attempt(() => globalThis.sessionStorage ?? null, null)
  const locks = opts.locks !== undefined ? opts.locks : attempt(() => globalThis.navigator?.locks ?? null, null)

  let tab = attempt(() => session?.getItem(`${key}.tab`) ?? null, null) || newTab()
  const remember = () => attempt(() => session?.setItem(`${key}.tab`, tab), undefined)
  remember()

  let release: (() => void) | null = null
  let destroyed = false
  let duplicated = false
  /** Until the lock is decided, a save is held back: the key may be another tab's. */
  let decided = !locks
  let held: { data: unknown } | null = null

  const write = (data: unknown) => attempt(() => storage?.setItem(`${key}.${tab}`, JSON.stringify(data)), undefined)
  const read = (k: string): unknown => attempt(() => JSON.parse(storage?.getItem(k) ?? 'null'), null)

  /** Takes the lock of this tab's key; false when another tab holds it. */
  const hold = (name: string) => new Promise<boolean>((done) => {
    void locks!.request(name, { ifAvailable: true }, (lock) => {
      done(lock !== null)
      if (lock === null || destroyed) return undefined
      return new Promise<void>((free) => { release = free })
    }).catch((err) => { console.error(err); done(true) })
  })

  const ready: Promise<void> = !locks ? Promise.resolve() : (async () => {
    if (!(await hold(`${key}.${tab}`))) {
      // a duplicated tab: its sessionStorage was copied
      duplicated = true
      tab = newTab()
      remember()
      held = null
      await hold(`${key}.${tab}`)
    }
    decided = true
    const waiting = held as { data: unknown } | null                // a save made while the lock was asked for
    if (waiting) write(waiting.data)
    held = null
  })().catch((err) => { console.error(err); decided = true })

  return {
    load: () => read(`${key}.${tab}`),
    save(data) {
      if (decided) write(data)
      else held = { data }
    },
    async adopt(notes) {
      await ready
      if (!locks || !storage || destroyed) return 0
      if (duplicated) {
        notes.restore(read(`${key}.${tab}`) ?? { v: 1, notes: [] })
        duplicated = false
      }
      const others = attempt(() => {
        const found: string[] = []
        for (let i = 0; i < storage.length; i++) {
          const k = storage.key(i)
          if (k?.startsWith(`${key}.`) && k !== `${key}.tab` && k !== `${key}.${tab}`) found.push(k)
        }
        return found
      }, [])
      let adopted = 0
      for (const other of others) {
        // taking the lock, not only reading who holds it: two new tabs cannot adopt the same notes
        await locks.request(other, { ifAvailable: true }, (lock) => {
          // destroyed while the lock was asked for: nothing is restored or removed, they wait for another tab
          if (lock === null || destroyed) return
          const theirs = notesIn(read(other))
          const mine = notesIn(notes.snapshot())
          const ids = new Set(mine.map((n) => n.id))
          const fresh = theirs.filter((n) => !ids.has(n.id))
          const room = Math.max(0, NOTE_LIMITS.notes - mine.length)
          const taken = fresh.slice(0, room)
          if (taken.length > 0) {
            const before = notes.list().length
            notes.restore({ v: 1, notes: [...mine, ...taken] })
            adopted += notes.list().length - before
            write(notes.snapshot())
          }
          // past the limit, what does not fit stays for a later tab
          attempt(() => {
            if (fresh.length > room) storage.setItem(other, JSON.stringify({ v: 1, notes: fresh.slice(room) }))
            else storage.removeItem(other)
          }, undefined)
        }).catch((err) => console.error(err))
      }
      return adopted
    },
    destroy() {
      destroyed = true
      release?.()
      release = null
    },
  }
}
