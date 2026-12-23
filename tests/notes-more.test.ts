/* The new-note button (in the handoff bar and alone), the local store, the preview, `useNotes`, the arrival of a note. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { MHandoffBar, useHandoffArrival, type HandoffLike, type TargetLike } from '../src/handoff'
import { MNoteButton, notePreview, notesLocalStore, useNotes } from '../src/notes'
import { fakeNotes } from './notes-fake'

const flush = async () => { for (let i = 0; i < 6; i++) { await Promise.resolve(); await nextTick() } }
afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks() })

function handoffWith(list: TargetLike[]) {
  const fns = new Set<(e: unknown) => void>()
  let targets = list
  const received = new Set<(e: unknown) => void>()
  return {
    handoff: {
      targets: () => targets,
      send: vi.fn(),
      cancel: vi.fn(),
      on: (type: string, fn: (e: unknown) => void) => {
        const set = type === 'targets' ? fns : type === 'received' ? received : new Set()
        set.add(fn)
        return () => { set.delete(fn) }
      },
    } as unknown as HandoffLike,
    set(next: TargetLike[]) { targets = next; fns.forEach((f) => f(next)) },
    receive(kind: string) { received.forEach((f) => f({ id: 't', kind, mode: 'move', peer: { id: 'p', name: 'P' } })) },
  }
}

describe('the new-note button', () => {
  it('is in the bar only with notes, and keeps the bar there without any screen', async () => {
    const f = fakeNotes()
    const x = handoffWith([])
    const without = mount(MHandoffBar, { props: { handoff: x.handoff } })
    expect(without.find('.mh-bar').exists()).toBe(false)
    const w = mount(MHandoffBar, { props: { handoff: x.handoff, notes: f.notes }, attachTo: document.body })
    expect(w.find('.mn-button').exists()).toBe(true)
    expect(w.find('.mh-handle').exists()).toBe(false)
    x.set([{ id: 'a', name: 'A', kind: 'own' }])
    await flush()
    expect(w.find('.mh-handle').exists()).toBe(true)
    await w.find('.mn-button').trigger('click')
    expect(f.called('create')).toHaveLength(1)
    expect((w.emitted('note') as unknown[][])[0]![0]).toMatchObject({ id: 'n1' })
    w.unmount()
    without.unmount()
  })

  it('is dimmed at 30 notes and says why', async () => {
    const f = fakeNotes()
    const w = mount(MNoteButton, { props: { notes: f.notes } })
    expect(w.attributes('title')).toBe('Nouvelle note')
    for (let i = 0; i < 30; i++) f.put()
    await flush()
    expect(w.attributes('aria-disabled')).toBe('true')
    expect(w.attributes('title')).toBe('Trop de notes : fermez-en une')
    await w.trigger('click')
    expect(f.called('create')).toHaveLength(0)
  })
})

function memory(init: Record<string, string> = {}) {
  const map = new Map(Object.entries(init))
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v) },
    removeItem: (k: string) => { map.delete(k) },
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() { return map.size },
  }
}
function fakeLocks() {
  const held = new Set<string>()
  return {
    held,
    request: (async (name: string, _o: unknown, fn: (lock: unknown) => unknown) => {
      if (held.has(name)) return fn(null)
      held.add(name)
      try { return await fn({ name }) }
      finally { held.delete(name) }
    }) as unknown as LockManager['request'],
  }
}
const saved = (...ids: string[]) => JSON.stringify({ v: 1, notes: ids.map((id) => ({ id, text: id })) })

describe('notesLocalStore', () => {
  it('gives the tab an id and keeps its notes under it', async () => {
    const storage = memory(), session = memory(), locks = fakeLocks()
    const a = notesLocalStore({ storage, session, locks })
    const tab = session.getItem('mastok.notes.tab')!
    await flush()
    a.save({ v: 1, notes: [{ id: 'x' }] })
    expect(storage.getItem(`mastok.notes.${tab}`)).toBe('{"v":1,"notes":[{"id":"x"}]}')
    expect(a.load()).toEqual({ v: 1, notes: [{ id: 'x' }] })
    expect(locks.held.has(`mastok.notes.${tab}`)).toBe(true)
    a.destroy()
    await flush()
    expect(locks.held.size).toBe(0)
    // a reload: same session, same notes
    expect(notesLocalStore({ storage, session, locks }).load()).toEqual({ v: 1, notes: [{ id: 'x' }] })
  })

  it('a duplicated tab takes a new id, starts empty and writes nothing over the other one', async () => {
    const storage = memory({ 'mastok.notes.one': saved('x') })
    const locks = fakeLocks()
    locks.held.add('mastok.notes.one')
    const session = memory({ 'mastok.notes.tab': 'one' })
    const store = notesLocalStore({ storage, session, locks })
    const f = fakeNotes()
    f.notes.restore(store.load())
    store.save(f.notes.snapshot())
    expect(await store.adopt(f.notes)).toBe(0)
    expect(session.getItem('mastok.notes.tab')).not.toBe('one')
    expect(f.notes.list()).toEqual([])
    expect(storage.getItem('mastok.notes.one')).toBe(saved('x'))
  })

  it('adopts the notes of the tabs that are gone, without doubles, and only those', async () => {
    const storage = memory({
      'mastok.notes.mine': saved('a'),
      'mastok.notes.gone': saved('a', 'b'),
      'mastok.notes.alive': saved('c'),
      'other.key': '1',
    })
    const locks = fakeLocks()
    locks.held.add('mastok.notes.alive')
    const store = notesLocalStore({ storage, session: memory({ 'mastok.notes.tab': 'mine' }), locks })
    const f = fakeNotes()
    f.notes.restore(store.load())
    expect(await store.adopt(f.notes)).toBe(1)
    expect(f.notes.list().map((n) => n.id)).toEqual(['a', 'b'])
    expect([...storage.map.keys()].sort()).toEqual(['mastok.notes.alive', 'mastok.notes.mine', 'other.key'])
    expect(JSON.parse(storage.getItem('mastok.notes.mine')!).notes).toHaveLength(2)
  })

  it('keeps what does not fit under the limit for later', async () => {
    const ids = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i}`)
    const storage = memory({ 'mastok.notes.mine': saved(...ids('a', 29)), 'mastok.notes.gone': saved('b0', 'b1') })
    const store = notesLocalStore({ storage, session: memory({ 'mastok.notes.tab': 'mine' }), locks: fakeLocks() })
    const f = fakeNotes()
    f.notes.restore(store.load())
    expect(await store.adopt(f.notes)).toBe(1)
    expect(JSON.parse(storage.getItem('mastok.notes.gone')!).notes.map((n: { id: string }) => n.id)).toEqual(['b1'])
  })

  it('destroyed while a lock is asked for: the other tab keeps its notes, nothing is restored', async () => {
    const storage = memory({ 'mastok.notes.gone': saved('b') })
    const inner = fakeLocks()
    let store!: ReturnType<typeof notesLocalStore>
    const request = ((name: string, o: unknown, fn: (lock: unknown) => unknown) => {
      if (name === 'mastok.notes.gone') store.destroy()
      return (inner.request as unknown as (n: string, o: unknown, f: (lock: unknown) => unknown) => Promise<unknown>)(name, o, fn)
    }) as unknown as LockManager['request']
    store = notesLocalStore({ storage, session: memory({ 'mastok.notes.tab': 'mine' }), locks: { request } })
    const f = fakeNotes()
    const restore = vi.spyOn(f.notes, 'restore')
    expect(await store.adopt(f.notes)).toBe(0)
    expect(restore).not.toHaveBeenCalled()
    expect(storage.getItem('mastok.notes.gone')).toBe(saved('b'))
  })

  it('without Web Locks adopts nothing', async () => {
    const storage = memory({ 'mastok.notes.gone': saved('b') })
    const store = notesLocalStore({ storage, session: memory(), locks: null })
    expect(await store.adopt(fakeNotes().notes)).toBe(0)
    expect(storage.map.has('mastok.notes.gone')).toBe(true)
  })

  it('survives a storage that throws and one that holds nonsense', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = () => { throw new Error('quota') }
    const storage = { getItem: broken, setItem: broken, removeItem: broken, key: broken, length: 1 }
    const store = notesLocalStore({ storage, session: storage, locks: fakeLocks() })
    expect(store.load()).toBeNull()
    expect(() => store.save({ v: 1, notes: [] })).not.toThrow()
    expect(await store.adopt(fakeNotes().notes)).toBe(0)
    expect(notesLocalStore({ storage: memory({ 'mastok.notes.t': '{' }), session: memory({ 'mastok.notes.tab': 't' }), locks: null }).load()).toBeNull()
  })
})

describe('notePreview', () => {
  const svg = (url: string) => decodeURIComponent(url.slice(url.indexOf(',') + 1))

  it('draws the text, escaped, and the strokes', () => {
    const url = notePreview({ text: `<a> & "b" 'c'\nsecond`, strokes: [[0, 0, 1, 1]] }, { tint: 'pink', ink: 'black' })
    expect(url.startsWith('data:image/svg+xml')).toBe(true)
    const out = svg(url)
    expect(out).toContain('&lt;a&gt; &amp; &quot;b&quot;')
    expect(out).not.toContain('<a>')
    expect(out).toContain('second')
    expect(out).toContain('fill="pink"')
    expect(out).toContain('<path d="M0 0')
    expect(new DOMParser().parseFromString(out, 'image/svg+xml').querySelector('parsererror')).toBeNull()
  })

  it('stays under 64 KB with the fullest note', () => {
    const stroke = Array.from({ length: 40 }, (_, i) => (i * 0.137) % 1)
    const url = notePreview({ text: '<&>é€'.repeat(200), strokes: Array.from({ length: 200 }, () => stroke) })
    expect(url.length).toBeLessThan(64 * 1024)
  })
})

describe('useNotes', () => {
  it('follows the list, the screens and what arrives, and lets go on unmount', async () => {
    const f = fakeNotes()
    const x = handoffWith([])
    let state!: ReturnType<typeof useNotes>
    const w = mount(defineComponent({ setup() { state = useNotes(f.notes, ref(x.handoff)); return () => h('div') } }))
    expect(state.list.value).toEqual([])
    f.receive({ text: 'hi' })
    expect(state.list.value).toHaveLength(1)
    expect(state.received.value?.note.text).toBe('hi')
    f.setTargets([{ id: 'a', name: 'A', kind: 'own' }])
    x.set([])
    await flush()
    expect(state.targets.value).toHaveLength(1)
    w.unmount()
    expect(f.listeners()).toBe(0)
  })
})

describe('the arrival of a note', () => {
  it('does not animate the view it arrives over', async () => {
    const x = handoffWith([])
    const onArrive = vi.fn()
    const host = document.createElement('div')
    Object.assign(host, { animate: () => ({ cancel() {} }) })
    document.body.append(host)
    const w = mount(defineComponent({ setup() { useHandoffArrival(x.handoff, host, { onArrive }); return () => h('div') } }))
    x.receive('note')
    expect(onArrive).not.toHaveBeenCalled()
    x.receive('board')
    expect(onArrive).toHaveBeenCalledTimes(1)
    w.unmount()
  })
})
