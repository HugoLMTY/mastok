<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useMastokLocale } from 'mastok'
import { MPresence, MPresenceAvatars, usePresencePointer } from 'mastok/presence'
import { createFakePresence } from './data/fakePresence'
import { COLUMNS, PEOPLE, loop } from './data/board'

const locale = useMastokLocale()
const lang = computed(() => (locale.value === 'fr' ? 1 : 0))
const line = computed(() => (locale.value === 'fr' ? 'On ajoute une scène le dimanche ?' : 'Shall we add a Sunday set?'))

const fake = createFakePresence(PEOPLE)
const board = ref<HTMLElement | null>(null)
usePresencePointer(fake.presence, board)

let timer: ReturnType<typeof setInterval>
let tick = 0
function step() {
  const t = tick++ / 20
  fake.move('amelie', loop(t, 0.43, 0.42, 0.07, 0.07, 0.7))
  fake.move('noah', loop(t, 0.19, 0.72, 0.09, 0.12, 0.5))
  // Narrow views keep Priya further left, so the bubble stays in.
  const narrow = (board.value?.clientWidth ?? 800) < 520
  fake.move('priya', loop(t, narrow ? 0.3 : 0.66, narrow ? 0.8 : 0.84, 0.05, 0.02, 0.6))
  // Priya types a sentence, leaves it there, then starts again.
  const at = tick % 320
  if (tick > 320 && at < line.value.length * 2) fake.say('priya', line.value.slice(0, at / 2 + 1), true)
  if (tick % 130 === 1) fake.ping('noah', { x: 0.24, y: 0.31 }, 6000)
}
onMounted(() => {
  fake.say('priya', line.value)
  step()
  timer = setInterval(step, 50)
})
watch(line, (text) => fake.say('priya', text))
onBeforeUnmount(() => { clearInterval(timer); fake.stop() })
</script>

<template>
  <div class="scene">
    <header class="bar">
      <div>
        <h3>{{ lang ? 'Fête de quartier' : 'Summer street fair' }}</h3>
        <p>{{ lang ? 'Samedi 14 juin · 3 personnes en ligne avec vous' : 'Saturday 14 June · 3 people here with you' }}</p>
      </div>
      <MPresenceAvatars :presence="fake.presence" />
    </header>

    <!-- The positioned container: cursors, pings, my chat input and the follow banner are drawn over it. -->
    <div ref="board" class="board">
      <MPresence :presence="fake.presence" :chat="fake.chat" :pings="fake.pings" follow-placement="bottom">
        <section v-for="col in COLUMNS" :key="col.title[0]" class="col">
          <h4>{{ col.title[lang] }} <span>{{ col.cards.length }}</span></h4>
          <article v-for="card in col.cards" :key="card.title[0]" class="card">
            <span class="tag" :style="{ '--tag': card.color }">{{ card.tag[lang] }}</span>
            <p>{{ card.title[lang] }}</p>
            <div class="foot">
              <progress v-if="card.progress" :value="card.progress" max="100">{{ card.progress }}%</progress>
              <span class="who">{{ card.who }}</span>
            </div>
          </article>
        </section>
      </MPresence>
    </div>
  </div>
</template>

<style scoped>
.scene {
  container-type: size; display: flex; flex-direction: column; overflow: hidden; width: 100%; height: var(--demo-h, 560px);
  color: var(--foreground); font-size: clamp(12px, 1.5cqw, 18px);
  background: radial-gradient(80% 60% at 90% 0%, color-mix(in srgb, var(--chart-3) 16%, transparent), transparent), var(--background);
}
.bar { position: relative; z-index: 40; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 1.1em 1.4em 0.6em; }
h3 { margin: 0; font-size: 1.5em; letter-spacing: -0.02em; }
h4 { margin: 0 0.3em; font-size: 0.95em; }
h4 span { color: var(--muted-foreground); font-weight: 500; }
p { margin: 0; }
.bar p { color: var(--muted-foreground); font-size: 0.9em; }
.board { position: relative; flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1em; padding: 0.6em 1.4em 1.4em; }
.col { display: flex; flex-direction: column; gap: 0.7em; min-height: 0; padding: 0.8em 0.6em; border-radius: 1.2em; background: color-mix(in srgb, var(--muted) 70%, transparent); }
.card {
  display: flex; flex-direction: column; gap: 0.5em; padding: 0.8em 0.9em; border: 1px solid var(--border); border-radius: 0.9em;
  background: var(--card); box-shadow: 0 4px 14px color-mix(in srgb, black 7%, transparent); font-weight: 600;
}
.tag { align-self: flex-start; display: flex; align-items: center; gap: 0.4em; color: var(--muted-foreground); font-size: 0.78em; }
.tag::before { content: ''; width: 1.6em; height: 0.45em; border-radius: 1em; background: var(--tag); }
.foot { display: flex; align-items: center; justify-content: flex-end; gap: 0.8em; }
progress { flex: 1; height: 6px; border: 0; border-radius: 6px; overflow: hidden; appearance: none; background: var(--muted); }
progress::-webkit-progress-bar { background: var(--muted); }
progress::-webkit-progress-value { background: var(--ring); }
progress::-moz-progress-bar { background: var(--ring); }
.who { display: grid; place-items: center; width: 2.2em; height: 2.2em; border-radius: 50%; background: var(--muted); font-size: 0.72em; }
@container (max-width: 520px) {
  .board { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6em; padding-inline: 0.8em; }
  .col:last-of-type { display: none; }
  .bar { padding-inline: 0.8em; }
  .bar p { display: none; }
  h3 { font-size: 1.15em; }
}
</style>
