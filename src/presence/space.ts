/**
 * Does a cursor, ping or message that lives in `space` belong to the surface whose space is `filter`?
 * Yes when there is no filter, when it carries no space, when the two are equal, and when `space` is a sub-space of the
 * filter: `filter + '/' + anything` (a room aimed at in a 3D view is `canvas:<id>/<room>`). `canvas:a` does not take
 * `canvas:ab`: only a `/` opens a sub-space.
 */
export function spaceMatches(filter: string | undefined, space: string | undefined): boolean {
  if (filter === undefined || space === undefined || space === filter) return true
  return space.length > filter.length + 1 && space.startsWith(filter) && space[filter.length] === '/'
}

/** Is `space` strictly inside `parent` (`parent/…`)? */
export function isSubSpace(parent: string, space: string | undefined): boolean {
  return space !== undefined && space !== parent && spaceMatches(parent, space)
}
