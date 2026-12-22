import type { HomeDoc, HomeTile } from 'gesture-os/home'

type Locale = 'en' | 'fr'

export const APPS = [
  { id: 'photos', icon: 'image', color: '#d9467a', name: { en: 'Photos', fr: 'Photos' } },
  { id: 'music', icon: 'music', color: '#7c4dde', name: { en: 'Music', fr: 'Musique' } },
  { id: 'calendar', icon: 'calendar', color: '#d9534a', name: { en: 'Calendar', fr: 'Agenda' } },
  { id: 'mail', icon: 'mail', color: '#2f7de1', name: { en: 'Mail', fr: 'Courrier' } },
  { id: 'maps', icon: 'map', color: '#1f9d6b', name: { en: 'Maps', fr: 'Plans' } },
  { id: 'camera', icon: 'camera', color: '#525a66', name: { en: 'Camera', fr: 'Photo' } },
  { id: 'notes', icon: 'notebook-pen', color: '#c77d12', name: { en: 'Notes', fr: 'Notes' } },
  { id: 'settings', icon: 'settings', color: '#1a8a99', name: { en: 'Settings', fr: 'Réglages' } },
]

const widget = (ref: string, col: number, row: number, width: number, height: number): HomeTile => ({ id: ref, type: 'widget', ref, col, row, width, height })
const app = (ref: string, col: number, row: number): HomeTile => ({ id: ref, type: 'app', ref, col, row, width: 1, height: 1 })
const dock = (refs: string[], col: number, row: number) => refs.map((ref, i) => app(ref, col + i, row))

/** `tiles` is the portrait layout (6 × 10 cells), `landscape` the other one (10 × 6). */
export function homeDoc(locale: Locale): HomeDoc {
  const ids = APPS.map((a) => a.id)
  return {
    v: 1,
    pages: [
      {
        id: 'home', name: locale === 'fr' ? 'Maison' : 'Home', icon: 'house', kind: 'grid', backdrop: 'glow',
        tiles: [widget('clock', 0, 0, 6, 2), widget('weather', 0, 2, 3, 3), widget('lights', 3, 2, 3, 3), widget('agenda', 0, 5, 6, 2), widget('note', 0, 7, 6, 2), ...dock(ids.slice(0, 6), 0, 9)],
        landscape: [widget('clock', 0, 0, 4, 2), widget('agenda', 0, 2, 4, 3), widget('weather', 4, 0, 3, 3), widget('note', 4, 3, 3, 2), widget('lights', 7, 0, 3, 5), ...dock(ids, 1, 5)],
      },
      {
        id: 'evening', name: locale === 'fr' ? 'Soirée' : 'Evening', icon: 'moon', kind: 'grid', backdrop: 'glow',
        tiles: [widget('player', 0, 0, 6, 4), widget('climate', 0, 4, 6, 3)],
        landscape: [widget('player', 0, 0, 6, 6), widget('climate', 6, 0, 4, 6)],
      },
    ],
  }
}
