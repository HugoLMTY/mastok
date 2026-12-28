# Compact density

A person with a mouse on a large screen often wants the tighter measures of a desktop application: shorter menu rows, a thinner menu bar, smaller tiles. Compact density gives them that without touching your styles. It is off by default.

- [Turning it on](#turning-it-on)
- [For one component or one part of the application](#for-one-component-or-one-part-of-the-application)
- [Why a finger never gets it](#why-a-finger-never-gets-it)
- [What changes](#what-changes)
- [Keeping your own sizes](#keeping-your-own-sizes)

## Turning it on

For the whole application, say so when you install the plugin:

```ts
import { createMastok } from 'mastok'

app.use(createMastok({ density: 'compact' }))
```

`density` also takes a ref or a getter, so a setting of your application can change it while it runs:

```ts
const density = ref<'comfortable' | 'compact'>('comfortable')
app.use(createMastok({ density }))
```

## For one component or one part of the application

`MLayout`, `MContextMenu`, `MMenuBar`, `MLayoutArrangements` and `MFloat` take a `density` prop, which wins over what was asked above them:

```vue
<MLayout density="compact" />
<MContextMenu density="comfortable" />
```

`MLayout` passes its density to what it draws. For a part of the application, provide it from a component above:

```ts
import { provideMastokDensity } from 'mastok'

provideMastokDensity('compact')   // or a ref or a getter; `undefined` keeps what is above
```

A component of your own reads the density in force with `useMastokDensity()`, which returns a computed `'comfortable' | 'compact'`. Pass it a getter of your own prop when the prop should win:

```ts
import { useMastokDensity } from 'mastok'

const props = defineProps<{ density?: 'comfortable' | 'compact' }>()
const density = useMastokDensity(() => props.density)
```

Each component that is compact carries `data-m-density="compact"` on its root, also when it is teleported to the body.

## Why a finger never gets it

The compact sizes only apply under `pointer: fine`. A finger needs targets of a certain size to hit them, so on a touch screen the usual sizes stay, whatever was asked. Setting the density once for the whole application is therefore safe: the same build is tight on a desktop and comfortable on a tablet.

## What changes

| | Comfortable | Compact |
| --- | --- | --- |
| Menu rows | 44px | 26px, 12px text, 15px icons, 4px panel padding, radius 8px, 210px wide at least |
| Menu bar | 44px, 14px text | 28px, 12px text |
| `MLayoutArrangements` | 36px | 26px |
| `MFloat` | by `size` | `--mf-bar` 28px, `--mf-bar-pad` 9px, `--mf-btn` 22px, `--mf-gap` 6px, 12px title |
| Dock and rail tiles | 56px and up | about 40px, 10px names |

## Keeping your own sizes

Your own values of the CSS variables still win. Compact only changes the fallbacks of the menus, of the menu bar (`--mcm-row-h`, `--mcm-min-width`, `--mmb-*`), of `--mla-h` and of the dock and rail sizes (`--ml-dock-tile-h`, `--ml-rail-w`, `--ml-rail-h`, `--ml-rail-group-w`, `--ml-rail-group-h`), and sets the `--mf-*` variables of a window at no added specificity.
