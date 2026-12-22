import { defineComponent, h, type PropType } from 'vue'
import { ICONS, type Shape } from '../icons'

/** One Lucide icon, drawn with `currentColor` (Lucide only, inline: see `../icons.ts`). Internal to `mastok/handoff`. */
export const MHandoffIcon = defineComponent({
  name: 'MHandoffIcon',
  props: {
    name: { type: String as PropType<keyof typeof ICONS>, required: true },
    size: { type: [Number, String], default: 16 },
    strokeWidth: { type: Number, default: 2 },
  },
  setup(props) {
    return () =>
      h(
        'svg',
        {
          class: 'm-handoff__svg',
          xmlns: 'http://www.w3.org/2000/svg',
          width: props.size,
          height: props.size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          'stroke-width': props.strokeWidth,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          'aria-hidden': 'true',
          focusable: 'false',
        },
        ((ICONS[props.name] ?? []) as Shape[]).map(([tag, attrs]) => h(tag, attrs)),
      )
  },
})
