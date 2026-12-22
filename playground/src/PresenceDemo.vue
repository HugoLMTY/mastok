<template>
  <div class="demo">
    <header class="demo__bar">
      <button type="button" class="demo__btn" @click="dark = !dark">{{ dark ? 'Clair' : 'Sombre' }}</button>
      <span class="demo__title">mastok/presence · présence fictive (vous, propriétaire ; Ada et Bob bougent ; Eve est d'un autre compte)</span>
      <MPresenceAvatars :presence="presence" :max="4" />
    </header>

    <!-- The stage is the positioned ancestor of the cursors and of the follow bar. Move the mouse over it: that is your pointer. -->
    <div ref="stage" class="stage">
      <MPresence :presence="presence" :chat="chat" :pings="pings" :hide-after="0" :map="dimMap" @ping-pick="onPingPick">
        <div class="stage__view">
          <h2>Un tableau partagé</h2>
          <p>Les curseurs d'Ada et de Bob suivent des trajets écrits d'avance. Appuyez sur / pour écrire un message à votre curseur (Ada en envoie un de temps en temps). Appuyez sur ! (ou clic molette) pour marquer un point ; Bob en marque un de temps en temps, parfois hors de la scène. Ouvrez un avatar pour suivre quelqu'un ou, comme propriétaire, changer son rôle.</p>
          <p class="stage__me">Votre pointeur : {{ mine }}</p>
          <p v-if="picked" class="stage__me">Point cliqué : {{ picked }}</p>
        </div>
      </MPresence>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watchEffect } from 'vue'
import { MPresence, MPresenceAvatars, usePresencePointer } from 'mastok/presence'
import type { CursorMap, ChatMessageLike, CursorChatLike, CursorLike, ParticipantLike, PingLike, PingPointLike, PingsLike, PresenceLike, PresenceRole } from 'mastok/presence'

const dark = ref(!location.search.includes('light'))
// `?dim`: what lies in the right half of the stage counts as hidden (behind something), so those cursors and pings are dimmed.
const dimMap: CursorMap | undefined = location.search.includes('dim')
  ? (c, box) => ({ x: c.x * box.width, y: c.y * box.height, dim: c.x > 0.5 })
  : undefined
watchEffect(() => {
  document.body.classList.toggle('body--dark', dark.value)
  document.body.classList.toggle('body--light', !dark.value)
})

// ---- a fake presence: the pieces only read it, so they can be seen without gesture-os/presence
let people: ParticipantLike[] = [
  { id: 'me', name: 'Vous', color: '#2563eb', role: 'full', owner: true, self: true, cursor: null, following: null, kind: 'self' },
  { id: 'ada', name: 'Ada', color: '#e11d48', role: 'comment', owner: false, self: false, cursor: null, following: null, kind: 'own' },
  { id: 'eve', name: 'Eve (autre compte)', color: '#f5c518', role: 'observer', owner: false, self: false, cursor: null, following: 'me', kind: 'bridge' },
  { id: 'bob', name: 'Bob', color: '#0d9488', role: 'full', owner: false, self: false, cursor: null, following: null, kind: 'own' },
]
const sets = {
  participants: new Set<(l: readonly ParticipantLike[]) => void>(),
  cursor: new Set<(e: { id: string; cursor: CursorLike | null }) => void>(),
  follow: new Set<(e: { id: string | null }) => void>(),
  role: new Set<(e: { role: PresenceRole }) => void>(),
}
const update = (fn: (p: ParticipantLike) => ParticipantLike) => {
  people = people.map(fn)
  sets.participants.forEach((f) => f(people))
}
const presence: PresenceLike = {
  get self() { return people.find((p) => p.self)! },
  participants: () => people,
  get: (id) => people.find((p) => p.id === id),
  cursor(c) { myCursor = c; mine.value = c ? `${c.x.toFixed(2)}, ${c.y.toFixed(2)}${c.down ? ' (appui)' : ''}` : 'hors de la scène' },
  follow(id) {
    update((p) => (p.self ? { ...p, following: id } : p))
    sets.follow.forEach((f) => f({ id }))
    return true
  },
  setRole(id, role) { update((p) => (p.id === id ? { ...p, role } : p)); return true },
  on(type: keyof typeof sets, fn: never) {
    const set = sets[type] as Set<unknown>
    set.add(fn)
    return () => { set.delete(fn) }
  },
} as PresenceLike

// ---- a fake cursor chat (gesture-os's `createCursorChat({ presence })` does this over the network)
let msgs = new Map<string, ChatMessageLike>()
const chatSubs = new Set<(e: { id: string; message: ChatMessageLike | null }) => void>()
const setMsg = (id: string, text: string, typing: boolean) => {
  msgs = new Map(msgs)
  const message = text ? { id, text, typing, at: Date.now() } : null
  if (message) msgs.set(id, message); else msgs.delete(id)
  chatSubs.forEach((f) => f({ id, message }))
}
const holds = new Map<string, ReturnType<typeof setTimeout>>()
const hold = (id: string) => {
  clearTimeout(holds.get(id))
  holds.set(id, setTimeout(() => setMsg(id, '', false), 5000))
}
const chat: CursorChatLike = {
  type: (text) => { setMsg('me', text, true); return true },
  send: () => { const m = msgs.get('me'); if (!m?.text) return false; setMsg('me', m.text, false); hold('me'); return true },
  clear: () => setMsg('me', '', false),
  mine: () => msgs.get('me') ?? null,
  messages: () => msgs,
  get: (id) => msgs.get(id),
  maxLength: 140,
  on: (_t, fn) => { chatSubs.add(fn); return () => { chatSubs.delete(fn) } },
}

// ---- fake pings (gesture-os's `createPings({ presence })` does this over the network)
let pingList: readonly PingLike[] = []
const pingSubs = { ping: new Set<(e: { ping: PingLike }) => void>(), gone: new Set<(e: { ping: PingLike }) => void>() }
let pingN = 0
let myCursor: CursorLike | null = null
const addPing = (from: string, at: PingPointLike): PingLike => {
  const now = Date.now()
  const ping = { id: `p${++pingN}`, from, at, time: now, until: now + 6000 }
  pingList = [...pingList, ping]
  pingSubs.ping.forEach((f) => f({ ping }))
  setTimeout(() => {
    pingList = pingList.filter((p) => p.id !== ping.id)
    pingSubs.gone.forEach((f) => f({ ping }))
  }, 6000)
  return ping
}
const pings: PingsLike = {
  ping: (at) => { const a = at ?? myCursor; return a ? addPing('me', { x: a.x, y: a.y }) : null },
  list: () => pingList,
  on: (type: 'ping' | 'gone', fn: (e: { ping: PingLike }) => void) => { pingSubs[type].add(fn); return () => { pingSubs[type].delete(fn) } },
} as PingsLike
const picked = ref('')
const onPingPick = (p: PingLike) => { picked.value = `${p.from} (${p.at.x.toFixed(2)}, ${p.at.y.toFixed(2)})` }

const mine = ref('hors de la scène')
const stage = shallowRef<HTMLElement | null>(null)
usePresencePointer(presence, stage)

// ---- two scripted pointers at 20 Hz
const move = (id: string, c: CursorLike) => {
  const p = people.find((x) => x.id === id)!
  p.cursor = c // updated in place, like the library does
  sets.cursor.forEach((f) => f({ id, cursor: c }))
}
let t = 0
let timer: ReturnType<typeof setInterval> | undefined
let talk: ReturnType<typeof setInterval> | undefined
let pinger: ReturnType<typeof setInterval> | undefined
let pingStep = 0
onMounted(() => {
  talk = setInterval(() => { setMsg('ada', 'Regardez ce coin-ci !', false); hold('ada') }, 9000)
  // Bob marks a point every few seconds; every third one is off the scene (it goes to the tray).
  pinger = setInterval(() => { pingStep++; addPing('bob', pingStep % 3 === 0 ? { x: 1.4, y: 0.4 } : { x: 0.2 + 0.6 * ((pingStep * 0.37) % 1), y: 0.35 }) }, 4000)
  timer = setInterval(() => {
    t += 0.05
    move('ada', { x: 0.5 + 0.32 * Math.cos(t * 0.9), y: 0.5 + 0.28 * Math.sin(t * 1.3), down: Math.sin(t * 0.5) > 0.85 })
    move('bob', { x: 0.15 + 0.7 * ((t * 0.12) % 1), y: 0.78 + 0.08 * Math.sin(t * 3) })
  }, 50)
})
onBeforeUnmount(() => { clearInterval(timer); clearInterval(talk); clearInterval(pinger); holds.forEach(clearTimeout) })
</script>

<style scoped lang="scss">
.demo {
  min-height: 100%;
  padding: 12px 16px 24px;
  background: color-mix(in srgb, var(--chart-5) 12%, var(--background));
  color: var(--foreground);
}
.demo__bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.demo__btn {
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--card);
  color: var(--card-foreground);
}
.demo__title {
  flex: 1;
  color: var(--muted-foreground);
  font-size: 13px;
}
.stage {
  position: relative;
  height: min(70vh, 560px);
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--card);
  overflow: hidden;
}
.stage__view {
  display: grid;
  justify-items: start;
  gap: 12px;
  padding: 70px 24px 24px;
  max-width: 460px;
}
.stage__me {
  color: var(--muted-foreground);
  font-size: 13px;
}
</style>
