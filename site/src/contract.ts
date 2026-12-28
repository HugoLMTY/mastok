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
  /** `function`: composables and functions, documented from `api.functions` instead of `api.components`. */
  kind: 'component' | 'directive' | 'function'
  /** The functions a `function` page documents, in order. */
  functions?: string[]
  /** Types whose members a `function` page shows too. */
  types?: string[]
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

/** Where a name written in a type leads. */
export type TypeRef =
  | { to: 'type'; entry: Entry; name: string } // a type page of this site
  | { to: 'gesture-os'; module: string; name: string } // a page of the gesture-os reference

/** `src/generated/api.json`, written by `scripts/api.mjs` from the components' own types and comments. */
export interface ApiEntry {
  props: { name: string; type: string; default?: string; required: boolean; doc: string }[]
  events: { name: string; type: string; doc: string }[]
  slots: { name: string; type: string; doc: string }[]
  /** The names found in this component's type texts that lead somewhere, by the name as written. */
  refs: Record<string, TypeRef>
}

export interface TypeMember { name: string; type: string; optional: boolean; doc: string }

export interface TypePage {
  name: string
  entry: Entry
  kind: 'interface' | 'type'
  /** The comment above the declaration, on one line, `backticks` kept. */
  doc: string
  /** `interface X extends Y` or `type X` alone when `members` lists the body; else the whole `type X = …`, comments removed, line breaks kept. */
  declaration: string
  /** An interface's members, or those of a type written as an object. */
  members?: TypeMember[]
  /** From the repository root: `src/layout/icons.ts`. */
  file: string
  line: number
  refs: Record<string, TypeRef>
}

/** A function as `scripts/api.mjs` reads it from the sources. */
export interface FunctionEntry {
  doc: string
  signature: string
  args: { name: string; type: string; default?: string; required: boolean; doc: string }[]
  file: string
  line: number
  refs: Record<string, TypeRef>
}

export interface Api { components: Record<string, ApiEntry>; types: Record<string, TypePage>; functions: Record<string, FunctionEntry> }
