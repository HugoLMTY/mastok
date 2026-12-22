/** Six small applications for a free page. Each one is a Vue component given to gesture-os as a `mount`. */
import { createApp, h, type Ref } from 'vue'
import { Activity, CloudSun, ImageIcon, ListChecks, Music, Timer } from '@lucide/vue'
import type { Apps } from 'gesture-os/apps'
import type { Component } from 'vue'
import SpaceApp from './SpaceApp.vue'

export const APPS = [
  { id: 'weather', icon: 'cloud-sun', name: { en: 'Weather', fr: 'Météo' } },
  { id: 'energy', icon: 'activity', name: { en: 'Energy', fr: 'Énergie' } },
  { id: 'music', icon: 'music', name: { en: 'Music', fr: 'Musique' } },
  { id: 'tasks', icon: 'list-checks', name: { en: 'Tasks', fr: 'Tâches' } },
  { id: 'gallery', icon: 'image', name: { en: 'Gallery', fr: 'Galerie' } },
  { id: 'timer', icon: 'timer', name: { en: 'Timer', fr: 'Minuteur' } },
]

const ICONS: Record<string, Component> = { 'cloud-sun': CloudSun, activity: Activity, music: Music, 'list-checks': ListChecks, image: ImageIcon, timer: Timer }
export const icons = (name: string) => ICONS[name]

export function registerApps(apps: Apps<any>, locale: Ref<string>) {
  for (const a of APPS) {
    apps.register({
      id: a.id,
      name: a.name[locale.value as 'en' | 'fr'],
      icon: a.icon,
      sizes: { min: { width: 120, height: 100 }, initial: { width: 300, height: 220 } },
      mount(el) {
        const app = createApp({ render: () => h(SpaceApp, { kind: a.id, locale: locale.value as 'en' | 'fr' }) })
        app.mount(el)
        return { unmount: () => app.unmount() }
      },
    })
  }
}
