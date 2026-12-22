<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { Cloud, CloudSun, Lightbulb, Pause, Play, SkipForward, Sun } from '@lucide/vue'
import type { HomeState } from './state'

const props = defineProps<{ kind: string; locale: 'en' | 'fr'; state: HomeState }>()

const now = ref(new Date())
const timer = setInterval(() => (now.value = new Date()), 5000)
onBeforeUnmount(() => clearInterval(timer))

const TEXTS = {
  en: {
    hello: ['Good morning', 'Good afternoon', 'Good evening'], city: 'Lyon', sky: 'Light clouds', room: 'Living room', off: 'Off',
    scenes: ['Read', 'Dinner', 'Night'], today: 'Today', shopping: 'Shopping', items: ['Coffee beans', 'Lemons', 'Bread flour'],
    events: ['Stand-up with the team', 'Lunch with Maya', 'Piano lesson'], track: 'Harbour lights', artist: 'The Slow Ferries',
    climate: 'Bedroom', target: 'Set to', lights: 'Lights', warmer: 'Warmer', cooler: 'Cooler', play: 'Play', pause: 'Pause', next: 'Next',
  },
  fr: {
    hello: ['Bonjour', 'Bon après-midi', 'Bonsoir'], city: 'Lyon', sky: 'Ciel voilé', room: 'Salon', off: 'Éteint',
    scenes: ['Lecture', 'Dîner', 'Nuit'], today: "Aujourd'hui", shopping: 'Courses', items: ['Café en grains', 'Citrons', 'Farine à pain'],
    events: ["Point d'équipe", 'Déjeuner avec Maya', 'Cours de piano'], track: 'Les feux du port', artist: 'The Slow Ferries',
    climate: 'Chambre', target: 'Consigne', lights: 'Lumières', warmer: 'Plus chaud', cooler: 'Plus frais', play: 'Lire', pause: 'Pause', next: 'Suivant',
  },
}
const t = computed(() => TEXTS[props.locale])
// A press on a control is not a page swipe.
const NO_DRAG = { 'data-gos-no-drag': '' }
const time = computed(() => now.value.toLocaleTimeString(props.locale, { hour: '2-digit', minute: '2-digit', hour12: false }))
const date = computed(() => now.value.toLocaleDateString(props.locale, { weekday: 'long', day: 'numeric', month: 'long' }))
const hello = computed(() => t.value.hello[now.value.getHours() < 12 ? 0 : now.value.getHours() < 18 ? 1 : 2])
const hours = [{ h: '12', icon: CloudSun, deg: 9 }, { h: '15', icon: Sun, deg: 11 }, { h: '18', icon: Cloud, deg: 8 }]
const SCENES = [80, 45, 10]
const EVENTS = [['09:30', 'var(--chart-5)'], ['12:30', 'var(--chart-4)'], ['18:00', 'var(--chart-3)']]
</script>

<template>
  <section class="w" :class="`w--${kind}`">
    <template v-if="kind === 'clock'">
      <p class="w__time">{{ time }}</p>
      <p class="w__sub">{{ hello }} · {{ date }}</p>
    </template>

    <template v-else-if="kind === 'weather'">
      <h3>{{ t.city }}</h3>
      <div class="w__now"><CloudSun aria-hidden="true" /><strong>9°</strong></div>
      <p class="w__sub">{{ t.sky }}</p>
      <ul class="w__hours">
        <li v-for="x in hours" :key="x.h"><span>{{ x.h }} h</span><component :is="x.icon" aria-hidden="true" /><b>{{ x.deg }}°</b></li>
      </ul>
    </template>

    <template v-else-if="kind === 'lights'">
      <h3>{{ t.room }}</h3>
      <button type="button" class="w__bulb" role="switch" :aria-checked="state.lit" :aria-label="t.lights" v-bind="NO_DRAG"
        :style="{ '--glow': state.lit ? 0.55 + state.level * 0.0045 : 0 }" @click="state.lit = !state.lit">
        <Lightbulb aria-hidden="true" />
      </button>
      <p class="w__big">{{ state.lit ? `${state.level} %` : t.off }}</p>
      <input v-model.number="state.level" type="range" min="5" max="100" :aria-label="t.lights" v-bind="NO_DRAG" @input="state.lit = true" />
      <div class="w__scenes">
        <button v-for="(name, i) in t.scenes" :key="name" type="button" :aria-pressed="state.lit && state.level === SCENES[i]" v-bind="NO_DRAG"
          @click="state.level = SCENES[i]!; state.lit = true">{{ name }}</button>
      </div>
    </template>

    <template v-else-if="kind === 'agenda'">
      <h3>{{ t.today }}</h3>
      <ul class="w__events">
        <li v-for="(e, i) in EVENTS" :key="e[0]" :style="{ '--bar': e[1] }"><span>{{ t.events[i] }}</span><time>{{ e[0] }}</time></li>
      </ul>
    </template>

    <template v-else-if="kind === 'note'">
      <h3>{{ t.shopping }}</h3>
      <ul class="w__list">
        <li v-for="(item, i) in t.items" :key="item">
          <div class="w__item" v-bind="NO_DRAG"><label><input v-model="state.done[i]" type="checkbox" /><span>{{ item }}</span></label></div>
        </li>
      </ul>
    </template>

    <template v-else-if="kind === 'player'">
      <div class="w__cover" aria-hidden="true" />
      <p class="w__big">{{ t.track }}</p>
      <p class="w__sub">{{ t.artist }}</p>
      <div class="w__scenes">
        <button type="button" :aria-label="state.playing ? t.pause : t.play" v-bind="NO_DRAG" @click="state.playing = !state.playing"><component :is="state.playing ? Pause : Play" :size="18" /></button>
        <button type="button" :aria-label="t.next" v-bind="NO_DRAG"><SkipForward :size="18" /></button>
      </div>
    </template>

    <template v-else>
      <h3>{{ t.climate }}</h3>
      <p class="w__huge">{{ state.degrees.toFixed(1) }}°</p>
      <p class="w__sub">{{ t.target }}</p>
      <div class="w__scenes">
        <button type="button" :aria-label="t.cooler" v-bind="NO_DRAG" @click="state.degrees -= 0.5">−</button>
        <button type="button" :aria-label="t.warmer" v-bind="NO_DRAG" @click="state.degrees += 0.5">+</button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.w {
  box-sizing: border-box; width: 100%; height: 100%; overflow: hidden; display: flex; flex-direction: column; gap: 3cqmin;
  padding: max(10px, 7cqmin); border-radius: clamp(14px, 12cqmin, 30px); color: var(--foreground);
  border: 1px solid color-mix(in srgb, var(--foreground) 9%, transparent);
  background: color-mix(in srgb, var(--card) 72%, transparent);
  backdrop-filter: blur(18px); box-shadow: 0 8px 28px color-mix(in srgb, black 9%, transparent);
  font-size: clamp(12px, 8cqmin, 19px);
}
h3 { margin: 0; font-size: 0.85em; font-weight: 600; color: var(--muted-foreground); }
p { margin: 0; }
ul { margin: 0; padding: 0; list-style: none; }
.w__sub { color: var(--muted-foreground); }
.w__big { font-size: 1.35em; font-weight: 700; }
.w__huge { margin-block: auto 0; font-size: min(28cqw, 30cqh); font-weight: 700; letter-spacing: -0.03em; }
.w--clock { justify-content: center; gap: 0; }
.w__time { font-size: min(27cqw, 56cqh); font-weight: 700; line-height: 1; letter-spacing: -0.045em; font-variant-numeric: tabular-nums; }
.w--clock .w__sub { font-size: clamp(11px, min(4.6cqw, 12cqh), 26px); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.w__now { display: flex; align-items: center; gap: 0.4em; font-size: min(17cqw, 17cqh); line-height: 1; }
.w__now svg { width: 1.1em; height: 1.1em; }
.w__hours { margin-top: auto; display: flex; justify-content: space-between; text-align: center; }
.w__hours li { display: grid; justify-items: center; gap: 2px; }
.w__hours span { color: var(--muted-foreground); font-size: 0.85em; }
.w__hours svg { width: 1.3em; height: 1.3em; }
.w--lights { align-items: stretch; text-align: center; }
.w__bulb {
  align-self: center; margin-block: auto; width: min(46cqw, 30cqh); aspect-ratio: 1; border: 0; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
  background: color-mix(in srgb, var(--primary) calc(var(--glow) * 100%), var(--muted));
  color: color-mix(in srgb, var(--primary-foreground) calc(var(--glow) * 100%), var(--muted-foreground));
  box-shadow: 0 0 calc(var(--glow) * 60px) color-mix(in srgb, var(--primary) 70%, transparent);
  transition: background 0.2s, box-shadow 0.2s;
}
.w__bulb svg { width: 46%; height: 46%; }
input[type='range'] { width: 100%; margin: 0; accent-color: var(--ring); }
.w__scenes { display: flex; justify-content: center; gap: 6px; }
.w__scenes button {
  flex: 1; max-width: 9em; min-width: 0; min-height: 32px; display: grid; place-items: center; padding: 0 4px; overflow: hidden;
  border: 1px solid var(--border); border-radius: 99px; background: var(--card); color: var(--foreground); font: inherit; font-size: 0.85em; cursor: pointer;
}
.w__scenes button[aria-pressed='true'] { background: var(--primary); border-color: transparent; color: var(--primary-foreground); }
.w__events { display: flex; flex-direction: column; justify-content: space-evenly; flex: 1; min-height: 0; }
.w__events li { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; border-left: 3px solid var(--bar); padding-left: 8px; }
.w__events span, .w__list span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.w__events time { color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
.w__list { display: flex; flex-direction: column; justify-content: space-evenly; flex: 1; min-height: 0; }
.w__list label { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.w__list input { margin: 0; accent-color: var(--ring); }
.w__list input:checked + span { text-decoration: line-through; color: var(--muted-foreground); }
.w__cover {
  flex: 1; min-height: 0; border-radius: 16px;
  background: radial-gradient(circle at 70% 30%, var(--primary) 0 9%, transparent 10%),
    linear-gradient(170deg, var(--chart-5) 0%, var(--chart-4) 55%, var(--chart-3) 100%);
}
@container (max-height: 180px) {
  .w--lights .w__scenes { display: none; }
}
</style>
