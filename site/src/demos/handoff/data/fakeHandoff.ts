import { watch, type Ref } from 'vue'
import type { FailReason, HandoffLike, ReceivedEventLike, TargetLike, TransferEventLike, TransferResultLike, ViaLike } from 'mastok/handoff'

/**
 * A handoff kept in memory, with the members mastok reads of `gesture-os/handoff`. Three screens: a tablet and a TV of
 * the same account, and a friend's phone, which refuses.
 */
export function createFakeHandoff(locale: Readonly<Ref<string>>) {
  const listeners = new Map<string, Set<(e: never) => void>>()
  const emit = (type: string, value: unknown) => listeners.get(type)?.forEach((fn) => fn(value as never))

  const targets = (): TargetLike[] => {
    const fr = locale.value === 'fr'
    return [
      { id: 'tablet', name: fr ? 'Tablette du salon' : 'Living room tablet', kind: 'own', meta: { form: 'tablet' } },
      { id: 'tv', name: fr ? 'Télé de la cuisine' : 'Kitchen TV', kind: 'own', meta: { form: 'tv' } },
      { id: 'phone', name: fr ? 'Téléphone de Sam' : 'Sam’s phone', kind: 'bridge', meta: { form: 'phone' } },
    ]
  }
  watch(locale, () => emit('targets', targets()))

  const peer = (id: string) => {
    const t = targets().find((x) => x.id === id)!
    return { id: t.id, name: t.name, kind: t.kind }
  }
  let count = 0

  const handoff = {
    targets,
    async send(id: string, opts?: { mode?: 'move' | 'copy' }): Promise<TransferResultLike> {
      const transfer = { id: `t${++count}`, role: 'source', mode: opts?.mode ?? 'move', peer: peer(id), kind: 'board' } as const
      emit('transfer', { ...transfer, phase: 'offering' })
      await new Promise((done) => setTimeout(done, 700))
      if (id === 'phone') {
        emit('transfer', { ...transfer, phase: 'failed', reason: 'refused' })
        return { ok: false, id: transfer.id, reason: 'refused' }
      }
      emit('transfer', { ...transfer, phase: 'done' })
      emit('sent', transfer)
      return { ok: true, id: transfer.id, mode: transfer.mode }
    },
    on(type: string, fn: (e: never) => void) {
      const set = listeners.get(type) ?? new Set()
      listeners.set(type, set.add(fn))
      return () => set.delete(fn)
    },
  } as HandoffLike

  return {
    handoff,
    /** Another screen sends a view here; `via` when it came through an edge. */
    receive(via?: ViaLike) {
      emit('received', { id: `r${++count}`, mode: 'move', peer: peer('tablet'), kind: 'board', via } satisfies ReceivedEventLike)
    },
    fail(reason: FailReason, message?: string) {
      emit('transfer', { id: `t${++count}`, role: 'source', mode: 'move', peer: peer('tablet'), kind: 'board', phase: 'failed', reason, message } satisfies TransferEventLike)
    },
    sent() {
      emit('sent', { id: `t${++count}`, mode: 'move', peer: peer('tablet'), kind: 'board' })
    },
  }
}
