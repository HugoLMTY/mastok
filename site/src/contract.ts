/** What a component page is made of. One file per component: `src/pages/<entry>/<Name>.ts`, `export default` a `ComponentPage`. */

export type Entry = 'main' | 'layout' | 'pages' | 'home' | 'apps' | 'space' | 'drag' | 'presence' | 'handoff' | 'hands'

export interface Text { en: string; fr: string }

/** A full playground scene, shown in an iframe (`stage.html?demo=<id>`). */
export type StageId =
  | 'float' | 'layout' | 'pages' | 'home' | 'apps' | 'space' | 'drag'
  | 'presence' | 'places' | 'handoff' | 'spatial' | 'placement' | 'bridge' | 'hands'

export interface LiveDemo {
  kind: 'live'
  /** The file `src/demos/<entry>/<Name>.<id>.vue`, mounted on the page; its source is what the "Code" button shows. */
  id: string
  title: Text
  note?: Text
  /** Height of the demo box in px. Default: the demo's own height. */
  height?: number
}

export interface StageDemo {
  kind: 'stage'
  id: string
  stage: StageId
  title: Text
  note?: Text
  height?: number
  /** A short snippet for the "Code" button: how the component is written in an app. */
  code?: string
}

export interface ComponentPage {
  /** `MFloat`, or a directive as it is written in a template: `v-float-opener`. */
  name: string
  entry: Entry
  kind: 'component' | 'directive'
  /** One or two sentences: what it does for the person using the app. */
  summary: Text
  /** The exact import line. */
  importLine: string
  /** The first demo is the main one. */
  demos: (LiveDemo | StageDemo)[]
  /** Names of other pages. */
  related?: string[]
  /** The file of `/docs` that has the details, with an anchor when there is one: `float.md#escape`. */
  doc: string
}

/** `src/generated/api.json`, written by `scripts/api.mjs` from the components' own types and comments. */
export interface ApiEntry {
  props: { name: string; type: string; default?: string; required: boolean; doc: string }[]
  events: { name: string; type: string; doc: string }[]
  slots: { name: string; type: string; doc: string }[]
}
export type Api = Record<string, ApiEntry>
