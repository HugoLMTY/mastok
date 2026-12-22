import type { Component } from 'vue'
import type { Api, ComponentPage, Entry, Text } from '../contract'

export const ENTRIES: { id: Entry; path: string; summary: Text }[] = [
  {
    id: 'main',
    path: 'mastok',
    summary: { en: 'A floating window drawn over a map or a 3D view.', fr: 'Une fenêtre flottante posée sur une carte ou une vue 3D.' },
  },
  {
    id: 'layout',
    path: 'mastok/layout',
    summary: { en: 'The menus of a view: dock, rail, strips, launcher, bottom sheet.', fr: 'Les menus d’une vue : dock, rail, bandeaux, lanceur, tiroir du bas.' },
  },
  {
    id: 'pages',
    path: 'mastok/pages',
    summary: { en: 'Pages that glide side by side, with a bar of dots.', fr: 'Des pages qui glissent côte à côte, avec une barre de points.' },
  },
  {
    id: 'home',
    path: 'mastok/home',
    summary: { en: 'A home screen: tiles, pages of tiles and their overview.', fr: 'Un écran d’accueil : tuiles, pages de tuiles et leur vue d’ensemble.' },
  },
  {
    id: 'apps',
    path: 'mastok/apps',
    summary: { en: 'Applications in one page: stage, switcher and icons.', fr: 'Des applications dans une page : scène, sélecteur et icônes.' },
  },
  {
    id: 'space',
    path: 'mastok/space',
    summary: { en: 'A free page of application windows.', fr: 'Une page libre de fenêtres d’applications.' },
  },
  {
    id: 'drag',
    path: 'mastok/drag',
    summary: { en: 'Drag and drop of cards onto folders, with a way without dragging.', fr: 'Glisser des cartes vers des dossiers, avec une voie sans glisser.' },
  },
  {
    id: 'presence',
    path: 'mastok/presence',
    summary: { en: 'Who is on a shared view: cursors, avatars, follow.', fr: 'Qui est sur une vue partagée : curseurs, avatars, suivi.' },
  },
  {
    id: 'handoff',
    path: 'mastok/handoff',
    summary: { en: 'Send a view to another screen, or link with another account.', fr: 'Envoyer une vue vers un autre écran, ou se relier à un autre compte.' },
  },
  {
    id: 'hands',
    path: 'mastok/hands',
    summary: { en: 'The display of hand tracking: status, preview, viewfinder, HUD.', fr: 'L’affichage du suivi des mains : état, aperçu, viseur, HUD.' },
  },
]

export interface Page extends ComponentPage {
  /** The base name of the page file, which its demos share: `VFloatOpener` for `v-float-opener`. */
  file: string
}

const modules = import.meta.glob<ComponentPage | undefined>('../pages/*/*.ts', { eager: true, import: 'default' })
const generated = import.meta.glob<Api>('../generated/api.json', { eager: true, import: 'default' })

export const api: Api = Object.values(generated)[0] ?? {}

// Inside an entry: the order of the exports (the order of api.json), then the directives.
const exportOrder = Object.keys(api)
const rank = (page: Page) => (exportOrder.indexOf(page.name) + 1 || exportOrder.length + 1)
const entryRank = (page: Page) => ENTRIES.findIndex((e) => e.id === page.entry)

export const pages: Page[] = Object.entries(modules)
  .flatMap(([path, page]) => (page?.name ? [{ ...page, file: path.slice(path.lastIndexOf('/') + 1, -3) }] : []))
  .sort((a, b) => entryRank(a) - entryRank(b) || rank(a) - rank(b) || a.name.localeCompare(b.name))

export const pageByName = new Map(pages.map((p) => [p.name, p]))
export const hrefOf = (page: Page) => `#/${page.entry}/${page.name}`
export const entryOf = (id: Entry) => ENTRIES.find((e) => e.id === id)!

export function grouped(list: Page[]) {
  return ENTRIES.map((entry) => ({ ...entry, pages: list.filter((p) => p.entry === entry.id) }))
}

const demoComponents = import.meta.glob<Component>('../demos/*/*.vue', { import: 'default' })
const demoSources = import.meta.glob<string>('../demos/*/*.vue', { query: '?raw', import: 'default' })

/** The `<Name>.<id>` of a demo's file. A directive's demo may carry its template name (`v-float-opener`) or its file name. */
export function demoStem(page: Page, id: string) {
  const stem = [page.file, page.name].map((name) => `${name}.${id}`).find((s) => `../demos/${page.entry}/${s}.vue` in demoComponents)
  return stem ?? `${page.file}.${id}`
}
const demoPath = (page: Page, id: string) => `../demos/${page.entry}/${demoStem(page, id)}.vue`
export const demoComponent = (page: Page, id: string) => demoComponents[demoPath(page, id)]
export const demoSource = (page: Page, id: string) => demoSources[demoPath(page, id)]
