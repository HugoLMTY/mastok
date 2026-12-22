# Compared to

How mastok (0.6, a release candidate) sits next to general Vue component kits, WinBox.js, and docking layout libraries.
The facts about the other projects were read on their own pages (see [Sources](#sources)); if one is wrong or out of
date, please open an issue.

Mastok is the young one here: it is before 1.0, and it ships `.vue` and `.ts` sources that your build compiles.

| | mastok | PrimeVue · Vuetify · Quasar | WinBox.js | Dockview | Golden Layout |
| --- | --- | --- | --- | --- | --- |
| Form fields, data tables | no | yes | | | |
| Floating windows | yes | dialogs | yes | floating groups | |
| Tabbed docking, split panes | no | | | yes | yes |
| Native browser popout windows | no | | | yes | yes |
| Framework | Vue 3 | Vue | none | React, Vue, Angular, none | none, Vue, Angular |
| Licence | MIT | Vuetify, Quasar: MIT. PrimeVue 5: PrimeUI licence | Apache-2.0 | MIT (paid enterprise package too) | MIT |
| Latest npm release | 0.6 release candidate, Dec 2026 | Dec 2026 (Vuetify, Quasar), Nov 2026 (PrimeVue) | Jul 2023 | Dec 2026 | Sep 2022 |

An empty cell means we did not check, not that the feature is missing.

## A general Vue kit: PrimeVue, Vuetify, Quasar

These do what mastok does not do at all: inputs, forms, validation, data tables, date pickers, and a large, documented,
long-used set of components. If your app is mostly forms and lists, you want one of them.

Mastok is not a replacement. It covers the part around a canvas, a map or a 3D view: windows that keep clear of your
toolbars, menus described once as data (dock, rail, strip, bottom sheet), a home screen, presence cursors, handing a view
to another screen, a display for hand tracking. It takes colours from CSS variables, so it can sit beside a kit.

About PrimeVue: version 5 is published under the PrimeUI licence, which has a free community tier with eligibility limits
and paid licences; the 4.x releases are MIT.

**Pick a general kit if** you need forms and tables. **Add mastok if** people also move things around a view.

## WinBox.js

WinBox is a small window manager with no dependencies and no framework: minimise, maximise, fullscreen, modal windows,
themes. It works in any page, today, and has been around longer.

MFloat is a Vue component: the window's content stays in your component tree, windows avoid elements you mark as
obstacles, and one gesture engine decides whether a press moves the window or reaches what is under it. It has no
minimise bar, and no maximise on MFloat itself (the free page, `MSpacePage`, does maximise).

**Pick WinBox if** you want desktop-style windows in any page. **Pick mastok if** windows float over a live Vue view and
must not cover its controls.

## Docking layouts: Dockview, Golden Layout

This is what you want for an IDE or a trading screen, and mastok has none of it: tab groups, split panes you drag panels
between, popout into real browser windows, saving a whole layout. Dockview also has floating groups and no dependencies.
Golden Layout is older; its latest release on npm is 2.6.0, from September 2022.

Mastok's windows float over content that stays in front of you. They do not tile the screen or merge into tabs.

**Pick a docking library if** panels should fill the screen and be rearranged. **Pick mastok if** the view is the app and
the panels visit it.

## Sources

All checked 2026-12-22.

- PrimeVue: <https://raw.githubusercontent.com/primefaces/primevue/master/README.md>,
  <https://registry.npmjs.org/primevue> (the 5.0.6 package's `LICENSE.md`), <https://primeui.dev/licenses>
- Vuetify: <https://registry.npmjs.org/vuetify>
- Quasar: <https://quasar.dev/components>, <https://registry.npmjs.org/quasar>
- WinBox.js: <https://raw.githubusercontent.com/nextapps-de/winbox/master/README.md>,
  <https://nextapps-de.github.io/winbox/>, <https://registry.npmjs.org/winbox>
- Dockview: <https://raw.githubusercontent.com/mathuo/dockview/master/README.md>,
  <https://registry.npmjs.org/dockview-core>
- Golden Layout: <https://raw.githubusercontent.com/golden-layout/golden-layout/master/README.md>,
  <https://golden-layout.github.io/golden-layout/>, <https://registry.npmjs.org/golden-layout>
