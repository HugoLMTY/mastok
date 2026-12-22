const t = (en: string, fr: string) => ({ en, fr })

/** The layout file: what an app would keep in a `.json`. */
export const spec = {
  version: 1,
  narrow: 600,
  zones: {
    bottom: { kind: 'dock', label: t('View', 'Vue'), items: ['views', 'explode', '|', 'xray', 'grid'] },
    strip: { kind: 'strip', items: [] },
    right: { kind: 'rail', label: t('Tools', 'Outils'), items: ['layers', 'details', ['left', 'right'], 'reset'] },
    windows: { kind: 'panels', label: t('Windows', 'Fenêtres'), items: ['layers', 'details'], narrow: { kind: 'sheet' } },
  },
  items: {
    views: { type: 'tool', icon: 'rotate-3d', label: t('Views', 'Vues'), strip: 'strip' },
    explode: { type: 'tool', icon: 'expand', label: t('Explode', 'Éclaté'), strip: 'strip', modified: 'exploded' },
    xray: { type: 'toggle', icon: 'scan-eye', label: t('X-ray', 'Rayons X'), color: 'success' },
    grid: { type: 'toggle', icon: 'grid-3x3', label: t('Grid', 'Grille') },
    layers: { type: 'panel', icon: 'layers', label: t('Layers', 'Calques') },
    details: { type: 'panel', icon: 'info', label: t('Details', 'Détails') },
    left: { type: 'action', icon: 'rotate-ccw', label: t('Left', 'Gauche') },
    right: { type: 'action', icon: 'rotate-cw', label: t('Right', 'Droite') },
    reset: { type: 'action', icon: 'focus', label: t('Recentre', 'Recadrer') },
  },
}
