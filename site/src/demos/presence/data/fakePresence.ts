/** A presence, a cursor chat and pings kept in memory: what gesture-os/presence does over the network. */
import type {
  ChatMessageLike, CursorChatLike, CursorLike, ParticipantLike, PingLike, PingPointLike, PingsLike, PresenceLike, PresenceRole,
} from 'mastok/presence'
import { watch } from 'vue'
import { useMastokLocale } from 'mastok'

type Person = Pick<ParticipantLike, 'id' | 'name' | 'color'> & Partial<ParticipantLike>

export function createFakePresence(people: Person[]) {
  let list: ParticipantLike[] = people.map((p, i) => ({
    role: 'full', owner: i === 0, self: i === 0, cursor: null, following: null, kind: i === 0 ? 'self' : 'own', ...p,
  }))
  const listeners: Record<string, Set<(e: never) => void>> = {}
  const on = (type: string, fn: (e: never) => void) => {
    ;(listeners[type] ??= new Set()).add(fn)
    return () => { listeners[type]!.delete(fn) }
  }
  const emit = (type: string, e: unknown) => listeners[type]?.forEach((fn) => fn(e as never))
  const change = (id: string, patch: Partial<ParticipantLike>) => {
    list = list.map((p) => (p.id === id ? { ...p, ...patch } : p))
    emit('participants', list)
  }
  const me = list[0]!.id
  // "You" follows the language of the page.
  const locale = useMastokLocale()
  watch(locale, () => change(me, { name: locale.value === 'fr' ? 'Vous' : 'You' }), { immediate: true })

  const presence = {
    get self() { return list[0]! },
    participants: () => list,
    get: (id: string) => list.find((p) => p.id === id),
    cursor(c: CursorLike | null) { list[0]!.cursor = c },
    follow(id: string | null) { change(me, { following: id }); emit('follow', { id }); return true },
    setRole(id: string, role: PresenceRole) { change(id, { role }); return true },
    on,
  } as PresenceLike

  /** Moves someone else's pointer (0..1 of the view). */
  function move(id: string, cursor: CursorLike) {
    list.find((p) => p.id === id)!.cursor = cursor
    emit('cursor', { id, cursor })
  }

  let messages = new Map<string, ChatMessageLike>()
  function say(id: string, text: string, typing = false) {
    messages = new Map(messages)
    const message = text ? { id, text, typing, at: Date.now() } : null
    if (message) messages.set(id, message)
    else messages.delete(id)
    emit('message', { id, message })
  }
  const chat: CursorChatLike = {
    type: (text) => { say(me, text, true); return true },
    send: () => { const m = messages.get(me); if (m) say(me, m.text); return !!m },
    clear: () => say(me, ''),
    mine: () => messages.get(me) ?? null,
    messages: () => messages,
    get: (id) => messages.get(id),
    maxLength: 140,
    on,
  }

  let pinged: readonly PingLike[] = []
  let count = 0
  const timers = new Set<ReturnType<typeof setTimeout>>()
  function ping(from: string, at: PingPointLike, ms = 6000): PingLike {
    const made = { id: `ping${++count}`, from, at, time: Date.now(), until: Date.now() + ms }
    pinged = [...pinged, made]
    emit('ping', { ping: made })
    const timer = setTimeout(() => {
      timers.delete(timer)
      pinged = pinged.filter((p) => p !== made)
      emit('gone', { ping: made })
    }, ms)
    timers.add(timer)
    return made
  }
  const pings = {
    ping: (at?: PingPointLike) => { const to = at ?? list[0]!.cursor; return to ? ping(me, to) : null },
    list: () => pinged,
    on,
  } as PingsLike

  return { presence, chat, pings, move, say, ping, stop: () => timers.forEach(clearTimeout) }
}
