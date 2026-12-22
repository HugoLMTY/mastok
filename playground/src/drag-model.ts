export interface LibItem {
  id: string
  name: string
  kind: 'folder' | 'card'
  /** `null` = the root of the library. */
  parent: string | null
  open: boolean
}

export const ROOT = 'root'

export const SEED: LibItem[] = [
  { id: 'f-stitch', name: 'Point de croix', kind: 'folder', parent: null, open: true },
  { id: 'f-roses', name: 'Roses', kind: 'folder', parent: 'f-stitch', open: false },
  { id: 'f-knit', name: 'Tricot', kind: 'folder', parent: null, open: false },
  { id: 'f-empty', name: 'À trier', kind: 'folder', parent: null, open: false },
  { id: 'c-rose', name: 'Rose ancienne', kind: 'card', parent: 'f-roses', open: false },
  { id: 'c-frame', name: 'Cadre brodé', kind: 'card', parent: 'f-stitch', open: false },
  { id: 'c-scarf', name: 'Écharpe', kind: 'card', parent: 'f-knit', open: false },
  { id: 'c-a', name: 'Alphabet', kind: 'card', parent: null, open: false },
  { id: 'c-b', name: 'Bordure feuilles', kind: 'card', parent: null, open: false },
  { id: 'c-c', name: 'Cœur', kind: 'card', parent: null, open: false },
  { id: 'c-d', name: 'Dentelle', kind: 'card', parent: null, open: false },
]

/** The id of `item` and of everything below it. */
export function subtree(items: readonly LibItem[], id: string): Set<string> {
  const out = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const i of items) if (i.parent && out.has(i.parent) && !out.has(i.id)) { out.add(i.id); grew = true }
  }
  return out
}

/** May `id` go into the folder `to` (`ROOT` = the root)? Not into itself or its own descendants, not where it already is. */
export function canMove(items: readonly LibItem[], id: string, to: string): boolean {
  const it = items.find((i) => i.id === id)
  if (!it) return false
  if (to !== ROOT && items.find((i) => i.id === to)?.kind !== 'folder') return false
  if (subtree(items, id).has(to)) return false
  return (it.parent ?? ROOT) !== to
}

/** The folders, flattened with their depth, for `MMoveSheet`. */
export function destinations(items: readonly LibItem[]) {
  const out: { id: string; label: string; depth: number }[] = [{ id: ROOT, label: 'Bibliothèque', depth: 0 }]
  const walk = (parent: string | null, depth: number) => {
    for (const i of items) if (i.kind === 'folder' && i.parent === parent) { out.push({ id: i.id, label: i.name, depth }); walk(i.id, depth + 1) }
  }
  walk(null, 1)
  return out
}
