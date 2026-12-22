<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { Cloud, CloudRain, CloudSun, Pause, Play, SkipBack, SkipForward, Sun } from '@lucide/vue'

const props = defineProps<{ kind: string; locale: 'en' | 'fr' }>()

const TEXTS = {
  en: {
    city: 'Porto', sky: 'Sunny spells', days: ['Wed', 'Thu', 'Fri', 'Sat'], today: 'Used today', less: '12% less than yesterday',
    tasks: ['Water the plants', 'Send the invoice', 'Call the plumber', 'Renew library card'], track: 'Paper boats', artist: 'Mira Holm',
    caption: 'Sunday walk, north ridge', tea: 'Green tea', start: 'Start', pause: 'Pause', previous: 'Previous', next: 'Next',
  },
  fr: {
    city: 'Porto', sky: 'Éclaircies', days: ['Mer', 'Jeu', 'Ven', 'Sam'], today: "Consommé aujourd'hui", less: '12 % de moins qu’hier',
    tasks: ['Arroser les plantes', 'Envoyer la facture', 'Appeler le plombier', 'Renouveler la carte de bibliothèque'], track: 'Bateaux de papier', artist: 'Mira Holm',
    caption: 'Balade du dimanche, crête nord', tea: 'Thé vert', start: 'Lancer', pause: 'Pause', previous: 'Précédent', next: 'Suivant',
  },
}
const t = computed(() => TEXTS[props.locale])

const FORECAST = [{ icon: Sun, deg: 17 }, { icon: CloudSun, deg: 15 }, { icon: CloudRain, deg: 12 }, { icon: Cloud, deg: 13 }]
const BARS = [22, 18, 15, 26, 48, 62, 41, 35, 52, 74, 58, 33]
const done = ref([true, true, false, false])

const playing = ref(true)
const played = ref(94)
const left = ref(154)
const brewing = ref(true)
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const tick = setInterval(() => {
  if (playing.value) played.value = (played.value + 1) % 213
  if (brewing.value) left.value = left.value > 0 ? left.value - 1 : 180
}, 1000)
onBeforeUnmount(() => clearInterval(tick))
</script>

<template>
  <div class="app" :class="`app--${kind}`">
    <template v-if="kind === 'weather'">
      <p class="muted">{{ t.city }}</p>
      <div class="now"><CloudSun aria-hidden="true" /><strong>16°</strong></div>
      <p class="muted">{{ t.sky }}</p>
      <ul class="days">
        <li v-for="(d, i) in FORECAST" :key="i"><span class="muted">{{ t.days[i] }}</span><component :is="d.icon" :size="18" aria-hidden="true" /><b>{{ d.deg }}°</b></li>
      </ul>
    </template>

    <template v-else-if="kind === 'energy'">
      <p class="muted">{{ t.today }}</p>
      <p class="big">8.4 <small>kWh</small></p>
      <p class="muted">{{ t.less }}</p>
      <div class="bars" aria-hidden="true"><span v-for="(v, i) in BARS" :key="i" :style="{ height: `${v}%` }" /></div>
    </template>

    <template v-else-if="kind === 'music'">
      <div class="cover" aria-hidden="true" />
      <p class="title">{{ t.track }}</p>
      <p class="muted">{{ t.artist }}</p>
      <progress :value="played" max="213" />
      <div class="keys">
        <button type="button" :aria-label="t.previous" @click="played = 0"><SkipBack :size="16" /></button>
        <button type="button" class="main" :aria-label="playing ? t.pause : t.start" @click="playing = !playing"><component :is="playing ? Pause : Play" :size="18" /></button>
        <button type="button" :aria-label="t.next" @click="played = 0"><SkipForward :size="16" /></button>
      </div>
    </template>

    <template v-else-if="kind === 'tasks'">
      <ul class="tasks">
        <li v-for="(task, i) in t.tasks" :key="i"><label><input v-model="done[i]" type="checkbox" /><span>{{ task }}</span></label></li>
      </ul>
    </template>

    <template v-else-if="kind === 'gallery'">
      <figure>
        <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="160" height="90" fill="var(--chart-5)" opacity="0.35" />
          <circle cx="112" cy="30" r="13" fill="var(--primary)" />
          <path d="M0 62 38 34 66 56 96 40 160 70V90H0Z" fill="var(--chart-3)" opacity="0.65" />
          <path d="M0 76 46 56 90 74 128 58 160 72V90H0Z" fill="var(--chart-4)" />
        </svg>
        <figcaption>{{ t.caption }}</figcaption>
      </figure>
    </template>

    <template v-else>
      <p class="muted">{{ t.tea }}</p>
      <p class="huge">{{ clock(left) }}</p>
      <div class="keys"><button type="button" class="main wide" @click="brewing = !brewing">{{ brewing ? t.pause : t.start }}</button></div>
    </template>
  </div>
</template>

<style scoped>
.app {
  container-type: size; box-sizing: border-box; width: 100%; height: 100%; overflow: hidden; display: flex; flex-direction: column; gap: 4px;
  padding: 12px 14px; color: var(--foreground); font-size: clamp(12px, 5cqmin, 17px);
}
p, figure { margin: 0; }
ul { margin: 0; padding: 0; list-style: none; }
.muted { color: var(--muted-foreground); }
.title { font-weight: 700; }
.big { font-size: min(14cqw, 20cqh); font-weight: 700; line-height: 1.1; }
.big small { font-size: 0.4em; font-weight: 500; color: var(--muted-foreground); }
.huge { margin-block: auto; text-align: center; font-size: min(28cqw, 34cqh); font-weight: 700; font-variant-numeric: tabular-nums; }
.now { display: flex; align-items: center; gap: 8px; font-size: min(18cqw, 22cqh); line-height: 1.1; }
.now svg { width: 1em; height: 1em; }
.days { margin-top: auto; display: flex; justify-content: space-between; }
.days li { display: grid; justify-items: center; gap: 3px; font-size: 0.9em; }
.bars { flex: 1; min-height: 0; display: flex; align-items: flex-end; gap: 3%; margin-top: 8px; }
.bars span { flex: 1; border-radius: 5px 5px 2px 2px; background: var(--chart-4); }
.bars span:nth-last-child(3) { background: var(--primary); }
.app--music { text-align: center; }
.cover { flex: 1; min-height: 0; border-radius: 12px; background: conic-gradient(from 210deg, var(--chart-5), var(--chart-3), var(--primary), var(--chart-4), var(--chart-5)); }
progress { width: 100%; height: 4px; border: 0; appearance: none; background: var(--muted); }
progress::-webkit-progress-bar { background: var(--muted); }
progress::-webkit-progress-value { background: var(--foreground); }
progress::-moz-progress-bar { background: var(--foreground); }
.keys { display: flex; justify-content: center; align-items: center; gap: 8px; }
button { display: grid; place-items: center; min-width: 34px; height: 34px; border: 0; border-radius: 99px; background: var(--muted); color: var(--foreground); font: inherit; cursor: pointer; }
button.main { background: var(--primary); color: var(--primary-foreground); }
button.wide { padding: 0 22px; font-weight: 600; }
.tasks { display: flex; flex-direction: column; gap: 9px; }
.tasks label { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.tasks input { margin: 0; accent-color: var(--ring); }
.tasks input:checked + span { text-decoration: line-through; color: var(--muted-foreground); }
.app--gallery { padding: 0; }
figure { position: relative; height: 100%; }
figure svg { display: block; width: 100%; height: 100%; }
figcaption { position: absolute; left: 8px; bottom: 8px; padding: 3px 10px; border-radius: 99px; background: color-mix(in srgb, var(--card) 80%, transparent); }
@container (max-height: 150px) {
  .days, .cover { display: none; }
}
</style>
