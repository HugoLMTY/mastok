# Getting started

Install mastok, give it its theme variables and put a first floating window on screen.

- [Install](#install)
- [Consumer setup](#consumer-setup)
- [Theme variables](#theme-variables)
- [A first window](#a-first-window)
- [The panels controller](#the-panels-controller)
- [Language](#language)

Mastok only draws. It has no gesture logic of its own: windows, layouts and the other behaviours come from
[gesture-os](https://github.com/HugoLMTY/gesture-os). It needs no component framework and no icon package: the few
Lucide icons it draws are inline SVG (from lucide-static 1.91.0, ISC license).

## Install

Mastok is published on npm as `.ts` and `.vue` source files that your app compiles. This documentation describes
0.6, a release candidate:

```sh
npm install mastok@next gesture-os@next
```

The `next` tag matters for both: the `latest` gesture-os on npm is older than what mastok 0.6 needs.

To start from a project rather than from an empty folder, the [sandbox](https://gesture-os.com/docs/#/sandbox/panels~mastok) of the GestureOS reference writes a small
Vite project with the blocks you tick (windows, layout, pages, presence, handoff, notes…), each drawn by its mastok
component and wired to something to try, with the setup below already in place.

Peer dependencies: `vue` ^3.5, `gesture-os` >=0.9.0-rc.7 <1, `anubis-ui` >=1.5.0 (optional).

## Consumer setup

- **Vite** or **Quasar app-vite**, with `@vitejs/plugin-vue`. You can add `optimizeDeps: { exclude: ['mastok'] }` to
  the Vite config (Quasar: `build.extendViteConf`) so the dependency optimizer never tries to pre-bundle `.vue` files.
  The dev server also works without it. If you use several entries, list them too (see [hands](hands.md)).
- **Types**: the package points `types` at its sources; `vue-tsc` checks them with your app, `strictTemplates` included.
- **CSS** is plain CSS: no sass is needed.
- **anubis-ui** (optional): Anubis does not scan `node_modules`. Mastok lists the classes it uses in
  `anubis.force.json` (`text-muted-foreground`, `bg-popover`, `text-popover-foreground`); the app opts in:

  ```json
  { "extends": "shadcn", "packages": ["mastok"] }
  ```

## Theme variables

Without anubis-ui the components still work: all colours come from CSS variables, with the shadcn names. Define them
in your app: `--background --foreground --card --card-foreground --popover --popover-foreground --muted
--muted-foreground --accent --border --ring --primary --primary-foreground --destructive --destructive-foreground
--chart-2 --chart-4 --chart-5`. `--glass-filter` and `--glass-shadow` tune the glass of the windows.

A block to copy, light by default and dark with the system setting:

```css
:root {
  --background: #FFFFFF;
  --foreground: #080A0B;
  --card: #FFFFFF;
  --card-foreground: #080A0B;
  --popover: #FFFFFF;
  --popover-foreground: #080A0B;
  --muted: #F4F5F5;
  --muted-foreground: #6F777D;
  --accent: #FAFAFA;
  --border: #E4E6E8;
  --ring: #9FA7AD;
  --primary: #4B4FD9;
  --primary-foreground: #FFFFFF;
  --destructive: #D33730;
  --destructive-foreground: #FBF1F0;
  --chart-1: #4B4FD9;
  --chart-2: #3D41B2;
  --chart-3: #32348F;
  --chart-4: #26286D;
  --chart-5: #1B1C4E;
  --glass-filter: blur(18px) saturate(160%) brightness(1.08);
  --glass-shadow: 0 12px 32px rgb(0 0 0 / 0.14), inset 0 1px 0 rgb(255 255 255 / 0.5);
}

@media (prefers-color-scheme: dark) {
  :root {
    --background: #090B0C;
    --foreground: #ECEEF0;
    --card: #15181A;
    --card-foreground: #ECEEF0;
    --popover: #1E2325;
    --popover-foreground: #ECEEF0;
    --muted: #1E2325;
    --muted-foreground: #ABB5BB;
    --accent: #242A2D;
    --border: #333B3F;
    --ring: #55636A;
    --primary: #98A2FF;
    --primary-foreground: #0D1033;
    --destructive: #F1565C;
    --destructive-foreground: #FFD1CE;
    --chart-1: #98A2FF;
    --chart-2: #5AD151;
    --chart-3: #00F4C4;
    --chart-4: #F0965E;
    --chart-5: #57C0F3;
    --glass-filter: blur(18px) saturate(160%) brightness(0.72);
    --glass-shadow: 0 12px 32px rgb(0 0 0 / 0.38), inset 0 1px 0 rgb(255 255 255 / 0.07);
  }
}
```

`--primary` is meant as a background under `--primary-foreground`.

## A first window

`main.ts` (the CSS above is saved as `theme.css`):

```ts
import { createApp } from 'vue'
import { createMastok } from 'mastok'
import App from './App.vue'
import './theme.css'

createApp(App).use(createMastok({ locale: 'auto' })).mount('#app')
```

`App.vue`:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { providePanels } from 'gesture-os/panels/vue'
import { MFloat } from 'mastok'

// The window controller: an ancestor of every MFloat provides it.
providePanels({})

// A closed window stays hidden in the controller: show() opens it again.
const hello = ref<InstanceType<typeof MFloat>>()
</script>

<template>
  <!-- Windows live in a positioned parent, the host zone. -->
  <main class="host">
    <button type="button" @click="hello?.panel.show()">Open the window</button>
    <MFloat ref="hello" id="hello" title="Hello" subtitle="Drag me" side="r">
      A floating window.
    </MFloat>
  </main>
</template>

<style>
html, body, #app { height: 100%; margin: 0; }
body { background: var(--background); color: var(--foreground); font-family: system-ui, sans-serif; }
.host { position: relative; height: 100%; overflow: hidden; }
</style>
```

The window can be dragged, resized, collapsed, pinned and closed. The button opens it again. See [MFloat](float.md).

## The panels controller

The controller belongs to the app. Call `providePanels({...})` (`gesture-os/panels/vue`) in an ancestor of the windows,
or `provide(panelsKey, panels)` with a controller of your own. `inject` never looks at a component's own provide, so
`usePanels()` is called in a child. The store (server, `localStorage`), `keepOut`, `autosave`, save, revert and
rearrange all stay there. Windows go in a **positioned parent**, the host zone.

In templates checked with `strictTemplates`, use `v-bind="NO_DRAG"` (exported by `mastok`) for your own
`data-gos-no-drag`.

## Language

Every text of the library (labels, tooltips, announcements) exists in French and English. Where the other pages quote
a French label, the English table holds its counterpart. One line chooses the language when the app installs mastok:

```ts
import { createMastok } from 'mastok'

app.use(createMastok({ locale: 'en' })) // 'fr' | 'en' | 'auto'
```

- **Live**: pass a ref or a getter (`createMastok({ locale: ref })`) and every text changes at once, without remounting anything. `provideMastokLocale(locale)` (in a `setup`) does the same for one subtree, over the plugin; `useMastokLocale()` gives the language in force (`ComputedRef<'fr' | 'en'>`).
- **`'auto'`** (the default, also when nothing is given): the browser's language. `navigator.languages[0]` (else `navigator.language`) starting with `fr` gives French, anything else English; without a `navigator` (tests, SSR) it is English.
- **Resolution order** for each family of texts: the table of the language, then what `provideM…Texts` gave (it wins over the language), then the component's `texts` prop.
- **Tables**: `MFLOAT_TEXTS_FR` / `MFLOAT_TEXTS_EN`, and the same for `MLAYOUT`, `MHANDS`, `MPRESENCE`, `MAPPS`, `MPAGES`, `MHANDOFF`, `MBRIDGE`, `MPLACEMENT`, `MHOME`, `MSPACE` and `MDRAG` (from their entries). The older `M…_DEFAULT_TEXTS` exports are the French tables.
- The main entry and every sub-entry export `createMastok`, `provideMastokLocale` and `useMastokLocale`.

