import { defineComponent, h, type PropType } from 'vue'
import { ICONS, type Shape } from '../icons'

/** The Lucide icons only the bridge and placement pieces draw (lucide-static 1.91.0, ISC; same rules as `../icons.ts`). */
const EXTRA = {
  'refresh-cw': [
    ['path', { d: 'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8' }],
    ['path', { d: 'M21 3v5h-5' }],
    ['path', { d: 'M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16' }],
    ['path', { d: 'M8 16H3v5' }],
  ],
  'rotate-ccw': [
    ['path', { d: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8' }],
    ['path', { d: 'M3 3v5h5' }],
  ],
  unlink: [
    ['path', { d: 'm11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13' }],
    ['path', { d: 'm13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11' }],
    ['path', { d: 'M17 20v2' }],
    ['path', { d: 'M2 7h2' }],
    ['path', { d: 'M20 17h2' }],
    ['path', { d: 'M7 2v2' }],
  ],
} satisfies Record<string, Shape[]>

type Name = keyof typeof ICONS | keyof typeof EXTRA

/** One Lucide icon, drawn with `currentColor`. Internal to the bridge and placement pieces. */
export const MBridgeIcon = defineComponent({
  name: 'MBridgeIcon',
  props: { name: { type: String as PropType<Name>, required: true }, size: { type: [Number, String], default: 16 } },
  setup(props) {
    return () =>
      h(
        'svg',
        {
          class: 'mhb-svg',
          xmlns: 'http://www.w3.org/2000/svg',
          width: props.size,
          height: props.size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          'stroke-width': 2,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          'aria-hidden': 'true',
          focusable: 'false',
        },
        (((EXTRA as Record<string, Shape[]>)[props.name] ?? (ICONS as Record<string, Shape[]>)[props.name]) ?? []).map(([tag, attrs]) => h(tag, attrs)),
      )
  },
})
