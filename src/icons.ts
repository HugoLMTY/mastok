/*
 * Inline icons for Mastok: Lucide only, no icon package at runtime.
 * Paths copied from lucide-static 1.91.0 (https://lucide.dev), ISC License,
 * Copyright (c) 2026 Lucide Icons and Contributors. Lucide's icons derived from Feather are MIT.
 * Mastok keeps the few it draws itself here; an app that wants more brings its own Lucide package.
 */
import { defineComponent, h, type PropType } from 'vue'

export type Shape = [tag: 'path' | 'rect' | 'circle' | 'line', attrs: Record<string, string | number>]

/** Every inline icon (MFloat's, then the ones of `mastok/hands`, `mastok/handoff`, `mastok/presence`, `mastok/space` and `mastok/notes`). */
export const ICONS = {
  'chevron-down': [['path', { d: 'm6 9 6 6 6-6' }]],
  lock: [
    ['rect', { width: 18, height: 11, x: 3, y: 11, rx: 2, ry: 2 }],
    ['path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }],
  ],
  'lock-open': [
    ['rect', { width: 18, height: 11, x: 3, y: 11, rx: 2, ry: 2 }],
    ['path', { d: 'M7 11V7a5 5 0 0 1 9.9-1' }],
  ],
  x: [
    ['path', { d: 'M18 6 6 18' }],
    ['path', { d: 'm6 6 12 12' }],
  ],
  'undo-2': [
    ['path', { d: 'M9 14 4 9l5-5' }],
    ['path', { d: 'M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11' }],
  ],
  'eye-dashed': [
    ['path', { d: 'M13.054 18.946a11 11 0 0 1-2.11 0' }],
    ['path', { d: 'M13.054 5.054a11 11 0 0 0-2.11-.001' }],
    ['path', { d: 'M17.072 6.274a11 11 0 0 1 1.753 1.173' }],
    ['path', { d: 'M18.825 16.552a11 11 0 0 1-1.753 1.174' }],
    ['path', { d: 'M2.514 13.303a11 11 0 0 1-.452-.954 1 1 0 0 1 0-.697 11 11 0 0 1 .45-.955' }],
    ['path', { d: 'M21.485 10.697a11 11 0 0 1 .453.955 1 1 0 0 1 0 .697 11 11 0 0 1-.453.954' }],
    ['path', { d: 'M5.173 7.448a11 11 0 0 1 1.753-1.174' }],
    ['path', { d: 'M6.926 17.726a11 11 0 0 1-1.753-1.174' }],
    ['circle', { cx: 12, cy: 12, r: 3 }],
  ],
  'hand': [
    ['path', { d: 'M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2' }],
    ['path', { d: 'M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2' }],
    ['path', { d: 'M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8' }],
    ['path', { d: 'M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15' }],
  ],
  'hand-grab': [
    ['path', { d: 'M18 11.5V9a2 2 0 0 0-2-2 2 2 0 0 0-2 2v1.4' }],
    ['path', { d: 'M14 10V8a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2' }],
    ['path', { d: 'M10 9.9V9a2 2 0 0 0-2-2 2 2 0 0 0-2 2v5' }],
    ['path', { d: 'M6 14a2 2 0 0 0-2-2 2 2 0 0 0-2 2' }],
    ['path', { d: 'M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8 2 2 0 1 1 4 0' }],
  ],
  'camera': [
    ['path', { d: 'M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z' }],
    ['circle', { cx: 12, cy: 13, r: 3 }],
  ],
  'camera-off': [
    ['path', { d: 'M14.564 14.558a3 3 0 1 1-4.122-4.121' }],
    ['path', { d: 'm2 2 20 20' }],
    ['path', { d: 'M20 20H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 .819-.175' }],
    ['path', { d: 'M9.695 4.024A2 2 0 0 1 10.004 4h3.993a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v7.344' }],
  ],
  'scan-eye': [
    ['path', { d: 'M3 7V5a2 2 0 0 1 2-2h2' }],
    ['path', { d: 'M17 3h2a2 2 0 0 1 2 2v2' }],
    ['path', { d: 'M21 17v2a2 2 0 0 1-2 2h-2' }],
    ['path', { d: 'M7 21H5a2 2 0 0 1-2-2v-2' }],
    ['circle', { cx: 12, cy: 12, r: 1 }],
    ['path', { d: 'M18.944 12.33a1 1 0 0 0 0-.66 7.5 7.5 0 0 0-13.888 0 1 1 0 0 0 0 .66 7.5 7.5 0 0 0 13.888 0' }],
  ],
  'lightbulb': [
    ['path', { d: 'M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5' }],
    ['path', { d: 'M9 18h6' }],
    ['path', { d: 'M10 22h4' }],
  ],
  'play': [
    ['path', { d: 'M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z' }],
  ],
  'pause': [
    ['rect', { x: 14, y: 3, width: 5, height: 18, rx: 1 }],
    ['rect', { x: 5, y: 3, width: 5, height: 18, rx: 1 }],
  ],
  'smartphone': [
    ['rect', { x: 6, y: 2, width: 12, height: 20, rx: 2, ry: 2 }],
    ['path', { d: 'M12 18h.01' }],
  ],
  'video': [
    ['path', { d: 'm16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5' }],
    ['rect', { x: 2, y: 6, width: 14, height: 12, rx: 2 }],
  ],
  'chevron-up': [
    ['path', { d: 'm18 15-6-6-6 6' }],
  ],
  'chevron-right': [
    ['path', { d: 'm9 18 6-6-6-6' }],
  ],
  'chevron-left': [
    ['path', { d: 'm15 18-6-6 6-6' }],
  ],
  'flip-horizontal-2': [
    ['path', { d: 'M10 12H8' }],
    ['path', { d: 'M16 12h-2' }],
    ['path', { d: 'M22 12h-2' }],
    ['path', { d: 'M4 12H2' }],
    ['path', { d: 'M7.298 20.288A1 1 0 0 0 8 22h8a1 1 0 0 0 .703-1.712l-3.991-3.99a1 1 0 0 0-1.424-.001z' }],
    ['path', { d: 'M7.298 3.712A1 1 0 0 1 8 2h8a1 1 0 0 1 .703 1.712l-3.991 3.99a1 1 0 0 1-1.424.001z' }],
  ],
  'eye': [
    ['path', { d: 'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0' }],
    ['circle', { cx: 12, cy: 12, r: 3 }],
  ],
  'send': [
    ['path', { d: 'M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z' }],
    ['path', { d: 'M20.7 3.3 9.34 14.66' }],
  ],
  'tablet': [
    ['rect', { width: 16, height: 20, x: 4, y: 2, rx: 2, ry: 2 }],
    ['line', { x1: 12, x2: 12.01, y1: 18, y2: 18 }],
  ],
  'monitor': [
    ['rect', { width: 20, height: 14, x: 2, y: 3, rx: 2 }],
    ['line', { x1: 8, x2: 16, y1: 21, y2: 21 }],
    ['line', { x1: 12, x2: 12, y1: 17, y2: 21 }],
  ],
  'tv': [
    ['path', { d: 'm17 2-5 5-5-5' }],
    ['rect', { width: 20, height: 15, x: 2, y: 7, rx: 2 }],
  ],
  'link': [
    ['path', { d: 'm11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13' }],
    ['path', { d: 'm13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11' }],
    ['path', { d: 'm9 15 6-6' }],
  ],
  'check': [
    ['path', { d: 'M20 6 9 17l-5-5' }],
  ],
  'triangle-alert': [
    ['path', { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3' }],
    ['path', { d: 'M12 9v4' }],
    ['path', { d: 'M12 17h.01' }],
  ],
  'copy': [
    ['rect', { width: 14, height: 14, x: 8, y: 8, rx: 2, ry: 2 }],
    ['path', { d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2' }],
  ],
  'arrow-right-left': [
    ['path', { d: 'm16 3 4 4-4 4' }],
    ['path', { d: 'M20 7H4' }],
    ['path', { d: 'm8 21-4-4 4-4' }],
    ['path', { d: 'M4 17h16' }],
  ],
  'arrow-up': [
    ['path', { d: 'm5 12 7-7 7 7' }],
    ['path', { d: 'M12 19V5' }],
  ],
  'arrow-down': [
    ['path', { d: 'M12 5v14' }],
    ['path', { d: 'm19 12-7 7-7-7' }],
  ],
  'arrow-left': [
    ['path', { d: 'm12 19-7-7 7-7' }],
    ['path', { d: 'M19 12H5' }],
  ],
  'arrow-right': [
    ['path', { d: 'M5 12h14' }],
    ['path', { d: 'm12 5 7 7-7 7' }],
  ],
  'mouse-pointer-2': [
    ['path', { d: 'M13.97 15.76a3 3 0 0 1 1.8-1.8l5.71-2.08a1 1 0 0 0-.1-1.8l-17-7a1 1 0 0 0-1.3 1.3l7 17a1 1 0 0 0 1.86-.04z' }],
  ],
  'locate-fixed': [
    ['line', { x1: 2, x2: 5, y1: 12, y2: 12 }],
    ['line', { x1: 19, x2: 22, y1: 12, y2: 12 }],
    ['line', { x1: 12, x2: 12, y1: 2, y2: 5 }],
    ['line', { x1: 12, x2: 12, y1: 19, y2: 22 }],
    ['circle', { cx: 12, cy: 12, r: 7 }],
    ['circle', { cx: 12, cy: 12, r: 3 }],
  ],
  'crown': [
    ['path', { d: 'M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z' }],
    ['path', { d: 'M5 21h14' }],
  ],
  'message-circle': [
    ['path', { d: 'M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719' }],
  ],
  'maximize-2': [
    ['path', { d: 'M13 3h8v8' }],
    ['path', { d: 'm21 3-7 7' }],
    ['path', { d: 'M3 21l7-7' }],
    ['path', { d: 'M3 13v8h8' }],
  ],
  'minimize-2': [
    ['path', { d: 'm14 10 7-7' }],
    ['path', { d: 'M20 10h-6V4' }],
    ['path', { d: 'm3 21 7-7' }],
    ['path', { d: 'M4 14h6v6' }],
  ],
  'layers': [
    ['path', { d: 'M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z' }],
    ['path', { d: 'M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12' }],
    ['path', { d: 'M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17' }],
  ],
  'plus': [
    ['path', { d: 'M5 12h14' }],
    ['path', { d: 'M12 5v14' }],
  ],
  'app-window': [
    ['rect', { x: 2, y: 4, width: 20, height: 16, rx: 2 }],
    ['path', { d: 'M10 4v4' }],
    ['path', { d: 'M2 8h20' }],
    ['path', { d: 'M6 4v4' }],
  ],
  'move-diagonal-2': [
    ['path', { d: 'M19 13v6h-6' }],
    ['path', { d: 'M5 11V5h6' }],
    ['path', { d: 'm5 5 14 14' }],
  ],
  'grip-vertical': [
    ['circle', { cx: 9, cy: 12, r: 1 }],
    ['circle', { cx: 9, cy: 5, r: 1 }],
    ['circle', { cx: 9, cy: 19, r: 1 }],
    ['circle', { cx: 15, cy: 12, r: 1 }],
    ['circle', { cx: 15, cy: 5, r: 1 }],
    ['circle', { cx: 15, cy: 19, r: 1 }],
  ],
  'grip-horizontal': [
    ['circle', { cx: 12, cy: 9, r: 1 }],
    ['circle', { cx: 19, cy: 9, r: 1 }],
    ['circle', { cx: 5, cy: 9, r: 1 }],
    ['circle', { cx: 12, cy: 15, r: 1 }],
    ['circle', { cx: 19, cy: 15, r: 1 }],
    ['circle', { cx: 5, cy: 15, r: 1 }],
  ],
  'pin': [
    ['path', { d: 'M12 17v5' }],
    ['path', { d: 'M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z' }],
  ],
  'pin-off': [
    ['path', { d: 'M12 17v5' }],
    ['path', { d: 'M15 9.34V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H7.89' }],
    ['path', { d: 'm2 2 20 20' }],
    ['path', { d: 'M9 9v1.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h11' }],
  ],
  'separator-horizontal': [
    ['path', { d: 'm16 16-4 4-4-4' }],
    ['path', { d: 'M3 12h18' }],
    ['path', { d: 'm8 8 4-4 4 4' }],
  ],
  'unfold-vertical': [
    ['path', { d: 'M12 22v-6' }],
    ['path', { d: 'M12 8V2' }],
    ['path', { d: 'M4 12H2' }],
    ['path', { d: 'M10 12H8' }],
    ['path', { d: 'M16 12h-2' }],
    ['path', { d: 'M22 12h-2' }],
    ['path', { d: 'm15 19-3 3-3-3' }],
    ['path', { d: 'm15 5-3-3-3 3' }],
  ],
  'pencil': [
    ['path', { d: 'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z' }],
    ['path', { d: 'm15 5 4 4' }],
  ],
  'eraser': [
    ['path', { d: 'M21 21H8a2 2 0 0 1-1.42-.587l-3.994-3.999a2 2 0 0 1 0-2.828l10-10a2 2 0 0 1 2.829 0l5.999 6a2 2 0 0 1 0 2.828L12.834 21' }],
    ['path', { d: 'm5.082 11.09 8.828 8.828' }],
  ],
  'sticky-note': [
    ['path', { d: 'M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z' }],
    ['path', { d: 'M15 3v5a1 1 0 0 0 1 1h5' }],
  ],
  'reply': [
    ['path', { d: 'M20 18v-2a4 4 0 0 0-4-4H4' }],
    ['path', { d: 'm9 17-5-5 5-5' }],
  ],
  'layout-panel-left': [
    ['rect', { width: 7, height: 18, x: 3, y: 3, rx: 1 }],
    ['rect', { width: 7, height: 7, x: 14, y: 3, rx: 1 }],
    ['rect', { width: 7, height: 7, x: 14, y: 14, rx: 1 }],
  ],
  'refresh-cw': [
    ['path', { d: 'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8' }],
    ['path', { d: 'M21 3v5h-5' }],
    ['path', { d: 'M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16' }],
    ['path', { d: 'M8 16H3v5' }],
  ],
} satisfies Record<string, Shape[]>

export type MFloatIconName = keyof typeof ICONS

/** One Lucide icon, drawn with `currentColor`. Internal to Mastok. */
export const MFloatIcon = defineComponent({
  name: 'MFloatIcon',
  props: {
    name: { type: String as PropType<MFloatIconName>, required: true },
    size: { type: Number, default: 16 },
  },
  setup(props) {
    return () =>
      h(
        'svg',
        {
          class: 'm-float__svg',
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
        (ICONS[props.name] as Shape[]).map(([tag, attrs]) => h(tag, attrs)),
      )
  },
})
