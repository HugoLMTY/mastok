import type { Component } from 'vue'
import type { Api, ComponentPage, Entry, Text, TypePage } from '../contract'

export const ENTRIES: { id: Entry; path: string; title: Text; summary: Text }[] = [
  {
    id: 'main',
    path: 'mastok',
    title: { en: 'Windows', fr: 'Fenêtres' },
    summary: { en: 'A floating window drawn over a map or a 3D view.', fr: 'Une fenêtre flottante posée sur une carte ou une vue 3D.' },
  },
  {
    id: 'layout',
    path: 'mastok/layout',
    title: { en: 'Menus', fr: 'Menus' },
    summary: { en: 'The menus of a view: menu bar, dock, rail, strips, launcher, bottom sheet, which people can arrange, at a comfortable or compact size.', fr: 'Les menus d’une vue : barre de menus, dock, rail, bandeaux, lanceur, tiroir du bas, que la personne peut arranger, en taille confortable ou compacte.' },
  },
  {
    id: 'pages',
    path: 'mastok/pages',
    title: { en: 'Pages', fr: 'Pages' },
    summary: { en: 'Pages that glide side by side, with a bar of dots.', fr: 'Des pages qui glissent côte à côte, avec une barre de points.' },
  },
  {
    id: 'home',
    path: 'mastok/home',
    title: { en: 'Home', fr: 'Accueil' },
    summary: { en: 'A home screen: tiles, pages of tiles and their overview.', fr: 'Un écran d’accueil : tuiles, pages de tuiles et leur vue d’ensemble.' },
  },
  {
    id: 'apps',
    path: 'mastok/apps',
    title: { en: 'Apps', fr: 'Applications' },
    summary: { en: 'Applications in one page: stage, switcher and icons.', fr: 'Des applications dans une page : scène, sélecteur et icônes.' },
  },
  {
    id: 'space',
    path: 'mastok/space',
    title: { en: 'Space', fr: 'Espace' },
    summary: { en: 'A free page of application windows.', fr: 'Une page libre de fenêtres d’applications.' },
  },
  {
    id: 'drag',
    path: 'mastok/drag',
    title: { en: 'Drag and drop', fr: 'Glisser-déposer' },
    summary: { en: 'Drag and drop of cards onto folders, with a way without dragging.', fr: 'Glisser des cartes vers des dossiers, avec une voie sans glisser.' },
  },
  {
    id: 'presence',
    path: 'mastok/presence',
    title: { en: 'Presence', fr: 'Présence' },
    summary: { en: 'Who is on a shared view: cursors, avatars, follow.', fr: 'Qui est sur une vue partagée : curseurs, avatars, suivi.' },
  },
  {
    id: 'handoff',
    path: 'mastok/handoff',
    title: { en: 'Handoff', fr: 'Transfert' },
    summary: { en: 'Send a view to another screen, or link with another account.', fr: 'Envoyer une vue vers un autre écran, ou se relier à un autre compte.' },
  },
  {
    id: 'hands',
    path: 'mastok/hands',
    title: { en: 'Hands', fr: 'Mains' },
    summary: { en: 'The display of hand tracking: status, preview, viewfinder, HUD.', fr: 'L’affichage du suivi des mains : état, aperçu, viseur, HUD.' },
  },
]

export interface Page extends ComponentPage {
  /** The base name of the page file, which its demos share: `VFloatOpener` for `v-float-opener`. */
  file: string
}

const modules = import.meta.glob<ComponentPage | undefined>('../pages/*/*.ts', { eager: true, import: 'default' })
const generated = import.meta.glob<Api>('../generated/api.json', { eager: true, import: 'default' })

export const api: Api = Object.values(generated)[0] ?? { components: {}, types: {}, functions: {} }

// Inside an entry: the order of the exports (the order of api.json), then the directives.
const exportOrder = Object.keys(api.components)
const rank = (page: Page) => (exportOrder.indexOf(page.name) + 1 || exportOrder.length + 1)
const entryRank = (page: Page) => ENTRIES.findIndex((e) => e.id === page.entry)

export const pages: Page[] = Object.entries(modules)
  .flatMap(([path, page]) => (page?.name ? [{ ...page, file: path.slice(path.lastIndexOf('/') + 1, -3) }] : []))
  .sort((a, b) => entryRank(a) - entryRank(b) || rank(a) - rank(b) || a.name.localeCompare(b.name))

export const pageByName = new Map(pages.map((p) => [p.name, p]))
/** The address of a component page or of a type page. */
export const hrefOf = (page: { entry: Entry; name: string }) => `#/${page.entry}/${page.name}`
export const types: TypePage[] = Object.values(api.types)
export const entryOf = (id: Entry) => ENTRIES.find((e) => e.id === id)!

export function grouped(list: Page[], typeList: TypePage[] = []) {
  return ENTRIES.map((entry) => ({
    ...entry,
    pages: list.filter((p) => p.entry === entry.id),
    types: typeList.filter((type) => type.entry === entry.id),
  }))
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
