// The breadcrumb's rules, with no Vue and no DOM so that node can test them.

export interface TrailState { trail: string[]; ahead: string[] }

export const EMPTY_TRAIL: TrailState = { trail: [], ahead: [] }
export const MAX_TRAIL = 12

/**
 * `path`: the page's canonical address without `#/` (`layout/MLayoutItem`), `null` for the home page.
 * `follow`: the person pressed a link inside the content of the page they were on.
 */
export function stepTrail(state: TrailState, path: string | null, follow: boolean): TrailState {
  if (path === null) return EMPTY_TRAIL
  const { trail, ahead } = state
  const grown = () => [...trail, path].slice(-MAX_TRAIL)
  // A crumb, the browser's Back or a reload: cut there, and remember what was cut.
  const i = trail.indexOf(path)
  if (i >= 0) return { trail: trail.slice(0, i + 1), ahead: [...trail.slice(i + 1), ...ahead].slice(0, MAX_TRAIL) }
  if (follow) return { trail: grown(), ahead: [] }
  // The browser's Forward after a Back.
  if (ahead[0] === path) return { trail: grown(), ahead: ahead.slice(1) }
  return { trail: [path], ahead: [] }
}

/** Reads what was stored; anything malformed, or a path `known` refuses, is dropped. Never throws. */
export function parseTrail(text: string | null, known: (path: string) => boolean): TrailState {
  let stored: unknown
  try {
    stored = JSON.parse(text ?? 'null')
  } catch {
    return EMPTY_TRAIL
  }
  const paths = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((p): p is string => typeof p === 'string' && known(p)) : []
  const { trail, ahead } = (stored ?? {}) as { trail?: unknown; ahead?: unknown }
  return { trail: paths(trail).slice(-MAX_TRAIL), ahead: paths(ahead).slice(0, MAX_TRAIL) }
}
